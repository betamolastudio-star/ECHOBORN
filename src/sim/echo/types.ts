export type EchoId = 'ember' | 'blink' | 'pulse' | 'mirror' | 'thorn' | 'anchor' | 'orbit' | 'recall';

export const ALL_ECHOES: readonly EchoId[] = ['ember', 'blink', 'pulse', 'mirror', 'thorn', 'anchor', 'orbit', 'recall'];

/**
 * Events a carrier (slot 1) emits while it runs. The infusion (slot 2) reacts to the
 * events it accepts.
 *  - start:  the moment/point the power begins (Blink departure, Mirror spawn, Thorn eruption)
 *  - impact: the power reaches its target point (first enemy struck, Recall turning point)
 *  - hit:    an enemy is damaged by the carrier (position = that enemy)
 *  - tick:   a periodic pulse of a lasting power (Thorn wall, Orbit cores)
 *  - end:    the power resolves (explosion, arrival, the double fades, the wall withers)
 */
export type EchoEvent = 'start' | 'impact' | 'hit' | 'tick' | 'end';

export type Rarity = 'common' | 'rare' | 'mythic';

/** Families the Echo Warden can attune to. */
export type EchoCategory = 'flame' | 'force' | 'space' | 'time';

export interface EchoInfo {
  id: EchoId;
  name: string;
  /** What it does as the carrier (slot 1). */
  carrierText: string;
  /** What it adds as the infusion (slot 2). */
  infusionText: string;
  /** What it does in the world outside combat. */
  worldText: string;
  /** Short codex lore line. */
  lore: string;
  rarity: Rarity;
  category: EchoCategory;
  color: string;
  cost: number;
  cooldown: number;
  /** Which events the infusion reacts to, and how many times per cast (excluding `end`). */
  accepts: readonly EchoEvent[];
  maxTriggers: number;
  /** Movement infusions fire at most once. */
  movement: boolean;
}

export interface FusionInfo {
  carrier: EchoId;
  infusion: EchoId;
  name: string;
  text: string;
  /** What the fusion is good at, for the Codex and the balance table. */
  role: FusionRole;
}

export type FusionRole = 'damage' | 'control' | 'mobility' | 'defense' | 'utility';
