import { N } from '../i18n/mark.ts';

/**
 * Run modifiers: temporary for one expedition, picked at reward altars (a choice of
 * two) or, once the Fracture compass is unlocked, one before setting out. Each one
 * changes how you play, and most carry a cost. Stacking is capped at three per run.
 */
export type RunModId = 'fractured' | 'stable' | 'weaver' | 'thirst' | 'glass' | 'overture' | 'bulwark';

export interface RunModDef {
  id: RunModId;
  name: string;
  /** What it gives. */
  boon: string;
  /** What it costs (empty when it has no drawback). */
  cost: string;
  tone: 'risk' | 'control' | 'residue';
}

export const RUN_MODS: Record<RunModId, RunModDef> = {
  fractured: { id: 'fractured', tone: 'risk', name: N('Fractured Power'), boon: N('Echoes hit 35% harder.'), cost: N('Every hit you take deals 1 extra damage.') },
  stable: { id: 'stable', tone: 'control', name: N('Stable Resonance'), boon: N('Echo cooldowns 30% shorter, resonance refills faster.'), cost: N('Echoes hit 10% softer.') },
  weaver: { id: 'weaver', tone: 'residue', name: N('Residue Weaver'), boon: N('Echo residues last twice as long, up to six at once.'), cost: '' },
  thirst: { id: 'thirst', tone: 'risk', name: N('Echo Thirst'), boon: N('Every defeated enemy restores 12 resonance.'), cost: N('Resonance refills 40% slower on its own.') },
  glass: { id: 'glass', tone: 'residue', name: N('Glass Step'), boon: N('Dodging is quicker to recover and leaves a burning cinder.'), cost: N('One less bead of health.') },
  overture: { id: 'overture', tone: 'control', name: N('Overture'), boon: N('The first echo after a dodge hits 60% harder.'), cost: '' },
  bulwark: { id: 'bulwark', tone: 'control', name: N('Bulwark'), boon: N('Two more beads of health.'), cost: N('You move 10% slower.') },
};

export const ALL_RUN_MODS = Object.keys(RUN_MODS) as RunModId[];
export const MAX_RUN_MODS = 3;

/** Numbers the Player reads from its active modifiers. */
export interface ModStats {
  powerMul: number;
  cdMul: number;
  regenMul: number;
  extraDamageTaken: number;
  maxHpDelta: number;
  speedMul: number;
  killResonance: number;
  dodgeCdMul: number;
  dodgeCinder: boolean;
  overture: boolean;
  residueLifeMul: number;
  residueMax: number;
}

export function modStats(mods: ReadonlySet<string>): ModStats {
  const has = (m: RunModId) => mods.has(m);
  return {
    powerMul: (has('fractured') ? 1.35 : 1) * (has('stable') ? 0.9 : 1),
    cdMul: has('stable') ? 0.7 : 1,
    regenMul: (has('stable') ? 1.2 : 1) * (has('thirst') ? 0.6 : 1),
    extraDamageTaken: has('fractured') ? 1 : 0,
    maxHpDelta: (has('glass') ? -1 : 0) + (has('bulwark') ? 2 : 0),
    speedMul: has('bulwark') ? 0.9 : 1,
    killResonance: has('thirst') ? 12 : 0,
    dodgeCdMul: has('glass') ? 0.6 : 1,
    dodgeCinder: has('glass'),
    overture: has('overture'),
    residueLifeMul: has('weaver') ? 2 : 1,
    residueMax: has('weaver') ? 6 : 4,
  };
}
