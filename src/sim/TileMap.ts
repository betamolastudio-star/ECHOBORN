import { TILE } from '../config/balance.ts';

/** Tile collision flags. */
export const F_WALK = 1; // blocks walking
export const F_SHOT = 2; // blocks projectiles
export const F_BLINK = 4; // can be crossed by Blink (gaps, cracks) even though it blocks walking
export const F_WATER = 8;

/**
 * Ground legend (one char per tile). Props and spawns use other chars and are
 * replaced by their underlying ground (see PROP_GROUND).
 */
export const GROUND_FLAGS: Record<string, number> = {
  '.': 0, // grass
  ',': 0, // grass with tall blades
  '"': 0, // flowers
  '=': 0, // dirt path
  r: 0, // ruin flagstones
  b: 0, // bridge planks
  '~': F_WALK | F_WATER, // water
  '#': F_WALK | F_SHOT, // rock cliff
  T: F_WALK | F_SHOT, // tree trunk
  F: F_WALK | F_SHOT, // dense forest wall
  x: F_WALK | F_BLINK, // fracture gap: blink across
  R: F_WALK | F_SHOT, // ruin pillar
  // Shattered Crossing
  v: F_WALK, // the void: too deep for Blink, shots fly over it
  k: 0, // old stone bridge
  q: 0, // cracked flagstones
  ";": 0, // grass altered by the Fracture
  W: F_WALK | F_SHOT, // ruined wall
  C: F_WALK | F_SHOT, // crystal cluster
  // The Hollow Refuge
  u: 0, // warm cobbles
  // Phase 7
  w: 0, // heartwood floor (inside the hollow tree, the workshop)
  '*': 0, // the Forgotten Chamber's slate
  f: F_WALK | F_SHOT | F_BLINK, // unfinished forest: looks like forest, a Blink goes through
  y: F_WALK | F_WATER | F_BLINK, // thin water: the Fracture shows through, a Blink crosses it
};

/** What ground to paint under a prop / spawn char. */
export const PROP_GROUND: Record<string, string> = {
  P: '=',
  B: '.',
  O: '.',
  p: 'r',
  G: '=',
  S: 'r',
  L: '=',
  K: '.',
  e: '.',
  s: '.',
  h: '.',
  i: '=',
  X: '.',
  c: '.',
  D: 'v', // drift span (Anchor)
  Y: 'k', // fallen span (Recall)
  o: 'q', // root socket (Thorn)
  l: 'q', // lever
  z: '.', // resin pod
  E: '=', // area exit
  n: '=', // arrival point
  M: 'q', // star chart
  U: ';', // root bloom
  J: '.', // Rootwood lock
  Z: 'q', // exit up the Spire (Crossing -> Refuge)
};

export type MapMarker = { ch: string; tx: number; ty: number; x: number; y: number };

export class TileMap {
  readonly w: number;
  readonly h: number;
  readonly ground: string[]; // flattened chars
  readonly flags: Uint8Array;
  readonly markers: MapMarker[] = [];
  readonly pixelW: number;
  readonly pixelH: number;

  constructor(rows: string[]) {
    this.h = rows.length;
    this.w = Math.max(...rows.map((r) => r.length));
    this.pixelW = this.w * TILE;
    this.pixelH = this.h * TILE;
    this.ground = new Array(this.w * this.h);
    this.flags = new Uint8Array(this.w * this.h);
    for (let ty = 0; ty < this.h; ty++) {
      const row = rows[ty];
      for (let tx = 0; tx < this.w; tx++) {
        let ch = row[tx] ?? 'F';
        if (!(ch in GROUND_FLAGS)) {
          const under = PROP_GROUND[ch];
          if (under === undefined) throw new Error(`Unknown map char '${ch}' at ${tx},${ty}`);
          this.markers.push({ ch, tx, ty, x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 });
          ch = under;
        }
        this.ground[ty * this.w + tx] = ch;
        this.flags[ty * this.w + tx] = GROUND_FLAGS[ch];
      }
    }
  }

  inBounds(tx: number, ty: number): boolean {
    return tx >= 0 && ty >= 0 && tx < this.w && ty < this.h;
  }

  charAt(tx: number, ty: number): string {
    if (!this.inBounds(tx, ty)) return 'F';
    return this.ground[ty * this.w + tx];
  }

  flagsAt(tx: number, ty: number): number {
    if (!this.inBounds(tx, ty)) return F_WALK | F_SHOT;
    return this.flags[ty * this.w + tx];
  }

  flagsAtPx(x: number, y: number): number {
    return this.flagsAt(Math.floor(x / TILE), Math.floor(y / TILE));
  }

  setGround(tx: number, ty: number, ch: string): void {
    if (!this.inBounds(tx, ty)) return;
    this.ground[ty * this.w + tx] = ch;
    this.flags[ty * this.w + tx] = GROUND_FLAGS[ch] ?? 0;
  }

  /** True if an axis-aligned box centred at x,y with half-size hs overlaps a tile with any of `mask` flags. */
  boxHits(x: number, y: number, hs: number, mask: number): boolean {
    const x0 = Math.floor((x - hs) / TILE);
    const x1 = Math.floor((x + hs - 0.001) / TILE);
    const y0 = Math.floor((y - hs) / TILE);
    const y1 = Math.floor((y + hs - 0.001) / TILE);
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (this.flagsAt(tx, ty) & mask) return true;
      }
    }
    return false;
  }
}
