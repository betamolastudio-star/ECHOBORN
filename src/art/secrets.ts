/**
 * Phase 7 sprites: everything the secrets, the decor and the Lost Relics need, drawn in
 * code with the master palette (same outline and light from the upper left as every
 * other sheet). Packed into the 'secrets' texture.
 */
import { hash2 } from '../core/math.ts';
import { PAL } from './palette.ts';
import { mix, type Col, type PC } from './pc.ts';
import { Packer, type Sheet } from './props.ts';
import { canopyBall } from './world.ts';

/**
 * A patch of forest canopy that hides a secret place until you stand inside it: the same
 * three leaf clumps per tile as the baked forest (src/art/world.ts), over a solid floor.
 */
function canopyPatch(pc: PC, w: number, h: number, seed: number): void {
  pc.rect(6, 10, w - 12, h - 16, PAL.forestDeep);
  for (let ty = 0; ty * 16 < h; ty++)
    for (let tx = 0; tx * 16 < w; tx++)
      for (let i = 0; i < 3; i++) {
        const bx = tx * 16 + 3 + hash2(tx + seed * 31, ty, 40 + i) * 10;
        const by = ty * 16 + 10 + hash2(tx + seed * 31, ty, 50 + i) * 10;
        if (bx < 6 || bx > w - 6 || by > h - 4) continue;
        canopyBall(pc, bx, by, 7 + hash2(tx + seed * 31, ty, 60 + i) * 3, true);
      }
}

const WOOD = 0x8a5a3a;
const WOOD_L = 0xa8744e;
const WOOD_D = 0x5e3c26;
const PAPER = 0xe9dcb4;
const PAPER_D = 0xc9b88c;
const INK = 0x3a2e40;
const CHALK = 0xe8e2d0;

/** A bevelled stone block (light top-left, shade bottom-right). */
function block(pc: PC, x: number, y: number, w: number, h: number, base: Col = PAL.stone): void {
  pc.rect(x, y, w, h, base);
  pc.rect(x, y, w, 1, mix(base, PAL.white, 0.25));
  pc.rect(x, y, 1, h, mix(base, PAL.white, 0.15));
  pc.rect(x, y + h - 1, w, 1, mix(base, PAL.outline, 0.35));
  pc.rect(x + w - 1, y, 1, h, mix(base, PAL.outline, 0.25));
}

function plank(pc: PC, x: number, y: number, w: number, h: number): void {
  pc.rect(x, y, w, h, WOOD);
  pc.rect(x, y, w, 1, WOOD_L);
  pc.rect(x, y + h - 1, w, 1, WOOD_D);
}

function crystalShape(pc: PC, cx: number, top: number, h: number, light: Col, base: Col, deep: Col): void {
  for (let y = 0; y < h; y++) {
    const half = y < h * 0.45 ? (y / (h * 0.45)) * 3 : 3 - ((y - h * 0.45) / (h * 0.55)) * 1.4;
    for (let x = Math.round(-half); x <= Math.round(half); x++) pc.px(cx + x, top + y, x < 0 ? light : x > 0 ? deep : base);
  }
  pc.px(cx - 1, top + 2, PAL.white);
}

function notches(pc: PC, x: number, y: number, n: number, c: Col = CHALK): void {
  for (let i = 0; i < n; i++) pc.rect(x + i * 2, y, 1, 3, c);
}

function mushroom(pc: PC, h: number): void {
  const H = 4 + h * 2;
  const top = 16 - H;
  pc.rect(3, top + 4, 3, H - 4, 0xe8e2d0);
  pc.rect(5, top + 4, 1, H - 4, 0xc8bca8);
  pc.ellipse(4.5, top + 3, 4, 3, 0x7a52d6);
  pc.ellipse(4.5, top + 2.4, 3.2, 2, 0xa98cff);
  pc.px(3, top + 2, PAL.riftGlow);
  pc.px(6, top + 3, PAL.riftGlow);
  pc.px(2, top + 4, 0x5a3aa6);
  pc.px(7, top + 4, 0x5a3aa6);
}

function relicIcon(p: Packer, id: string, draw: (pc: PC) => void): void {
  p.add(`r_${id}`, 14, 14, (pc) => {
    pc.ellipse(7, 12, 5, 1.4, PAL.outline, 60);
    draw(pc);
  });
}

export function buildSecrets(): Sheet {
  const p = new Packer();

  // ================================================================ Whispering Grove
  p.add('giantTree', 72, 92, (pc) => {
    // a vast old trunk with a split between its roots
    pc.ellipse(36, 88, 30, 4, PAL.outline, 70);
    for (let y = 40; y < 88; y++) {
      const w = 15 + Math.max(0, (y - 70) * 0.9);
      pc.rect(Math.round(36 - w), y, Math.round(w * 2), 1, y % 5 === 0 ? PAL.trunkDark : PAL.trunk);
    }
    for (let y = 44; y < 88; y += 3) pc.rect(25 + ((y * 7) % 9), y, 2, 2, PAL.trunkDark);
    pc.rect(46, 44, 4, 44, PAL.trunkDark);
    pc.rect(24, 44, 2, 40, mix(PAL.trunk, PAL.white, 0.15));
    // roots
    for (const [x0, dir] of [[20, -1], [52, 1], [30, -1], [44, 1]] as [number, number][]) for (let i = 0; i < 9; i++) pc.rect(x0 + dir * i * 1.4, 82 + Math.floor(i / 3), 3, 2, i % 2 ? PAL.trunkDark : PAL.trunk);
    // the slit: a narrow dark opening at the base
    pc.rect(34, 70, 5, 18, 0x1c1410);
    pc.rect(35, 66, 3, 4, 0x1c1410);
    pc.rect(33, 72, 1, 14, PAL.trunkDark);
    pc.px(36, 74, 0x3a2a1a);
    // moss and a carved notch
    pc.rect(22, 60, 3, 5, PAL.moss);
    pc.rect(48, 52, 2, 6, PAL.moss);
    pc.rect(40, 56, 3, 1, PAL.trunkDark);
    // the crown
    for (const [x, y, r] of [
      [36, 26, 26],
      [16, 34, 14],
      [56, 34, 14],
      [26, 14, 14],
      [46, 14, 14],
      [36, 8, 10],
    ] as [number, number, number][]) {
      pc.ellipse(x, y, r, r * 0.8, PAL.leafDeep);
      pc.ellipse(x - 2, y - 2, r - 3, (r - 3) * 0.8, PAL.leafDark);
      pc.ellipse(x - 4, y - 4, r - 7, (r - 7) * 0.8, PAL.leaf);
    }
    for (let i = 0; i < 28; i++) pc.px(10 + ((i * 37) % 52), 4 + ((i * 23) % 40), i % 3 ? PAL.leafLight : PAL.leafShine);
  });
  p.add('hollowDark', 24, 10, (pc) => pc.ellipse(12, 5, 11, 4, 0x140e0a, 160));
  p.add('hollowLight', 24, 10, (pc) => {
    pc.ellipse(12, 5, 11, 4, 0x6a3a1a, 120);
    pc.ellipse(12, 5, 7, 2.5, PAL.emberHot, 70);
  });
  p.add('hollowGlow', 2, 2, () => {});
  for (const lit of [false, true])
    p.add(lit ? 'lanternOldOn' : 'lanternOld', 12, 18, (pc) => {
      pc.rect(4, 15, 4, 2, PAL.brassDark);
      pc.rect(2, 5, 8, 10, PAL.brassDark);
      pc.rect(3, 6, 6, 8, lit ? PAL.emberHot : 0x2c2a30);
      if (lit) pc.rect(5, 8, 2, 4, PAL.white);
      else pc.rect(4, 7, 1, 5, 0x4a4650);
      pc.rect(1, 4, 10, 1, PAL.brass);
      pc.rect(5, 1, 2, 3, PAL.brass);
      pc.px(5, 0, PAL.brassDark);
    });
  p.add('diary', 10, 8, (pc) => {
    pc.rect(1, 1, 8, 6, 0x6a3a3a);
    pc.rect(2, 2, 6, 4, PAPER);
    pc.rect(5, 2, 1, 4, PAPER_D);
    pc.rect(3, 3, 2, 1, INK);
  });
  p.add('diary2', 10, 8, (pc) => {
    pc.rect(1, 1, 8, 6, 0x3a5a6a);
    pc.rect(2, 2, 6, 4, PAPER);
    pc.rect(5, 2, 1, 4, PAPER_D);
    pc.rect(6, 3, 2, 1, INK);
  });
  p.add('drawing', 12, 9, (pc) => {
    pc.rect(1, 1, 10, 7, PAPER);
    pc.rect(3, 2, 1, 4, 0xd0603a);
    pc.rect(2, 2, 3, 1, 0xf2c14e);
    pc.rect(7, 3, 3, 4, 0x3f8a52);
    pc.rect(8, 5, 1, 2, 0x6e4b33);
  });
  for (const open of [false, true])
    p.add(open ? 'chestOpen' : 'chest', 14, 12, (pc) => {
      pc.rect(1, 5, 12, 6, WOOD);
      pc.rect(1, 5, 12, 1, WOOD_L);
      pc.rect(6, 6, 2, 3, PAL.brass);
      if (open) pc.rect(1, 1, 12, 4, WOOD_D);
      else {
        pc.rect(1, 2, 12, 3, WOOD_L);
        pc.rect(1, 2, 12, 1, mix(WOOD_L, PAL.white, 0.2));
      }
    });
  p.add('wallRoots', 16, 22, (pc) => {
    for (let i = 0; i < 9; i++) {
      const x = 1 + ((i * 5) % 14);
      pc.line(x, 2 + (i % 3), 15 - x, 21, i % 2 ? 0x8a6a40 : 0x6e5030);
    }
    for (let i = 0; i < 12; i++) pc.px((i * 7) % 16, 4 + ((i * 11) % 16), 0xb89a60);
  });
  p.add('stump', 18, 14, (pc) => {
    pc.ellipse(9, 12, 8, 2, PAL.outline, 70);
    pc.rect(2, 5, 14, 7, PAL.trunk);
    pc.ellipse(9, 5, 7, 2.5, 0xb08a5a);
    pc.ellipse(9, 5, 4, 1.4, 0x8a6a40);
    for (let i = 0; i < 5; i++) pc.rect(4 + i * 2, 11 - i, 1, 1 + i, CHALK);
  });
  for (let h = 1; h <= 5; h++) p.add(`mush${h}`, 9, 16, (pc) => mushroom(pc, h));
  p.add('glowShroom', 9, 9, (pc) => {
    pc.rect(3, 4, 2, 4, 0xe8e2d0);
    pc.ellipse(4, 3, 3.5, 2.2, 0x4ab0c0);
    pc.px(3, 2, 0xc8f2fb);
    pc.rect(7, 6, 1, 2, 0xe8e2d0);
    pc.ellipse(7, 5.5, 1.6, 1, 0x4ab0c0);
  });
  p.add('pondStone', 16, 12, (pc) => {
    block(pc, 1, 2, 14, 9, PAL.stoneDark);
    pc.rect(3, 4, 7, 1, PAL.stoneDeep);
    pc.rect(3, 6, 9, 1, PAL.stoneDeep);
    pc.rect(1, 9, 4, 2, PAL.moss);
  });
  p.add('carving', 16, 14, (pc) => {
    block(pc, 1, 1, 14, 12, PAL.rockFront);
    pc.line(4, 4, 11, 4, PAL.rockDark);
    pc.line(4, 7, 9, 7, PAL.rockDark);
    pc.line(4, 10, 12, 10, PAL.rockDark);
  });
  p.add('pack', 12, 11, (pc) => {
    pc.rect(2, 2, 8, 8, 0x7a5a3a);
    pc.rect(2, 2, 8, 2, 0x9a7a4a);
    pc.rect(5, 4, 2, 2, PAL.brass);
    pc.rect(1, 6, 1, 4, 0x5a3a2a);
  });
  for (const [k, n] of [['stoneA', 1], ['stoneB', 2], ['stoneC', 3]] as [string, number][])
    p.add(k, 12, 22, (pc) => {
      pc.ellipse(6, 20, 5, 1.6, PAL.outline, 70);
      for (let y = 1; y < 20; y++) {
        const w = 4 - Math.max(0, (6 - y) * 0.5);
        pc.rect(Math.round(6 - w), y, Math.round(w * 2), 1, y < 4 ? PAL.stoneLight : PAL.stone);
      }
      pc.rect(8, 4, 1, 15, PAL.stoneDark);
      // a carved stroke of the star: each stone holds a different angle
      if (n === 1) pc.line(3, 12, 8, 7, PAL.riftLight);
      if (n === 2) pc.line(6, 6, 6, 13, PAL.riftLight);
      if (n === 3) pc.line(3, 7, 8, 12, PAL.riftLight);
      pc.rect(2, 16, 3, 3, PAL.moss);
    });
  p.add('wallSlab', 16, 22, (pc) => {
    block(pc, 0, 2, 16, 20, PAL.stoneDark);
    pc.line(4, 6, 12, 6, PAL.stoneDeep);
    pc.line(8, 8, 8, 18, PAL.stoneDeep);
    pc.rect(6, 10, 4, 4, mix(PAL.rift, PAL.stoneDark, 0.6));
  });
  p.add('engraving', 18, 16, (pc) => {
    block(pc, 0, 0, 18, 15, PAL.rockFront);
    // eight points of a star, a ninth outlined and empty
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 - Math.PI / 2;
      const x = Math.round(9 + Math.cos(a) * 5);
      const y = Math.round(7 + Math.sin(a) * 5);
      if (i === 8) {
        pc.px(x, y - 1, PAL.riftLight);
        pc.px(x - 1, y, PAL.riftLight);
        pc.px(x + 1, y, PAL.riftLight);
      } else {
        pc.line(9, 7, x, y, PAL.rockDark);
        pc.px(x, y, PAL.riftGlow);
      }
    }
  });
  p.add('chime', 10, 20, (pc) => {
    pc.rect(4, 0, 2, 20, PAL.trunkDark);
    pc.rect(1, 2, 8, 1, PAL.trunk);
    for (let i = 0; i < 3; i++) pc.rect(2 + i * 2, 3, 1, 6 + i * 2, PAL.brass);
  });
  p.add('bellflower', 12, 14, (pc) => {
    pc.rect(5, 6, 1, 8, PAL.grassDark);
    pc.ellipse(6, 5, 4, 3, 0x9f8ad8);
    pc.rect(3, 6, 6, 2, 0x7a62b8);
    pc.px(6, 8, PAL.flowerHeart);
  });
  p.add('acorns', 12, 7, (pc) => {
    for (const [x, y] of [[2, 3], [5, 4], [8, 3], [4, 1], [7, 1]] as [number, number][]) {
      pc.ellipse(x + 1, y + 1.5, 1.5, 1.5, 0xa8744e);
      pc.rect(x, y, 3, 1, 0x6e4b33);
    }
  });
  p.add('post', 10, 18, (pc) => {
    pc.rect(4, 6, 2, 12, WOOD_D);
    plank(pc, 0, 2, 10, 5);
    pc.rect(2, 4, 5, 1, INK);
  });
  p.add('devBoard', 30, 20, (pc) => {
    pc.rect(1, 1, 28, 15, 0xf0f0e8);
    pc.rect(1, 1, 28, 1, 0xffffff);
    pc.rect(0, 0, 30, 1, PAL.stoneDark);
    pc.rect(4, 16, 2, 4, PAL.stoneDark);
    pc.rect(24, 16, 2, 4, PAL.stoneDark);
    pc.rect(3, 4, 8, 1, 0x3a5ad0);
    pc.rect(3, 7, 12, 1, INK);
    pc.rect(3, 10, 6, 1, 0xd03a3a);
    pc.rect(17, 4, 9, 6, 0xf2e06a);
    pc.rect(18, 12, 8, 1, INK);
  });
  p.add('devDesk', 24, 14, (pc) => {
    plank(pc, 0, 2, 24, 5);
    pc.rect(1, 7, 2, 7, WOOD_D);
    pc.rect(21, 7, 2, 7, WOOD_D);
    pc.rect(14, 3, 6, 3, PAPER);
  });
  p.add('devMug', 6, 6, (pc) => {
    pc.rect(1, 1, 4, 5, 0xd0603a);
    pc.rect(1, 1, 4, 1, 0x3a2620);
    pc.px(5, 3, 0xd0603a);
  });
  p.add('devSketch', 9, 7, (pc) => {
    pc.rect(0, 0, 9, 7, PAPER);
    pc.rect(3, 1, 3, 3, PAL.skin);
    pc.rect(3, 4, 3, 1, PAL.scarf);
    pc.rect(3, 5, 3, 2, PAL.cloak);
  });
  p.add('devCrystal', 10, 18, (pc) => crystalShape(pc, 5, 1, 16, 0xe8f6ff, 0x9fe8ff, 0x4a8ab0));
  p.add('devJar', 8, 11, (pc) => {
    pc.rect(1, 2, 6, 8, 0x9fd0e0, 120);
    pc.rect(1, 1, 6, 1, PAL.brassDark);
    pc.px(3, 5, 0xd8f08a);
    pc.px(5, 7, 0xd8f08a);
    pc.px(2, 8, 0xd8f08a);
  });
  p.add('devCalendar', 10, 12, (pc) => {
    pc.rect(0, 0, 10, 12, PAPER);
    pc.rect(0, 0, 10, 2, 0xd03a3a);
    for (let i = 0; i < 7; i++) pc.px(1 + (i % 4) * 2, 4 + Math.floor(i / 4) * 3, INK);
    pc.px(7, 7, 0xd03a3a);
  });
  p.add('devGift', 10, 10, (pc) => {
    pc.rect(1, 3, 8, 6, 0x5a8ad0);
    pc.rect(4, 3, 2, 6, PAL.gold);
    pc.rect(1, 5, 8, 1, PAL.gold);
    pc.rect(3, 1, 4, 2, PAL.gold);
  });
  p.add('tallyStone', 14, 13, (pc) => {
    block(pc, 1, 1, 12, 11, PAL.stone);
    for (let i = 0; i < 5; i++) pc.rect(3 + i * 2, 4, 1, 5, PAL.stoneDeep);
    pc.line(2, 8, 12, 4, PAL.stoneDeep);
  });
  for (let n = 1; n <= 4; n++)
    p.add(`note${n}`, 12, 18, (pc) => {
      const col = [0x9fe8ff, 0xc7a4ff, 0xffb3d9, 0xe8cf7e][n - 1];
      crystalShape(pc, 6, 0, 13, mix(col, PAL.white, 0.5), col, mix(col, PAL.outline, 0.4));
      block(pc, 2, 13, 8, 4, PAL.stoneDark);
      notches(pc, 6 - n, 14, n);
    });
  p.add('roots', 26, 10, (pc) => {
    pc.line(0, 6, 25, 3, PAL.trunkDark);
    pc.line(2, 8, 22, 7, PAL.trunk);
    pc.line(5, 2, 18, 9, PAL.trunkDark);
  });
  p.add('ruinStone', 16, 11, (pc) => {
    block(pc, 1, 2, 9, 8, PAL.stone);
    block(pc, 9, 5, 6, 5, PAL.stoneDark);
    pc.rect(2, 8, 4, 2, PAL.moss);
  });
  p.add('carvedRock', 16, 13, (pc) => {
    block(pc, 1, 1, 14, 11, PAL.rockFront);
    pc.ellipse(8, 6, 3, 3, PAL.rockDark);
    pc.ellipse(8, 6, 1.5, 1.5, PAL.rockFront);
  });
  p.add('bud', 7, 7, (pc) => {
    pc.rect(3, 3, 1, 4, PAL.grassDark);
    pc.ellipse(3.5, 2.5, 1.6, 2, 0x6a5aa0);
  });
  p.add('bloom', 9, 9, (pc) => {
    pc.rect(4, 5, 1, 4, PAL.grassDark);
    for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) pc.ellipse(4.5 + dx, 3.5 + dy, 1.6, 1.6, 0xc7a4ff);
    pc.px(4, 3, PAL.white);
  });
  p.add('tent', 42, 28, (pc) => {
    pc.ellipse(21, 26, 19, 2, PAL.outline, 60);
    for (let y = 2; y < 25; y++) {
      const w = (y / 25) * 18;
      pc.rect(Math.round(21 - w), y, Math.round(w * 2), 1, y % 6 === 0 ? 0x9a8a6a : 0xb8a880);
    }
    pc.line(21, 2, 21, 25, 0x7a6a4a);
    // torn flap and the dark inside
    pc.rect(16, 15, 8, 10, 0x2a2620);
    pc.line(24, 14, 30, 25, 0x8a7a5a);
    pc.rect(20, 0, 2, 3, WOOD_D);
  });
  p.add('firepit', 16, 10, (pc) => {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      pc.rect(Math.round(8 + Math.cos(a) * 6), Math.round(5 + Math.sin(a) * 3), 2, 2, PAL.stoneDark);
    }
    pc.ellipse(8, 5, 3, 1.5, 0x3a3030);
    pc.line(6, 4, 10, 6, 0x4a3020);
  });
  p.add('prints', 14, 8, (pc) => {
    for (let i = 0; i < 4; i++) pc.ellipse(2 + i * 3.5, 2 + (i % 2) * 3, 1, 1.5, 0x4a3a28, 140);
  });
  p.add('flatStone', 16, 10, (pc) => {
    pc.ellipse(8, 5, 7, 4, PAL.stone);
    pc.ellipse(7, 4, 5, 2.6, PAL.stoneLight);
    // an eye carved in it
    pc.ellipse(8, 5, 3, 1.4, PAL.stoneDeep);
    pc.px(8, 5, PAL.riftLight);
  });
  p.add('sleeperBed', 74, 20, (pc) => {
    pc.ellipse(37, 12, 34, 7, PAL.outline, 70);
    pc.ellipse(37, 11, 30, 5, 0x4a7a3c, 160);
  });
  for (let f = 0; f < 4; f++)
    p.add(`sleeper${f}`, 66, 40, (pc) => {
      // a vast mossy creature, curled up. f: 0/1 breathing, 2 awake, 3 sneezing
      const b = f === 1 ? 1 : 0;
      pc.ellipse(33, 24 - b, 30, 14 + b, 0x5a7a4a);
      pc.ellipse(31, 21 - b, 26, 10 + b, 0x6a9c58);
      pc.ellipse(28, 17 - b, 16, 5, 0x8fcf5a);
      for (let i = 0; i < 14; i++) pc.px(10 + ((i * 29) % 46), 12 + ((i * 13) % 18), i % 2 ? PAL.leafShine : 0x4a6a3a);
      // the head
      pc.ellipse(56, 28, 9, 7, 0x6a9c58);
      pc.ellipse(58, 31, 5, 3, 0x8a7a5a);
      if (f === 2) {
        pc.rect(53, 25, 2, 2, PAL.ink);
        pc.rect(59, 25, 2, 2, PAL.ink);
        pc.px(53, 25, PAL.white);
        pc.px(59, 25, PAL.white);
      } else if (f === 3) {
        pc.rect(52, 26, 3, 1, PAL.ink);
        pc.rect(58, 26, 3, 1, PAL.ink);
        pc.ellipse(60, 32, 3, 2, 0x3a2020);
      } else {
        pc.rect(52, 26, 3, 1, PAL.ink);
        pc.rect(58, 26, 3, 1, PAL.ink);
      }
      // a leaf on its nose
      pc.rect(60, 21, 3, 2, PAL.leafLight);
      pc.ellipse(10, 30, 6, 4, 0x5a7a4a);
    });
  p.add('reeds', 10, 14, (pc) => {
    for (let i = 0; i < 4; i++) pc.rect(1 + i * 2, 2 + (i % 2) * 3, 1, 12 - (i % 2) * 3, i % 2 ? PAL.grassDark : PAL.grass);
    pc.rect(2, 1, 1, 3, 0x7a5a3a);
    pc.rect(6, 3, 1, 3, 0x7a5a3a);
  });

  // ================================================================ Shattered Crossing
  p.add('gears', 18, 18, (pc) => {
    block(pc, 1, 9, 16, 8, PAL.stoneDark);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      pc.rect(Math.round(9 + Math.cos(a) * 6), Math.round(8 + Math.sin(a) * 6), 2, 2, PAL.brassDark);
    }
    pc.ellipse(9, 8, 5, 5, PAL.brass);
    pc.ellipse(9, 8, 2, 2, PAL.brassDark);
    pc.ellipse(4, 12, 2.5, 2.5, PAL.brassDark);
  });
  p.add('wallBrick', 16, 22, (pc) => {
    for (let y = 2; y < 22; y += 4) for (let x = (y / 4) % 2 ? -4 : 0; x < 16; x += 8) block(pc, Math.max(0, x), y, Math.min(8, 16 - Math.max(0, x)), 4, x % 16 ? PAL.stone : PAL.stoneDark);
    pc.rect(6, 10, 4, 6, 0x2a2040);
  });
  p.add('scorePage', 12, 9, (pc) => {
    pc.rect(0, 0, 12, 9, PAPER);
    for (let i = 0; i < 4; i++) pc.rect(1, 1 + i * 2, 10, 1, PAPER_D);
    pc.px(3, 2, INK);
    pc.px(6, 4, INK);
    pc.px(8, 6, INK);
    pc.rect(1, 7, 10, 1, 0x9a8a6a);
  });
  p.add('armor', 18, 28, (pc) => {
    pc.ellipse(9, 26, 7, 2, PAL.outline, 60);
    pc.rect(5, 18, 3, 8, PAL.stoneDark);
    pc.rect(10, 18, 3, 8, PAL.stoneDark);
    pc.rect(4, 8, 10, 11, 0x8a96a0);
    pc.rect(4, 8, 10, 1, 0xc0c7c6);
    pc.rect(12, 8, 2, 11, 0x5a646e);
    pc.rect(2, 9, 2, 8, 0x737d84);
    pc.rect(14, 9, 2, 8, 0x5a646e);
    pc.ellipse(9, 4, 4, 4, 0x8a96a0);
    pc.rect(7, 4, 4, 1, 0x1a1a24);
    // the crest: a lantern over a bridge
    pc.rect(7, 12, 4, 1, PAL.blink);
    pc.rect(8, 10, 2, 2, PAL.gold);
  });
  for (const open of [false, true])
    p.add(open ? 'statueOpen' : 'statue', 22, 34, (pc) => {
      block(pc, 3, 26, 16, 7, PAL.stoneDark);
      pc.rect(8, 10, 6, 16, PAL.stone);
      pc.rect(8, 10, 1, 16, PAL.stoneLight);
      pc.ellipse(11, 6, 3.5, 4, PAL.stone);
      // one arm raised (broken), one held out: a fist or an open palm
      pc.rect(4, 8, 4, 2, PAL.stone);
      pc.rect(14, 14, 5, 2, PAL.stone);
      if (open) {
        pc.rect(18, 12, 3, 1, PAL.stoneLight);
        pc.rect(18, 13, 3, 3, PAL.stone);
      } else pc.rect(18, 13, 3, 3, PAL.stoneDark);
      pc.line(10, 20, 13, 24, PAL.stoneDeep);
    });
  p.add('tablet', 16, 14, (pc) => {
    block(pc, 1, 1, 14, 12, PAL.stone);
    for (let i = 0; i < 4; i++) pc.rect(3, 3 + i * 2, 8 + ((i * 3) % 3), 1, PAL.stoneDeep);
    pc.rect(11, 10, 3, 2, 0x5f9a86);
  });
  for (const lit of [false, true])
    p.add(lit ? 'lampCrystalOn' : 'lampCrystal', 8, 11, (pc) => crystalShape(pc, 4, 0, 10, lit ? 0xffffff : 0x8a7ab0, lit ? PAL.orbit : 0x5a4a80, lit ? 0x4a8ab0 : 0x3a2e5a));
  for (const lit of [false, true])
    p.add(lit ? 'brazierOn' : 'brazier', 12, 16, (pc) => {
      pc.rect(2, 7, 8, 3, PAL.stoneDark);
      pc.rect(1, 6, 10, 1, PAL.stone);
      pc.rect(5, 10, 2, 5, PAL.stoneDark);
      pc.rect(3, 15, 6, 1, PAL.stoneDeep);
      if (lit) {
        pc.ellipse(6, 4, 3, 3.5, PAL.ember);
        pc.ellipse(6, 4.5, 1.6, 2, PAL.emberHot);
        pc.px(6, 1, PAL.white);
      } else pc.rect(3, 6, 6, 1, 0x3a3030);
    });
  p.add('tools', 16, 14, (pc) => {
    plank(pc, 0, 9, 16, 4);
    pc.rect(3, 3, 1, 7, WOOD_D);
    pc.rect(2, 2, 3, 2, PAL.stoneDark);
    pc.ellipse(11, 6, 3, 3, 0x9a7a4a);
    pc.ellipse(11, 6, 1.5, 1.5, WOOD_D);
  });
  p.add('spyglass', 18, 14, (pc) => {
    block(pc, 1, 8, 16, 5, PAL.stone);
    pc.rect(7, 3, 2, 6, PAL.brassDark);
    pc.rect(4, 2, 10, 2, PAL.brass);
    pc.px(13, 2, PAL.white);
  });
  p.add('mirror', 18, 28, (pc) => {
    pc.ellipse(9, 26, 7, 1.6, PAL.outline, 60);
    pc.rect(2, 1, 14, 24, PAL.brassDark);
    pc.rect(3, 2, 12, 22, 0x9ab8c8);
    pc.rect(4, 3, 10, 20, 0x7a98b0);
    pc.line(5, 5, 9, 1 + 8, 0xc8e0ec);
    pc.rect(1, 0, 16, 2, PAL.brass);
    pc.rect(6, 24, 6, 3, PAL.brassDark);
  });
  p.add('clockTower', 38, 52, (pc) => {
    block(pc, 3, 6, 32, 44, PAL.stone);
    for (let y = 10; y < 50; y += 6) pc.rect(4, y, 30, 1, PAL.stoneDark);
    pc.rect(0, 2, 38, 5, PAL.stoneDark);
    pc.rect(0, 2, 38, 1, PAL.stoneLight);
    // the face
    pc.ellipse(19, 18, 12, 12, PAL.brassDark);
    pc.ellipse(19, 18, 10.5, 10.5, 0xe8e0c8);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      pc.px(Math.round(19 + Math.cos(a) * 9), Math.round(18 + Math.sin(a) * 9), INK);
    }
    pc.line(4, 34, 9, 44, PAL.stoneDeep);
    pc.line(30, 30, 33, 40, PAL.stoneDeep);
    pc.rect(14, 40, 10, 10, 0x2a2040);
  });
  p.add('clockHands', 4, 4, (pc) => pc.rect(1, 1, 2, 2, INK));
  p.add('clockSmall', 16, 16, (pc) => {
    pc.ellipse(8, 8, 7, 7, PAL.brassDark);
    pc.ellipse(8, 8, 5.6, 5.6, 0xe8e0c8);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      pc.px(Math.round(8 + Math.cos(a) * 4.5), Math.round(8 + Math.sin(a) * 4.5), INK);
    }
  });
  p.add('window', 18, 14, (pc) => {
    block(pc, 0, 0, 18, 14, PAL.stoneDark);
    pc.rect(3, 2, 12, 10, 0x6a4ad0);
    pc.rect(3, 2, 12, 3, 0xb8a8ff);
    pc.rect(8, 2, 2, 10, PAL.stoneDark);
  });
  p.add('table', 36, 18, (pc) => {
    pc.ellipse(18, 16, 16, 2, PAL.outline, 60);
    pc.rect(2, 3, 32, 7, WOOD);
    pc.rect(2, 3, 32, 1, WOOD_L);
    pc.rect(4, 4, 28, 4, 0xe8e2d0);
    pc.rect(4, 10, 2, 7, WOOD_D);
    pc.rect(30, 10, 2, 7, WOOD_D);
  });
  p.add('tableCrystal', 8, 11, (pc) => crystalShape(pc, 4, 0, 10, PAL.riftGlow, PAL.mirror, PAL.rift));
  p.add('chair', 10, 14, (pc) => {
    pc.rect(1, 0, 2, 13, WOOD_D);
    plank(pc, 1, 6, 8, 2);
    pc.rect(7, 8, 1, 5, WOOD_D);
    pc.rect(2, 1, 1, 5, WOOD);
  });
  p.add('plate', 8, 4, (pc) => {
    pc.ellipse(4, 2, 3.5, 1.5, 0xe8f0f6);
    pc.ellipse(4, 2, 2, 0.8, 0xc8d8e6);
  });
  p.add('cup', 6, 6, (pc) => {
    pc.rect(1, 1, 4, 4, 0x4a7ad0);
    pc.rect(1, 1, 4, 1, 0x8ab0f0);
    pc.px(5, 2, 0x4a7ad0);
    pc.px(1, 1, 0xe8e2d0);
  });
  for (let f = 0; f < 2; f++)
    p.add(`doorLoop${f}`, 14, 22, (pc) => {
      pc.rect(0, 0, 14, 2, PAL.stoneDark);
      if (f === 0) plank(pc, 2, 2, 10, 20);
      else {
        pc.rect(2, 2, 10, 20, 0x1a1428);
        plank(pc, 9, 2, 4, 20);
      }
    });
  p.add('ringMark', 46, 32, (pc) => {
    pc.ellipse(23, 16, 21, 14, PAL.stoneDeep, 120);
    pc.ellipse(23, 16, 19, 12.5, mix(PAL.stone, PAL.rift, 0.15), 110);
    pc.ellipse(23, 16, 4, 3, PAL.riftLight, 140);
  });
  for (let n = 1; n <= 3; n++) p.add(`tally${n}`, 12, 6, (pc) => notches(pc, 6 - n, 1, n));
  for (const lit of [false, true])
    p.add(lit ? 'oldLanternOn' : 'oldLantern', 10, 20, (pc) => {
      pc.rect(4, 8, 2, 12, PAL.stoneDark);
      pc.rect(1, 2, 8, 7, PAL.brassDark);
      pc.rect(2, 3, 6, 5, lit ? PAL.emberHot : 0x2c2a30);
      pc.rect(1, 1, 8, 1, PAL.brass);
    });
  p.add('scorch', 24, 12, (pc) => {
    pc.ellipse(12, 6, 11, 5, 0x1a1414, 90);
    pc.ellipse(12, 6, 6, 3, 0x1a1414, 120);
    pc.line(2, 2, 20, 10, 0x1a1414, 120);
  });
  p.add('brokenStatue', 18, 26, (pc) => {
    block(pc, 2, 18, 14, 7, PAL.stoneDark);
    pc.rect(6, 6, 6, 12, PAL.stone);
    pc.line(6, 6, 12, 9, PAL.stoneDeep);
    block(pc, 12, 20, 5, 4, PAL.stone);
  });
  p.add('walledDoor', 16, 24, (pc) => {
    block(pc, 0, 0, 16, 24, PAL.stoneDark);
    pc.rect(3, 3, 10, 21, 0x3a2e5a);
    for (let y = 4; y < 24; y += 4) pc.rect(3, y, 10, 1, PAL.stoneDeep);
    pc.rect(6, 6, 4, 2, PAL.riftLight);
  });
  p.add('chalk', 16, 10, (pc) => {
    pc.line(1, 8, 5, 2, CHALK);
    pc.line(5, 2, 9, 8, CHALK);
    pc.ellipse(12, 4, 2, 2, CHALK);
    pc.px(12, 7, CHALK);
    pc.line(10, 9, 14, 9, CHALK);
  });
  p.add('puddle', 22, 9, (pc) => {
    pc.ellipse(11, 4.5, 10, 3.6, 0x2a4a6a, 170);
    pc.ellipse(9, 3.5, 6, 1.6, 0x6a8ab0, 150);
  });

  // ================================================================ Hollow Refuge
  p.add('houseShell', 114, 88, (pc) => {
    // a roofless cottage seen from the south: back wall, side walls, a low front wall with a door
    const W = 114;
    block(pc, 0, 2, W, 18, PAL.stone);
    for (let x = 4; x < W; x += 10) pc.rect(x, 4 + ((x / 10) % 2) * 6, 1, 6, PAL.stoneDark);
    pc.rect(0, 0, W, 3, WOOD_D);
    // a window in the back wall
    pc.rect(48, 6, 16, 10, 0x2a2440);
    pc.rect(48, 6, 16, 3, 0x4a4470);
    pc.rect(55, 6, 2, 10, WOOD_D);
    // side walls
    block(pc, 0, 18, 10, 60, PAL.stoneDark);
    block(pc, W - 10, 18, 10, 60, PAL.stoneDark);
    // the low front wall, a gap for the door (tiles 3..5 and 7..9 of the house)
    block(pc, 0, 74, 42, 12, PAL.stone);
    block(pc, 64, 74, 50, 12, PAL.stone);
    pc.rect(42, 82, 22, 4, WOOD_D);
    // shelves along the back wall
    plank(pc, 12, 24, 36, 3);
    plank(pc, 66, 24, 36, 3);
  });
  p.add('sealDoor', 18, 40, (pc) => {
    block(pc, 0, 0, 18, 40, 0x2a2240);
    pc.rect(0, 0, 18, 2, 0x4a3a7a);
    for (let y = 4; y < 40; y += 6) pc.rect(1, y, 16, 1, 0x1a1430);
  });
  p.add('chamberGlow', 2, 2, () => {});
  const houseItem = (k: string, draw: (pc: PC) => void) => p.add(k, 14, 14, draw);
  houseItem('hTwoLanterns', (pc) => {
    for (const x of [2, 8]) {
      pc.rect(x, 4, 4, 6, PAL.brassDark);
      pc.rect(x + 1, 5, 2, 4, PAL.emberHot);
      pc.rect(x, 3, 4, 1, PAL.brass);
    }
  });
  houseItem('hNamePlank', (pc) => {
    plank(pc, 1, 5, 12, 5);
    pc.rect(3, 7, 2, 1, INK);
    pc.rect(6, 7, 1, 1, INK);
    pc.rect(8, 7, 3, 1, INK);
  });
  houseItem('hBell', (pc) => {
    pc.rect(6, 1, 2, 2, PAL.brassDark);
    for (let y = 3; y < 11; y++) pc.rect(7 - Math.floor((y - 1) / 2), y, Math.floor((y - 1) / 2) * 2 + 1, 1, y < 5 ? PAL.brass : 0xc0903a);
    pc.rect(6, 11, 2, 2, PAL.brassDark);
  });
  houseItem('hScore', (pc) => {
    pc.rect(2, 2, 10, 10, PAPER);
    for (let i = 0; i < 4; i++) pc.rect(3, 4 + i * 2, 8, 1, PAPER_D);
    pc.px(5, 5, INK);
    pc.px(8, 7, INK);
  });
  houseItem('hScarfHook', (pc) => {
    pc.rect(6, 1, 2, 3, PAL.brassDark);
    pc.rect(4, 4, 6, 3, PAL.scarf);
    pc.rect(4, 7, 2, 6, PAL.scarfDark);
    pc.rect(8, 7, 2, 4, PAL.scarf);
  });
  houseItem('hHeartShard', (pc) => crystalShape(pc, 7, 2, 11, PAL.riftGlow, 0xb89cff, PAL.rift));
  houseItem('hToyShelf', (pc) => {
    plank(pc, 1, 10, 12, 3);
    pc.rect(3, 5, 3, 5, WOOD_L);
    pc.rect(4, 6, 1, 3, PAL.emberHot);
    pc.ellipse(10, 8, 2, 2, 0xd0603a);
  });
  houseItem('hCups', (pc) => {
    for (const x of [2, 8]) {
      pc.rect(x, 6, 4, 5, 0x4a7ad0);
      pc.rect(x, 6, 4, 1, 0x8ab0f0);
    }
  });
  for (const open of [false, true])
    p.add(open ? 'deskOpen' : 'desk', 24, 16, (pc) => {
      plank(pc, 0, 2, 24, 4);
      pc.rect(1, 6, 22, 8, WOOD_D);
      pc.rect(2, 7, 9, 5, WOOD);
      pc.rect(13, 7, 9, 5, open ? 0x2a1a10 : WOOD);
      pc.rect(17, 9, 2, 1, PAL.brass);
      pc.rect(3, 3, 6, 2, PAPER);
      pc.rect(14, 1, 2, 2, PAL.brass);
    });
  p.add('scoreStone', 16, 12, (pc) => {
    block(pc, 1, 1, 14, 10, PAL.stone);
    for (const [i, h] of [1, 2, 3, 4, 3, 2].entries()) pc.rect(3 + i * 2, 9 - h * 1.5, 1, 1, PAL.riftDeep);
  });
  for (let n = 1; n <= 4; n++)
    p.add(`organKey${n}`, 12, 12, (pc) => {
      const col = [0x9fe8ff, 0xc7a4ff, 0xffb3d9, 0xe8cf7e][n - 1];
      block(pc, 1, 2, 10, 9, PAL.stoneDark);
      pc.rect(3, 3, 6, 4, col);
      pc.rect(3, 3, 6, 1, mix(col, PAL.white, 0.5));
      notches(pc, 6 - n, 8, n);
    });
  p.add('ancientRes', 40, 40, (pc) => {
    block(pc, 6, 30, 28, 9, 0x3a2e5a);
    // a great ring, cracked, one of nine sockets empty
    pc.ellipse(20, 17, 15, 15, PAL.brassDark);
    pc.ellipse(20, 17, 12, 12, 0x1a1430);
    pc.ellipse(20, 17, 6, 6, PAL.riftDeep);
    pc.ellipse(20, 17, 3, 3, PAL.riftLight);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 - Math.PI / 2;
      pc.rect(Math.round(19 + Math.cos(a) * 13.5), Math.round(16 + Math.sin(a) * 13.5), 2, 2, i === 8 ? 0x0a0814 : PAL.riftGlow);
    }
    pc.line(26, 6, 30, 14, 0x0a0814);
  });
  p.add('books', 16, 12, (pc) => {
    for (let i = 0; i < 4; i++) pc.rect(1, 8 - i * 2, 12 - i, 2, [0x8a3a3a, 0x3a5a8a, 0x5a7a3a, 0x8a6a3a][i]);
    pc.rect(11, 2, 4, 9, PAPER);
  });
  p.add('mapBoard', 24, 18, (pc) => {
    plank(pc, 0, 0, 24, 14);
    pc.rect(2, 2, 20, 10, PAPER);
    pc.line(4, 9, 10, 4, 0x3f8a52);
    pc.line(10, 4, 18, 7, 0x7a52d6);
    pc.px(18, 7, 0xd03a3a);
    pc.rect(3, 14, 2, 4, WOOD_D);
    pc.rect(19, 14, 2, 4, WOOD_D);
  });
  p.add('tea', 14, 8, (pc) => {
    for (const x of [1, 5, 9]) {
      pc.rect(x, 3, 3, 4, 0xe8e2d0);
      pc.rect(x, 3, 3, 1, 0x8a5a3a);
    }
  });
  p.add('toolRack', 20, 16, (pc) => {
    plank(pc, 0, 1, 20, 3);
    pc.rect(1, 4, 2, 12, WOOD_D);
    pc.rect(17, 4, 2, 12, WOOD_D);
    pc.rect(4, 4, 1, 8, PAL.stoneDark);
    pc.rect(3, 11, 3, 2, PAL.stoneDark);
    pc.rect(8, 4, 1, 7, WOOD_D);
    pc.rect(7, 4, 3, 2, PAL.stoneLight);
    pc.rect(13, 4, 1, 1, PAL.brass);
  });
  p.add('letters', 12, 9, (pc) => {
    pc.rect(1, 3, 9, 5, PAPER);
    pc.rect(2, 1, 9, 5, mix(PAPER, PAL.white, 0.3));
    pc.line(2, 1, 6, 4, PAPER_D);
    pc.line(10, 1, 6, 4, PAPER_D);
  });
  p.add('photoPost', 12, 20, (pc) => {
    pc.rect(5, 9, 2, 11, WOOD_D);
    pc.rect(1, 1, 10, 9, WOOD);
    pc.rect(2, 2, 4, 7, 0xb8b0a0);
    pc.line(6, 2, 6, 8, 0x5a5048);
    pc.rect(3, 6, 2, 1, 0x6a6058);
  });
  p.add('figures', 16, 12, (pc) => {
    plank(pc, 0, 8, 16, 3);
    pc.rect(2, 4, 2, 4, 0x8a96a0);
    pc.rect(6, 3, 3, 5, 0xc7a4ff);
    pc.ellipse(12, 5, 2.5, 2, 0x7a52d6);
    pc.rect(12, 6, 1, 2, 0xe8e2d0);
  });
  p.add('lyraCrystal', 8, 14, (pc) => crystalShape(pc, 4, 0, 13, PAL.riftGlow, 0xb89cff, PAL.rift));
  p.add('device', 14, 12, (pc) => {
    block(pc, 1, 4, 12, 7, WOOD);
    pc.rect(3, 2, 8, 3, PAL.brassDark);
    pc.rect(5, 6, 4, 3, PAL.brass);
    pc.px(11, 3, PAL.ember);
  });
  for (const fig of [false, true])
    p.add(fig ? 'easelFig' : 'easel', 16, 24, (pc) => {
      pc.line(3, 23, 7, 1, WOOD_D);
      pc.line(12, 23, 8, 1, WOOD_D);
      pc.rect(1, 3, 14, 12, PAPER);
      pc.rect(2, 4, 12, 10, 0x8ab0c8);
      pc.rect(2, 10, 12, 2, PAL.stoneDark);
      if (fig) {
        pc.rect(7, 6, 2, 4, PAL.stoneDeep);
        pc.rect(9, 5, 1, 2, PAL.emberHot);
      }
    });
  for (const lit of [false, true])
    p.add(lit ? 'saplingLit' : 'sapling', 12, 18, (pc) => {
      pc.rect(5, 6, 2, 11, PAL.trunk);
      pc.ellipse(6, 5, 5, 4, PAL.leaf);
      pc.ellipse(5, 4, 3, 2.5, PAL.leafLight);
      if (lit) {
        pc.rect(8, 9, 3, 4, PAL.brassDark);
        pc.rect(9, 10, 1, 2, PAL.emberHot);
      }
    });
  p.add('heartRing', 64, 30, (pc) => {
    pc.ellipse(32, 15, 30, 13, 0xc8a8ff, 70);
    pc.ellipse(32, 15, 26, 11, 0x000000, 0);
  });

  // ================================================================ bridges, critters
  p.add('plankTile', 16, 16, (pc) => {
    for (let y = 0; y < 16; y += 4) plank(pc, 0, y, 16, 4);
    pc.rect(2, 0, 1, 16, WOOD_D);
    pc.rect(13, 0, 1, 16, WOOD_D);
  });
  p.add('spanTile', 16, 16, (pc) => {
    for (let y = 0; y < 16; y += 8) for (let x = (y / 8) % 2 ? -6 : 0; x < 16; x += 12) block(pc, Math.max(0, x), y, Math.min(12, 16 - Math.max(0, x)), 8, 0xa89d8c);
  });
  for (let f = 0; f < 2; f++)
    p.add(`bird${f}`, 8, 6, (pc) => {
      pc.rect(3, 2, 2, 2, 0x3a3a48);
      if (f === 0) {
        pc.line(0, 0, 3, 2, 0x3a3a48);
        pc.line(7, 0, 4, 2, 0x3a3a48);
      } else {
        pc.line(0, 4, 3, 3, 0x3a3a48);
        pc.line(7, 4, 4, 3, 0x3a3a48);
      }
    });
  for (let f = 0; f < 2; f++)
    p.add(`rabbit${f}`, 12, 9, (pc) => {
      pc.ellipse(5, 6, 4, 2.5, 0xb8a890);
      pc.ellipse(9, 4, 2, 2, 0xb8a890);
      pc.rect(9, 0, 1, 3, 0xb8a890);
      pc.rect(10, 0 + f, 1, 3, 0xc8b8a0);
      pc.px(10, 4, PAL.ink);
      pc.rect(1, 7 - f, 2, 1, 0xe8e2d0);
    });
  p.add('deer', 18, 20, (pc) => {
    const c = 0x1a2a2a;
    pc.ellipse(8, 11, 6, 3, c);
    pc.rect(3, 13, 1, 6, c);
    pc.rect(6, 13, 1, 6, c);
    pc.rect(10, 13, 1, 6, c);
    pc.rect(12, 13, 1, 6, c);
    pc.rect(13, 5, 2, 6, c);
    pc.ellipse(15, 5, 2.5, 1.6, c);
    pc.line(14, 3, 12, 0, c);
    pc.line(15, 3, 17, 0, c);
  });
  for (let f = 0; f < 2; f++)
    p.add(`fx_butterfly${f}`, 7, 5, (pc) => {
      pc.rect(3, 1, 1, 3, 0x6a6a7a);
      if (f === 0) {
        pc.rect(0, 0, 3, 2, 0xffffff);
        pc.rect(4, 0, 3, 2, 0xffffff);
        pc.rect(1, 2, 2, 2, 0xe8e8f0);
        pc.rect(4, 2, 2, 2, 0xe8e8f0);
      } else {
        pc.rect(2, 0, 1, 3, 0xffffff);
        pc.rect(4, 0, 1, 3, 0xffffff);
      }
    });
  for (let f = 0; f < 2; f++)
    p.add(`cat${f}`, 14, 9, (pc) => {
      const c = 0x4a4048;
      pc.ellipse(6, 5, 4.5, 2.4, c);
      pc.ellipse(11, 3.5, 2.2, 2, c);
      pc.px(10, 1, c);
      pc.px(12, 1, c);
      pc.px(11, 3, 0xf2c14e);
      pc.line(1, 4, 0, 1 + f, c);
      pc.rect(3 + f, 7, 1, 2, c);
      pc.rect(8 - f, 7, 1, 2, c);
    });

  // ================================================================ canopy covers
  p.add('fx_coverWorkshop', 128, 124, (pc) => canopyPatch(pc, 128, 124, 1));
  p.add('fx_coverChamber', 116, 176, (pc) => canopyPatch(pc, 116, 176, 2));
  p.add('fx_coverPassage', 84, 78, (pc) => canopyPatch(pc, 84, 78, 3));
  // (fx_ prefix: the packer skips their outline, so they melt into the baked forest)

  // ================================================================ secret walls drawn per tile
  // (the seal is the decor 'sealDoor'; roots, slab and brick have their own frames above)

  // ================================================================ Phase 7, second wave
  // the Unburnt Letter: the bridge watch's notice board, charred on one side, and its ash
  p.add('noticeBoard', 18, 22, (pc) => {
    pc.ellipse(9, 21, 7, 1.5, PAL.outline, 60);
    pc.rect(3, 9, 2, 12, WOOD_D);
    pc.rect(13, 9, 2, 12, WOOD_D);
    plank(pc, 0, 1, 18, 4);
    plank(pc, 0, 5, 18, 4);
    pc.rect(0, 9, 18, 1, WOOD_D);
    pc.rect(11, 1, 7, 8, 0x3a2c26, 200);
    for (let i = 0; i < 12; i++) pc.px(9 + ((i * 5) % 9), 1 + ((i * 3) % 8), 0x221a18);
    pc.rect(2, 2, 4, 3, PAPER_D);
    pc.rect(7, 3, 3, 4, PAPER_D);
    pc.px(3, 3, INK);
    pc.px(8, 4, INK);
    pc.px(5, 4, 0x2a2020);
    pc.px(9, 6, 0x2a2020);
  });
  p.add('ashes', 16, 8, (pc) => {
    // pale ash on dark stone, with a curled corner of paper that never quite burned
    pc.ellipse(8, 5, 7, 2.6, 0x6a6460);
    pc.ellipse(8, 4.5, 5, 1.8, 0x9a928a);
    for (const [x, y] of [[4, 4], [7, 3], [10, 4], [12, 5], [6, 5]] as [number, number][]) pc.px(x, y, 0xd8d0c4);
    pc.rect(9, 2, 3, 2, PAPER_D);
    pc.px(11, 2, 0x5a4030);
    pc.px(5, 4, 0xffa860);
  });
  p.add('letterPage', 12, 10, (pc) => {
    pc.rect(1, 1, 10, 8, PAPER);
    pc.rect(1, 1, 10, 1, 0xf6eccc);
    for (let i = 0; i < 3; i++) pc.rect(2, 3 + i * 2, 7 - (i % 2) * 2, 1, INK);
    pc.px(10, 8, 0x5a4030);
    pc.px(1, 8, 0x5a4030);
  });
  p.add('letterKept', 10, 9, (pc) => {
    pc.rect(1, 3, 8, 6, PAPER);
    pc.rect(1, 3, 8, 1, 0xf6eccc);
    pc.rect(2, 5, 5, 1, INK);
    pc.rect(2, 7, 4, 1, INK);
    crystalShape(pc, 6, 0, 5, 0xffffff, 0x9fe8ff, 0x4a8ab0);
  });
  // the Chorus Crystal: eight grooves round its base, one per voice, and a ninth left smooth
  p.add('chorusCrystal', 18, 30, (pc) => {
    pc.ellipse(9, 28, 7, 2, PAL.outline, 70);
    block(pc, 3, 22, 12, 6, PAL.stoneDark);
    for (let i = 0; i < 9; i++) pc.px(4 + i, 24, i === 8 ? PAL.stoneDark : i % 2 ? PAL.stoneDeep : PAL.stoneLight);
    crystalShape(pc, 5, 11, 12, 0xe8e4ff, 0xb0a8d8, 0x6a6098);
    crystalShape(pc, 13, 13, 10, 0xe8e4ff, 0xb0a8d8, 0x6a6098);
    crystalShape(pc, 9, 2, 21, 0xf2f0ff, 0xc8c0e8, 0x7a70a8);
  });
  // the Twin Bells (a red ribbon once they have called everyone home)
  for (const lit of [false, true])
    p.add(lit ? 'signalBellOn' : 'signalBell', 14, 26, (pc) => {
      pc.ellipse(7, 24, 5, 1.5, PAL.outline, 60);
      pc.rect(6, 4, 2, 21, WOOD_D);
      pc.rect(2, 3, 10, 2, WOOD);
      pc.rect(2, 3, 10, 1, WOOD_L);
      pc.rect(4, 6, 6, 1, PAL.brassDark);
      pc.ellipse(7, 9, 3, 3, PAL.brass);
      pc.rect(3, 10, 8, 2, PAL.brass);
      pc.rect(3, 12, 8, 1, PAL.brassDark);
      pc.px(5, 8, 0xfff0b0);
      pc.px(7, 13, PAL.brassDark);
      if (lit) {
        pc.rect(8, 5, 2, 1, 0xd84a5a);
        pc.rect(9, 6, 1, 4, 0xd84a5a);
        pc.rect(10, 7, 1, 3, 0xb83a4a);
      }
    });
  p.add('plaque', 12, 9, (pc) => {
    block(pc, 0, 1, 12, 7, PAL.stoneDark);
    pc.rect(2, 5, 8, 1, PAL.stoneDeep);
    pc.ellipse(3.5, 3, 1, 1, PAL.brass);
    pc.ellipse(8.5, 3, 1, 1, PAL.brass);
  });
  // the Stilled Stones, and the hiding place they lead to
  p.add('stepStone', 14, 9, (pc) => {
    pc.ellipse(7, 6, 6.5, 2.6, PAL.stoneDeep);
    pc.ellipse(7, 4.6, 6, 2.6, PAL.stone);
    pc.ellipse(6, 4, 4, 1.4, PAL.stoneLight);
    pc.px(10, 5, PAL.moss);
    pc.px(3, 5, PAL.moss);
  });
  p.add('hideSign', 12, 14, (pc) => {
    pc.rect(5, 6, 2, 8, WOOD_D);
    plank(pc, 0, 1, 12, 6);
    pc.rect(2, 3, 2, 2, CHALK);
    pc.rect(5, 3, 1, 2, CHALK);
    pc.rect(7, 2, 3, 3, CHALK);
    pc.rect(8, 3, 1, 1, WOOD);
  });
  p.add('tin', 10, 7, (pc) => {
    pc.rect(1, 2, 8, 5, 0x7a8a9a);
    pc.rect(1, 1, 8, 2, 0x9aaaba);
    pc.rect(1, 1, 8, 1, 0xc0ccd8);
    pc.rect(4, 3, 2, 1, 0xd84a5a);
  });
  // counting to ten, the way hide-and-seek starts
  p.add('chalkCount', 17, 7, (pc) => {
    for (const ox of [0, 9]) {
      for (let i = 0; i < 4; i++) pc.rect(ox + 1 + i * 2, 1, 1, 5, CHALK);
      pc.line(ox, 5, ox + 7, 1, CHALK);
    }
  });

  // ================================================================ Lost Relics
  relicIcon(p, 'relic:toy.lantern', (pc) => {
    pc.rect(4, 4, 6, 7, WOOD_L);
    pc.rect(5, 5, 4, 5, PAL.emberHot);
    pc.rect(3, 3, 8, 1, WOOD_D);
    pc.rect(6, 1, 2, 2, WOOD_D);
  });
  relicIcon(p, 'relic:glass.bell', (pc) => {
    for (let y = 3; y < 10; y++) pc.rect(7 - Math.floor((y - 1) / 2), y, Math.floor((y - 1) / 2) * 2 + 1, 1, y < 5 ? 0xe8f6ff : 0x9fd0e0);
    pc.rect(6, 1, 2, 2, PAL.brass);
    pc.px(7, 10, PAL.white);
  });
  relicIcon(p, 'relic:compass', (pc) => {
    pc.ellipse(7, 7, 5, 5, PAL.brassDark);
    pc.ellipse(7, 7, 4, 4, 0xe8e0c8);
    pc.line(7, 7, 10, 4, 0xd03a3a);
    pc.line(7, 7, 4, 10, INK);
  });
  relicIcon(p, 'relic:nine.coin', (pc) => {
    pc.ellipse(7, 7, 5, 5, 0xc0903a);
    pc.ellipse(7, 7, 4, 4, PAL.gold);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      if (i !== 8) pc.px(Math.round(7 + Math.cos(a) * 5), Math.round(7 + Math.sin(a) * 5), 0x6a4a1a);
    }
    pc.px(6, 6, PAL.white);
  });
  relicIcon(p, 'relic:moon.ring', (pc) => {
    pc.ellipse(7, 7, 5, 5, 0xc8f2fb);
    pc.ellipse(7, 7, 3, 3, 0x000000, 0);
    pc.ellipse(7, 7, 3, 3, 0x2a4a6a);
    pc.px(4, 5, PAL.white);
  });
  relicIcon(p, 'relic:chipped.cup', (pc) => {
    pc.rect(3, 4, 7, 7, 0x4a7ad0);
    pc.rect(3, 4, 7, 1, 0x8ab0f0);
    pc.rect(10, 6, 2, 3, 0x4a7ad0);
    pc.px(5, 4, 0x1a2a35);
  });
  relicIcon(p, 'relic:pocket.watch', (pc) => {
    pc.ellipse(7, 8, 5, 5, PAL.brass);
    pc.ellipse(7, 8, 4, 4, 0xe8e0c8);
    pc.line(7, 8, 7, 5, INK);
    pc.line(7, 8, 6, 5, INK);
    pc.rect(6, 1, 2, 2, PAL.brassDark);
  });
  relicIcon(p, 'relic:bridge.whistle', (pc) => {
    pc.rect(2, 6, 9, 3, PAL.brass);
    pc.rect(2, 6, 9, 1, 0xfff0a0);
    pc.rect(9, 5, 3, 5, PAL.brassDark);
    pc.px(4, 7, INK);
  });
  relicIcon(p, 'relic:torn.photo', (pc) => {
    pc.rect(2, 2, 8, 10, 0xb8b0a0);
    pc.rect(3, 3, 6, 6, 0x8a8478);
    pc.line(10, 2, 9, 12, 0x5a5048);
    pc.line(3, 7, 8, 6, 0x5a5048);
  });
  relicIcon(p, 'relic:figurine', (pc) => {
    pc.rect(5, 5, 4, 6, 0x8a96a0);
    pc.ellipse(7, 3.5, 2, 2, 0x8a96a0);
    pc.rect(9, 4, 2, 3, PAL.emberHot);
    pc.rect(4, 11, 6, 1, WOOD_D);
  });
  relicIcon(p, 'relic:unsent.letter', (pc) => {
    pc.rect(2, 3, 10, 7, PAPER);
    pc.line(2, 3, 7, 7, PAPER_D);
    pc.line(11, 3, 7, 7, PAPER_D);
    pc.rect(6, 7, 2, 2, 0xd03a3a);
  });
  relicIcon(p, 'relic:blueprint', (pc) => {
    pc.rect(1, 2, 12, 9, 0x3a5ad0);
    pc.ellipse(7, 6.5, 3, 3, 0xc8e0ff);
    pc.ellipse(7, 6.5, 2, 2, 0x3a5ad0);
    pc.line(2, 10, 12, 10, 0xc8e0ff);
  });
  relicIcon(p, 'relic:ninth.chord', (pc) => {
    crystalShape(pc, 7, 1, 11, 0xffffff, PAL.riftLight, 0x2a2240);
    pc.px(7, 6, 0x0a0814);
  });

  return p.build(512);
}
