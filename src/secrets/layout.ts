/**
 * Where every Phase 7 secret prop, decor piece and micro event stands, and when.
 * Pure data over the save: src/secrets/place.ts turns it into props, the renderer draws
 * the decor, and the tests walk it (every spot must be reachable ground).
 *
 * Coordinates are tiles (fractions allowed). Conditions read only the save, so a reload
 * always rebuilds the same world state.
 */
import type { SaveData } from '../game/save.ts';
import { N } from '../i18n/mark.ts';
import type { EchoTag, WallStyle } from '../sim/secrets.ts';
import { hasFlag, hasRelic, hasSecret } from './state.ts';

type Cond = (s: SaveData) => boolean;

export type PropSpec =
  | { k: 'curio'; id: string; at: [number, number]; frame: string; solid?: boolean; hw?: number; hh?: number; prompt?: string; when?: Cond }
  | { k: 'relic'; id: string; at: [number, number]; when?: Cond }
  | { k: 'wire'; id: string; at: [number, number]; size: [number, number]; repeat?: boolean; when?: Cond }
  | { k: 'target'; id: string; at: [number, number]; accepts: EchoTag[]; frame: string; solid?: boolean; hw?: number; hh?: number; cool?: number; when?: Cond }
  | { k: 'wall'; group: string; at: [number, number]; style: WallStyle }
  | { k: 'micro'; id: string; at: [number, number]; size: [number, number]; chance: number; cooldown: number };

/** Render-only scenery. `solid` (half size in tiles) also puts an invisible blocker there. */
export interface DecorSpec {
  frame: string;
  at: [number, number];
  /** Depth offset (px) relative to the base y; negative draws behind things standing at the same row. */
  depth?: number;
  /** 'fracture': violet motes where the Fracture is loose (gone once the area's boss falls). */
  anim?: 'bob' | 'flicker' | 'sway' | 'hover' | 'clock' | 'pulse' | 'drift' | 'spark' | 'fracture';
  /** Animation parameter (the clock's stopped hour, a phase...). */
  p?: number;
  glow?: number;
  alpha?: number;
  solid?: [number, number];
  /** Fades when the player stands inside this tile rect [x0, y0, x1, y1] (the hollow tree). */
  fadeIn?: [number, number, number, number];
  /** How far it fades (default 0.18). */
  fadeTo?: number;
  flip?: boolean;
  /** Drawn flat on the ground (decals). */
  flat?: boolean;
}

const mem = (id: string): Cond => (s) => s.story.memories.includes(id);
const not = (c: Cond): Cond => (s) => !c(s);
const relicFree = (id: string): Cond => (s) => !hasRelic(s, id);
const and = (...cs: Cond[]): Cond => (s) => cs.every((c) => c(s));
const flag = (f: string): Cond => (s) => hasFlag(s, f);

/** The Echo Memories the empty house shows, one object each (in this order on the shelves). */
export const HOUSE_ITEMS: readonly [string, string][] = [
  ['mem:grove.lanterns', 'hTwoLanterns'],
  ['mem:grove.names', 'hNamePlank'],
  ['mem:crossing.bell', 'hBell'],
  ['mem:crossing.chorus', 'hScore'],
  ['mem:crossing.bridge', 'hScarfHook'],
  ['mem:refuge.first', 'hHeartShard'],
  ['mem:grove.waiting', 'hToyShelf'],
  ['mem:crossing.dinner', 'hCups'],
];
export const houseCount = (s: SaveData): number => HOUSE_ITEMS.filter(([m]) => s.story.memories.includes(m)).length;
/** Half the house remembered: the letter turns up. */
export const HOUSE_LETTER_AT = 5;

/** Where the shelves keep each remembered object. */
const HOUSE_SLOTS: [number, number][] = [
  [4.4, 4.3],
  [5.4, 4.2],
  [7.6, 4.2],
  [8.5, 4.3],
  [4.3, 5.6],
  [8.6, 5.6],
  [5.2, 6.3],
  [7.9, 6.3],
];

/** The Following Wisp waits in one of three places, by how many times you have entered the Grove. */
export const WISP_PATHS: [number, number][][] = [
  // the ember clearing
  [[5, 19], [8, 18], [9, 16], [9, 13], [8, 11], [7, 9], [7, 6.5]],
  // the meadow, past the burnt brambles
  [[21, 17], [17, 21], [12, 19], [9, 17], [9, 13], [8, 11], [7, 9], [7, 6.5]],
  // the waking clearing
  [[4, 35], [7.5, 33], [8.5, 28], [8, 23], [9, 17], [9, 13], [8, 11], [7, 9], [7, 6.5]],
];

/** Mushroom heights by position: Pulse them shortest first. */
export const MUSHROOMS: [number, number, number][] = [
  [19, 32, 2],
  [29, 32, 4],
  [19, 37, 5],
  [24, 37, 3],
  [29, 37, 1],
];

/** Three Stones: the order the watching stone draws them in. */
export const STONE_ORDER = ['stone.a', 'stone.c', 'stone.b'] as const;

/** Braziers: tally marks at their feet (light them 1, 2, 3). */
export const BRAZIERS: [string, number, number, number][] = [
  ['brazier.1', 58, 5, 1],
  ['brazier.2', 50, 4, 2],
  ['brazier.3', 55, 3, 3],
];

/** The Four Lamps: around the ring mark in the moth ruins, at the Orbit cores' radius. */
export const ORBIT_CENTER: [number, number] = [36, 30];
export const ORBIT_LAMPS: [string, number, number][] = [
  ['lamp.1', -19, -6],
  ['lamp.2', 19, -6],
  ['lamp.3', 0, -20],
  ['lamp.4', 0, 9],
];

/** The Secret Melody: the Echo motif (A D E F E D) over four singing crystals. */
export const NOTES: Record<string, { n: number; midi: number; area: string; at: [number, number] }> = {
  'note.a': { n: 1, midi: 69, area: 'grove', at: [25, 10] },
  'note.d': { n: 2, midi: 74, area: 'grove', at: [46, 36] },
  'note.e': { n: 3, midi: 76, area: 'crossing', at: [28, 46] },
  'note.f': { n: 4, midi: 77, area: 'crossing', at: [54, 31] },
};
export const MELODY = [1, 2, 3, 4, 3, 2];

/** The Unburnt Letter: the bridge watch's board and the ash under it (Crossing, by the Knight's island). */
export const LETTER_BOARD: [number, number] = [23.4, 8.2];
export const LETTER_ASHES: [number, number] = [24.7, 9.1];
/** The fusion that gives the letter back: Ember carried, Recall infused (Phoenix Trace). */
export const LETTER_FUSION = 'ember>recall';

/** The Chorus Crystal on the Warden's island, and the voice it gives each echo (MIDI, D dorian). */
export const CHORUS_AT: [number, number] = [57.2, 16.6];
export const CHORUS_VOICE: Record<string, number> = { ember: 62, blink: 64, pulse: 65, mirror: 67, thorn: 69, anchor: 71, orbit: 72, recall: 74 };
/** Where the Chorus stands around its crystal in "scene:chorus": eight voices, then the empty ninth place. */
export function chorusSlots(): [number, number][] {
  const out: [number, number][] = [];
  // a wide arc south and west of the crystal, all on the island, a tile and a half between voices
  for (let i = 0; i < 9; i++) {
    const a = ((60 + i * 20) * Math.PI) / 180;
    out.push([Math.round((CHORUS_AT[0] + 4.2 * Math.cos(a)) * 100) / 100, Math.round((CHORUS_AT[1] + 2.6 * Math.sin(a)) * 100) / 100]);
  }
  return out;
}

/** The Twin Bells south of the Heart: rung within BELLS_WINDOW seconds of each other. */
export const BELLS: [string, number, number][] = [
  ['bell.a', 22, 27.3],
  ['bell.b', 28, 27.3],
];
export const BELLS_WINDOW = 0.45;

/** The Well That Answers: the old well by the plaza (the building sits at 19, 25). */
export const WELL_AT: [number, number] = [19, 24.7];

/** Where the Fracture shows (violet motes) until the area's boss falls. */
const ANOMALIES: Record<string, { boss: string; at: [number, number][] }> = {
  grove: { boss: 'rootbound', at: [[14, 40], [26.6, 16], [50.4, 27.2], [40.4, 27]] },
  crossing: { boss: 'knight', at: [[24.4, 27], [36.2, 33.4], [30.4, 19.4], [45.5, 43.4]] },
};
/** True once the boss of an area has fallen: its anomalies quiet down (motes, mist, the stones). */
export const calmIn = (area: string, s: SaveData): boolean => !!ANOMALIES[area] && s.bosses.includes(ANOMALIES[area].boss);
export const anomalyBoss = (area: string): string | undefined => ANOMALIES[area]?.boss;

export function propsFor(area: string, save: SaveData): PropSpec[] {
  if (area === 'grove') return groveProps(save);
  if (area === 'crossing') return crossingProps();
  if (area === 'refuge') return refugeProps();
  return [];
}

function groveProps(_save: SaveData): PropSpec[] {
  const out: PropSpec[] = [
    // the Dry Roots
    { k: 'wall', group: 'grove.roots', at: [6, 42], style: 'roots' },
    { k: 'target', id: 'grove.roots', at: [6, 42], accepts: ['fire'], frame: '', solid: false, hw: 8, hh: 8, when: not(flag('open:grove.roots')) },
    { k: 'curio', id: 'grove.drawing', at: [5, 43.4], frame: 'drawing' },
    { k: 'curio', id: 'grove.cache', at: [7, 44], frame: 'chest', solid: true, hw: 5, hh: 4, prompt: N('Open') },
    // the Hollow Tree
    { k: 'curio', id: 'grove.diary', at: [11.4, 30], frame: 'diary', prompt: N('Read') },
    { k: 'target', id: 'grove.lantern', at: [14.4, 29.6], accepts: ['fire'], frame: 'lanternOld', hw: 3, hh: 3 },
    { k: 'relic', id: 'relic:toy.lantern', at: [13.4, 29.2], when: and(mem('mem:grove.waiting'), relicFree('relic:toy.lantern')) },
    // walking back into a lit tree whose memory never played (a fight, a reload) plays it
    { k: 'wire', id: 'tree.inside', at: [13, 29.6], size: [2.4, 1.2], repeat: true },
    // the Wisp Glade
    { k: 'wire', id: 'glade.enter', at: [7, 6], size: [3.5, 2.5], repeat: true },
    { k: 'relic', id: 'relic:glass.bell', at: [7, 5], when: and(flag('wisp.glade'), relicFree('relic:glass.bell')) },
    // the Dancing Mushrooms
    { k: 'curio', id: 'grove.stump', at: [24, 32], frame: 'stump', solid: true, hw: 6, hh: 4 },
    ...MUSHROOMS.map(([x, y, h]): PropSpec => ({ k: 'target', id: `mush.${h}`, at: [x, y], accepts: ['push'], frame: `mush${h}`, hw: 4, hh: 4 })),
    // the Silent Pond
    { k: 'curio', id: 'pond.stone', at: [43, 33], frame: 'pondStone', solid: true, hw: 5, hh: 3, prompt: N('Read') },
    { k: 'curio', id: 'pond.note', at: [33, 33], frame: 'carving', solid: true, hw: 5, hh: 3, prompt: N('Read') },
    { k: 'relic', id: 'relic:moon.ring', at: [32.4, 34.6], when: relicFree('relic:moon.ring') },
    // the Stilled Stones: the hiding place across the little pond (the stones are a SettleSteps)
    { k: 'wire', id: 'still.enter', at: [14, 42.9], size: [1.5, 1.1] },
    { k: 'curio', id: 'still.sign', at: [13.1, 42], frame: 'hideSign', prompt: N('Read') },
    { k: 'curio', id: 'still.tin', at: [15.2, 42.2], frame: 'tin', prompt: N('Open') },
    // the Forgotten Camp
    { k: 'curio', id: 'camp.diary', at: [57, 19.4], frame: 'diary2', prompt: N('Read') },
    { k: 'curio', id: 'camp.pack', at: [62, 21], frame: 'pack', solid: true, hw: 4, hh: 3, prompt: N('Search') },
    // the Three Stones
    { k: 'wire', id: 'stones.view', at: [33, 8], size: [0.7, 0.7], repeat: true },
    { k: 'curio', id: 'stone.a', at: [30, 6], frame: 'stoneA', solid: true, hw: 4, hh: 3, prompt: N('Touch') },
    { k: 'curio', id: 'stone.b', at: [34, 4], frame: 'stoneB', solid: true, hw: 4, hh: 3, prompt: N('Touch') },
    { k: 'curio', id: 'stone.c', at: [35, 7], frame: 'stoneC', solid: true, hw: 4, hh: 3, prompt: N('Touch') },
    { k: 'wall', group: 'grove.slab', at: [28, 5], style: 'slab' },
    { k: 'curio', id: 'grove.symbol', at: [26, 4], frame: 'engraving', solid: true, hw: 6, hh: 4, prompt: N('Read') },
    { k: 'relic', id: 'relic:nine.coin', at: [25.3, 6], when: relicFree('relic:nine.coin') },
    // the Sleeping Guardian
    { k: 'curio', id: 'guard.chime', at: [65, 40], frame: 'chime', prompt: N('Ring') },
    { k: 'curio', id: 'guard.bell', at: [68, 40], frame: 'bellflower', prompt: N('Shake') },
    { k: 'curio', id: 'guard.acorns', at: [70.4, 40], frame: 'acorns', prompt: N('Throw') },
    // the Unfinished Corner
    { k: 'curio', id: 'dev.sign', at: [57.6, 8.4], frame: 'post', prompt: N('Read') },
    { k: 'wire', id: 'dev.enter', at: [64, 8], size: [3, 2] },
    { k: 'curio', id: 'dev.board', at: [64, 6.2], frame: 'devBoard', solid: true, hw: 14, hh: 3 },
    { k: 'curio', id: 'dev.desk', at: [62.2, 8.2], frame: 'devDesk', solid: true, hw: 10, hh: 5 },
    { k: 'curio', id: 'dev.crystal', at: [66.4, 7.2], frame: 'devCrystal', solid: true, hw: 4, hh: 4, prompt: N('Listen') },
    { k: 'curio', id: 'dev.jar', at: [66.4, 9.4], frame: 'devJar' },
    { k: 'curio', id: 'dev.calendar', at: [61.2, 6.4], frame: 'devCalendar' },
    { k: 'curio', id: 'dev.gift', at: [64, 9.6], frame: 'devGift', prompt: N('Open') },
    // small stories
    { k: 'curio', id: 'grove.carving', at: [4, 38], frame: 'tallyStone', solid: true, hw: 4, hh: 3, prompt: N('Read') },
    { k: 'curio', id: 'note.a', at: NOTES['note.a'].at, frame: 'note1', prompt: N('Listen') },
    { k: 'curio', id: 'note.d', at: NOTES['note.d'].at, frame: 'note2', prompt: N('Listen') },
    // cinematic triggers
    { k: 'wire', id: 'zone.rain', at: [50, 32.5], size: [3, 2.5], repeat: true },
    // micro events
    { k: 'micro', id: 'birds', at: [24, 21], size: [4, 3], chance: 0.6, cooldown: 40 },
    { k: 'micro', id: 'rabbit', at: [9, 37], size: [3, 2], chance: 0.55, cooldown: 60 },
    { k: 'micro', id: 'leaves', at: [12, 34], size: [2, 1.5], chance: 0.8, cooldown: 30 },
    { k: 'micro', id: 'hum', at: [24, 10], size: [2, 2], chance: 0.7, cooldown: 25 },
    { k: 'micro', id: 'deer', at: [49, 24], size: [3, 3], chance: 0.4, cooldown: 90 },
  ];
  return out;
}

function crossingProps(): PropSpec[] {
  const [ox, oy] = ORBIT_CENTER;
  return [
    // the Clock That Never Moves
    { k: 'curio', id: 'clock.face', at: [19, 43.6], frame: '', solid: true, hw: 10, hh: 5 },
    { k: 'target', id: 'clock.gears', at: [21, 46], accepts: ['recall'], frame: 'gears', hw: 5, hh: 5 },
    { k: 'wall', group: 'crossing.clockdoor', at: [15, 45], style: 'brick' },
    { k: 'curio', id: 'clock.score', at: [10.4, 44.2], frame: 'scorePage', prompt: N('Read') },
    { k: 'relic', id: 'relic:pocket.watch', at: [12.6, 46], when: relicFree('relic:pocket.watch') },
    // the Frozen Dinner
    { k: 'curio', id: 'dinner.crystal', at: [45.5, 46], frame: '', hw: 7, hh: 3, prompt: N('Remember') },
    { k: 'relic', id: 'relic:chipped.cup', at: [44.4, 46.2], when: and(mem('mem:crossing.dinner'), relicFree('relic:chipped.cup')) },
    // the Empty Armour
    { k: 'curio', id: 'crossing.armor', at: [26, 17], frame: 'armor', solid: true, hw: 5, hh: 4 },
    { k: 'relic', id: 'relic:bridge.whistle', at: [25, 18.2], when: and(mem('mem:crossing.captain'), relicFree('relic:bridge.whistle')) },
    // the Four Lamps
    { k: 'curio', id: 'orbit.statue', at: [ox, oy - 2], frame: 'statue', solid: true, hw: 7, hh: 4 },
    { k: 'curio', id: 'orbit.tablet', at: [33, 28], frame: 'tablet', solid: true, hw: 5, hh: 3, prompt: N('Read') },
    ...ORBIT_LAMPS.map(([id, dx, dy]): PropSpec => ({ k: 'target', id, at: [ox + dx / 16, oy + dy / 16], accepts: ['orbit'], frame: 'lampCrystal', solid: false, hw: 3, hh: 3 })),
    { k: 'relic', id: 'relic:torn.photo', at: [ox, oy - 1], when: and(flag('orbit.open'), relicFree('relic:torn.photo')) },
    // the Bell-Ringer's Fires
    ...BRAZIERS.map(([id, x, y]): PropSpec => ({ k: 'target', id, at: [x, y], accepts: ['fire'], frame: 'brazier', hw: 4, hh: 4 })),
    { k: 'wall', group: 'crossing.bell', at: [60, 6], style: 'brick' },
    { k: 'curio', id: 'bell.tools', at: [62, 6], frame: 'tools', solid: true, hw: 5, hh: 4, prompt: N('Search') },
    // the Broken Bridge
    { k: 'curio', id: 'bridge.tablet', at: [50, 33], frame: 'tablet', solid: true, hw: 5, hh: 3, prompt: N('Read') },
    { k: 'wire', id: 'zone.viewpoint', at: [55, 40.5], size: [3.8, 2.2] },
    { k: 'curio', id: 'vista.stone', at: [56.5, 41.4], frame: 'spyglass', solid: true, hw: 5, hh: 3, prompt: N('Look out') },
    // the Impossible Reflection
    { k: 'curio', id: 'garden.mirror', at: [4, 29], frame: 'mirror', solid: true, hw: 6, hh: 3 },
    // the Unburnt Letter: the bridge watch's notice board, and the ash only one fusion can unburn
    { k: 'curio', id: 'letter.board', at: LETTER_BOARD, frame: 'noticeBoard', solid: true, hw: 6, hh: 3, prompt: N('Read') },
    { k: 'target', id: 'letter.ashes', at: LETTER_ASHES, accepts: ['fire'], frame: 'ashes', solid: false, hw: 7, hh: 5, when: not(flag('letter.whole')) },
    { k: 'curio', id: 'letter.page', at: LETTER_ASHES, frame: 'letterPage', prompt: N('Read'), when: flag('letter.whole') },
    // the Chorus Crystal: it answers the echo you carry
    { k: 'curio', id: 'chorus.crystal', at: CHORUS_AT, frame: 'chorusCrystal', solid: true, hw: 6, hh: 4, prompt: N('Listen') },
    { k: 'curio', id: 'chorus.tablet', at: [51.4, 16.4], frame: 'tablet', solid: true, hw: 5, hh: 3, prompt: N('Read') },
    // the Secret Melody
    { k: 'curio', id: 'note.e', at: NOTES['note.e'].at, frame: 'note3', prompt: N('Listen') },
    { k: 'curio', id: 'note.f', at: NOTES['note.f'].at, frame: 'note4', prompt: N('Listen') },
    // micro events
    { k: 'micro', id: 'chime', at: [32, 45], size: [3, 2], chance: 0.5, cooldown: 60 },
    { k: 'micro', id: 'door', at: [42, 45], size: [2, 2], chance: 0.8, cooldown: 20 },
    { k: 'micro', id: 'drift', at: [32, 19], size: [4, 3], chance: 0.5, cooldown: 45 },
    { k: 'micro', id: 'puddle', at: [30, 31], size: [2, 2], chance: 0.6, cooldown: 40 },
    { k: 'micro', id: 'lamp', at: [32, 36], size: [2, 2], chance: 0.7, cooldown: 30 },
  ];
}

function refugeProps(): PropSpec[] {
  return [
    // the Empty House
    { k: 'curio', id: 'house.look', at: [6.5, 6.6], frame: '', hw: 6, hh: 3, prompt: N('Look') },
    { k: 'relic', id: 'relic:unsent.letter', at: [7.4, 5.2], when: (s) => houseCount(s) >= HOUSE_LETTER_AT && !hasRelic(s, 'relic:unsent.letter') },
    // Orren's Locked Drawer
    { k: 'curio', id: 'orren.desk', at: [5.6, 12], frame: 'desk', solid: true, hw: 9, hh: 4 },
    { k: 'relic', id: 'relic:blueprint', at: [5.6, 13.2], when: and(flag('drawer.open'), mem('mem:refuge.regret'), relicFree('relic:blueprint')) },
    // the Islet
    { k: 'relic', id: 'relic:figurine', at: [42, 32], when: relicFree('relic:figurine') },
    // the Twin Bells: struck together (a blade, a double's blade) they call everyone home
    ...BELLS.map(([id, x, y]): PropSpec => ({ k: 'target', id, at: [x, y], accepts: ['blade', 'ghost'], frame: 'signalBell', solid: true, hw: 4, hh: 3, cool: 0.15 })),
    { k: 'curio', id: 'bells.plaque', at: [23.6, 28.4], frame: 'plaque', prompt: N('Read') },
    // the Well That Answers: a knock (Pulse) wakes what is at the bottom
    { k: 'target', id: 'well.depth', at: WELL_AT, accepts: ['push'], frame: '', solid: false, hw: 10, hh: 8 },
    { k: 'curio', id: 'well.rim', at: [19, 26.1], frame: '', hw: 9, hh: 3, prompt: N('Look') },
    // the Secret Melody: the silent organ and its score
    { k: 'curio', id: 'ref.score', at: [12, 20], frame: 'scoreStone', solid: true, hw: 5, hh: 3, prompt: N('Read') },
    ...[1, 2, 3, 4].map((n): PropSpec => ({ k: 'curio', id: `organ.k${n}`, at: [12.5 + n, 21.4], frame: `organKey${n}`, solid: true, hw: 4, hh: 3, prompt: N('Play') })),
    // the Ninefold Seal and the Forgotten Chamber
    { k: 'wall', group: 'refuge.seal', at: [48, 5], style: 'seal' },
    { k: 'wall', group: 'refuge.seal', at: [48, 6], style: 'seal' },
    { k: 'curio', id: 'refuge.seal', at: [47, 5.5], frame: '', hw: 4, hh: 8, prompt: N('Look') },
    { k: 'curio', id: 'ninth.resonator', at: [54.5, 5.6], frame: 'ancientRes', solid: true, hw: 12, hh: 5, prompt: N('Touch') },
    { k: 'relic', id: 'relic:ninth.chord', at: [54.5, 7.4], when: (s) => hasSecret(s, 'myst:ninth') && !hasRelic(s, 'relic:ninth.chord') },
    // things people keep (no reward: they tell you who lives here)
    { k: 'curio', id: 'ref.books', at: [31, 12.2], frame: 'books', solid: true, hw: 6, hh: 3, prompt: N('Read') },
    { k: 'curio', id: 'ref.mapboard', at: [34, 14], frame: 'mapBoard', solid: true, hw: 10, hh: 3 },
    { k: 'curio', id: 'ref.tea', at: [29.6, 25.6], frame: 'tea' },
    { k: 'curio', id: 'ref.tools', at: [16.5, 12], frame: 'toolRack', solid: true, hw: 8, hh: 3 },
    { k: 'curio', id: 'ref.letters', at: [35.4, 10.6], frame: 'letters', prompt: N('Read') },
    { k: 'curio', id: 'ref.photo', at: [11, 8.6], frame: 'photoPost', solid: true, hw: 4, hh: 3 },
    { k: 'curio', id: 'ref.figures', at: [35.6, 27], frame: 'figures', solid: true, hw: 6, hh: 3 },
    { k: 'curio', id: 'ref.crystal', at: [28.4, 20.6], frame: 'lyraCrystal', hw: 4, hh: 4 },
    { k: 'curio', id: 'ref.device', at: [16.5, 15.4], frame: 'device', solid: true, hw: 5, hh: 3 },
    { k: 'curio', id: 'ref.painting', at: [33, 12.4], frame: 'easel', solid: true, hw: 5, hh: 3 },
    { k: 'curio', id: 'ref.sapling', at: [11, 5.4], frame: '', hw: 5, hh: 4, when: (s) => hasSecret(s, 'sec:grove.hollowtree') },
    // micro events
    { k: 'micro', id: 'cat', at: [25, 25], size: [6, 4], chance: 0.35, cooldown: 80 },
    { k: 'micro', id: 'pip', at: [37, 28], size: [3, 3], chance: 0.5, cooldown: 70 },
    { k: 'micro', id: 'lamplight', at: [28, 23], size: [2, 2], chance: 0.5, cooldown: 60 },
    { k: 'micro', id: 'heart', at: [25, 23], size: [3, 2], chance: 0.4, cooldown: 45 },
  ];
}

// ------------------------------------------------------------------ decor

export function decorFor(area: string, save: SaveData): DecorSpec[] {
  if (area === 'grove') return groveDecor(save);
  if (area === 'crossing') return crossingDecor(save);
  if (area === 'refuge') return refugeDecor(save);
  if (area === 'stacks') return stacksDecor();
  return [];
}

function groveDecor(save: SaveData): DecorSpec[] {
  const lit = hasFlag(save, 'tree.lit');
  const bloom = hasFlag(save, 'wisp.glade');
  const out: DecorSpec[] = [
    // the great hollow tree over the waking clearing; it fades while you are inside
    { frame: 'giantTree', at: [13, 33.3], depth: 4, fadeIn: [10.5, 28.5, 15.5, 32.5] },
    { frame: lit ? 'hollowLight' : 'hollowDark', at: [13, 30.9], depth: -40, flat: true, alpha: 0.9 },
    // glowing mushrooms and roots along the paths (decor only)
    { frame: 'glowShroom', at: [3.6, 22.4], anim: 'pulse', glow: 0x9fe8ff },
    { frame: 'glowShroom', at: [13.4, 26.2], anim: 'pulse', glow: 0x9fe8ff, flip: true },
    { frame: 'glowShroom', at: [27.4, 26.4], anim: 'pulse', glow: 0xc7a4ff },
    { frame: 'glowShroom', at: [47.2, 37.4], anim: 'pulse', glow: 0x9fe8ff },
    { frame: 'glowShroom', at: [62.4, 37.6], anim: 'pulse', glow: 0xc7a4ff, flip: true },
    { frame: 'roots', at: [8.4, 25.3], flat: true },
    { frame: 'roots', at: [40.4, 27.4], flat: true, flip: true },
    { frame: 'roots', at: [57.4, 33.4], flat: true },
    { frame: 'ruinStone', at: [26.6, 16.4] },
    { frame: 'ruinStone', at: [50.4, 27.6], flip: true },
    { frame: 'carvedRock', at: [4.6, 19.4] },
    // the Wisp Glade: buds that open once a wisp has been here
    ...([
      [5, 5.4],
      [6.2, 7],
      [8.6, 5.2],
      [9.2, 7.2],
      [4.6, 7.4],
      [7.4, 4.2],
    ] as [number, number][]).map(([x, y]): DecorSpec => ({ frame: bloom ? 'bloom' : 'bud', at: [x, y], anim: bloom ? 'pulse' : undefined, glow: bloom ? 0xc7a4ff : undefined })),
    // the Forgotten Camp
    { frame: 'tent', at: [61, 18.4], solid: [1.2, 0.5] },
    { frame: 'firepit', at: [59, 21], flat: true },
    { frame: 'prints', at: [56, 20.4], flat: true, alpha: 0.7 },
    { frame: 'prints', at: [63.4, 19.6], flat: true, alpha: 0.5, flip: true },
    // the Three Stones: the watching stone
    { frame: 'flatStone', at: [33, 8], flat: true },
    // the Sleeping Guardian
    { frame: 'sleeperBed', at: [67.5, 43.4], flat: true },
    // the Unfinished Corner
    // the workshop hides under the canopy until you are inside
    { frame: 'fx_coverWorkshop', at: [64, 11.2], depth: 80, fadeIn: [61, 6, 67, 10], fadeTo: 0 },
    { frame: 'devMug', at: [61.8, 7.7], depth: 12 },
    { frame: 'devSketch', at: [62.8, 7.8], depth: 12 },
    // the Silent Pond: reeds
    { frame: 'reeds', at: [42.4, 32.4] },
    { frame: 'reeds', at: [42.6, 36.2], flip: true },
    // the Stilled Stones: a hiding place in the brambles, a child's chalk count on a root
    { frame: 'chalkCount', at: [13.8, 43.1], flat: true },
    { frame: 'reeds', at: [12.6, 38.6] },
  ];
  if (lit) out.push({ frame: 'hollowGlow', at: [13, 29.6], glow: 0xffc070, anim: 'flicker', depth: 100000 });
  out.push(...anomalyDecor('grove', save));
  return out;
}

/** Violet motes where the Fracture is loose; once the area's boss falls they are gone. */
function anomalyDecor(area: string, save: SaveData): DecorSpec[] {
  if (calmIn(area, save)) return [];
  return (ANOMALIES[area]?.at ?? []).map((at, i): DecorSpec => ({ frame: '', at, anim: 'fracture', p: i * 1.7 }));
}

const CLOCKS: [number, number, number][] = [
  // [x, y, stopped hour]
  [27, 42.6, 3.2],
  [40.6, 30.4, 6.7],
  [37.4, 20.6, 11.5],
  [24.6, 7.4, 1.9],
  [56.6, 3.4, 8.3],
];

function crossingDecor(save: SaveData): DecorSpec[] {
  const run = hasFlag(save, 'open:crossing.clockdoor');
  const ate = save.story.memories.includes('mem:crossing.dinner');
  const out: DecorSpec[] = [
    // the clock tower face: one minute before nine (it runs once the gears remember)
    { frame: 'clockTower', at: [19, 44], depth: -2, solid: [1.2, 0.4] },
    { frame: 'clockHands', at: [19, 42.5], anim: 'clock', p: run ? -1 : 8.98, depth: 2 },
    ...CLOCKS.map(([x, y, h]): DecorSpec => ({ frame: 'clockSmall', at: [x, y], anim: 'clock', p: h })),
    // the Frozen Dinner: a table, chairs and plates hanging in the stopped second
    { frame: 'window', at: [45.5, 43.1], glow: 0xb8a8ff, anim: 'pulse' },
    { frame: 'table', at: [45.5, 45.3], solid: [1.4, 0.45] },
    { frame: 'tableCrystal', at: [45.6, 44.7], glow: 0xc8a8ff, anim: 'pulse', depth: 8 },
    { frame: 'chair', at: [44.3, 45.5], anim: 'hover', p: 0 },
    { frame: 'chair', at: [46.8, 45.6], anim: 'hover', p: 1.7, flip: true },
    { frame: 'chair', at: [45.4, 44.2], anim: 'hover', p: 3.1 },
    { frame: 'plate', at: [45.0, 44.6], anim: 'hover', p: 0.6, depth: 10 },
    { frame: 'plate', at: [46.1, 44.7], anim: 'hover', p: 2.2, depth: 10 },
    { frame: 'cup', at: [45.6, 44.3], anim: ate ? undefined : 'hover', p: 1.1, depth: 12 },
    { frame: 'doorLoop', at: [43, 45.4] },
    // the Four Lamps: the ring mark where a dancer once turned
    { frame: 'ringMark', at: [ORBIT_CENTER[0], ORBIT_CENTER[1]], flat: true },
    // the braziers' tally marks
    ...BRAZIERS.map(([, x, y, n]): DecorSpec => ({ frame: `tally${n}`, at: [x, y + 0.8], flat: true })),
    // the broken bridge's stub and a lamp that lights itself
    { frame: 'oldLantern', at: [34.4, 35.6] },
    // battle marks, a broken statue, a walled door with violet light
    { frame: 'scorch', at: [30.4, 19.6], flat: true },
    { frame: 'scorch', at: [20.4, 5.6], flat: true, flip: true },
    { frame: 'brokenStatue', at: [38.6, 45.6] },
    // the walled door's violet light dims to a warm glow once the Knight is at rest
    calmIn('crossing', save) ? { frame: 'walledDoor', at: [24.4, 27.4], glow: 0xffc890, alpha: 0.95 } : { frame: 'walledDoor', at: [24.4, 27.4], glow: 0xa98cff, anim: 'pulse' },
    { frame: 'chalk', at: [36.2, 33.6], flat: true },
    { frame: 'puddle', at: [30, 31.4], flat: true },
  ];
  out.push(...anomalyDecor('crossing', save));
  return out;
}

function refugeDecor(save: SaveData): DecorSpec[] {
  const out: DecorSpec[] = [
    { frame: 'houseShell', at: [6.5, 7.6], depth: -6 },
    { frame: 'sealDoor', at: [48, 6.6], depth: 1 },
    { frame: 'chamberGlow', at: [54.5, 5.5], glow: 0xa98cff, anim: 'pulse', depth: -60 },
    // the Forgotten Chamber stays under the forest until you walk in
    { frame: 'fx_coverChamber', at: [54.5, 10.6], depth: 120, fadeIn: [51.5, 1, 58, 9.5], fadeTo: 0 },
    // Orren repairing a device by the Forge
    { frame: '', at: [16.5, 15], anim: 'spark' },
  ];
  if (!hasFlag(save, 'open:refuge.seal')) out.push({ frame: 'fx_coverPassage', at: [51, 7.6], depth: 60, fadeIn: [48.5, 4.5, 51.5, 6.5], fadeTo: 0 });
  HOUSE_ITEMS.forEach(([m, frame], i) => {
    if (save.story.memories.includes(m)) out.push({ frame, at: HOUSE_SLOTS[i] });
  });
  if (hasSecret(save, 'sec:grove.hollowtree')) out.push({ frame: hasSecret(save, 'chain:lit') ? 'saplingLit' : 'sapling', at: [11, 5.6], glow: hasSecret(save, 'chain:lit') ? 0xffc070 : undefined, anim: hasSecret(save, 'chain:lit') ? 'flicker' : 'sway' });
  if (hasFlag(save, 'heart.sings')) out.push({ frame: 'heartRing', at: [25, 20.6], glow: 0xc8a8ff, anim: 'pulse', flat: true });
  // the well hums violet once something at its bottom has answered
  if (hasFlag(save, 'well.awake')) out.push({ frame: '', at: [19, 24.2], glow: 0xa98cff, anim: 'pulse' });
  // the letter from the bridge watch, kept beside the crystal Lyra watches
  if (save.story.seen.includes('talk:lyra.sec.letter')) out.push({ frame: 'letterKept', at: [29.1, 21.1], depth: 3 });
  return out;
}

function stacksDecor(): DecorSpec[] {
  // fragments of other times drifting around the Archive: a lantern of the Grove, a clock of the
  // Crossing, a bench of a village that never was
  return [
    { frame: 'oldLantern', at: [5, 6], anim: 'drift', p: 0.3, alpha: 0.85 },
    { frame: 'clockSmall', at: [35, 7], anim: 'drift', p: 1.4, alpha: 0.85 },
    { frame: 'chair', at: [6, 21], anim: 'drift', p: 2.2, alpha: 0.8 },
    { frame: 'cup', at: [34, 21], anim: 'drift', p: 3.1, alpha: 0.8 },
    { frame: 'ruinStone', at: [9, 26], anim: 'drift', p: 0.9, alpha: 0.8 },
    { frame: 'books', at: [31, 26], anim: 'drift', p: 1.9, alpha: 0.8 },
  ];
}
