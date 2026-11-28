import type { ActionName, Settings } from '../game/save.ts';
import type { Input } from '../input/Input.ts';
import { allFusions, ECHOES, fusionCost, fusionId, getFusion } from '../sim/echo/data.ts';
import { UPGRADES, type UpgradeId } from '../sim/upgrades.ts';
import { ALL_ECHOES, type EchoId } from '../sim/echo/types.ts';
import { glyphUrl } from './glyphs.ts';
import { N } from '../i18n/mark.ts';
import { L, LOCALES, LOCALE_NAMES, getLocale, type Locale } from '../i18n/index.ts';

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

const ROLE_LABEL: Record<string, string> = { damage: N('Damage'), control: N('Control'), mobility: N('Mobility'), defense: N('Defense'), utility: N('Utility') };
const CATEGORY_LABEL: Record<string, string> = { flame: N('Flame'), force: N('Force'), space: N('Space'), time: N('Time') };
const RARITY_LABEL: Record<string, string> = { common: N('common'), rare: N('rare'), mythic: N('mythic') };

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
  up: N('Move up'),
  down: N('Move down'),
  left: N('Move left'),
  right: N('Move right'),
  attack: N('Strike'),
  echo: N('Cast echo'),
  dodge: N('Dodge'),
  swap: N('Swap echo order'),
  interact: N('Interact'),
  codex: N('Codex'),
  pause: N('Pause'),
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
  /** Language picked in Settings (the game layer saves and reloads). */
  onLocaleChange: (l: Locale) => void = () => {};

  constructor(root: HTMLElement, input: Input) {
    this.root = root;
    this.input = input;
    // vitals
    const vitals = h('div', 'vitals');
    this.beadWrap = h('div', 'beads');
    this.beadWrap.setAttribute('aria-label', L('Health'));
    this.thread = h('div', 'thread');
    this.thread.setAttribute('aria-label', L('Resonance'));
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
    codexBtn.title = L('Codex');
    codexBtn.setAttribute('aria-label', L('Open codex'));
    codexBtn.addEventListener('click', () => this.onCodexClick());
    const pauseBtn = h('button', 'icon-btn', ICON_PAUSE);
    pauseBtn.title = L('Pause');
    pauseBtn.setAttribute('aria-label', L('Pause'));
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
    const M = this.last;
    if (M.maxHp !== s.maxHp) {
      this.beadWrap.innerHTML = '';
      this.beads = Array.from({ length: s.maxHp }, () => this.beadWrap.appendChild(h('i', 'bead')));
      M.maxHp = s.maxHp;
      M.hp = -1;
    }
    if (M.hp !== s.hp) {
      const prev = typeof M.hp === 'number' ? M.hp : s.hp;
      this.beads.forEach((b, i) => {
        b.classList.toggle('empty', i >= s.hp);
        if (i >= s.hp && i < prev) {
          b.classList.remove('lost');
          void b.offsetWidth;
          b.classList.add('lost');
        }
      });
      M.hp = s.hp;
    }
    const resPct = Math.round((s.res / s.resMax) * 100);
    if (M.res !== resPct) {
      this.threadFill.style.width = `${resPct}%`;
      M.res = resPct;
    }
    const costPct = Math.round((s.cost / s.resMax) * 100);
    if (M.cost !== costPct) {
      this.threadCost.style.left = `${costPct}%`;
      this.threadCost.style.display = s.cost > 0 ? '' : 'none';
      M.cost = costPct;
    }
    const short = s.res < s.cost;
    if (M.short !== short) {
      this.thread.classList.toggle('short', short);
      M.short = short;
    }
    const objText = s.objective ?? '';
    if (M.obj !== objText) {
      this.objective.textContent = objText;
      this.objective.style.opacity = objText ? '1' : '0';
      this.objective.classList.remove('fresh');
      void this.objective.offsetWidth;
      this.objective.classList.add('fresh');
      M.obj = objText;
    }
    const key = `${s.slots[0]}|${s.slots[1]}|${s.discovered}`;
    if (M.slots !== key) {
      this.setSocket(this.sockA, s.slots[0]);
      this.setSocket(this.sockB, s.slots[1]);
      const [a, b] = s.slots;
      this.lens.style.setProperty('--ca', a ? ECHOES[a].color : '#444');
      this.lens.style.setProperty('--cb', b ? ECHOES[b].color : a ? ECHOES[a].color : '#444');
      const name = a && b ? (s.discovered ? L(getFusion(a, b).name) : L('Untried fusion')) : a ? L(ECHOES[a].name) : L('No echo');
      this.fusionName.innerHTML = `<span>${esc(name)}</span>${a ? `<span class="cost">${s.cost}</span>` : ''}`;
      this.fusionName.classList.toggle('untried', !s.discovered);
      this.swapHint.innerHTML = a && b ? `<span class="chip">${esc(this.input.labelFor('swap'))}</span> ${esc(L('swap order'))}` : '';
      this.resonator.style.visibility = a ? 'visible' : 'hidden';
      M.slots = key;
    }
    const ready = s.cd <= 0 && !short && !!s.slots[0];
    if (M.ready !== ready) {
      this.resonator.classList.toggle('ready', ready);
      M.ready = ready;
    }
    const cd = Math.round(s.cd * 100);
    if (M.cd !== cd) {
      this.cdEl.style.setProperty('--cd', `${cd}%`);
      M.cd = cd;
    }
    const bossKey = s.boss ? `${s.boss.name}|${Math.ceil(s.boss.hp)}|${s.boss.phase}` : '';
    if (M.boss !== bossKey) {
      this.bossEl.classList.toggle('show', !!s.boss);
      if (s.boss) {
        this.bossName.textContent = L(s.boss.name);
        this.bossFill.style.width = `${Math.max(0, (s.boss.hp / s.boss.max) * 100)}%`;
        this.bossEl.classList.toggle('phase2', s.boss.phase > 1);
      }
      M.boss = bossKey;
    }
    if (this.interactBtn && M.interact !== s.canInteract) {
      this.interactBtn.classList.toggle('show', s.canInteract);
      M.interact = s.canInteract;
    }
  }

  private setSocket(el: HTMLElement, id: EchoId | null): void {
    el.classList.toggle('empty', !id);
    const img = el.querySelector('img')!;
    if (id) {
      img.src = glyphUrl(id);
      img.alt = L(ECHOES[id].name);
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
      move: t ? L('the left stick') : chip(this.input.movementLabel()),
      attack: t ? L('the strike button') : `${chip(L('Click'))}`,
      echo: t ? L('the echo button') : `${chip(L('Right click'))}`,
      dodge: t ? L('the dodge button') : chip(this.input.labelFor('dodge')),
      swap: t ? L('the swap button') : chip(this.input.labelFor('swap')),
      interact: t ? L('the hand button') : chip(this.input.labelFor('interact')),
      codex: t ? L('the book button') : chip(this.input.labelFor('codex')),
    };
    return esc(text).replace(/\{(\w+)\}/g, (_, k: string) => map[k] ?? k);
  }

  hint(text: string, ms = 4500): void {
    this.hintEl.innerHTML = this.controls(L(text));
    this.hintEl.classList.add('show');
    clearTimeout(this.hintTimer);
    this.hintTimer = window.setTimeout(() => this.hintEl.classList.remove('show'), ms);
  }

  /** Discreet discovery notice: never takes control away from the player. */
  discovery(a: EchoId, b: EchoId, found: number, total: number): void {
    const f = getFusion(a, b);
    this.toastEl.innerHTML = `<img class="glyph" alt="" src="${glyphUrl(a)}"><img class="glyph" alt="" src="${glyphUrl(b)}"><span><b>${esc(L(f.name))}</b><small>${esc(L('New fusion, {a} of {b}', { a: found, b: total }))}</small></span>`;
    this.toastEl.classList.remove('show');
    void this.toastEl.offsetWidth;
    this.toastEl.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastEl.classList.remove('show'), 3200);
  }

  /** A discreet notice with custom (already escaped) content: relics, secrets (Phase 7). */
  toastHtml(html: string, ms = 3600): void {
    this.toastEl.innerHTML = html;
    this.toastEl.classList.remove('show');
    void this.toastEl.offsetWidth;
    this.toastEl.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastEl.classList.remove('show'), ms);
  }

  /** Area name when entering a new region. */
  banner(name: string): void {
    this.bannerEl.textContent = L(name);
    this.bannerEl.classList.remove('show');
    void this.bannerEl.offsetWidth;
    this.bannerEl.classList.add('show');
  }

  upgradeCard(id: UpgradeId): Promise<void> {
    const u = UPGRADES[id];
    return new Promise((resolve) => {
      const card = h('div', 'panel card');
      card.innerHTML = `<div class="rarity mythic">${esc(L('Permanent upgrade'))}</div><h2>${esc(L(u.name))}</h2><p>${esc(L(u.text))}</p><div class="actions"><button class="btn">${esc(L('Keep it'))}</button></div>`;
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
    this.fadeEl.textContent = text ? L(text) : '';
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
          <div><div class="rarity ${info.rarity}">${esc(L('New echo, {r}', { r: L(RARITY_LABEL[info.rarity]) }))}</div><h2>${esc(L(info.name))}</h2></div></div>
        <p>${esc(L(info.lore))}</p>
        <dl class="role">
          <dt>${esc(L('First'))}</dt><dd>${esc(L(info.carrierText))}</dd>
          <dt>${esc(L('Second'))}</dt><dd>${esc(L(info.infusionText))}</dd>
          <dt>${esc(L('World'))}</dt><dd>${esc(L(info.worldText))}</dd>
        </dl>
        <div class="actions"><button class="btn">${esc(L('Got it'))}</button></div>`;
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
          <div class="rarity mythic">${esc(L('Fusion discovered'))}</div>
          <h2>${esc(L(f.name))}</h2>
          <p>${esc(L(f.text))}</p>
        </div>
        <div class="recipe">${this.controls(L('{a} first, {b} second. {swap} reverses them into a different power.', { a: L(ECHOES[a].name), b: L(ECHOES[b].name) }))}</div>
        <div class="actions"><button class="btn">${esc(L('Try it'))}</button></div>`;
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
      const name = (e: EchoId | null) => (e ? L(ECHOES[e].name) : L('empty'));
      card.innerHTML = `
        <h2>${esc(L('Place {name}', { name: L(ECHOES[id].name) }))}</h2>
        <p>${esc(L('Your Resonator holds two echoes. The first one decides the action, the second one changes it.'))}</p>
        <div class="row"></div>
        <div class="actions"><button class="btn quiet" data-k="keep">${esc(L('Keep current pair'))}</button></div>`;
      const row = card.querySelector('.row')!;
      ([0, 1] as const).forEach((i) => {
        const b = h('button', 'socket-btn');
        b.innerHTML = `${slots[i] ? `<img class="glyph" alt="" src="${glyphUrl(slots[i]!)}">` : ''} ${esc(i === 0 ? L('Replace first ({name})', { name: name(slots[i]) }) : L('Replace second ({name})', { name: name(slots[i]) }))}`;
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
        b.innerHTML = `${id ? `<img class="glyph" alt="" src="${glyphUrl(id)}">` : ''}<span>${esc(i === 0 ? L('First') : L('Second'))}<br><small>${id ? esc(L(ECHOES[id].name)) : esc(L('empty'))}</small></span>`;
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
        b.innerHTML = `<img class="glyph" alt="" src="${glyphUrl(id, !have)}"><span>${have ? esc(L(ECHOES[id].name)) : '?'}</span>${cur[0] === id ? '<em>1</em>' : cur[1] === id ? '<em>2</em>' : ''}`;
        b.setAttribute('aria-label', have ? L(ECHOES[id].name) : L('Unknown echo'));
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
        d.innerHTML = `<dt>${esc(L('First'))}</dt><dd>${esc(L(e.carrierText))}</dd><dt>${esc(L('Second'))}</dt><dd>${esc(L(e.infusionText))}</dd><dt>${esc(L('World'))}</dt><dd>${esc(L(e.worldText))}</dd><dt>${esc(L('Family'))}</dt><dd>${esc(L('{family}, {cost} resonance, {cd}s', { family: L(CATEGORY_LABEL[e.category]), cost: e.cost, cd: e.cooldown }))}</dd>`;
        left.append(d);
      }
      if (o.upgrades.length) {
        const up = h('div', 'upgrades');
        up.innerHTML = o.upgrades.map((u) => `<span title="${esc(L(UPGRADES[u].text))}">${esc(L(UPGRADES[u].name))}</span>`).join('');
        left.append(up);
      }

      // ---------- right: the 8x8 fusion matrix
      const right = h('div', 'codex-right');
      const found = allFusions().filter((f) => o.discovered.has(fusionId(f.carrier, f.infusion))).length;
      right.innerHTML = `${o.title ? `<div class="rarity mythic forge-title">${esc(o.title)}</div>` : ''}<h3>${esc(L('Fusions'))} <span class="count">${esc(L('{a} of {b}', { a: found, b: allFusions().length }))}</span></h3><p class="matrix-help">${esc(L('Rows are the first echo, columns the second. Tap a pair to equip it.'))}</p>`;
      const m = h('div', 'matrix');
      m.append(h('span', 'mh'));
      for (const c of ALL_ECHOES) m.append(h('span', 'mh', `<img alt="${esc(L(ECHOES[c].name))}" src="${glyphUrl(c, !o.owned.has(c))}">`));
      for (const r of ALL_ECHOES) {
        m.append(h('span', 'mh', `<img alt="${esc(L(ECHOES[r].name))}" src="${glyphUrl(r, !o.owned.has(r))}">`));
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
          cell.setAttribute('aria-label', `${L(ECHOES[r].name)} > ${L(ECHOES[c].name)}: ${known || o.revealNames ? L(getFusion(r, c).name) : L('untried')}`);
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
        const name = known || o.revealNames ? L(f.name) : L('Untried fusion');
        det.innerHTML = `<div class="pair"><img class="glyph" alt="" src="${glyphUrl(ca)}"><img class="glyph" alt="" src="${glyphUrl(cb)}"><b>${esc(name)}</b>${known ? `<span class="tag">${esc(L(ROLE_LABEL[f.role]))}</span>` : ''}</div><p>${known ? esc(L(f.text)) : esc(L('Cast it once to learn what it does.'))}</p><small>${esc(L('{cost} resonance, {cd}s cooldown', { cost: fusionCost(ca, cb, 0.5), cd: ECHOES[ca].cooldown }))}</small>`;
      } else det.innerHTML = `<p>${esc(L('Equip two echoes to forge a fusion.'))}</p>`;
      right.append(det);
      const close = h('div', 'actions');
      close.style.gridColumn = '1 / -1';
      const cbtn = h('button', 'btn', esc(L('Close')));
      cbtn.addEventListener('click', () => this.closeModal());
      close.append(cbtn);
      wrap.replaceChildren(left, right, close);
    };
    render();
    this.open(wrap);
  }

  pause(handlers: { resume: () => void; codex: () => void; settings: () => void; journal?: () => void; prologue?: () => void; abandon?: () => void; mods?: string[] }): void {
    const card = h('div', 'panel card');
    card.innerHTML = `<h2>${esc(L('Paused'))}</h2><p>${esc(handlers.abandon ? L('Expedition in progress. Leaving it ends the run without rewards; nothing you already own is lost.') : L('Your progress is saved at every lantern and every new echo.'))}</p>
      ${handlers.mods?.length ? `<p><b>${esc(L('Modifiers'))}:</b> ${handlers.mods.map(esc).join(', ')}</p>` : ''}
      <div class="actions" style="justify-content:flex-start;flex-wrap:wrap">
        <button class="btn" data-k="resume">${esc(L('Resume'))}</button>
        <button class="btn quiet" data-k="codex">${esc(L('Codex'))}</button>
${handlers.journal ? `<button class="btn quiet" data-k="journal">${esc(L('Journal'))}</button>` : ''}
        <button class="btn quiet" data-k="settings">${esc(L('Settings'))}</button>
        ${handlers.prologue ? `<button class="btn quiet" data-k="prologue">${esc(L('Watch the prologue'))}</button>` : ''}
        ${handlers.abandon ? `<button class="btn quiet" data-k="abandon">${esc(L('Abandon expedition'))}</button>` : ''}
      </div>`;
    this.open(card);
    if (handlers.abandon) card.querySelector('[data-k="abandon"]')!.addEventListener('click', handlers.abandon);
    card.querySelector('[data-k="resume"]')!.addEventListener('click', handlers.resume);
    card.querySelector('[data-k="codex"]')!.addEventListener('click', handlers.codex);
    card.querySelector('[data-k="settings"]')!.addEventListener('click', handlers.settings);
    if (handlers.journal) card.querySelector('[data-k="journal"]')!.addEventListener('click', handlers.journal);
    if (handlers.prologue) card.querySelector('[data-k="prologue"]')!.addEventListener('click', handlers.prologue);
  }

  settings(s: Settings, apply: (s: Settings) => void, reset: () => void, back: () => void): void {
    const card = h('div', 'panel settings');
    const render = () => {
      card.innerHTML = `<h2 style="margin:0">${esc(L('Settings'))}</h2>
        <label class="setting"><span>${esc(L('Language'))}</span><select class="interactive" data-k="locale">${LOCALES.map((l) => `<option value="${l}" ${getLocale() === l ? 'selected' : ''}>${LOCALE_NAMES[l]}</option>`).join('')}</select><span></span></label>
        <label class="setting"><span>${esc(L('Music'))}</span><input type="range" min="0" max="100" value="${Math.round(s.music * 100)}" data-k="music"><span>${Math.round(s.music * 100)}</span></label>
        <label class="setting"><span>${esc(L('Sound'))}</span><input type="range" min="0" max="100" value="${Math.round(s.sfx * 100)}" data-k="sfx"><span>${Math.round(s.sfx * 100)}</span></label>
        <label class="setting"><span>${esc(L('Screen shake'))}</span><input type="checkbox" ${s.shake ? 'checked' : ''} data-k="shake" style="pointer-events:auto"><span></span></label>
        <div><div style="margin-bottom:.3em">${esc(L('Controls'))} <small style="color:var(--mist-dim)">${esc(L('(click a key to change it; mouse buttons always strike and cast)'))}</small></div><div class="binds"></div></div>
        <div class="actions" style="justify-content:space-between"><button class="btn quiet" data-k="reset">${esc(L('Erase progress'))}</button><button class="btn" data-k="back">${esc(L('Back'))}</button></div>`;
      card.querySelector<HTMLSelectElement>('[data-k=locale]')!.addEventListener('change', (e) => {
        s.locale = (e.target as HTMLSelectElement).value as Locale;
        apply(s);
        this.onLocaleChange(s.locale);
      });
      const binds = card.querySelector('.binds')!;
      for (const a of Object.keys(ACTION_LABELS) as ActionName[]) {
        const lab = h('span', '', esc(L(ACTION_LABELS[a])));
        const b = h('button', '', esc(s.bindings[a].map((c) => this.input.keyLabel(c)).join(' / ')));
        b.addEventListener('click', () => {
          b.classList.add('listening');
          b.textContent = L('Press a key');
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
          resetBtn.textContent = L('Click again to erase');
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
      card.innerHTML = `<div class="rarity mythic">${esc(L(stats.area))}</div><h2>${esc(L(stats.title))}</h2>
        <dl class="role">
          <dt>${esc(L('Time'))}</dt><dd>${m}m ${String(s).padStart(2, '0')}s</dd>
          <dt>${esc(L('Fusions'))}</dt><dd>${esc(L('{a} of {b} discovered', { a: stats.fusions, b: stats.totalFusions }))}</dd>
          <dt>${esc(L('Defeated'))}</dt><dd>${esc(L('{n} creatures', { n: stats.kills }))}</dd>
          <dt>${esc(L('Falls'))}</dt><dd>${stats.deaths}</dd>
        </dl>
        <p>${esc(L('The Spire beyond the Knight is open. Climb it: a village waits at the top, with a forge, a table of expeditions and a crystal that remembers.'))}</p>
        <div class="actions"><button class="btn">${esc(L('Onward'))}</button></div>`;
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
    const echoBtn = btn('echo', L('Echo'), 'echo');
    this.interactBtn = btn('interact', L('Use'), 'interact');
    wrap.append(zone, btn('attack', L('Strike'), 'attack', true), echoBtn, btn('dodge', L('Dodge'), 'dodge'), btn('swap', '⇄', 'swap'), this.interactBtn);
    this.root.prepend(wrap);
  }
}
