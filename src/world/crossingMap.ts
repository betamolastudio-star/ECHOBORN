import { fbm, hash2 } from '../core/math.ts';

/**
 * Shattered Crossing: islands of old stone hanging over the void, joined by bridges.
 * Every island and bridge is placed by hand; only surface detail uses noise.
 */
export const CROSSING_W = 64;
export const CROSSING_H = 52;

class Kit {
  readonly g: string[][];
  readonly w: number;
  readonly h: number;
  constructor(w: number, h: number, fill: string) {
    this.w = w;
    this.h = h;
    this.g = Array.from({ length: h }, () => Array.from({ length: w }, () => fill));
  }
  get(x: number, y: number): string {
    return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.g[y][x] : 'v';
  }
  set(x: number, y: number, ch: string): void {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.g[y][x] = ch;
  }
  rect(x0: number, y0: number, x1: number, y1: number, ch: string): void {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.set(x, y, ch);
  }
  blob(cx: number, cy: number, rx: number, ry: number, ch: string, seed: number): void {
    for (let y = Math.floor(cy - ry - 2); y <= cy + ry + 2; y++)
      for (let x = Math.floor(cx - rx - 2); x <= cx + rx + 2; x++) {
        const dx = (x - cx) / rx;
        const dy = (y - cy) / ry;
        if (dx * dx + dy * dy <= 1 + (fbm(x * 0.3, y * 0.3, seed) - 0.5) * 0.45) this.set(x, y, ch);
      }
  }
  rows(): string[] {
    return this.g.map((r) => r.join(''));
  }
}

export function buildCrossingRows(): string[] {
  const k = new Kit(CROSSING_W, CROSSING_H, 'v');
  const ground = (ch: string) => ch === 'q' || ch === ';' || ch === '.' || ch === 'k';

  // --- islands
  k.blob(32, 45, 7, 3.6, 'q', 1); // A: arrival plaza
  k.blob(32, 31, 10, 5, 'q', 2); // B: moth ruins
  k.blob(13, 31, 4.5, 3.2, ';', 3); // west: root hollow (Thorn sockets)
  k.rect(3, 29, 7, 33, ';'); // hidden garden behind the root door
  k.blob(51.5, 31, 3, 2.4, 'q', 4); // east: star chart island
  k.blob(32, 20, 11, 5.5, 'q', 5); // C: Sentinel Court
  k.blob(53, 19, 6, 4.6, 'q', 6); // E: Warden's landing
  k.blob(53, 5, 6, 2.8, 'q', 7); // G: north-east ledge
  k.blob(19, 6, 9, 4.6, 'q', 8); // H: the Knight's arena

  // --- bridges and paths
  k.rect(31, 49, 33, 51, 'k'); // stone bridge back to the grove
  k.rect(31, 36, 33, 41, 'k'); // A -> B
  k.rect(17, 30, 22, 32, 'q'); // B -> root hollow
  k.rect(8, 30, 8, 32, 'q'); // root door (gates)
  k.rect(42, 30, 45, 32, 'q'); // B -> crack
  k.rect(46, 30, 47, 32, 'x'); // crack: only Blink crosses (2 tiles: a comfortable jump)
  k.rect(48, 30, 48, 32, 'q'); // the island's lip
  k.rect(31, 25, 33, 27, 'k'); // B -> C
  k.rect(47, 18, 48, 20, 'q'); // landing lip east of the drift channel
  k.rect(53, 13, 53, 14, 'k'); // E -> fallen span foot
  k.rect(52, 7, 54, 9, 'k'); // fallen span head -> G
  k.rect(28, 4, 47, 6, 'k'); // the long bridge G -> H
  k.rect(31, 7, 33, 15, 'k'); // shortcut bridge C -> long bridge
  k.rect(18, 1, 20, 1, 'q'); // the sealed Spire door

  // --- keep the structural voids clear
  k.rect(43, 8, 46, 28, 'v'); // drift channel
  k.rect(43, 18, 43, 20, 'q'); // court lip west of the channel
  k.rect(50, 10, 56, 12, 'v'); // where the bridge fell
  k.rect(18, 0, 20, 0, 'q'); // the stair beyond the Spire door (to the Refuge)

  // --- Phase 7 (see src/secrets/layout.ts)
  // the clock island west of the arrival plaza, and the clock room behind a walled door
  k.blob(19, 45, 3, 2.2, 'q', 31);
  k.rect(16, 44, 21, 46, 'q');
  k.rect(22, 45, 24, 45, 'k');
  k.rect(14, 45, 15, 45, 'k');
  k.rect(10, 44, 13, 46, 'r');
  // the house of the frozen dinner, east of the plaza
  k.blob(45, 45, 3.5, 2.6, 'q', 32);
  k.rect(41, 43, 49, 47, 'q');
  k.rect(39, 45, 40, 45, 'k');
  k.rect(43, 43, 48, 43, 'W');
  k.rect(48, 43, 48, 47, 'W');
  k.rect(43, 47, 48, 47, 'W');
  // the broken bridge south of the star chart, its ghost span and the viewpoint
  k.rect(52, 34, 53, 34, 'k');
  k.blob(55, 40.5, 3.5, 2, 'q', 33);
  k.rect(52, 39, 58, 42, 'q');
  // the bell-ringer's alcove behind the braziers on the north-east ledge
  k.rect(59, 6, 59, 6, 'q');
  k.rect(61, 5, 63, 7, 'r');
  k.rect(60, 6, 60, 6, 'q');

  // --- surface detail: fracture-touched grass and a few greener patches
  for (let y = 0; y < k.h; y++)
    for (let x = 0; x < k.w; x++) {
      if (k.get(x, y) !== 'q') continue;
      const n = fbm(x * 0.22, y * 0.22, 9);
      if (n > 0.6) k.set(x, y, ';');
    }

  // --- cover: ruined walls and crystals
  for (const [x, y] of [
    [27, 18],
    [28, 18],
    [36, 22],
    [37, 22],
    [26, 30],
    [27, 30],
    [38, 33],
    [16, 7],
    [22, 8],
  ] as [number, number][])
    k.set(x, y, 'W');
  for (const [x, y] of [
    [24, 21],
    [40, 18],
    [31, 16],
    [34, 16],
    [12, 5],
    [26, 7],
  ] as [number, number][])
    k.set(x, y, 'C');
  // crystals growing on cliff edges
  for (let y = 1; y < k.h - 1; y++)
    for (let x = 1; x < k.w - 1; x++) {
      if (!ground(k.get(x, y)) || k.get(x, y) === 'k') continue;
      const edge = k.get(x, y - 1) === 'v' || k.get(x - 1, y) === 'v' || k.get(x + 1, y) === 'v';
      if (edge && hash2(x, y, 31) < 0.09) k.set(x, y, 'C');
    }
  // pillars around the arrival plaza and the arena
  for (const [x, y] of [
    [27, 44],
    [37, 44],
    [12, 3],
    [26, 3],
    [12, 9],
    [26, 9],
  ] as [number, number][])
    k.set(x, y, 'R');

  // --- props & markers
  const P = (x: number, y: number, ch: string) => k.set(x, y, ch);
  P(32, 50, 'E'); // exit back to the grove
  P(32, 47, 'n'); // arrival
  P(35, 46, 'L');
  P(29, 34, 'L'); // moth ruins
  P(30, 32, 'i'); // first tablet
  P(11, 30, 'o');
  P(15, 33, 'o'); // root sockets
  P(14, 28, 'i');
  for (let y = 30; y <= 32; y++) P(8, y, 'G'); // root door
  P(4, 31, 'U'); // Root Bloom
  P(6, 29, 'i');
  P(52, 31, 'M'); // Star Chart
  P(50, 30, 'i');
  P(33, 24, 'L'); // court
  for (let x = 43; x <= 46; x++) if (x >= 44) P(x, 19, 'D'); // drift span tiles
  P(49, 20, 'L'); // Warden's landing, right where the drift span lands
  for (let y = 10; y <= 12; y++) P(53, y, 'Y'); // fallen span
  P(52, 6, 'L'); // north-east ledge, right where the fallen bridge lands
  P(30, 6, 'L'); // outside the Knight's arena: a fall here restarts the fight a few steps away
  P(35, 5, 'l'); // shortcut lever
  for (let x = 31; x <= 33; x++) P(x, 9, 'G'); // shortcut gate
  for (let y = 4; y <= 6; y++) P(28, y, 'X'); // Knight's arena lock
  for (let x = 18; x <= 20; x++) P(x, 1, 'G'); // the sealed Spire
  P(16, 2, 'i');
  P(19, 0, 'Z'); // exit: up the Spire to the Hollow Refuge
  return k.rows();
}
