/**
 * Phase 7 UI: notices when a relic, a secret or a mystery is found, and the Collection
 * (Lost Relics, secrets by place, mystery chains, scenes to watch again). Shown as tabs in
 * the Refuge's Memory Archive and from the Journal.
 */
import { buildSecrets } from '../art/secrets.ts';
import type { SaveData } from '../game/save.ts';
import { L } from '../i18n/index.ts';
import { N } from '../i18n/mark.ts';
import { CHAINS, COLLECTION, RELICS, relicById, secretById, SECRETS, type SecretArea } from '../secrets/data.ts';
import { MEMORIES, REPLAYABLE, SCENE_TITLES } from '../story/script.ts';
import { esc, h, type UI } from './UI.ts';

let sheet: ReturnType<typeof buildSecrets> | null = null;
const icons = new Map<string, string>();

/** Data-URL of a relic's pixel icon (cut from the secrets sheet, built once). */
export function relicIconUrl(id: string): string {
  const hit = icons.get(id);
  if (hit) return hit;
  sheet ??= buildSecrets();
  const fr = sheet.frames[`r_${id}`];
  const c = document.createElement('canvas');
  c.width = 14;
  c.height = 14;
  if (fr) c.getContext('2d')!.drawImage(sheet.canvas, fr[0], fr[1], fr[2], fr[3], 0, 0, fr[2], fr[3]);
  const url = c.toDataURL();
  icons.set(id, url);
  return url;
}

const AREA_NAMES: Record<SecretArea, string> = { grove: N('Whispering Grove'), crossing: N('Shattered Crossing'), refuge: N('The Hollow Refuge') };
const CAT_NAMES = { secret: N('Secret'), egg: N('Easter egg'), mystery: N('Mystery') } as const;

export const relicsFound = (s: SaveData): number => COLLECTION.filter((r) => s.world.relics.includes(r.id)).length;
export const secretsFound = (s: SaveData): number => SECRETS.filter((x) => s.world.secrets.includes(x.id)).length;

export function relicToast(ui: UI, save: SaveData, id: string): void {
  const r = relicById(id);
  if (!r) return;
  const sub = r.unique ? L('A unique artefact') : L('Lost Relic, {a} of {b}', { a: relicsFound(save), b: COLLECTION.length });
  ui.toastHtml(`<img class="relic-ico" alt="" src="${relicIconUrl(id)}"><span><b>${esc(L(r.name))}</b><small>${esc(sub)}</small></span>`, 4200);
}

export function foundToast(ui: UI, save: SaveData, id: string): void {
  const s = secretById(id);
  if (!s) return;
  ui.toastHtml(`<span class="secret-star" aria-hidden="true">✦</span><span><b>${esc(L(s.name))}</b><small>${esc(L(CAT_NAMES[s.cat]))} · ${esc(L('{a} of {b} found', { a: secretsFound(save), b: SECRETS.length }))}</small></span>`, 4200);
}

export function chainToast(ui: UI, id: string): void {
  const c = CHAINS.find((x) => x.id === id);
  if (!c) return;
  ui.toastHtml(`<span class="secret-star" aria-hidden="true">✧</span><span><b>${esc(L(c.name))}</b><small>${esc(L(c.done))}</small></span>`, 5200);
}

// ------------------------------------------------------------------ the Collection

function relicsHtml(save: SaveData): string {
  const n = save.world.relics.length;
  const row = (id: string) => {
    const r = relicById(id)!;
    if (save.world.relics.includes(id))
      return `<li class="relic have"><img alt="" src="${relicIconUrl(id)}"><div><b>${esc(L(r.name))}</b><span>${esc(L(r.desc))}</span><small>${esc(L(r.origin))} · ${esc(L(r.link))}</small><i>${esc(L(r.story))}</i></div></li>`;
    const clue = n >= r.hintAfter ? L(r.hint) : L('Not found yet.');
    return `<li class="relic"><span class="relic-q">?</span><div><b>???</b><span>${esc(clue)}</span><small>${esc(L(AREA_NAMES[r.area]))}</small></div></li>`;
  };
  const unique = RELICS.filter((r) => r.unique && save.world.relics.includes(r.id));
  return `<p class="col-sum">${esc(L('Lost Relics: things from moments the Fracture erased. {a} of {b} recovered.', { a: relicsFound(save), b: COLLECTION.length }))}</p>
    <ul class="relics">${COLLECTION.map((r) => row(r.id)).join('')}${unique.map((r) => row(r.id)).join('')}</ul>`;
}

function secretsHtml(save: SaveData): string {
  const found = secretsFound(save);
  const areas = (['grove', 'crossing', 'refuge'] as SecretArea[]).map((a) => {
    const list = SECRETS.filter((s) => s.area === a);
    const have = list.filter((s) => save.world.secrets.includes(s.id));
    const items = list
      .map((s) => {
        if (save.world.secrets.includes(s.id)) return `<li class="have"><b>✦ ${esc(L(s.name))}</b><span>${esc(L(s.note))}</span></li>`;
        return `<li><b>? ? ?</b><span>${esc(found >= s.hintAfter ? L(s.hint) : L('Something here is still hidden.'))}</span></li>`;
      })
      .join('');
    return `<h3>${esc(L(AREA_NAMES[a]))} <span class="count">${have.length}/${list.length}</span></h3><ul class="secret-list">${items}</ul>`;
  });
  const chains = CHAINS.map((c) => {
    const done = save.world.secrets.includes(c.id);
    const step = (need: string) =>
      need.startsWith('flag:') ? save.world.flags.includes(need.slice(5)) : need.startsWith('mem:') ? save.story.memories.includes(need) : need.startsWith('scene:') ? save.story.seen.includes(need) : need.startsWith('relic:') ? save.world.relics.includes(need) : save.world.secrets.includes(need);
    const started = c.steps.some((st) => step(st.need));
    const steps = c.steps.map((st) => `<li class="${step(st.need) ? 'have' : ''}">${step(st.need) ? '✓' : '·'} ${esc(step(st.need) || started ? L(st.label) : '???')}</li>`).join('');
    return `<div class="chain ${done ? 'done' : ''}"><b>${esc(started || done ? L(c.name) : '???')}</b><ul>${steps}</ul>${done ? `<small>${esc(L(c.done))}</small>` : ''}</div>`;
  }).join('');
  return `<p class="col-sum">${esc(L('{a} of {b} secrets found.', { a: found, b: SECRETS.length }))}</p>
    <h3>${esc(L('Mysteries'))}</h3><div class="chains">${chains}</div>${areas.join('')}`;
}

/** What can be watched again: Echo Memories recovered and story scenes already seen. */
export function replayList(save: SaveData): { id: string; title: string; kind: 'memory' | 'scene' }[] {
  const out: { id: string; title: string; kind: 'memory' | 'scene' }[] = [];
  for (const m of MEMORIES) if (save.story.memories.includes(m.id) && m.steps.length) out.push({ id: m.id, title: m.title, kind: 'memory' });
  for (const id of REPLAYABLE) if (save.story.seen.includes(id)) out.push({ id, title: SCENE_TITLES[id] ?? id, kind: 'scene' });
  return out;
}

function replaysHtml(save: SaveData, canReplay: boolean): string {
  const list = replayList(save);
  if (!list.length) return `<p class="j-empty">${esc(L('Scenes you have seen and memories you recover can be watched again here.'))}</p>`;
  return `${canReplay ? '' : `<p class="col-sum">${esc(L('Replays are not available during an expedition.'))}</p>`}<ul class="replays">${list
    .map((r) => `<li><span><b>${esc(L(r.title))}</b><small>${esc(r.kind === 'memory' ? L('Echo Memory') : L('Scene'))}</small></span><button class="btn quiet" data-replay="${esc(r.id)}" ${canReplay ? '' : 'disabled'}>${esc(L('Watch'))}</button></li>`)
    .join('')}</ul>`;
}

export type CollectionTab = 'relics' | 'secrets' | 'replays';

/** The body of a Collection tab (used by the Archive and by the Journal's Collection card). */
export function collectionBody(tab: CollectionTab, save: SaveData, canReplay: boolean): string {
  return tab === 'relics' ? relicsHtml(save) : tab === 'secrets' ? secretsHtml(save) : replaysHtml(save, canReplay);
}

/** Wires the replay buttons inside a rendered Collection body. */
export function bindReplays(root: HTMLElement, replay: ((id: string) => void) | null): void {
  root.querySelectorAll<HTMLButtonElement>('[data-replay]').forEach((b) => b.addEventListener('click', () => replay?.(b.dataset.replay!)));
}

/** The Collection as its own card (opened from the Journal). */
export function collection(ui: UI, save: SaveData, back: () => void, replay: ((id: string) => void) | null): void {
  const card = h('div', 'panel card wide archive-ui collection');
  let tab: CollectionTab = 'relics';
  const render = () => {
    const tabs: [CollectionTab, string][] = [
      ['relics', L('Lost Relics')],
      ['secrets', L('Secrets')],
      ['replays', L('Replays')],
    ];
    card.innerHTML = `<div class="rarity mythic">${esc(L('Memory Archive'))}</div><h2>${esc(L('Collection'))}</h2>
      <div class="tabs">${tabs.map(([k, t]) => `<button class="tab ${k === tab ? 'on' : ''}" data-tab="${k}">${esc(t)}</button>`).join('')}</div>
      <div class="arch-body">${collectionBody(tab, save, !!replay)}</div>
      <div class="actions"><button class="btn" data-k="back">${esc(L('Back'))}</button></div>`;
    card.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((b) =>
      b.addEventListener('click', () => {
        tab = b.dataset.tab as CollectionTab;
        render();
      }),
    );
    bindReplays(card, replay);
    card.querySelector('[data-k=back]')!.addEventListener('click', back);
  };
  render();
  ui.open(card, (e) => e.code === 'Escape' && back());
}
