export type EchoId = 'ember' | 'blink' | 'pulse' | 'mirror';

export const ALL_ECHOES: readonly EchoId[] = ['ember', 'blink', 'pulse', 'mirror'];

/**
 * Events a carrier (slot 1) emits while it runs. The infusion (slot 2) reacts to the
 * events it accepts.
 *  - start:  the moment/point the power begins (Blink departure, Mirror spawn)
 *  - impact: the power reaches its target point (seed lands, first enemy struck)
 *  - hit:    an enemy is damaged by the carrier (position = that enemy)
 *  - end:    the power resolves (explosion, arrival, the double fades)
 */
export type EchoEvent = 'start' | 'impact' | 'hit' | 'end';

export type Rarity = 'common' | 'rare' | 'mythic';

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
}
