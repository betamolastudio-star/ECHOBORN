/**
 * The Chapter One main objective, derived from the save rather than written into scenes:
 * whatever path brought the player here (a new game, an old Phase 5 save, a skipped scene),
 * the Journal always shows the right next step.
 */
import type { SaveData } from '../game/save.ts';
import { N } from '../i18n/mark.ts';

export interface QuestView {
  id: string;
  /** English source string (translate with L()). */
  text: string;
  params?: Record<string, string | number>;
}

export const QUEST_ORDER = ['quest:wake', 'quest:grove', 'quest:crossing', 'quest:knight', 'quest:refuge', 'quest:orren', 'quest:keys', 'quest:archive', 'quest:choice', 'quest:done'] as const;

export function mainQuest(save: SaveData): QuestView {
  const st = save.story;
  if (!save.owned.includes('ember') && !save.completed) return { id: 'quest:wake', text: N('Find out where the light leads') };
  if (!save.completed) return { id: 'quest:grove', text: N('Cross the Whispering Grove') };
  if (!save.encounters.includes('c:court') && !save.bosses.includes('knight')) return { id: 'quest:crossing', text: N('Find a way through the Shattered Crossing') };
  if (!save.bosses.includes('knight')) return { id: 'quest:knight', text: N('Face the knight who guards the bridge') };
  if (!st.refuge) return { id: 'quest:refuge', text: N('Climb the Spire to the Hollow Refuge') };
  if (!st.met.includes('orren')) return { id: 'quest:orren', text: N('Show the Resonator to the artificer at the Forge') };
  if (save.keys.length < 3 && !st.archivist) return { id: 'quest:keys', text: N('Recover the three Memory Keys ({n}/3)'), params: { n: save.keys.length } };
  if (!st.archivist) return { id: 'quest:archive', text: N('Enter the Archive and face the Archivist') };
  if (!st.choices.memory) return { id: 'quest:choice', text: N('Decide what the Archive keeps') };
  return { id: 'quest:done', text: N('Chapter One is over. The Fracture is still open.') };
}

/** 0..1 progress through the chapter, for the Journal. */
export const chapterProgress = (save: SaveData): number => QUEST_ORDER.indexOf(mainQuest(save).id as (typeof QUEST_ORDER)[number]) / (QUEST_ORDER.length - 1);
