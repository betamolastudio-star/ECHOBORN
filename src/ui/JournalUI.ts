/**
 * The Journal: where the story stands, in one window. The chapter objective, the latest
 * discovery, the people met (one line each, which changes as you learn more) and the Echo
 * Memories recovered. No side quests: the main thread stays clear.
 */
import { portraitUrl, type PortraitId } from '../art/characters.ts';
import type { SaveData } from '../game/save.ts';
import { L } from '../i18n/index.ts';
import { N } from '../i18n/mark.ts';
import { chapterProgress, mainQuest } from '../story/quests.ts';
import { MEMORIES } from '../story/script.ts';
import type { CharacterId } from '../story/state.ts';
import { esc, h, type UI } from './UI.ts';
import { relicsFound, secretsFound } from './SecretsUI.ts';
import { COLLECTION, SECRETS } from '../secrets/data.ts';

function personLine(who: CharacterId, save: SaveData): string {
  const st = save.story;
  const seen = (id: string) => st.seen.includes(id);
  switch (who) {
    case 'lyra':
      if (seen('scene:lyra.refuge')) return N('Writes a name every morning: Teo. She knew your scarf before she knew why.');
      if (seen('scene:ruins')) return N('Collects what the Fracture leaves behind. Her mother wrote about a “Chorus”.');
      return N('A collector of echoes who found you in the Grove. She read your name on the ring.');
    case 'orren':
      if (seen('scene:orren.keys')) return N('Built the Resonator the Chorus used to forge a future. He carries it like a debt.');
      return N('The last artificer. The mark on your Resonator is his; he does not remember making it.');
    case 'watcher':
      return N('Seen only from far away. It moves a moment before you do.');
    case 'archivist':
      if (st.archivist) return N('Vael, the keeper who voted no. It guarded the Archive so no one would forge again.');
      return N('Keeps every action anyone ever made, and plays them back.');
  }
}

const PORTRAITS: Record<CharacterId, PortraitId> = { lyra: 'lyra', orren: 'orren', watcher: 'watcher', archivist: 'archivist' };
const NAMES: Record<CharacterId, string> = { lyra: N('Lyra'), orren: N('Orren'), watcher: N('The Watcher'), archivist: N('The Archivist') };

export function journal(ui: UI, save: SaveData, back: () => void, openCollection?: () => void): void {
  const q = mainQuest(save);
  const card = h('div', 'panel card journal');
  const people = save.story.met
    .map((who) => `<li><img alt="" src="${portraitUrl(PORTRAITS[who])}"><div><b>${esc(L(NAMES[who]))}</b><span>${esc(L(personLine(who, save)))}</span></div></li>`)
    .join('');
  const found = MEMORIES.filter((m) => save.story.memories.includes(m.id));
  const memories = found.map((m) => `<li><b>${esc(L(m.title))}</b><span>${esc(L(m.note))}</span></li>`).join('');
  const pct = Math.round(chapterProgress(save) * 100);
  card.innerHTML = `<div class="rarity mythic">${esc(L('Chapter One'))}</div>
    <h2>${esc(L('Journal'))}</h2><p class="j-sub">${esc(L('The Forgotten Futures'))}</p>
    <div class="j-cols">
      <div class="j-col">
        <div class="j-quest"><small>${esc(L('Now'))}</small><b>${esc(L(q.text, q.params))}</b><i style="--p:${pct}%"></i></div>
        ${save.story.discovery ? `<div class="j-disc"><small>${esc(L('Latest discovery'))}</small><span>${esc(L(save.story.discovery))}</span></div>` : ''}
        <h3>${esc(L('Echo Memories'))} <span class="count">${found.length}/${MEMORIES.length}</span></h3>
        ${memories ? `<ul class="j-mem">${memories}</ul>` : `<p class="j-empty">${esc(L('Violet crystals hum where a moment was lost. Touch one with the Resonator.'))}</p>`}
      </div>
      ${people ? `<div class="j-col"><h3>${esc(L('People'))}</h3><ul class="j-people">${people}</ul></div>` : ''}
    </div>
    <div class="j-col-sum"><span>${esc(L('Lost Relics {a}/{b}', { a: relicsFound(save), b: COLLECTION.length }))}</span><span>${esc(L('Secrets {a}/{b}', { a: secretsFound(save), b: SECRETS.length }))}</span></div>
    <div class="actions">${openCollection ? `<button class="btn quiet" data-k="col">${esc(L('Collection'))}</button>` : ''}<button class="btn" data-k="back">${esc(L('Back'))}</button></div>`;
  ui.open(card, (e) => e.code === 'Escape' && back());
  card.querySelector('[data-k=back]')!.addEventListener('click', back);
  card.querySelector('[data-k=col]')?.addEventListener('click', () => openCollection?.());
}
