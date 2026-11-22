import Phaser from 'phaser';
import { registerTextures } from '../render/textures.ts';

/**
 * Cover art for the CrazyGames store, composed from the game's own pixel art at a large
 * integer scale (direction A: the hero raising the Resonator while two echoes fuse,
 * a Fracture splitting the night behind). Rendered in the browser and saved by
 * tools/covers.mjs. Only the title as text, as the store guidelines ask.
 * Open with ?cover=landscape | portrait | square.
 */
export type CoverKind = 'landscape' | 'portrait' | 'square';
export const COVER_SIZE: Record<CoverKind, [number, number]> = { landscape: [1920, 1080], portrait: [800, 1200], square: [800, 800] };

class CoverScene extends Phaser.Scene {
  private kind: CoverKind;
  constructor(kind: CoverKind) {
    super('cover');
    this.kind = kind;
  }

  create(): void {
    registerTextures(this);
    const [W, H] = COVER_SIZE[this.kind];
    const K = this.kind;
    const ADD = Phaser.BlendModes.ADD;

    // night sky over the grove, a violet fracture-glow behind everything
    const bg = this.add.graphics();
    bg.fillGradientStyle(0x1d1446, 0x1d1446, 0x0a1a1d, 0x0a1a1d, 1);
    bg.fillRect(0, 0, W, H);
    const heroX = K === 'landscape' ? W * 0.66 : W * 0.5;
    const heroBottom = K === 'landscape' ? H * 0.9 : K === 'portrait' ? H * 0.93 : H * 0.96;
    const S = Math.round((K === 'landscape' ? H * 0.6 : K === 'portrait' ? H * 0.46 : H * 0.54) / 28);
    const heroTop = heroBottom - 28 * S;
    this.add.image(heroX, heroTop + 6 * S, 'fx', 'glow').setBlendMode(ADD).setTint(0x7a52d6).setScale((W / 32) * 1.1).setAlpha(0.55);
    this.add.image(heroX, heroBottom, 'fx', 'glow').setBlendMode(ADD).setTint(0x3fc1b0).setScale(W / 60, H / 120).setAlpha(0.35);

    // stars
    const stars = this.add.graphics();
    for (let i = 0; i < 160; i++) {
      const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
      const y = (Math.sin(i * 78.233) * 12345.6789) % 1;
      stars.fillStyle(i % 7 === 0 ? 0xd8c8ff : 0xffffff, 0.35 + (i % 5) * 0.12).fillRect(Math.abs(x) * W, Math.abs(y) * H * 0.7, i % 11 === 0 ? 3 : 2, i % 11 === 0 ? 3 : 2);
    }

    // the Fracture: a jagged rift splitting the sky behind the hero
    const crack: [number, number][] = [];
    const n = 14;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = K === 'landscape' ? W * (0.98 - t * 0.62) : W * (0.92 - t * 0.84);
      const y = H * (0.02 + t * (K === 'landscape' ? 0.7 : 0.62)) + (i % 2 ? -1 : 1) * H * 0.025;
      crack.push([x, y]);
    }
    const rift = this.add.graphics();
    for (const [w, c, a] of [
      [Math.round(W / 40), 0x3b2670, 0.9],
      [Math.round(W / 90), 0x7a52d6, 1],
      [Math.max(3, Math.round(W / 300)), 0xe6dcff, 1],
    ] as [number, number, number][]) {
      rift.lineStyle(w, c, a);
      rift.beginPath();
      rift.moveTo(crack[0][0], crack[0][1]);
      for (const [x, y] of crack.slice(1)) rift.lineTo(x, y);
      rift.strokePath();
    }
    for (const [x, y] of crack) this.add.image(x, y, 'fx', 'glow').setBlendMode(ADD).setTint(0xa98cff).setScale(W / 260).setAlpha(0.5);
    // shards of the broken world drifting out of the rift
    for (let i = 0; i < 12; i++) {
      const [x, y] = crack[1 + i];
      // keep the shards clear of the hero, the fusion and the title
      const fx = x + (i % 2 ? 1 : -1) * W * 0.05;
      const fy = y + H * 0.03;
      const titleY = K === 'landscape' ? H * 0.42 : H * 0.12;
      const titleX = K === 'landscape' ? W * 0.29 : W * 0.5;
      const nearTitle = Math.abs(fx - titleX) < W * 0.3 && Math.abs(fy - titleY) < H * 0.24;
      if (Math.hypot(fx - heroX, fy - (heroTop - S * 3)) < Math.min(W, H) * 0.42 || nearTitle) continue;
      this.add
        .image(fx, fy, 'fx2', `fragment${i % 3}`)
        .setScale(S * 0.45)
        .setAlpha(0.9)
        .setRotation(i % 2 ? 0.2 : -0.15);
    }

    // the forest frames the scene: dark canopies on both sides, grass at the hero's feet
    for (let i = 0; i < 6; i++) {
      const left = i % 2 === 0;
      const x = left ? W * (0.02 + i * 0.03) : W * (0.98 - i * 0.03);
      const sc = (H / 50) * (1 - i * 0.06);
      this.add.image(x, H + sc * 4, `tree${i % 2}`, 't').setOrigin(0.5, 1).setScale(sc).setTint(i < 2 ? 0x16302a : 0x1f4234).setFlipX(!left);
    }
    const ground = this.add.graphics();
    ground.fillStyle(0x10261f, 1).fillEllipse(heroX, heroBottom + S * 2, 34 * S, 9 * S);
    ground.fillStyle(0x000000, 0.45).fillEllipse(heroX, heroBottom - S * 0.5, 14 * S, 3.5 * S);

    // the two echoes fusing above the hero's raised Resonator
    const mergeX = heroX + (K === 'landscape' ? -1 : 0) * S * 1;
    const mergeY = heroTop - S * 4.5;
    const orbs: [string, number, number][] = [
      ['orb_ember', -1, 0xf2a65a],
      ['orb_blink', 1, 0x7fd8ff],
    ];
    const arcs = this.add.graphics().setBlendMode(ADD);
    for (const [frame, side, tint] of orbs) {
      const ox = mergeX + side * S * 11;
      const oy = mergeY + S * 3;
      // the arc each echo draws toward the fusion point
      for (const [w, a] of [
        [S * 1.6, 0.35],
        [S * 0.6, 0.9],
      ] as [number, number][]) {
        const curve = new Phaser.Curves.QuadraticBezier(new Phaser.Math.Vector2(ox, oy), new Phaser.Math.Vector2(ox + side * -S * 2, mergeY - S * 7), new Phaser.Math.Vector2(mergeX, mergeY));
        arcs.lineStyle(w, tint, a);
        curve.draw(arcs, 32);
      }
      this.add.image(ox, oy, 'fx', 'glow').setBlendMode(ADD).setTint(tint).setScale(S * 0.55).setAlpha(0.9);
      this.add.image(ox, oy, 'props', frame).setScale(S * 0.38);
    }
    this.add.image(mergeX, mergeY, 'fx', 'glow').setBlendMode(ADD).setTint(0xc7a4ff).setScale(S * 0.9);
    this.add.image(mergeX, mergeY, 'fx', 'glow').setBlendMode(ADD).setTint(0xffffff).setScale(S * 0.35);
    // sparks thrown out of the fusion
    const sp = this.add.graphics().setBlendMode(ADD);
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      const r = S * (2.5 + (i % 4) * 1.6);
      sp.fillStyle(i % 3 === 0 ? 0xf2a65a : i % 3 === 1 ? 0x7fd8ff : 0xffffff, 0.9).fillRect(mergeX + Math.cos(a) * r, mergeY + Math.sin(a) * r * 0.8, Math.max(3, S * 0.45), Math.max(3, S * 0.45));
    }

    // the hero, at a whole-pixel scale so the pixel art stays crisp
    this.add.image(heroX, heroBottom, 'hero', 'down_cast0').setOrigin(0.5, 1).setScale(S);
    this.add.image(heroX, heroBottom - 14 * S, 'fx', 'glow').setBlendMode(ADD).setTint(0xffe0a0).setScale(S * 0.7).setAlpha(0.18);

    // the title: the only words on the cover
    const size = K === 'landscape' ? Math.round(H * 0.17) : Math.round(W * 0.165);
    const tx = K === 'landscape' ? W * 0.29 : W * 0.5;
    const ty = K === 'landscape' ? H * 0.42 : K === 'portrait' ? H * 0.12 : H * 0.12;
    const title = this.add
      .text(tx, ty, 'ECHOBORN', { fontFamily: '"Pixelify Sans", sans-serif', fontSize: `${size}px`, fontStyle: '600', color: '#f6e7c1', stroke: '#24123f', strokeThickness: Math.round(size / 7) })
      .setOrigin(0.5)
      .setShadow(0, Math.round(size / 14), '#0b0718', 0, true, false);
    this.add.image(tx, ty, 'fx', 'glow').setBlendMode(ADD).setTint(0xa07cff).setScale(size / 9, size / 30).setAlpha(0.35).setDepth(-1);
    // a thin fracture line under the title ties it to the game's mark
    const ul = this.add.graphics();
    const half = title.width * 0.42;
    ul.lineStyle(Math.max(3, size / 22), 0xa07cff, 1);
    ul.beginPath();
    ul.moveTo(tx - half, ty + size * 0.62);
    for (let i = 1; i <= 8; i++) ul.lineTo(tx - half + ((half * 2) / 8) * i, ty + size * 0.62 + (i % 2 ? -size * 0.05 : size * 0.04));
    ul.strokePath();
    (window as unknown as { __coverReady?: boolean }).__coverReady = true;
  }
}

export async function startCover(kind: CoverKind): Promise<void> {
  const [W, H] = COVER_SIZE[kind];
  try {
    await document.fonts.load(`600 64px "Pixelify Sans"`);
  } catch {
    /* fall back to the system font */
  }
  document.getElementById('ui')?.remove();
  document.getElementById('boot')?.remove();
  new Phaser.Game({ type: Phaser.WEBGL, parent: 'game', width: W, height: H, pixelArt: true, roundPixels: true, backgroundColor: '#0a1a1d', banner: false, audio: { noAudio: true }, scale: { mode: Phaser.Scale.NONE }, scene: [new CoverScene(kind)] });
}
