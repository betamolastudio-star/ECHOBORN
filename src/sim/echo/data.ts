import { ECHO_BAL } from '../../config/balance.ts';
import { ALL_ECHOES, type EchoId, type EchoInfo, type FusionInfo, type FusionRole } from './types.ts';

export const ECHOES: Record<EchoId, EchoInfo> = {
  ember: {
    id: 'ember',
    name: 'Ember',
    carrierText: 'Throw a seed that bursts after a short fuse.',
    infusionText: 'Plants a small delayed burst on the event point.',
    worldText: 'Burns brambles, resin pods and dry roots.',
    lore: 'Recovered from Emberlings. Their warmth still waits a breath before it answers.',
    rarity: 'common',
    category: 'flame',
    color: '#f2a65a',
    cost: ECHO_BAL.ember.cost,
    cooldown: ECHO_BAL.ember.cooldown,
    accepts: ['start', 'hit', 'tick', 'end'],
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
    category: 'space',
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
    category: 'force',
    color: '#63d2c0',
    cost: ECHO_BAL.pulse.cost,
    cooldown: ECHO_BAL.pulse.cooldown,
    accepts: ['start', 'impact', 'tick', 'end'],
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
    category: 'time',
    color: '#c7a4ff',
    cost: ECHO_BAL.mirror.cost,
    cooldown: ECHO_BAL.mirror.cooldown,
    accepts: ['start', 'impact', 'tick', 'end'],
    maxTriggers: 2,
    movement: false,
  },
  thorn: {
    id: 'thorn',
    name: 'Thorn',
    carrierText: 'Raise a wall of spikes across your aim. Enemies and their shots cannot pass; touching it hurts.',
    infusionText: 'Sows a thorn patch that slows and wounds enemies standing in it.',
    worldText: 'Roots grip soil sockets and hold them down. Walls block crystal shots.',
    lore: 'Torn from the heart of the Rootbound Sentinel. It grows wherever you point.',
    rarity: 'rare',
    category: 'flame',
    color: '#8fcf5a',
    cost: ECHO_BAL.thorn.cost,
    cooldown: ECHO_BAL.thorn.cooldown,
    accepts: ['start', 'impact', 'hit', 'tick', 'end'],
    maxTriggers: 3,
    movement: false,
  },
  anchor: {
    id: 'anchor',
    name: 'Anchor',
    carrierText: 'Fire a chain. The first enemy it bites is rooted; drifting stones it bites stop dead.',
    infusionText: 'Roots the target, or leaves a slowing snare on the ground.',
    worldText: 'Holds drifting slabs and moving mechanisms in place.',
    lore: 'Pried from a Fracture Sentinel. It was built to hold the world still.',
    rarity: 'rare',
    category: 'force',
    color: '#e8cf7e',
    cost: ECHO_BAL.anchor.cost,
    cooldown: ECHO_BAL.anchor.cooldown,
    accepts: ['impact', 'hit', 'tick', 'end'],
    maxTriggers: 2,
    movement: false,
  },
  orbit: {
    id: 'orbit',
    name: 'Orbit',
    carrierText: 'Two cores circle you for a few seconds, striking enemies and swatting projectiles out of the air.',
    infusionText: 'A core circles the event point, or the enemy struck.',
    worldText: 'Cores catch crystal shards and ember bombs.',
    lore: 'Shed by a Phasemoth. Every light it circled left a little of itself behind.',
    rarity: 'common',
    category: 'space',
    color: '#9fe8ff',
    cost: ECHO_BAL.orbit.cost,
    cooldown: ECHO_BAL.orbit.cooldown,
    accepts: ['start', 'impact', 'hit', 'end'],
    maxTriggers: 2,
    movement: false,
  },
  recall: {
    id: 'recall',
    name: 'Recall',
    carrierText: 'Throw a disc that remembers its path, turns, and flies the same path back to where you threw it.',
    infusionText: 'Drags struck enemies back toward you, and makes the power happen once more where it ended.',
    worldText: 'Returns displaced objects and collapsed bridges to where they were a moment ago.',
    lore: 'Kept by the Echo Warden. Nothing it touches is ever entirely gone.',
    rarity: 'mythic',
    category: 'time',
    color: '#ffb3d9',
    cost: ECHO_BAL.recall.cost,
    cooldown: ECHO_BAL.recall.cooldown,
    accepts: ['impact', 'hit', 'end'],
    maxTriggers: 2,
    movement: false,
  },
};

/** Every ordered pair has a hand-written name, effect and role. */
const TABLE: [EchoId, EchoId, string, string, FusionRole][] = [
  ['ember', 'blink', 'Flashfire', 'The seed bursts, then you snap to the blast.', 'mobility'],
  ['ember', 'pulse', 'Blast Bloom', 'The burst blooms into a shockwave.', 'control'],
  ['ember', 'mirror', 'Cinder Afterimage', 'A phantom strikes inside the smoke of the burst.', 'damage'],
  ['ember', 'thorn', 'Briar Blast', 'The burst seeds thorn patches under everything it hits.', 'control'],
  ['ember', 'anchor', 'Tar Burst', 'Enemies caught in the burst are rooted; a snare lingers in the crater.', 'control'],
  ['ember', 'orbit', 'Ember Moons', 'Cores latch onto the enemies the burst struck, then circle the crater.', 'damage'],
  ['ember', 'recall', 'Phoenix Trace', 'The burst rebuilds itself in reverse a moment later and strikes again.', 'damage'],

  ['blink', 'ember', 'Cinder Step', 'Leave a delayed burst where you were and where you land.', 'damage'],
  ['blink', 'pulse', 'Shock Step', 'Shockwaves on departure and arrival.', 'control'],
  ['blink', 'mirror', 'Twin Step', 'Phantoms strike at both ends of your step.', 'damage'],
  ['blink', 'thorn', 'Razor Departure', 'A spiral of spikes erupts where you stood.', 'control'],
  ['blink', 'anchor', 'Snare Step', 'Enemies you pass through are rooted; your landing leaves a snare.', 'control'],
  ['blink', 'orbit', 'Comet Step', 'A core stays to guard where you left; another escorts you.', 'defense'],
  ['blink', 'recall', 'Twin Pass', 'Your step echoes back to where it began, cutting everything in between.', 'damage'],

  ['pulse', 'ember', 'Kindled Wave', 'Enemies caught by the wave carry a burst with them.', 'damage'],
  ['pulse', 'blink', 'Rebound', 'Shove, then dart to the first enemy struck.', 'mobility'],
  ['pulse', 'mirror', 'Echo Quake', 'A phantom strikes the first enemy the wave reaches.', 'damage'],
  ['pulse', 'thorn', 'Thorn Bloom', 'The wave plants thorns under the enemies it shoves.', 'control'],
  ['pulse', 'anchor', 'Shackle Wave', 'The first two enemies are rooted right where the wave flings them.', 'control'],
  ['pulse', 'orbit', 'Ripple Moons', 'A core latches onto the first enemy struck; two more guard you as the wave fades.', 'defense'],
  ['pulse', 'recall', 'Undertow', 'Shoved enemies are dragged back toward you, then the wave rolls out again.', 'control'],

  ['mirror', 'ember', 'Cinder Phantom', 'Your double replays your attacks and ends in a burst.', 'damage'],
  ['mirror', 'blink', 'Phantom Swap', 'Your double replays your moves, then you take its place.', 'mobility'],
  ['mirror', 'pulse', 'Phantom Quake', 'Your double replays your moves and ends with a shockwave.', 'control'],
  ['mirror', 'thorn', 'Bramble Phantom', 'Your double sows thorns where it appears, where it strikes and where it fades.', 'control'],
  ['mirror', 'anchor', 'Shackled Phantom', 'Enemies your double strikes are rooted; it leaves a snare where it fades.', 'control'],
  ['mirror', 'orbit', 'Phantom Constellation', 'Your double replays your moves with a core circling it.', 'damage'],
  ['mirror', 'recall', 'Rewound Phantom', 'Enemies your double strikes are dragged toward you; it strikes once more as it fades.', 'utility'],

  ['thorn', 'ember', 'Kindling Hedge', 'The wall bursts into flame as it rises and as it withers.', 'damage'],
  ['thorn', 'blink', 'Briar Gate', 'Raise a corridor of spikes along your aim and dash straight through it.', 'mobility'],
  ['thorn', 'pulse', 'Bramble Bellows', 'The wall breathes shockwaves that shove enemies away from it.', 'control'],
  ['thorn', 'mirror', 'Thornguard', 'Phantoms rise from the wall and strike as it grows and withers.', 'damage'],
  ['thorn', 'anchor', 'Snare Hedge', 'Enemies that touch the wall are rooted against it.', 'control'],
  ['thorn', 'orbit', 'Bramble Satellites', 'Cores circle the wall and anything that touches it.', 'defense'],
  ['thorn', 'recall', 'Perennial Wall', 'When the wall withers it grows back once; enemies touching it are dragged toward you.', 'control'],

  ['anchor', 'ember', 'Detonator Chain', 'The chained target carries a fuse; the chain bursts again when it snaps.', 'damage'],
  ['anchor', 'blink', 'Grapple Line', 'Chain an enemy, then pull yourself to it.', 'mobility'],
  ['anchor', 'pulse', 'Shackle Shock', 'A shockwave bursts from the chained target and shoves its friends away.', 'control'],
  ['anchor', 'mirror', 'Pinned Phantom', 'A phantom strikes whatever you chain, and again when the chain snaps.', 'damage'],
  ['anchor', 'thorn', 'Bramble Stake', 'Thorns grow around the chained target and where the chain ends.', 'control'],
  ['anchor', 'orbit', 'Gravitational Prison', 'A core orbits the chain point and drags nearby enemies into a slowing well.', 'control'],
  ['anchor', 'recall', 'Reeling Chain', 'Reel the chained enemy toward you; the chain lashes out again as it snaps.', 'utility'],

  ['orbit', 'ember', 'Cinder Halo', 'A burst greets the cores as they appear, and they ignite what they touch.', 'damage'],
  ['orbit', 'blink', 'Satellite Jump', 'Dart to the first enemy your cores touch.', 'mobility'],
  ['orbit', 'pulse', 'Shock Halo', 'Shockwaves ripple out when the cores spawn and on their first contact.', 'defense'],
  ['orbit', 'mirror', 'Echo Satellite', 'A phantom repeats the cores’ first strike, and they fade in a final strike.', 'damage'],
  ['orbit', 'thorn', 'Thorn Halo', 'The cores seed thorns under the enemies they strike.', 'control'],
  ['orbit', 'anchor', 'Bound Satellite', 'The first enemies your cores strike are rooted.', 'control'],
  ['orbit', 'recall', 'Tidal Halo', 'Struck enemies are dragged toward you; the cores re-form where they faded.', 'defense'],

  ['recall', 'ember', 'Reignition', 'The disc bursts at its turn and again when it comes home.', 'damage'],
  ['recall', 'blink', 'Turnback Step', 'Snap to the disc at its turning point while it flies home without you.', 'mobility'],
  ['recall', 'pulse', 'Boomerang Quake', 'Shockwaves at the turning point and at home.', 'control'],
  ['recall', 'mirror', 'Phantom Relay', 'Phantoms strike where the disc turns and where it lands.', 'damage'],
  ['recall', 'thorn', 'Thorn Boomerang', 'Thorns sprout under every enemy the disc cuts and where it lands.', 'control'],
  ['recall', 'anchor', 'Snare Disc', 'The first enemies the disc cuts are rooted.', 'control'],
  ['recall', 'orbit', 'Wandering Satellite', 'A core circles the disc’s turning point; another waits where it lands.', 'defense'],
];

const fusionKey = (a: EchoId, b: EchoId): string => `${a}>${b}`;
const FUSIONS = new Map<string, FusionInfo>(TABLE.map(([carrier, infusion, name, text, role]) => [fusionKey(carrier, infusion), { carrier, infusion, name, text, role }]));

export const fusionId = fusionKey;

export function getFusion(carrier: EchoId, infusion: EchoId): FusionInfo {
  const f = FUSIONS.get(fusionKey(carrier, infusion));
  if (!f) throw new Error(`No fusion ${carrier}>${infusion}`);
  return f;
}

/** All 56 ordered fusions, carrier-major in ALL_ECHOES order. */
export const allFusions = (): readonly FusionInfo[] => {
  const out: FusionInfo[] = [];
  for (const a of ALL_ECHOES) for (const b of ALL_ECHOES) if (a !== b) out.push(getFusion(a, b));
  return out;
};

/** Kept for older call sites: every fusion is curated now. */
export const curatedFusions = allFusions;

export function fusionCost(carrier: EchoId, infusion: EchoId | null, payloadFactor: number): number {
  const c = ECHOES[carrier].cost;
  return infusion ? Math.round(c + ECHOES[infusion].cost * payloadFactor) : c;
}
