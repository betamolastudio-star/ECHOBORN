import Phaser from 'phaser';
import { buildEmberling, buildSkitterling, buildThudhorn } from '../art/actors.ts';
import { buildKnight, buildPhasemoth, buildRootbound, buildSentinel, buildWarden } from '../art/actors2.ts';
import { buildFx2 } from '../art/fx2.ts';
import { buildFx } from '../art/fx.ts';
import { buildHeroAtlas } from '../art/hero.ts';
import { buildProps } from '../art/props.ts';
import { buildRefuge } from '../art/refuge.ts';
import { buildArchivist } from '../art/archivist.ts';
import { buildCharacters } from '../art/characters.ts';
import { buildSecrets } from '../art/secrets.ts';
import { PAL } from '../art/palette.ts';
import { paintTallGrass, paintTree, paintWaterShimmer } from '../art/world.ts';

type FrameMap = Record<string, [number, number, number, number]>;

/** Cosmetic scarves: the hero atlas with the scarf's three colours swapped. */
export const SCARVES: Record<string, [number, number, number]> = {
  scarf_ember: [0xe0573a, 0xffa070, 0x9c3220],
  scarf_void: [0x8a5ad6, 0xc8a8ff, 0x5a3496],
  scarf_gold: [0xe0b14f, 0xfff0a0, 0xa6762f],
  scarf_moss: [0x6a9c58, 0xa8dc7c, 0x3f6a3a],
  scarf_sketch: [0x9a9aa6, 0xe8e8f0, 0x5a5a66],
  scarf_ninth: [0x2a2240, 0xa98cff, 0x15112a],
  /** The Impossible Reflection: a scarf faded by twelve years of weather. */
  scarf_faded: [0x8aa6a2, 0xc8d8d4, 0x5a706c],
};

function recolor(src: HTMLCanvasElement, [base, light, dark]: [number, number, number]): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(src, 0, 0);
  const img = g.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  const swap = new Map<number, number>([
    [PAL.scarf, base],
    [PAL.scarfLight, light],
    [PAL.scarfDark, dark],
  ]);
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const to = swap.get((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
    if (to === undefined) continue;
    d[i] = (to >> 16) & 255;
    d[i + 1] = (to >> 8) & 255;
    d[i + 2] = to & 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}

export function addSheet(scene: Phaser.Scene, key: string, canvas: HTMLCanvasElement, frames: FrameMap): void {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.addCanvas(key, canvas)!;
  for (const [name, [x, y, w, h]] of Object.entries(frames)) tex.add(name, 0, x, y, w, h);
}

function strip(canvas: HTMLCanvasElement, n: number, prefix: string): FrameMap {
  const w = canvas.width / n;
  const f: FrameMap = {};
  for (let i = 0; i < n; i++) f[`${prefix}${i}`] = [i * w, 0, w, canvas.height];
  return f;
}

/** Generates every shared texture. Map-specific layers are created by the renderer. */
export function registerTextures(scene: Phaser.Scene): void {
  const hero = buildHeroAtlas();
  addSheet(scene, 'hero', hero.canvas, hero.frames);
  for (const [id, cols] of Object.entries(SCARVES)) addSheet(scene, `hero_${id}`, recolor(hero.canvas, cols), hero.frames);
  for (const [key, build] of [
    ['emberling', buildEmberling],
    ['skitterling', buildSkitterling],
    ['thudhorn', buildThudhorn],
    ['phasemoth', buildPhasemoth],
    ['warden', buildWarden],
    ['sentinel', buildSentinel],
    ['rootbound', buildRootbound],
    ['knight', buildKnight],
  ] as const) {
    const a = build();
    addSheet(scene, key, a.canvas, a.frames);
  }
  const props = buildProps();
  addSheet(scene, 'props', props.canvas, props.frames);
  const fx = buildFx();
  addSheet(scene, 'fx', fx.canvas, fx.frames);
  const fx2 = buildFx2();
  addSheet(scene, 'fx2', fx2.canvas, fx2.frames);
  const arch = buildArchivist();
  addSheet(scene, 'archivist', arch.canvas, arch.frames);
  const chars = buildCharacters();
  addSheet(scene, 'chars', chars.canvas, chars.frames);
  const secrets = buildSecrets();
  addSheet(scene, 'secrets', secrets.canvas, secrets.frames);
  const refuge = buildRefuge();
  addSheet(scene, 'refuge', refuge.canvas, refuge.frames);
  for (let v = 0; v < 2; v++) {
    const c = paintTree(v);
    addSheet(scene, `tree${v}`, c, { t: [0, 0, c.width, c.height] });
  }
  const g = paintTallGrass();
  addSheet(scene, 'tallgrass', g, strip(g, 3, 'g'));
  const w = paintWaterShimmer();
  addSheet(scene, 'shimmer', w, strip(w, 4, 'w'));
}
