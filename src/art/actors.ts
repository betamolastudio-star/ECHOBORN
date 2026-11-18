import { PAL } from './palette.ts';
import { mix, PC } from './pc.ts';

export type Frames = Record<string, [number, number, number, number]>;

/** Draws `poses` facing right, then mirrors them into a second row for left. */
function atlas(kind: string, cw: number, ch: number, poses: string[], draw: (pc: PC, pose: string) => void): { canvas: HTMLCanvasElement; frames: Frames } {
  const pc = new PC(cw * poses.length, ch * 2);
  const frames: Frames = {};
  poses.forEach((pose, i) => {
    pc.cell(i * cw, 0, cw, ch);
    draw(pc, pose);
    pc.outline(PAL.outline, 0.1);
    frames[`${kind}_right_${pose}`] = [i * cw, 0, cw, ch];
    frames[`${kind}_left_${pose}`] = [i * cw, ch, cw, ch];
  });
  pc.cell(0, 0, pc.w, pc.h);
  poses.forEach((_, i) => pc.copyFlip(i * cw, 0, i * cw, ch, cw, ch));
  return { canvas: pc.toCanvas(), frames };
}

// ------------------------------------------------------------------ Emberling

const HUSK = 0x8a3d2c;
const HUSK_DARK = 0x5c2620;
const HUSK_LIGHT = 0xb95b3b;

export const EMBERLING_POSES = ['idle0', 'idle1', 'walk0', 'walk1', 'windup', 'lunge', 'hurt', 'spawn'];

export function buildEmberling() {
  return atlas('emberling', 20, 22, EMBERLING_POSES, (pc, pose) => {
    const bob = pose === 'idle1' || pose === 'walk1' ? 1 : 0;
    let rx = 6;
    let ry = 5.5;
    let cy = 14 + bob;
    if (pose === 'windup') {
      rx = 7;
      ry = 6.5;
      cy = 13;
    }
    if (pose === 'lunge') {
      rx = 7;
      ry = 4.5;
      cy = 14;
    }
    if (pose === 'spawn') {
      rx = 3.5;
      ry = 3.5;
      cy = 17;
    }
    // root feet
    if (pose !== 'spawn') {
      const step = pose === 'walk0' ? 1 : pose === 'walk1' ? -1 : 0;
      pc.rect(6 + step, 19, 2, 2, HUSK_DARK);
      pc.rect(12 - step, 19, 2, 2, HUSK_DARK);
    }
    pc.ball(10, cy, rx, ry, HUSK, HUSK_DARK, HUSK_LIGHT);
    // glowing cracks
    const hot = pose === 'windup';
    const crack = [
      [7, 0],
      [8, 1],
      [9, 0],
      [10, 1],
      [11, 2],
      [12, 1],
    ];
    if (pose !== 'spawn') {
      for (const [x, dy] of crack) pc.px(x, cy + 1 + dy, hot ? PAL.emberHot : PAL.ember);
      if (hot) for (const [x, dy] of crack) pc.px(x, cy + dy, PAL.ember);
      pc.px(6, cy - 1, hot ? PAL.emberHot : PAL.emberDeep);
    }
    // eyes, looking right
    if (pose === 'hurt') {
      pc.rect(11, cy - 2, 2, 1, PAL.outline);
      pc.rect(14, cy - 2, 2, 1, PAL.outline);
    } else if (pose !== 'spawn') {
      for (const ex of [11, 14]) {
        pc.rect(ex, cy - 3, 2, 2, PAL.flowerCream);
        pc.px(ex + 1, cy - 2, PAL.outline);
      }
    }
    // leaves and the flame tuft
    const top = cy - ry;
    pc.rect(6, top - 1, 3, 2, PAL.leafLight);
    pc.px(5, top - 2, PAL.leaf);
    pc.rect(12, top - 2, 3, 2, PAL.leaf);
    pc.px(15, top - 3, PAL.leafLight);
    const flick = pose === 'idle1' || pose === 'walk1';
    const fh = hot ? 5 : 3;
    for (let k = 0; k < fh; k++) {
      const fx = 10 + (flick && k > 1 ? 1 : 0) - (k > 2 ? 1 : 0);
      pc.px(fx, top - 1 - k, k < 1 ? PAL.emberDeep : k < 3 ? PAL.ember : PAL.emberHot);
      if (k < fh - 1) pc.px(fx - 1, top - 1 - k, PAL.ember);
    }
  });
}

// ------------------------------------------------------------------ Skitterling

const SK_HEAD = 0x2b2140;

export const SKITTER_POSES = ['idle0', 'walk0', 'walk1', 'windup', 'lunge', 'hurt', 'spawn'];

export function buildSkitterling() {
  return atlas('skitterling', 24, 18, SKITTER_POSES, (pc, pose) => {
    if (pose === 'spawn') {
      pc.ball(12, 12, 4, 3, PAL.riftDeep, PAL.riftVoid, PAL.rift);
      pc.px(11, 10, PAL.riftGlow);
      return;
    }
    const crouch = pose === 'windup' ? 1 : 0;
    const stretch = pose === 'lunge' ? 2 : 0;
    const cx = 10 + stretch;
    const cy = 9 + crouch;
    // legs (three pairs)
    const phase = pose === 'walk0' ? 1 : pose === 'walk1' ? -1 : 0;
    const legs = [4, 9, 14];
    legs.forEach((lx, i) => {
      const off = (i % 2 === 0 ? phase : -phase) + (pose === 'lunge' ? -2 : 0) + (pose === 'windup' ? (i - 1) : 0);
      pc.line(lx + stretch, cy + 2, lx + stretch - 1 + off, 15, PAL.outline);
      pc.line(lx + stretch + 1, cy + 2, lx + stretch + 2 + off, 16, mix(SK_HEAD, PAL.rift, 0.3));
    });
    // shell
    pc.ball(cx, cy, 7 + (stretch ? 1 : 0), 4.5 - (stretch ? 0.5 : 0), PAL.rift, PAL.riftDeep, PAL.riftLight);
    pc.line(cx - 5, cy - 1, cx + 3, cy - 3, PAL.riftGlow);
    // crystal spines
    pc.px(cx - 3, cy - 5, PAL.riftLight);
    pc.px(cx, cy - 6, PAL.riftGlow);
    pc.px(cx, cy - 5, PAL.riftLight);
    pc.px(cx + 3, cy - 5, PAL.riftLight);
    // head and eye
    pc.ball(cx + 8, cy + 1, 3, 2.6, SK_HEAD, PAL.outline, mix(SK_HEAD, PAL.rift, 0.5));
    const eye = pose === 'windup' ? PAL.white : pose === 'hurt' ? PAL.outline : PAL.blink;
    pc.px(cx + 9, cy, eye);
    if (pose === 'windup') pc.px(cx + 10, cy, PAL.flowerPink);
    pc.px(cx + 11, cy + 2, PAL.flowerCream);
    pc.px(cx + 11, cy + 3, mix(PAL.flowerCream, PAL.outline, 0.4));
  });
}

// ------------------------------------------------------------------ Thudhorn

const HIDE = 0x7a5a44;
const HIDE_DARK = 0x54392b;
const HIDE_LIGHT = 0x9c7a5c;
const HORN = 0xe9dcc0;
const HORN_DARK = 0xb8a888;

export const THUD_POSES = ['idle0', 'walk0', 'walk1', 'windup', 'lunge', 'stunned', 'hurt', 'spawn'];

export function buildThudhorn() {
  return atlas('thudhorn', 38, 32, THUD_POSES, (pc, pose) => {
    if (pose === 'spawn') {
      pc.ball(18, 24, 8, 5, HIDE, HIDE_DARK, HIDE_LIGHT);
      pc.rect(13, 18, 10, 3, PAL.rockTop);
      return;
    }
    const lower = pose === 'windup' ? 3 : pose === 'lunge' ? 2 : pose === 'stunned' ? 5 : 0;
    const phase = pose === 'walk0' ? 1 : pose === 'walk1' ? -1 : pose === 'lunge' ? 2 : 0;
    // legs
    const legY = 23;
    const legs: [number, number][] = [
      [7, phase],
      [12, -phase],
      [22, -phase],
      [27, phase],
    ];
    legs.forEach(([lx, o], i) => {
      const lift = pose === 'windup' && i === 3 ? 3 : 0;
      pc.rect(lx + o, legY, 4, 6 - lift, i < 2 ? HIDE_DARK : HIDE);
      pc.rect(lx + o, legY + 5 - lift, 4, 2, PAL.outline);
    });
    // tail
    pc.px(3, 15, HIDE_DARK);
    pc.px(2, 14, HIDE_DARK);
    pc.px(1, 14, PAL.trunkDark);
    // body
    pc.ball(17, 18, 13, 8, HIDE, HIDE_DARK, HIDE_LIGHT);
    // stone plates on the back
    const plates: [number, number, number][] = [
      [8, 10, 5],
      [14, 8, 6],
      [21, 9, 5],
    ];
    for (const [px, py, w] of plates) {
      pc.rect(px, py, w, 4, PAL.rockTop);
      pc.rect(px, py, w, 1, PAL.rockLight);
      pc.rect(px, py + 3, w, 1, PAL.rockFront);
      pc.px(px + 1, py - 1, PAL.moss);
      pc.px(px + 2, py - 1, PAL.leafLight);
    }
    // head
    const hx = 29;
    const hy = 18 + lower;
    pc.ball(hx, hy, 6, 5, HIDE, HIDE_DARK, HIDE_LIGHT);
    pc.rect(hx + 3, hy + 1, 4, 3, HIDE_DARK); // snout
    pc.px(hx + 6, hy + 2, PAL.outline); // nostril
    // horn: curves up and forward; when lowered it points straight ahead
    const horn: [number, number][] =
      lower >= 2
        ? [
            [hx + 4, hy - 2],
            [hx + 5, hy - 2],
            [hx + 6, hy - 3],
            [hx + 7, hy - 3],
            [hx + 8, hy - 4],
          ]
        : [
            [hx + 3, hy - 3],
            [hx + 4, hy - 4],
            [hx + 5, hy - 5],
            [hx + 5, hy - 6],
            [hx + 6, hy - 7],
            [hx + 6, hy - 8],
          ];
    horn.forEach(([x, y], i) => {
      pc.px(x, y, HORN);
      pc.px(x, y + 1, i < 3 ? HORN_DARK : HORN);
    });
    // eye
    if (pose === 'stunned' || pose === 'hurt') {
      pc.rect(hx, hy - 2, 2, 1, PAL.outline);
    } else {
      pc.px(hx, hy - 2, pose === 'windup' || pose === 'lunge' ? PAL.flowerPink : 0xffc04a);
      pc.px(hx + 1, hy - 2, PAL.outline);
      pc.line(hx - 1, hy - 4, hx + 2, hy - 3, HIDE_DARK); // brow
    }
  });
}
