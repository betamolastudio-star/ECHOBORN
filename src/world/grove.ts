import { TILE } from '../config/balance.ts';
import { N } from '../i18n/mark.ts';
import type { SaveData } from '../game/save.ts';
import { Boulder, Bramble, Gate, Lantern, Plate, PlateGroup, Shrine, Sign } from '../sim/props.ts';
import { AreaExit, ResinPod } from '../sim/props2.ts';
import { TileMap } from '../sim/TileMap.ts';
import { World } from '../sim/World.ts';
import { EncounterRun, resetAfterDeath, sp, type Area, type EncounterDef } from './area.ts';
import { buildGroveRows } from './groveMap.ts';

const s = sp('s');
const e = sp('e');
const h = sp('h');

export const GROVE_ENCOUNTERS: EncounterDef[] = [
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
  // optional: the grove's guardian (rewards Thorn and Heartwood)
  { id: 'rootbound', area: [61, 30, 74, 40], waves: [[sp('R')(67, 35)]], lock: 'rootLock' },
];

const SIGNS: Record<string, string> = {
  '24,11': N('Carved in the stone: "We recorded the world so we would not forget it. Then the world began to replay itself."'),
  '49,33': N('A quiet pool. Somebody left a note: "Echoes fade if you never use them. Combine everything."'),
  '56,32': N('Beyond the roots sleeps the grove’s oldest guardian. Its bark drinks blades, but resin pods burn, and a burning pod brings it to its knees.'),
};

export function createGrove(save: SaveData, from: 'crossing' | null = null): Area {
  const map = new TileMap(buildGroveRows());
  const marker = (ch: string) => map.markers.find((m) => m.ch === ch)!;
  const startM = marker('P');
  const arrival = marker('n');
  const cp = save.checkpoint && save.checkpoint.area === 'grove' ? save.checkpoint : null;
  const start = from === 'crossing' ? { x: arrival.x, y: arrival.y } : cp ?? { x: startM.x, y: startM.y };
  const world = new World(map, start.x, start.y, 1337);
  applyLoadout(world, save);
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
      case 'J':
        world.addProp(new Gate(m.x, m.y, 'rootLock', 'vines', true));
        break;
      case 'z':
        world.addProp(new ResinPod(m.x, m.y));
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
      case 'c':
        world.addProp(new AreaExit(m.x + 8, m.y - 2, 22, 8, 'crossing'));
        break;
    }
  }
  for (const g of ['shrineGate', 'exitGate']) {
    const pg = new PlateGroup(g);
    pg.solved = solved.has(g);
    world.addProp(pg);
  }

  const encounters = GROVE_ENCOUNTERS.map((d) => new EncounterRun(d, save.encounters.includes(d.id)));
  for (const enc of encounters) enc.restoreDrop(world);
  const rift = marker('K');
  const exit = marker('c');

  world.script = (w) => {
    for (const enc of encounters) enc.update(w);
    w.objective = objectiveFor(w, encounters, exit);
  };

  return {
    id: 'grove',
    name: N('Whispering Grove'),
    music: 'grove',
    world,
    start: { x: startM.x, y: startM.y },
    arrivals: { crossing: { x: arrival.x, y: arrival.y } },
    rift: { x: rift.x, y: rift.y },
    encounters,
    onPlayerDied() {
      resetAfterDeath(world, encounters);
    },
    hint: (w) => groveHint(w),
  };
}

/** Owned echoes, slots and upgrades carry over between areas. */
export function applyLoadout(world: World, save: SaveData): void {
  const p = world.player;
  for (const id of save.owned) p.grantEcho(id);
  if (save.slots[0] || save.slots[1]) p.slots = [save.slots[0], save.slots[1]];
  for (const u of save.upgrades) p.grantUpgrade(u);
  p.setMeta(save.unlocks);
  p.hp = p.maxHp;
}

const T = (tx: number, ty: number) => ({ x: tx * TILE + 8, y: ty * TILE + 8 });

function objectiveFor(w: World, enc: EncounterRun[], exit: { x: number; y: number }): { text: string; x: number; y: number } {
  const p = w.player;
  const done = (id: string) => enc.find((e) => e.def.id === id)!.state === 'done';
  const brambles = w.props.some((pr) => pr instanceof Bramble);
  const gateOpen = (group: string) => w.props.some((pr) => pr instanceof PlateGroup && pr.group === group && pr.solved);
  if (!p.owned.has('ember')) return { text: N('Follow the light north'), ...T(9, 19) };
  if (brambles) return { text: N('Burn through the brambles'), ...T(15, 21) };
  if (!done('meadow')) return { text: N('Clear the meadow'), ...T(24, 21) };
  if (!done('hollow')) {
    if (p.x < 34 * TILE) return { text: N('Cross the fracture'), ...T(33, 20) };
    return { text: N('Survive the hollow'), ...T(44, 22) };
  }
  if (!gateOpen('shrineGate')) return { text: N('Push the boulder onto the plate'), ...T(44, 15) };
  if (!p.owned.has('mirror')) return { text: N('Take the echo from the shrine'), ...T(44, 9) };
  if (!gateOpen('exitGate')) return { text: N('Hold both plates at once'), ...T(44, 3) };
  return { text: N('Head north to the Shattered Crossing'), x: exit.x, y: exit.y };
}

function groveHint(w: World): string | null {
  const p = w.player;
  const obj = w.objective?.text;
  if (p.owned.has('blink') && p.slots[0] !== 'blink' && p.x > 28 * TILE && p.x < 32 * TILE && p.y > 16 * TILE && p.y < 24 * TILE && obj === 'Cross the fracture')
    return N('{swap} puts Blink first. Aim across the gap and press {echo}.');
  if (p.owned.has('pulse') && p.slots[0] !== 'pulse' && obj === 'Push the boulder onto the plate' && Math.abs(p.x - 44 * TILE) < 60 && p.y > 15 * TILE)
    return N('Put Pulse first (open the codex with {codex}), stand below the boulder and cast.');
  if (p.owned.has('mirror') && obj === 'Hold both plates at once' && p.y < 6 * TILE && p.slots[0] !== 'mirror')
    return N('Put Mirror first in the codex ({codex}): your double replays your last 4 seconds.');
  return null;
}
