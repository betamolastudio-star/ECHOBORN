/**
 * Chapter One characters, drawn with the same PC rules as the hero (24×28 cells, one
 * outline, the shared palette): Lyra, Orren, the Watcher, the memory ghosts, the Echo
 * Memory crystal, and the two props the final choice leaves in the Refuge.
 *
 * Portraits (48×48, three moods for the main cast) are drawn on demand for the dialogue box.
 */
import { PAL } from './palette.ts';
import { Packer } from './props.ts';
import { mix, PC, type Col } from './pc.ts';

// ------------------------------------------------------------------ palettes

const LYRA = {
  cape: 0x1f6f78,
  capeL: 0x2f95a0,
  capeD: 0x145058,
  scarf: 0xd9a441,
  scarfL: 0xf3cf7a,
  scarfD: 0x9c7428,
  hair: 0x8a4b2a,
  hairL: 0xb0683a,
  hairD: 0x5e3019,
  eye: 0x2f6b47,
  trousers: 0x3b3448,
  boots: 0x6a4630,
  bag: 0x7a5a3a,
};
const ORREN = {
  shirt: 0x3a3a48,
  shirtD: 0x2a2a36,
  apron: 0x7a4a2a,
  apronL: 0x9a6438,
  apronD: 0x55321c,
  beard: 0xe8e4dc,
  beardD: 0xbfb8ac,
  skin: 0xd9a37f,
  skinD: 0xb47f5e,
  goggle: 0x7fd8ff,
  boots: 0x4a3223,
};
const WATCH = {
  cloak: 0x1c1630,
  cloakL: 0x2e2650,
  cloakD: 0x110d1f,
  void: 0x07050e,
  scarf: 0x5f8f8a,
  scarfD: 0x416562,
};
const KEEPER = { robe: 0x5a4aa0, robeL: 0x7a6ac0, robeD: 0x3d3274, trim: PAL.gold };

// ------------------------------------------------------------------ helpers

function boots(pc: PC, y: number, a = 0, b = 0, col: Col = LYRA.boots, legs: Col = LYRA.trousers): void {
  pc.rect(9, y - 3 - a, 2, 3, legs);
  pc.rect(13, y - 3 - b, 2, 3, legs);
  pc.rect(8, y - a, 3, 2, col);
  pc.rect(13, y - b, 3, 2, col);
}

function face(pc: PC, cx: number, cy: number, eye: Col, skin: Col = PAL.skin, shade: Col = PAL.skinShade): void {
  pc.ellipse(cx, cy, 4.5, 4.5, skin);
  pc.rect(cx + 1, cy - 1, 3, 5, shade);
  pc.px(cx - 2, cy + 1, eye);
  pc.px(cx + 2, cy + 1, eye);
}

// ------------------------------------------------------------------ sprites

function lyra(pc: PC, f: number): void {
  const b = f === 1 ? 1 : 0;
  pc.ellipse(12, 27, 6, 1.5, 0x000000, 60);
  boots(pc, 25);
  // short cape, longer on her left
  for (let y = 13 + b; y <= 21; y++) {
    const x0 = 7 - (y > 18 ? 1 : 0);
    const x1 = 17;
    for (let x = x0; x <= x1; x++) pc.px(x, y, x <= x0 + 1 ? LYRA.capeL : x >= x1 - 1 ? LYRA.capeD : LYRA.cape);
  }
  pc.rect(6, 19, 2, 4, LYRA.capeD);
  // satchel strap and bag
  pc.line(8, 14 + b, 16, 20, LYRA.bag);
  pc.rect(15, 19, 4, 3, LYRA.bag);
  pc.px(16, 19, mix(LYRA.bag, PAL.white, 0.3));
  // compass shard on its cord
  pc.line(12, 13 + b, 12, 16 + b, 0x2a2340);
  pc.px(12, 17 + b, PAL.rift);
  pc.px(11, 17 + b, PAL.riftLight);
  pc.px(12, 18 + b, PAL.riftDeep);
  pc.px(12, 16 + b, PAL.riftGlow);
  // ocher scarf with a tail
  pc.rect(8, 12 + b, 9, 2, LYRA.scarf);
  pc.rect(8, 12 + b, 9, 1, LYRA.scarfL);
  pc.rect(15, 14 + b, 2, 4, LYRA.scarfD);
  // arms
  if (f === 2) {
    pc.line(17, 14, 19, 8, LYRA.cape);
    pc.px(19, 7, PAL.skin);
    pc.px(19, 6, PAL.rift);
    pc.px(20, 5, PAL.riftGlow);
  } else {
    pc.rect(17, 14 + b, 1, 4, LYRA.capeD);
    pc.px(17, 18 + b, PAL.skin);
  }
  pc.rect(6, 14 + b, 1, 4, LYRA.capeL);
  pc.px(6, 18 + b, PAL.skin);
  // head, hair and braid
  face(pc, 12, 8 + b, LYRA.eye);
  pc.ellipse(12, 5 + b, 5, 3, LYRA.hair);
  pc.rect(7, 5 + b, 2, 4, LYRA.hair);
  pc.rect(9, 3 + b, 5, 1, LYRA.hairL);
  pc.rect(15, 6 + b, 2, 3, LYRA.hairD);
  for (let y = 9; y <= 15; y++) pc.px(17 + (y % 2), y + b, y % 3 ? LYRA.hairD : LYRA.hair);
  pc.px(11, 10 + b, mix(PAL.skin, PAL.flowerPink, 0.4));
}

function orren(pc: PC, f: number): void {
  const b = f === 1 ? 1 : 0;
  pc.ellipse(12, 27, 7, 1.5, 0x000000, 60);
  boots(pc, 25, 0, 0, ORREN.boots, ORREN.shirtD);
  // broad shirt and the burnt leather apron
  pc.rect(6, 12 + b, 13, 11 - b, ORREN.shirt);
  pc.rect(16, 12 + b, 3, 11 - b, ORREN.shirtD);
  pc.rect(8, 15 + b, 9, 8 - b, ORREN.apron);
  pc.rect(8, 15 + b, 2, 8 - b, ORREN.apronL);
  pc.rect(15, 15 + b, 2, 8 - b, ORREN.apronD);
  pc.px(11, 19, ORREN.apronD);
  pc.px(13, 21, ORREN.apronD);
  // arms: brass bracer on the left forearm
  pc.rect(4, 13 + b, 2, 7, ORREN.shirt);
  pc.rect(4, 17 + b, 2, 2, PAL.brass);
  pc.px(4, 17 + b, PAL.brassDark);
  pc.px(5, 20 + b, ORREN.skin);
  if (f === 2) {
    pc.line(19, 13, 21, 7, ORREN.shirt);
    pc.rect(21, 3, 1, 6, PAL.trunk);
    pc.rect(19, 2, 5, 3, PAL.stoneDark);
    pc.rect(19, 2, 5, 1, PAL.stoneLight);
  } else {
    pc.rect(19, 13 + b, 2, 7, ORREN.shirtD);
    pc.px(19, 20 + b, ORREN.skin);
  }
  // head: bald crown, white side hair, goggles on the forehead, the beard
  pc.ellipse(12, 7 + b, 4.5, 4.5, ORREN.skin);
  pc.rect(13, 6 + b, 3, 5, ORREN.skinD);
  pc.rect(7, 6 + b, 2, 3, ORREN.beard);
  pc.rect(16, 6 + b, 2, 3, ORREN.beardD);
  pc.rect(8, 4 + b, 9, 2, PAL.brassDark);
  pc.px(10, 4 + b, ORREN.goggle);
  pc.px(14, 4 + b, ORREN.goggle);
  pc.px(9, 7 + b, ORREN.beard);
  pc.px(15, 7 + b, ORREN.beard);
  pc.px(10, 8 + b, PAL.eye);
  pc.px(14, 8 + b, PAL.eye);
  pc.ellipse(12, 12 + b, 4, 3.5, ORREN.beard);
  pc.rect(12, 11 + b, 4, 4, ORREN.beardD);
  pc.px(12, 15 + b, ORREN.beard);
}

function watcher(pc: PC, f: number): void {
  // no shadow: it is not quite standing on this ground
  for (let y = 6; y <= 26; y++) {
    const half = y < 10 ? 2 + (y - 6) : Math.min(7, 5 + (y - 10) / 4);
    for (let x = Math.round(12 - half); x <= Math.round(12 + half); x++) {
      const edge = x <= 12 - half + 1;
      let c: Col = edge ? WATCH.cloakL : x >= 12 + half - 1 ? WATCH.cloakD : WATCH.cloak;
      // the hem frays into the void
      if (y > 23 && (x + y + f) % 3 === 0) continue;
      if (y > 24 && (x + y) % 2 === 0) c = PAL.riftDeep;
      pc.px(x, y, c);
    }
  }
  // the hood opening: nothing inside
  pc.ellipse(12, 10, 3, 3.2, WATCH.void);
  pc.px(11, 8, WATCH.cloakD);
  // one light at the chest, like a Resonator
  pc.px(12, 17, PAL.white);
  pc.px(11, 17, PAL.riftLight);
  pc.px(13, 17, PAL.riftLight);
  pc.px(12, 16, PAL.rift);
  pc.px(12, 18, PAL.rift);
  // a faded scarf tail
  pc.rect(14, 12, 2, 6, WATCH.scarf);
  pc.px(15, 18, WATCH.scarfD);
  if (f === 1) {
    pc.line(6, 15, 4, 7, WATCH.cloakL);
    pc.rect(3, 5, 2, 2, mix(PAL.skin, WATCH.cloak, 0.6));
  }
}

function keeper(pc: PC, f: number): void {
  const b = f === 1 ? 1 : 0;
  pc.ellipse(12, 27, 6, 1.5, 0x000000, 60);
  for (let y = 12 + b; y <= 26; y++) {
    const half = 4 + (y - 12) / 5;
    for (let x = Math.round(12 - half); x <= Math.round(12 + half); x++) pc.px(x, y, x <= 12 - half + 1 ? KEEPER.robeL : x >= 12 + half - 1 ? KEEPER.robeD : KEEPER.robe);
  }
  pc.rect(10, 13 + b, 5, 1, KEEPER.trim);
  pc.line(12, 14 + b, 12, 25, KEEPER.robeD);
  pc.rect(9, 18 + b, 6, 3, 0xe9d8a6);
  pc.px(11, 19 + b, PAL.ink);
  pc.ellipse(12, 7 + b, 5, 5.5, KEEPER.robeD);
  face(pc, 12, 8 + b, PAL.eye);
  pc.rect(8, 3 + b, 9, 2, KEEPER.robeD);
}

function kid(pc: PC, f: number, scarf: boolean): void {
  // a boy (Teo) or the little girl with the Resonator
  const b = f === 1 ? 1 : 0;
  const tunic = scarf ? 0x6a9c58 : PAL.cloak;
  const tunicD = scarf ? 0x4a7a3c : PAL.cloakDark;
  pc.ellipse(12, 27, 5, 1.2, 0x000000, 60);
  boots(pc, 25, 0, 0, PAL.boots, PAL.trousers);
  pc.rect(8, 15 + b, 8, 7, tunic);
  pc.rect(14, 15 + b, 2, 7, tunicD);
  pc.rect(7, 16 + b, 1, 4, tunic);
  pc.rect(16, 16 + b, 1, 4, tunicD);
  face(pc, 12, 11 + b, PAL.eye);
  if (scarf) {
    pc.ellipse(12, 8 + b, 4.5, 2.5, 0x3a3038);
    pc.rect(8, 14 + b, 8, 2, PAL.scarf);
    pc.rect(8, 14 + b, 8, 1, PAL.scarfLight);
    pc.rect(14, 16 + b, 2, 4, PAL.scarfDark);
  } else {
    pc.ellipse(12, 8 + b, 5, 3, PAL.hair);
    pc.rect(7, 9 + b, 2, 4, PAL.hairDark);
    pc.rect(15, 9 + b, 2, 4, PAL.hairDark);
    // the Resonator, glowing
    pc.px(16, 20 + b, PAL.brass);
    pc.px(17, 20 + b, PAL.white);
    pc.px(17, 19 + b, PAL.mirror);
  }
}

/** Bram, the Captain's son: a small boy in a brown tunic and cap with a wooden toy lantern. f2 holds it up. */
function bram(pc: PC, f: number): void {
  const b = f === 1 ? 1 : 0;
  pc.ellipse(12, 27, 4.5, 1.1, 0x000000, 60);
  boots(pc, 25, 0, 0, PAL.boots, PAL.trousers);
  pc.rect(9, 17 + b, 7, 6, 0x8a6040);
  pc.rect(14, 17 + b, 2, 6, 0x6a4630);
  face(pc, 12, 13 + b, PAL.eye);
  pc.ellipse(12, 10 + b, 4.5, 2.4, 0x5a7a9a);
  pc.rect(8, 11 + b, 9, 1, 0x3a5a7a);
  // the toy lantern
  const ly = f === 2 ? 11 : 19 + b;
  const lx = f === 2 ? 17 : 16;
  pc.rect(lx, ly, 3, 4, 0xa8744e);
  pc.px(lx + 1, ly + 1, PAL.emberHot);
  pc.px(lx + 1, ly - 1, 0x5e3c26);
  if (f === 2) pc.rect(15, 13, 2, 3, 0x8a6040);
}

/** Captain Sera Hale as she was on the bridge: helm and plume, a cloak, a spear. */
function captain(pc: PC, f: number): void {
  const b = f === 1 ? 1 : 0;
  const steel = 0x8a93a3;
  const steelL = 0xc2cad6;
  const steelD = 0x565e70;
  pc.ellipse(12, 27, 6, 1.5, 0x000000, 60);
  boots(pc, 25, 0, 0, steelD, 0x3a3150);
  // cloak behind
  pc.rect(6, 12 + b, 12, 12, 0x8a2a2a);
  pc.rect(6, 12 + b, 2, 12, 0xb03a3a);
  // breastplate
  pc.rect(8, 12 + b, 8, 9, steel);
  pc.rect(8, 12 + b, 2, 9, steelL);
  pc.rect(14, 12 + b, 2, 9, steelD);
  pc.rect(8, 20 + b, 8, 1, steelD);
  // spear held upright
  pc.rect(18, 1 + b, 1, 24, PAL.trunk);
  pc.rect(17, 0 + b, 3, 3, steelL);
  pc.px(18, -1 + b, PAL.white);
  pc.rect(16, 14 + b, 3, 2, steel);
  // helm with a plume
  pc.ellipse(12, 7 + b, 4.5, 5, steel);
  pc.rect(9, 8 + b, 7, 2, 0x1d1a2b);
  pc.px(10, 9 + b, PAL.skin);
  pc.px(14, 9 + b, PAL.skin);
  pc.ellipse(11, 5 + b, 2, 2, steelL);
  for (let i = 0; i < 5; i++) pc.px(12 - i, 1 + Math.abs(i - 2) / 2 + b, i % 2 ? PAL.emberDeep : 0xd0402a);
}

function memoryCrystal(pc: PC, f: number, faded: boolean): void {
  const bob = [0, -1, -1, 0][f];
  const a = faded ? 120 : 255;
  pc.ellipse(8, 22, 6, 1.6, PAL.riftDeep, faded ? 60 : 140);
  pc.ellipse(8, 22, 4, 1, PAL.riftLight, faded ? 50 : 120);
  const cy = 11 + bob;
  for (let y = -6; y <= 6; y++) {
    const w = 3 - Math.abs(y) / 2.2;
    for (let x = Math.round(-w); x <= Math.round(w); x++) {
      const c = x < 0 ? PAL.riftLight : x > 0 ? PAL.riftDeep : PAL.rift;
      pc.px(8 + x, cy + y, c, a);
    }
  }
  pc.px(7, cy - 3, PAL.riftGlow, a);
  pc.px(8, cy - 4, PAL.white, faded ? 90 : 255);
  if (!faded && f % 2 === 0) {
    pc.px(3, cy - 2, PAL.riftGlow, 160);
    pc.px(13, cy + 3, PAL.riftGlow, 160);
  }
}

/** Every story sprite, packed into the 'chars' sheet. */
export function buildCharacters(): { canvas: HTMLCanvasElement; frames: Record<string, [number, number, number, number]> } {
  const p = new Packer();
  for (let f = 0; f < 3; f++) p.add(`lyra${f}`, 24, 28, (pc) => lyra(pc, f));
  for (let f = 0; f < 3; f++) p.add(`orren${f}`, 24, 28, (pc) => orren(pc, f));
  for (let f = 0; f < 2; f++) p.add(`watcher${f}`, 24, 28, (pc) => watcher(pc, f));
  for (let f = 0; f < 2; f++) p.add(`keeper${f}`, 24, 28, (pc) => keeper(pc, f));
  for (let f = 0; f < 2; f++) p.add(`teo${f}`, 24, 28, (pc) => kid(pc, f, true));
  for (let f = 0; f < 2; f++) p.add(`child${f}`, 24, 28, (pc) => kid(pc, f, false));
  for (let f = 0; f < 2; f++) p.add(`captain${f}`, 24, 28, (pc) => captain(pc, f));
  for (let f = 0; f < 3; f++) p.add(`bram${f}`, 24, 28, (pc) => bram(pc, f));
  for (let f = 0; f < 4; f++) p.add(`memory${f}`, 16, 24, (pc) => memoryCrystal(pc, f, false));
  p.add('memoryDone', 16, 24, (pc) => memoryCrystal(pc, 0, true));
  // the Refuge after the choice: a memory lantern (keep) or a sealed lectern (seal)
  p.add('memLantern', 12, 30, (pc) => {
    pc.rect(5, 8, 2, 20, PAL.stoneDark);
    pc.rect(5, 8, 1, 20, PAL.stoneLight);
    pc.rect(3, 27, 6, 2, PAL.stoneDeep);
    pc.rect(2, 1, 8, 7, PAL.brassDark);
    pc.rect(3, 2, 6, 5, PAL.riftDeep);
    pc.rect(4, 3, 4, 3, PAL.rift);
    pc.px(5, 3, PAL.riftGlow);
    pc.px(6, 4, PAL.white);
    pc.rect(2, 0, 8, 1, PAL.brass);
  });
  p.add('sealedLectern', 20, 22, (pc) => {
    pc.rect(8, 10, 4, 10, PAL.trunkDark);
    pc.rect(5, 19, 10, 2, PAL.trunkDark);
    pc.rect(2, 5, 16, 6, PAL.trunk);
    pc.rect(3, 3, 14, 4, 0xe9d8a6);
    pc.line(10, 3, 10, 6, 0xc9b890);
    pc.rect(2, 4, 16, 1, PAL.gold);
    pc.rect(9, 2, 2, 6, PAL.gold);
    pc.px(9, 2, PAL.white);
  });
  return p.build(256);
}

// ------------------------------------------------------------------ portraits

export type PortraitId = 'lyra' | 'orren' | 'archivist' | 'knight' | 'watcher' | 'voice';
export type PortraitMood = 'neutral' | 'smile' | 'worried';

function eyes(pc: PC, y: number, x1: number, x2: number, iris: Col, mood: PortraitMood, brow: Col): void {
  for (const x of [x1, x2]) {
    if (mood === 'smile') {
      pc.line(x - 2, y + 1, x, y, PAL.eye);
      pc.line(x, y, x + 2, y + 1, PAL.eye);
      continue;
    }
    pc.rect(x - 2, y - 1, 5, 4, PAL.white);
    pc.rect(x - 1, y - 1, 3, 4, iris);
    pc.rect(x, y, 1, 2, PAL.eye);
    pc.px(x - 1, y - 1, PAL.white);
  }
  // brows: worried tilts them up toward the middle
  const tilt = mood === 'worried' ? 1 : 0;
  pc.line(x1 - 3, y - 3, x1 + 2, y - 3 - tilt, brow);
  pc.line(x2 - 2, y - 3 - tilt, x2 + 3, y - 3, brow);
}

function mouth(pc: PC, x: number, y: number, mood: PortraitMood, c: Col): void {
  if (mood === 'smile') {
    pc.line(x - 3, y - 1, x - 1, y, c);
    pc.line(x - 1, y, x + 2, y, c);
    pc.line(x + 2, y, x + 3, y - 1, c);
  } else if (mood === 'worried') {
    pc.line(x - 2, y, x, y - 1, c);
    pc.line(x, y - 1, x + 2, y, c);
  } else pc.line(x - 2, y, x + 2, y, c);
}

function portraitLyra(pc: PC, m: PortraitMood): void {
  // shoulders: teal cape, ocher scarf, the compass shard
  pc.ellipse(24, 52, 22, 14, LYRA.cape);
  pc.ellipse(14, 46, 8, 6, LYRA.capeL);
  pc.ellipse(34, 48, 8, 6, LYRA.capeD);
  pc.ellipse(24, 38, 13, 3.5, LYRA.scarf);
  pc.ellipse(22, 37, 10, 1.5, LYRA.scarfL);
  for (const x of [16, 21, 27, 32]) pc.line(x, 37, x + 1, 40, LYRA.scarfD);
  // the knot and the tail falling over her shoulder
  pc.ellipse(31, 40, 3, 2.5, LYRA.scarf);
  pc.px(30, 39, LYRA.scarfL);
  pc.rect(30, 42, 4, 6, LYRA.scarfD);
  pc.rect(30, 42, 2, 6, LYRA.scarf);
  pc.line(24, 41, 24, 44, 0x2a2340);
  pc.rect(23, 44, 3, 3, PAL.rift);
  pc.px(23, 44, PAL.riftGlow);
  // face
  pc.ellipse(24, 24, 11, 12.5, PAL.skin);
  pc.ellipse(29, 26, 5, 9, PAL.skinShade);
  pc.ellipse(24, 23, 10, 11, PAL.skin);
  eyes(pc, 24, 19, 29, LYRA.eye, m, LYRA.hairD);
  pc.px(24, 27, PAL.skinShade);
  pc.px(24, 28, PAL.skinShade);
  mouth(pc, 24, 32, m, 0x8a3a3a);
  pc.rect(15, 29, 2, 1, mix(PAL.skin, PAL.flowerPink, 0.5));
  pc.rect(32, 29, 2, 1, mix(PAL.skin, PAL.flowerPink, 0.5));
  // hair: a fringe swept to one side, the braid over her shoulder
  pc.ellipse(24, 13, 13, 8, LYRA.hair);
  pc.ellipse(18, 15, 7, 5, LYRA.hair);
  pc.rect(11, 14, 4, 14, LYRA.hair);
  pc.rect(34, 14, 3, 10, LYRA.hairD);
  pc.ellipse(21, 10, 6, 2, LYRA.hairL);
  for (let y = 24; y <= 42; y += 3) {
    pc.ellipse(37, y, 2.5, 2, LYRA.hair);
    pc.px(36, y - 1, LYRA.hairL);
  }
  pc.px(37, 44, LYRA.scarf);
}

function portraitOrren(pc: PC, m: PortraitMood): void {
  pc.ellipse(24, 54, 23, 14, ORREN.shirt);
  pc.rect(14, 44, 20, 10, ORREN.apron);
  pc.rect(14, 44, 3, 10, ORREN.apronL);
  pc.rect(17, 42, 2, 4, ORREN.apronD);
  pc.rect(29, 42, 2, 4, ORREN.apronD);
  // head: weathered, bald on top
  pc.ellipse(24, 23, 12, 13, ORREN.skin);
  pc.ellipse(30, 25, 5, 10, ORREN.skinD);
  pc.ellipse(23, 22, 10, 11, ORREN.skin);
  pc.line(17, 19, 22, 18, ORREN.skinD);
  // white hair at the sides
  pc.ellipse(12, 24, 3, 6, ORREN.beard);
  pc.ellipse(36, 24, 3, 6, ORREN.beardD);
  // goggles pushed up on the forehead
  pc.rect(12, 12, 24, 3, PAL.brassDark);
  pc.ellipse(18, 13, 4, 3.5, PAL.brass);
  pc.ellipse(18, 13, 2.5, 2, ORREN.goggle);
  pc.ellipse(30, 13, 4, 3.5, PAL.brass);
  pc.ellipse(30, 13, 2.5, 2, ORREN.goggle);
  pc.px(17, 12, PAL.white);
  pc.px(29, 12, PAL.white);
  // heavy white brows and eyes
  eyes(pc, 23, 19, 29, 0x6a7a8a, m, ORREN.beard);
  pc.rect(15, 19, 7, 2, ORREN.beard);
  pc.rect(26, 19 - (m === 'worried' ? 1 : 0), 7, 2, ORREN.beard);
  pc.rect(23, 25, 2, 4, ORREN.skinD);
  // the beard, with the mouth half hidden in it
  pc.ellipse(24, 36, 11, 10, ORREN.beard);
  pc.ellipse(29, 38, 5, 8, ORREN.beardD);
  pc.ellipse(24, 30, 6, 2, ORREN.beard);
  mouth(pc, 24, 32, m, 0x7a4a3a);
  pc.line(24, 40, 24, 45, ORREN.beardD);
}

function portraitArchivist(pc: PC, m: PortraitMood): void {
  pc.ellipse(24, 52, 23, 15, 0x3d3274);
  pc.rect(18, 40, 12, 12, 0x271f4e);
  pc.rect(22, 40, 4, 12, PAL.gold);
  // hood
  pc.ellipse(24, 22, 17, 19, 0x271f4e);
  pc.ellipse(24, 22, 15, 17, 0x3d3274);
  pc.ellipse(24, 24, 11, 13, 0x150f2a);
  // the pale mask with the golden sigil
  pc.ellipse(24, 25, 8, 10, 0xf1ece0);
  pc.ellipse(27, 27, 4, 8, 0xc9c0ae);
  const glow = m === 'worried' ? 0xb0a070 : 0xffe28a;
  pc.rect(19, 23, 3, 2, glow);
  pc.rect(26, 23, 3, 2, glow);
  pc.line(24, 16, 24, 20, PAL.gold);
  pc.line(22, 18, 26, 18, PAL.gold);
  if (m === 'worried') {
    // a crack through the mask
    pc.line(27, 17, 25, 24, 0x7a7060);
    pc.line(25, 24, 27, 31, 0x7a7060);
  }
}

function portraitKnight(pc: PC): void {
  pc.ellipse(24, 52, 23, 14, 0x565e70);
  pc.ellipse(14, 46, 8, 6, 0x8a93a3);
  // helmet with a crack and the plume
  pc.ellipse(24, 24, 13, 15, 0x8a93a3);
  pc.ellipse(29, 26, 6, 12, 0x565e70);
  pc.ellipse(20, 18, 5, 4, 0xc2cad6);
  pc.rect(13, 24, 22, 4, 0x1d1a2b);
  pc.rect(16, 25, 5, 2, PAL.riftLight);
  pc.rect(27, 25, 5, 2, PAL.riftLight);
  pc.line(30, 10, 26, 20, 0x2a2340);
  pc.line(26, 20, 29, 23, 0x2a2340);
  for (let i = 0; i < 9; i++) pc.ellipse(24 - i, 8 - Math.abs(i - 3) / 2, 2, 2, i % 2 ? PAL.emberDeep : 0xd0402a);
}

function portraitWatcher(pc: PC): void {
  pc.ellipse(24, 52, 23, 15, WATCH.cloak);
  pc.ellipse(24, 24, 16, 19, WATCH.cloakL);
  pc.ellipse(24, 24, 14, 17, WATCH.cloak);
  pc.ellipse(24, 26, 10, 12, WATCH.void);
  pc.rect(31, 36, 4, 14, WATCH.scarf);
  pc.rect(23, 44, 3, 3, PAL.riftLight);
  pc.px(24, 45, PAL.white);
}

function portraitVoice(pc: PC): void {
  // a memory voice: a violet outline of someone who is no longer there
  pc.ellipse(24, 52, 20, 13, PAL.riftDeep, 200);
  pc.ellipse(24, 24, 10, 12, PAL.rift, 200);
  pc.ellipse(24, 24, 8, 10, PAL.riftLight, 160);
  pc.ellipse(22, 20, 3, 3, PAL.riftGlow, 160);
}

const portraitCache = new Map<string, string>();

/** A data URL of the portrait, drawn once and cached. */
export function portraitUrl(id: PortraitId, mood: PortraitMood = 'neutral'): string {
  const key = `${id}:${mood}`;
  const hit = portraitCache.get(key);
  if (hit) return hit;
  const pc = new PC(48, 48);
  if (id === 'lyra') portraitLyra(pc, mood);
  else if (id === 'orren') portraitOrren(pc, mood);
  else if (id === 'archivist') portraitArchivist(pc, mood);
  else if (id === 'knight') portraitKnight(pc);
  else if (id === 'watcher') portraitWatcher(pc);
  else portraitVoice(pc);
  pc.outline(PAL.outline, 0.2);
  const url = pc.toCanvas().toDataURL();
  portraitCache.set(key, url);
  return url;
}
