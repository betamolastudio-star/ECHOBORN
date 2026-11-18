import Phaser from 'phaser';
import { buildEmberling, buildSkitterling, buildThudhorn } from '../art/actors.ts';
import { buildKnight, buildPhasemoth, buildRootbound, buildSentinel, buildWarden } from '../art/actors2.ts';
import { buildFx2 } from '../art/fx2.ts';
import { buildFx } from '../art/fx.ts';
import { buildHeroAtlas } from '../art/hero.ts';
import { buildProps } from '../art/props.ts';
import { paintTallGrass, paintTree, paintWaterShimmer } from '../art/world.ts';

type FrameMap = Record<string, [number, number, number, number]>;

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
  for (let v = 0; v < 2; v++) {
    const c = paintTree(v);
    addSheet(scene, `tree${v}`, c, { t: [0, 0, c.width, c.height] });
  }
  const g = paintTallGrass();
  addSheet(scene, 'tallgrass', g, strip(g, 3, 'g'));
  const w = paintWaterShimmer();
  addSheet(scene, 'shimmer', w, strip(w, 4, 'w'));
}
