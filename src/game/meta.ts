import { N } from '../i18n/mark.ts';
import type { ModeId, RunRecord, SaveData } from './save.ts';

/**
 * Permanent progression: Memory Shards, Heart Crystal unlocks, Memory Keys, mastery
 * challenges and the Daily Fracture. Pure functions over SaveData, so every rule is
 * unit-tested and a reward can never be paid twice (ids in `rewardsClaimed`).
 */

// ------------------------------------------------------------------ expedition modes

export interface ModeDef {
  id: ModeId;
  name: string;
  /** Short pitch shown on the Expedition Table. */
  objective: string;
  difficulty: 1 | 2 | 3;
  /** Design estimate, not a measurement. */
  minutes: string;
  rewards: string;
  special: string;
}

export const MODES: Record<ModeId, ModeDef> = {
  hunt: {
    id: 'hunt',
    name: N('Fracture Hunt'),
    objective: N('Fight through to an unstable Fracture and silence its guardian.'),
    difficulty: 2,
    minutes: '6–8',
    rewards: N('Memory Shards, run modifiers, a Memory Key on first clear'),
    special: N('Risky paths hold elites and better rewards.'),
  },
  lost: {
    id: 'lost',
    name: N('Lost Memories'),
    objective: N('Explore drowned ruins, recover memory fragments and open the vault.'),
    difficulty: 1,
    minutes: '6–9',
    rewards: N('Memory Shards per fragment, a Memory Key on first clear'),
    special: N('Residue puzzles and hidden alcoves. Fewer fights.'),
  },
  surge: {
    id: 'surge',
    name: N('Echo Surge'),
    objective: N('Survive with a borrowed pair of echoes and reshape it at every altar.'),
    difficulty: 3,
    minutes: '6–8',
    rewards: N('Shards for every distinct fusion cast, a Memory Key on first clear'),
    special: N('Your own echoes stay home: you start with a random pair.'),
  },
};

// ------------------------------------------------------------------ unlocks

export type UnlockId = 'training' | 'surge' | 'premod' | 'archive' | 'resonator1' | 'resonator2' | 'scarf_ember' | 'scarf_void' | 'scarf_gold' | 'scarf_moss' | 'scarf_sketch' | 'scarf_ninth';

export interface UnlockDef {
  id: UnlockId;
  name: string;
  text: string;
  cost: number;
  kind: 'refuge' | 'expedition' | 'resonator' | 'cosmetic';
  /** Another unlock, or a story flag, that must come first. */
  requires?: UnlockId | 'story:archivist';
  /** Phase 7: found in the world, never sold; hidden in the shop until found. */
  secret?: boolean;
}

export const UNLOCKS: readonly UnlockDef[] = [
  { id: 'archive', kind: 'refuge', cost: 25, name: N('Archive wing'), text: N('The Archive keeps your run history, best times and how often you cast each fusion.') },
  { id: 'training', kind: 'refuge', cost: 30, name: N('Training grounds'), text: N('A moving target, a shielded target and a sparring circle that summons Skitterlings.') },
  { id: 'surge', kind: 'expedition', cost: 45, name: N('Echo Surge charts'), text: N('Unlocks Echo Surge expeditions on the table.') },
  { id: 'premod', kind: 'expedition', cost: 60, name: N('Fracture compass'), text: N('Pick one run modifier you have found before setting out.') },
  { id: 'resonator1', kind: 'resonator', cost: 50, name: N('Resonator coil I'), text: N('Maximum resonance +10.') },
  { id: 'resonator2', kind: 'resonator', cost: 90, requires: 'resonator1', name: N('Resonator coil II'), text: N('Maximum resonance +10 more.') },
  { id: 'scarf_ember', kind: 'cosmetic', cost: 35, name: N('Ember scarf'), text: N('A scarf dyed like a banked fire. Purely cosmetic.') },
  { id: 'scarf_void', kind: 'cosmetic', cost: 35, name: N('Fracture scarf'), text: N('Violet threads that never quite sit still. Purely cosmetic.') },
  { id: 'scarf_gold', kind: 'cosmetic', cost: 80, requires: 'story:archivist', name: N('Archivist’s scarf'), text: N('Gold leaf from the last page of the Archive. Purely cosmetic.') },
  { id: 'scarf_moss', kind: 'cosmetic', cost: 0, secret: true, name: N('Mossback scarf'), text: N('Green and soft, and it smells faintly of acorns. A gift from something very large. Purely cosmetic.') },
  { id: 'scarf_sketch', kind: 'cosmetic', cost: 0, secret: true, name: N('Sketch scarf'), text: N('Pencil grey, with the construction lines still showing. Purely cosmetic.') },
  { id: 'scarf_ninth', kind: 'cosmetic', cost: 0, secret: true, name: N('Ninth scarf'), text: N('Black thread with one violet line nobody can follow to its end. Purely cosmetic.') },
];

/** Gives a secret cosmetic found in the world (idempotent). True the first time. */
export function grantCosmetic(save: SaveData, id: UnlockId): boolean {
  if (save.unlocks.includes(id)) return false;
  save.unlocks.push(id);
  return true;
}

export const unlockDef = (id: string): UnlockDef | undefined => UNLOCKS.find((u) => u.id === id);
export const hasUnlock = (save: SaveData, id: UnlockId): boolean => save.unlocks.includes(id);

export type BuyResult = 'ok' | 'owned' | 'locked' | 'shards' | 'unknown';

export function canBuy(save: SaveData, id: string): BuyResult {
  const u = unlockDef(id);
  if (!u) return 'unknown';
  if (save.unlocks.includes(id)) return 'owned';
  if (u.secret) return 'locked';
  if (u.requires === 'story:archivist' ? !save.story.archivist : u.requires && !save.unlocks.includes(u.requires)) return 'locked';
  if (save.shards < u.cost) return 'shards';
  return 'ok';
}

/** Spends shards and records the unlock. Idempotent: buying twice never charges twice. */
export function buyUnlock(save: SaveData, id: string): BuyResult {
  const r = canBuy(save, id);
  if (r !== 'ok') return r;
  save.shards -= unlockDef(id)!.cost;
  save.unlocks.push(id);
  if (unlockDef(id)!.kind === 'cosmetic') save.cosmetic = id;
  return 'ok';
}

/** Extra maximum resonance from Resonator coils. */
export const resonanceBonus = (unlocks: readonly string[]): number => (unlocks.includes('resonator1') ? 10 : 0) + (unlocks.includes('resonator2') ? 10 : 0);

export function modeAvailable(save: SaveData, m: ModeId): boolean {
  return m !== 'surge' || save.unlocks.includes('surge');
}

/** The Archivist's door opens with three Memory Keys (one per mode). */
export const KEYS_NEEDED = 3;
export const stacksOpen = (save: SaveData): boolean => save.keys.length >= KEYS_NEEDED;

/** The Refuge is reached through the Spire, sealed until the Knight falls. */
export const refugeOpen = (save: SaveData): boolean => save.bosses.includes('knight');

// ------------------------------------------------------------------ rewards

/** Pays `shards` once for `id`; returns what was actually paid (0 if already claimed). */
export function claim(save: SaveData, id: string, shards: number): number {
  if (save.rewardsClaimed.includes(id)) return 0;
  save.rewardsClaimed.push(id);
  if (save.rewardsClaimed.length > 300) save.rewardsClaimed.splice(0, save.rewardsClaimed.length - 300);
  const n = Math.max(0, Math.round(shards));
  save.shards += n;
  return n;
}

export const BOSS_SHARDS: Record<string, number> = { rootbound: 20, knight: 25, archivist: 100 };

/** What a finished expedition is worth, line by line (shown on the results screen). */
export interface RunSummary {
  mode: ModeId;
  challenge: boolean;
  daily: boolean;
  elites: number;
  fragments: number;
  risky: number;
  distinctFusions: number;
  hits: number;
}

export interface RewardLine {
  label: string;
  shards: number;
}

export function runRewards(save: SaveData, r: RunSummary, dateKey: string): RewardLine[] {
  const lines: RewardLine[] = [];
  const base = r.mode === 'surge' ? 32 : 28;
  lines.push({ label: N('Expedition cleared'), shards: base });
  if (r.elites) lines.push({ label: N('Elites defeated'), shards: r.elites * 5 });
  if (r.risky) lines.push({ label: N('Risky paths taken'), shards: r.risky * 5 });
  if (r.fragments) lines.push({ label: N('Memory fragments'), shards: r.fragments * 3 });
  if (r.mode === 'surge' && r.distinctFusions) lines.push({ label: N('Distinct fusions cast'), shards: Math.min(8, r.distinctFusions) * 2 });
  if (r.hits === 0) lines.push({ label: N('Untouched'), shards: 10 });
  if (r.challenge) lines.push({ label: N('Challenge mode'), shards: 20 });
  if (!save.keys.includes(r.mode)) lines.push({ label: N('First clear: Memory Key'), shards: 15 });
  if (r.daily && save.daily !== dateKey) lines.push({ label: N('Daily Fracture'), shards: 20 });
  return lines;
}

/**
 * Applies a cleared run to the save exactly once (the run id is the idempotency key):
 * shards, key, best time, history, daily, counters. Returns the shards paid.
 */
export function completeRun(save: SaveData, runId: number, r: RunSummary, time: number, seed: number, dateKey: string): { paid: number; lines: RewardLine[]; newKey: boolean } {
  const lines = runRewards(save, r, dateKey);
  const total = lines.reduce((a, l) => a + l.shards, 0);
  const paid = claim(save, `run:${runId}`, total);
  if (paid === 0) return { paid: 0, lines, newKey: false };
  const newKey = !save.keys.includes(r.mode);
  if (newKey) save.keys.push(r.mode);
  if (r.daily) save.daily = dateKey;
  save.runs.completed++;
  const best = save.runs.best[r.mode];
  if (!best || time < best) save.runs.best[r.mode] = Math.round(time);
  pushHistory(save, { mode: r.mode, seed, time: Math.round(time), shards: paid, result: 'clear', challenge: r.challenge, daily: r.daily });
  if (save.runs.active?.id === runId) save.runs.active = null;
  return { paid, lines, newKey };
}

export function failRun(save: SaveData, runId: number, mode: ModeId, time: number, seed: number, challenge: boolean, daily: boolean): void {
  if (!save.runs.active || save.runs.active.id !== runId) return;
  save.runs.active = null;
  pushHistory(save, { mode, seed, time: Math.round(time), shards: 0, result: 'fail', challenge, daily });
}

function pushHistory(save: SaveData, rec: RunRecord): void {
  save.runs.history.unshift(rec);
  if (save.runs.history.length > 20) save.runs.history.length = 20;
}

/** A run that was still active when the game loaded was abandoned (closed tab, reload). */
export function settleAbandonedRun(save: SaveData): boolean {
  const a = save.runs.active;
  if (!a) return false;
  save.runs.active = null;
  save.runs.abandoned++;
  return true;
}

// ------------------------------------------------------------------ challenges

export interface ChallengeDef {
  id: string;
  name: string;
  text: string;
  shards: number;
}

export const CHALLENGES: readonly ChallengeDef[] = [
  { id: 'untouched', name: N('Untouched'), text: N('Clear an expedition without taking damage.'), shards: 20 },
  { id: 'twofold', name: N('Twofold'), text: N('Defeat an elite after hitting it with two different fusions.'), shards: 15 },
  { id: 'surgeon', name: N('Surgeon'), text: N('Cast four distinct fusions in a single Echo Surge.'), shards: 15 },
  { id: 'secret', name: N('Keen Eye'), text: N('Find a hidden alcove during an expedition.'), shards: 10 },
  { id: 'backlash', name: N('Turned Pages'), text: N('Hit the Archivist with its own replay.'), shards: 15 },
  { id: 'fractured', name: N('Fractured'), text: N('Clear a Challenge Mode expedition.'), shards: 25 },
  { id: 'scholar', name: N('Scholar'), text: N('Discover 20 fusions.'), shards: 15 },
  { id: 'daily', name: N('Daybreak'), text: N('Clear a Daily Fracture.'), shards: 10 },
];

/** Marks a challenge done and pays it once. Returns the shards paid (0 if already done). */
export function completeChallenge(save: SaveData, id: string): number {
  const c = CHALLENGES.find((x) => x.id === id);
  if (!c || save.challenges.includes(id)) return 0;
  save.challenges.push(id);
  return claim(save, `challenge:${id}`, c.shards);
}

// ------------------------------------------------------------------ daily fracture

/** Local calendar day as YYYY-MM-DD. */
export function dateKey(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Deterministic seed and mode for a day: everyone playing that day gets the same run. */
export function dailyPlan(key: string): { seed: number; mode: ModeId } {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619) >>> 0;
  const modes: ModeId[] = ['hunt', 'lost', 'surge'];
  return { seed: h >>> 0, mode: modes[h % 3] };
}
