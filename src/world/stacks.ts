import { TILE } from '../config/balance.ts';
import { fbm, hash2 } from '../core/math.ts';
import type { SaveData } from '../game/save.ts';
import { N } from '../i18n/mark.ts';
import { Archivist, Erasure, HostileEcho, TemporalCopy, TimeField } from '../sim/archivist.ts';
import { Hazard } from '../sim/hazards.ts';
import { Gate, Lantern, Sign } from '../sim/props.ts';
import { AreaExit } from '../sim/props2.ts';
import { Building } from '../sim/refuge.ts';
import { enableResidue } from '../sim/residue.ts';
import { TileMap } from '../sim/TileMap.ts';
import { World } from '../sim/World.ts';
import type { Area } from './area.ts';
import { applyLoadout } from './grove.ts';

/**
 * The Archivist's Stacks: a ruined library hanging over the Fracture. A lantern on the
 * bridge is the checkpoint before the fight; the arena locks when the fight starts and
 * resets cleanly after a fall (no softlock: the gates reopen, the boss is removed).
 */
export const STACKS_W = 40;
export const STACKS_H = 34;
export const STACKS = {
  centre: [20, 13],
  lecterns: [
    [13, 10],
    [27, 10],
    [20, 18],
  ],
  alcoves: [
    [7, 13],
    [33, 13],
    [20, 4],
  ],
  arena: [8, 4, 32, 21],
};

export function buildStacksRows(): string[] {
  const g: string[][] = Array.from({ length: STACKS_H }, () => Array.from({ length: STACKS_W }, () => 'v'));
  const set = (x: number, y: number, c: string) => {
    if (x >= 0 && y >= 0 && x < STACKS_W && y < STACKS_H) g[y][x] = c;
  };
  // the reading floor: an oval of old stone with a ragged, crumbling edge
  for (let y = 0; y < STACKS_H; y++)
    for (let x = 0; x < STACKS_W; x++) {
      const dx = (x - 20) / 13.5;
      const dy = (y - 13) / 9.5;
      const d = dx * dx + dy * dy + (fbm(x * 0.4, y * 0.4, 5) - 0.5) * 0.2;
      if (d <= 1) set(x, y, hash2(x, y, 3) < 0.12 ? ';' : 'q');
    }
  // the three alcoves (safe from Erasure)
  for (const [ax, ay] of STACKS.alcoves)
    for (let y = ay - 2; y <= ay + 2; y++) for (let x = ax - 2; x <= ax + 2; x++) if (Math.hypot(x - ax, y - ay) <= 2.2) set(x, y, 'r');
  // the bridge and the antechamber
  for (let y = 22; y < STACKS_H; y++) for (let x = 19; x <= 21; x++) set(x, y, 'k');
  for (let y = 26; y <= 30; y++) for (let x = 17; x <= 23; x++) set(x, y, 'q');
  return g.map((r) => r.join(''));
}

export interface StacksArea extends Area {
  boss: () => Archivist | null;
  fightOn: () => boolean;
}

export function createStacks(save: SaveData): StacksArea {
  const map = new TileMap(buildStacksRows());
  const T = (tx: number, ty: number) => ({ x: tx * TILE + 8, y: ty * TILE + 8 });
  // props are placed in code so the stone under them stays stone
  const arrival = { x: 20 * TILE + 8, y: 29 * TILE + 8 };
  const cp = save.checkpoint && save.checkpoint.area === 'stacks' ? save.checkpoint : null;
  const start = cp ?? { x: arrival.x, y: arrival.y };
  const world = new World(map, start.x, start.y, 9001);
  applyLoadout(world, save);
  enableResidue(world);

  world.addProp(new AreaExit(T(20, 33).x, T(20, 33).y + 6, 24, 8, 'refuge'));
  const lantern = new Lantern(T(22, 27).x, T(22, 27).y, 'sL');
  lantern.lit = save.lanterns.includes(lantern.key);
  world.addProp(lantern);
  world.addProp(new Sign(T(18, 27).x, T(18, 27).y, N('“Everything you do is kept here. Everything kept can be read back.” — the first Archivist')));
  for (let x = 19; x <= 21; x++) world.addProp(new Gate(T(x, 23).x, T(x, 23).y, 'stacksLock', 'vines', true));
  // shelves along the north wall, toppled ones at the sides; lecterns mark the sigils
  for (const [frame, tx, ty] of [
    ['shelf0', 13, 5],
    ['shelf1', 20, 4],
    ['shelf0', 27, 5],
    ['shelf1', 10, 17],
    ['shelf0', 30, 17],
  ] as [string, number, number][]) {
    const p = T(tx, ty);
    world.addProp(new Building(p.x, p.y, frame, 14, 6));
  }
  for (const [tx, ty] of STACKS.lecterns) {
    const p = T(tx, ty);
    world.addProp(new Building(p.x, p.y + 4, 'lectern', 5, 3));
  }

  const lecterns = STACKS.lecterns.map(([tx, ty]) => ({ x: T(tx, ty).x, y: T(tx, ty).y + 14 }));
  const alcoves = STACKS.alcoves.map(([tx, ty]) => ({ ...T(tx, ty), r: 22 }));
  let boss: Archivist | null = null;
  let state: 'idle' | 'on' | 'done' = 'idle';
  const lock = (open: boolean) => {
    for (const g of world.props) if (g instanceof Gate && g.group === 'stacksLock') g.setOpen(world, open);
  };

  world.script = (wd) => {
    const p = wd.player;
    const [x0, y0, x1, y1] = STACKS.arena;
    const inside = p.x / TILE >= x0 && p.x / TILE <= x1 && p.y / TILE >= y0 && p.y / TILE <= y1 + 0.5;
    if (state === 'idle' && inside && p.state !== 'dead') {
      state = 'on';
      lock(false);
      const c = T(STACKS.centre[0], STACKS.centre[1]);
      boss = new Archivist(c.x, c.y, lecterns, alcoves);
      wd.addEnemy(boss);
      wd.fx.push({ t: 'spawn', x: c.x, y: c.y });
      wd.events.push({ t: 'encounterStart', id: 'archivist' });
    }
    if (state === 'on' && boss?.dead) {
      state = 'done';
      lock(true);
    }
    wd.objective =
      state === 'on'
        ? { text: N('Survive the Archivist'), x: boss?.x ?? p.x, y: boss?.y ?? p.y }
        : state === 'done'
          ? { text: N('Return to the Refuge'), ...T(20, 32) }
          : { text: N('Enter the reading room'), ...T(20, 14) };
  };

  return {
    id: 'stacks',
    name: N('The Archivist’s Stacks'),
    music: 'archivist',
    world,
    start: { x: arrival.x, y: arrival.y },
    arrivals: { refuge: { x: arrival.x, y: arrival.y } },
    encounters: [],
    boss: () => boss,
    fightOn: () => state === 'on',
    onPlayerDied() {
      // a clean retry: the fight resets, the doors reopen, the checkpoint is the lantern
      if (state === 'on') {
        for (const e of world.enemies) if (e instanceof Archivist || e instanceof TemporalCopy) e.removed = true;
        boss = null;
        state = 'idle';
        lock(true);
      }
      world.effects = world.effects.filter((fx) => !(fx instanceof HostileEcho || fx instanceof Erasure || fx instanceof TimeField || fx instanceof Hazard) && !fx.hostile);
    },
    hint: () => null,
  };
}
