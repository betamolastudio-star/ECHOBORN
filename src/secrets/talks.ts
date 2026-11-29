/**
 * Lyra and Orren notice what you find. When you talk to them and no important conversation
 * is due, the first discovery they have not commented on yet gets one short exchange
 * (data in src/story/script.ts TALKS), once each. The order is the priority.
 */
import type { SaveData } from '../game/save.ts';
import { hasSecret } from './state.ts';

export interface SecretTalk {
  who: 'lyra' | 'orren';
  id: string;
  /** A secret id (sec:, egg:, myst:) that must have been found. */
  after: string;
  /** Only in this area (the letter is kept by the crystal Lyra watches in the Refuge). */
  where?: string;
}

export const SECRET_TALKS: readonly SecretTalk[] = [
  { who: 'lyra', id: 'talk:lyra.sec.letter', after: 'sec:crossing.letter', where: 'refuge' },
  { who: 'lyra', id: 'talk:lyra.sec.ninth', after: 'myst:ninth' },
  { who: 'lyra', id: 'talk:lyra.sec.chorus', after: 'sec:crossing.chorus' },
  { who: 'lyra', id: 'talk:lyra.sec.stilled', after: 'sec:grove.stilled' },
  { who: 'lyra', id: 'talk:lyra.sec.lantern', after: 'sec:grove.hollowtree' },
  { who: 'lyra', id: 'talk:lyra.sec.council', after: 'egg:council' },
  { who: 'orren', id: 'talk:orren.sec.chorus', after: 'sec:crossing.chorus' },
  { who: 'orren', id: 'talk:orren.sec.well', after: 'sec:refuge.well' },
  { who: 'orren', id: 'talk:orren.sec.letter', after: 'sec:crossing.letter' },
  { who: 'orren', id: 'talk:orren.sec.clock', after: 'sec:crossing.clock' },
  { who: 'orren', id: 'talk:orren.sec.bells', after: 'sec:refuge.bells' },
  { who: 'orren', id: 'talk:orren.sec.workshop', after: 'egg:workshop' },
];

/** The conversation Lyra or Orren has about your discoveries right now, if any. */
export function secretTalk(who: 'lyra' | 'orren', save: SaveData, area: string): string | null {
  const t = SECRET_TALKS.find((x) => x.who === who && (!x.where || x.where === area) && hasSecret(save, x.after) && !save.story.seen.includes(x.id));
  return t?.id ?? null;
}
