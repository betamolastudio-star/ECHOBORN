import { hash2 } from '../core/math.ts';
import { PAL } from './palette.ts';
import { mix, type PC } from './pc.ts';
import { Packer, type Sheet } from './props.ts';
import { paintWardenHalo } from './actors2.ts';

/** Sprites for the Phase 3 powers, props and the Crossing's ambience. */
export function buildFx2(): Sheet {
  const p = new Packer();

  // thorn spike growing out of the ground: 3 frames
  for (let f = 0; f < 3; f++) {
    p.add(`thorn${f}`, 14, 16, (pc) => {
      const h = [5, 10, 14][f];
      const base = 15;
      for (const [x, k, lean] of [
        [3, 0.7, -0.25],
        [7, 1, 0],
        [10, 0.8, 0.3],
      ] as [number, number, number][]) {
        const hh = Math.round(h * k);
        for (let i = 0; i < hh; i++) {
          const w = Math.max(0, Math.round(1.6 * (1 - i / hh)));
          const cx = Math.round(x + lean * i);
          for (let d = -w; d <= w; d++) pc.px(cx + d, base - i, d < 0 ? 0x9fd06a : i > hh - 3 ? 0xe8f0c0 : 0x4f7a32);
        }
      }
      pc.rect(1, base, 12, 1, 0x3a2a1e);
    });
  }
  // snare rune ring (Anchor) drawn flat on the ground
  p.add('fx_rune', 32, 20, (pc) => {
    for (let a = 0; a < 80; a++) {
      const t = (a / 80) * Math.PI * 2;
      pc.px(Math.round(16 + Math.cos(t) * 14.5), Math.round(10 + Math.sin(t) * 8.5), PAL.white);
      if (a % 10 === 0) pc.rect(Math.round(16 + Math.cos(t) * 11) - 1, Math.round(10 + Math.sin(t) * 6) - 1, 2, 2, PAL.white);
    }
  });
  p.add('fx_core', 9, 9, (pc) => {
    pc.ellipse(4.5, 4.5, 4.5, 4.5, 0x9fe8ff);
    pc.ellipse(4.5, 4.5, 2.6, 2.6, PAL.white);
  });
  for (let f = 0; f < 2; f++) {
    p.add(`fx_disc${f}`, 12, 12, (pc) => {
      for (let a = 0; a < 40; a++) {
        const t = (a / 40) * Math.PI * 2;
        const on = Math.floor((a + f * 5) / 5) % 2 === 0;
        pc.px(Math.round(5.5 + Math.cos(t) * 5), Math.round(5.5 + Math.sin(t) * 5), on ? 0xffb3d9 : 0xffffff);
        pc.px(Math.round(5.5 + Math.cos(t) * 4), Math.round(5.5 + Math.sin(t) * 4), on ? 0xd06aa0 : 0xffb3d9);
      }
      pc.rect(5, 5, 2, 2, PAL.white);
    });
  }
  p.add('fx_shard', 8, 5, (pc) => {
    pc.rect(0, 2, 6, 1, 0xa98cff);
    pc.rect(1, 1, 5, 3, 0x7a52d6);
    pc.rect(6, 2, 2, 1, PAL.white);
    pc.px(3, 1, 0xe6dcff);
  });
  p.add('fx_link', 4, 3, (pc) => {
    pc.rect(0, 0, 4, 3, 0xe8cf7e);
    pc.px(1, 1, 0x8a6430);
    pc.px(2, 1, 0x8a6430);
  });
  p.add('fx_fog', 64, 32, (pc) => {
    for (let y = 0; y < 32; y++)
      for (let x = 0; x < 64; x++) {
        const d = Math.hypot((x - 32) / 32, (y - 16) / 16);
        if (d < 1) pc.px(x, y, PAL.white, Math.round((1 - d) * (1 - d) * 90));
      }
  });

  // drifting bridge span: 3 tiles of old stone with runes
  p.add('driftSpan', 48, 22, (pc) => {
    pc.rect(0, 0, 48, 16, 0xa89d8c);
    for (let x = 0; x < 48; x += 12) pc.rect(x, 0, 1, 16, 0x6a6258);
    pc.rect(0, 8, 48, 1, 0x6a6258);
    pc.rect(0, 0, 48, 2, 0xc2b8a6);
    pc.rect(0, 16, 48, 6, 0x5c5560); // thickness, seen from the south
    pc.rect(0, 21, 48, 1, 0x3a3440);
    for (const x of [6, 22, 38]) {
      pc.rect(x, 4, 4, 4, 0xe8cf7e);
      pc.px(x + 1, 5, PAL.white);
    }
  });
  // the fallen bridge column (3 tiles tall)
  p.add('fallenSpan', 16, 52, (pc) => {
    for (let y = 0; y < 48; y++) for (let x = 0; x < 16; x++) pc.px(x, y, (y % 8 === 0 || (x + (Math.floor(y / 8) % 2) * 6) % 12 === 0) ? 0x6a6258 : 0x9a8f80);
    pc.rect(0, 0, 1, 48, 0xc2b8a6);
    pc.rect(15, 0, 1, 48, 0x5c5560);
    pc.rect(0, 48, 16, 4, 0x5c5560);
  });
  for (const on of [false, true]) {
    p.add(on ? 'socketOn' : 'socket', 16, 14, (pc) => {
      pc.ellipse(8, 7, 7.5, 5.8, 0x4a3426);
      pc.ellipse(8, 6.5, 6, 4.5, on ? 0x6a8a3a : 0x5c4030);
      for (let i = 0; i < 6; i++) {
        const t = (i / 6) * Math.PI * 2;
        pc.line(8, 7, 8 + Math.cos(t) * 5, 7 + Math.sin(t) * 3.5, on ? 0x9fd06a : 0x3a2a1e);
      }
      pc.rect(7, 5, 2, 3, on ? 0xe8f0c0 : 0x7a5a3a);
    });
  }
  for (const on of [false, true]) {
    p.add(on ? 'leverOn' : 'lever', 14, 18, (pc) => {
      pc.rect(2, 12, 10, 5, 0x5c5560);
      pc.rect(2, 12, 10, 1, 0x8a8278);
      const tipX = on ? 11 : 3;
      pc.line(7, 13, tipX, 3, 0x8a6430);
      pc.rect(tipX - 1, 1, 3, 3, on ? 0x63d2c0 : 0xe8cf7e);
    });
  }
  p.add('resinPod', 14, 16, (pc) => {
    pc.ball(7, 9, 6, 6.5, 0xd99a3a, 0x9a5a20, 0xffd36e);
    pc.rect(6, 1, 2, 3, 0x4f7a32);
    pc.px(5, 6, PAL.white);
    pc.rect(3, 13, 8, 2, 0x6a4a2a);
  });
  p.add('orb_upgrade', 16, 16, (pc) => {
    pc.ellipse(8, 8, 7.5, 7.5, mix(PAL.gold, PAL.ink, 0.5));
    for (let i = 0; i < 8; i++) {
      const t = (i / 8) * Math.PI * 2;
      const r = i % 2 ? 3 : 6;
      pc.line(8, 8, 8 + Math.cos(t) * r, 8 + Math.sin(t) * r, PAL.gold);
    }
    pc.rect(7, 7, 2, 2, PAL.white);
  });
  for (let v = 0; v < 3; v++) {
    p.add(`fragment${v}`, 24, 20, (pc) => {
      // a small island of rock floating in the void, grass on top
      const w = 10 + v * 3;
      for (let y = 0; y < 14; y++) {
        const half = Math.round(w * (1 - y / 15) * (y < 3 ? 0.9 + y * 0.03 : 1));
        for (let x = -half; x <= half; x++) {
          let c = y < 3 ? (hash2(x, v, 1) < 0.5 ? 0x7a8ac8 : 0x5a6aa8) : y < 5 ? 0x8a8278 : 0x5c5560;
          if (y > 4 && (x + y) % 5 === 0) c = 0x463f4c;
          pc.px(12 + x, 3 + y, c);
        }
      }
      if (v !== 1) {
        pc.rect(12 - v * 2, 0, 2, 4, 0xa98cff);
        pc.px(12 - v * 2, 0, 0xe6dcff);
      }
    });
  }
  // warden halo (tinted at runtime)
  p.add('wardenHalo', 22, 22, (pc) => paintWardenHalo(pc));
  // organic vine curtain: 3 variants x 4 sway frames
  for (let v = 0; v < 3; v++) {
    for (let f = 0; f < 4; f++) {
      p.add(`vine${v}_${f}`, 18, 28, (pc) => paintVines(pc, v, f));
    }
  }
  return p.build(320);
}

/** Curling vines with paired leaves, buds and small flowers; sway shifts the upper half. */
function paintVines(pc: PC, v: number, f: number): void {
  const sway = Math.sin((f / 4) * Math.PI * 2);
  const stems = 3 + (v % 2);
  for (let s = 0; s < stems; s++) {
    const bx = 3 + s * (12 / stems) + hash2(v, s, 1) * 3;
    const ph = hash2(v, s, 2) * 6;
    const height = 18 + Math.floor(hash2(v, s, 3) * 9);
    let px = bx;
    for (let y = 27; y > 27 - height; y--) {
      const k = (27 - y) / height;
      const x = bx + Math.sin(y * 0.38 + ph) * 2.2 + sway * k * k * 2.5;
      const dark = s % 2 === 0;
      pc.line(px, y + 1, x, y, dark ? PAL.leafDeep : PAL.leafDark);
      pc.px(x + 1, y, mix(dark ? PAL.leafDark : PAL.leaf, PAL.outline, 0.15));
      // paired leaves every few pixels
      if ((y + s * 2) % 5 === 0) {
        const side = (y + s) % 2 ? 1 : -1;
        pc.rect(Math.round(x) + side * 2 - (side < 0 ? 1 : 0), y - 1, 2, 2, PAL.leafLight);
        pc.px(Math.round(x) + side * 3, y - 2, PAL.leaf);
      }
      if ((y + s * 3) % 9 === 0) pc.px(Math.round(x) - 2, y, PAL.flowerCream);
      px = x;
    }
    // a flower or bud at the tip
    const tx = Math.round(px);
    const ty = 27 - height;
    if (hash2(v, s, 5) < 0.6) {
      pc.px(tx, ty - 1, PAL.flowerPink);
      pc.px(tx - 1, ty, PAL.flowerPink);
      pc.px(tx + 1, ty, PAL.flowerPink);
      pc.px(tx, ty, PAL.flowerHeart);
    } else {
      pc.px(tx, ty, PAL.leafLight);
      pc.px(tx + 1, ty - 1, PAL.leafShine);
    }
  }
  // tangled roots at the base
  for (let x = 1; x < 17; x++) if (hash2(x, v, 9) < 0.6) pc.px(x, 27, PAL.trunkDark);
}
