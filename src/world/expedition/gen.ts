import { Rng } from '../../core/math.ts';
import type { SpawnKind } from '../area.ts';
import type { EnvId, ExpeditionPlan } from './plan.ts';
import { ROOM_H, ROOM_W, roomsOf, type RoomKind, type RoomTemplate } from './rooms.ts';

/**
 * Builds an expedition from a plan: hand-made rooms chained north with a fork, joined
 * by corridors. Pure and deterministic: the same plan always gives the same layout,
 * the same enemies and the same rewards (tested).
 *
 *   row 0  finale            (col 1)
 *   row 1  second zone       (col 1)
 *   row 2  reward altar      (col 1)
 *   row 3  special encounter (col 1)
 *   row 4  fork: safe | risky (cols 0 and 2)
 *   row 5  first zone        (col 1)
 *   row 6  entry             (col 1)
 */
export type Role = 'entry' | 'zone1' | 'forkSafe' | 'forkRisky' | 'special' | 'reward' | 'zone2' | 'finale';

export interface PlacedRoom {
  index: number;
  role: Role;
  template: RoomTemplate;
  /** Map tile of the room's top-left corner. */
  x0: number;
  y0: number;
  /** Enemy waves for the room (empty for calm rooms). */
  waves: { k: SpawnKind; x: number; y: number; elite?: string }[][];
}

export interface Marker {
  ch: string;
  tx: number;
  ty: number;
  room: number;
}

export interface ExpeditionLayout {
  rows: string[];
  w: number;
  h: number;
  rooms: PlacedRoom[];
  markers: Marker[];
  /** Fork-exclusive corridor gates: closing one branch when the other is entered. */
  forkGates: { side: 'L' | 'R'; tx: number; ty: number }[];
  /** Door tiles of each room (locked while its fight is on). */
  doors: { room: number; tx: number; ty: number }[];
  /** Run modifiers offered at the reward altar, and the elite traits used. */
  offers: string[];
  /** Echo Surge: the starting pair and the pair offered at the surge altar. */
  surgeStart: [string, string] | null;
  surgeOffer: [string, string] | null;
}

const COL_X = [1, 23, 45];
const ROW_STRIDE = ROOM_H + 3;
export const MAP_W = 66;
export const MAP_H = 1 + 7 * ROW_STRIDE;

const TILES: Record<EnvId, Record<string, string>> = {
  verdant: { '#': 'F', '.': '.', ',': ',', o: '#', c: 'T', w: '~', x: 'x', p: '=', r: 'r', R: 'R' },
  shattered: { '#': 'v', '.': 'q', ',': ';', o: 'W', c: 'C', w: 'v', x: 'x', p: 'k', r: 'q', R: 'R' },
};
const MARKERS = new Set(['S', 'E', 'A', 'M', 'H', 'K', 'U', 'V', 'Z', 'I', 'n']);

const ECHO_POOL = ['ember', 'blink', 'pulse', 'mirror', 'thorn', 'anchor', 'orbit', 'recall'];
const MOD_POOL = ['fractured', 'stable', 'weaver', 'thirst', 'glass', 'overture', 'bulwark'];
export const ELITE_TRAITS = ['shielded', 'hasty', 'splitting', 'vengeful'] as const;

export function generate(plan: ExpeditionPlan): ExpeditionLayout {
  const rng = new Rng(plan.seed ^ 0x9e3779b9);
  const env = plan.env;
  const tiles = TILES[env];
  const grid: string[][] = Array.from({ length: MAP_H }, () => Array.from({ length: MAP_W }, () => tiles['#']));
  const rooms: PlacedRoom[] = [];
  const markers: Marker[] = [];
  const doors: ExpeditionLayout['doors'] = [];

  const lost = plan.mode === 'lost';
  const pick = (kind: RoomKind, avoid: string[] = []): RoomTemplate => {
    const pool = roomsOf(kind).filter((r) => !avoid.includes(r.id));
    return rng.pick(pool.length ? pool : roomsOf(kind));
  };
  const used: string[] = [];
  const take = (kind: RoomKind) => {
    const t = pick(kind, used);
    used.push(t.id);
    return t;
  };
  const surgeHall = (t: RoomTemplate) => (plan.mode === 'surge' ? roomsOf('special').find((r) => r.id === 'altarHall') ?? t : t);
  const plan7: { role: Role; col: number; row: number; t: RoomTemplate }[] = [
    { role: 'entry', col: 1, row: 6, t: take('entry') },
    { role: 'zone1', col: 1, row: 5, t: take(lost ? 'explore' : 'combat') },
    { role: 'forkSafe', col: 0, row: 4, t: take(lost ? 'explore' : 'combat') },
    { role: 'forkRisky', col: 2, row: 4, t: take('combat') },
    // Echo Surge always meets its surge altar (the altar hall), so the pair can be reshaped once
    { role: 'special', col: 1, row: 3, t: surgeHall(take('special')) },
    { role: 'reward', col: 1, row: 2, t: take('reward') },
    { role: 'zone2', col: 1, row: 1, t: take(lost ? 'explore' : 'combat') },
    { role: 'finale', col: 1, row: 0, t: take(lost ? 'finaleVault' : 'finaleHunt') },
  ];
  // the safe branch is on a random side
  if (rng.chance(0.5)) {
    plan7[2].col = 2;
    plan7[3].col = 0;
  }

  plan7.forEach((r, index) => {
    const x0 = COL_X[r.col];
    const y0 = 1 + r.row * ROW_STRIDE;
    const flip = rng.chance(0.5);
    const room: PlacedRoom = { index, role: r.role, template: r.t, x0, y0, waves: [] };
    for (let ty = 0; ty < ROOM_H; ty++) {
      const row = r.t.rows[ty];
      for (let tx = 0; tx < ROOM_W; tx++) {
        // mirror rooms left-right for variety (doors stay centred: columns 9-10)
        const ch = row[flip ? ROOM_W - 1 - tx : tx];
        const gx = x0 + tx;
        const gy = y0 + ty;
        if (MARKERS.has(ch)) {
          markers.push({ ch, tx: gx, ty: gy, room: index });
          grid[gy][gx] = ch === 'V' || ch === 'K' || ch === 'Z' ? tiles['.'] : ch === 'I' ? tiles.p : tiles['.'];
        } else grid[gy][gx] = tiles[ch] ?? tiles['.'];
      }
    }
    // door tiles (top and bottom, columns 9-10) for the room's lock
    for (const dy of [0, ROOM_H - 1]) for (const dx of [9, 10]) if (grid[y0 + dy][x0 + dx] !== tiles['#']) doors.push({ room: index, tx: x0 + dx, ty: y0 + dy });
    rooms.push(room);
  });
  // the entry has no bottom door and the finale no top door
  const entry = rooms[0];
  for (const dx of [9, 10]) grid[entry.y0 + ROOM_H - 1][entry.x0 + dx] = tiles['#'];

  // corridors
  const path = env === 'verdant' ? '=' : 'k';
  const carve = (x: number, y: number) => {
    if (y >= 0 && y < MAP_H && x >= 0 && x < MAP_W) grid[y][x] = path;
  };
  const gapRows = (upperRow: number) => {
    const g0 = 1 + upperRow * ROW_STRIDE + ROOM_H;
    return [g0, g0 + 1, g0 + 2];
  };
  const centre = (col: number) => COL_X[col] + 9;
  const vertical = (col: number, ys: number[]) => {
    for (const y of ys) {
      carve(centre(col), y);
      carve(centre(col) + 1, y);
    }
  };
  const band = (y: number) => {
    for (let x = centre(0); x <= centre(2) + 1; x++) carve(x, y);
  };
  // same-column links
  for (const upper of [0, 1, 2, 5]) vertical(1, gapRows(upper));
  // fork split (zone1 row 5 -> fork row 4) and merge (fork row 4 -> special row 3)
  const split = gapRows(4);
  vertical(1, [split[2]]);
  band(split[0]);
  band(split[1]);
  const merge = gapRows(3);
  vertical(1, [merge[0]]);
  band(merge[1]);
  band(merge[2]);
  // fork gates sit in the corridor just outside each fork room's doors
  const forkGates: ExpeditionLayout['forkGates'] = [];
  for (const r of rooms.filter((q) => q.role === 'forkSafe' || q.role === 'forkRisky')) {
    const side: 'L' | 'R' = r.x0 === COL_X[0] ? 'L' : 'R';
    for (const dx of [9, 10]) {
      forkGates.push({ side, tx: r.x0 + dx, ty: r.y0 - 1 });
      forkGates.push({ side, tx: r.x0 + dx, ty: r.y0 + ROOM_H });
    }
  }

  // enemies
  const basics: SpawnKind[] = env === 'verdant' ? ['s', 'e', 's'] : ['s', 'm', 's'];
  const mids: SpawnKind[] = env === 'verdant' ? ['h', 'e', 'w', 't'] : ['t', 'm', 'w', 'h'];
  const hard = plan.challenge ? 1 : 0;
  for (const room of rooms) {
    const slots = markers.filter((m) => m.room === room.index && m.ch === 'S');
    const eliteSlot = markers.find((m) => m.room === room.index && m.ch === 'E');
    const order = rng.shuffle([...slots]);
    let si = 0;
    const at = () => order[si++ % Math.max(1, order.length)];
    const wave = (nb: number, nm: number, elite = false) => {
      const w: PlacedRoom['waves'][number] = [];
      for (let i = 0; i < nb + hard; i++) {
        const s = at();
        if (s) w.push({ k: rng.pick(basics), x: s.tx, y: s.ty });
      }
      for (let i = 0; i < nm; i++) {
        const s = at();
        if (s) w.push({ k: rng.pick(mids), x: s.tx, y: s.ty });
      }
      if (elite) {
        const s = eliteSlot ?? at();
        if (s) w.push({ k: rng.pick(mids), x: s.tx, y: s.ty, elite: rng.pick(ELITE_TRAITS) });
      }
      return w;
    };
    switch (room.role) {
      case 'zone1':
        room.waves = lost ? [wave(3, 0)] : [wave(3, 0), wave(2, 1, hard > 0)];
        break;
      case 'forkSafe':
        room.waves = lost ? [wave(2, 0)] : [wave(2, 1)];
        break;
      case 'forkRisky':
        room.waves = [wave(2, 0, true), wave(1, 1)];
        break;
      case 'special':
        room.waves = plan.mode === 'surge' ? [wave(2, 1)] : [wave(2, 0, true)];
        break;
      case 'zone2':
        room.waves = lost ? [wave(2, 1)] : [wave(3, 1), wave(2, 2), wave(2, 1, hard > 0)];
        break;
      case 'finale':
        room.waves = lost ? [wave(2, 1), wave(1, 1, true)] : [wave(2, 0, true), wave(2, 2)];
        break;
      default:
        room.waves = [];
    }
  }

  const offers = rng.shuffle([...MOD_POOL]).slice(0, 2);
  let surgeStart: [string, string] | null = null;
  let surgeOffer: [string, string] | null = null;
  if (plan.mode === 'surge') {
    const pool = rng.shuffle([...ECHO_POOL]);
    surgeStart = [pool[0], pool[1]];
    surgeOffer = [pool[2], pool[3]];
  }
  return { rows: grid.map((r) => r.join('')), w: MAP_W, h: MAP_H, rooms, markers, forkGates, doors, offers, surgeStart, surgeOffer };
}

/** The room a tile belongs to, if any. */
export function roomAt(layout: ExpeditionLayout, tx: number, ty: number): PlacedRoom | null {
  for (const r of layout.rooms) if (tx >= r.x0 && tx < r.x0 + ROOM_W && ty >= r.y0 && ty < r.y0 + ROOM_H) return r;
  return null;
}
