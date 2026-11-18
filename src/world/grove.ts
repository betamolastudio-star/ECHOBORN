import { TILE } from '../config/balance.ts';
import type { SaveData } from '../game/save.ts';
import type { EchoId } from '../sim/echo/types.ts';
import { ENEMY_FACTORY, type Enemy } from '../sim/enemies.ts';
import { Boulder, Bramble, Gate, Lantern, Pickup, Plate, PlateGroup, Shrine, Sign } from '../sim/props.ts';
import { TileMap } from '../sim/TileMap.ts';
import { World } from '../sim/World.ts';
import { buildGroveRows } from './groveMap.ts';

type Spawn = { k: 's' | 'e' | 'h'; x: number; y: number };
interface EncounterDef {
  id: string;
  /** Trigger rectangle in tiles (inclusive). */
  area: [number, number, number, number];
  waves: Spawn[][];
  /** The last enemy of the first wave carries this Echo. */
  drop?: EchoId;
  lock?: string;
}

const s = (x: number, y: number): Spawn => ({ k: 's', x, y });
const e = (x: number, y: number): Spawn => ({ k: 'e', x, y });
const h = (x: number, y: number): Spawn => ({ k: 'h', x, y });

const ENCOUNTERS: EncounterDef[] = [
  { id: 'ember', area: [3, 15, 14, 25], waves: [[e(9, 18)]], drop: 'ember' },
  {
    id: 'meadow',
    area: [18, 15, 30, 27],
    waves: [
      [s(26, 17), s(28, 23), s(22, 24)],
      [s(25, 16), e(29, 20), s(21, 25), s(27, 26)],
    ],
    drop: 'blink',
  },
  {
    id: 'hollow',
    area: [38, 16, 51, 28],
    waves: [[h(46, 22)], [s(41, 17), s(48, 27), e(50, 21), s(42, 26)]],
    drop: 'pulse',
    lock: 'hollowLock',
  },
];

const SIGNS: Record<string, string> = {
  '24,11': 'Carved in the stone: "We recorded the world so we would not forget it. Then the world began to replay itself."',
  '49,33': 'A quiet pool. Somebody left a note: "Echoes fade if you never use them. Combine everything."',
};

class EncounterRun {
  readonly def: EncounterDef;
  state: 'idle' | 'active' | 'between' | 'done' = 'idle';
  wave = 0;
  enemies: Enemy[] = [];
  private betweenT = 0;
  constructor(def: EncounterDef, done: boolean) {
    this.def = def;
    if (done) this.state = 'done';
  }

  update(world: World): void {
    if (this.state === 'done') return;
    const p = world.player;
    if (this.state === 'idle') {
      const [x0, y0, x1, y1] = this.def.area;
      const tx = p.x / TILE;
      const ty = p.y / TILE;
      if (p.state !== 'dead' && tx >= x0 && tx <= x1 + 1 && ty >= y0 && ty <= y1 + 1) this.start(world);
      return;
    }
    if (this.state === 'between') {
      if (!p.frozen) this.betweenT -= 1 / 60;
      if (this.betweenT <= 0) this.spawnWave(world);
      return;
    }
    const alive = this.enemies.filter((en) => !en.dead);
    if (this.wave === 0 && this.def.drop && alive.length === 1 && !world.player.owned.has(this.def.drop)) alive[0].dropEcho = this.def.drop;
    if (alive.length === 0) {
      if (this.wave === 0) this.guaranteeDrop(world);
      if (this.wave + 1 < this.def.waves.length) {
        this.wave++;
        this.state = 'between';
        this.betweenT = 2.2;
      } else {
        this.state = 'done';
        this.setLock(world, true);
        world.events.push({ t: 'encounterClear', id: this.def.id });
      }
    }
  }

  /**
   * The wave carrying a story Echo must always leave it behind, even when its last
   * enemies die on the same tick (nobody was ever "the last one alive").
   */
  private guaranteeDrop(world: World): void {
    const id = this.def.drop;
    if (!id || world.player.owned.has(id) || world.pickups.some((q) => q.echo === id)) return;
    const last = this.enemies[this.enemies.length - 1];
    const at = world.findFreeNear(last?.x ?? world.player.x, last?.y ?? world.player.y, 4) ?? { x: world.player.x, y: world.player.y };
    world.addPickup(new Pickup(at.x, at.y, 'echo', id));
  }

  /** On load: a cleared encounter whose Echo was never picked up offers it again. */
  restoreDrop(world: World): void {
    const id = this.def.drop;
    if (this.state !== 'done' || !id || world.player.owned.has(id)) return;
    const [x0, y0, x1, y1] = this.def.area;
    const at = world.findFreeNear(((x0 + x1) / 2) * TILE + 8, ((y0 + y1) / 2) * TILE + 8, 4);
    if (at) world.addPickup(new Pickup(at.x, at.y, 'echo', id));
  }

  private start(world: World): void {
    this.wave = 0;
    this.setLock(world, false);
    this.spawnWave(world);
    world.events.push({ t: 'encounterStart', id: this.def.id });
  }

  private spawnWave(world: World): void {
    this.state = 'active';
    this.enemies = this.def.waves[this.wave].map((sp) => {
      const en = ENEMY_FACTORY[sp.k](sp.x * TILE + 8, sp.y * TILE + 8);
      en.encounter = this.def.id;
      world.addEnemy(en);
      world.fx.push({ t: 'spawn', x: en.x, y: en.y });
      return en;
    });
    world.sfx('spawn');
  }

  private setLock(world: World, open: boolean): void {
    if (!this.def.lock) return;
    for (const g of world.props) if (g instanceof Gate && g.group === this.def.lock) g.setOpen(world, open);
  }

  /** Called when the player dies mid-fight: the encounter resets cleanly. */
  reset(world: World): void {
    if (this.state === 'done' || this.state === 'idle') return;
    for (const en of this.enemies) en.removed = true;
    this.enemies = [];
    this.state = 'idle';
    this.setLock(world, true);
  }
}

export interface Grove {
  world: World;
  start: { x: number; y: number };
  rift: { x: number; y: number };
  exit: { x: number; y: number };
  encounters: EncounterRun[];
  onPlayerDied(): void;
}

export function createGrove(save: SaveData): Grove {
  const map = new TileMap(buildGroveRows());
  const marker = (ch: string) => map.markers.find((m) => m.ch === ch)!;
  const startM = marker('P');
  const start = save.checkpoint ?? { x: startM.x, y: startM.y };
  const world = new World(map, start.x, start.y, 1337);
  const p = world.player;
  for (const id of save.owned) p.grantEcho(id);
  if (save.slots[0] || save.slots[1]) p.slots = [save.slots[0], save.slots[1]];
  const solved = new Set(save.puzzles);

  for (const m of map.markers) {
    const key = `${m.tx},${m.ty}`;
    switch (m.ch) {
      case 'B':
        if (!solved.has('bramble')) world.addProp(new Bramble(m.x, m.y));
        break;
      case 'O': {
        const b = new Boulder(m.x, m.y);
        if (solved.has('shrineGate')) {
          const plate = map.markers.find((q) => q.ch === 'p' && q.ty > 5)!;
          b.x = plate.x;
          b.y = plate.y;
          b.locked = true;
        }
        world.addProp(b);
        break;
      }
      case 'p':
        world.addProp(new Plate(m.x, m.y, m.ty <= 5 ? 'exitGate' : 'shrineGate'));
        break;
      case 'G': {
        const group = m.ty <= 5 ? 'exitGate' : 'shrineGate';
        world.addProp(new Gate(m.x, m.y, group, 'rift', solved.has(group)));
        break;
      }
      case 'X':
        world.addProp(new Gate(m.x, m.y, 'hollowLock', 'vines', true));
        break;
      case 'S': {
        const sh = new Shrine(m.x, m.y, 'mirror');
        if (save.owned.includes('mirror')) {
          sh.spent = true;
          sh.interactable = false;
        }
        world.addProp(sh);
        break;
      }
      case 'L': {
        const l = new Lantern(m.x, m.y, `L${key}`);
        l.lit = save.lanterns.includes(l.key);
        world.addProp(l);
        break;
      }
      case 'i':
        world.addProp(new Sign(m.x, m.y, SIGNS[key] ?? '...'));
        break;
    }
  }
  for (const g of ['shrineGate', 'exitGate']) {
    const pg = new PlateGroup(g);
    pg.solved = solved.has(g);
    world.addProp(pg);
  }

  const encounters = ENCOUNTERS.map((d) => new EncounterRun(d, save.encounters.includes(d.id)));
  for (const enc of encounters) enc.restoreDrop(world);
  const rift = marker('K');
  const exit = marker('c');
  let exitFired = false;

  world.script = (w) => {
    for (const enc of encounters) enc.update(w);
    w.objective = objectiveFor(w, encounters, exit);
    const pl = w.player;
    if (!exitFired && pl.state !== 'dead' && pl.y < exit.y + 10 && Math.abs(pl.x - exit.x) < 24) {
      exitFired = true;
      w.events.push({ t: 'groveComplete' });
    }
  };

  return {
    world,
    start,
    rift: { x: rift.x, y: rift.y },
    exit: { x: exit.x, y: exit.y },
    encounters,
    onPlayerDied() {
      for (const enc of encounters) enc.reset(world);
      world.effects = world.effects.filter((fx) => fx.kind !== 'bomb');
    },
  };
}

const T = (tx: number, ty: number) => ({ x: tx * TILE + 8, y: ty * TILE + 8 });

function objectiveFor(w: World, enc: EncounterRun[], exit: { x: number; y: number }): { text: string; x: number; y: number } {
  const p = w.player;
  const done = (id: string) => enc.find((e) => e.def.id === id)!.state === 'done';
  const brambles = w.props.some((pr) => pr instanceof Bramble);
  const gateOpen = (group: string) => w.props.some((pr) => pr instanceof PlateGroup && pr.group === group && pr.solved);
  if (!p.owned.has('ember')) return { text: 'Follow the light north', ...T(9, 19) };
  if (brambles) return { text: 'Burn through the brambles', ...T(15, 21) };
  if (!done('meadow')) return { text: 'Clear the meadow', ...T(24, 21) };
  if (!done('hollow')) {
    if (p.x < 34 * TILE) return { text: 'Cross the fracture', ...T(33, 20) };
    return { text: 'Survive the hollow', ...T(44, 22) };
  }
  if (!gateOpen('shrineGate')) return { text: 'Push the boulder onto the plate', ...T(44, 15) };
  if (!p.owned.has('mirror')) return { text: 'Take the echo from the shrine', ...T(44, 9) };
  if (!gateOpen('exitGate')) return { text: 'Hold both plates at once', ...T(44, 3) };
  return { text: 'Leave the grove', x: exit.x, y: exit.y };
}
