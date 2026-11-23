/**
 * The prologue (about 24 s, skippable at once, replayable from the pause menu).
 * Loaded as its own chunk: a returning player never downloads it.
 *
 *  1. The Last Memory: a crystal in the dark, then Velmara alive; the camera rises.
 *  2. The Fracture: the music stops, a crack opens, everything freezes, the city comes apart.
 *  3. The Forgotten One: a rush through fragments, a silhouette, the Resonator lights,
 *     and for an instant other versions of the same person.
 *  4. The Awakening: black, wind, then the game opens its eyes in the Grove.
 *
 * Everything is drawn at runtime with the game's own pixel helpers and palette.
 */
import Phaser from 'phaser';
import { PAL } from '../art/palette.ts';
import { mix, PC } from '../art/pc.ts';
import { services } from '../game/services.ts';
import { N } from '../i18n/mark.ts';
import { PROLOGUE_LINES } from '../story/script.ts';
import { markSeen } from '../story/state.ts';
import { storyLayer } from '../ui/storyLayer.ts';

export interface PrologueData {
  /** Replayed from the pause menu: hand back to the running game when done. */
  replay?: boolean;
  onDone?: () => void;
}

// ------------------------------------------------------------------ art

function paintCity(): HTMLCanvasElement {
  const W = 520;
  const H = 170;
  const pc = new PC(W, H);
  const far = 0x22306a;
  const mid = 0x34428a;
  const near = 0x141a38;
  const win = 0xf6c96a;
  // far towers
  for (let x = 0; x < W; x += 9) {
    const h = 40 + ((x * 37) % 50);
    pc.rect(x, H - 70 - h, 8, h + 70, far);
  }
  // mid houses with lit windows
  for (let x = 0; x < W; x += 14) {
    const h = 26 + ((x * 53) % 34);
    const top = H - 52 - h;
    pc.rect(x, top, 13, h + 52, mid);
    for (let i = 0; i < 4; i++) pc.px(x + 2 + i * 3, top + 2, mix(mid, PAL.white, 0.15));
    for (let wy = top + 5; wy < H - 56; wy += 6) for (let wx = x + 2; wx < x + 11; wx += 4) if (((wx * 7 + wy * 13) % 5) < 3) pc.rect(wx, wy, 2, 3, win);
  }
  // the bell tower in the middle
  const tx = 246;
  pc.rect(tx, 18, 28, H, near);
  pc.rect(tx + 4, 2, 20, 18, near);
  pc.rect(tx + 12, -2, 4, 6, near);
  pc.rect(tx + 8, 24, 12, 14, 0x0b0f22);
  pc.rect(tx + 6, 50, 4, 5, win);
  pc.rect(tx + 18, 50, 4, 5, win);
  // seven bridges over the water
  pc.rect(0, H - 46, W, 6, near);
  for (let i = 0; i < 7; i++) {
    const ax = 20 + i * 72;
    pc.ellipse(ax + 26, H - 30, 24, 14, 0x0a0e1f);
    pc.rect(ax, H - 40, 4, 30, near);
  }
  pc.rect(0, H - 22, W, 22, 0x0f1d3a);
  for (let x = 0; x < W; x += 5) pc.px(x + ((x * 3) % 4), H - 18 + ((x * 7) % 12), mix(0x0f1d3a, win, 0.35));
  return pc.toCanvas();
}

function paintSprites(): { canvas: HTMLCanvasElement; frames: Record<string, [number, number, number, number]> } {
  const pc = new PC(64, 16);
  const frames: Record<string, [number, number, number, number]> = {};
  // a person on the bridge (5×9)
  pc.cell(0, 0, 5, 9);
  pc.rect(1, 3, 3, 5, 0x3a4a80);
  pc.ellipse(2, 1.5, 1.5, 1.5, PAL.skin);
  pc.rect(1, 8, 1, 1, PAL.ink);
  pc.rect(3, 8, 1, 1, PAL.ink);
  frames.person = [0, 0, 5, 9];
  // the bell (9×8)
  pc.cell(6, 0, 9, 8);
  pc.ellipse(4, 4, 4, 4, PAL.brass);
  pc.rect(0, 4, 9, 4, PAL.brass);
  pc.rect(1, 6, 7, 2, PAL.brassDark);
  pc.px(4, 7, PAL.brassDark);
  frames.bell = [6, 0, 9, 8];
  // a bird, two wing frames (7×4)
  for (let f = 0; f < 2; f++) {
    pc.cell(16 + f * 8, 0, 7, 4);
    pc.px(3, 2, PAL.ink);
    pc.px(4, 2, PAL.ink);
    if (f === 0) {
      pc.line(0, 0, 3, 2, PAL.ink);
      pc.line(6, 0, 4, 2, PAL.ink);
    } else {
      pc.line(0, 3, 3, 2, PAL.ink);
      pc.line(6, 3, 4, 2, PAL.ink);
    }
    frames[`bird${f}`] = [16 + f * 8, 0, 7, 4];
  }
  // a fragment pixel
  pc.cell(32, 0, 2, 2);
  pc.rect(0, 0, 2, 2, PAL.white);
  frames.px = [32, 0, 2, 2];
  // a shard of time (6×6 diamond)
  pc.cell(36, 0, 7, 7);
  for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) if (Math.abs(x - 3) + Math.abs(y - 3) <= 3) pc.px(x, y, x < 3 ? PAL.riftLight : PAL.rift);
  frames.shard = [36, 0, 7, 7];
  return { canvas: pc.toCanvas(), frames };
}

// ------------------------------------------------------------------ scene

export class PrologueScene extends Phaser.Scene {
  private opts!: PrologueData;
  private finished = false;
  private removeSkip: (() => void) | null = null;

  constructor() {
    super('prologue');
  }

  init(data: PrologueData): void {
    this.opts = data ?? {};
    this.finished = false;
  }

  create(): void {
    const s = services();
    const story = storyLayer(s.ui);
    const W = this.scale.width;
    const H = this.scale.height;
    const cx = W / 2;
    const cy = H / 2;
    s.cg.loadingStop();
    this.cameras.main.setBackgroundColor('#04050b');
    if (!this.textures.exists('pro_city')) this.textures.addCanvas('pro_city', paintCity());
    if (!this.textures.exists('pro')) {
      const sp = paintSprites();
      const tex = this.textures.addCanvas('pro', sp.canvas)!;
      for (const [k, [x, y, w, h]] of Object.entries(sp.frames)) tex.add(k, 0, x, y, w, h);
    }
    story.bars(true);
    this.removeSkip = story.skip(() => this.finish());
    s.audio.playTrack('theme');
    const say = (text: string, sec: number) => void story.subtitle({ who: 'voice', text, name: '' }, sec);
    const at = (t: number, fn: () => void) => this.time.delayedCall(t * 1000, () => !this.finished && fn());

    // ---------------------------------------------------------- 1. The Last Memory
    const crystal = this.add.image(cx, cy, 'chars', 'memory0').setScale(2).setAlpha(0);
    const halo = this.add.image(cx, cy - 4, 'fx', 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(0xa98cff).setScale(3).setAlpha(0);
    this.tweens.add({ targets: [crystal, halo], alpha: 1, duration: 1400 });
    this.tweens.add({ targets: crystal, y: cy - 3, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    at(1.0, () => say(PROLOGUE_LINES.last, 3.6));

    const world = this.add.container(0, 0).setAlpha(0);
    const sky = this.add.graphics();
    sky.fillGradientStyle(0x0a1030, 0x0a1030, 0x3a2f6a, 0x3a2f6a, 1);
    sky.fillRect(-20, -H, W + 40, H * 2 + 20);
    const stars = this.add.graphics();
    for (let i = 0; i < 70; i++) stars.fillStyle(0xe8ecf2, 0.3 + ((i * 17) % 7) / 10).fillRect((i * 97) % W, -H + ((i * 53) % (H * 1.6)), 1, 1);
    const base = H + 4; // the bridges and the water stay in view
    const city = this.add.image(cx, base, 'pro_city').setOrigin(0.5, 1);
    const bell = this.add.image(cx, base - 170 + 26, 'pro', 'bell').setOrigin(0.5, 0);
    const people: Phaser.GameObjects.Image[] = [];
    const walkers: Phaser.Tweens.Tween[] = [];
    for (let i = 0; i < 7; i++) {
      const x0 = cx - 230 + i * 70;
      const p = this.add.image(x0, base - 46, 'pro', 'person').setOrigin(0.5, 1).setTint([0xffffff, 0xd8c0a0, 0xa0c0ff][i % 3]);
      people.push(p);
      walkers.push(this.tweens.add({ targets: p, x: x0 + (i % 2 ? 26 : -26), duration: 2600 + i * 200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }));
    }
    const bird = this.add.sprite(cx - 120, cy - 30, 'pro', 'bird0');
    const birdFly = this.tweens.add({ targets: bird, x: cx + 140, y: cy - 60, duration: 7000 });
    const flap = this.time.addEvent({ delay: 160, loop: true, callback: () => bird.setFrame(bird.frame.name === 'bird0' ? 'bird1' : 'bird0') });
    const swing = this.tweens.add({ targets: bell, angle: { from: -24, to: 24 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    world.add([sky, stars, city, bell, ...people, bird]);
    world.sendToBack(stars);
    world.sendToBack(sky);
    at(2.8, () => {
      this.tweens.add({ targets: world, alpha: 1, duration: 1600 });
      this.tweens.add({ targets: [crystal, halo], alpha: 0, duration: 1600 });
      s.audio.play('bell');
    });
    // the camera rises toward the sky
    at(4.4, () => this.tweens.add({ targets: world, y: 60, duration: 3000, ease: 'Sine.easeInOut' }));

    // ---------------------------------------------------------- 2. The Fracture
    const crack = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    const crackPts: [number, number][] = [];
    for (let i = 0; i <= 12; i++) crackPts.push([cx - 170 + i * 28 + ((i * 7) % 3) * 4, cy - 70 + ((i * 41) % 5) * 5 - (i % 2) * 7]);
    at(7.4, () => {
      s.audio.stopMusic();
      s.audio.play('rift');
      let n = 0;
      this.time.addEvent({
        delay: 55,
        repeat: crackPts.length - 2,
        callback: () => {
          n++;
          crack.clear();
          for (const [w, c, a] of [[5, 0x7a52d6, 0.35], [2, 0xa98cff, 0.8], [1, 0xffffff, 1]] as const) {
            crack.lineStyle(w, c, a).beginPath();
            crack.moveTo(crackPts[0][0], crackPts[0][1]);
            for (let k = 1; k <= n; k++) crack.lineTo(crackPts[k][0], crackPts[k][1]);
            crack.strokePath();
          }
        },
      });
    });
    // everything stops
    at(8.2, () => {
      s.audio.play('freeze');
      swing.pause();
      birdFly.pause();
      flap.remove();
      for (const t of walkers) t.pause();
      this.cameras.main.flash(180, 220, 210, 255);
      world.each((o: Phaser.GameObjects.GameObject) => (o as unknown as Phaser.GameObjects.Components.Tint).setTint?.(0xb8c4ff));
    });
    at(8.6, () => say(PROLOGUE_LINES.fracture, 3.8));
    // the city comes apart into particles of time
    at(10.6, () => {
      s.audio.play('collapse');
      const shards = this.add.particles(0, 0, 'pro', {
        frame: ['px', 'shard'],
        x: { min: cx - 230, max: cx + 230 },
        y: { min: cy - 10, max: H },
        lifespan: 2600,
        speedY: { min: -60, max: -10 },
        speedX: { min: -25, max: 25 },
        scale: { start: 1, end: 0.3 },
        alpha: { start: 1, end: 0 },
        tint: [0xa98cff, 0xe6dcff, 0x7fd8ff],
        quantity: 6,
        frequency: 40,
        duration: 2200,
        blendMode: 'ADD',
      });
      shards.setDepth(5);
      this.tweens.add({ targets: [city, bell, ...people], alpha: 0, duration: 2400 });
      this.tweens.add({ targets: [sky, stars, crack], alpha: 0, duration: 2600, delay: 400 });
      this.tweens.add({ targets: bird, alpha: 0, duration: 800 });
    });

    // ---------------------------------------------------------- 3. The Forgotten One
    at(13.2, () => {
      const rush = this.add.particles(cx, cy, 'pro', {
        frame: ['shard', 'px'],
        lifespan: 900,
        speed: { min: 160, max: 320 },
        angle: { min: 0, max: 360 },
        scale: { start: 0.4, end: 2.2 },
        alpha: { start: 0.9, end: 0 },
        tint: [0xa98cff, 0x7fd8ff, 0xe6dcff],
        frequency: 18,
        duration: 2400,
        blendMode: 'ADD',
      });
      rush.setDepth(2);
      s.audio.play('rewind');
    });
    const hero = this.add.image(cx, cy + 34, 'hero', 'down_idle0').setOrigin(0.5, 1).setScale(2).setTint(0x221a40).setAlpha(0).setDepth(4);
    const core = this.add.image(cx + 12, cy + 2, 'fx', 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(0xb89cff).setScale(0.2).setAlpha(0).setDepth(5);
    at(15.0, () => this.tweens.add({ targets: hero, alpha: 1, duration: 900 }));
    at(16.2, () => {
      hero.setFrame('down_cast0');
      s.audio.play('attune');
      this.tweens.add({ targets: core, alpha: 1, scale: 1.4, duration: 500, ease: 'Back.easeOut' });
      this.tweens.add({ targets: core, scale: 1.1, duration: 600, yoyo: true, repeat: -1, delay: 500 });
    });
    // other versions of the same person, for an instant
    const poses: [number, number, string][] = [
      [-92, 18, 'right_walk0'],
      [88, 10, 'left_attack1'],
      [-54, -40, 'up_idle0'],
      [62, -46, 'down_dodge0'],
    ];
    at(17.2, () => {
      poses.forEach(([dx, dy, frame], i) => {
        const g = this.add.image(cx + dx, cy + 34 + dy, 'hero', frame).setOrigin(0.5, 1).setScale(1.6).setTint(0xc8b4ff).setAlpha(0).setDepth(3);
        this.tweens.add({ targets: g, alpha: 0.6, duration: 260, delay: i * 140, yoyo: true, hold: 900 });
      });
      say(PROLOGUE_LINES.forgotten, 3.4);
    });

    // ---------------------------------------------------------- 4. The Awakening
    at(20.6, () => {
      this.cameras.main.fadeOut(900, 4, 5, 11);
      s.audio.play('wind');
    });
    at(23.2, () => this.finish());
  }

  /** Ends the prologue (or its skip): the game takes over at once. */
  private finish(): void {
    if (this.finished) return;
    this.finished = true;
    const s = services();
    const story = storyLayer(s.ui);
    this.removeSkip?.();
    story.clearSubtitle();
    story.bars(false);
    this.time.removeAllEvents();
    if (this.opts.replay) {
      this.opts.onDone?.();
      this.scene.stop();
      return;
    }
    markSeen(s.save, 'scene:prologue');
    s.store.save(s.save, true);
    this.scene.start('game', { awaken: true });
  }
}

export const PROLOGUE_TITLE = N('Watch the prologue');
