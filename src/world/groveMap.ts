import { hash2, vnoise } from '../core/math.ts';

/**
 * Whispering Grove layout. Areas are carved by hand-placed shapes (so encounters and
 * puzzles sit exactly where designed); only the decoration is noise-driven, with a
 * fixed seed, so the map is identical on every run.
 */
export const GROVE_W = 76;
export const GROVE_H = 46;

type Grid = string[][];

const make = (): Grid => Array.from({ length: GROVE_H }, () => Array.from({ length: GROVE_W }, () => 'F'));

function set(g: Grid, x: number, y: number, ch: string): void {
  if (x >= 0 && y >= 0 && x < GROVE_W && y < GROVE_H) g[y][x] = ch;
}

function blob(g: Grid, cx: number, cy: number, rx: number, ry: number, ch: string, seed: number): void {
  for (let y = Math.floor(cy - ry - 2); y <= cy + ry + 2; y++) {
    for (let x = Math.floor(cx - rx - 2); x <= cx + rx + 2; x++) {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      const wobble = (vnoise(x * 0.35, y * 0.35, seed) - 0.5) * 0.5;
      if (dx * dx + dy * dy <= 1 + wobble) set(g, x, y, ch);
    }
  }
}

function rect(g: Grid, x0: number, y0: number, x1: number, y1: number, ch: string): void {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(g, x, y, ch);
}

/** Thick path between waypoints. */
function path(g: Grid, pts: [number, number][], ch = '=', width = 1): void {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let k = 0; k <= n; k++) {
      const x = Math.round(x0 + ((x1 - x0) * k) / n);
      const y = Math.round(y0 + ((y1 - y0) * k) / n);
      for (let oy = 0; oy < width; oy++) for (let ox = 0; ox < width; ox++) set(g, x + ox, y + oy, ch);
    }
  }
}

export function buildGroveRows(): string[] {
  const g = make();

  // --- areas
  blob(g, 9, 37, 7, 5, '.', 1); // A: waking clearing
  blob(g, 9, 22, 7, 6, '.', 2); // B: ember clearing
  blob(g, 24, 21, 8, 7, '.', 3); // C: skitter meadow
  blob(g, 24, 10, 3, 2.5, '.', 9); // secret alcove north of the meadow
  blob(g, 44, 22, 9, 7, '.', 4); // D: thudhorn hollow
  blob(g, 44, 9, 7, 4, '.', 5); // E: shrine plaza
  rect(g, 41, 6, 47, 11, 'r');
  blob(g, 50, 34, 6, 5, '.', 6); // F: quiet pond (rest spot)
  blob(g, 67, 35, 7.5, 6, '.', 14); // G: Rootwood, the guardian's clearing (optional)

  // --- connections
  path(g, [[7, 38], [7, 33], [8, 29], [8, 27]], '=', 2); // A -> B
  path(g, [[9, 21], [15, 21], [17, 21]], '=', 2); // B -> C (blocked by brambles)
  path(g, [[17, 21], [24, 21], [31, 20]], '=', 2); // through the meadow
  path(g, [[36, 20], [44, 22]], '=', 2); // gap landing -> hollow
  path(g, [[44, 15], [44, 12]], '=', 2); // hollow -> shrine (puzzle gate)
  path(g, [[44, 6], [44, 0]], '=', 2); // shrine -> north exit
  path(g, [[48, 27], [50, 31]], '=', 2); // hollow -> pond
  path(g, [[53, 33], [60, 34]], '=', 2); // pond -> Rootwood
  // seal the ember clearing from the meadow except through the brambles
  rect(g, 15, 8, 16, 18, 'F');
  rect(g, 15, 24, 16, 34, 'F');
  rect(g, 15, 19, 16, 23, '.'); // the bramble choke point
  // the shrine plaza is reachable only through the 3-wide gate channel
  for (let x = 30; x < GROVE_W; x++) if (x < 43 || x > 45) for (const y of [13, 14]) set(g, x, y, 'F');
  rect(g, 40, 2, 48, 5, '.'); // twin plate landing
  rect(g, 34, 24, 35, 28, 'F'); // the gap landing only opens into the hollow through the vine gate
  rect(g, 34, 16, 35, 16, 'F');
  rect(g, 43, 12, 45, 15, '.');

  // --- fracture gap between meadow and hollow (Blink across)
  rect(g, 32, 17, 33, 23, 'x');
  rect(g, 31, 17, 31, 23, '.');
  rect(g, 34, 17, 35, 23, '.');
  // secret alcove gap
  rect(g, 23, 13, 25, 13, 'x');
  rect(g, 23, 12, 25, 12, '.');
  rect(g, 23, 14, 25, 14, '.');

  // --- water
  blob(g, 14, 40, 2.5, 1.6, '~', 7);
  blob(g, 52, 35, 3, 2.2, '~', 8);

  // --- Phase 7: places the Grove keeps for the curious (see src/secrets/layout.ts)
  // the Hollow Tree: a chamber in the forest wall above the waking clearing, entered
  // through a slit between the great tree's roots
  rect(g, 11, 29, 15, 30, 'w');
  rect(g, 12, 31, 12, 32, 'w');
  // the Dry Roots: a hollow south of the waking clearing
  rect(g, 5, 43, 7, 44, 'w');
  rect(g, 6, 42, 6, 42, '=');
  // the Wisp Glade, north of the ember clearing, along a deer trail
  blob(g, 7, 6, 4, 2.6, '.', 21);
  path(g, [[9, 16], [9, 13], [8, 13], [8, 11], [7, 11], [7, 6]], '=', 1);
  // the mushroom glade south of the meadow (five mushrooms, five tiles apart)
  rect(g, 18, 31, 29, 38, '.');
  for (const [x, y] of [[18, 31], [29, 31], [18, 38], [29, 38], [18, 35]] as [number, number][]) set(g, x, y, 'F');
  path(g, [[23, 26], [23, 31]], '=', 1);
  // the Silent Pond: a still water between the quiet pool and a sunken grotto
  rect(g, 32, 33, 34, 35, 'r');
  rect(g, 36, 32, 40, 32, '~');
  rect(g, 35, 33, 41, 35, '~');
  rect(g, 36, 36, 40, 36, '~');
  rect(g, 42, 33, 43, 35, '.');
  path(g, [[42, 34], [45, 34]], '=', 1);
  // the Forgotten Camp, east of the hollow
  blob(g, 59, 20, 4.5, 3, '.', 23);
  path(g, [[52, 21], [57, 20]], '=', 2);
  // the Three Stones, west of the twin plates, and the cell behind the slab
  blob(g, 33, 6, 4, 2.2, '.', 24);
  path(g, [[40, 4], [38, 4], [35, 5]], '=', 2);
  rect(g, 28, 5, 30, 5, '=');
  rect(g, 25, 4, 27, 6, 'r');
  // the Sleeping Guardian's nook, behind a low rock wall south of the Rootwood
  rect(g, 63, 41, 72, 41, '#');
  rect(g, 62, 42, 73, 44, '.');
  // a path east of the shrine that leads nowhere... and the unfinished corner behind it
  path(g, [[49, 8], [58, 8]], '=', 1);
  rect(g, 59, 7, 60, 9, 'f');
  rect(g, 61, 6, 67, 10, 'w');
  // the Stilled Stones: a child's hiding place in the brambles south of the little pond,
  // reached only once the stones hanging over the water have settled (SettleSteps)
  rect(g, 12, 42, 16, 43, '.');
  rect(g, 13, 44, 15, 44, '.');

  // --- decoration (deterministic noise)
  for (let y = 0; y < GROVE_H; y++) {
    for (let x = 0; x < GROVE_W; x++) {
      if (g[y][x] !== '.') continue;
      const n = vnoise(x * 0.3, y * 0.3, 11);
      const h = hash2(x, y, 3);
      if (n > 0.62 && h < 0.65) g[y][x] = ',';
      else if (n < 0.28 && h < 0.4) g[y][x] = '"';
    }
  }

  // --- hollow features: rock pillars for Thudhorn to slam into
  for (const [x, y] of [
    [39, 19],
    [49, 19],
    [40, 25],
    [48, 25],
  ] as [number, number][])
    rect(g, x, y, x, y, '#');

  // --- trees at clearing edges (only where grass touches forest)
  for (let y = 1; y < GROVE_H - 1; y++) {
    for (let x = 1; x < GROVE_W - 1; x++) {
      const c = g[y][x];
      if (c !== '.' && c !== ',' && c !== '"') continue;
      const nearForest = g[y - 1][x] === 'F' || g[y + 1][x] === 'F' || g[y][x - 1] === 'F' || g[y][x + 1] === 'F';
      if (nearForest && hash2(x, y, 5) < 0.22) g[y][x] = 'T';
    }
  }

  // keep the secret clearings readable: no random trees in front of the mushrooms or the stones
  for (const [x0, y0, x1, y1] of [
    [18, 31, 29, 38],
    [29, 4, 36, 8],
    [12, 38, 16, 44],
  ] as [number, number, number, number][])
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (g[y][x] === 'T') g[y][x] = '.';

  // --- ruins around the shrine
  for (const [x, y] of [
    [41, 6],
    [47, 6],
    [41, 11],
    [47, 11],
  ] as [number, number][])
    set(g, x, y, 'R');

  // --- props & spawns (exact positions)
  const P = (x: number, y: number, ch: string) => set(g, x, y, ch);
  P(7, 37, 'P'); // player start
  P(11, 34, 'K'); // the opening rift
  P(9, 18, 'e'); // first emberling
  for (let y = 19; y <= 23; y++) P(15, y, 'B'); // bramble wall
  for (let y = 19; y <= 23; y++) P(16, y, 'B');
  P(19, 20, 'L'); // lantern at the meadow, beside the path
  P(26, 17, 's');
  P(28, 23, 's');
  P(22, 24, 's');
  P(24, 11, 'i'); // secret tablet
  P(34, 22, 'L'); // lantern where Blink lands
  for (let y = 16; y <= 24; y++) P(36, y, 'X'); // hollow lock (vines)
  P(46, 22, 'h');
  P(44, 19, 'O'); // boulder: Pulse it north onto the plate
  P(44, 14, 'p'); // plate in front of the shrine gate
  P(43, 13, 'G');
  P(44, 13, 'G');
  P(45, 13, 'G'); // shrine gate
  P(44, 8, 'S'); // shrine (Mirror)
  P(42, 10, 'L'); // shrine lantern
  P(42, 3, 'p');
  P(46, 3, 'p'); // twin plates
  P(43, 1, 'G');
  P(44, 1, 'G');
  P(45, 1, 'G'); // exit gate
  P(44, 0, 'c'); // exit trigger
  P(49, 33, 'i'); // pond tablet
  P(53, 31, 'L'); // lantern by the pond, before the guardian
  P(56, 32, 'i'); // warning tablet
  for (let y = 33; y <= 36; y++) P(59, y, 'J'); // Rootwood lock (vines)
  for (const [x, y] of [[63, 31], [71, 31], [63, 39], [71, 39]] as [number, number][]) P(x, y, 'z'); // resin pods
  P(44, 3, 'n'); // arrival from the Crossing

  return g.map((r) => r.join(''));
}
