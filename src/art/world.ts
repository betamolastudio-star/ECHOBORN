import { TILE } from '../config/balance.ts';
import { fbm, hash2, vnoise } from '../core/math.ts';
import type { TileMap } from '../sim/TileMap.ts';
import { PAL } from './palette.ts';
import { mix, PC, type Col } from './pc.ts';

const isGrassy = (ch: string) => ch === '.' || ch === ',' || ch === '"' || ch === 'T' || ch === '#' || ch === 'R';

/**
 * Paints the whole ground layer once. Edges between materials are jittered with
 * noise so paths and shores look organic instead of tiled.
 */
export function paintGround(map: TileMap): HTMLCanvasElement {
  const W = map.pixelW;
  const H = map.pixelH;
  const pc = new PC(W, H);
  const at = (x: number, y: number) => map.charAt(Math.floor(x / TILE), Math.floor(y / TILE));

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const jx = (vnoise(x * 0.18, y * 0.18, 21) - 0.5) * 6;
      const jy = (vnoise(x * 0.18, y * 0.18, 37) - 0.5) * 6;
      const raw = at(x, y);
      let ch = at(x + jx, y + jy);
      // only soft materials blend; hard ones keep their tile edges
      if (raw === '~' || raw === 'x' || raw === 'r' || raw === 'F') ch = raw;
      if ((ch === '~' || ch === 'x' || ch === 'r') && raw !== ch) ch = raw;
      const n = fbm(x * 0.07, y * 0.07, 5);
      const h = hash2(x, y, 9);
      let c: Col;
      if (ch === '=' ) {
        c = n > 0.55 ? PAL.dirtLight : PAL.dirt;
        if (h < 0.06) c = PAL.dirtDark;
        if (h > 0.985) c = PAL.pebble;
        // darker rim where the path meets grass
        const rimGrass = isGrassy(at(x + 2, y)) || isGrassy(at(x - 2, y)) || isGrassy(at(x, y + 2)) || isGrassy(at(x, y - 2));
        if (rimGrass && h < 0.5) c = PAL.dirtDark;
      } else if (ch === 'r') {
        const sx = Math.floor((x + (Math.floor(y / 8) % 2) * 4) / 8);
        const sy = Math.floor(y / 8);
        const lx = (x + (Math.floor(y / 8) % 2) * 4) % 8;
        const ly = y % 8;
        const v = hash2(sx, sy, 4);
        c = v < 0.33 ? PAL.stoneDark : v < 0.8 ? PAL.stone : PAL.stoneLight;
        if (lx === 0 || ly === 0) c = PAL.stoneDeep;
        else if (lx === 1 || ly === 1) c = mix(c, PAL.white, 0.12);
        if ((lx === 0 || ly === 0) && hash2(x, y, 2) < 0.3) c = PAL.moss;
      } else if (ch === '~') {
        c = PAL.water;
      } else if (ch === 'x') {
        c = PAL.riftVoid;
      } else if (ch === 'F') {
        c = h < 0.5 ? PAL.forestFloor : mix(PAL.forestFloor, PAL.grassDeep, 0.5);
      } else {
        // grass
        const patch = fbm(x * 0.05, y * 0.05, 3);
        c = patch > 0.64 ? PAL.grassLight : patch < 0.34 ? PAL.grassDark : PAL.grass;
        // dither the patch borders
        if (Math.abs(patch - 0.64) < 0.025 && (x + y) % 2 === 0) c = PAL.grass;
        if (Math.abs(patch - 0.34) < 0.025 && (x + y) % 2 === 0) c = PAL.grass;
        if (ch === ',') c = mix(c, PAL.grassDark, 0.35);
        // blades
        if (h < 0.035) c = PAL.grassTip;
        else if (h < 0.07) c = mix(c, PAL.grassDeep, 0.5);
      }
      pc.px(x, y, c);
    }
  }

  // ---- per-tile passes: water shading, gaps, flowers, shadows
  for (let ty = 0; ty < map.h; ty++) {
    for (let tx = 0; tx < map.w; tx++) {
      const ch = map.charAt(tx, ty);
      const x0 = tx * TILE;
      const y0 = ty * TILE;
      if (ch === 'x') paintGapTile(pc, map, tx, ty);
      else if (ch === '"') {
        const k = 2 + Math.floor(hash2(tx, ty, 1) * 3);
        for (let i = 0; i < k; i++) {
          const fx = x0 + 2 + Math.floor(hash2(tx, ty, 10 + i) * 12);
          const fy = y0 + 2 + Math.floor(hash2(tx, ty, 20 + i) * 12);
          const petal = [PAL.flowerCream, PAL.flowerPink, PAL.flowerBlue][Math.floor(hash2(tx, ty, 30 + i) * 3)];
          pc.px(fx, fy - 1, petal);
          pc.px(fx - 1, fy, petal);
          pc.px(fx + 1, fy, petal);
          pc.px(fx, fy + 1, mix(petal, PAL.outline, 0.25));
          pc.px(fx, fy, PAL.flowerHeart);
          pc.px(fx, fy + 2, PAL.grassDeep);
        }
      }
      // shadows cast by forest, rocks and trunks (light from the upper left)
      if (ch !== 'F' && ch !== '~' && ch !== 'x') {
        const casts = (c: string) => c === 'F' || c === '#' || c === 'R';
        if (casts(map.charAt(tx, ty - 1))) shadeRect(pc, x0, y0, TILE, 5);
        if (casts(map.charAt(tx - 1, ty))) shadeRect(pc, x0, y0, 4, TILE);
        if (ch === 'T') {
          pc.ellipse(x0 + 9, y0 + 13, 12, 6, PAL.outline, 70);
        }
      }
    }
  }
  paintWater(pc, map);
  return pc.toCanvas();
}

function shadeRect(pc: PC, x: number, y: number, w: number, h: number): void {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if ((i + j) % 2 === 0 || j < h - 2) pc.px(x + i, y + j, PAL.outline, 55);
}

/**
 * Water as a pixel mask: tile water eroded by noise near the shore and rounded at
 * corners, then shaded by distance to land (foam, shallows, depths).
 */
function paintWater(pc: PC, map: TileMap): void {
  const W = map.pixelW;
  const H = map.pixelH;
  const isTileWater = (x: number, y: number) => map.charAt(Math.floor(x / TILE), Math.floor(y / TILE)) === '~';
  const mask = new Uint8Array(W * H);
  let any = false;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!isTileWater(x, y)) continue;
      any = true;
      mask[y * W + x] = 1;
    }
  }
  if (!any) return;
  // distance (px) to the nearest land pixel: two-pass chamfer transform
  const INF = 1e6;
  const dist = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) dist[i] = mask[i] ? INF : 0;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (!mask[i]) continue;
      if (x > 0) dist[i] = Math.min(dist[i], dist[i - 1] + 1);
      if (y > 0) dist[i] = Math.min(dist[i], dist[i - W] + 1);
      if (x > 0 && y > 0) dist[i] = Math.min(dist[i], dist[i - W - 1] + 1.41);
      if (x < W - 1 && y > 0) dist[i] = Math.min(dist[i], dist[i - W + 1] + 1.41);
    }
  for (let y = H - 1; y >= 0; y--)
    for (let x = W - 1; x >= 0; x--) {
      const i = y * W + x;
      if (!mask[i]) continue;
      if (x < W - 1) dist[i] = Math.min(dist[i], dist[i + 1] + 1);
      if (y < H - 1) dist[i] = Math.min(dist[i], dist[i + W] + 1);
      if (x < W - 1 && y < H - 1) dist[i] = Math.min(dist[i], dist[i + W + 1] + 1.41);
      if (x > 0 && y < H - 1) dist[i] = Math.min(dist[i], dist[i + W - 1] + 1.41);
    }
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (!mask[i]) continue;
      // erode the shore with noise so the outline is organic (land creeps in up to ~5px)
      const erode = 1.5 + fbm(x * 0.12, y * 0.12, 61) * 5;
      const d = dist[i] - erode;
      if (d < 0) {
        // wet sand / mud bank
        pc.px(x, y, d > -1.5 ? PAL.dirtDark : mix(PAL.dirt, PAL.grassDark, 0.45));
        continue;
      }
      let c: Col = d < 1 ? PAL.foam : d < 3 ? PAL.waterLight : d < 7 ? PAL.water : PAL.waterDeep;
      if (d >= 7 && hash2(x, y, 6) < 0.03) c = PAL.water;
      if (d >= 3 && d < 7 && hash2(x, y, 7) < 0.04) c = PAL.waterLight;
      pc.px(x, y, c);
    }
  }
}

function paintGapTile(pc: PC, map: TileMap, tx: number, ty: number): void {
  const x0 = tx * TILE;
  const y0 = ty * TILE;
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const gx = x0 + x;
      const gy = y0 + y;
      const v = vnoise(gx * 0.15, gy * 0.15, 13);
      let c: Col = v > 0.6 ? PAL.riftDeep : PAL.riftVoid;
      if (hash2(gx, gy, 77) < 0.012) c = PAL.riftGlow;
      else if (hash2(gx, gy, 78) < 0.02) c = PAL.rift;
      // crumbling lip on the edges that touch solid ground
      const up = map.charAt(tx, ty - 1) !== 'x';
      const left = map.charAt(tx - 1, ty) !== 'x';
      const right = map.charAt(tx + 1, ty) !== 'x';
      const down = map.charAt(tx, ty + 1) !== 'x';
      const jag = Math.floor(fbm(gx * 0.25, 3, 5) * 5);
      const jagY = Math.floor(fbm(3, gy * 0.25, 5) * 5);
      if (up && y < 4 + jag) c = y < 1 + jag ? PAL.rockTop : PAL.rockFront;
      if (left && x < 1 + jagY) c = PAL.rockDark;
      if (right && x > TILE - 2 - jagY) c = PAL.rockDark;
      if (down && y > TILE - 2 - jag) c = PAL.rockTop;
      pc.px(gx, gy, c);
    }
  }
}

// ------------------------------------------------------------- objects in rows

/** Extra pixels above a tile row that tall objects can occupy. */
export const STRIP_OVER = 22;

/**
 * Bakes forest canopy and rock blocks of one tile row into a strip, so the whole
 * forest renders as ~46 depth-sorted images instead of thousands of sprites.
 */
export function paintRowStrip(map: TileMap, ty: number): HTMLCanvasElement | null {
  let any = false;
  for (let tx = 0; tx < map.w; tx++) {
    const c = map.charAt(tx, ty);
    if (c === 'F' || c === '#' || c === 'R') any = true;
  }
  if (!any) return null;
  const pc = new PC(map.pixelW, TILE + STRIP_OVER);
  const oy = STRIP_OVER; // y of tile top inside the strip
  for (let tx = 0; tx < map.w; tx++) {
    const c = map.charAt(tx, ty);
    const x0 = tx * TILE;
    if (c === 'F') paintCanopyChunk(pc, map, tx, ty, x0, oy);
    else if (c === '#') paintRock(pc, tx, ty, x0, oy);
    else if (c === 'R') paintPillar(pc, tx, ty, x0, oy);
  }
  return pc.toCanvas();
}

function paintCanopyChunk(pc: PC, map: TileMap, tx: number, ty: number, x0: number, oy: number): void {
  const openBelow = map.charAt(tx, ty + 1) !== 'F' && ty + 1 < map.h;
  if (openBelow) {
    // trunks visible at the forest edge
    const trunkX = x0 + 5 + Math.floor(hash2(tx, ty, 3) * 6);
    pc.rect(trunkX, oy + 6, 4, 10, PAL.trunk);
    pc.rect(trunkX + 3, oy + 6, 1, 10, PAL.trunkDark);
    pc.px(trunkX - 1, oy + 15, PAL.trunkDark);
    pc.px(trunkX + 4, oy + 15, PAL.trunkDark);
  }
  const blobs = 3;
  for (let i = 0; i < blobs; i++) {
    const bx = x0 + 3 + hash2(tx, ty, 40 + i) * 10;
    const by = oy - 4 + hash2(tx, ty, 50 + i) * 10 - (openBelow ? 2 : 0);
    const r = 7 + hash2(tx, ty, 60 + i) * 3;
    canopyBall(pc, bx, by, r, true);
  }
}

/** A clump of leaves: dark rim, mid body, light upper-left, sparkle highlights. */
export function canopyBall(pc: PC, cx: number, cy: number, r: number, deep: boolean): void {
  const dark = deep ? PAL.forestDeep : PAL.leafDeep;
  const mid = deep ? PAL.forestDark : PAL.leafDark;
  const base = deep ? PAL.forest : PAL.leaf;
  const light = deep ? PAL.forestLight : PAL.leafLight;
  for (let y = Math.floor(cy - r); y <= cy + r; y++) {
    for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const dx = (x + 0.5 - cx) / r;
      const dy = (y + 0.5 - cy) / r;
      const d = dx * dx + dy * dy;
      // leafy, bumpy edge
      const edge = 1 - hash2(x, y, 91) * 0.18;
      if (d > edge) continue;
      const s = dx * 0.55 + dy * 0.85;
      let c: Col = base;
      if (s > 0.55) c = dark;
      else if (s > 0.15) c = mid;
      else if (s < -0.45) c = light;
      if (s < -0.6 && hash2(x, y, 92) < 0.25) c = deep ? PAL.leafLight : PAL.leafShine;
      // leaf texture
      if (hash2(x, y, 93) < 0.08) c = mix(c, PAL.outline, 0.25);
      pc.px(x, y, c);
    }
  }
}

function paintRock(pc: PC, _tx: number, ty: number, x0: number, oy: number): void {
  const top = oy - 6;
  // front face
  for (let y = top + 10; y < oy + TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      let c: Col = PAL.rockFront;
      if (x < 2) c = mix(PAL.rockFront, PAL.rockLight, 0.3);
      if (x > TILE - 3) c = PAL.rockDark;
      if ((y - top) % 5 === 0 && hash2(x0 + x, y, 2) < 0.7) c = PAL.rockDark; // strata
      if (y === oy + TILE - 1) c = PAL.rockDark;
      pc.px(x0 + x, y, c);
    }
  }
  // top face
  for (let y = top; y < top + 10; y++) {
    for (let x = 0; x < TILE; x++) {
      const corner = (y === top || y === top + 9) && (x === 0 || x === TILE - 1);
      if (corner) continue;
      let c: Col = PAL.rockTop;
      if (y < top + 3 && x < 10) c = PAL.rockLight;
      if (hash2(x0 + x, y, 8) < 0.1) c = mix(c, PAL.rockDark, 0.3);
      if (y < top + 2 && hash2(x0 + x, ty, 3) < 0.5) c = PAL.moss;
      pc.px(x0 + x, y, c);
    }
  }
}

function paintPillar(pc: PC, tx: number, ty: number, x0: number, oy: number): void {
  const top = oy - 18;
  const broken = hash2(tx, ty, 5) < 0.5;
  for (let y = top + (broken ? 4 : 0); y < oy + TILE - 1; y++) {
    for (let x = 3; x < 13; x++) {
      let c: Col = PAL.stone;
      if (x < 5) c = PAL.stoneLight;
      if (x > 10) c = PAL.stoneDark;
      if ((x === 6 || x === 9) && y > top + 5) c = mix(c, PAL.stoneDeep, 0.4); // fluting
      if (hash2(x0 + x, y, 4) < 0.06) c = PAL.moss;
      pc.px(x0 + x, y, c);
    }
  }
  // capital and base
  pc.rect(x0 + 2, top + (broken ? 4 : 0), 12, 3, PAL.stoneLight);
  pc.rect(x0 + 2, oy + TILE - 4, 12, 3, PAL.stoneDark);
  if (broken) {
    pc.rect(x0 + 9, top + 4, 4, 2, PAL.stoneDeep);
  }
}

// ------------------------------------------------------------- standalone sprites

export function paintTree(variant: number): HTMLCanvasElement {
  const pc = new PC(40, 52);
  // trunk
  pc.rect(17, 34, 6, 15, PAL.trunk);
  pc.rect(21, 34, 2, 15, PAL.trunkDark);
  pc.px(16, 48, PAL.trunkDark);
  pc.px(23, 48, PAL.trunkDark);
  pc.px(15, 49, PAL.trunk);
  pc.px(24, 49, PAL.trunkDark);
  pc.rect(18, 38, 1, 3, mix(PAL.trunk, PAL.white, 0.2));
  // canopy layers (back to front)
  const v = variant * 13;
  canopyBall(pc, 12, 26, 9, false);
  canopyBall(pc, 28, 26, 9, false);
  canopyBall(pc, 20, 16, 12 + (variant % 2), false);
  canopyBall(pc, 13 + hash2(v, 1, 1) * 2, 12, 7, false);
  canopyBall(pc, 26, 11 + hash2(v, 2, 1) * 2, 7, false);
  canopyBall(pc, 20, 28, 8, false);
  pc.outline(PAL.outline, 0.2);
  return pc.toCanvas();
}

/** Tall grass tuft: 3 sway frames side by side (16x12 each). */
export function paintTallGrass(): HTMLCanvasElement {
  const pc = new PC(48, 12);
  for (let f = 0; f < 3; f++) {
    pc.cell(f * 16, 0, 16, 12);
    const sway = f - 1;
    for (let i = 0; i < 6; i++) {
      const bx = 2 + i * 2 + (i % 2);
      const h = 6 + ((i * 7) % 4);
      for (let k = 0; k < h; k++) {
        const x = bx + Math.round((sway * k * k) / (h * h) * 2);
        const c = k > h - 3 ? PAL.grassTip : k > h / 2 ? PAL.grassLight : PAL.grassDark;
        pc.px(x, 11 - k, c);
      }
    }
  }
  return pc.toCanvas();
}

/** Water shimmer overlay: 4 frames of 16x16 with drifting highlights. */
export function paintWaterShimmer(): HTMLCanvasElement {
  const pc = new PC(64, 16);
  for (let f = 0; f < 4; f++) {
    pc.cell(f * 16, 0, 16, 16);
    for (let i = 0; i < 3; i++) {
      const y = (i * 5 + f * 2) % 14 + 1;
      const x = (i * 6 + f * 3) % 12 + 1;
      pc.rect(x, y, 3, 1, PAL.waterShine, 200);
      pc.px(x + 1, y + 1, PAL.waterLight, 160);
    }
  }
  return pc.toCanvas();
}
