import { TILE } from '../config/balance.ts';
import { N } from '../i18n/mark.ts';
import type { SaveData } from '../game/save.ts';
import { Gate, Lantern, Pickup, Sign } from '../sim/props.ts';
import { AreaExit, DriftSpan, FallenSpan, Lever, RootSocket, SocketGroup } from '../sim/props2.ts';
import { TileMap } from '../sim/TileMap.ts';
import { World } from '../sim/World.ts';
import { EncounterRun, resetAfterDeath, sp, type Area, type EncounterDef } from './area.ts';
import { buildCrossingRows } from './crossingMap.ts';
import { applyLoadout } from './grove.ts';

const s = sp('s');
const e = sp('e');
const m = sp('m');
const w = sp('w');
const t = sp('t');

/** Ids are prefixed "c:" so they never collide with the grove's in the save. */
export const CROSSING_ENCOUNTERS: EncounterDef[] = [
  { id: 'c:moths', area: [23, 26, 41, 35], waves: [[m(28, 29), m(36, 30)]], drop: 'orbit' },
  {
    id: 'c:court',
    // only the court proper: chasing a moth up the bridge must not start a second fight
    area: [24, 14, 40, 22],
    waves: [
      [t(26, 16), t(38, 17), s(30, 21), s(35, 22)],
      [t(32, 15), m(26, 22), e(39, 21)],
    ],
    drop: 'anchor',
  },
  { id: 'c:warden', area: [48, 14, 59, 23], waves: [[w(54, 17), m(51, 15), m(57, 21)]], drop: 'recall' },
  { id: 'c:knight', area: [11, 2, 27, 10], waves: [[sp('K')(19, 6)]], lock: 'c:knightLock', opens: 'c:spire' },
];

const SIGNS: Record<string, string> = {
  '30,32': N('A tablet half-sunk in crystal: "The Crossing joined seven cities. The Fracture kept the bridges and threw away the roads."'),
  '14,28': N('Two soil sockets, gripped by roots at the same time, open the old garden door.'),
  '6,29': N('The garden kept growing after the gardeners were gone. Its bloom is yours.'),
  '50,30': N('A chart of stars nobody can see from here. It names fusions you have not tried yet.'),
  '16,2': N('The Spire. Beyond it, people say, a village keeps what the Fracture forgets.'),
};

export function createCrossing(save: SaveData, from: 'grove' | 'refuge' | null): Area {
  const map = new TileMap(buildCrossingRows());
  const marker = (ch: string) => map.markers.find((q) => q.ch === ch)!;
  const arrival = marker('n');
  const spire = { x: 19 * TILE + 8, y: 3 * TILE + 8 };
  const cp = save.checkpoint && save.checkpoint.area === 'crossing' ? save.checkpoint : null;
  const start = from === 'refuge' ? spire : from === 'grove' || !cp ? { x: arrival.x, y: arrival.y } : cp;
  const world = new World(map, start.x, start.y, 4242);
  applyLoadout(world, save);
  const solved = new Set(save.puzzles);

  const drift: [number, number][] = [];
  const fallen: [number, number][] = [];
  for (const q of map.markers) {
    const key = `${q.tx},${q.ty}`;
    switch (q.ch) {
      case 'D':
        drift.push([q.tx, q.ty]);
        break;
      case 'Y':
        fallen.push([q.tx, q.ty]);
        break;
      case 'L': {
        const l = new Lantern(q.x, q.y, `cL${key}`);
        l.lit = save.lanterns.includes(l.key);
        world.addProp(l);
        break;
      }
      case 'i':
        world.addProp(new Sign(q.x, q.y, SIGNS[key] ?? '...'));
        break;
      case 'o':
        world.addProp(new RootSocket(q.x, q.y, 'c:roots'));
        break;
      case 'G': {
        const group = q.ty === 1 ? 'c:spire' : q.ty === 9 ? 'c:shortcut' : 'c:roots';
        // the Spire opens when the Knight falls (also for saves made before Phase 4)
        world.addProp(new Gate(q.x, q.y, group, 'rift', solved.has(group) || (group === 'c:spire' && save.bosses.includes('knight'))));
        break;
      }
      case 'X':
        world.addProp(new Gate(q.x, q.y, 'c:knightLock', 'vines', true));
        break;
      case 'l':
        world.addProp(new Lever(q.x, q.y, 'c:shortcut', solved.has('c:shortcut')));
        break;
      case 'U':
        if (!save.upgrades.includes('bloom')) world.addPickup(new Pickup(q.x, q.y, 'upgrade', null, 'bloom'));
        break;
      case 'M':
        if (!save.upgrades.includes('starmap')) world.addPickup(new Pickup(q.x, q.y, 'upgrade', null, 'starmap'));
        break;
      case 'E':
        world.addProp(new AreaExit(q.x, q.y + 6, 24, 8, 'grove'));
        break;
      case 'Z':
        world.addProp(new AreaExit(q.x, q.y - 2, 24, 6, 'refuge'));
        break;
    }
  }
  const sockets = new SocketGroup('c:roots');
  sockets.solved = solved.has('c:roots');
  world.addProp(sockets);

  // the drifting span lines up with the crossing row at its centre
  const dxs = drift.map((d) => d[0]);
  const spanX = ((Math.min(...dxs) + Math.max(...dxs) + 1) / 2) * TILE;
  const spanY = drift[0][1] * TILE + 8;
  const span = new DriftSpan(spanX, spanY, drift, 44);
  world.addProp(span);
  const fallenSpan = new FallenSpan(fallen, { x: fallen[0][0] * TILE + 8, y: (Math.max(...fallen.map((f) => f[1])) + 2) * TILE + 8 });
  // once crossed it stays fallen-but-recallable rather than replaying the collapse
  if (solved.has('c:span')) {
    fallenSpan.state = 'fallen';
    for (const [tx, ty] of fallen) map.setGround(tx, ty, 'v');
  }
  world.addProp(fallenSpan);

  const encounters = CROSSING_ENCOUNTERS.map((d) => new EncounterRun(d, save.encounters.includes(d.id)));
  for (const enc of encounters) enc.restoreDrop(world);

  world.script = (wd) => {
    for (const enc of encounters) enc.update(wd);
    wd.objective = objectiveFor(wd, encounters, span, fallenSpan);
  };

  return {
    id: 'crossing',
    name: N('Shattered Crossing'),
    music: 'crossing',
    world,
    start: { x: arrival.x, y: arrival.y },
    arrivals: { grove: { x: arrival.x, y: arrival.y }, refuge: spire },
    encounters,
    onPlayerDied() {
      resetAfterDeath(world, encounters);
    },
    hint: (wd) => crossingHint(wd, span, fallenSpan),
  };
}

const T = (tx: number, ty: number) => ({ x: tx * TILE + 8, y: ty * TILE + 8 });

function objectiveFor(w: World, enc: EncounterRun[], span: DriftSpan, fallen: FallenSpan): { text: string; x: number; y: number } {
  const p = w.player;
  const done = (id: string) => enc.find((e) => e.def.id === id)!.state === 'done';
  const tx = p.x / TILE;
  const ty = p.y / TILE;
  if (!done('c:moths')) return { text: N('Explore the ruins'), ...T(32, 30) };
  if (!done('c:court')) return { text: N('Cross the Sentinel Court'), ...T(32, 19) };
  const pastChannel = tx > 46.5 || ty < 9.5;
  if (!pastChannel && !done('c:knight')) return span.bridged ? { text: N('Cross the span'), ...T(45, 19) } : { text: N('Chain the drifting span'), ...T(43, 19) };
  if (!done('c:warden') && ty > 9.5) return { text: N('Face the Warden'), ...T(54, 18) };
  if (ty > 9.5 && tx > 46.5) return fallen.state === 'restored' ? { text: N('Cross before it falls again'), ...T(53, 9) } : { text: N('Cross the fallen bridge'), ...T(53, 13) };
  if (!done('c:knight')) return { text: N('Face the Knight'), ...T(19, 6) };
  return { text: N('The Spire is open: climb to the Refuge'), ...T(19, 1) };
}

function crossingHint(w: World, span: DriftSpan, fallen: FallenSpan): string | null {
  const p = w.player;
  const tx = p.x / TILE;
  const ty = p.y / TILE;
  if (tx > 38 && tx < 44 && ty > 16 && ty < 22 && !span.bridged) {
    if (!p.owned.has('anchor')) return N('The span drifts past the crossing. Something here could hold it still.');
    if (p.slots[0] !== 'anchor') return N('Put Anchor first ({codex}), wait for the span to line up with the crossing, then chain it with {echo}.');
  }
  if (tx > 50 && tx < 56 && ty > 12 && ty < 16 && fallen.state === 'fallen') {
    if (p.slots[0] !== 'recall') return N('The bridge’s echo hangs over the void. Put Recall first ({codex}) and throw the disc through it.');
  }
  if (tx > 9 && tx < 18 && ty > 27 && ty < 35) {
    if (!p.owned.has('thorn')) return N('These soil sockets want roots. The grove’s old guardian grew them once.');
    if (p.slots[0] !== 'thorn') return N('Put Thorn first and raise walls over both sockets before the first one withers.');
  }
  return null;
}
