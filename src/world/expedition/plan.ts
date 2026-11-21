import type { ModeId } from '../../game/save.ts';
import { N } from '../../i18n/mark.ts';

/** The two hand-made tilesets expeditions are built from. */
export type EnvId = 'verdant' | 'shattered';

export const ENVS: Record<EnvId, { name: string; text: string }> = {
  verdant: { name: N('Verdant Ruins'), text: N('Overgrown courtyards where the grove swallowed a city.') },
  shattered: { name: N('Shattered Isles'), text: N('Stone islands adrift over the void, joined by old bridges.') },
};

/** Everything needed to rebuild an expedition exactly: same plan, same run. */
export interface ExpeditionPlan {
  mode: ModeId;
  seed: number;
  env: EnvId;
  challenge: boolean;
  daily: boolean;
  premod: string | null;
  /** Daily Fracture: the calendar day of its chart (a run that crosses midnight still counts for that day). */
  day?: string;
}

/** Small, fast string/number hash (FNV-1a) used for seeds. */
export function hashSeed(...parts: (string | number)[]): number {
  let h = 2166136261;
  const s = parts.join('|');
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
  return h >>> 0;
}

export function makePlan(mode: ModeId, seed: number, opts: { challenge?: boolean; daily?: boolean; premod?: string | null } = {}): ExpeditionPlan {
  return { mode, seed: seed >>> 0, env: (seed >>> 5) % 2 === 0 ? 'verdant' : 'shattered', challenge: !!opts.challenge, daily: !!opts.daily, premod: opts.premod ?? null };
}

/** The chart offered on the table for a mode: changes after every expedition you start. */
export const tableSeed = (mode: ModeId, runsStarted: number): number => hashSeed('table', mode, runsStarted);
