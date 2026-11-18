import type { ActionName, Settings } from '../game/save.ts';
import type { Input } from '../input/Input.ts';
import { curatedFusions, ECHOES, fusionId, getFusion } from '../sim/echo/data.ts';
import { ALL_ECHOES, type EchoId } from '../sim/echo/types.ts';
import { glyphUrl } from './glyphs.ts';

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
}

const h = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = ''): HTMLElementTagNameMap[K] => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (html) el.innerHTML = html;
  return el;
};

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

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
    root.append(vitals, this.objective, corner, this.resonator, this.hintEl, this.fadeEl, this.modalLayer);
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
    const key = `${s.slots[0]}|${s.slots[1]}`;
    if (L.slots !== key) {
      this.setSocket(this.sockA, s.slots[0]);
      this.setSocket(this.sockB, s.slots[1]);
      const [a, b] = s.slots;
      this.lens.style.setProperty('--ca', a ? ECHOES[a].color : '#444');
      this.lens.style.setProperty('--cb', b ? ECHOES[b].color : a ? ECHOES[a].color : '#444');
      const name = a && b ? getFusion(a, b).name : a ? ECHOES[a].name : 'No echo';
      this.fusionName.innerHTML = `<span>${esc(name)}</span>${a ? `<span class="cost">${s.cost}</span>` : ''}`;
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

  private open(content: HTMLElement, onKey?: (e: KeyboardEvent) => void): () => void {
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

  private confirmKeys = (e: KeyboardEvent) => e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyE' || e.code === 'KeyJ';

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

  codex(owned: Set<EchoId>, slots: [EchoId | null, EchoId | null], discovered: Set<string>, setSlots: (s: [EchoId | null, EchoId | null]) => void): void {
    let sel: 0 | 1 = 0;
    const cur: [EchoId | null, EchoId | null] = [slots[0], slots[1]];
    const wrap = h('div', 'panel codex');
    const render = () => {
      const left = h('div');
      left.innerHTML = '<h3>Resonator</h3>';
      const lo = h('div', 'loadout');
      ([0, 1] as const).forEach((i) => {
        const b = h('button', `socket-btn${sel === i ? ' sel' : ''}`);
        const id = cur[i];
        b.innerHTML = `${id ? `<img class="glyph" alt="" src="${glyphUrl(id)}">` : ''}<span>${i === 0 ? 'First' : 'Second'}: ${id ? esc(ECHOES[id].name) : 'empty'}</span>`;
        b.setAttribute('aria-pressed', String(sel === i));
        b.addEventListener('click', () => {
          sel = i;
          render();
        });
        lo.append(b);
      });
      left.append(lo);
      const fusionNow = cur[0] && cur[1] ? getFusion(cur[0], cur[1]) : null;
      const now = h('p');
      now.style.cssText = 'margin:0 0 .6em;color:var(--mist-dim);font-size:.9em';
      now.textContent = fusionNow ? `${fusionNow.name}: ${fusionNow.text}` : 'Choose a socket, then pick an echo for it.';
      left.append(now);
      const list = h('div', 'echo-list');
      for (const id of ALL_ECHOES) {
        const have = owned.has(id);
        const b = h('button', `echo-item${have ? '' : ' locked'}`);
        b.innerHTML = `<img class="glyph" alt="" src="${glyphUrl(id, !have)}"><span>${have ? `${esc(ECHOES[id].name)}<br><small style="color:var(--mist-dim)">${esc(ECHOES[id].carrierText)}</small>` : 'Unknown echo'}</span><span class="tag">${cur[0] === id ? 'first' : cur[1] === id ? 'second' : ''}</span>`;
        if (have) {
          b.addEventListener('click', () => {
            const other = sel === 0 ? 1 : 0;
            if (cur[other] === id) cur[other] = cur[sel];
            cur[sel] = id;
            setSlots([cur[0], cur[1]]);
            render();
          });
        } else b.disabled = true;
        list.append(b);
      }
      left.append(list);
      const right = h('div');
      const known = curatedFusions().filter((f) => discovered.has(fusionId(f.carrier, f.infusion))).length;
      right.innerHTML = `<h3>Fusions ${known}/${curatedFusions().length}</h3>`;
      const grid = h('div', 'fusion-grid');
      for (const f of curatedFusions()) {
        const d = discovered.has(fusionId(f.carrier, f.infusion));
        const cell = h('div', `fusion-cell${d ? '' : ' unknown'}`);
        cell.innerHTML = `<div class="pair"><img alt="" src="${glyphUrl(f.carrier, !owned.has(f.carrier))}"><img alt="" src="${glyphUrl(f.infusion, !owned.has(f.infusion))}"><span>&nbsp;${d ? esc(f.name) : 'Undiscovered'}</span></div>${d ? `<div class="txt">${esc(f.text)}</div>` : ''}`;
        grid.append(cell);
      }
      right.append(grid);
      const close = h('div', 'actions');
      close.style.gridColumn = '1 / -1';
      const cb = h('button', 'btn', 'Close');
      cb.addEventListener('click', () => this.closeModal());
      close.append(cb);
      wrap.replaceChildren(left, right, close);
    };
    render();
    this.open(wrap);
  }

  pause(handlers: { resume: () => void; codex: () => void; settings: () => void }): void {
    const card = h('div', 'panel card');
    card.innerHTML = `<h2>Paused</h2><p>Your progress is saved at every lantern and every new echo.</p>
      <div class="actions" style="justify-content:flex-start;flex-wrap:wrap">
        <button class="btn" data-k="resume">Resume</button>
        <button class="btn quiet" data-k="codex">Codex</button>
        <button class="btn quiet" data-k="settings">Settings</button>
      </div>`;
    this.open(card);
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

  complete(stats: { time: number; kills: number; deaths: number; fusions: number; totalFusions: number }): Promise<void> {
    return new Promise((resolve) => {
      const m = Math.floor(stats.time / 60);
      const s = Math.floor(stats.time % 60);
      const card = h('div', 'panel card');
      card.innerHTML = `<div class="rarity mythic">Whispering Grove</div><h2>The grove is quiet again</h2>
        <dl class="role">
          <dt>Time</dt><dd>${m}m ${String(s).padStart(2, '0')}s</dd>
          <dt>Fusions</dt><dd>${stats.fusions} of ${stats.totalFusions} discovered</dd>
          <dt>Defeated</dt><dd>${stats.kills} creatures</dd>
          <dt>Falls</dt><dd>${stats.deaths}</dd>
        </dl>
        <p>The road north leads to the Shattered Crossing, which opens in the next build. Until then, the grove is yours: every fusion you have not found yet is still out there.</p>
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
