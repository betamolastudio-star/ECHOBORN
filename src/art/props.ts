import { hash2 } from '../core/math.ts';
import { ALL_ECHOES, type EchoId } from '../sim/echo/types.ts';
import { PAL } from './palette.ts';
import { mix, PC, type Col } from './pc.ts';

export type Sheet = { canvas: HTMLCanvasElement; frames: Record<string, [number, number, number, number]> };

/** Packs independently drawn sprites into one sheet (simple shelf packer). */
export class Packer {
  private items: { key: string; w: number; h: number; draw: (pc: PC) => void }[] = [];
  add(key: string, w: number, h: number, draw: (pc: PC) => void): this {
    this.items.push({ key, w, h, draw });
    return this;
  }
  build(maxW = 512, outline = true): Sheet {
    let x = 0;
    let y = 0;
    let rowH = 0;
    const pos: [number, number][] = [];
    for (const it of this.items) {
      if (x + it.w > maxW) {
        x = 0;
        y += rowH + 1;
        rowH = 0;
      }
      pos.push([x, y]);
      x += it.w + 1;
      rowH = Math.max(rowH, it.h);
    }
    const pc = new PC(maxW, y + rowH);
    const frames: Sheet['frames'] = {};
    this.items.forEach((it, i) => {
      const [px, py] = pos[i];
      pc.cell(px, py, it.w, it.h);
      it.draw(pc);
      if (outline && !it.key.startsWith('fx_') && !it.key.startsWith('glow')) pc.outline(PAL.outline, 0.15);
      frames[it.key] = [px, py, it.w, it.h];
    });
    return { canvas: pc.toCanvas(), frames };
  }
}

export const echoCol: Record<EchoId, Col> = { ember: PAL.ember, blink: PAL.blink, pulse: PAL.pulse, mirror: PAL.mirror, thorn: PAL.thorn, anchor: PAL.anchor, orbit: PAL.orbit, recall: PAL.recall };

/** 12x12 echo glyphs; also used (scaled) in the UI. */
export function drawGlyph(pc: PC, id: EchoId, x: number, y: number, c: Col = echoCol[id], hi: Col = PAL.white): void {
  switch (id) {
    case 'ember':
      // a seed with a flame
      pc.ellipse(x + 6, y + 8, 3.2, 3.2, c);
      pc.px(x + 5, y + 7, hi);
      pc.rect(x + 5, y + 2, 2, 3, c);
      pc.px(x + 6, y + 1, hi);
      pc.px(x + 4, y + 3, c);
      pc.px(x + 7, y + 4, c);
      break;
    case 'blink':
      // two offset chevrons
      for (let i = 0; i < 4; i++) {
        pc.px(x + 2 + i, y + 2 + i, c);
        pc.px(x + 2 + i, y + 9 - i, c);
        pc.px(x + 6 + i, y + 2 + i, hi);
        pc.px(x + 6 + i, y + 9 - i, hi);
      }
      break;
    case 'pulse':
      // concentric arcs
      pc.rect(x + 5, y + 5, 2, 2, hi);
      for (let a = 0; a < 16; a++) {
        const t = (a / 16) * Math.PI * 2;
        pc.px(Math.round(x + 5.5 + Math.cos(t) * 3.4), Math.round(y + 5.5 + Math.sin(t) * 3.4), c);
        if (a % 2 === 0) pc.px(Math.round(x + 5.5 + Math.cos(t) * 5.4), Math.round(y + 5.5 + Math.sin(t) * 5.4), c);
      }
      break;
    case 'mirror':
      // two facing diamonds
      for (let i = 0; i < 4; i++) {
        pc.px(x + 3 - i + 1, y + 2 + i, c);
        pc.px(x + 3 - i + 1, y + 9 - i, c);
        pc.px(x + 7 + i, y + 2 + i, hi);
        pc.px(x + 7 + i, y + 9 - i, hi);
      }
      pc.rect(x + 5, y + 2, 2, 8, mix(c, hi, 0.5));
      break;
    case 'thorn':
      // a curling stem with thorns
      for (let i = 0; i < 9; i++) pc.px(x + 2 + i, y + 10 - i, c);
      for (let i = 0; i < 8; i++) pc.px(x + 3 + i, y + 10 - i, mix(c, PAL.outline, 0.3));
      for (const [tx, ty] of [[3, 6], [6, 3], [8, 7], [5, 9], [10, 4]] as [number, number][]) pc.px(x + tx, y + ty, hi);
      pc.px(x + 10, y + 1, hi);
      break;
    case 'anchor':
      pc.rect(x + 5, y + 2, 2, 8, c);
      pc.rect(x + 3, y + 3, 6, 1, c);
      pc.rect(x + 4, y + 0, 4, 2, hi);
      pc.px(x + 5, y + 1, PAL.outline);
      for (let i = 0; i < 4; i++) {
        pc.px(x + 1 + i, y + 7 + Math.min(i, 2), c);
        pc.px(x + 10 - i, y + 7 + Math.min(i, 2), c);
      }
      pc.rect(x + 4, y + 10, 4, 1, hi);
      pc.px(x + 1, y + 6, hi);
      pc.px(x + 10, y + 6, hi);
      break;
    case 'orbit':
      pc.rect(x + 5, y + 5, 2, 2, hi);
      for (let a = 0; a < 20; a++) {
        const t = (a / 20) * Math.PI * 2;
        pc.px(Math.round(x + 5.5 + Math.cos(t) * 5), Math.round(y + 5.5 + Math.sin(t) * 2.6), c);
      }
      pc.rect(x + 9, y + 2, 2, 2, hi);
      pc.px(x + 1, y + 8, c);
      break;
    case 'recall':
      // a circle that turns back on itself
      for (let a = 0; a < 18; a++) {
        const t = -0.6 + (a / 18) * Math.PI * 1.6;
        pc.px(Math.round(x + 5.5 + Math.cos(t) * 4.5), Math.round(y + 5.5 + Math.sin(t) * 4.5), c);
      }
      pc.px(x + 9, y + 1, hi);
      pc.px(x + 10, y + 2, hi);
      pc.px(x + 8, y + 2, hi);
      pc.px(x + 9, y + 3, hi);
      pc.rect(x + 5, y + 5, 2, 2, hi);
      break;
  }
}

export function buildProps(): Sheet {
  const p = new Packer();

  for (let v = 0; v < 2; v++) {
    p.add(`bramble${v}`, 18, 22, (pc) => {
      // tangled stems
      for (let i = 0; i < 7; i++) {
        const x0 = 2 + hash2(i, v, 1) * 14;
        const x1 = 2 + hash2(i, v, 2) * 14;
        pc.line(x0, 21, x1, 3 + hash2(i, v, 3) * 6, i % 2 ? 0x3a2a3a : 0x4b3242);
      }
      for (let i = 0; i < 14; i++) {
        const lx = 1 + Math.floor(hash2(i, v, 4) * 16);
        const ly = 4 + Math.floor(hash2(i, v, 5) * 16);
        pc.rect(lx, ly, 2, 2, hash2(i, v, 6) < 0.5 ? PAL.leafDeep : 0x4d3a5e);
        if (hash2(i, v, 7) < 0.4) pc.px(lx + 2, ly - 1, PAL.flowerCream); // thorn
      }
      pc.px(8, 6, PAL.flowerPink);
      pc.px(13, 10, PAL.flowerPink);
    });
  }

  p.add('boulder', 18, 18, (pc) => {
    pc.ball(9, 10, 8, 7.5, PAL.rockTop, PAL.rockFront, PAL.rockLight);
    pc.line(6, 8, 9, 12, PAL.rockDark);
    pc.line(9, 12, 8, 15, PAL.rockDark);
    pc.rect(5, 3, 6, 2, PAL.moss);
    pc.px(6, 2, PAL.leafLight);
  });

  for (const on of [false, true]) {
    p.add(on ? 'plateOn' : 'plate', 16, 14, (pc) => {
      pc.ellipse(8, 7, 7.5, 6, PAL.stoneDeep);
      pc.ellipse(8, 6.5, 6.5, 5, on ? mix(PAL.stone, PAL.pulse, 0.3) : PAL.stone);
      pc.ellipse(8, 6, 5, 3.5, on ? PAL.stoneLight : PAL.stone);
      const g = on ? PAL.pulse : PAL.stoneDark;
      pc.rect(7, 4, 2, 4, g);
      pc.rect(5, 5, 6, 2, g);
      if (on) pc.px(8, 5, PAL.white);
    });
  }

  for (let f = 0; f < 3; f++) {
    p.add(`gateRift${f}`, 16, 26, (pc) => {
      for (let y = 0; y < 24; y++) {
        for (let x = 1; x < 15; x++) {
          const v = hash2(x, Math.floor((y + f * 3) / 3), 9);
          if (v < 0.35) continue;
          const c = v > 0.9 ? PAL.riftGlow : v > 0.7 ? PAL.riftLight : PAL.rift;
          pc.px(x, y + 1, c, 210);
        }
      }
      pc.rect(0, 22, 16, 3, PAL.riftDeep);
    });
  }
  for (let f = 0; f < 3; f++) {
    p.add(`gateVines${f}`, 16, 24, (pc) => {
      for (let i = 0; i < 4; i++) {
        const bx = 2 + i * 4;
        for (let y = 23; y > 2 + (i % 2) * 3; y--) {
          const x = bx + Math.round(Math.sin(y * 0.5 + i + f * 0.6) * 1.5);
          pc.px(x, y, i % 2 ? PAL.leafDark : PAL.leafDeep);
          pc.px(x + 1, y, PAL.leafDeep);
          if (y % 5 === i % 5) pc.px(x + 2, y, PAL.flowerCream);
          if (y % 7 === 0) pc.rect(x - 1, y, 2, 2, PAL.leafLight);
        }
      }
    });
  }

  p.add('shrine', 28, 34, (pc) => {
    // pedestal
    pc.rect(4, 24, 20, 8, PAL.stoneDark);
    pc.rect(5, 22, 18, 3, PAL.stone);
    pc.rect(5, 22, 18, 1, PAL.stoneLight);
    pc.rect(8, 26, 12, 2, PAL.stoneDeep);
    // arch
    for (let a = 0; a <= 20; a++) {
      const t = Math.PI * (a / 20);
      const x = 14 - Math.cos(t) * 11;
      const y = 22 - Math.sin(t) * 19;
      pc.rect(Math.round(x) - 1, Math.round(y), 3, 2, a % 4 === 0 ? PAL.stoneLight : PAL.stone);
    }
    pc.px(14, 2, PAL.mirror);
    pc.rect(13, 3, 3, 1, PAL.riftLight);
    pc.rect(2, 20, 3, 4, PAL.moss);
  });
  p.add('crystal', 10, 14, (pc) => {
    for (let y = 0; y < 14; y++) {
      const w = y < 7 ? y / 2 : (13 - y) / 2;
      for (let x = Math.round(5 - w); x <= Math.round(4 + w); x++) pc.px(x, y, x < 5 ? PAL.riftGlow : PAL.mirror);
    }
    pc.px(4, 4, PAL.white);
  });

  for (const lit of [false, true]) {
    p.add(lit ? 'lanternOn' : 'lantern', 12, 26, (pc) => {
      pc.rect(4, 12, 4, 13, PAL.stone);
      pc.rect(4, 12, 1, 13, PAL.stoneLight);
      pc.rect(7, 12, 1, 13, PAL.stoneDark);
      pc.rect(2, 23, 8, 3, PAL.stoneDark);
      pc.rect(2, 3, 8, 9, PAL.brassDark);
      pc.rect(3, 4, 6, 7, lit ? PAL.emberHot : 0x2c3a40);
      if (lit) {
        pc.rect(4, 5, 4, 5, PAL.white);
        pc.px(5, 6, PAL.emberHot);
      }
      pc.rect(1, 2, 10, 2, PAL.brass);
      pc.rect(5, 0, 2, 2, PAL.brass);
    });
  }

  p.add('sign', 16, 16, (pc) => {
    pc.rect(2, 1, 12, 13, PAL.stone);
    pc.rect(2, 1, 12, 1, PAL.stoneLight);
    pc.rect(2, 13, 12, 2, PAL.stoneDark);
    for (let i = 0; i < 4; i++) pc.rect(4, 4 + i * 2, 4 + ((i * 5) % 5), 1, PAL.stoneDeep);
    pc.rect(1, 12, 3, 3, PAL.moss);
  });

  for (const id of ALL_ECHOES) {
    p.add(`orb_${id}`, 16, 16, (pc) => {
      pc.ellipse(8, 8, 7.5, 7.5, mix(echoCol[id], PAL.ink, 0.55));
      pc.ellipse(8, 8, 6.2, 6.2, mix(echoCol[id], PAL.ink, 0.3));
      drawGlyph(pc, id, 2, 2);
    });
  }
  p.add('mote', 8, 8, (pc) => {
    pc.ellipse(4, 4, 3, 3, PAL.grassTip);
    pc.px(3, 3, PAL.white);
  });

  p.add('riftCrack', 44, 24, (pc) => {
    // jagged tear in the ground
    const pts: [number, number][] = [
      [2, 14],
      [9, 11],
      [14, 15],
      [21, 9],
      [27, 13],
      [33, 8],
      [41, 12],
    ];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      for (let k = 0; k <= 12; k++) {
        const x = x0 + ((x1 - x0) * k) / 12;
        const y = y0 + ((y1 - y0) * k) / 12;
        pc.rect(Math.round(x), Math.round(y) - 1, 2, 3, PAL.riftVoid);
        pc.px(Math.round(x), Math.round(y), PAL.rift);
      }
    }
    for (let i = 0; i < 9; i++) pc.px(4 + i * 4, 10 + ((i * 7) % 6), PAL.riftGlow);
  });

  return p.build(256);
}
