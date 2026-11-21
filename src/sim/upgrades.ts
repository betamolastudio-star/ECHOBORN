import { BAL } from '../config/balance.ts';

/** Permanent upgrades. Each is earned once, shown in the Codex, and saved. */
export type UpgradeId = 'heartwood' | 'sigil' | 'bloom' | 'starmap';

export const ALL_UPGRADES: readonly UpgradeId[] = ['heartwood', 'sigil', 'bloom', 'starmap'];

export const UPGRADES: Record<UpgradeId, { name: string; text: string; source: string }> = {
  heartwood: { name: 'Heartwood', text: 'One more bead of health.', source: 'Rootbound Sentinel' },
  sigil: { name: 'Knight’s Sigil', text: 'Echo cooldowns are 15% shorter.', source: 'Fractured Knight' },
  bloom: { name: 'Root Bloom', text: 'Resonance refills 25% faster.', source: 'A hidden grove in the Crossing' },
  starmap: { name: 'Star Chart', text: 'The Codex reveals the names of every fusion you have not tried yet.', source: 'An island over the void' },
};

/** Stat modifiers granted by a set of upgrades. */
export function upgradeStats(owned: ReadonlySet<UpgradeId>): { maxHp: number; cdMul: number; regenMul: number } {
  return {
    maxHp: BAL.player.maxHp + (owned.has('heartwood') ? 1 : 0),
    cdMul: owned.has('sigil') ? 0.85 : 1,
    regenMul: owned.has('bloom') ? 1.25 : 1,
  };
}
