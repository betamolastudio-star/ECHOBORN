import { hash2 } from '../core/math.ts';
import { PAL } from './palette.ts';
import { mix, type PC } from './pc.ts';
import { Packer, type Sheet } from './props.ts';

/** Crescent pointing along +x. */
function slash(pc: PC, size: number, r0: number, r1: number, arc: number): void {
  const c = size / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x + 0.5 - c;
      const dy = y + 0.5 - c;
      const d = Math.hypot(dx, dy);
      const a = Math.atan2(dy, dx);
      if (Math.abs(a) > arc / 2) continue;
      // thickest in the middle of the arc, tapering toward both tips
      const taper = 1 - Math.abs(a) / (arc / 2);
      const inner = r1 - (r1 - r0) * taper;
      if (d < inner || d > r1) continue;
      const k = (d - inner) / Math.max(1, r1 - inner);
      const col = k > 0.6 ? PAL.white : k > 0.25 ? PAL.scarfLight : PAL.pulse;
      pc.px(x, y, col, k > 0.25 ? 255 : 170);
    }
  }
}

const DIGITS = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001010010010', '111101111101111', '111101111001111'];

export function buildFx(): Sheet {
  const p = new Packer();
  p.add('fx_slash0', 48, 48, (pc) => slash(pc, 48, 13, 21, 2.0));
  p.add('fx_slash1', 48, 48, (pc) => slash(pc, 48, 13, 21, 2.0));
  p.add('fx_slash2', 56, 56, (pc) => slash(pc, 56, 14, 26, 2.8));

  // burst: 6 frames
  for (let f = 0; f < 6; f++) {
    p.add(`fx_burst${f}`, 48, 48, (pc) => {
      const t = f / 5;
      const r = 6 + t * 18;
      for (let y = 0; y < 48; y++) {
        for (let x = 0; x < 48; x++) {
          const d = Math.hypot(x + 0.5 - 24, y + 0.5 - 24);
          const n = hash2(x, y, f) * 4;
          if (f < 2 && d < r + n * 0.5) pc.px(x, y, d < r * 0.5 ? PAL.white : PAL.emberHot);
          else if (d < r + n && d > r - 5 - n && f < 5) pc.px(x, y, d > r - 1 ? PAL.emberDeep : PAL.ember, 255 - f * 30);
          else if (f >= 3 && d < r - 4 && hash2(x, y, 40 + f) < 0.25 - t * 0.1) pc.px(x, y, mix(PAL.stoneDark, PAL.ember, 0.2), 150);
        }
      }
    });
  }

  p.add('fx_px', 2, 2, (pc) => pc.rect(0, 0, 2, 2, PAL.white));
  p.add('fx_spark', 3, 3, (pc) => {
    pc.px(1, 0, PAL.white);
    pc.px(0, 1, PAL.white);
    pc.px(1, 1, PAL.white);
    pc.px(2, 1, PAL.white);
    pc.px(1, 2, PAL.white);
  });
  p.add('fx_puff', 7, 7, (pc) => pc.ellipse(3.5, 3.5, 3.5, 3.5, PAL.white));
  p.add('fx_leaf', 3, 2, (pc) => {
    pc.rect(0, 0, 2, 1, PAL.leafLight);
    pc.px(1, 1, PAL.leaf);
    pc.px(2, 1, PAL.leafDark);
  });
  p.add('fx_shadowS', 12, 5, (pc) => pc.ellipse(6, 2.5, 6, 2.5, PAL.outline, 90));
  p.add('fx_shadowM', 18, 6, (pc) => pc.ellipse(9, 3, 9, 3, PAL.outline, 90));
  p.add('fx_shadowL', 30, 9, (pc) => pc.ellipse(15, 4.5, 15, 4.5, PAL.outline, 90));
  p.add('glow', 32, 32, (pc) => {
    for (let y = 0; y < 32; y++)
      for (let x = 0; x < 32; x++) {
        const d = Math.hypot(x + 0.5 - 16, y + 0.5 - 16) / 16;
        if (d < 1) pc.px(x, y, PAL.white, Math.round((1 - d) * (1 - d) * 255));
      }
  });
  p.add('fx_ring', 32, 32, (pc) => {
    for (let a = 0; a < 96; a++) {
      const t = (a / 96) * Math.PI * 2;
      pc.px(Math.round(15.5 + Math.cos(t) * 15), Math.round(15.5 + Math.sin(t) * 15), PAL.white);
    }
  });
  DIGITS.forEach((bits, d) => {
    p.add(`fx_d${d}`, 5, 7, (pc) => {
      for (let i = 0; i < 15; i++) if (bits[i] === '1') pc.px(1 + (i % 3), 1 + Math.floor(i / 3), PAL.white);
      pc.outline(PAL.outline);
    });
  });
  return p.build(256);
}
