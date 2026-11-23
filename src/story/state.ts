/**
 * Story progression kept in the save (save.story). Phaser-free and idempotent: every write
 * reports whether it changed anything, so a scene that is replayed, skipped or interrupted
 * by a reload never applies a persistent effect twice.
 *
 * Ids are stable strings (see docs/NARRATIVE_FLOW.md): scene:*, talk:*, beat:*, mem:*.
 */
import type { SaveData } from '../game/save.ts';

export type CharacterId = 'lyra' | 'orren' | 'watcher' | 'archivist';
export const CHARACTERS: readonly CharacterId[] = ['lyra', 'orren', 'watcher', 'archivist'];

export interface StoryState {
  // ---- v3 (Phase 4), kept with the same meaning
  refuge: boolean;
  archivist: boolean;
  ending: boolean;
  // ---- v4 (Phase 6)
  chapter: number;
  /** Scenes, conversations and beats already played (or skipped). */
  seen: string[];
  /** Echo Memories recovered. */
  memories: string[];
  /** Characters met (for the Journal). */
  met: CharacterId[];
  /** Persistent narrative choices, e.g. { memory: 'keep' }. Set once, never overwritten. */
  choices: Record<string, string>;
  /** The latest important discovery: an English source string (translated when shown). */
  discovery: string | null;
}

export const newStory = (): StoryState => ({ refuge: false, archivist: false, ending: false, chapter: 1, seen: [], memories: [], met: [], choices: {}, discovery: null });

const ID = /^[a-z]+:[a-z0-9.]+$/;
const strings = (v: unknown, max: number): string[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && ID.test(x)))].slice(0, max) : []);

/**
 * Parses story data from any older save. v3 saves only had the three booleans: the new
 * fields are derived so a returning player is never sent back through scenes they lived.
 */
export function parseStory(raw: unknown, legacy: { intro: boolean; bosses: string[]; version: number }): StoryState {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const s = newStory();
  s.refuge = o.refuge === true;
  s.archivist = o.archivist === true;
  s.ending = o.ending === true;
  s.chapter = typeof o.chapter === 'number' && o.chapter >= 1 && o.chapter <= 9 ? Math.floor(o.chapter) : 1;
  s.seen = strings(o.seen, 400);
  s.memories = strings(o.memories, 100).filter((m) => m.startsWith('mem:'));
  s.met = Array.isArray(o.met) ? [...new Set(o.met.filter((m): m is CharacterId => (CHARACTERS as readonly unknown[]).includes(m)))] : [];
  const ch = (o.choices && typeof o.choices === 'object' ? o.choices : {}) as Record<string, unknown>;
  for (const k of Object.keys(ch).slice(0, 20)) if (/^[a-z]+$/.test(k) && typeof ch[k] === 'string' && /^[a-z]+$/.test(ch[k] as string)) s.choices[k] = ch[k] as string;
  s.discovery = typeof o.discovery === 'string' && o.discovery.length < 300 ? o.discovery : null;
  if (legacy.version < 4) {
    // a player who already woke up does not get the prologue forced on them (it stays in the menu)
    if (legacy.intro) s.seen.push('scene:prologue', 'scene:wake');
    if (legacy.bosses.includes('rootbound')) s.seen.push('scene:rootbound');
    if (legacy.bosses.includes('knight')) s.seen.push('scene:knight');
    if (s.archivist) s.seen.push('scene:archive');
    if (s.archivist) s.met.push('archivist');
  }
  s.seen = [...new Set(s.seen)];
  s.met = [...new Set(s.met)];
  return s;
}

export const hasSeen = (save: SaveData, id: string): boolean => save.story.seen.includes(id);

/** Marks a scene/conversation as seen. Returns true the first time only. */
export function markSeen(save: SaveData, id: string): boolean {
  if (save.story.seen.includes(id)) return false;
  save.story.seen.push(id);
  return true;
}

export function addMemory(save: SaveData, id: string): boolean {
  if (save.story.memories.includes(id)) return false;
  save.story.memories.push(id);
  return true;
}

export function meet(save: SaveData, who: CharacterId): boolean {
  if (save.story.met.includes(who)) return false;
  save.story.met.push(who);
  return true;
}

/** Records a choice once; later calls keep the first answer and return it. */
export function choose(save: SaveData, key: string, value: string): string {
  if (!(key in save.story.choices)) save.story.choices[key] = value;
  return save.story.choices[key];
}

export const choiceOf = (save: SaveData, key: string): string | null => save.story.choices[key] ?? null;

export function discover(save: SaveData, text: string): void {
  save.story.discovery = text;
}
