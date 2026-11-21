import { hash2 } from '../core/math.ts';
import { PAL } from './palette.ts';
import { mix, PC, type Col } from './pc.ts';
import { Packer, type Sheet } from './props.ts';

/**
 * The Hollow Refuge: buildings seen in 2.5D (a big roof plane over a short front wall),
 * the fractured Heart Crystal, the Archivist's gate, training dummies and villagers.
 * Drawn once at boot like every other sprite in the game.
 */

interface RoofPal {
  base: Col;
  dark: Col;
  light: Col;
  ridge: Col;
}

const ROOF_RED: RoofPal = { base: 0xb4583c, dark: 0x8a3d2e, light: 0xd77a52, ridge: 0xe8a070 };
const ROOF_SLATE: RoofPal = { base: 0x4e6a8c, dark: 0x384d6a, light: 0x6d8db0, ridge: 0x9fbbd6 };
const ROOF_MOSS: RoofPal = { base: 0x5d7f4a, dark: 0x445f38, light: 0x7ea463, ridge: 0xa8c98a };
const ROOF_PLUM: RoofPal = { base: 0x6a4a8a, dark: 0x4c3468, light: 0x8a6bb0, ridge: 0xc0a8e0 };

const PLASTER = 0xeadfc4;
const PLASTER_SHADE = 0xcfc0a0;
const BEAM = 0x6e4b33;
const BEAM_DARK = 0x4a3223;
const GLASS = 0xffd36e;
const GLASS_HOT = 0xfff0b0;

/** Roof plane: shingle rows, a ridge, light from the upper left, eaves shadow below. */
function roof(pc: PC, x: number, y: number, w: number, h: number, p: RoofPal, seed: number): void {
  for (let j = 0; j < h; j++) {
    const row = Math.floor(j / 3);
    const inRow = j % 3;
    for (let i = 0; i < w; i++) {
      const seam = (i + (row % 2) * 3) % 6 === 0;
      const t = i / w;
      let c = t > 0.62 ? p.dark : t < 0.2 ? p.light : p.base;
      if (inRow === 2) c = mix(c, p.dark, 0.55);
      if (seam && inRow < 2) c = mix(c, p.dark, 0.35);
      if (hash2(i + x, j + y, seed) < 0.04) c = mix(c, PAL.moss, 0.5);
      pc.px(x + i, y + j, c);
    }
  }
  pc.rect(x, y, w, 2, p.ridge);
  pc.rect(x, y + 2, w, 1, p.light);
  pc.rect(x, y + h, w, 1, p.dark);
}

function window_(pc: PC, x: number, y: number, w: number, h: number): void {
  pc.rect(x - 1, y - 1, w + 2, h + 2, BEAM_DARK);
  pc.rect(x, y, w, h, GLASS);
  pc.rect(x, y, Math.max(1, Math.floor(w / 2) - 1), Math.max(1, Math.floor(h / 2)), GLASS_HOT);
  pc.rect(x + Math.floor(w / 2), y, 1, h, BEAM_DARK);
  pc.rect(x, y + Math.floor(h / 2), w, 1, BEAM_DARK);
  pc.rect(x - 1, y + h + 1, w + 2, 1, PAL.stoneLight);
}

function door(pc: PC, x: number, y: number, w: number, h: number): void {
  pc.rect(x - 1, y - 1, w + 2, h + 1, BEAM_DARK);
  pc.rect(x, y, w, h, 0x7a4a2a);
  for (let i = 1; i < w; i += 3) pc.rect(x + i, y + 1, 1, h - 1, 0x5e3a20);
  pc.rect(x, y, w, 1, 0x9a6438);
  pc.px(x + w - 2, y + Math.floor(h / 2), PAL.brass);
  pc.rect(x - 2, y + h, w + 4, 2, PAL.stone);
  pc.rect(x - 2, y + h, w + 4, 1, PAL.stoneLight);
}

function foundation(pc: PC, x: number, y: number, w: number): void {
  pc.rect(x, y, w, 3, PAL.stoneDark);
  for (let i = 0; i < w; i += 5) pc.rect(x + i, y, 4, 2, i % 10 ? PAL.stone : PAL.stoneLight);
}

function plasterWall(pc: PC, x: number, y: number, w: number, h: number): void {
  pc.rect(x, y, w, h, PLASTER);
  pc.rect(x + Math.floor(w * 0.65), y, w - Math.floor(w * 0.65), h, PLASTER_SHADE);
  // timber frame
  pc.rect(x, y, 2, h, BEAM);
  pc.rect(x + w - 2, y, 2, h, BEAM_DARK);
  pc.rect(x, y, w, 2, BEAM_DARK);
  for (let i = 12; i < w - 6; i += 14) pc.rect(x + i, y, 2, h, i > w * 0.6 ? BEAM_DARK : BEAM);
}

function stoneWall(pc: PC, x: number, y: number, w: number, h: number, seed: number): void {
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const row = Math.floor(j / 4);
      const mortar = j % 4 === 3 || (i + (row % 2) * 4) % 8 === 0;
      let c: Col = mortar ? PAL.stoneDeep : hash2(i + x, row, seed) < 0.3 ? PAL.stoneLight : PAL.stone;
      if (i > w * 0.65 && !mortar) c = mix(c, PAL.stoneDark, 0.45);
      pc.px(x + i, y + j, c);
    }
  pc.rect(x, y, w, 2, PAL.stoneDark);
}

function eaveShadow(pc: PC, x: number, y: number, w: number): void {
  pc.rect(x, y, w, 2, 0x000000, 70);
}

function chimney(pc: PC, x: number, y: number): void {
  pc.rect(x, y, 6, 9, PAL.stoneDark);
  pc.rect(x, y, 6, 2, PAL.stoneLight);
  pc.rect(x + 1, y + 3, 4, 1, PAL.stone);
  pc.rect(x + 1, y, 4, 1, 0x2a2228);
}

/** A cottage: plaster, timber frame, glowing windows. */
function cottage(pc: PC, w: number, h: number, rp: RoofPal, seed: number): void {
  const wallH = Math.floor(h * 0.42);
  const roofH = h - wallH - 3;
  plasterWall(pc, 3, roofH, w - 6, wallH);
  eaveShadow(pc, 3, roofH, w - 6);
  roof(pc, 0, 0, w, roofH, rp, seed);
  chimney(pc, w - 15, 2);
  door(pc, Math.floor(w / 2) - 4, h - wallH + 2, 8, wallH - 5);
  window_(pc, 9, roofH + 6, 7, 6);
  window_(pc, w - 16, roofH + 6, 7, 6);
  foundation(pc, 2, h - 3, w - 4);
  // flower box under the left window
  pc.rect(8, roofH + 14, 9, 2, BEAM);
  for (let i = 0; i < 4; i++) pc.px(9 + i * 2, roofH + 13, i % 2 ? PAL.flowerPink : PAL.flowerCream);
}

export function buildRefuge(): Sheet {
  const p = new Packer();

  p.add('cottageA', 52, 50, (pc) => cottage(pc, 52, 50, ROOF_RED, 1));
  p.add('cottageB', 52, 50, (pc) => cottage(pc, 52, 50, ROOF_MOSS, 2));
  p.add('cottageC', 46, 46, (pc) => cottage(pc, 46, 46, ROOF_SLATE, 3));

  // The Forge: stone, wide open front with the furnace glow, an anvil outside
  p.add('forge', 76, 62, (pc) => {
    const wallH = 26;
    const roofH = 62 - wallH - 3;
    stoneWall(pc, 3, roofH, 70, wallH, 11);
    eaveShadow(pc, 3, roofH, 70);
    roof(pc, 0, 0, 76, roofH, ROOF_SLATE, 12);
    chimney(pc, 56, 0);
    chimney(pc, 14, 4);
    // the open furnace mouth
    pc.rect(26, roofH + 6, 24, 18, 0x2a1a18);
    pc.ellipse(38, roofH + 18, 10, 6, PAL.emberDeep);
    pc.ellipse(38, roofH + 19, 7, 4, PAL.ember);
    pc.ellipse(38, roofH + 20, 4, 2, PAL.emberHot);
    pc.rect(25, roofH + 5, 26, 2, PAL.stoneLight);
    // tool rack
    pc.rect(8, roofH + 8, 12, 1, BEAM);
    for (let i = 0; i < 3; i++) pc.rect(9 + i * 4, roofH + 9, 1, 7, PAL.stoneDeep);
    window_(pc, 58, roofH + 8, 8, 6);
    foundation(pc, 2, 59, 72);
  });
  p.add('anvil', 18, 12, (pc) => {
    pc.rect(3, 2, 13, 4, PAL.stoneDeep);
    pc.rect(3, 2, 13, 1, PAL.stoneLight);
    pc.rect(1, 3, 3, 2, PAL.stoneDark);
    pc.rect(7, 6, 6, 3, PAL.stoneDark);
    pc.rect(5, 9, 10, 3, BEAM_DARK);
  });

  // The Memory Archive: tall stone library, plum roof, round window, banners
  p.add('archive', 84, 74, (pc) => {
    const wallH = 32;
    const roofH = 74 - wallH - 3;
    stoneWall(pc, 4, roofH, 76, wallH, 21);
    eaveShadow(pc, 4, roofH, 76);
    roof(pc, 0, 6, 84, roofH - 6, ROOF_PLUM, 22);
    // a small tower over the roof
    pc.rect(34, 0, 16, 14, PAL.stone);
    pc.rect(34, 0, 16, 2, PAL.stoneLight);
    pc.rect(46, 0, 4, 14, PAL.stoneDark);
    pc.ellipse(42, 7, 4, 4, PAL.riftLight);
    pc.ellipse(42, 7, 2, 2, PAL.riftGlow);
    // arched door
    pc.rect(36, roofH + 10, 12, 20, BEAM_DARK);
    pc.ellipse(42, roofH + 11, 6, 5, BEAM_DARK);
    pc.rect(37, roofH + 11, 10, 19, 0x6a3f24);
    pc.ellipse(42, roofH + 12, 5, 4, 0x6a3f24);
    pc.px(45, roofH + 21, PAL.brass);
    pc.rect(34, roofH + 30, 16, 2, PAL.stoneLight);
    // tall windows
    for (const wx of [12, 22, 58, 68]) window_(pc, wx, roofH + 9, 5, 12);
    // banners
    for (const bx of [29, 53]) {
      pc.rect(bx, roofH + 4, 3, 14, PAL.mirror);
      pc.rect(bx, roofH + 4, 1, 14, PAL.riftGlow);
      pc.px(bx + 1, roofH + 18, PAL.mirror);
    }
    foundation(pc, 3, 71, 78);
  });

  // The Expedition pavilion: an open roof on four posts over the map table
  p.add('pavilion', 70, 58, (pc) => {
    const roofH = 26;
    for (const px of [6, 62]) {
      pc.rect(px, roofH, 3, 28, BEAM);
      pc.rect(px + 2, roofH, 1, 28, BEAM_DARK);
    }
    roof(pc, 0, 0, 70, roofH, ROOF_RED, 31);
    // hanging lanterns
    for (const lx of [16, 52]) {
      pc.rect(lx, roofH + 1, 1, 4, BEAM_DARK);
      pc.rect(lx - 2, roofH + 5, 5, 5, PAL.brassDark);
      pc.rect(lx - 1, roofH + 6, 3, 3, GLASS_HOT);
    }
    // map table
    pc.rect(16, 38, 38, 12, BEAM);
    pc.rect(16, 38, 38, 2, 0x9a6438);
    pc.rect(18, 50, 3, 6, BEAM_DARK);
    pc.rect(49, 50, 3, 6, BEAM_DARK);
    pc.rect(19, 39, 32, 9, 0xe9d8a6);
    pc.rect(19, 39, 32, 1, 0xf6ecc0);
    // islands and routes on the map
    pc.ellipse(26, 43, 4, 2, PAL.grass);
    pc.ellipse(38, 45, 5, 2, PAL.stone);
    pc.ellipse(46, 42, 3, 2, PAL.riftLight);
    pc.line(26, 43, 38, 45, PAL.emberDeep);
    pc.line(38, 45, 46, 42, PAL.emberDeep);
    pc.px(46, 42, PAL.emberHot);
  });

  // The Heart Crystal: a cracked shard taller than the houses, held by old stone
  p.add('heart', 44, 70, (pc) => {
    // stone dais
    pc.ellipse(22, 62, 20, 7, PAL.stoneDark);
    pc.ellipse(22, 61, 19, 6, PAL.stone);
    pc.ellipse(22, 60, 15, 4, PAL.stoneLight);
    // the crystal body
    for (let y = 2; y < 58; y++) {
      const t = (y - 2) / 56;
      const half = t < 0.18 ? 2 + t * 50 : 11 - (t - 0.18) * 7;
      for (let x = Math.round(22 - half); x <= Math.round(21 + half); x++) {
        const facet = x < 22 - half * 0.3 ? PAL.riftGlow : x < 22 + half * 0.2 ? PAL.riftLight : PAL.rift;
        pc.px(x, y, facet);
      }
    }
    // the fracture through its middle: missing shards
    for (let y = 18; y < 46; y++) {
      const x = 22 + Math.round(Math.sin(y * 0.5) * 3);
      pc.px(x, y, PAL.riftVoid);
      pc.px(x + 1, y, PAL.riftDeep);
    }
    pc.rect(15, 30, 4, 3, PAL.riftVoid);
    pc.rect(27, 38, 3, 4, PAL.riftVoid);
    pc.px(17, 10, PAL.white);
    pc.px(18, 11, PAL.white);
    pc.rect(16, 12, 1, 4, PAL.white);
    // brass bands
    pc.rect(13, 50, 18, 2, PAL.brass);
    pc.rect(13, 51, 18, 1, PAL.brassDark);
  });
  // the shards it has recovered (drawn over the cracks as the story advances)
  p.add('heartMend', 44, 70, (pc) => {
    for (let y = 18; y < 46; y++) {
      const x = 22 + Math.round(Math.sin(y * 0.5) * 3);
      pc.px(x, y, PAL.riftGlow);
      pc.px(x + 1, y, PAL.riftLight);
    }
    pc.rect(15, 30, 4, 3, PAL.riftLight);
    pc.rect(27, 38, 3, 4, PAL.riftLight);
  });

  // The Archivist's gate: a black arch with three key sockets
  for (let k = 0; k <= 3; k++) {
    p.add(`gate${k}`, 60, 58, (pc) => {
      pc.rect(4, 14, 10, 42, PAL.stoneDark);
      pc.rect(46, 14, 10, 42, PAL.stoneDark);
      pc.rect(4, 14, 3, 42, PAL.stone);
      pc.rect(46, 14, 3, 42, PAL.stone);
      for (let a = 0; a <= 24; a++) {
        const t = Math.PI * (a / 24);
        const x = 30 - Math.cos(t) * 23;
        const y = 18 - Math.sin(t) * 15;
        pc.rect(Math.round(x) - 2, Math.round(y), 5, 4, a % 3 === 0 ? PAL.stoneLight : PAL.stone);
      }
      // the sealed void inside
      for (let y = 12; y < 56; y++)
        for (let x = 14; x < 46; x++) {
          const dx = (x - 30) / 16;
          const dy = (y - 22) / 14;
          if (y < 22 && dx * dx + dy * dy > 1) continue;
          pc.px(x, y, k >= 3 ? (hash2(x, y, 5) < 0.08 ? PAL.riftGlow : PAL.riftDeep) : hash2(x, y, 6) < 0.05 ? PAL.rift : PAL.riftVoid);
        }
      // key sockets: lit for every Memory Key
      for (let i = 0; i < 3; i++) {
        const sx = 22 + i * 8;
        pc.rect(sx - 2, 4 + (i === 1 ? -2 : 0), 5, 5, PAL.stoneDeep);
        pc.rect(sx - 1, 5 + (i === 1 ? -2 : 0), 3, 3, i < k ? PAL.gold : 0x2c2638);
        if (i < k) pc.px(sx - 1, 5 + (i === 1 ? -2 : 0), PAL.white);
      }
    });
  }

  // training dummies (two frames: idle, struck) and the moving / shielded variants
  for (const [key, cloth] of [
    ['dummy', 0xc8a46c],
    ['dummyMove', 0x7fd8ff],
    ['dummyShield', 0xe8cf7e],
  ] as const) {
    for (let f = 0; f < 2; f++) {
      p.add(`${key}${f}`, 16, 24, (pc) => {
        const lean = f === 1 ? 1 : 0;
        pc.rect(7, 12, 2, 12, BEAM_DARK);
        pc.rect(3 + lean, 9, 10, 2, BEAM);
        pc.ellipse(8 + lean, 13, 4, 5, cloth);
        pc.ellipse(7 + lean, 12, 2, 3, mix(cloth, PAL.white, 0.35));
        pc.ellipse(8 + lean, 5, 3.5, 3.5, 0xe9d8a6);
        pc.px(7 + lean, 4, PAL.ink);
        pc.px(9 + lean, 4, PAL.ink);
        pc.rect(6 + lean, 16, 5, 1, mix(cloth, PAL.ink, 0.4));
        if (key === 'dummyShield') {
          pc.ellipse(12 + lean, 14, 3, 5, PAL.stoneDark);
          pc.ellipse(12 + lean, 14, 2, 4, PAL.gold);
        }
      });
    }
  }

  // villagers: 2 idle frames each, facing down
  const villager = (key: string, robe: Col, robeDark: Col, hair: Col, extra: (pc: PC, f: number) => void) => {
    for (let f = 0; f < 2; f++) {
      p.add(`${key}${f}`, 16, 24, (pc) => {
        const bob = f;
        pc.ellipse(8, 23, 5, 1.5, 0x000000, 60);
        pc.rect(4, 12 + bob, 8, 10 - bob, robe);
        pc.rect(9, 12 + bob, 3, 10 - bob, robeDark);
        pc.rect(4, 21, 8, 1, robeDark);
        pc.rect(3, 13 + bob, 2, 6, robeDark);
        pc.rect(11, 13 + bob, 2, 6, robeDark);
        pc.ellipse(8, 8 + bob, 4, 4, PAL.skin);
        pc.rect(9, 8 + bob, 3, 4, PAL.skinShade);
        pc.ellipse(8, 5 + bob, 4.5, 2.5, hair);
        pc.px(6, 9 + bob, PAL.eye);
        pc.px(10, 9 + bob, PAL.eye);
        extra(pc, bob);
      });
    }
  };
  // Oda, the smith: leather apron, soot-dark hair
  villager('npcSmith', 0x7a5a44, 0x5a3e2c, 0x3a3038, (pc, b) => {
    pc.rect(5, 15 + b, 6, 6, 0x4a3223);
    pc.rect(5, 15 + b, 6, 1, 0x6e4b33);
  });
  // Wren, the cartographer: blue coat, a rolled map
  villager('npcCarto', 0x3f6f9c, 0x2d5276, 0xe0b878, (pc, b) => {
    pc.rect(11, 13 + b, 4, 2, 0xe9d8a6);
    pc.px(14, 13 + b, PAL.emberDeep);
  });
  // Ilse, the archivist's apprentice: violet robe, glasses
  villager('npcScribe', 0x6a4a8a, 0x4c3468, 0xc8c8d8, (pc, b) => {
    pc.rect(5, 9 + b, 6, 1, PAL.gold);
    pc.px(8, 16 + b, PAL.riftGlow);
  });
  // a child chasing fireflies
  villager('npcKid', 0x8fcf5a, 0x5e9a3a, 0xd8743a, () => {});

  // small decor
  p.add('well', 22, 26, (pc) => {
    pc.ellipse(11, 20, 10, 5, PAL.stoneDark);
    pc.ellipse(11, 18, 10, 5, PAL.stone);
    pc.ellipse(11, 18, 7, 3, PAL.waterDeep);
    pc.ellipse(10, 17, 3, 1, PAL.waterLight);
    pc.rect(2, 4, 2, 14, BEAM);
    pc.rect(18, 4, 2, 14, BEAM_DARK);
    pc.rect(1, 2, 20, 3, ROOF_RED.base);
    pc.rect(1, 2, 20, 1, ROOF_RED.ridge);
    pc.rect(10, 5, 1, 7, 0x9a8a6a);
    pc.rect(9, 12, 3, 3, BEAM);
  });
  p.add('fence', 16, 12, (pc) => {
    pc.rect(1, 2, 2, 10, BEAM);
    pc.rect(13, 2, 2, 10, BEAM);
    pc.rect(0, 4, 16, 2, 0x9a6438);
    pc.rect(0, 8, 16, 2, BEAM);
  });
  p.add('crate', 14, 14, (pc) => {
    pc.rect(1, 3, 12, 10, 0x9a6438);
    pc.rect(1, 1, 12, 3, 0xb8804a);
    pc.rect(1, 3, 12, 1, BEAM);
    pc.line(2, 4, 11, 12, BEAM);
  });
  p.add('banner', 10, 30, (pc) => {
    pc.rect(4, 0, 2, 30, BEAM_DARK);
    pc.rect(5, 2, 5, 12, PAL.scarf);
    pc.rect(5, 2, 5, 1, PAL.scarfLight);
    pc.px(7, 14, PAL.scarf);
  });
  p.add('bench', 24, 10, (pc) => {
    pc.rect(1, 2, 22, 3, 0x9a6438);
    pc.rect(1, 2, 22, 1, 0xb8804a);
    pc.rect(3, 5, 2, 5, BEAM_DARK);
    pc.rect(19, 5, 2, 5, BEAM_DARK);
  });
  p.add('flowerbed', 24, 10, (pc) => {
    pc.ellipse(12, 6, 11, 4, 0x6a4a30);
    for (let i = 0; i < 9; i++) {
      const fx = 3 + i * 2.3;
      const fy = 4 + (i % 3);
      pc.rect(Math.round(fx), fy, 1, 2, PAL.grassDark);
      pc.px(Math.round(fx), fy - 1, [PAL.flowerPink, PAL.flowerCream, PAL.flowerBlue][i % 3]);
    }
  });
  // a cracked wall hiding an alcove (expeditions): stone with a bright fracture
  p.add('crackedWall', 16, 22, (pc) => {
    pc.rect(0, 4, 16, 18, PAL.stoneDark);
    pc.rect(0, 0, 16, 6, PAL.stone);
    pc.rect(0, 0, 16, 1, PAL.stoneLight);
    for (let y = 6; y < 22; y += 4) pc.rect(0, y, 16, 1, PAL.stoneDeep);
    for (let y = 6; y < 22; y += 8) pc.rect(7, y, 1, 4, PAL.stoneDeep);
    const crack: [number, number][] = [[8, 2], [7, 5], [9, 8], [6, 11], [8, 14], [10, 17], [9, 21]];
    for (let i = 0; i < crack.length - 1; i++) pc.line(crack[i][0], crack[i][1], crack[i + 1][0], crack[i + 1][1], PAL.riftLight);
    pc.px(6, 11, PAL.riftGlow);
  });
  // the expedition altar: a short stone plinth with a floating shard
  p.add('altar', 20, 20, (pc) => {
    pc.ellipse(10, 17, 9, 3, PAL.stoneDark);
    pc.rect(4, 8, 12, 9, PAL.stone);
    pc.rect(4, 8, 12, 2, PAL.stoneLight);
    pc.rect(12, 10, 4, 7, PAL.stoneDark);
    pc.rect(3, 6, 14, 3, PAL.stoneLight);
    pc.rect(6, 12, 8, 1, PAL.gold);
  });
  // the Archivist's Stacks: tall bookshelves (some toppled) and reading lecterns
  for (let v = 0; v < 2; v++) {
    p.add(`shelf${v}`, 32, 34, (pc) => {
      pc.rect(1, 2, 30, 32, BEAM_DARK);
      pc.rect(1, 2, 30, 3, BEAM);
      pc.rect(2, 2, 1, 32, BEAM);
      for (let row = 0; row < 4; row++) {
        const y = 6 + row * 7;
        pc.rect(3, y + 6, 26, 1, BEAM);
        let x = 3;
        while (x < 28) {
          const w = 2 + Math.floor(hash2(x, row, 40 + v) * 2);
          const hgt = 4 + Math.floor(hash2(x, row, 50 + v) * 2);
          if (v === 1 && row === 1 && x > 14) break; // a gap where books have fallen
          const col = [0x8a3d2e, 0x3f6f9c, 0x5d7f4a, 0xe0b14f, 0x6a4a8a, 0xc8a46c][Math.floor(hash2(x, row, 60 + v) * 6)];
          pc.rect(x, y + 6 - hgt, w, hgt, col);
          pc.px(x, y + 6 - hgt, mix(col, PAL.white, 0.3));
          x += w + (hash2(x, row, 70) < 0.15 ? 1 : 0);
        }
      }
      if (v === 1) {
        pc.rect(16, 18, 6, 2, 0x8a3d2e);
        pc.rect(22, 17, 5, 2, 0x3f6f9c);
      }
    });
  }
  p.add('lectern', 16, 22, (pc) => {
    pc.rect(6, 10, 4, 10, BEAM_DARK);
    pc.rect(3, 19, 10, 3, BEAM);
    pc.rect(1, 6, 14, 5, BEAM);
    pc.rect(2, 4, 12, 3, 0xe9d8a6);
    pc.rect(8, 4, 1, 3, 0x8a6a3a);
    pc.rect(3, 5, 4, 1, PAL.riftLight);
    pc.rect(9, 5, 4, 1, PAL.riftLight);
  });
  return p.build(512);
}
