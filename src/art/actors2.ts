import { hash2 } from '../core/math.ts';
import type { Frames } from './actors.ts';
import { PAL } from './palette.ts';
import { mix, PC, type Col } from './pc.ts';

/** Same convention as actors.ts: draw facing right, mirror into a second row for left. */
function atlas(kind: string, cw: number, ch: number, poses: string[], draw: (pc: PC, pose: string) => void, outline = 0.1): { canvas: HTMLCanvasElement; frames: Frames } {
  const pc = new PC(cw * poses.length, ch * 2);
  const frames: Frames = {};
  poses.forEach((pose, i) => {
    pc.cell(i * cw, 0, cw, ch);
    draw(pc, pose);
    pc.outline(PAL.outline, outline);
    frames[`${kind}_right_${pose}`] = [i * cw, 0, cw, ch];
    frames[`${kind}_left_${pose}`] = [i * cw, ch, cw, ch];
  });
  pc.cell(0, 0, pc.w, pc.h);
  poses.forEach((_, i) => pc.copyFlip(i * cw, 0, i * cw, ch, cw, ch));
  return { canvas: pc.toCanvas(), frames };
}

// ------------------------------------------------------------------ Phasemoth

const MOTH_BODY = 0x3a2a55;
const MOTH_FUZZ = 0xe8dcc0;
const WING = 0x6c5ab8;
const WING_LIGHT = 0xa995ff;
const WING_EDGE = 0x8ff0de;

export const PHASEMOTH_POSES = ['idle0', 'idle1', 'walk0', 'walk1', 'windup', 'lunge', 'hurt', 'vulnerable', 'spawn'];

/** A fragmented moth: its wings are split into floating shards with glowing seams. */
export function buildPhasemoth() {
  return atlas('phasemoth', 28, 26, PHASEMOTH_POSES, (pc, pose) => {
    if (pose === 'spawn') {
      pc.ellipse(14, 18, 3, 4, MOTH_BODY);
      pc.px(14, 15, WING_EDGE);
      return;
    }
    const grounded = pose === 'vulnerable';
    const cy = grounded ? 18 : pose === 'idle1' || pose === 'walk1' ? 12 : 11;
    // wing spread: 0 folded .. 2 wide
    const spread = pose === 'windup' ? 2 : pose === 'lunge' ? 0 : grounded ? 0 : pose.endsWith('1') ? 1 : 2;
    const wingUp = pose === 'windup' ? -3 : 0;
    // four wing shards (upper/lower, near/far)
    const shard = (x0: number, y0: number, w: number, h: number, light: boolean) => {
      for (let y = 0; y < h; y++) {
        const span = Math.round(w * (1 - y / (h + 1)));
        for (let x = 0; x < span; x++) {
          let c: Col = light ? WING_LIGHT : WING;
          if (x === span - 1 || y === 0) c = WING_EDGE;
          if (hash2(x0 + x, y0 + y, 3) < 0.12) c = mix(c, PAL.white, 0.35);
          pc.px(x0 - x, y0 + y, c);
        }
      }
    };
    if (!grounded) {
      shard(11, cy - 5 + wingUp, 5 + spread * 2, 5, false); // far upper (behind)
      shard(10, cy + 1, 3 + spread, 4, false); // far lower
    }
    // body
    pc.ellipse(15, cy, 2.6, 5, MOTH_BODY);
    pc.rect(14, cy - 3, 3, 3, MOTH_FUZZ);
    pc.px(15, cy - 2, PAL.white);
    // head and antennae
    pc.ellipse(18, cy - 4, 2, 2, MOTH_BODY);
    pc.px(19, cy - 5, pose === 'windup' ? PAL.white : WING_EDGE);
    pc.line(18, cy - 6, 21, cy - 9, MOTH_FUZZ);
    pc.line(19, cy - 6, 23, cy - 8, MOTH_FUZZ);
    // near wings (in front)
    if (grounded) {
      shard(14, cy - 2, 6, 6, true);
    } else {
      // near wings sit in front, mirrored to the right side
      for (const [x0, y0, w, h] of [
        [17, cy - 6 + wingUp, 5 + spread * 2, 5],
        [17, cy + 1, 3 + spread, 4],
      ] as [number, number, number, number][]) {
        for (let y = 0; y < h; y++) {
          const span = Math.round(w * (1 - y / (h + 1)));
          for (let x = 0; x < span; x++) {
            let c: Col = WING_LIGHT;
            if (x === span - 1 || y === 0) c = WING_EDGE;
            pc.px(x0 + x + 1, y0 + y, c);
          }
        }
      }
    }
    if (pose === 'hurt') pc.rect(17, cy - 5, 3, 1, PAL.outline);
  });
}

// ------------------------------------------------------------------ Echo Warden

const STONE_ROBE = 0x55606e;
const STONE_ROBE_D = 0x3a4250;
const STONE_ROBE_L = 0x7a8796;
const GLYPH = 0x63d2c0;

export const WARDEN_POSES = ['idle0', 'idle1', 'walk0', 'walk1', 'windup', 'lunge', 'hurt', 'attune', 'spawn'];

/** A hooded stone construct with a glaive. Its halo (drawn separately, tinted) shows what it has attuned to. */
export function buildWarden() {
  return atlas('warden', 34, 36, WARDEN_POSES, (pc, pose) => {
    if (pose === 'spawn') {
      pc.rect(11, 26, 12, 8, STONE_ROBE_D);
      pc.rect(13, 24, 8, 3, STONE_ROBE);
      return;
    }
    const bob = pose === 'idle1' || pose === 'walk1' ? 1 : 0;
    const step = pose === 'walk0' ? 1 : pose === 'walk1' ? -1 : 0;
    // robe (trapezoid)
    for (let y = 12 + bob; y <= 33; y++) {
      const k = (y - 12) / 21;
      const half = Math.round(4 + k * 6);
      for (let x = 16 - half; x <= 16 + half; x++) {
        let c: Col = STONE_ROBE;
        if (x < 16 - half + 2) c = STONE_ROBE_L;
        if (x > 16 + half - 3) c = STONE_ROBE_D;
        if (y === 33) c = STONE_ROBE_D;
        pc.px(x, y, c);
      }
    }
    pc.rect(12 + step, 33, 4, 2, PAL.outline);
    pc.rect(18 - step, 33, 4, 2, PAL.outline);
    // glyph seams
    pc.line(16, 16 + bob, 16, 31, GLYPH);
    pc.line(12, 24, 20, 24, mix(GLYPH, STONE_ROBE, 0.4));
    // hood and face slit
    pc.ellipse(16, 9 + bob, 5.5, 6, STONE_ROBE_D);
    pc.ellipse(16, 8 + bob, 4.5, 4.5, STONE_ROBE);
    pc.rect(16, 8 + bob, 4, 2, PAL.outline);
    pc.px(18, 8 + bob, pose === 'windup' || pose === 'attune' ? PAL.white : GLYPH);
    // arm + glaive
    let hx = 22;
    let hy = 20 + bob;
    let tipX = 29;
    let tipY = 6;
    if (pose === 'windup') {
      hx = 19;
      hy = 12;
      tipX = 10;
      tipY = 2;
    } else if (pose === 'lunge') {
      hx = 25;
      hy = 21;
      tipX = 33;
      tipY = 28;
    } else if (pose === 'attune') {
      hx = 25;
      hy = 14;
      tipX = 30;
      tipY = 2;
    }
    pc.line(hx, hy + 8, tipX, tipY, 0x8a6430);
    pc.line(hx + 1, hy + 8, tipX + 1, tipY, PAL.brassDark);
    // crystal blade at the tip
    const bx = tipX;
    const by = tipY;
    pc.rect(bx - 1, by - 1, 3, 3, PAL.riftLight);
    pc.px(bx, by - 2, PAL.riftGlow);
    pc.line(20, 16 + bob, hx, hy, STONE_ROBE_L);
    pc.rect(hx - 1, hy - 1, 3, 3, STONE_ROBE_L);
    if (pose === 'hurt') pc.rect(16, 8, 4, 2, PAL.flowerPink);
  });
}

/** Halo ring drawn in white; tinted at runtime by the attuned category. */
export function paintWardenHalo(pc: PC): void {
  for (let a = 0; a < 64; a++) {
    const t = (a / 64) * Math.PI * 2;
    const x = Math.round(11 + Math.cos(t) * 10);
    const y = Math.round(11 + Math.sin(t) * 10);
    pc.px(x, y, PAL.white);
    if (a % 8 === 0) pc.rect(x - 1, y - 1, 2, 2, PAL.white);
  }
}

// ------------------------------------------------------------------ Fracture Sentinel

const CRY = 0x7a52d6;
const CRY_L = 0xa98cff;
const CRY_D = 0x3b2670;
const CRY_T = 0x63d2c0;

export const SENTINEL_POSES = ['idle0', 'idle1', 'windup', 'lunge', 'hurt', 'vulnerable', 'spawn'];

/** A living crystal turret growing out of a stone plinth. */
export function buildSentinel() {
  return atlas(
    'sentinel',
    30,
    36,
    SENTINEL_POSES,
    (pc, pose) => {
      // plinth
      pc.rect(6, 28, 18, 6, PAL.rockFront);
      pc.rect(6, 27, 18, 2, PAL.rockTop);
      pc.rect(6, 27, 6, 1, PAL.rockLight);
      pc.rect(6, 33, 18, 1, PAL.rockDark);
      if (pose === 'spawn') {
        pc.rect(12, 22, 6, 5, CRY_D);
        return;
      }
      const dim = pose === 'vulnerable';
      const lift = pose === 'idle1' ? 1 : 0;
      // main spire
      for (let y = 4 - lift; y < 27; y++) {
        const k = (y - 4) / 23;
        const half = Math.round(1 + k * 6);
        for (let x = 15 - half; x <= 15 + half; x++) {
          let c: Col = x < 15 ? CRY_L : CRY;
          if (x === 15 + half) c = CRY_D;
          if (dim) c = mix(c, PAL.stoneDark, 0.55);
          pc.px(x, y, c);
        }
      }
      // side shards
      for (const [x0, h, dir] of [
        [8, 10, -1],
        [22, 8, 1],
      ] as [number, number, number][]) {
        for (let y = 0; y < h; y++) {
          const w = Math.max(1, Math.round(2.5 * (1 - y / h)));
          for (let x = 0; x < w; x++) pc.px(x0 + x * dir, 26 - y + Math.round(y * 0.2) * -dir, dim ? CRY_D : x === 0 ? CRY_T : CRY);
        }
      }
      // the eye facet
      const eye = pose === 'windup' ? PAL.white : pose === 'lunge' ? PAL.flowerPink : dim ? CRY_D : CRY_T;
      pc.rect(14, 13 - lift, 3, 3, eye);
      pc.px(15, 12 - lift, eye);
      if (pose === 'windup' || pose === 'lunge') pc.rect(12, 12, 1, 1, PAL.riftGlow);
      if (dim) {
        pc.line(13, 8, 17, 18, PAL.outline);
        pc.line(17, 18, 14, 24, PAL.outline);
      }
      if (pose === 'hurt') pc.rect(13, 13, 5, 1, PAL.white);
    },
    0.12,
  );
}

// ------------------------------------------------------------------ Rootbound Sentinel (mini-boss)

const BARK = 0x6a4a34;
const BARK_D = 0x45301f;
const BARK_L = 0x8f6a4c;
const HEART = 0xf2c14e;

export const ROOTBOUND_POSES = ['idle0', 'idle1', 'windup', 'lunge', 'exhausted', 'hurt', 'spawn'];

/** An ancient tree-guardian with a resonance crystal heart inside its trunk. */
export function buildRootbound() {
  return atlas(
    'rootbound',
    72,
    72,
    ROOTBOUND_POSES,
    (pc, pose) => {
      const sway = pose === 'idle1' ? 1 : 0;
      const slump = pose === 'exhausted' ? 6 : pose === 'spawn' ? 10 : 0;
      const armsUp = pose === 'windup';
      const armsDown = pose === 'lunge';
      // root legs spreading over the ground
      for (let i = 0; i < 7; i++) {
        const a = Math.PI * (0.15 + (i / 6) * 0.7);
        const len = 16 + (i % 2) * 6;
        const x0 = 36;
        const y0 = 60;
        for (let k = 0; k < len; k++) {
          const x = Math.round(x0 + Math.cos(Math.PI - a) * k * 1.3);
          const y = Math.round(y0 + Math.sin(a) * k * 0.35);
          pc.rect(x, y, 3 - Math.floor(k / 9), 2, k % 5 === 0 ? BARK_L : BARK_D);
        }
      }
      // trunk
      for (let y = 22 + slump; y < 64; y++) {
        const half = Math.round(10 + Math.sin(y * 0.3) * 1.5 + (y > 54 ? (y - 54) * 0.8 : 0));
        for (let x = 36 - half; x <= 36 + half; x++) {
          let c: Col = BARK;
          if (x < 36 - half + 3) c = BARK_L;
          if (x > 36 + half - 4) c = BARK_D;
          if ((x + Math.floor(y / 3)) % 7 === 0) c = BARK_D; // grain
          pc.px(x + sway * (y < 40 ? 1 : 0), y, c);
        }
      }
      // heart cavity: closed slit normally, open and blazing when exhausted
      const open = pose === 'exhausted';
      const hy = 40 + slump;
      pc.ellipse(36, hy, open ? 6 : 3, open ? 7 : 5, BARK_D);
      pc.ellipse(36, hy, open ? 4 : 1.5, open ? 5 : 3, open ? HEART : mix(HEART, BARK_D, 0.5));
      if (open) {
        pc.rect(35, hy - 2, 2, 3, PAL.white);
      }
      // eyes: two ember slits in the bark
      const eyeY = 30 + slump;
      const eyeC = pose === 'windup' ? PAL.white : pose === 'hurt' ? PAL.outline : HEART;
      pc.rect(30, eyeY, 4, 1, eyeC);
      pc.rect(39, eyeY, 4, 1, eyeC);
      // branch arms
      const arm = (dir: number) => {
        const sx = 36 + dir * 9;
        const sy = 32 + slump;
        const ex = 36 + dir * (armsDown ? 20 : 24);
        const ey = armsUp ? 6 : armsDown ? 58 : 44 + slump;
        pc.line(sx, sy, ex, ey, BARK_D);
        pc.line(sx, sy + 1, ex, ey + 1, BARK);
        pc.line(sx + dir, sy, ex + dir, ey, BARK);
        // twig claws
        pc.line(ex, ey, ex + dir * 4, ey - 3, BARK_D);
        pc.line(ex, ey, ex + dir * 5, ey + 2, BARK_D);
        pc.px(ex + dir * 4, ey - 4, PAL.leafLight);
      };
      arm(-1);
      arm(1);
      // crown of leaves and resonance crystals
      const crownY = 16 + slump;
      for (const [cx, cy, r] of [
        [26, crownY + 2, 9],
        [46, crownY + 2, 9],
        [36, crownY - 4, 11],
        [30, crownY - 8, 6],
        [43, crownY - 9, 6],
      ] as [number, number, number][]) {
        for (let y = Math.floor(cy - r); y <= cy + r; y++)
          for (let x = Math.floor(cx - r); x <= cx + r; x++) {
            const dx = (x + 0.5 - cx) / r;
            const dy = (y + 0.5 - cy) / r;
            if (dx * dx + dy * dy > 1 - hash2(x, y, 4) * 0.2) continue;
            const s = dx * 0.6 + dy * 0.8;
            pc.px(x + sway, y, s > 0.4 ? PAL.leafDeep : s < -0.4 ? PAL.leafLight : PAL.leafDark);
          }
      }
      for (const [x, y] of [
        [28, crownY - 14],
        [44, crownY - 15],
        [36, crownY - 17],
      ] as [number, number][]) {
        pc.rect(x, y, 2, 5, CRY_L);
        pc.px(x, y - 1, PAL.riftGlow);
      }
      // hanging vines
      for (let i = 0; i < 5; i++) {
        const vx = 24 + i * 6;
        for (let k = 0; k < 6 + (i % 3) * 3; k++) pc.px(vx + (k % 3 === 0 ? 1 : 0), crownY + 8 + k, PAL.leafDeep);
      }
    },
    0.08,
  );
}

// ------------------------------------------------------------------ Fractured Knight (mini-boss)

const STEEL = 0x8a93a3;
const STEEL_D = 0x565e70;
const STEEL_L = 0xc2cad6;
const CAPE = 0x6a2f4a;
const CAPE_D = 0x45203a;

export const KNIGHT_POSES = ['idle0', 'idle1', 'walk0', 'walk1', 'windup', 'lunge', 'dash', 'vulnerable', 'hurt', 'spawn'];

/** A knight in broken armour, crystal shards growing through the cracks. */
export function buildKnight() {
  return atlas(
    'knight',
    48,
    50,
    KNIGHT_POSES,
    (pc, pose) => {
      const kneel = pose === 'vulnerable' || pose === 'spawn';
      const bob = pose === 'idle1' || pose === 'walk1' ? 1 : 0;
      const lean = pose === 'dash' ? 3 : pose === 'lunge' ? 2 : 0;
      const by = (kneel ? 8 : 0) + bob;
      const step = pose === 'walk0' ? 2 : pose === 'walk1' ? -2 : 0;
      // cape (behind)
      for (let y = 14 + by; y < 44; y++) {
        const w = Math.round(5 + (y - 14) * 0.25);
        for (let x = 0; x < w; x++) {
          const tattered = y > 38 && hash2(x, y, 7) < 0.4;
          if (tattered) continue;
          pc.px(17 - x - lean, y, x < 2 ? CAPE : CAPE_D);
        }
      }
      // legs
      if (!kneel) {
        pc.rect(18 + step, 34, 4, 10, STEEL_D);
        pc.rect(25 - step + lean, 34, 4, 10, STEEL);
        pc.rect(17 + step, 43, 6, 3, PAL.outline);
        pc.rect(24 - step + lean, 43, 6, 3, PAL.outline);
      } else {
        pc.rect(17, 40, 8, 5, STEEL_D);
        pc.rect(25, 36, 5, 9, STEEL);
        pc.rect(16, 44, 15, 2, PAL.outline);
      }
      // torso
      for (let y = 18 + by; y < 35 + Math.min(by, 4); y++) {
        for (let x = 17 + lean; x <= 30 + lean; x++) {
          let c: Col = STEEL;
          if (x < 20 + lean) c = STEEL_L;
          if (x > 27 + lean) c = STEEL_D;
          if (y === 26 + by) c = STEEL_D;
          pc.px(x, y, c);
        }
      }
      // crack with crystals through the chest
      pc.line(21 + lean, 20 + by, 26 + lean, 31 + by, PAL.outline);
      pc.rect(23 + lean, 23 + by, 2, 3, CRY_L);
      pc.px(24 + lean, 22 + by, PAL.riftGlow);
      // broken pauldron
      pc.rect(26 + lean, 16 + by, 7, 4, STEEL_L);
      pc.rect(31 + lean, 15 + by, 2, 2, CRY_L);
      pc.px(32 + lean, 13 + by, CRY_L);
      pc.px(32 + lean, 12 + by, PAL.riftGlow);
      // helmet
      pc.ellipse(24 + lean, 11 + by, 6, 6.5, STEEL);
      pc.rect(20 + lean, 7 + by, 4, 2, STEEL_L);
      pc.rect(24 + lean, 10 + by, 6, 2, PAL.outline); // visor
      pc.px(28 + lean, 10 + by, pose === 'windup' || pose === 'dash' ? PAL.white : CRY_T);
      // crystal crest growing from the helmet
      pc.rect(21 + lean, 2 + by, 2, 5, CRY_L);
      pc.rect(23 + lean, 0 + by, 2, 6, CRY);
      pc.px(23 + lean, 0 + by, PAL.riftGlow);
      // sword: crystal blade
      let hx = 31 + lean;
      let hy = 28 + by;
      let tx = 40;
      let ty = 40;
      if (pose === 'windup') {
        hx = 20;
        hy = 16 + by;
        tx = 6;
        ty = 4;
      } else if (pose === 'lunge') {
        hx = 33;
        hy = 24;
        tx = 47;
        ty = 22;
      } else if (pose === 'dash') {
        hx = 33;
        hy = 28;
        tx = 47;
        ty = 34;
      } else if (kneel) {
        hx = 32;
        hy = 30 + by - 4;
        tx = 34;
        ty = 47;
      }
      // blade as a thick line with a light edge
      const n = Math.max(Math.abs(tx - hx), Math.abs(ty - hy));
      for (let k = 2; k <= n; k++) {
        const x = Math.round(hx + ((tx - hx) * k) / n);
        const y = Math.round(hy + ((ty - hy) * k) / n);
        pc.px(x, y, CRY);
        pc.px(x + 1, y, CRY_L);
        pc.px(x, y + 1, CRY_D);
      }
      pc.rect(hx - 1, hy - 1, 3, 3, PAL.brassDark); // hilt
      // arm
      pc.line(27 + lean, 20 + by, hx, hy, STEEL_D);
      pc.line(28 + lean, 20 + by, hx + 1, hy, STEEL);
      if (pose === 'hurt') pc.rect(24, 10 + by, 6, 2, PAL.white);
    },
    0.1,
  );
}
