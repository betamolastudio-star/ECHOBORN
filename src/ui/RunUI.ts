import type { RewardLine } from '../game/meta.ts';
import { L } from '../i18n/index.ts';
import { ECHOES } from '../sim/echo/data.ts';
import type { EchoId } from '../sim/echo/types.ts';
import { RUN_MODS, type RunModId } from '../sim/runmods.ts';
import { glyphUrl } from './glyphs.ts';
import { esc, h, type UI } from './UI.ts';

/** Windows used during an expedition: reward altars, Surge altars, the results screen. */

const TONE: Record<string, string> = { risk: 'mythic', control: 'common', residue: 'rare' };

/** Two run modifiers side by side; resolves with the chosen id (never null: a choice is required). */
export function rewardChoice(ui: UI, offers: string[], active: readonly string[]): Promise<RunModId> {
  return new Promise((resolve) => {
    const card = h('div', 'panel card wide reward-ui');
    card.innerHTML = `<div class="rarity mythic">${esc(L('Altar of the Fracture'))}</div><h2>${esc(L('Choose one'))}</h2>
      <p>${esc(L('It lasts until the end of this expedition.'))}${active.length ? ' ' + esc(L('Active: {list}.', { list: active.map((m) => L(RUN_MODS[m as RunModId]?.name ?? m)).join(', ') })) : ''}</p>
      <div class="charts"></div>`;
    const wrap = card.querySelector('.charts')!;
    const close = ui.open(card);
    for (const id of offers as RunModId[]) {
      const m = RUN_MODS[id];
      const el = h('div', 'chart mod');
      el.innerHTML = `<div class="rarity ${TONE[m.tone]}">${esc(L(m.tone === 'risk' ? 'Fractured' : m.tone === 'control' ? 'Stable' : 'Residue'))}</div>
        <b>${esc(L(m.name))}</b><p>${esc(L(m.boon))}</p>${m.cost ? `<small class="lock">${esc(L(m.cost))}</small>` : ''}`;
      const b = h('button', 'btn', esc(L('Take it')));
      b.addEventListener('click', () => {
        close();
        resolve(id);
      });
      el.append(b);
      wrap.append(el);
    }
  });
}

/** Echo Surge altar: pick one of two offered echoes and the slot it replaces, or keep your pair. */
export function surgeChoice(ui: UI, offer: [EchoId, EchoId], slots: [EchoId | null, EchoId | null]): Promise<{ id: EchoId; slot: 0 | 1 } | null> {
  return new Promise((resolve) => {
    let pickId: EchoId | null = null;
    const card = h('div', 'panel card wide reward-ui');
    const close = ui.open(card, (e) => e.code === 'Escape' && done(null));
    const done = (v: { id: EchoId; slot: 0 | 1 } | null) => {
      close();
      resolve(v);
    };
    const render = () => {
      card.innerHTML = `<div class="rarity rare">${esc(L('Surge altar'))}</div><h2>${esc(pickId ? L('Replace which echo?') : L('Reshape your pair'))}</h2>
        <p>${esc(L('Your current pair: {a} then {b}.', { a: slots[0] ? L(ECHOES[slots[0]].name) : '—', b: slots[1] ? L(ECHOES[slots[1]].name) : '—' }))}</p>
        <div class="charts"></div><div class="actions"><button class="btn quiet" data-k="keep">${esc(L('Keep my pair'))}</button></div>`;
      const wrap = card.querySelector('.charts')!;
      if (!pickId) {
        for (const id of offer) {
          const el = h('div', 'chart mod');
          el.innerHTML = `<div class="row"><img class="glyph" src="${glyphUrl(id)}" alt=""><b>${esc(L(ECHOES[id].name))}</b></div><p>${esc(L(ECHOES[id].carrierText))}</p>`;
          const b = h('button', 'btn', esc(L('Take it')));
          b.addEventListener('click', () => {
            pickId = id;
            render();
          });
          el.append(b);
          wrap.append(el);
        }
      } else {
        ([0, 1] as const).forEach((slot) => {
          const cur = slots[slot];
          const el = h('div', 'chart mod');
          el.innerHTML = `<b>${esc(slot === 0 ? L('First') : L('Second'))}: ${cur ? esc(L(ECHOES[cur].name)) : '—'}</b><p>${esc(L('{new} takes its place.', { new: L(ECHOES[pickId!].name) }))}</p>`;
          const b = h('button', 'btn', esc(L('Replace')));
          b.addEventListener('click', () => done({ id: pickId!, slot }));
          el.append(b);
          wrap.append(el);
        });
      }
      card.querySelector('[data-k=keep]')!.addEventListener('click', () => done(null));
    };
    render();
  });
}

export interface ResultsData {
  cleared: boolean;
  modeName: string;
  time: number;
  lines: RewardLine[];
  paid: number;
  shards: number;
  mods: string[];
  fusions: number;
  challenges: string[];
  newKey: boolean;
  next: string[];
}

/** 'again' starts a new expedition of the same kind at once; 'home' returns to the Refuge. */
export function results(ui: UI, d: ResultsData): Promise<'again' | 'home'> {
  return new Promise((resolve) => {
    const m = Math.floor(d.time / 60);
    const s = Math.floor(d.time % 60);
    const card = h('div', 'panel card results');
    card.innerHTML = `<div class="rarity ${d.cleared ? 'mythic' : 'common'}">${esc(d.modeName)}</div>
      <h2>${esc(d.cleared ? L('Expedition cleared') : L('The echo fades'))}</h2>
      <dl class="role">
        <dt>${esc(L('Time'))}</dt><dd>${m}m ${String(s).padStart(2, '0')}s</dd>
        <dt>${esc(L('Echoes cast'))}</dt><dd>${esc(L('{n} different', { n: d.fusions }))}</dd>
        ${d.mods.length ? `<dt>${esc(L('Modifiers'))}</dt><dd>${d.mods.map((x) => esc(L(RUN_MODS[x as RunModId]?.name ?? x))).join(', ')}</dd>` : ''}
      </dl>
      ${
        d.cleared
          ? `<div class="reward-lines">${d.lines.map((l) => `<div><span>${esc(L(l.label))}</span><b>+${l.shards}</b></div>`).join('')}<div class="total"><span>${esc(L('Memory Shards'))}</span><b>+${d.paid} → ${d.shards}</b></div></div>`
          : `<p>${esc(L('Nothing is lost: your echoes, fusions and shards are safe. Expeditions change every time you set out.'))}</p>`
      }
      ${d.newKey ? `<p class="key-line">${esc(L('A Memory Key resonates in your hand.'))}</p>` : ''}
      ${d.challenges.length ? `<p class="key-line">${esc(L('Mastery: {list}', { list: d.challenges.join(', ') }))}</p>` : ''}
      ${d.next.length ? `<div class="next"><b>${esc(L('Next'))}</b><ul>${d.next.map((n) => `<li>${esc(n)}</li>`).join('')}</ul></div>` : ''}
      <div class="actions"><button class="btn quiet" data-k="home">${esc(L('Return to the Refuge'))}</button><button class="btn" data-k="again">${esc(L('Set out again'))}</button></div>`;
    const close = ui.open(card, (e) => ui.confirmKeys(e) && done('again'));
    const done = (v: 'again' | 'home') => {
      close();
      resolve(v);
    };
    card.querySelector('[data-k=home]')!.addEventListener('click', () => done('home'));
    card.querySelector('[data-k=again]')!.addEventListener('click', () => done('again'));
  });
}
