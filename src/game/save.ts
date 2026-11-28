import { ALL_ECHOES, type EchoId } from '../sim/echo/types.ts';
import { ALL_UPGRADES, type UpgradeId } from '../sim/upgrades.ts';
import { newStory, parseStory, type StoryState } from '../story/state.ts';
import { newWorldState, parseWorldState, type WorldState } from '../secrets/state.ts';

export const SAVE_VERSION = 5;

/** Areas a save can resume in. Expeditions are never resumed: a reload abandons the run. */
export type SavedArea = 'grove' | 'crossing' | 'refuge' | 'stacks';
const SAVED_AREAS: readonly SavedArea[] = ['grove', 'crossing', 'refuge', 'stacks'];

export type ModeId = 'hunt' | 'lost' | 'surge';
export const ALL_MODES: readonly ModeId[] = ['hunt', 'lost', 'surge'];

/** One finished or failed expedition, kept for the Archive (newest first, max 20). */
export interface RunRecord {
  mode: ModeId;
  seed: number;
  time: number;
  shards: number;
  result: 'clear' | 'fail';
  challenge: boolean;
  daily: boolean;
}

/** The expedition in progress, saved when it starts so a reload can tell it was abandoned. */
export interface ActiveRun {
  id: number;
  mode: ModeId;
  seed: number;
  challenge: boolean;
  daily: boolean;
  premod: string | null;
}

export type ActionName = 'up' | 'down' | 'left' | 'right' | 'attack' | 'echo' | 'dodge' | 'swap' | 'interact' | 'codex' | 'pause';

export interface Settings {
  music: number; // 0..1
  sfx: number; // 0..1
  shake: boolean;
  /** Explicit language choice; null = follow the platform / browser. */
  locale: 'en' | 'it' | null;
  /** Physical key codes (KeyboardEvent.code) per action. */
  bindings: Record<ActionName, string[]>;
}

export interface SaveData {
  v: number;
  owned: EchoId[];
  slots: [EchoId | null, EchoId | null];
  /** Discovered fusion ids, "carrier>infusion". */
  fusions: string[];
  encounters: string[];
  puzzles: string[];
  lanterns: string[];
  /** Area the player is in; the scene loads it on start. */
  area: SavedArea;
  checkpoint: { area: SavedArea; x: number; y: number } | null;
  intro: boolean;
  /** Whispering Grove finished (v1 meaning of this flag, kept). */
  completed: boolean;
  crossingDone: boolean;
  upgrades: UpgradeId[];
  bosses: string[];
  stats: { playTime: number; deaths: number; kills: number; casts: number };
  settings: Settings;
  // ---- v3 (Phase 4)
  /** Memory Shards: the permanent currency. */
  shards: number;
  /** Heart Crystal unlocks bought (ids from meta.ts). */
  unlocks: string[];
  /** Memory Keys: modes cleared at least once. Three open the Archivist's Stacks. */
  keys: ModeId[];
  /** Ids of one-off rewards already paid out (runs, bosses, first clears): never paid twice. */
  rewardsClaimed: string[];
  /** Mastery challenges completed. */
  challenges: string[];
  /** Equipped cosmetic (scarf palette id) or null. */
  cosmetic: string | null;
  /** Story progression (v4 adds scenes seen, memories, characters met, choices). */
  story: StoryState;
  /** Date key (YYYY-MM-DD) of the last Daily Fracture cleared. */
  daily: string | null;
  runs: { started: number; completed: number; abandoned: number; best: Partial<Record<ModeId, number>>; history: RunRecord[]; active: ActiveRun | null };
  /** Casts per fusion id, for the Archive. */
  fusionUse: Record<string, number>;
  /** Run modifiers picked at least once (the Fracture compass offers these before a run). */
  modsFound: string[];
  // ---- v5 (Phase 7)
  /** Secrets, Lost Relics, world-change flags and area visits. */
  world: WorldState;
}

export const DEFAULT_BINDINGS: Record<ActionName, string[]> = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  attack: ['KeyJ'],
  echo: ['KeyK'],
  dodge: ['Space'],
  swap: ['KeyQ'],
  interact: ['KeyE'],
  codex: ['Tab'],
  pause: ['KeyP'],
};

export const newSave = (): SaveData => ({
  v: SAVE_VERSION,
  owned: [],
  slots: [null, null],
  fusions: [],
  encounters: [],
  puzzles: [],
  lanterns: [],
  area: 'grove',
  checkpoint: null,
  intro: false,
  completed: false,
  crossingDone: false,
  upgrades: [],
  bosses: [],
  stats: { playTime: 0, deaths: 0, kills: 0, casts: 0 },
  settings: { music: 0.6, sfx: 0.8, shake: true, locale: null, bindings: structuredClone(DEFAULT_BINDINGS) },
  shards: 0,
  unlocks: [],
  keys: [],
  rewardsClaimed: [],
  challenges: [],
  cosmetic: null,
  story: newStory(),
  daily: null,
  runs: { started: 0, completed: 0, abandoned: 0, best: {}, history: [], active: null },
  fusionUse: {},
  modsFound: [],
  world: newWorldState(),
});

const ECHO_IDS = new Set<string>(ALL_ECHOES);
const strArr = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);

/**
 * Validates and migrates untrusted save JSON. Anything malformed falls back to
 * defaults field by field, so a corrupted save never crashes the game.
 */
export function parseSave(raw: string | null): SaveData {
  const base = newSave();
  if (!raw) return base;
  let o: Record<string, unknown>;
  try {
    o = JSON.parse(raw);
  } catch {
    return base;
  }
  if (!o || typeof o !== 'object') return base;
  const owned = strArr(o.owned).filter((x) => ECHO_IDS.has(x)) as EchoId[];
  const slotsRaw = Array.isArray(o.slots) ? o.slots : [];
  const slot = (v: unknown): EchoId | null => (typeof v === 'string' && owned.includes(v as EchoId) ? (v as EchoId) : null);
  const s = (o.settings ?? {}) as Record<string, unknown>;
  const bindings = structuredClone(DEFAULT_BINDINGS);
  if (s.bindings && typeof s.bindings === 'object') {
    for (const k of Object.keys(bindings) as ActionName[]) {
      const b = strArr((s.bindings as Record<string, unknown>)[k]);
      if (b.length) bindings[k] = b.slice(0, 3);
    }
  }
  const num = (v: unknown, d: number, lo = 0, hi = 1) => (typeof v === 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
  const st = (o.stats ?? {}) as Record<string, unknown>;
  const cp = o.checkpoint as { x?: unknown; y?: unknown; area?: unknown } | null;
  // v1 saves (Phase 2) have no area: everything happened in the grove
  const version = typeof o.v === 'number' ? o.v : 1;
  const areaOf = (v: unknown): SavedArea => (version >= 2 && (SAVED_AREAS as readonly unknown[]).includes(v) ? (v as SavedArea) : 'grove');
  const modes = (v: unknown): ModeId[] => [...new Set(strArr(v).filter((m): m is ModeId => (ALL_MODES as readonly string[]).includes(m)))];
  const r = (o.runs ?? {}) as Record<string, unknown>;
  const best: Partial<Record<ModeId, number>> = {};
  for (const m of ALL_MODES) {
    const b = (r.best as Record<string, unknown> | undefined)?.[m];
    if (typeof b === 'number' && isFinite(b) && b > 0) best[m] = b;
  }
  const history = (Array.isArray(r.history) ? r.history : [])
    .filter((h): h is RunRecord => !!h && typeof h === 'object' && (ALL_MODES as readonly unknown[]).includes((h as RunRecord).mode))
    .slice(0, 20)
    .map((h) => ({ mode: h.mode, seed: num(h.seed, 0, 0, 2 ** 32), time: num(h.time, 0, 0, 1e6), shards: num(h.shards, 0, 0, 1e6), result: h.result === 'clear' ? ('clear' as const) : ('fail' as const), challenge: h.challenge === true, daily: h.daily === true }));
  const a = r.active as Record<string, unknown> | null | undefined;
  const active: ActiveRun | null =
    a && typeof a === 'object' && (ALL_MODES as readonly unknown[]).includes(a.mode) && typeof a.id === 'number' && typeof a.seed === 'number'
      ? { id: a.id, mode: a.mode as ModeId, seed: a.seed, challenge: a.challenge === true, daily: a.daily === true, premod: typeof a.premod === 'string' ? a.premod : null }
      : null;
  const fu = (o.fusionUse ?? {}) as Record<string, unknown>;
  const fusionUse: Record<string, number> = {};
  for (const k of Object.keys(fu)) if (/^[a-z]+>[a-z]+$/.test(k) && typeof fu[k] === 'number') fusionUse[k] = num(fu[k], 0, 0, 1e9);
  return {
    v: SAVE_VERSION,
    owned,
    slots: [slot(slotsRaw[0]), slot(slotsRaw[1])],
    fusions: strArr(o.fusions),
    encounters: strArr(o.encounters),
    puzzles: strArr(o.puzzles),
    lanterns: strArr(o.lanterns),
    area: areaOf(o.area),
    checkpoint: cp && typeof cp.x === 'number' && typeof cp.y === 'number' ? { area: areaOf(cp.area), x: cp.x, y: cp.y } : null,
    intro: o.intro === true,
    completed: o.completed === true,
    crossingDone: o.crossingDone === true,
    upgrades: strArr(o.upgrades).filter((u): u is UpgradeId => (ALL_UPGRADES as readonly string[]).includes(u)),
    bosses: strArr(o.bosses),
    stats: {
      playTime: num(st.playTime, 0, 0, 1e9),
      deaths: num(st.deaths, 0, 0, 1e9),
      kills: num(st.kills, 0, 0, 1e9),
      casts: num(st.casts, 0, 0, 1e9),
    },
    settings: {
      music: num(s.music, base.settings.music),
      sfx: num(s.sfx, base.settings.sfx),
      shake: typeof s.shake === 'boolean' ? s.shake : true,
      locale: s.locale === 'en' || s.locale === 'it' ? s.locale : null,
      bindings,
    },
    shards: Math.floor(num(o.shards, 0, 0, 1e7)),
    unlocks: [...new Set(strArr(o.unlocks))],
    keys: modes(o.keys),
    rewardsClaimed: [...new Set(strArr(o.rewardsClaimed))].slice(-300),
    challenges: [...new Set(strArr(o.challenges))],
    cosmetic: typeof o.cosmetic === 'string' ? o.cosmetic : null,
    story: parseStory(o.story, { intro: o.intro === true, bosses: strArr(o.bosses), version }),
    daily: typeof o.daily === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.daily) ? o.daily : null,
    runs: {
      started: Math.floor(num(r.started, 0, 0, 1e9)),
      completed: Math.floor(num(r.completed, 0, 0, 1e9)),
      abandoned: Math.floor(num(r.abandoned, 0, 0, 1e9)),
      best,
      history,
      active,
    },
    fusionUse,
    modsFound: [...new Set(strArr(o.modsFound))],
    world: parseWorldState(o.world),
  };
}
