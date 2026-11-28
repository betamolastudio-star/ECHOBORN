/**
 * World discoveries kept in the save (save.world, save v5): secrets and easter eggs found,
 * Lost Relics collected, fine-grained progress flags (a lantern lit, a clue read, a wall
 * opened) and how many times each area was entered (deterministic variety, e.g. where
 * the Following Wisp waits).
 *
 * Phaser-free and idempotent like src/story/state.ts: every write reports whether it
 * changed anything, so a scene replayed, skipped or cut by a reload never pays twice.
 */
import type { SaveData } from '../game/save.ts';

export interface WorldState {
  /** Secrets, easter eggs and mysteries completed (sec:*, egg:*, myst:*). */
  secrets: string[];
  /** Lost Relics collected (relic:*). */
  relics: string[];
  /** Persistent progress flags (lowercase ids with dots/colons). */
  flags: string[];
  /** Times each area was entered. */
  visits: Record<string, number>;
}

export const newWorldState = (): WorldState => ({ secrets: [], relics: [], flags: [], visits: {} });

const ID = /^[a-z0-9]+[a-z0-9.:\-]*$/;
const ids = (v: unknown, max: number, prefix?: RegExp): string[] =>
  Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && x.length < 64 && ID.test(x) && (!prefix || prefix.test(x))))].slice(0, max) : [];

/** Parses untrusted save data; saves older than v5 simply start with nothing found. */
export function parseWorldState(raw: unknown): WorldState {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const w = newWorldState();
  w.secrets = ids(o.secrets, 100, /^(sec|egg|myst|chain):/);
  w.relics = ids(o.relics, 50, /^relic:/);
  w.flags = ids(o.flags, 400);
  const v = (o.visits && typeof o.visits === 'object' ? o.visits : {}) as Record<string, unknown>;
  for (const k of Object.keys(v).slice(0, 10)) if (/^[a-z]+$/.test(k) && typeof v[k] === 'number' && isFinite(v[k] as number)) w.visits[k] = Math.max(0, Math.min(1e6, Math.floor(v[k] as number)));
  return w;
}

export const hasFlag = (save: SaveData, f: string): boolean => save.world.flags.includes(f);

/** Sets a flag. True the first time only. */
export function setFlag(save: SaveData, f: string): boolean {
  if (save.world.flags.includes(f)) return false;
  save.world.flags.push(f);
  return true;
}

export const hasSecret = (save: SaveData, id: string): boolean => save.world.secrets.includes(id);

/** Marks a secret as found. True the first time only. */
export function findSecret(save: SaveData, id: string): boolean {
  if (save.world.secrets.includes(id)) return false;
  save.world.secrets.push(id);
  return true;
}

export const hasRelic = (save: SaveData, id: string): boolean => save.world.relics.includes(id);

/** Adds a relic to the collection. True the first time only. */
export function takeRelic(save: SaveData, id: string): boolean {
  if (save.world.relics.includes(id)) return false;
  save.world.relics.push(id);
  return true;
}

/** Counts an entry into an area; returns the new count. */
export function visit(save: SaveData, area: string): number {
  save.world.visits[area] = (save.world.visits[area] ?? 0) + 1;
  return save.world.visits[area];
}
