import type { EchoId } from '../sim/echo/types.ts';

export const SAVE_VERSION = 1;

export type ActionName = 'up' | 'down' | 'left' | 'right' | 'attack' | 'echo' | 'dodge' | 'swap' | 'interact' | 'codex' | 'pause';

export interface Settings {
  music: number; // 0..1
  sfx: number; // 0..1
  shake: boolean;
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
  checkpoint: { x: number; y: number } | null;
  intro: boolean;
  completed: boolean;
  stats: { playTime: number; deaths: number; kills: number; casts: number };
  settings: Settings;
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
  checkpoint: null,
  intro: false,
  completed: false,
  stats: { playTime: 0, deaths: 0, kills: 0, casts: 0 },
  settings: { music: 0.6, sfx: 0.8, shake: true, bindings: structuredClone(DEFAULT_BINDINGS) },
});

const ECHO_IDS = new Set(['ember', 'blink', 'pulse', 'mirror']);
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
  const cp = o.checkpoint as { x?: unknown; y?: unknown } | null;
  return {
    v: SAVE_VERSION,
    owned,
    slots: [slot(slotsRaw[0]), slot(slotsRaw[1])],
    fusions: strArr(o.fusions),
    encounters: strArr(o.encounters),
    puzzles: strArr(o.puzzles),
    lanterns: strArr(o.lanterns),
    checkpoint: cp && typeof cp.x === 'number' && typeof cp.y === 'number' ? { x: cp.x, y: cp.y } : null,
    intro: o.intro === true,
    completed: o.completed === true,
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
      bindings,
    },
  };
}
