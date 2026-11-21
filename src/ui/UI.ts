import type { ActionName, Settings } from '../game/save.ts';
import type { Input } from '../input/Input.ts';
import { allFusions, ECHOES, fusionCost, fusionId, getFusion } from '../sim/echo/data.ts';
import { UPGRADES, type UpgradeId } from '../sim/upgrades.ts';
import { ALL_ECHOES, type EchoId } from '../sim/echo/types.ts';
import { glyphUrl } from './glyphs.ts';
import { L } from '../i18n/index.ts';

export interface HudState {
  hp: number;
  maxHp: number;
  res: number;
  resMax: number;
  cost: number;
  slots: [EchoId | null, EchoId | null];
  cd: number; // 0..1 remaining
  objective: string | null;
  canInteract: boolean;
  /** False when the equipped pair has never been cast. */
  discovered: boolean;
  boss: { name: string; hp: number; max: number; phase: number } | null;
}

export interface CodexOpts {
  owned: Set<EchoId>;
  slots: [EchoId | null, EchoId | null];
  discovered: Set<string>;
  /** Star Chart upgrade: names of untried fusions are visible. */
  revealNames: boolean;
  upgrades: readonly UpgradeId[];
  /** Window title (the Refuge's Forge opens the same view). */
  title?: string;
  setSlots: (s: [EchoId | null, EchoId | null]) => void;
}

const ROLE_LABEL: Record<string, string> = { damage: 'Damage', control: 'Control', mobility: 'Mobility', defense: 'Defense', utility: 'Utility' };
const CATEGORY_LABEL: Record<string, string> = { flame: 'Flame', force: 'Force', space: 'Space', time: 'Time' };

export const h = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = ''): HTMLElementTagNameMap[K] => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (html) el.innerHTML = html;
  return el;
};

export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

const ICON_PAUSE = '<svg viewBox="0 0 8 8" shape-rendering="crispEdges"><rect x="1" y="1" width="2" height="6" fill="currentColor"/><rect x="5" y="1" width="2" height="6" fill="currentColor"/></svg>';
const ICON_BOOK = '<svg viewBox="0 0 8 8" shape-rendering="crispEdges"><rect x="1" y="1" width="6" height="6" fill="currentColor"/><rect x="2" y="2" width="4" height="1" fill="#1a2a35"/><rect x="2" y="4" width="3" height="1" fill="#1a2a35"/><rect x="1" y="6" width="6" height="1" fill="#a9bdb4"/></svg>';

const ACTION_LABELS: Record<ActionName, string> = {
  up: 'Move up',
  down: 'Move down',
  left: 'Move left',
  right: 'Move right',
  attack: 'Strike',
  echo: 'Cast echo',
  dodge: 'Dodge',
  swap: 'Swap echo order',
  interact: 'Interact',
  codex: 'Codex',
  pause: 'Pause',
};

export class UI {
  private root: HTMLElement;
  private input: Input;
  private beads: HTMLElement[] = [];
  private beadWrap: HTMLElement;
  private thread: HTMLElement;
  private threadFill: HTMLElement;
  private threadCost: HTMLElement;
  private objective: HTMLElement;
  private resonator: HTMLElement;
  private sockA: HTMLElement;
  private sockB: HTMLElement;
  private lens: HTMLElement;
  private cdEl: HTMLElement;
  private fusionName: HTMLElement;
  private swapHint: HTMLElement;
  private hintEl: HTMLElement;
  private hintTimer = 0;
  private fadeEl: HTMLElement;
  private debugEl: HTMLElement | null = null;
  private interactBtn: HTMLElement | null = null;
  private bossEl: HTMLElement;
  private bossFill: HTMLElement;
  private bossName: HTMLElement;
  private toastEl: HTMLElement;
  private toastTimer = 0;
  private bannerEl: HTMLElement;
  private last: Partial<Record<string, string | number | boolean>> = {};
  private modalLayer: HTMLElement;
  private modalOpen: HTMLElement | null = null;
  touch = false;
  onModal: (open: boolean) => void = () => {};
  onCodexClick: () => void = () => {};
  onPauseClick: () => void = () => {};

  constructor(root: HTMLElement, input: Input) {
    this.root = root;
    this.input = input;
    // vitals
    const vitals = h('div', 'vitals');
    this.beadWrap = h('div', 'beads');
    this.beadWrap.setAttribute('aria-label', 'Health');
    this.thread = h('div', 'thread');
    this.thread.setAttribute('aria-label', 'Resonance');
    this.threadFill = h('i');
    this.threadCost = h('b');
    this.thread.append(this.threadFill, this.threadCost);
    vitals.append(this.beadWrap, this.thread);
    // objective
    this.objective = h('div', 'objective');
    this.objective.setAttribute('role', 'status');
    // corner buttons (no fullscreen button: CrazyGames provides it)
    const corner = h('div', 'corner');
    const codexBtn = h('button', 'icon-btn', ICON_BOOK);
    codexBtn.title = 'Codex';
    codexBtn.setAttribute('aria-label', 'Open codex');
    codexBtn.addEventListener('click', () => this.onCodexClick());
    const pauseBtn = h('button', 'icon-btn', ICON_PAUSE);
    pauseBtn.title = 'Pause';
    pauseBtn.setAttribute('aria-label', 'Pause');
    pauseBtn.addEventListener('click', () => this.onPauseClick());
    corner.append(codexBtn, pauseBtn);
    // resonator
    this.resonator = h('div', 'resonator');
    const sockets = h('div', 'sockets');
    this.sockA = h('div', 'socket a empty', '<img class="glyph" alt="">');
    this.sockB = h('div', 'socket b empty', '<img class="glyph" alt="">');
    this.lens = h('div', 'lens');
    this.cdEl = h('div', 'cooldown');
    sockets.append(this.sockA, this.sockB, this.lens, this.cdEl);
    this.fusionName = h('div', 'fusion-name');
    this.swapHint = h('div', 'swap-hint');
    this.resonator.append(sockets, this.fusionName, this.swapHint);
    // hint, fade, modal layer
    this.hintEl = h('div', 'hint panel');
    this.hintEl.setAttribute('role', 'status');
    this.fadeEl = h('div', 'fade');
    this.modalLayer = h('div');
    // boss health
    this.bossEl = h('div', 'bossbar', '<div class="boss-name"></div><div class="boss-track"><i></i><b></b></div>');
    this.bossName = this.bossEl.querySelector('.boss-name')!;
    this.bossFill = this.bossEl.querySelector('i')!;
    // discovery toast and area banner
    this.toastEl = h('div', 'toast panel');
    this.toastEl.setAttribute('role', 'status');
    this.bannerEl = h('div', 'banner');
    root.append(vitals, this.objective, this.bossEl, corner, this.resonator, this.toastEl, this.hintEl, this.bannerEl, this.fadeEl, this.modalLayer);
  }

  // ------------------------------------------------------------------ HUD

  hud(s: HudState): void {
    const L = this.last;
    if (L.maxHp !== s.maxHp) {
      this.beadWrap.innerHTML = '';
      this.beads = Array.from({ length: s.maxHp }, () => this.beadWrap.appendChild(h('i', 'bead')));
      L.maxHp = s.maxHp;
      L.hp = -1;
    }
    if (L.hp !== s.hp) {
      const prev = typeof L.hp === 'number' ? L.hp : s.hp;
      this.beads.forEach((b, i) => {
        b.classList.toggle('empty', i >= s.hp);
        if (i >= s.hp && i < prev) {
          b.classList.remove('lost');
          void b.offsetWidth;
          b.classList.add('lost');
        }
      });
      L.hp = s.hp;
    }
    const resPct = Math.round((s.res / s.resMax) * 100);
    if (L.res !== resPct) {
      this.threadFill.style.width = `${resPct}%`;
      L.res = resPct;
    }
    const costPct = Math.round((s.cost / s.resMax) * 100);
    if (L.cost !== costPct) {
      this.threadCost.style.left = `${costPct}%`;
      this.threadCost.style.display = s.cost > 0 ? '' : 'none';
      L.cost = costPct;
    }
    const short = s.res < s.cost;
    if (L.short !== short) {
      this.thread.classList.toggle('short', short);
      L.short = short;
    }
    const objText = s.objective ?? '';
    if (L.obj !== objText) {
      this.objective.textContent = objText;
      this.objective.style.opacity = objText ? '1' : '0';
      this.objective.classList.remove('fresh');
      void this.objective.offsetWidth;
      this.objective.classList.add('fresh');
      L.obj = objText;
    }
    const key = `${s.slots[0]}|${s.slots[1]}|${s.discovered}`;
    if (L.slots !== key) {
      this.setSocket(this.sockA, s.slots[0]);
      this.setSocket(this.sockB, s.slots[1]);
      const [a, b] = s.slots;
      this.lens.style.setProperty('--ca', a ? ECHOES[a].color : '#444');
      this.lens.style.setProperty('--cb', b ? ECHOES[b].color : a ? ECHOES[a].color : '#444');
      const name = a && b ? (s.discovered ? getFusion(a, b).name : 'Untried fusion') : a ? ECHOES[a].name : 'No echo';
      this.fusionName.innerHTML = `<span>${esc(name)}</span>${a ? `<span class="cost">${s.cost}</span>` : ''}`;
      this.fusionName.classList.toggle('untried', !s.discovered);
      this.swapHint.innerHTML = a && b ? `<span class="chip">${esc(this.input.labelFor('swap'))}</span> swap order` : '';
      this.resonator.style.visibility = a ? 'visible' : 'hidden';
      L.slots = key;
    }
    const ready = s.cd <= 0 && !short && !!s.slots[0];
    if (L.ready !== ready) {
      this.resonator.classList.toggle('ready', ready);
      L.ready = ready;
    }
    const cd = Math.round(s.cd * 100);
    if (L.cd !== cd) {
      this.cdEl.style.setProperty('--cd', `${cd}%`);
      L.cd = cd;
    }
    const bossKey = s.boss ? `${s.boss.name}|${Math.ceil(s.boss.hp)}|${s.boss.phase}` : '';
    if (L.boss !== bossKey) {
      this.bossEl.classList.toggle('show', !!s.boss);
      if (s.boss) {
        this.bossName.textContent = s.boss.name;
        this.bossFill.style.width = `${Math.max(0, (s.boss.hp / s.boss.max) * 100)}%`;
        this.bossEl.classList.toggle('phase2', s.boss.phase > 1);
      }
      L.boss = bossKey;
    }
    if (this.interactBtn && L.interact !== s.canInteract) {
      this.interactBtn.classList.toggle('show', s.canInteract);
      L.interact = s.canInteract;
    }
  }

  private setSocket(el: HTMLElement, id: EchoId | null): void {
    el.classList.toggle('empty', !id);
    const img = el.querySelector('img')!;
    if (id) {
      img.src = glyphUrl(id);
      img.alt = ECHOES[id].name;
    }
  }

  denied(): void {
    this.fusionName.classList.remove('denied');
    void this.fusionName.offsetWidth;
    this.fusionName.classList.add('denied');
  }

  /** Replaces {action} tokens with the player's actual controls. */
  controls(text: string): string {
    const t = this.touch;
    const chip = (s: string) => `<span class="chip">${esc(s)}</span>`;
    const map: Record<string, string> = {
      move: t ? 'the left stick' : chip(this.input.movementLabel()),
      attack: t ? 'the strike button' : `${chip('Click')}`,
      echo: t ? 'the echo button' : `${chip('Right click')}`,
      dodge: t ? 'the dodge button' : chip(this.input.labelFor('dodge')),
      swap: t ? 'the swap button' : chip(this.input.labelFor('swap')),
      interact: t ? 'the hand button' : chip(this.input.labelFor('interact')),
      codex: t ? 'the book button' : chip(this.input.labelFor('codex')),
    };
    return esc(text).replace(/\{(\w+)\}/g, (_, k: string) => map[k] ?? k);
  }

  hint(text: string, ms = 4500): void {
    this.hintEl.innerHTML = this.controls(text);
    this.hintEl.classList.add('show');
    clearTimeout(this.hintTimer);
    this.hintTimer = window.setTimeout(() => this.hintEl.classList.remove('show'), ms);
  }

  /** Discreet discovery notice: never takes control away from the player. */
  discovery(a: EchoId, b: EchoId, found: number, total: number): void {
    const f = getFusion(a, b);
    this.toastEl.innerHTML = `<img class="glyph" alt="" src="${glyphUrl(a)}"><img class="glyph" alt="" src="${glyphUrl(b)}"><span><b>${esc(f.name)}</b><small>New fusion, ${found} of ${total}</small></span>`;
    this.toastEl.classList.remove('show');
    void this.toastEl.offsetWidth;
    this.toastEl.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastEl.classList.remove('show'), 3200);
  }

  /** Area name when entering a new region. */
  banner(name: string): void {
    this.bannerEl.textContent = name;
    this.bannerEl.classList.remove('show');
    void this.bannerEl.offsetWidth;
    this.bannerEl.classList.add('show');
  }

  upgradeCard(id: UpgradeId): Promise<void> {
    const u = UPGRADES[id];
    return new Promise((resolve) => {
      const card = h('div', 'panel card');
      card.innerHTML = `<div class="rarity mythic">Permanent upgrade</div><h2>${esc(u.name)}</h2><p>${esc(u.text)}</p><div class="actions"><button class="btn">Keep it</button></div>`;
      const t0 = performance.now();
      const done = () => {
        if (performance.now() - t0 < 350) return;
        close();
        resolve();
      };
      const close = this.open(card, (e) => this.confirmKeys(e) && done());
      card.querySelector('button')!.addEventListener('click', done);
    });
  }

  clearHint(): void {
    this.hintEl.classList.remove('show');
  }

  fade(on: boolean, text = ''): void {
    this.fadeEl.textContent = text;
    this.fadeEl.classList.toggle('on', on);
  }

  debug(text: string): void {
    if (!this.debugEl) {
      this.debugEl = h('div', 'debug');
      this.root.append(this.debugEl);
    }
    this.debugEl.textContent = text;
  }

  // ------------------------------------------------------------------ modals

  get modal(): boolean {
    return this.modalOpen !== null;
  }

  open(content: HTMLElement, onKey?: (e: KeyboardEvent) => void): () => void {
    this.closeModal();
    const veil = h('div', 'veil');
    veil.append(content);
    this.modalLayer.append(veil);
    this.modalOpen = veil;
    this.onModal(true);
    const keyHandler = (e: KeyboardEvent) => onKey?.(e);
    window.addEventListener('keydown', keyHandler);
    const close = () => {
      window.removeEventListener('keydown', keyHandler);
      if (this.modalOpen === veil) {
        veil.remove();
        this.modalOpen = null;
        this.onModal(false);
      }
    };
    (veil as HTMLElement & { _close?: () => void })._close = close;
    queueMicrotask(() => (content.querySelector('button') as HTMLButtonElement | null)?.focus({ preventScroll: true }));
    return close;
  }

  closeModal(): void {
    const v = this.modalOpen as (HTMLElement & { _close?: () => void }) | null;
    v?._close?.();
  }

  confirmKeys = (e: KeyboardEvent) => e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyE' || e.code === 'KeyJ';

  echoGained(id: EchoId): Promise<void> {
    const info = ECHOES[id];
    return new Promise((resolve) => {
      const card = h('div', 'panel card');
      card.innerHTML = `
        <div class="row"><img class="big-glyph" alt="" src="${glyphUrl(id)}">
          <div><div class="rarity ${info.rarity}">New echo, ${info.rarity}</div><h2>${esc(info.name)}</h2></div></div>
        <p>${esc(info.lore)}</p>
        <dl class="role">
          <dt>First</dt><dd>${esc(info.carrierText)}</dd>
          <dt>Second</dt><dd>${esc(info.infusionText)}</dd>
          <dt>World</dt><dd>${esc(info.worldText)}</dd>
        </dl>
        <div class="actions"><button class="btn">Got it</button></div>`;
      const t0 = performance.now();
      const done = () => {
        if (performance.now() - t0 < 350) return;
        close();
        resolve();
      };
      const close = this.open(card, (e) => this.confirmKeys(e) && done());
      card.querySelector('button')!.addEventListener('click', done);
    });
  }

  fusionReveal(a: EchoId, b: EchoId): Promise<void> {
    const f = getFusion(a, b);
    return new Promise((resolve) => {
      const card = h('div', 'panel card');
      card.style.setProperty('--ca', ECHOES[a].color);
      card.style.setProperty('--cb', ECHOES[b].color);
      card.innerHTML = `
        <div class="forge" aria-hidden="true">
          <div class="orb l" style="--c:${ECHOES[a].color}"><img class="glyph" src="${glyphUrl(a)}" alt=""></div>
          <div class="orb r" style="--c:${ECHOES[b].color}"><img class="glyph" src="${glyphUrl(b)}" alt=""></div>
          <div class="burst"></div>
          <div class="fused"><img src="${glyphUrl(a)}" alt=""><img src="${glyphUrl(b)}" alt=""></div>
        </div>
        <div class="reveal-name">
          <div class="rarity mythic">Fusion discovered</div>
          <h2>${esc(f.name)}</h2>
          <p>${esc(f.text)}</p>
        </div>
        <div class="recipe">${esc(ECHOES[a].name)} first, ${esc(ECHOES[b].name)} second. ${this.controls('{swap}')} reverses them into a different power.</div>
        <div class="actions"><button class="btn">Try it</button></div>`;
      const done = () => {
        close();
        resolve();
      };
      const close = this.open(card, (e) => this.confirmKeys(e) && done());
      card.querySelector('button')!.addEventListener('click', done);
    });
  }

  /** Both sockets full: let the player place the new Echo. Resolves with the slot index or null to keep. */
  askEquip(id: EchoId, slots: [EchoId | null, EchoId | null]): Promise<0 | 1 | null> {
    return new Promise((resolve) => {
      const card = h('div', 'panel card');
      const name = (e: EchoId | null) => (e ? ECHOES[e].name : 'empty');
      card.innerHTML = `
        <h2>Place ${esc(ECHOES[id].name)}</h2>
        <p>Your Resonator holds two echoes. The first one decides the action, the second one changes it.</p>
        <div class="row"></div>
        <div class="actions"><button class="btn quiet" data-k="keep">Keep current pair</button></div>`;
      const row = card.querySelector('.row')!;
      ([0, 1] as const).forEach((i) => {
        const b = h('button', 'socket-btn');
        b.innerHTML = `${slots[i] ? `<img class="glyph" alt="" src="${glyphUrl(slots[i]!)}">` : ''} Replace ${i === 0 ? 'first' : 'second'} (${esc(name(slots[i]))})`;
        b.addEventListener('click', () => {
          close();
          resolve(i);
        });
        row.append(b);
      });
      const close = this.open(card);
      card.querySelector('[data-k="keep"]')!.addEventListener('click', () => {
        close();
        resolve(null);
      });
    });
  }

  codex(o: CodexOpts): void {
    let sel: 0 | 1 = 0;
    const cur: [EchoId | null, EchoId | null] = [o.slots[0], o.slots[1]];
    let focus: EchoId | null = cur[0];
    const wrap = h('div', 'panel codex');
    const render = () => {
      // ---------- left: the Resonator and the eight echoes
      const left = h('div', 'codex-left');
      const lo = h('div', 'loadout');
      ([0, 1] as const).forEach((i) => {
        const b = h('button', `socket-btn${sel === i ? ' sel' : ''}`);
        const id = cur[i];
        b.innerHTML = `${id ? `<img class="glyph" alt="" src="${glyphUrl(id)}">` : ''}<span>${i === 0 ? 'First' : 'Second'}<br><small>${id ? esc(ECHOES[id].name) : 'empty'}</small></span>`;
        b.setAttribute('aria-pressed', String(sel === i));
        b.addEventListener('click', () => {
          sel = i;
          render();
        });
        lo.append(b);
      });
      left.append(lo);
      const grid = h('div', 'echo-grid');
      for (const id of ALL_ECHOES) {
        const have = o.owned.has(id);
        const b = h('button', `echo-tile${have ? '' : ' locked'}${focus === id ? ' focus' : ''}`);
        b.style.setProperty('--c', ECHOES[id].color);
        b.innerHTML = `<img class="glyph" alt="" src="${glyphUrl(id, !have)}"><span>${have ? esc(ECHOES[id].name) : '?'}</span>${cur[0] === id ? '<em>1</em>' : cur[1] === id ? '<em>2</em>' : ''}`;
        b.setAttribute('aria-label', have ? `${ECHOES[id].name}: put in ${sel === 0 ? 'first' : 'second'} socket` : 'Unknown echo');
        if (have) {
          b.addEventListener('click', () => {
            const other = sel === 0 ? 1 : 0;
            if (cur[other] === id) cur[other] = cur[sel];
            cur[sel] = id;
            focus = id;
            o.setSlots([cur[0], cur[1]]);
            render();
          });
        } else b.disabled = true;
        grid.append(b);
      }
      left.append(grid);
      if (focus) {
        const e = ECHOES[focus];
        const d = h('dl', 'role');
        d.innerHTML = `<dt>First</dt><dd>${esc(e.carrierText)}</dd><dt>Second</dt><dd>${esc(e.infusionText)}</dd><dt>World</dt><dd>${esc(e.worldText)}</dd><dt>Family</dt><dd>${CATEGORY_LABEL[e.category]}, ${e.cost} resonance, ${e.cooldown}s</dd>`;
        left.append(d);
      }
      if (o.upgrades.length) {
        const up = h('div', 'upgrades');
        up.innerHTML = o.upgrades.map((u) => `<span title="${esc(UPGRADES[u].text)}">${esc(UPGRADES[u].name)}</span>`).join('');
        left.append(up);
      }

      // ---------- right: the 8x8 fusion matrix
      const right = h('div', 'codex-right');
      const found = allFusions().filter((f) => o.discovered.has(fusionId(f.carrier, f.infusion))).length;
      right.innerHTML = `${o.title ? `<div class="rarity mythic forge-title">${esc(o.title)}</div>` : ''}<h3>Fusions <span class="count">${found} of ${allFusions().length}</span></h3><p class="matrix-help">Rows are the first echo, columns the second. Tap a pair to equip it.</p>`;
      const m = h('div', 'matrix');
      m.append(h('span', 'mh'));
      for (const c of ALL_ECHOES) m.append(h('span', 'mh', `<img alt="${ECHOES[c].name}" src="${glyphUrl(c, !o.owned.has(c))}">`));
      for (const r of ALL_ECHOES) {
        m.append(h('span', 'mh', `<img alt="${ECHOES[r].name}" src="${glyphUrl(r, !o.owned.has(r))}">`));
        for (const c of ALL_ECHOES) {
          if (r === c) {
            m.append(h('span', 'cell self'));
            continue;
          }
          const id = fusionId(r, c);
          const known = o.discovered.has(id);
          const usable = o.owned.has(r) && o.owned.has(c);
          const on = cur[0] === r && cur[1] === c;
          const cell = h('button', `cell${known ? ' known' : usable ? ' untried' : ' locked'}${on ? ' on' : ''}`);
          cell.style.setProperty('--ca', ECHOES[r].color);
          cell.style.setProperty('--cb', ECHOES[c].color);
          cell.setAttribute('aria-label', `${ECHOES[r].name} then ${ECHOES[c].name}: ${known || o.revealNames ? getFusion(r, c).name : 'untried'}`);
          if (!known && usable) cell.textContent = '?';
          if (usable) {
            cell.addEventListener('click', () => {
              cur[0] = r;
              cur[1] = c;
              focus = r;
              o.setSlots([r, c]);
              render();
            });
          } else cell.disabled = true;
          m.append(cell);
        }
      }
      right.append(m);
      // detail of the equipped pair
      const det = h('div', 'fusion-detail');
      const [ca, cb] = cur;
      if (ca && cb) {
        const f = getFusion(ca, cb);
        const known = o.discovered.has(fusionId(ca, cb));
        const name = known || o.revealNames ? f.name : 'Untried fusion';
        det.innerHTML = `<div class="pair"><img class="glyph" alt="" src="${glyphUrl(ca)}"><img class="glyph" alt="" src="${glyphUrl(cb)}"><b>${esc(name)}</b>${known ? `<span class="tag">${ROLE_LABEL[f.role]}</span>` : ''}</div><p>${known ? esc(f.text) : 'Cast it once to learn what it does.'}</p><small>${fusionCost(ca, cb, 0.5)} resonance, ${ECHOES[ca].cooldown}s cooldown</small>`;
      } else det.innerHTML = '<p>Equip two echoes to forge a fusion.</p>';
      right.append(det);
      const close = h('div', 'actions');
      close.style.gridColumn = '1 / -1';
      const cbtn = h('button', 'btn', 'Close');
      cbtn.addEventListener('click', () => this.closeModal());
      close.append(cbtn);
      wrap.replaceChildren(left, right, close);
    };
    render();
    this.open(wrap);
  }

  pause(handlers: { resume: () => void; codex: () => void; settings: () => void; abandon?: () => void; mods?: string[] }): void {
    const card = h('div', 'panel card');
    card.innerHTML = `<h2>${esc(L('Paused'))}</h2><p>${esc(handlers.abandon ? L('Expedition in progress. Leaving it ends the run without rewards; nothing you already own is lost.') : L('Your progress is saved at every lantern and every new echo.'))}</p>
      ${handlers.mods?.length ? `<p><b>${esc(L('Modifiers'))}:</b> ${handlers.mods.map(esc).join(', ')}</p>` : ''}
      <div class="actions" style="justify-content:flex-start;flex-wrap:wrap">
        <button class="btn" data-k="resume">${esc(L('Resume'))}</button>
        <button class="btn quiet" data-k="codex">${esc(L('Codex'))}</button>
        <button class="btn quiet" data-k="settings">${esc(L('Settings'))}</button>
        ${handlers.abandon ? `<button class="btn quiet" data-k="abandon">${esc(L('Abandon expedition'))}</button>` : ''}
      </div>`;
    this.open(card);
    if (handlers.abandon) card.querySelector('[data-k="abandon"]')!.addEventListener('click', handlers.abandon);
    card.querySelector('[data-k="resume"]')!.addEventListener('click', handlers.resume);
    card.querySelector('[data-k="codex"]')!.addEventListener('click', handlers.codex);
    card.querySelector('[data-k="settings"]')!.addEventListener('click', handlers.settings);
  }

  settings(s: Settings, apply: (s: Settings) => void, reset: () => void, back: () => void): void {
    const card = h('div', 'panel settings');
    const render = () => {
      card.innerHTML = `<h2 style="margin:0">Settings</h2>
        <label class="setting"><span>Music</span><input type="range" min="0" max="100" value="${Math.round(s.music * 100)}" data-k="music"><span>${Math.round(s.music * 100)}</span></label>
        <label class="setting"><span>Sound</span><input type="range" min="0" max="100" value="${Math.round(s.sfx * 100)}" data-k="sfx"><span>${Math.round(s.sfx * 100)}</span></label>
        <label class="setting"><span>Screen shake</span><input type="checkbox" ${s.shake ? 'checked' : ''} data-k="shake" style="pointer-events:auto"><span></span></label>
        <div><div style="margin-bottom:.3em">Controls <small style="color:var(--mist-dim)">(click a key to change it; mouse buttons always strike and cast)</small></div><div class="binds"></div></div>
        <div class="actions" style="justify-content:space-between"><button class="btn quiet" data-k="reset">Erase progress</button><button class="btn" data-k="back">Back</button></div>`;
      const binds = card.querySelector('.binds')!;
      for (const a of Object.keys(ACTION_LABELS) as ActionName[]) {
        const lab = h('span', '', esc(ACTION_LABELS[a]));
        const b = h('button', '', esc(s.bindings[a].map((c) => this.input.keyLabel(c)).join(' / ')));
        b.addEventListener('click', () => {
          b.classList.add('listening');
          b.textContent = 'Press a key';
          this.input.captureNext = (code) => {
            if (code !== 'Escape') {
              // a key does one thing: an action that loses it inherits this action's old key (a swap), never nothing
              const old = s.bindings[a][0];
              for (const k of Object.keys(s.bindings) as ActionName[]) {
                if (k === a || !s.bindings[k].includes(code)) continue;
                const rest = s.bindings[k].filter((c) => c !== code);
                s.bindings[k] = rest.length ? rest : old && old !== code ? [old] : rest;
              }
              s.bindings[a] = [code, ...s.bindings[a].filter((c) => c !== code && c.startsWith('Arrow'))].slice(0, 2);
              apply(s);
            }
            render();
          };
        });
        binds.append(lab, b);
      }
      card.querySelectorAll<HTMLInputElement>('input[type=range]').forEach((r) =>
        r.addEventListener('input', () => {
          const k = r.dataset.k as 'music' | 'sfx';
          s[k] = Number(r.value) / 100;
          (r.nextElementSibling as HTMLElement).textContent = r.value;
          apply(s);
        }),
      );
      card.querySelector<HTMLInputElement>('[data-k=shake]')!.addEventListener('change', (e) => {
        s.shake = (e.target as HTMLInputElement).checked;
        apply(s);
      });
      let armed = false;
      const resetBtn = card.querySelector<HTMLButtonElement>('[data-k=reset]')!;
      resetBtn.addEventListener('click', () => {
        if (!armed) {
          armed = true;
          resetBtn.textContent = 'Click again to erase';
          return;
        }
        reset();
      });
      card.querySelector('[data-k=back]')!.addEventListener('click', back);
    };
    render();
    this.open(card);
  }

  complete(stats: { title: string; area: string; time: number; kills: number; deaths: number; fusions: number; totalFusions: number }): Promise<void> {
    return new Promise((resolve) => {
      const m = Math.floor(stats.time / 60);
      const s = Math.floor(stats.time % 60);
      const card = h('div', 'panel card');
      card.innerHTML = `<div class="rarity mythic">${esc(stats.area)}</div><h2>${esc(stats.title)}</h2>
        <dl class="role">
          <dt>Time</dt><dd>${m}m ${String(s).padStart(2, '0')}s</dd>
          <dt>Fusions</dt><dd>${stats.fusions} of ${stats.totalFusions} discovered</dd>
          <dt>Defeated</dt><dd>${stats.kills} creatures</dd>
          <dt>Falls</dt><dd>${stats.deaths}</dd>
        </dl>
        <p>The Spire beyond the Knight opens with the next expedition. Until then, both regions are yours: every fusion you have not cast yet is still out there, and the Codex shows where.</p>
        <div class="actions"><button class="btn">Keep exploring</button></div>`;
      const close = this.open(card, (e) => this.confirmKeys(e) && done());
      const done = () => {
        close();
        resolve();
      };
      card.querySelector('button')!.addEventListener('click', done);
    });
  }

  // ------------------------------------------------------------------ touch

  enableTouch(): void {
    if (this.touch) return;
    this.touch = true;
    document.body.classList.add('touch');
    const wrap = h('div', 'touch');
    const zone = h('div', 'stick-zone');
    const stick = h('div', 'stick', '<i></i>');
    zone.append(stick);
    const knob = stick.querySelector('i')!;
    let id: number | null = null;
    let ox = 0;
    let oy = 0;
    zone.addEventListener('pointerdown', (e) => {
      id = e.pointerId;
      zone.setPointerCapture(id);
      const r = this.root.getBoundingClientRect();
      ox = e.clientX - r.left;
      oy = e.clientY - r.top;
      stick.style.left = `${ox}px`;
      stick.style.top = `${oy}px`;
      stick.classList.add('on');
      this.input.setTouchMove(0, 0);
    });
    const move = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      const r = this.root.getBoundingClientRect();
      let dx = e.clientX - r.left - ox;
      let dy = e.clientY - r.top - oy;
      const d = Math.hypot(dx, dy);
      const max = 40;
      if (d > max) {
        dx = (dx / d) * max;
        dy = (dy / d) * max;
      }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      const k = d < 6 ? 0 : 1;
      this.input.setTouchMove((dx / max) * k, (dy / max) * k);
    };
    const end = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = null;
      stick.classList.remove('on');
      knob.style.transform = '';
      this.input.setTouchMove(0, 0);
    };
    zone.addEventListener('pointermove', move);
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);
    const btn = (cls: string, label: string, action: 'attack' | 'echo' | 'dodge' | 'swap' | 'interact', repeat = false) => {
      const b = h('button', `tbtn ${cls}`, label);
      b.setAttribute('aria-label', label);
      let timer = 0;
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        b.classList.add('pressed');
        this.input.press(action);
        if (repeat) timer = window.setInterval(() => this.input.press(action), 270);
      });
      const up = () => {
        b.classList.remove('pressed');
        clearInterval(timer);
      };
      b.addEventListener('pointerup', up);
      b.addEventListener('pointercancel', up);
      b.addEventListener('pointerleave', up);
      return b;
    };
    const echoBtn = btn('echo', 'Echo', 'echo');
    this.interactBtn = btn('interact', 'Use', 'interact');
    wrap.append(zone, btn('attack', 'Strike', 'attack', true), echoBtn, btn('dodge', 'Dodge', 'dodge'), btn('swap', '⇄', 'swap'), this.interactBtn);
    this.root.prepend(wrap);
  }
}
