import { ECHO_BAL } from '../../config/balance.ts';
import type { EchoId, EchoInfo, FusionInfo } from './types.ts';

export const ECHOES: Record<EchoId, EchoInfo> = {
  ember: {
    id: 'ember',
    name: 'Ember',
    carrierText: 'Throw a seed that bursts after a short fuse.',
    infusionText: 'Plants a small delayed burst on the event point.',
    worldText: 'Burns brambles and dry roots.',
    lore: 'Recovered from Emberlings. Their warmth still waits a breath before it answers.',
    rarity: 'common',
    color: '#f2a65a',
    cost: ECHO_BAL.ember.cost,
    cooldown: ECHO_BAL.ember.cooldown,
    accepts: ['start', 'hit', 'end'],
    maxTriggers: 3,
    movement: false,
  },
  blink: {
    id: 'blink',
    name: 'Blink',
    carrierText: 'Step through space toward your aim. Passes over cracks and gaps.',
    infusionText: 'Pulls you to where the power resolves.',
    worldText: 'Crosses fracture gaps and thin cracks.',
    lore: 'Skitterlings lunge by folding the space in front of them. So can you.',
    rarity: 'common',
    color: '#7fd8ff',
    cost: ECHO_BAL.blink.cost,
    cooldown: ECHO_BAL.blink.cooldown,
    accepts: ['impact', 'end'],
    maxTriggers: 1,
    movement: true,
  },
  pulse: {
    id: 'pulse',
    name: 'Pulse',
    carrierText: 'Release a shockwave that shoves enemies and breaks projectiles.',
    infusionText: 'Adds a small shockwave on the event point.',
    worldText: 'Pushes boulders and heavy mechanisms.',
    lore: 'Taken from a Thudhorn. The ground remembers every stomp.',
    rarity: 'rare',
    color: '#63d2c0',
    cost: ECHO_BAL.pulse.cost,
    cooldown: ECHO_BAL.pulse.cooldown,
    accepts: ['start', 'impact', 'end'],
    maxTriggers: 2,
    movement: false,
  },
  mirror: {
    id: 'mirror',
    name: 'Mirror',
    carrierText: 'A spectral double replays your last 4 seconds of movement and attacks.',
    infusionText: 'A phantom appears on the event point and strikes around it.',
    worldText: 'Your double can hold a pressure plate while you stand on another.',
    lore: 'Sealed in the grove shrine. It is not a copy of you, only of what you just did.',
    rarity: 'mythic',
    color: '#c7a4ff',
    cost: ECHO_BAL.mirror.cost,
    cooldown: ECHO_BAL.mirror.cooldown,
    accepts: ['start', 'impact', 'end'],
    maxTriggers: 2,
    movement: false,
  },
};

/** Curated fusions: name and a one-line description of the resulting power. */
const CURATED: FusionInfo[] = [
  { carrier: 'ember', infusion: 'blink', name: 'Flashfire', text: 'The seed bursts, then you snap to the blast.' },
  { carrier: 'ember', infusion: 'pulse', name: 'Blast Bloom', text: 'The burst blooms into a shockwave.' },
  { carrier: 'ember', infusion: 'mirror', name: 'Cinder Afterimage', text: 'A phantom strikes inside the smoke of the burst.' },
  { carrier: 'blink', infusion: 'ember', name: 'Cinder Step', text: 'Leave a delayed burst where you were and where you land.' },
  { carrier: 'blink', infusion: 'pulse', name: 'Shock Step', text: 'Shockwaves on departure and arrival.' },
  { carrier: 'blink', infusion: 'mirror', name: 'Twin Step', text: 'Phantoms strike at both ends of your step.' },
  { carrier: 'pulse', infusion: 'ember', name: 'Kindled Wave', text: 'Enemies caught by the wave carry a burst with them.' },
  { carrier: 'pulse', infusion: 'blink', name: 'Rebound', text: 'Shove, then dart to the first enemy struck.' },
  { carrier: 'pulse', infusion: 'mirror', name: 'Echo Quake', text: 'A phantom strikes the first enemy the wave reaches.' },
  { carrier: 'mirror', infusion: 'ember', name: 'Cinder Phantom', text: 'Your double replays your attacks and ends in a burst.' },
  { carrier: 'mirror', infusion: 'blink', name: 'Phantom Swap', text: 'Your double replays your moves, then you take its place.' },
  { carrier: 'mirror', infusion: 'pulse', name: 'Phantom Quake', text: 'Your double replays your moves and ends with a shockwave.' },
];

const fusionKey = (a: EchoId, b: EchoId): string => `${a}>${b}`;
const FUSIONS = new Map(CURATED.map((f) => [fusionKey(f.carrier, f.infusion), f]));

export const fusionId = fusionKey;

/** Every ordered pair resolves: curated pairs get their name, others a generated one. */
export function getFusion(carrier: EchoId, infusion: EchoId): FusionInfo {
  const f = FUSIONS.get(fusionKey(carrier, infusion));
  if (f) return f;
  return {
    carrier,
    infusion,
    name: `${ECHOES[infusion].name}-touched ${ECHOES[carrier].name}`,
    text: `${ECHOES[carrier].carrierText} ${ECHOES[infusion].infusionText}`,
  };
}

export const curatedFusions = (): readonly FusionInfo[] => CURATED;

export function fusionCost(carrier: EchoId, infusion: EchoId | null, payloadFactor: number): number {
  const c = ECHOES[carrier].cost;
  return infusion ? Math.round(c + ECHOES[infusion].cost * payloadFactor) : c;
}
