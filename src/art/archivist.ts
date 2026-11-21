import { hash2 } from '../core/math.ts';
import { PAL } from './palette.ts';
import { PC, type Col } from './pc.ts';

/**
 * The Archivist: a tall, asymmetric keeper. Its left side is old plate armour, its right
 * side has crumbled into floating crystal; a broken porcelain mask with two lit eyes;
 * a robe that frays into the void instead of feet. Floating pages and shards around it
 * are drawn by the renderer so they can orbit.
 */
type Frames = Record<string, [number, number, number, number]>;

export const ARCHIVIST_POSES = ['idle0', 'idle1', 'cast', 'attack', 'hurt', 'spawn'];

const ROBE = 0x3d3274;
const ROBE_L = 0x5a4aa0;
const ROBE_D = 0x271f4e;
const TRIM = 0xe0b14f;
const STEEL = 0x8a93a3;
const STEEL_L = 0xc2cad6;
const STEEL_D = 0x565e70;
const MASK = 0xf1ece0;
const MASK_D = 0xc9c0ae;
const EYE = 0xffe28a;
const CRY = 0x7a52d6;
const CRY_L = 0xa98cff;
const CRY_G = 0xe6dcff;

function draw(pc: PC, pose: string): void {
  const W = 44;
  const cx = 22;
  const bob = pose === 'idle1' ? 1 : 0;
  const lean = pose === 'hurt' ? -2 : pose === 'attack' ? 2 : 0;
  const by = bob + (pose === 'spawn' ? 10 : 0);
  // robe: widens toward the bottom and frays into the void
  for (let y = 20 + by; y < 58; y++) {
    const k = (y - 20 - by) / 38;
    const half = 7 + k * 11;
    for (let x = Math.round(cx - half + lean * (1 - k)); x <= Math.round(cx + half + lean * (1 - k)); x++) {
      if (y > 50 && hash2(x, y, 3) < (y - 50) / 9) continue; // frayed hem
      const right = x > cx + 3;
      let c: Col = x < cx - half + 3 ? ROBE_L : x > cx + half - 3 ? ROBE_D : ROBE;
      // the right side has crumbled into crystal
      if (right && hash2(Math.floor(x / 3), Math.floor(y / 3), 9) < 0.35) c = hash2(x, y, 4) < 0.5 ? CRY : CRY_L;
      pc.px(x, y, c);
    }
  }
  // gold trim down the front and along the hem
  for (let y = 24 + by; y < 52; y += 1) pc.px(cx - 1 + Math.round(lean * 0.5), y, TRIM);
  for (let x = cx - 14; x < cx + 6; x += 2) pc.px(x, 49, TRIM);
  // left pauldron: stacked plates
  pc.rect(cx - 15 + lean, 17 + by, 11, 4, STEEL_L);
  pc.rect(cx - 15 + lean, 21 + by, 11, 3, STEEL);
  pc.rect(cx - 14 + lean, 24 + by, 9, 3, STEEL_D);
  pc.px(cx - 13 + lean, 18 + by, PAL.white);
  // arms
  if (pose === 'cast') {
    // both arms raised, a book open between them
    pc.rect(cx - 16, 8 + by, 3, 12, STEEL);
    pc.rect(cx + 12, 8 + by, 2, 12, CRY_L);
    pc.rect(cx - 9, 2 + by, 18, 8, 0xe9d8a6);
    pc.rect(cx - 9, 2 + by, 18, 1, 0xf6ecc0);
    pc.rect(cx, 2 + by, 1, 8, 0x8a6a3a);
    for (let i = 0; i < 4; i++) pc.rect(cx - 7, 4 + by + i * 2, 5, 1, 0x9a8a6a);
    for (let i = 0; i < 4; i++) pc.rect(cx + 2, 4 + by + i * 2, 5, 1, CRY_L);
  } else if (pose === 'attack') {
    pc.rect(cx - 14, 26 + by, 3, 10, STEEL);
    // the crystal arm thrust forward, long fingers
    pc.rect(cx + 6, 24 + by, 12, 3, CRY);
    pc.rect(cx + 18, 22 + by, 4, 2, CRY_L);
    pc.rect(cx + 18, 26 + by, 4, 1, CRY_L);
    pc.px(cx + 21, 22 + by, CRY_G);
  } else {
    pc.rect(cx - 15 + lean, 26 + by, 3, 14, STEEL);
    pc.rect(cx - 15 + lean, 39 + by, 4, 3, STEEL_D);
    pc.rect(cx + 11 + lean, 25 + by, 2, 13, CRY);
    pc.rect(cx + 10 + lean, 37 + by, 4, 2, CRY_L);
    pc.px(cx + 13 + lean, 39 + by, CRY_G);
  }
  // hood
  pc.ellipse(cx + lean, 14 + by, 8, 8, ROBE_D);
  pc.ellipse(cx - 1 + lean, 13 + by, 7, 7, ROBE);
  // the mask: the left half is porcelain, the right half is gone
  for (let y = 9 + by; y < 21 + by; y++)
    for (let x = cx - 6 + lean; x <= cx + lean; x++) {
      const dx = (x - (cx - 2 + lean)) / 5;
      const dy = (y - (15 + by)) / 6;
      if (dx * dx + dy * dy <= 1) pc.px(x, y, x === cx + lean ? MASK_D : MASK);
    }
  pc.line(cx - 4 + lean, 9 + by, cx - 1 + lean, 19 + by, MASK_D);
  // eyes: one behind the mask, one in the void
  const blink = pose === 'hurt';
  pc.rect(cx - 4 + lean, 14 + by, 2, blink ? 1 : 2, EYE);
  pc.rect(cx + 3 + lean, 14 + by, 2, blink ? 1 : 2, CRY_G);
  pc.px(cx + 4 + lean, 13 + by, EYE);
  // a crown of broken spines
  for (const [dx, h] of [
    [-5, 4],
    [-2, 6],
    [2, 5],
    [5, 3],
  ] as [number, number][]) {
    pc.rect(cx + dx + lean, 5 + by - h + 4, 1, h, dx > 0 ? CRY_L : STEEL_L);
  }
  if (pose === 'spawn') for (let i = 0; i < 12; i++) pc.px(4 + Math.floor(hash2(i, 1, 2) * (W - 8)), 30 + Math.floor(hash2(i, 2, 2) * 20), CRY_G);
}

export function buildArchivist(): { canvas: HTMLCanvasElement; frames: Frames } {
  const cw = 44;
  const ch = 60;
  const pc = new PC(cw * ARCHIVIST_POSES.length, ch * 2);
  const frames: Frames = {};
  ARCHIVIST_POSES.forEach((pose, i) => {
    pc.cell(i * cw, 0, cw, ch);
    draw(pc, pose);
    pc.outline(PAL.outline, 0.12);
    frames[`archivist_right_${pose}`] = [i * cw, 0, cw, ch];
    frames[`archivist_left_${pose}`] = [i * cw, ch, cw, ch];
  });
  pc.cell(0, 0, pc.w, pc.h);
  ARCHIVIST_POSES.forEach((_, i) => pc.copyFlip(i * cw, 0, i * cw, ch, cw, ch));
  return { canvas: pc.toCanvas(), frames };
}
