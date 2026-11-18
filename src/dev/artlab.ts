import { buildHeroAtlas } from '../art/hero.ts';
import { buildEmberling, buildSkitterling, buildThudhorn } from '../art/actors.ts';
import { buildKnight, buildPhasemoth, buildRootbound, buildSentinel, buildWarden } from '../art/actors2.ts';
import { buildFx2 } from '../art/fx2.ts';
import { buildProps } from '../art/props.ts';
import { buildFx } from '../art/fx.ts';
import { paintGround, paintRowStrip, paintTree, paintTallGrass, STRIP_OVER } from '../art/world.ts';
import { TileMap } from '../sim/TileMap.ts';
import { buildGroveRows } from '../world/groveMap.ts';

const out = document.getElementById('out')!;
function show(label: string, c: HTMLCanvasElement, scale = 4, bg = '#5aa85a'): void {
  const t = document.createElement('div');
  t.textContent = label;
  out.appendChild(t);
  const big = document.createElement('canvas');
  big.width = c.width * scale;
  big.height = c.height * scale;
  big.style.background = bg;
  const g = big.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.drawImage(c, 0, 0, big.width, big.height);
  out.appendChild(big);
}
const parts = (new URLSearchParams(location.search).get('show') ?? 'hero').split(',');
if (parts.includes('hero')) show('hero', buildHeroAtlas().canvas, 3);
if (parts.includes('enemies')) {
  show('emberling', buildEmberling().canvas, 4);
  show('skitterling', buildSkitterling().canvas, 4);
  show('thudhorn', buildThudhorn().canvas, 3);
}
if (parts.includes('new')) {
  show('phasemoth', buildPhasemoth().canvas, 3);
  show('warden', buildWarden().canvas, 3);
  show('sentinel', buildSentinel().canvas, 3);
  show('rootbound', buildRootbound().canvas, 2);
  show('knight', buildKnight().canvas, 2);
  show('fx2', buildFx2().canvas, 3, '#2a2240');
}
if (parts.includes('props')) {
  show('props', buildProps().canvas, 3, '#3f8a4c');
  show('fx', buildFx().canvas, 3, '#1a2a35');
  const row = document.createElement('canvas');
  row.width = 200; row.height = 60;
  const g = row.getContext('2d')!;
  g.drawImage(paintTree(0), 0, 0); g.drawImage(paintTree(1), 44, 0); g.drawImage(paintTallGrass(), 90, 40);
  show('trees', row, 3);
}
if (parts.includes('ground')) {
  const [cx, cy, cw, chh] = (new URLSearchParams(location.search).get('crop') ?? '0,25,24,18').split(',').map(Number);
  const map = new TileMap(buildGroveRows());
  const ground = paintGround(map);
  const crop = document.createElement('canvas');
  crop.width = cw * 16; crop.height = chh * 16;
  const g = crop.getContext('2d')!;
  g.drawImage(ground, -cx * 16, -cy * 16);
  for (let ty = 0; ty < map.h; ty++) {
    const s = paintRowStrip(map, ty);
    if (s) g.drawImage(s, -cx * 16, (ty - cy) * 16 - STRIP_OVER);
    for (let tx = 0; tx < map.w; tx++) if (map.charAt(tx, ty) === 'T') g.drawImage(paintTree((tx + ty) % 2), (tx - cx) * 16 - 12, (ty - cy) * 16 + 16 - 50);
  }
  show('ground', crop, 3);
}
(window as unknown as { __ready: boolean }).__ready = true;
