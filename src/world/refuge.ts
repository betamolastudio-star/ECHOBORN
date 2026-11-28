import { TILE } from '../config/balance.ts';
import { fbm, hash2 } from '../core/math.ts';
import { hasUnlock, stacksOpen } from '../game/meta.ts';
import type { SaveData } from '../game/save.ts';
import { N } from '../i18n/mark.ts';
import { Lantern, Sign } from '../sim/props.ts';
import { AreaExit } from '../sim/props2.ts';
import { Building, Station, TrainingDummy, Villager } from '../sim/refuge.ts';
import { TileMap } from '../sim/TileMap.ts';
import { World } from '../sim/World.ts';
import { resetAfterDeath, type Area, type EncounterRun } from './area.ts';
import { applyLoadout } from './grove.ts';

/**
 * The Hollow Refuge: a village grown around a cracked Heart Crystal, reached through
 * the Crossing's Spire. Everything here is a place you walk to: the Forge and its
 * training ground, the Expedition Table, the Memory Archive, the Heart Crystal (where
 * Memory Shards are spent) and the Archivist's gate.
 */
/** Phase 7 widened the map east (columns 50+ are forest, except the Forgotten Chamber); the village itself is unchanged. */
export const REFUGE_W = 60;
const VILLAGE_W = 50;
export const REFUGE_H = 40;

export const REFUGE_SPOTS = {
  arrival: [25, 35],
  heart: [25, 20],
  forge: [10, 13],
  table: [39, 15],
  archive: [37, 8],
  gate: [25, 4],
  training: [10, 28],
} as const;

export function buildRefugeRows(): string[] {
  const W = REFUGE_W;
  const H = REFUGE_H;
  const g: string[][] = Array.from({ length: H }, () => Array.from({ length: W }, () => '.'));
  const set = (x: number, y: number, c: string) => {
    if (x >= 0 && y >= 0 && x < W && y < H) g[y][x] = c;
  };
  const get = (x: number, y: number) => (x >= 0 && y >= 0 && x < W && y < H ? g[y][x] : 'F');
  // a forest ring with a ragged inner edge
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (x >= VILLAGE_W) {
        set(x, y, 'F');
        continue;
      }
      const edge = Math.min(x, y, VILLAGE_W - 1 - x, H - 1 - y);
      if (edge < 2 || (edge < 4 && fbm(x * 0.35, y * 0.35, 3) > 0.55)) set(x, y, 'F');
      else if (fbm(x * 0.25, y * 0.25, 7) > 0.62) set(x, y, ',');
      else if (hash2(x, y, 4) < 0.05) set(x, y, '"');
    }
  // the plaza around the Heart Crystal
  for (let y = 13; y <= 27; y++)
    for (let x = 17; x <= 33; x++) {
      const dx = (x - 25) / 8;
      const dy = (y - 20) / 6.5;
      if (dx * dx + dy * dy <= 1) set(x, y, 'u');
    }
  // paths: south gate, forge, table, archive, gate, training ground
  const path = (x0: number, y0: number, x1: number, y1: number) => {
    let x = x0;
    let y = y0;
    while (x !== x1 || y !== y1) {
      for (let k = 0; k <= 1; k++) if (get(x + k, y) !== 'u') set(x + k, y, '=');
      if (y !== y1 && (x === x1 || Math.abs(y1 - y) > Math.abs(x1 - x))) y += Math.sign(y1 - y);
      else x += Math.sign(x1 - x);
    }
  };
  path(25, 38, 25, 26); // from the Spire stair
  path(18, 20, 10, 15); // to the Forge
  path(32, 19, 39, 17); // to the Expedition Table
  path(30, 15, 37, 10); // to the Archive
  path(25, 14, 25, 6); // to the Archivist's gate
  path(20, 25, 12, 26); // to the training ground
  // training ground: packed earth inside a fence
  for (let y = 24; y <= 32; y++) for (let x = 4; x <= 16; x++) set(x, y, '=');
  // pond in the south-east
  for (let y = 30; y <= 35; y++)
    for (let x = 38; x <= 46; x++) {
      const dx = (x - 42) / 4.5;
      const dy = (y - 32.5) / 2.6;
      if (dx * dx + dy * dy <= 1) set(x, y, '~');
    }
  // a few trees inside the ring
  for (const [x, y] of [
    [5, 20],
    [6, 9],
    [19, 9],
    [31, 6],
    [45, 10],
    [45, 20],
    [21, 33],
    [30, 35],
    [36, 25],
  ] as [number, number][])
    set(x, y, 'T');
  // the stair down to the Spire
  for (let x = 24; x <= 26; x++) {
    set(x, 38, '=');
    set(x, 39, '=');
  }
  // --- Phase 7 (see src/secrets/layout.ts)
  // the empty house in the north-west corner (open to the south)
  for (let y = 3; y <= 7; y++) for (let x = 3; x <= 9; x++) set(x, y, '.');
  for (let y = 4; y <= 6; y++) for (let x = 4; x <= 8; x++) set(x, y, 'w');
  // the pond islet: a strip of thin water from the north shore is the only way (a Blink)
  set(42, 32, '.');
  set(42, 30, 'y');
  set(42, 31, 'y');
  // the sealed passage east of the archive, and the Forgotten Chamber beyond the forest
  for (let x = 46; x <= 51; x++) for (let y = 5; y <= 6; y++) set(x, y, x >= 48 ? 'r' : '.');
  for (let y = 2; y <= 9; y++) for (let x = 52; x <= 57; x++) set(x, y, '*');
  for (const [x, y] of [[52, 2], [57, 2], [52, 9], [57, 9]] as [number, number][]) set(x, y, 'F');
  set(25, 38, 'E');
  set(25, 35, 'n');
  set(28, 23, 'L');
  set(22, 30, 'i');
  return g.map((r) => r.join(''));
}

/** What each villager says, by progress. Text is marked for translation. */
export function villagerLine(who: string, save: SaveData): string {
  const runs = save.runs.completed;
  switch (who) {
    case 'smith':
      if (save.fusions.length < 8) return N('Oda: The Forge remembers every pairing you have tried. Try them on the dummies, they do not mind.');
      if (!hasUnlock(save, 'training')) return N('Oda: Bring me shards for the Heart and I will raise a proper training ground. Moving targets, shields, the works.');
      return N('Oda: Order matters more than power. Swap them and the same two echoes become something else.');
    case 'carto':
      if (runs === 0) return N('Wren: The table shows where the Fracture is loose today. Pick a chart, any chart. It changes every time.');
      if (save.keys.length < 3) return N('Wren: Each kind of expedition hides a Memory Key the first time you clear it. The gate north wants all three.');
      return N('Wren: Today’s Daily Fracture is the same for everyone who plays today. No pressure. Well, some.');
    case 'scribe':
      if (!save.story.archivist) return N('Ilse: The Archivist keeps every action anyone ever made. It will keep yours, too, and use them. Be careful what you teach it.');
      return N('Ilse: The crystal is mending. The Archive is quieter now. Thank you, I think.');
    case 'kid':
      return save.story.archivist ? N('Pip: The big crystal hums now! Listen!') : N('Pip: I counted the cracks in the crystal. There are too many.');
  }
  return '...';
}

/** The training ground upgrade: a moving and a shielded dummy, and the sparring circle. */
export function addTraining(world: World): void {
  if (world.enemies.some((e) => e instanceof TrainingDummy && e.variant === 'move')) return;
  const T = (tx: number, ty: number) => ({ x: tx * TILE + 8, y: ty * TILE + 8 });
  world.addEnemy(new TrainingDummy(T(10, 26).x, T(10, 26).y, 'move'));
  world.addEnemy(new TrainingDummy(T(14, 28).x, T(14, 28).y, 'shield'));
  world.addProp(new Station(T(13, 31).x, T(13, 31).y, 'spar', 8, 4, N('Spar')));
}

export function createRefuge(save: SaveData, from: string | null = null): Area {
  const map = new TileMap(buildRefugeRows());
  const marker = (ch: string) => map.markers.find((q) => q.ch === ch)!;
  const arrival = marker('n');
  const cp = save.checkpoint && save.checkpoint.area === 'refuge' ? save.checkpoint : null;
  const T0 = (tx: number, ty: number) => ({ x: tx * TILE + 8, y: ty * TILE + 8 });
  // where you appear depends on where you come from: the stair, the table, the gate
  const start = from === 'expedition' ? T0(39, 17) : from === 'stacks' ? T0(25, 8) : from === 'crossing' ? { x: arrival.x, y: arrival.y } : (cp ?? { x: arrival.x, y: arrival.y });
  const world = new World(map, start.x, start.y, 777);
  applyLoadout(world, save);
  const T = (tx: number, ty: number) => ({ x: tx * TILE + 8, y: ty * TILE + 8 });

  for (const q of map.markers) {
    if (q.ch === 'E') world.addProp(new AreaExit(q.x, q.y + 6, 40, 8, 'crossing'));
    else if (q.ch === 'L') {
      const l = new Lantern(q.x, q.y, `rL${q.tx},${q.ty}`);
      l.lit = save.lanterns.includes(l.key);
      world.addProp(l);
    } else if (q.ch === 'i') world.addProp(new Sign(q.x, q.y, N('Welcome to the Hollow. Whatever the Fracture took from you, someone here is keeping a copy.')));
  }

  // buildings: base tile (bottom-centre), footprint half sizes in pixels
  const building = (frame: string, tx: number, ty: number, hw: number, hh: number) => {
    const b = T(tx, ty);
    world.addProp(new Building(b.x, b.y - hh, frame, hw, hh));
  };
  building('cottageA', 13, 7, 24, 8);
  building('cottageB', 44, 27, 24, 8);
  building('cottageC', 33, 32, 21, 8);
  building('forge', 10, 13, 36, 10);
  building('archive', 37, 8, 40, 10);
  building('pavilion', 39, 15, 30, 6);
  building('well', 19, 25, 9, 5);
  building('anvil', 15, 14, 8, 4);
  building('crate', 6, 15, 6, 5);
  for (let x = 4; x <= 16; x++) {
    if (x === 12 || x === 11) continue; // the gate into the training ground
    building('fence', x, 23, 8, 3);
  }
  for (const [frame, tx, ty] of [
    ['bench', 30, 25],
    ['flowerbed', 20, 16],
    ['flowerbed', 30, 16],
    ['banner', 22, 13],
    ['banner', 28, 13],
    ['flowerbed', 16, 9],
    ['flowerbed', 41, 21],
    ['crate', 43, 17],
    ['crate', 44, 17],
    ['bench', 18, 18],
    ['flowerbed', 34, 27],
    ['banner', 33, 4],
    ['banner', 17, 4],
  ] as [string, number, number][])
    world.addProp(new Building(T(tx, ty).x, T(tx, ty).y - 2, frame, 6, 2, frame === 'bench'));

  // stations sit in front of the buildings they belong to
  const st = (id: ConstructorParameters<typeof Station>[2], tx: number, ty: number, hw: number, hh: number, prompt: string) => {
    const p = T(tx, ty);
    world.addProp(new Station(p.x, p.y, id, hw, hh, prompt));
  };
  st('forge', 10, 14, 10, 4, N('Forge'));
  st('table', 39, 16, 16, 4, N('Expeditions'));
  st('archive', 37, 9, 8, 4, N('Archive'));
  st('heart', 25, 20, 14, 18, N('Heart Crystal'));
  st('gate', 25, 5, 16, 4, N('The gate'));


  // the Heart Crystal is solid; the gate is solid until three keys are set
  world.addProp(new Building(T(25, 20).x, T(25, 20).y + 2, 'heart', 10, 6));
  world.addProp(new Building(T(25, 4).x, T(25, 4).y, stacksOpen(save) ? 'gate3' : `gate${save.keys.length}`, 22, 6, true));

  // training dummies (the full training ground is a Heart Crystal unlock)
  world.addEnemy(new TrainingDummy(T(7, 28).x, T(7, 28).y, 'still'));
  if (hasUnlock(save, 'training')) addTraining(world);

  // villagers
  world.addProp(new Villager(T(14, 16).x, T(14, 16).y, 'smith', 16));
  world.addProp(new Villager(T(35, 18).x, T(35, 18).y, 'carto', 20));
  world.addProp(new Villager(T(33, 11).x, T(33, 11).y, 'scribe', 14));
  world.addProp(new Villager(T(37, 28).x, T(37, 28).y, 'kid', 40));

  const encounters: EncounterRun[] = [];
  world.script = (wd) => {
    wd.objective = refugeObjective(wd, save);
  };

  return {
    id: 'refuge',
    name: N('The Hollow Refuge'),
    music: 'refuge',
    world,
    start: { x: arrival.x, y: arrival.y },
    arrivals: { crossing: { x: arrival.x, y: arrival.y }, expedition: T(39, 17), stacks: T(25, 7) },
    encounters,
    onPlayerDied() {
      resetAfterDeath(world, encounters);
      for (const e of world.enemies) if (!e.passive) e.removed = true;
    },
    hint: () => null,
  };
}

function refugeObjective(w: World, save: SaveData): NonNullable<World['objective']> {
  const T = (tx: number, ty: number) => ({ x: tx * TILE + 8, y: ty * TILE + 8 });
  if (save.runs.started === 0) return { text: N('Plan an expedition at the table'), ...T(39, 16) };
  if (stacksOpen(save) && !save.story.archivist) return { text: N('The gate is open: face the Archivist'), ...T(25, 6) };
  if (save.keys.length < 3) return { text: N('Recover the Memory Keys ({n}/3)'), params: { n: save.keys.length }, ...T(39, 16) };
  void w;
  return { text: N('Choose your next expedition'), ...T(39, 16) };
}
