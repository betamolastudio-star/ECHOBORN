import Phaser from 'phaser';
import { BAL, TILE } from '../config/balance.ts';
import { dir4FromAngle, hash2, lerp } from '../core/math.ts';
import { paintGround, paintRowStrip, STRIP_OVER } from '../art/world.ts';
import type { Audio } from '../audio/Audio.ts';
import type { Actor } from '../sim/Actor.ts';
import { Blast, EmberSeed, EnemyBomb, Ghost, Phantom, Wave, type Effect } from '../sim/echo/effects.ts';
import { AnchorBolt, OrbitGroup, RecallDisc, Rewind, Tether, Zone } from '../sim/echo/prims.ts';
import { Hazard, Shard } from '../sim/hazards.ts';
import { EchoWarden } from '../sim/enemies2.ts';
import { DriftSpan, FallenSpan, Lever, ResinPod, RootSocket } from '../sim/props2.ts';
import { ECHOES } from '../sim/echo/data.ts';
import type { Enemy } from '../sim/enemies.ts';
import type { Player } from '../sim/Player.ts';
import { Boulder, Bramble, Gate, Lantern, Pickup, Plate, Shrine, Sign, type Prop } from '../sim/props.ts';
import type { Fx, World } from '../sim/World.ts';
import { Building, Station, TrainingDummy, Villager } from '../sim/refuge.ts';
import { Keepsake, MemoryEcho, StoryNpc } from '../sim/story.ts';
import { CrackedWall, Residue, ResidueSocket } from '../sim/residue.ts';
import { Altar, RunPortal } from '../sim/runProps.ts';
import { ELITE_TINT, type EliteTrait } from '../sim/elite.ts';
import { Archivist, Erasure, HostileEcho, TemporalCopy, TimeField } from '../sim/archivist.ts';
import { addSheet } from './textures.ts';
import { SecretsView } from './SecretsView.ts';
import { GhostSpan, ReflectBridge, SettleSteps } from '../sim/secrets.ts';

const D_GROUND = -100000;
const D_DECAL = -50000;
const D_SHADOW = -40000;
const D_TOP = 100000;

const ENEMY_POSES: Record<string, string[]> = {
  emberling: ['idle0', 'idle1', 'walk0', 'walk1', 'windup', 'lunge', 'hurt', 'spawn'],
  skitterling: ['idle0', 'walk0', 'walk1', 'windup', 'lunge', 'hurt', 'spawn'],
  thudhorn: ['idle0', 'walk0', 'walk1', 'windup', 'lunge', 'stunned', 'hurt', 'spawn'],
  phasemoth: ['idle0', 'idle1', 'walk0', 'walk1', 'windup', 'lunge', 'hurt', 'vulnerable', 'spawn'],
  warden: ['idle0', 'idle1', 'walk0', 'walk1', 'windup', 'lunge', 'hurt', 'attune', 'spawn'],
  sentinel: ['idle0', 'idle1', 'windup', 'lunge', 'hurt', 'vulnerable', 'spawn'],
  rootbound: ['idle0', 'idle1', 'windup', 'lunge', 'exhausted', 'hurt', 'spawn'],
  knight: ['idle0', 'idle1', 'walk0', 'walk1', 'windup', 'lunge', 'dash', 'vulnerable', 'hurt', 'spawn'],
  archivist: ['idle0', 'idle1', 'cast', 'attack', 'hurt', 'spawn'],
};
const VILLAGER_SPRITE: Record<string, string> = { smith: 'Smith', carto: 'Carto', scribe: 'Scribe', kid: 'Kid' };
const SHADOW: Record<string, string> = { archivist: 'fx_shadowL', thudhorn: 'fx_shadowL', rootbound: 'fx_shadowL', knight: 'fx_shadowL', warden: 'fx_shadowM', sentinel: 'fx_shadowM' };
const CATEGORY_TINT: Record<string, number> = { flame: 0xf2a65a, force: 0x63d2c0, space: 0x7fd8ff, time: 0xc7a4ff };
const HAZARD_TINT: Record<string, number> = { roots: 0xd0603a, beam: 0xa98cff, slash: 0xff4a4a, scar: 0xff6ad0, slam: 0xff7a3a, resonance: 0x63d2c0 };
const MAX_TRANSIENTS = 140;

const hexNum = (s: string) => parseInt(s.slice(1), 16);

import type { Transient } from './SecretsView.ts';

interface ActorView {
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Image;
}

export class WorldRenderer {
  private readonly scene: Phaser.Scene;
  private readonly world: World;
  private readonly audio: Audio;
  private player!: ActorView;
  private playerGlow!: Phaser.GameObjects.Image;
  private enemyViews = new Map<number, ActorView>();
  private propViews = new Map<number, Phaser.GameObjects.Image[]>();
  private pickupViews = new Map<number, Phaser.GameObjects.Image[]>();
  private effectViews = new Map<number, Phaser.GameObjects.Image | Phaser.GameObjects.Sprite>();
  private trees: { img: Phaser.GameObjects.Image; x: number; y: number }[] = [];
  private grass: { img: Phaser.GameObjects.Image; x: number; y: number; ph: number }[] = [];
  private water: { img: Phaser.GameObjects.Image; ph: number }[] = [];
  private gGround: Phaser.GameObjects.Graphics;
  private gTop: Phaser.GameObjects.Graphics;
  private transients: Transient[] = [];
  private sparks: Phaser.GameObjects.Particles.ParticleEmitter;
  private puffs: Phaser.GameObjects.Particles.ParticleEmitter;
  private wisp: Phaser.GameObjects.Image;
  private wispCore: Phaser.GameObjects.Image;
  private wispPos = { x: 0, y: 0 };
  private ribbonGhost: Phaser.GameObjects.Sprite;
  private time = 0;
  private ambientT = 0;
  shakeEnabled = true;
  /** Called when a boss is announced (the game layer shows its name). */
  onBossIntro: (name: string) => void = () => {};
  private halos = new Map<number, Phaser.GameObjects.Image>();
  private fragments: { img: Phaser.GameObjects.Image; x: number; y: number; ph: number; sp: number }[] = [];
  private fogs: { img: Phaser.GameObjects.Image; x: number; y: number; sp: number }[] = [];
  /** 0 = the Fracture loose, 1 = quiet (after the area's boss): thinner mist, gentler drift. */
  private calm = 0;
  private calmTarget = 0;
  /** Hides the guide wisp (e.g. during the intro beat). */
  wispVisible = true;
  /** 0..1: how much of the Heart Crystal has mended (story progress). */
  heartMend = 0;
  /** The Last Page was read: the mended Heart keeps a violet vein. */
  heartVein = false;
  /** Interaction markers are hidden while a story scene plays. */
  promptsHidden = false;
  /** Screen-space colour grade (warm light above, cool shade below). */
  private grade: Phaser.GameObjects.Image | null = null;
  /** Soft sun shafts through the canopy (green areas). */
  private shafts: { img: Phaser.GameObjects.Image; a: number; ph: number }[] = [];
  /** A faint pool of light at the hero's feet: it lifts the hero off the ground. */
  private playerPool!: Phaser.GameObjects.Image;
  /** Phase 7: decor, secret props, micro events and the new cinematic effects. */
  readonly secrets: SecretsView;

  /** Which ambience the area has (butterflies only fly in green places). */
  private ambienceKind: 'grove' | 'crossing' = 'grove';

  /** Cosmetic scarf (null = the default teal). */
  setScarf(id: string | null): void {
    const key = id && this.scene.textures.exists(`hero_${id}`) ? `hero_${id}` : 'hero';
    const frame = this.player.sprite.frame.name;
    this.player.sprite.setTexture(key, frame);
    this.ribbonGhost.setTexture(key, frame);
  }

  constructor(scene: Phaser.Scene, world: World, audio: Audio, areaId = 'grove', ambience: 'grove' | 'crossing' = areaId === 'crossing' ? 'crossing' : 'grove') {
    this.scene = scene;
    this.world = world;
    this.audio = audio;
    const map = world.map;

    // bridges that appear and vanish are sprites, so the baked ground shows the void under them
    const dynamicVoid = new Set<string>();
    for (const p of world.props) if (p instanceof DriftSpan || p instanceof FallenSpan || p instanceof GhostSpan) for (const [tx, ty] of p.tiles) dynamicVoid.add(`${tx},${ty}`);
    // a bridge the pond remembered stays painted as water: its planks are sprites
    const paintAs = new Map<string, string>();
    for (const p of world.props) if (p instanceof ReflectBridge || p instanceof SettleSteps) for (const [tx, ty] of p.tiles) paintAs.set(`${tx},${ty}`, '~');
    // ground and baked rows (texture keys are per area so nothing stale survives a switch)
    const gKey = `ground_${areaId}`;
    const ground = paintGround(map, dynamicVoid, paintAs);
    addSheet(scene, gKey, ground, { g: [0, 0, ground.width, ground.height] });
    scene.add.image(0, 0, gKey, 'g').setOrigin(0).setDepth(D_GROUND);
    for (let ty = 0; ty < map.h; ty++) {
      const s = paintRowStrip(map, ty);
      if (!s) continue;
      const key = `strip_${areaId}_${ty}`;
      addSheet(scene, key, s, { s: [0, 0, s.width, s.height] });
      scene.add.image(0, ty * TILE - STRIP_OVER, key, 's').setOrigin(0).setDepth((ty + 1) * TILE);
    }
    this.ambienceKind = ambience;
    if (ambience === 'crossing') this.buildCrossingAmbience();
    // trees, tall grass, water shimmer
    for (let ty = 0; ty < map.h; ty++) {
      for (let tx = 0; tx < map.w; tx++) {
        const ch = map.charAt(tx, ty);
        const x = tx * TILE + 8;
        const y = ty * TILE + 15;
        if (ch === 'T') {
          const img = scene.add.image(x, y + 2, `tree${(tx + ty) % 2}`, 't').setOrigin(0.5, 1).setDepth(y);
          if (hash2(tx, ty, 1) < 0.5) img.setFlipX(true);
          this.trees.push({ img, x, y });
        } else if (ch === ',') {
          for (let k = 0; k < 2; k++) {
            const gx = tx * TILE + 3 + hash2(tx, ty, k) * 10;
            const gy = ty * TILE + 6 + k * 7 + hash2(tx, ty, k + 4) * 3;
            const img = scene.add.image(gx, gy, 'tallgrass', 'g1').setOrigin(0.5, 1).setDepth(gy);
            this.grass.push({ img, x: gx, y: gy, ph: hash2(tx, ty, 9) * 6 });
          }
        } else if (ch === '~' && hash2(tx, ty, 3) < 0.6) {
          const img = scene.add.image(tx * TILE, ty * TILE, 'shimmer', 'w0').setOrigin(0).setDepth(D_DECAL).setAlpha(0.8);
          this.water.push({ img, ph: hash2(tx, ty, 4) * 4 });
        }
      }
    }

    this.gGround = scene.add.graphics().setDepth(D_DECAL + 10);
    this.gTop = scene.add.graphics().setDepth(D_TOP);

    // player
    this.player = this.makeActorView('hero', 'down_idle0', 'fx_shadowS');
    this.playerGlow = scene.add.image(0, 0, 'fx', 'glow').setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setDepth(D_TOP - 1);
    this.ribbonGhost = scene.add.sprite(0, 0, 'hero', 'down_idle0').setOrigin(0.5, 1).setTint(0xc7a4ff).setAlpha(0).setDepth(D_DECAL + 20);

    // particles
    this.sparks = scene.add.particles(0, 0, 'fx', {
      frame: 'fx_px',
      maxParticles: 260,
      lifespan: { min: 250, max: 520 },
      speed: { min: 40, max: 130 },
      scale: { start: 1, end: 0 },
      alpha: { start: 1, end: 0.2 },
      gravityY: 160,
      emitting: false,
    });
    this.sparks.setDepth(D_TOP - 5);
    this.puffs = scene.add.particles(0, 0, 'fx', {
      frame: 'fx_puff',
      maxParticles: 120,
      lifespan: { min: 300, max: 600 },
      speed: { min: 10, max: 40 },
      scale: { start: 0.9, end: 0.2 },
      alpha: { start: 0.55, end: 0 },
      tint: 0xe8e2d0,
      emitting: false,
    });
    this.puffs.setDepth(D_TOP - 6);

    // the guide wisp
    this.wisp = scene.add.image(0, 0, 'fx', 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(0xc7a4ff).setScale(0.7).setDepth(D_TOP - 2);
    this.wispCore = scene.add.image(0, 0, 'fx', 'fx_spark').setTint(0xffffff).setDepth(D_TOP - 1);
    this.wispPos = { x: world.player.x, y: world.player.y - 30 };

    // a warm light wash from the upper left, fixed to the screen
    const cam = scene.cameras.main;
    scene.add
      .image(0, 0, 'fx', 'glow')
      .setScrollFactor(0)
      .setOrigin(0.5)
      .setScale(18)
      .setTint(ambience === 'crossing' ? 0xb8a8ff : 0xffe2a8)
      .setAlpha(ambience === 'crossing' ? 0.1 : 0.13)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(D_TOP + 10);
    this.buildAtmosphere(ambience);
    this.secrets = new SecretsView({
      scene,
      world,
      time: () => this.time,
      gTop: this.gTop,
      gGround: this.gGround,
      spark: (x, y, t, n, sp) => this.spark(x, y, t, n, sp),
      puff: (x, y, n) => this.puff(x, y, n),
      flashGlow: (x, y, t, sc, l) => this.flashGlow(x, y, t, sc, l),
      ring: (x, y, t, a, b, l) => this.ring(x, y, t, a, b, l),
      push: (t) => this.pushTransient(t),
      prompt: (x, y, p) => this.drawPrompt(x, y, p),
      sfx: (id, x, y) => audio.play(id, x, y),
    });
    if (scene.game.renderer.type === Phaser.WEBGL) {
      try {
        cam.postFX.addVignette(0.5, 0.5, 0.92, 0.28);
      } catch {
        /* postFX not available */
      }
    }
  }

  /**
   * Atmosphere (Phase 5): a vertical colour grade per region, sun shafts through the
   * canopy in green areas, and a light pool under the hero. Cheap: a handful of images.
   */
  private buildAtmosphere(ambience: 'grove' | 'crossing'): void {
    const scene = this.scene;
    const key = `grade_${ambience}`;
    if (!scene.textures.exists(key)) {
      const c = document.createElement('canvas');
      c.width = 4;
      c.height = 128;
      const g = c.getContext('2d')!;
      const gr = g.createLinearGradient(0, 0, 0, 128);
      if (ambience === 'crossing') {
        gr.addColorStop(0, 'rgba(190,170,255,0.08)');
        gr.addColorStop(0.5, 'rgba(0,0,0,0)');
        gr.addColorStop(1, 'rgba(24,14,60,0.34)');
      } else {
        gr.addColorStop(0, 'rgba(255,224,160,0.12)');
        gr.addColorStop(0.5, 'rgba(0,0,0,0)');
        gr.addColorStop(1, 'rgba(8,28,36,0.3)');
      }
      g.fillStyle = gr;
      g.fillRect(0, 0, 4, 128);
      scene.textures.addCanvas(key, c);
    }
    this.grade = scene.add.image(0, 0, key).setOrigin(0).setScrollFactor(0).setDepth(D_TOP + 9);
    this.playerPool = scene.add
      .image(0, 0, 'fx', 'glow')
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(ambience === 'crossing' ? 0xb8a8ff : 0xffe0a0)
      .setAlpha(0.16)
      .setScale(1.5, 0.8)
      .setDepth(D_DECAL + 30);
    if (ambience !== 'grove') return;
    // sun shafts: only over open ground, never inside the forest walls
    const map = this.world.map;
    let n = 0;
    for (let ty = 3; ty < map.h - 3 && n < 9; ty += 5)
      for (let tx = 3; tx < map.w - 3 && n < 9; tx += 7) {
        const ch = map.charAt(tx, ty);
        if (ch === 'F' || ch === 'v' || ch === '~' || hash2(tx, ty, 91) > 0.4) continue;
        const img = scene.add
          .image(tx * TILE, ty * TILE, 'fx', 'glow')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0xfff0c0)
          .setScale(1.6 + hash2(tx, ty, 92) * 1.2, 11)
          .setRotation(0.42)
          .setDepth(D_TOP - 25)
          .setAlpha(0);
        this.shafts.push({ img, a: 0.05 + hash2(tx, ty, 93) * 0.05, ph: hash2(tx, ty, 94) * 6 });
        n++;
      }
  }

  /** Floating islands drifting through the void, and slow banks of fracture mist. */
  private buildCrossingAmbience(): void {
    const map = this.world.map;
    let n = 0;
    for (let ty = 2; ty < map.h - 2 && n < 26; ty += 3) {
      for (let tx = 2; tx < map.w - 2 && n < 26; tx += 4) {
        if (map.charAt(tx, ty) !== 'v' || hash2(tx, ty, 71) > 0.16) continue;
        let clear = true;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) if (map.charAt(tx + dx, ty + dy) !== 'v') clear = false;
        if (!clear) continue;
        const x = tx * TILE + 8;
        const y = ty * TILE + 8;
        const img = this.scene.add.image(x, y, 'fx2', `fragment${n % 3}`).setDepth(D_DECAL - 20).setAlpha(0.85).setScale(n % 4 === 0 ? 1 : 0.75);
        this.fragments.push({ img, x, y, ph: hash2(tx, ty, 2) * 6, sp: 0.5 + hash2(tx, ty, 3) });
        n++;
      }
    }
    for (let i = 0; i < 10; i++) {
      const x = hash2(i, 1, 5) * map.pixelW;
      const y = hash2(i, 2, 5) * map.pixelH;
      const img = this.scene.add.image(x, y, 'fx2', 'fx_fog').setScale(3 + hash2(i, 3, 5) * 2).setAlpha(0.35).setTint(0xb8a8ff).setDepth(D_TOP - 30).setBlendMode(Phaser.BlendModes.ADD);
      this.fogs.push({ img, x, y, sp: 4 + hash2(i, 4, 5) * 6 });
    }
  }

  private animateAtmosphere(): void {
    const cam = this.scene.cameras.main;
    this.grade?.setDisplaySize(cam.width, cam.height);
    for (const sh of this.shafts) sh.img.setAlpha(sh.a * (0.6 + 0.4 * Math.sin(this.time * 0.35 + sh.ph)));
    const p = this.world.player;
    this.playerPool?.setPosition(p.x, p.y + 4).setVisible(p.state !== 'dead');
  }

  /** The area's anomalies quiet down (its boss fell): instantly when the area is built, slowly when it happens. */
  setCalm(on: boolean, instant = false): void {
    this.calmTarget = on ? 1 : 0;
    if (instant) this.calm = this.calmTarget;
  }

  private animateAmbience(dt: number): void {
    this.calm += (this.calmTarget - this.calm) * Math.min(1, dt * 0.4);
    const amp = 1 - 0.6 * this.calm;
    for (const f of this.fragments) f.img.setPosition(f.x + Math.sin(this.time * 0.3 * f.sp + f.ph) * 6 * amp, f.y + Math.sin(this.time * 0.8 * f.sp + f.ph) * 3 * amp);
    const W = this.world.map.pixelW;
    const fogA = 0.35 * (1 - 0.6 * this.calm);
    for (const f of this.fogs) f.img.setPosition(((f.x + this.time * f.sp * amp) % (W + 200)) - 100, f.y + Math.sin(this.time * 0.2 + f.x) * 8).setAlpha(fogA);
  }

  private makeActorView(tex: string, frame: string, shadow: string): ActorView {
    const shadowImg = this.scene.add.image(0, 0, 'fx', shadow).setDepth(D_SHADOW);
    const sprite = this.scene.add.sprite(0, 0, tex, frame).setOrigin(0.5, 1);
    return { sprite, shadow: shadowImg };
  }

  // ------------------------------------------------------------------ frame sync

  sync(alpha: number, dt: number): void {
    this.time += dt;
    if (this.victoryT > 0) this.victoryT -= Math.max(dt, 1 / 60);
    const w = this.world;
    this.gGround.clear();
    this.gTop.clear();
    this.syncPlayer(w.player, alpha);
    this.syncEnemies(alpha);
    this.syncProps();
    this.syncPickups();
    this.syncEffects();
    this.drawTelegraphs();
    this.drawRibbon();
    this.syncWisp(dt);
    this.animateWorld(dt);
    if (this.fragments.length || this.fogs.length) this.animateAmbience(dt);
    this.animateAtmosphere();
    this.updateTransients(dt);
    this.secrets.update(dt);
    this.ambient(dt);
    for (const fx of w.fx) this.handleFx(fx);
    w.fx.length = 0;
  }

  private lastTick = -1;

  private syncPlayer(p: Player, a: number): void {
    const x = lerp(p.px, p.x, a);
    const y = lerp(p.py, p.y, a);
    const v = this.player;
    v.sprite.setPosition(Math.round(x), Math.round(y) + 2).setDepth(y);
    v.shadow.setPosition(Math.round(x), Math.round(y) + 1);
    const celebrating = this.victoryT > 0 && p.pose === 'idle';
    v.sprite.setFrame(celebrating ? 'down_victory0' : heroFrame(p.facing, p.pose, p.poseT, p.comboStep));
    // flashing while invulnerable after a hit (not during dodges, and never frozen mid-blink
    // while the simulation waits for a story scene or a menu)
    const ticking = this.world.tick !== this.lastTick;
    this.lastTick = this.world.tick;
    const blink = ticking && p.iframes > 0 && p.state !== 'dodge' && p.state !== 'dead' && Math.floor(p.iframes * 20) % 2 === 0;
    v.sprite.setAlpha(blink ? 0.35 : 1);
    if (p.flash > 0) v.sprite.setTintFill(0xffffff);
    else if (p.state === 'dodge') v.sprite.setTint(0xbff6ee);
    else v.sprite.clearTint();
    // device glow when casting
    const glow = p.pose === 'cast' ? 0.8 : 0;
    this.playerGlow.setPosition(x, y - 14).setAlpha(lerp(this.playerGlow.alpha, glow, 0.3)).setTint(0xc7a4ff);
  }

  private syncEnemies(a: number): void {
    const seen = new Set<number>();
    for (const e of this.world.enemies) {
      seen.add(e.id);
      let v = this.enemyViews.get(e.id);
      if (e instanceof TrainingDummy) {
        this.syncDummy(e, v);
        continue;
      }
      if (e instanceof TemporalCopy) {
        if (!v) {
          v = this.makeActorView('hero', 'down_idle0', 'fx_shadowS');
          v.sprite.setTint(0xff5a7a);
          this.enemyViews.set(e.id, v);
        }
        v.sprite.setPosition(Math.round(e.x), Math.round(e.y) + 3).setDepth(e.y).setFrame(heroFrame(e.facing, e.pose2, this.time, 0)).setAlpha(e.dead ? 1 - e.deathT * 2 : 0.85);
        if (e.flash > 0) v.sprite.setTintFill(0xffffff);
        else v.sprite.setTint(0xff5a7a);
        v.shadow.setPosition(Math.round(e.x), Math.round(e.y) + 1);
        this.gGround.lineStyle(1, 0xff5a7a, 0.5).strokeEllipse(e.x, e.y + 2, 18, 8);
        continue;
      }
      if (!v) {
        v = this.makeActorView(e.kind, `${e.kind}_right_spawn`, SHADOW[e.kind] ?? 'fx_shadowM');
        if (e.kind === 'rootbound') v.shadow.setScale(2.2, 1.8);
        this.enemyViews.set(e.id, v);
      }
      const x = lerp(e.px, e.x, a);
      const y = lerp(e.py, e.y, a);
      const hover = e.kind === 'phasemoth' && e.state !== 'grounded' && !e.dead ? 6 + Math.sin(this.time * 6 + e.id) * 2 : 0;
      v.sprite.setPosition(Math.round(x), Math.round(y) + Math.ceil(e.r * 0.5) - Math.round(hover)).setDepth(y);
      if (e.elite && !e.dead) {
        v.sprite.setScale(1.25);
        const tint = ELITE_TINT[e.elite as EliteTrait] ?? 0xffffff;
        this.gGround.lineStyle(1, tint, 0.55 + Math.sin(this.time * 6) * 0.25).strokeEllipse(x, y + 2, e.r * 3.4, e.r * 1.6);
        if (e.eliteShield > 0) this.gTop.lineStyle(1, 0xe8cf7e, 0.8).strokeCircle(x, y - e.r, e.r + 6);
      }
      if (e instanceof EchoWarden) this.syncHalo(e, x, y);
      if (e instanceof Archivist && !e.dead) this.drawArchivist(e, x, y);
      v.shadow.setPosition(Math.round(x), Math.round(y) + 1);
      v.sprite.setFrame(enemyFrame(e));
      if (e.dead) {
        v.sprite.setAlpha(Math.floor(e.deathT * 30) % 2 ? 0.2 : 1 - e.deathT * 1.6);
        v.sprite.setTintFill(0xffffff);
        v.shadow.setAlpha(1 - e.deathT * 2);
      } else if (e.flash > 0) v.sprite.setTintFill(0xffffff);
      else if (e.tele && Math.floor(this.time * 14) % 2 === 0) v.sprite.setTint(0xff8f8f);
      else if (e.vulnerable > 0 && Math.floor(this.time * 8) % 2 === 0) v.sprite.setTint(0xfff0a0);
      else v.sprite.clearTint();
      if (e.state === 'spawn') v.sprite.setAlpha(Math.min(1, e.stateT * 2));
      else if (!e.dead) v.sprite.setAlpha(1);
      if (e.state === 'stunned') this.drawDizzy(x, y - (e.kind === 'thudhorn' ? 30 : 18));
    }
    for (const [id, v] of this.enemyViews) {
      if (seen.has(id)) continue;
      v.sprite.destroy();
      v.shadow.destroy();
      this.enemyViews.delete(id);
      this.halos.get(id)?.destroy();
      this.halos.delete(id);
    }
  }

  /** Training dummies: a straw figure that rocks when struck, with a damage-per-second readout. */
  private syncDummy(e: TrainingDummy, v: ActorView | undefined): void {
    const key = e.variant === 'move' ? 'dummyMove' : e.variant === 'shield' ? 'dummyShield' : 'dummy';
    if (!v) {
      v = { sprite: this.scene.add.sprite(e.x, e.y, 'refuge', `${key}0`).setOrigin(0.5, 1), shadow: this.scene.add.image(e.x, e.y, 'fx', 'fx_shadowS').setDepth(D_SHADOW) } as ActorView;
      this.enemyViews.set(e.id, v);
    }
    v.sprite.setFrame(`${key}${e.flash > 0 ? 1 : 0}`).setPosition(Math.round(e.x), Math.round(e.y) + 4).setDepth(e.y);
    v.shadow.setPosition(Math.round(e.x), Math.round(e.y) + 3);
    if (e.flash > 0) v.sprite.setTint(0xfff0c0);
    else v.sprite.clearTint();
    const dps = e.dps;
    if (dps > 0 && e.recentHits > 0) {
      // a small bar over the dummy: longer is more damage per second
      const w = Math.min(24, Math.round(dps * 3));
      this.gTop.fillStyle(0x1a2a35, 0.8).fillRect(Math.round(e.x) - 13, Math.round(e.y) - 28, 26, 4);
      this.gTop.fillStyle(0xe8cf7e, 1).fillRect(Math.round(e.x) - 12, Math.round(e.y) - 27, w, 2);
    }
  }

  /** The Archivist's pages, its recording, the sigil it will stand on, the channel and the alcoves. */
  private drawArchivist(b: Archivist, x: number, y: number): void {
    const g = this.gTop;
    // a violet aura behind it, so its silhouette reads against any floor
    this.gGround.fillStyle(0x7a52d6, 0.16 + Math.sin(this.time * 2) * 0.04).fillEllipse(x, y - 22, 46, 64);
    this.gGround.fillStyle(0xa98cff, 0.1).fillEllipse(x, y - 22, 30, 48);
    // pages and shards orbiting it
    for (let i = 0; i < 7; i++) {
      const a = this.time * (0.8 + (i % 3) * 0.2) + (i * Math.PI * 2) / 7;
      const px = Math.round(x + Math.cos(a) * 22);
      const py = Math.round(y - 26 + Math.sin(a) * 9);
      g.fillStyle(i % 2 ? 0xe9d8a6 : 0xa98cff, 0.9).fillRect(px, py, i % 2 ? 3 : 2, i % 2 ? 2 : 3);
    }
    const p = this.world.player;
    if (b.recording) {
      // REC: a red frame around the player and a blinking dot
      const on = Math.floor(this.time * 3) % 2 === 0;
      g.lineStyle(1, 0xff4a5a, 0.9).strokeRect(Math.round(p.x) - 9, Math.round(p.y) - 22, 18, 26);
      if (on) g.fillStyle(0xff4a5a, 1).fillCircle(Math.round(p.x) + 11, Math.round(p.y) - 24, 2);
      g.lineStyle(2, 0xff4a5a, 0.8).beginPath().arc(x, y - 44, 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * b.recP).strokePath();
    }
    if (b.sigil) {
      const s = b.sigil;
      const r = 14 + Math.sin(this.time * 4) * 1.5;
      this.gGround.fillStyle(0xe8cf7e, 0.16).fillEllipse(s.x, s.y, r * 2.4, r * 1.3);
      this.gGround.lineStyle(1, 0xe8cf7e, 0.95).strokeEllipse(s.x, s.y, r * 2.4, r * 1.3);
      for (let i = 0; i < 6; i++) {
        const a = this.time + (i * Math.PI) / 3;
        this.gGround.fillStyle(0xfff0b0, 1).fillRect(Math.round(s.x + Math.cos(a) * r * 1.2), Math.round(s.y + Math.sin(a) * r * 0.65), 1, 1);
      }
    }
    if (b.channelP > 0) {
      g.lineStyle(2, 0xffffff, 0.85).beginPath().arc(x, y - 30, 20, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * b.channelP).strokePath();
      for (const a of b.alcoves) this.gGround.lineStyle(1, 0x9ff5e6, 0.5 + Math.sin(this.time * 6) * 0.3).strokeCircle(a.x, a.y, a.r);
    } else for (const a of b.alcoves) this.gGround.lineStyle(1, 0x9ff5e6, 0.15).strokeCircle(a.x, a.y, a.r);
  }

  /** The Warden's halo shows the echo family it has attuned to. */
  private syncHalo(e: EchoWarden, x: number, y: number): void {
    let h = this.halos.get(e.id);
    if (!h) {
      h = this.scene.add.image(x, y, 'fx2', 'wardenHalo').setBlendMode(Phaser.BlendModes.ADD);
      this.halos.set(e.id, h);
    }
    const tint = e.attuned ? CATEGORY_TINT[e.attuned] : 0x8a93a3;
    h.setPosition(Math.round(x + 1), Math.round(y) - 26).setDepth(y - 0.5).setTint(tint).setAlpha(e.dead ? 0 : e.attuned ? 0.85 + Math.sin(this.time * 8) * 0.15 : 0.35).setRotation(this.time * (e.attuned ? 1.5 : 0.4));
  }

  private drawDizzy(x: number, y: number): void {
    for (let i = 0; i < 3; i++) {
      const a = this.time * 5 + (i * Math.PI * 2) / 3;
      this.gTop.fillStyle(0xfff0a0, 1).fillRect(Math.round(x + Math.cos(a) * 8), Math.round(y + Math.sin(a) * 3), 2, 2);
    }
  }

  private syncProps(): void {
    const seen = new Set<number>();
    for (const p of this.world.props) {
      seen.add(p.id);
      let v = this.propViews.get(p.id);
      if (!v) {
        v = this.makePropView(p);
        this.propViews.set(p.id, v);
      }
      this.updatePropView(p, v);
    }
    for (const [id, v] of this.propViews) {
      if (seen.has(id)) continue;
      v.forEach((o) => o.destroy());
      this.propViews.delete(id);
    }
  }

  private makePropView(p: Prop): Phaser.GameObjects.Image[] {
    const s = this.scene;
    const img = (frame: string) => s.add.image(p.x, p.y, 'props', frame);
    if (p instanceof Bramble) return [img(`bramble${(p.x + p.y) % 2}`).setOrigin(0.5, 1).setPosition(p.x, p.y + 8).setDepth(p.y + 7)];
    if (p instanceof Boulder) return [img('boulder').setOrigin(0.5, 0.8), s.add.image(p.x, p.y + 6, 'fx', 'fx_shadowM').setDepth(D_SHADOW)];
    if (p instanceof Plate) return [img('plate').setDepth(D_DECAL + 5)];
    if (p instanceof Gate) {
      if (p.style === 'rift') return [img('gateRift0').setOrigin(0.5, 1).setPosition(p.x, p.y + 8).setDepth(p.y + 7)];
      return [s.add.image(p.x, p.y + 9, 'fx2', `vine${Math.floor(hash2(p.x, p.y, 3) * 3)}_0`).setOrigin(0.5, 1).setDepth(p.y + 7)];
    }
    if (p instanceof DriftSpan) return [s.add.image(p.x, p.y, 'fx2', 'driftSpan').setOrigin(0.5, 0.36).setDepth(D_DECAL + 2), s.add.image(p.x, p.y + 24, 'fx', 'fx_shadowL').setDepth(D_DECAL + 1).setAlpha(0.6)];
    if (p instanceof FallenSpan) return [s.add.image(p.x, p.y - p.hh, 'fx2', 'fallenSpan').setOrigin(0.5, 0).setDepth(D_DECAL + 2)];
    if (p instanceof RootSocket) return [s.add.image(p.x, p.y, 'fx2', 'socket').setDepth(D_DECAL + 5)];
    if (p instanceof Lever) return [s.add.image(p.x, p.y + 4, 'fx2', p.pulled ? 'leverOn' : 'lever').setOrigin(0.5, 1).setDepth(p.y + 3)];
    if (p instanceof ResinPod) return [s.add.image(p.x, p.y + 5, 'fx2', 'resinPod').setOrigin(0.5, 1).setDepth(p.y + 4), s.add.image(p.x, p.y - 2, 'fx', 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(0xffa040).setScale(0.8).setDepth(D_TOP - 21)];
    if (p instanceof Shrine) {
      const glow = s.add.image(p.x, p.y - 16, 'fx', 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(0xc7a4ff).setScale(1.4).setDepth(p.y + 6);
      return [img('shrine').setOrigin(0.5, 1).setPosition(p.x, p.y + 6).setDepth(p.y + 5), s.add.image(p.x, p.y - 18, 'props', 'crystal').setDepth(p.y + 6), glow];
    }
    if (p instanceof Lantern) {
      const glow = s.add.image(p.x, p.y - 16, 'fx', 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(0xffc070).setScale(2.2).setDepth(D_TOP - 20);
      return [img('lantern').setOrigin(0.5, 1).setPosition(p.x, p.y + 4).setDepth(p.y + 3), glow];
    }
    if (p instanceof Sign) return [img('sign').setOrigin(0.5, 1).setPosition(p.x, p.y + 6).setDepth(p.y + 5)];
    if (p instanceof Building) {
      const base = p.y + p.baseY;
      const im = s.add.image(p.x, base, 'refuge', p.frame).setOrigin(0.5, 1).setDepth(base);
      if (p.frame === 'heart') {
        const glow = s.add.image(p.x, base - 40, 'fx', 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(0xb89cff).setScale(3).setDepth(D_TOP - 22);
        const mend = s.add.image(p.x, base, 'refuge', 'heartMend').setOrigin(0.5, 1).setDepth(base + 0.5).setBlendMode(Phaser.BlendModes.ADD);
        return [im, glow, mend];
      }
      if (p.frame.startsWith('gate')) {
        const glow = s.add.image(p.x, base - 24, 'fx', 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(0x7a52d6).setScale(2).setDepth(D_TOP - 22);
        return [im, glow];
      }
      if (p.frame === 'forge') {
        const glow = s.add.image(p.x, base - 18, 'fx', 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(0xff9a40).setScale(1.6).setDepth(D_TOP - 22);
        return [im, glow];
      }
      return [im];
    }
    if (p instanceof CrackedWall) return [s.add.image(p.x, p.y + 8, 'refuge', 'crackedWall').setOrigin(0.5, 1).setDepth(p.y + 7)];
    if (p instanceof ResidueSocket) return [s.add.image(p.x, p.y, 'fx2', 'socket').setDepth(D_DECAL + 5).setTint(0xc8a8ff)];
    if (p instanceof Altar) {
      const tint = p.variant === 'mods' ? 0xe8cf7e : p.variant === 'surge' ? 0xa98cff : 0x8fcf5a;
      return [s.add.image(p.x, p.y + 6, 'refuge', 'altar').setOrigin(0.5, 1).setDepth(p.y + 5), s.add.image(p.x, p.y - 14, 'props', 'crystal').setTint(tint).setDepth(p.y + 6), s.add.image(p.x, p.y - 12, 'fx', 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(tint).setScale(1.4).setDepth(D_TOP - 21)];
    }
    if (p instanceof RunPortal) return [s.add.image(p.x, p.y, 'fx', 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(0xa98cff).setScale(2.6).setDepth(D_TOP - 21)];
    if (p instanceof Villager) return [s.add.image(p.x, p.y, 'refuge', `npc${VILLAGER_SPRITE[p.who] ?? 'Kid'}0`).setOrigin(0.5, 1), s.add.image(p.x, p.y, 'fx', 'fx_shadowS').setDepth(D_SHADOW)];
    if (p instanceof StoryNpc) return [s.add.image(p.x, p.y + 6, 'chars', `${p.who}0`).setOrigin(0.5, 1).setDepth(p.y + 5), s.add.image(p.x, p.y + 5, 'fx', 'fx_shadowS').setDepth(D_SHADOW)];
    if (p instanceof MemoryEcho)
      return [s.add.image(p.x, p.y + 6, 'chars', p.recovered ? 'memoryDone' : 'memory0').setOrigin(0.5, 1).setDepth(p.y + 5), s.add.image(p.x, p.y - 6, 'fx', 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(0xa98cff).setScale(1.3).setDepth(D_TOP - 21)];
    if (p instanceof Keepsake) {
      const im = s.add.image(p.x, p.y + 5, 'chars', p.variant === 'lantern' ? 'memLantern' : 'sealedLectern').setOrigin(0.5, 1).setDepth(p.y + 4);
      if (p.variant === 'lantern') return [im, s.add.image(p.x, p.y - 22, 'fx', 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(0xa98cff).setScale(1.2).setDepth(D_TOP - 21)];
      return [im];
    }
    return this.secrets.makeView(p) ?? [];
  }

  private updatePropView(p: Prop, v: Phaser.GameObjects.Image[]): void {
    if (this.secrets.updateView(p, v)) return;
    // the world that never broke (the Ninth Echo): the people of today are not there
    if (p instanceof Villager || p instanceof StoryNpc || p instanceof MemoryEcho || p instanceof Keepsake) for (const o of v) o.setVisible(!this.secrets.alt);
    if (p instanceof Bramble && p.burning >= 0) {
      const k = p.burning / 0.6;
      v[0].setTint(Math.floor(this.time * 20) % 2 ? 0xffa060 : 0xff6040).setScale(1, 1 - k * 0.7).setAlpha(1 - k * 0.5);
    } else if (p instanceof Boulder) {
      v[0].setPosition(p.x, p.y + 6).setDepth(p.y + 6);
      v[1].setPosition(p.x, p.y + 6);
      if (p.interactable) this.drawPrompt(p.x, p.y - 14, p);
    } else if (p instanceof Plate) v[0].setFrame(p.pressed ? 'plateOn' : 'plate');
    else if (p instanceof Gate) {
      if (p.style === 'rift') v[0].setFrame(`gateRift${Math.floor(this.time * 6 + p.x * 0.1) % 3}`);
      else v[0].setFrame(`vine${Math.floor(hash2(p.x, p.y, 3) * 3)}_${Math.floor(this.time * 3 + p.y * 0.07) % 4}`);
      const target = p.open ? 0 : 1;
      const cur = v[0].scaleY;
      const next = lerp(cur, target, 0.18);
      v[0].setScale(1, next).setAlpha(Math.min(1, next * 1.5)).setVisible(next > 0.02);
    } else if (p instanceof Shrine) {
      const bob = Math.sin(this.time * 2.2) * 2;
      v[1].setPosition(p.x, p.y - 20 + bob).setVisible(!p.spent);
      v[2].setAlpha(p.spent ? 0 : 0.45 + Math.sin(this.time * 3) * 0.1);
      if (p.interactable) this.drawPrompt(p.x, p.y - 36, p);
    } else if (p instanceof Lantern) {
      v[0].setFrame(p.lit ? 'lanternOn' : 'lantern');
      v[1].setAlpha(p.lit ? 0.35 + Math.sin(this.time * 7) * 0.04 : 0);
    } else if (p instanceof Sign) {
      this.drawPrompt(p.x, p.y - 14, p);
    } else if (p instanceof DriftSpan) {
      v[0].setPosition(p.x, p.y);
      v[1].setPosition(p.x, p.y + 30).setAlpha(0.3);
      v[0].setTint(p.anchored > 0 ? (p.bridged ? 0xfff0c0 : 0xd8d0c0) : 0xffffff);
      // a gold line marks where the span lines up with the crossing
      if (!p.bridged) {
        const aligned = Math.abs(p.y - p.alignedY) < 12;
        this.gGround.lineStyle(1, aligned ? 0xffe28a : 0xe8cf7e, aligned ? 0.9 : 0.35).strokeRect(p.x - p.hw, p.alignedY - 8, p.hw * 2, 16);
      }
    } else if (p instanceof FallenSpan) {
      const ghost = p.state === 'fallen';
      v[0].setAlpha(ghost ? 0.22 + Math.sin(this.time * 3) * 0.08 : p.state === 'restored' && p.restoreT < 2 && Math.floor(this.time * 8) % 2 ? 0.5 : 1);
      v[0].setTint(ghost ? 0xffb3d9 : 0xffffff).setBlendMode(ghost ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL);
      if (p.state === 'restored') this.countdown(p.x + 12, p.y - p.hh, p.restoreT / 9, 0xffb3d9);
    } else if (p instanceof RootSocket) {
      v[0].setFrame(p.pressed ? 'socketOn' : 'socket');
    } else if (p instanceof Lever) {
      v[0].setFrame(p.pulled ? 'leverOn' : 'lever');
      if (p.interactable) this.drawPrompt(p.x, p.y - 18, p);
    } else if (p instanceof ResidueSocket) {
      v[0].setFrame(p.pressed ? 'socketOn' : 'socket');
    } else if (p instanceof Altar) {
      const bob = Math.sin(this.time * 2.4 + p.id) * 2;
      v[1].setPosition(p.x, p.y - 16 + bob).setVisible(!p.used);
      v[2].setAlpha(p.used ? 0 : 0.4 + Math.sin(this.time * 3) * 0.1);
      if (!p.used) this.drawPrompt(p.x, p.y - 30, p);
    } else if (p instanceof RunPortal) {
      v[0].setAlpha(p.open ? 0.55 + Math.sin(this.time * 4) * 0.1 : 0.08);
      if (p.open) {
        for (let i = 0; i < 3; i++) {
          const rr = 6 + ((this.time * 14 + i * 5) % 14);
          this.gTop.lineStyle(1, 0xe6dcff, 1 - rr / 20).strokeEllipse(p.x, p.y, rr * 2, rr);
        }
      } else this.gGround.lineStyle(1, 0x6a4ad0, 0.5).strokeEllipse(p.x, p.y, 24, 12);
    } else if (p instanceof Building) {
      if (p.frame === 'heart') {
        v[1].setAlpha(0.32 + Math.sin(this.time * 1.6) * 0.08);
        v[2].setAlpha(this.heartMend).setTint(this.heartVein ? 0xc8a8ff : 0xffffff);
      } else if (p.frame.startsWith('gate')) v[1].setAlpha(p.frame === 'gate3' ? 0.45 + Math.sin(this.time * 3) * 0.15 : 0.12);
      else if (p.frame === 'forge') v[1].setAlpha(0.3 + Math.sin(this.time * 9) * 0.05 + Math.sin(this.time * 23) * 0.03);
    } else if (p instanceof Station) {
      this.drawPrompt(p.x, p.y - p.hh - (p.station === 'heart' ? 60 : p.station === 'gate' ? 44 : 22), p);
    } else if (p instanceof Villager) {
      const frame = `npc${VILLAGER_SPRITE[p.who] ?? 'Kid'}${p.moving ? Math.floor(this.time * 6) % 2 : Math.floor(this.time * 1.5 + p.id) % 2}`;
      v[0].setFrame(frame).setPosition(Math.round(p.x), Math.round(p.y) + 4).setDepth(p.y).setFlipX(p.facing < 0);
      v[1].setPosition(Math.round(p.x), Math.round(p.y) + 3);
      this.drawPrompt(p.x, p.y - 26, p);
    } else if (p instanceof StoryNpc) {
      v[0].setFrame(`${p.who}${Math.floor(this.time * (p.moving ? 6 : 1.6) + p.id) % 2}`).setFlipX(p.facing < 0).setPosition(Math.round(p.x), Math.round(p.y) + 6).setDepth(p.y + 5);
      v[1].setPosition(Math.round(p.x), Math.round(p.y) + 5);
      this.drawPrompt(p.x, p.y - 28, p);
    } else if (p instanceof MemoryEcho) {
      v[0].setFrame(p.recovered ? 'memoryDone' : `memory${Math.floor(this.time * 5) % 4}`);
      v[1].setAlpha(p.recovered ? 0.08 : 0.35 + Math.sin(this.time * 3 + p.id) * 0.12);
      this.drawPrompt(p.x, p.y - 26, p);
    } else if (p instanceof Keepsake) {
      if (v[1]) v[1].setAlpha(0.4 + Math.sin(this.time * 2) * 0.1);
      this.drawPrompt(p.x, p.y - 30, p);
    } else if (p instanceof ResinPod) {
      v[0].setVisible(p.ready).setPosition(p.x, p.y + 5).setDepth(p.y + 4).setScale(1 + Math.sin(this.time * 4 + p.x) * 0.04);
      v[1].setVisible(p.ready).setPosition(p.x, p.y - 2).setAlpha(0.35 + Math.sin(this.time * 4) * 0.1);
    }
  }

  /** Small bobbing marker over interactables near the player. */
  private drawPrompt(x: number, y: number, prop?: Prop): void {
    if (this.promptsHidden) return;
    if (prop && this.world.player.interactTarget(this.world) !== prop) return;
    const by = Math.round(y + Math.sin(this.time * 5) * 1.5);
    this.gTop.fillStyle(0x1a2a35, 0.9).fillRect(x - 3, by - 4, 7, 7);
    this.gTop.fillStyle(0xe8cf7e, 1).fillRect(x - 2, by - 3, 5, 5);
    this.gTop.fillStyle(0x1a2a35, 1).fillRect(x, by - 2, 1, 2).fillRect(x, by + 1, 1, 1);
  }

  private syncPickups(): void {
    const seen = new Set<number>();
    for (const p of this.world.pickups) {
      seen.add(p.id);
      let v = this.pickupViews.get(p.id);
      if (!v) {
        v = this.makePickup(p);
        this.pickupViews.set(p.id, v);
      }
      // pop out of the enemy, then hover
      const pop = Math.min(1, p.t / 0.5);
      const hop = Math.sin(pop * Math.PI) * 14;
      const bob = pop >= 1 ? Math.sin(this.time * 3 + p.id) * 2 : 0;
      v[0].setPosition(p.x, p.y - 8 - hop + bob).setDepth(p.y + 4);
      v[1].setPosition(p.x, p.y - 8 - hop + bob).setAlpha(0.5 + Math.sin(this.time * 6) * 0.15);
    }
    for (const [id, v] of this.pickupViews) {
      if (seen.has(id)) continue;
      v.forEach((o) => o.destroy());
      this.pickupViews.delete(id);
    }
  }

  private makePickup(p: Pickup): Phaser.GameObjects.Image[] {
    const s = this.scene;
    const color = p.echo ? hexNum(ECHOES[p.echo].color) : p.type === 'upgrade' ? 0xe8cf7e : p.type === 'fragment' ? 0xc8a8ff : 0xa8dc7c;
    const core = p.type === 'upgrade' ? s.add.image(p.x, p.y, 'fx2', 'orb_upgrade') : p.type === 'fragment' ? s.add.image(p.x, p.y, 'props', 'crystal').setTint(0xe6dcff) : s.add.image(p.x, p.y, 'props', p.echo ? `orb_${p.echo}` : 'mote');
    const glow = s.add.image(p.x, p.y, 'fx', 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(color).setScale(p.echo ? 1.3 : 0.6).setDepth(D_TOP - 3);
    return [core, glow];
  }

  private syncEffects(): void {
    const seen = new Set<number>();
    const g = this.gGround;
    for (const e of this.world.effects) {
      seen.add(e.id);
      if (e instanceof EmberSeed) {
        const v = this.effectImage(e, 'fx_spark', 0xffd36e);
        v.setPosition(e.x, e.y - e.z - 2).setDepth(e.y);
        if (e.landed) this.marker(e.x, e.y, 30, e.t / 0.45, 0xf2a65a);
      } else if (e instanceof Blast && e.o.delay > 0) {
        this.marker(e.x, e.y, e.o.radius, e.progress, e.o.team === 'player' ? 0xf2a65a : 0xff5050);
      } else if (e instanceof EnemyBomb) {
        const v = this.effectImage(e, 'fx_puff', e.reflected ? 0x63d2c0 : 0x8a3d2c);
        v.setPosition(e.x, e.y - e.z - 3).setDepth(e.y).setScale(0.9);
        if (!e.reflected) this.marker(e.tx, e.ty, e.markerRadius, e.progress, 0xff5050);
      } else if (e instanceof Wave) {
        const k = Math.min(1, e.t / e.o.expand);
        const col = e.o.team === 'player' ? 0x9ff5e6 : 0xff8a6a;
        this.gTop.lineStyle(2, col, 1 - k * 0.8).strokeCircle(e.x, e.y, Math.max(1, e.radius));
        this.gTop.lineStyle(1, 0xffffff, 0.6 * (1 - k)).strokeCircle(e.x, e.y, Math.max(1, e.radius - 3));
        g.fillStyle(col, 0.12 * (1 - k)).fillCircle(e.x, e.y, Math.max(1, e.radius));
      } else if (e instanceof Ghost) {
        let v = this.effectViews.get(e.id) as Phaser.GameObjects.Sprite | undefined;
        if (!v) {
          v = this.scene.add.sprite(e.x, e.y, 'hero', 'down_idle0').setOrigin(0.5, 1).setTint(0xc7a4ff).setBlendMode(Phaser.BlendModes.ADD);
          this.effectViews.set(e.id, v);
        }
        v.setPosition(Math.round(e.x), Math.round(e.y) + 2).setDepth(e.y).setFrame(heroFrame(e.facing, e.pose, e.t * 1.5, 0)).setAlpha(0.75 * e.alpha);
      } else if (e instanceof Residue) {
        this.drawResidue(e);
      } else if (e instanceof HostileEcho) {
        let v = this.effectViews.get(e.id) as Phaser.GameObjects.Sprite | undefined;
        if (!v) {
          v = this.scene.add.sprite(e.x, e.y, 'hero', 'down_idle0').setOrigin(0.5, 1).setTint(0xff6a8a).setBlendMode(Phaser.BlendModes.ADD);
          this.effectViews.set(e.id, v);
        }
        v.setPosition(Math.round(e.x), Math.round(e.y) + 2).setDepth(e.y).setFrame(heroFrame(e.facing, e.pose, e.t, 0)).setAlpha(0.8 * e.alpha);
      } else if (e instanceof TimeField) {
        const k = Math.min(1, e.t * 2) * Math.min(1, (e.life - e.t) * 2);
        g.fillStyle(0x6a8aff, 0.12 * k).fillCircle(e.x, e.y, e.r);
        this.gTop.lineStyle(1, 0xa8c0ff, 0.6 * k).strokeCircle(e.x, e.y, e.r);
        const a = this.time * 3;
        this.gTop.lineStyle(1, 0xe0e8ff, 0.8 * k).lineBetween(e.x, e.y, e.x + Math.cos(a) * e.r * 0.6, e.y + Math.sin(a) * e.r * 0.6);
        this.gTop.lineStyle(1, 0xe0e8ff, 0.8 * k).lineBetween(e.x, e.y, e.x + Math.cos(a / 12) * e.r * 0.4, e.y + Math.sin(a / 12) * e.r * 0.4);
      } else if (e instanceof Erasure) {
        const cam = this.scene.cameras.main;
        const k = e.warnP;
        this.gTop.fillStyle(0xf0e8ff, 0.08 + k * 0.22).fillRect(cam.worldView.x, cam.worldView.y, cam.worldView.width, cam.worldView.height);
        for (const s of e.safe) {
          this.gTop.fillStyle(0x10202a, 0.25 + k * 0.25).fillCircle(s.x, s.y, s.r);
          this.gTop.lineStyle(2, 0x9ff5e6, 1).strokeCircle(s.x, s.y, s.r);
        }
      } else if (e instanceof Zone) {
        this.drawZone(e);
      } else if (e instanceof OrbitGroup) {
        this.drawOrbit(e);
      } else if (e instanceof AnchorBolt) {
        this.chain(e.x0, e.y0 - 4, e.x, e.y - 4, 1);
        this.gTop.fillStyle(0xe8cf7e, 1).fillRect(Math.round(e.x) - 2, Math.round(e.y) - 6, 4, 4);
      } else if (e instanceof Tether) {
        this.chain(e.ax, e.ay, e.x, e.y - 2, 0.9);
        this.countdown(e.x, e.y - 22, e.remaining / e.dur, 0xe8cf7e);
        const v = this.effectImage(e, 'glow', 0xe8cf7e);
        v.setPosition(e.x, e.y).setDepth(D_DECAL + 6).setScale(0.7, 0.4).setAlpha(0.35);
      } else if (e instanceof RecallDisc) {
        this.drawDisc(e);
      } else if (e instanceof Rewind) {
        this.drawRewind(e.x, e.y, e.t / e.delay);
      } else if (e instanceof Hazard) {
        this.drawHazard(e);
      } else if (e instanceof Shard) {
        let v = this.effectViews.get(e.id);
        if (!v) {
          v = this.scene.add.image(e.x, e.y, 'fx2', 'fx_shard');
          this.effectViews.set(e.id, v);
        }
        v.setPosition(e.x, e.y - 8).setRotation(e.angle).setDepth(e.y).setTint(e.reflected ? 0x63d2c0 : 0xffffff);
        this.gGround.fillStyle(0x1d1a2b, 0.35).fillEllipse(e.x, e.y, 6, 3);
      } else if (e instanceof Phantom) {
        let v = this.effectViews.get(e.id) as Phaser.GameObjects.Sprite | undefined;
        if (!v) {
          v = this.scene.add.sprite(e.x, e.y, 'hero', 'down_attack1').setOrigin(0.5, 1).setTint(0xc7a4ff).setBlendMode(Phaser.BlendModes.ADD);
          this.effectViews.set(e.id, v);
        }
        v.setPosition(e.x, e.y + 2).setDepth(e.y).setAlpha(Math.min(0.8, e.t * 3));
      }
    }
    for (const [id, v] of this.effectViews) {
      if (seen.has(id)) continue;
      v.destroy();
      this.effectViews.delete(id);
    }
    for (const [id, list] of this.zoneSprites) {
      if (seen.has(id)) continue;
      list.forEach((o) => o.destroy());
      this.zoneSprites.delete(id);
    }
  }

  private effectImage(e: Effect, frame: string, tint: number): Phaser.GameObjects.Image {
    let v = this.effectViews.get(e.id);
    if (!v) {
      v = this.scene.add.image(e.x, e.y, 'fx', frame).setTint(tint);
      this.effectViews.set(e.id, v);
    }
    return v;
  }

  private zoneSprites = new Map<number, Phaser.GameObjects.Image[]>();

  /** Thorn cells grow as spikes; snares are gold runes; wells swirl. */
  /** Echo Residue: a rift (two linked rings), a cinder (embers on the ground) or a node (a resonant diamond). */
  private drawResidue(r: Residue): void {
    const g = this.gGround;
    const k = r.remaining;
    const fade = Math.min(1, k * 3);
    const wob = Math.sin(this.time * 6 + r.id) * 1.5;
    if (r.type === 'rift') {
      for (const [x, y] of [
        [r.x, r.y],
        [r.x2, r.y2],
      ]) {
        g.fillStyle(0x3b2670, 0.5 * fade).fillEllipse(x, y + 1, 14, 8);
        this.gTop.lineStyle(1, 0xc8a8ff, 0.9 * fade).strokeEllipse(x, y + 1, 14 + wob, 8 + wob * 0.5);
        this.gTop.fillStyle(0xe6dcff, fade).fillRect(Math.round(x + Math.cos(this.time * 5) * 6) - 1, Math.round(y + Math.sin(this.time * 5) * 3), 2, 2);
      }
      // a faint dotted thread between the two ends
      const n = Math.max(2, Math.floor(Math.hypot(r.x2 - r.x, r.y2 - r.y) / 8));
      for (let i = 1; i < n; i++) {
        if ((i + Math.floor(this.time * 8)) % 3) continue;
        g.fillStyle(0xa98cff, 0.5 * fade).fillRect(Math.round(r.x + ((r.x2 - r.x) * i) / n), Math.round(r.y + ((r.y2 - r.y) * i) / n), 1, 1);
      }
    } else if (r.type === 'cinder') {
      g.fillStyle(0x8a2a10, 0.35 * fade).fillEllipse(r.x, r.y, r.radius * 2, r.radius * 1.2);
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9 + r.id;
        const rr = (i / 7) * r.radius * 0.9;
        const hot = Math.floor(this.time * 10 + i) % 3 === 0;
        g.fillStyle(hot ? 0xffd36e : 0xf2a65a, fade).fillRect(Math.round(r.x + Math.cos(a) * rr), Math.round(r.y + Math.sin(a) * rr * 0.6), 2, 1);
      }
    } else {
      const s = r.radius * 0.8 + wob;
      this.gTop.lineStyle(1, 0xc7a4ff, 0.85 * fade).strokePoints([
        { x: r.x, y: r.y - s * 0.6 },
        { x: r.x + s, y: r.y },
        { x: r.x, y: r.y + s * 0.6 },
        { x: r.x - s, y: r.y },
      ], true, true);
      g.fillStyle(0xc7a4ff, 0.18 * fade).fillEllipse(r.x, r.y, s * 2, s * 1.2);
    }
    if (r.fixed) this.gTop.lineStyle(1, 0xe8cf7e, 0.9).strokeCircle(r.x, r.y, r.radius + 2);
  }

  private drawZone(z: Zone): void {
    if (z.o.style === 'thorn') {
      let list = this.zoneSprites.get(z.id);
      if (!list) {
        list = z.o.cells.map((c) => this.scene.add.image(c.x, c.y + 4, 'fx2', 'thorn0').setOrigin(0.5, 1).setDepth(c.y + 3));
        this.zoneSprites.set(z.id, list);
      }
      const g = z.grown;
      const wither = z.remaining < 0.5 ? z.remaining / 0.5 : 1;
      list.forEach((img, i) => {
        const c = z.o.cells[i];
        img.setFrame(`thorn${g < 0.4 ? 0 : g < 0.9 ? 1 : 2}`).setScale((c.r / 6) * (0.9 + Math.sin(this.time * 9 + i) * 0.04), (c.r / 6) * wither).setAlpha(wither);
      });
      if (z.o.blocks) for (const c of z.o.cells) this.gGround.fillStyle(0x3a2a1e, 0.25 * wither).fillEllipse(c.x, c.y + 3, c.r * 2.4, c.r * 1.2);
    } else {
      const k = Math.min(1, z.remaining / 0.6);
      for (const c of z.o.cells) {
        this.gGround.lineStyle(1, 0xe8cf7e, 0.7 * k).strokeEllipse(c.x, c.y, c.r * 2, c.r * 1.3);
        this.gGround.fillStyle(0xe8cf7e, 0.1 * k).fillEllipse(c.x, c.y, c.r * 2, c.r * 1.3);
        for (let i = 0; i < 6; i++) {
          const a = this.time * (z.o.pull > 0 ? -2 : 0.6) + (i / 6) * Math.PI * 2;
          this.gGround.fillStyle(0xffe28a, 0.8 * k).fillRect(Math.round(c.x + Math.cos(a) * c.r * 0.8), Math.round(c.y + Math.sin(a) * c.r * 0.5), 2, 2);
        }
      }
    }
  }

  private drawOrbit(o: OrbitGroup): void {
    const k = o.remaining < 0.6 ? o.remaining / 0.6 : 1;
    if (o.o.well) {
      this.gGround.fillStyle(0x7a52d6, 0.12 * k).fillEllipse(o.x, o.y, o.o.well.r * 2, o.o.well.r * 1.4);
      this.gGround.lineStyle(1, 0xa98cff, 0.5 * k).strokeEllipse(o.x, o.y, o.o.well.r * 2, o.o.well.r * 1.4);
    }
    let list = this.zoneSprites.get(o.id);
    if (!list) {
      list = o.cores.map(() => this.scene.add.image(0, 0, 'fx2', 'fx_core').setBlendMode(Phaser.BlendModes.ADD));
      this.zoneSprites.set(o.id, list);
    }
    o.cores.forEach((c, i) => {
      list![i]?.setPosition(c.x, c.y).setDepth(c.y + 10).setAlpha(k);
      // a short trail behind each core
      this.gTop.fillStyle(0x9fe8ff, 0.35 * k).fillCircle(c.x - Math.cos(this.time * o.o.spin) * 2, c.y - Math.sin(this.time * o.o.spin) * 1.5, 2);
    });
  }

  private drawDisc(d: RecallDisc): void {
    // the recorded path, the disc's memory of where it has been
    const tr = d.trace;
    for (let i = 1; i < tr.length; i += 2) this.gGround.fillStyle(0xffb3d9, 0.25 + (i / tr.length) * 0.35).fillRect(Math.round(tr[i].x) - 1, Math.round(tr[i].y) + 5, 2, 2);
    let v = this.effectViews.get(d.id) as Phaser.GameObjects.Image | undefined;
    if (!v) {
      v = this.scene.add.image(d.x, d.y, 'fx2', 'fx_disc0');
      this.effectViews.set(d.id, v);
    }
    v.setPosition(Math.round(d.x), Math.round(d.y)).setFrame(`fx_disc${Math.floor(this.time * 20) % 2}`).setDepth(d.y + 10).setTint(d.phase === 'back' ? 0xffd8ec : 0xffffff);
    this.gGround.fillStyle(0x1d1a2b, 0.35).fillEllipse(d.x, d.y + 7, 8, 3);
  }

  /** A spiral that converges where a power is about to happen again. */
  private drawRewind(x: number, y: number, k: number): void {
    for (let i = 0; i < 10; i++) {
      const a = -this.time * 6 + i * 0.7;
      const r = (1 - k) * 22 + i * 1.2;
      this.gTop.fillStyle(0xffb3d9, 0.5 + 0.4 * k).fillRect(Math.round(x + Math.cos(a) * r), Math.round(y - 6 + Math.sin(a) * r * 0.6), 2, 2);
    }
  }

  private chain(x0: number, y0: number, x1: number, y1: number, alpha: number): void {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.max(1, Math.floor(len / 4));
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      this.gTop.fillStyle(i % 2 ? 0x8a6430 : 0xe8cf7e, alpha).fillRect(Math.round(x0 + (x1 - x0) * k) - 1, Math.round(y0 + (y1 - y0) * k + Math.sin(k * Math.PI) * 3) - 1, 3, 2);
    }
  }

  /** Small arc that empties as a timed effect runs out. */
  private countdown(x: number, y: number, k: number, col: number): void {
    const g = this.gTop;
    g.lineStyle(2, 0x1a2a35, 0.8).beginPath().arc(x, y, 5, 0, Math.PI * 2).strokePath();
    g.lineStyle(2, col, 1).beginPath().arc(x, y, 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, Math.min(1, k))).strokePath();
  }

  /** Enemy attack areas: the full shape is visible and fills up before it can hurt. */
  private drawHazard(h: Hazard): void {
    const g = this.gGround;
    const col = HAZARD_TINT[h.o.style] ?? 0xff4a4a;
    const k = h.warnP;
    const live = h.live;
    const blink = k > 0.75 && Math.floor(this.time * 16) % 2 === 0;
    const s = h.o.shape;
    if (s.k === 'circle') {
      g.fillStyle(col, live ? 0.45 : 0.12).fillEllipse(h.x, h.y, s.r * 2, s.r * 1.5);
      g.lineStyle(1, blink ? 0xffffff : col, 0.9).strokeEllipse(h.x, h.y, s.r * 2, s.r * 1.5);
      if (!live) g.fillStyle(col, 0.3).fillEllipse(h.x, h.y, s.r * 2 * k, s.r * 1.5 * k);
    } else if (s.k === 'line') {
      const ang = Math.atan2(s.y1 - h.y, s.x1 - h.x);
      const px = -Math.sin(ang) * (s.w / 2);
      const py = Math.cos(ang) * (s.w / 2);
      const pts = (len: number) => {
        const ex = h.x + (s.x1 - h.x) * len;
        const ey = h.y + (s.y1 - h.y) * len;
        return [new Phaser.Math.Vector2(h.x + px, h.y + py), new Phaser.Math.Vector2(ex + px, ey + py), new Phaser.Math.Vector2(ex - px, ey - py), new Phaser.Math.Vector2(h.x - px, h.y - py)];
      };
      g.fillStyle(col, live ? 0.55 : 0.12).fillPoints(pts(1), true);
      if (!live) g.fillStyle(col, 0.3).fillPoints(pts(k), true);
      g.lineStyle(1, blink ? 0xffffff : col, 0.8).strokePoints(pts(1), true);
    } else {
      const r = s.r * (live ? 1 : 1);
      g.fillStyle(col, live ? 0.45 : 0.12).slice(h.x, h.y, r, s.angle - s.arc / 2, s.angle + s.arc / 2, false).fillPath();
      if (!live) g.fillStyle(col, 0.3).slice(h.x, h.y, r * k, s.angle - s.arc / 2, s.angle + s.arc / 2, false).fillPath();
      g.lineStyle(1, blink ? 0xffffff : col, 0.8).slice(h.x, h.y, r, s.angle - s.arc / 2, s.angle + s.arc / 2, false).strokePath();
    }
  }

  /** A ground ring that fills up as a fuse burns: the universal "something lands here" signal. */
  private marker(x: number, y: number, r: number, k: number, col: number): void {
    const g = this.gGround;
    const blink = k > 0.7 && Math.floor(this.time * 16) % 2 === 0;
    g.fillStyle(col, 0.12 + k * 0.12).fillEllipse(x, y, r * 2, r * 1.5);
    g.lineStyle(1, blink ? 0xffffff : col, 0.9).strokeEllipse(x, y, r * 2, r * 1.5);
    g.fillStyle(col, 0.3).fillEllipse(x, y, r * 2 * k, r * 1.5 * k);
  }

  private drawTelegraphs(): void {
    const g = this.gGround;
    for (const e of this.world.enemies) {
      if (!e.tele || e.dead) continue;
      const k = Math.min(1, e.teleP);
      if (e.tele === 'lunge' || e.tele === 'charge') {
        const len = e.tele === 'lunge' ? 52 : 150;
        const wid = e.tele === 'lunge' ? 8 : 18;
        const ca = Math.cos(e.teleAngle);
        const sa = Math.sin(e.teleAngle);
        const px = -sa * (wid / 2);
        const py = ca * (wid / 2);
        const x0 = e.x;
        const y0 = e.y;
        const x1 = e.x + ca * len;
        const y1 = e.y + sa * len;
        g.fillStyle(0xff4a4a, 0.1 + 0.22 * k);
        g.fillPoints([new Phaser.Math.Vector2(x0 + px, y0 + py), new Phaser.Math.Vector2(x1 + px, y1 + py), new Phaser.Math.Vector2(x1 - px, y1 - py), new Phaser.Math.Vector2(x0 - px, y0 - py)], true);
        // fill line that races toward the tip
        g.lineStyle(2, 0xffd0d0, 0.8);
        g.lineBetween(x0, y0, x0 + ca * len * k, y0 + sa * len * k);
      } else if (e.tele === 'slam') {
        g.fillStyle(0xff4a4a, 0.12).fillEllipse(e.x, e.y, 80, 60);
        g.lineStyle(1, 0xffb0b0, 0.9).strokeEllipse(e.x, e.y, 80, 60);
        g.fillStyle(0xff4a4a, 0.25).fillEllipse(e.x, e.y, 80 * k, 60 * k);
      } else if (e.tele === 'phase') {
        // where the moth will reappear: a ring that closes in, with its silhouette
        const r = 14 - k * 8;
        g.lineStyle(1, 0xc7a4ff, 0.9).strokeEllipse(e.teleX, e.teleY, r * 2, r * 1.4);
        g.fillStyle(0xc7a4ff, 0.15 + k * 0.25).fillEllipse(e.teleX, e.teleY, 16, 10);
        this.gTop.fillStyle(0xe6dcff, 0.3 + k * 0.5).fillRect(e.teleX - 1, e.teleY - 14, 2, 6);
      } else if (e.tele === 'beam' || e.tele === 'fan') {
        const ca = Math.cos(e.teleAngle);
        const sa = Math.sin(e.teleAngle);
        const ox = e.x;
        const oy = e.y - 12;
        if (e.tele === 'beam') {
          g.lineStyle(1 + Math.floor(k * 3), 0xa98cff, 0.25 + k * 0.6);
          g.lineBetween(ox, oy, ox + ca * 220, oy + sa * 220);
        } else {
          g.fillStyle(0xa98cff, 0.08 + k * 0.18).slice(ox, oy, 120, e.teleAngle - 0.6, e.teleAngle + 0.6, false).fillPath();
          g.lineStyle(1, 0xc8b4ff, 0.7).slice(ox, oy, 120, e.teleAngle - 0.6, e.teleAngle + 0.6, false).strokePath();
        }
        this.gTop.fillStyle(0xffffff, k).fillCircle(ox, oy, 1 + k * 2);
      } else if (e.tele === 'throw') {
        // a little "!" above the thrower
        const y = e.y - 26 - Math.round(k * 2);
        this.gTop.fillStyle(0x1a2a35, 1).fillRect(e.x - 2, y - 1, 4, 9);
        this.gTop.fillStyle(0xff7a4a, 1).fillRect(e.x - 1, y, 2, 5).fillRect(e.x - 1, y + 6, 2, 1);
      }
    }
  }

  /** When Mirror is the carrier, show where the double would start and the path it would walk. */
  private drawRibbon(): void {
    const p = this.world.player;
    const rec = this.world.recorder;
    if (p.slots[0] !== 'mirror' || rec.length < 20 || p.state === 'dead') {
      this.ribbonGhost.setAlpha(0);
      return;
    }
    const n = rec.length;
    const g = this.gGround;
    for (let i = 0; i < n; i += 8) {
      const f = rec.frameAt(i);
      const a = 0.08 + (i / n) * 0.3;
      g.fillStyle(0xc7a4ff, a).fillRect(Math.round(f.x) - 1, Math.round(f.y), 2, 2);
    }
    const f0 = rec.frameAt(0);
    this.ribbonGhost.setPosition(Math.round(f0.x), Math.round(f0.y) + 2).setFrame(heroFrame(f0.facing, 'idle', 0, 0)).setAlpha(0.22 + Math.sin(this.time * 4) * 0.06);
  }

  private syncWisp(dt: number): void {
    const o = this.world.objective;
    const p = this.world.player;
    if (!o || !this.wispVisible) {
      this.wisp.setAlpha(0);
      this.wispCore.setAlpha(0);
      return;
    }
    const dx = o.x - p.x;
    const dy = o.y - p.y;
    const d = Math.hypot(dx, dy);
    // floats a little ahead of the player toward the objective, or over it when close
    const lead = Math.min(d, 34);
    const tx = d > 1 ? p.x + (dx / d) * lead : o.x;
    const ty = (d > 1 ? p.y + (dy / d) * lead : o.y) - 18 + Math.sin(this.time * 2.5) * 3;
    const k = Math.min(1, dt * 3);
    this.wispPos.x += (tx - this.wispPos.x) * k;
    this.wispPos.y += (ty - this.wispPos.y) * k;
    const fade = d < 30 ? 0.35 : 0.7;
    this.wisp.setPosition(this.wispPos.x, this.wispPos.y).setAlpha(fade * (0.8 + Math.sin(this.time * 5) * 0.2));
    this.wispCore.setPosition(Math.round(this.wispPos.x), Math.round(this.wispPos.y)).setAlpha(fade + 0.2);
    if (Math.random() < dt * 8) this.spark(this.wispPos.x, this.wispPos.y, 0xc7a4ff, 1, 20);
  }

  private animateWorld(dt: number): void {
    const p = this.world.player;
    // trees fade when the player walks behind their canopy
    for (const t of this.trees) {
      const behind = p.y < t.y && p.y > t.y - 46 && Math.abs(p.x - t.x) < 18;
      const target = behind ? 0.55 : 1;
      t.img.setAlpha(lerp(t.img.alpha, target, Math.min(1, dt * 10)));
    }
    for (const gr of this.grass) {
      const near = Math.abs(p.x - gr.x) < 7 && Math.abs(p.y - gr.y) < 6;
      const s = near ? (p.x < gr.x ? 2 : 0) : Math.sin(this.time * 1.6 + gr.ph + gr.x * 0.05) > 0.55 ? 2 : Math.sin(this.time * 1.6 + gr.ph + gr.x * 0.05) < -0.55 ? 0 : 1;
      gr.img.setFrame(`g${s}`);
    }
    for (const w of this.water) w.img.setFrame(`w${Math.floor(this.time * 3 + w.ph) % 4}`);
    this.audio.listener.x = p.x;
    this.audio.listener.y = p.y;
  }

  private ambient(dt: number): void {
    this.ambientT -= dt;
    if (this.ambientT > 0 || this.transients.length > MAX_TRANSIENTS - 20) return;
    this.ambientT = 0.35;
    const cam = this.scene.cameras.main;
    const v = cam.worldView;
    // fireflies drifting through the grove
    const x = v.x + Math.random() * v.width;
    const y = v.y + Math.random() * v.height;
    const img = this.scene.add.image(x, y, 'fx', 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(Math.random() < 0.7 ? 0xd8f08a : 0x9fe8ff).setScale(0.18).setDepth(D_TOP - 4).setAlpha(0);
    const ph = Math.random() * 6;
    this.transients.push({
      obj: img,
      t: 0,
      life: 4 + Math.random() * 2,
      step: (o, k) => {
        const im = o.obj as Phaser.GameObjects.Image;
        im.setPosition(x + Math.sin(o.t * 0.9 + ph) * 10, y - o.t * 4 + Math.cos(o.t * 1.3 + ph) * 4);
        im.setAlpha(Math.sin(k * Math.PI) * (0.5 + Math.sin(o.t * 7 + ph) * 0.3));
      },
    });
    // Phase 7: a butterfly now and then in green places, fluttering along a lazy path
    if (this.ambienceKind === 'grove' && Math.random() < 0.1) {
      const bx = v.x + Math.random() * v.width;
      const by = v.y + v.height * (0.2 + Math.random() * 0.6);
      const tint = [0xf6ecc0, 0xf39bbb, 0x9fd0ff, 0xc7a4ff, 0xffd36e][Math.floor(Math.random() * 5)];
      const fly = this.scene.add.image(bx, by, 'secrets', 'fx_butterfly0').setTint(tint).setDepth(D_TOP - 4).setAlpha(0);
      const dir = Math.random() < 0.5 ? -1 : 1;
      const ph = Math.random() * 6;
      this.transients.push({
        obj: fly,
        t: 0,
        life: 6 + Math.random() * 3,
        step: (o, k) => {
          const im = o.obj as Phaser.GameObjects.Image;
          im.setPosition(bx + dir * o.t * 12 + Math.sin(o.t * 1.3 + ph) * 10, by + Math.sin(o.t * 2.1 + ph) * 6 - o.t * 2);
          im.setFrame(Math.floor(o.t * 9) % 2 ? 'fx_butterfly1' : 'fx_butterfly0').setFlipX(dir < 0);
          im.setAlpha(Math.min(1, k * 6, (1 - k) * 6));
        },
      });
    }
    // the occasional falling leaf
    if (Math.random() < 0.25) {
      const lx = v.x + Math.random() * v.width;
      const leaf = this.scene.add.image(lx, v.y - 4, 'fx', 'fx_leaf').setDepth(D_TOP - 4);
      const sway = Math.random() * 6;
      this.transients.push({
        obj: leaf,
        t: 0,
        life: 6,
        step: (o) => {
          (o.obj as Phaser.GameObjects.Image).setPosition(lx + Math.sin(o.t * 1.5 + sway) * 14, v.y - 4 + o.t * 22).setAngle(Math.sin(o.t * 3) * 40);
        },
      });
    }
  }

  private pushTransient(t: Transient): void {
    if (this.transients.length >= MAX_TRANSIENTS) {
      t.obj.destroy();
      return;
    }
    this.transients.push(t);
  }

  private updateTransients(dt: number): void {
    for (const t of this.transients) {
      t.t += dt;
      t.step(t, Math.min(1, t.t / t.life));
    }
    const alive: Transient[] = [];
    for (const t of this.transients) {
      if (t.t >= t.life) t.obj.destroy();
      else alive.push(t);
    }
    this.transients = alive;
  }

  // ------------------------------------------------------------------ fx events

  private spark(x: number, y: number, tint: number, n: number, speed = 90): void {
    this.sparks.setParticleTint(tint);
    this.sparks.setParticleSpeed(speed * 0.4, speed);
    this.sparks.explode(n, x, y);
  }

  private puff(x: number, y: number, n: number): void {
    this.puffs.explode(n, x, y);
  }

  private flashGlow(x: number, y: number, tint: number, scale: number, life = 0.25): void {
    const img = this.scene.add.image(x, y, 'fx', 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(tint).setScale(scale).setDepth(D_TOP - 8);
    this.transients.push({ obj: img, t: 0, life, step: (o, k) => (o.obj as Phaser.GameObjects.Image).setAlpha(1 - k) });
  }

  private ring(x: number, y: number, tint: number, from: number, to: number, life = 0.3): void {
    const img = this.scene.add.image(x, y, 'fx', 'fx_ring').setTint(tint).setDepth(D_TOP - 7);
    this.transients.push({
      obj: img,
      t: 0,
      life,
      step: (o, k) => (o.obj as Phaser.GameObjects.Image).setScale(lerp(from, to, k) / 16, (lerp(from, to, k) / 16) * 0.75).setAlpha(1 - k),
    });
  }

  private damageNumber(x: number, y: number, dmg: number, color: number): void {
    const n = Math.max(1, Math.round(dmg));
    const digits = String(n).split('');
    const c = this.scene.add.container(x, y).setDepth(D_TOP + 5);
    digits.forEach((d, i) => c.add(this.scene.add.image((i - (digits.length - 1) / 2) * 4, 0, 'fx', `fx_d${d}`).setTint(color)));
    const vx = (Math.random() - 0.5) * 16;
    this.transients.push({
      obj: c,
      t: 0,
      life: 0.6,
      step: (o, k) => {
        o.obj.setPosition(Math.round(x + vx * k), Math.round(y - 14 * Math.sin(k * Math.PI * 0.6)));
        o.obj.setAlpha(k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1);
      },
    });
  }

  handleFx(fx: Fx): void {
    switch (fx.t) {
      case 'erasure':
        this.scene.cameras.main.flash(260, 240, 232, 255);
        break;
      case 'residue': {
        const tint = fx.kind === 'cinder' ? 0xf2a65a : fx.kind === 'rift' ? 0xa98cff : 0xc7a4ff;
        if (fx.ev === 'burst') {
          this.flashGlow(fx.x, fx.y, tint, 2.2, 0.3);
          this.ring(fx.x, fx.y, tint, 4, 30, 0.35);
          this.spark(fx.x, fx.y, tint, 12, 120);
        } else if (fx.ev === 'fix') this.ring(fx.x, fx.y, 0xe8cf7e, 16, 6, 0.3);
        else if (fx.ev === 'spawn') this.ring(fx.x, fx.y, tint, 2, 12, 0.25);
        else this.puff(fx.x, fx.y, 4);
        break;
      }
      case 'slash': {
        const key = `fx_slash${fx.step}`;
        const off = 9;
        const img = this.scene.add
          .image(fx.x + Math.cos(fx.angle) * off, fx.y - 6 + Math.sin(fx.angle) * off, 'fx', key)
          .setRotation(fx.angle)
          .setDepth(fx.y + 8);
        if (fx.step === 1) img.setFlipY(true);
        if (fx.ghost) img.setTint(0xc7a4ff).setBlendMode(Phaser.BlendModes.ADD);
        this.transients.push({
          obj: img,
          t: 0,
          life: 0.14,
          step: (o, k) => (o.obj as Phaser.GameObjects.Image).setAlpha(1 - k * k).setScale(0.85 + k * 0.25),
        });
        break;
      }
      case 'hit':
        this.spark(fx.x, fx.y, fx.player ? 0xff7070 : 0xffffff, fx.heavy ? 10 : 6, fx.heavy ? 140 : 100);
        this.damageNumber(fx.x, fx.y - 6, fx.dmg, fx.player ? 0xff7070 : fx.heavy ? 0xffd36e : 0xffffff);
        this.audio.play('hit', fx.x, fx.y);
        break;
      case 'burst': {
        const scale = fx.r / 22;
        const img = this.scene.add.image(fx.x, fx.y - 2, 'fx', 'fx_burst0').setScale(scale).setDepth(fx.y + 20);
        this.transients.push({ obj: img, t: 0, life: 0.36, step: (o, k) => (o.obj as Phaser.GameObjects.Image).setFrame(`fx_burst${Math.min(5, Math.floor(k * 6))}`) });
        this.flashGlow(fx.x, fx.y, 0xffa040, scale * 2.4, 0.3);
        this.spark(fx.x, fx.y, 0xffd36e, fx.small ? 6 : 14, fx.small ? 100 : 160);
        this.puff(fx.x, fx.y, fx.small ? 2 : 5);
        break;
      }
      case 'wave':
        this.puff(fx.x, fx.y, 4);
        break;
      case 'blink': {
        const steps = 5;
        for (let i = 0; i < steps; i++) {
          const k = i / steps;
          const img = this.scene.add
            .image(lerp(fx.x0, fx.x1, k), lerp(fx.y0, fx.y1, k) + 2, 'hero', this.player.sprite.frame.name)
            .setOrigin(0.5, 1)
            .setTint(0x7fd8ff)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setDepth(lerp(fx.y0, fx.y1, k));
          this.transients.push({ obj: img, t: 0, life: 0.18 + k * 0.12, step: (o, kk) => (o.obj as Phaser.GameObjects.Image).setAlpha(0.6 * (1 - kk)) });
        }
        this.spark(fx.x1, fx.y1 - 8, 0x7fd8ff, 8, 90);
        this.spark(fx.x0, fx.y0 - 8, 0x7fd8ff, 5, 60);
        break;
      }
      case 'phantom':
        this.ring(fx.x, fx.y - 6, 0xc7a4ff, 6, 26, 0.25);
        this.spark(fx.x, fx.y - 6, 0xc7a4ff, 8, 110);
        break;
      case 'dodge':
        this.puff(fx.x, fx.y, 3);
        break;
      case 'spawn':
        this.ring(fx.x, fx.y - 4, 0xa98cff, 4, 22, 0.4);
        this.spark(fx.x, fx.y - 6, 0xa98cff, 8, 70);
        break;
      case 'death':
        this.puff(fx.x, fx.y - 4, 6);
        this.spark(fx.x, fx.y - 6, fx.kind === 'emberling' ? 0xf2a65a : fx.kind === 'skitterling' ? 0xa98cff : 0xc8b090, 14, 130);
        this.flashGlow(fx.x, fx.y - 6, 0xffffff, 1.2, 0.2);
        break;
      case 'pickup':
        this.spark(fx.x, fx.y - 8, hexNum(fx.color), 16, 120);
        this.ring(fx.x, fx.y - 8, hexNum(fx.color), 4, 30, 0.45);
        this.flashGlow(fx.x, fx.y - 8, hexNum(fx.color), 2, 0.4);
        break;
      case 'cast':
        this.ring(fx.x, fx.y - 10, hexNum(fx.color), 3, 14, 0.2);
        this.flashGlow(fx.x, fx.y - 12, hexNum(fx.color), 1, 0.2);
        break;
      case 'telegraph':
        break;
      case 'burn':
        for (let i = 0; i < 4; i++) this.scene.time.delayedCall(i * 90, () => this.spark(fx.x + (Math.random() - 0.5) * 12, fx.y - 6, i % 2 ? 0xffd36e : 0xf27a3a, 6, 70));
        this.flashGlow(fx.x, fx.y - 6, 0xff8a3a, 1.6, 0.6);
        break;
      case 'thud':
        this.puff(fx.x, fx.y, 6);
        this.spark(fx.x, fx.y - 4, 0xc8b090, 8, 100);
        break;
      case 'tink':
        this.spark(fx.x, fx.y - 6, 0xffffff, 4, 80);
        break;
      case 'gate':
        this.spark(fx.x, fx.y - 6, fx.open ? 0xa98cff : 0x5aa860, 10, 90);
        break;
      case 'plate':
        if (fx.on) this.ring(fx.x, fx.y, 0x63d2c0, 3, 12, 0.3);
        break;
      case 'heal':
        this.spark(fx.x, fx.y - 10, 0xa8dc7c, 12, 60);
        this.flashGlow(fx.x, fx.y - 10, 0xa8dc7c, 1.2, 0.4);
        break;
      case 'rift': {
        this.scene.cameras.main.flash(500, 200, 180, 255);
        const crack = this.scene.add.image(fx.x, fx.y, 'props', 'riftCrack').setDepth(D_DECAL + 8).setScale(0.2, 1);
        this.scene.tweens.add({ targets: crack, scaleX: 1, duration: 450, ease: 'Back.out' });
        const glow = this.scene.add.image(fx.x, fx.y, 'fx', 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(0x7a52d6).setScale(3).setDepth(D_DECAL + 9);
        this.scene.tweens.add({ targets: glow, alpha: { from: 1, to: 0.35 }, duration: 1200, yoyo: true, repeat: -1 });
        for (let i = 0; i < 6; i++) this.scene.time.delayedCall(i * 120, () => this.spark(fx.x + (Math.random() - 0.5) * 30, fx.y - 4, 0xa98cff, 8, 110));
        break;
      }
      case 'rewind':
        this.ring(fx.x, fx.y - 4, 0xffb3d9, 18, 4, 0.3);
        this.spark(fx.x, fx.y - 6, 0xffb3d9, 6, 60);
        break;
      case 'rewindMark':
        break;
      case 'dash': {
        const steps = 6;
        for (let i = 0; i < steps; i++) {
          const k = i / steps;
          const img = this.scene.add
            .image(lerp(fx.x0, fx.x1, k), lerp(fx.y0, fx.y1, k) + 2, 'hero', 'right_attack1')
            .setOrigin(0.5, 1)
            .setTint(0xffb3d9)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setFlipX(fx.x1 < fx.x0)
            .setDepth(lerp(fx.y0, fx.y1, k));
          this.pushTransient({ obj: img, t: 0, life: 0.2 + k * 0.1, step: (o, kk) => (o.obj as Phaser.GameObjects.Image).setAlpha(0.55 * (1 - kk)) });
        }
        break;
      }
      case 'beam': {
        const g = this.scene.add.graphics().setDepth(D_TOP - 3).setBlendMode(Phaser.BlendModes.ADD);
        this.pushTransient({
          obj: g as unknown as Phaser.GameObjects.Image,
          t: 0,
          life: 0.25,
          step: (o, kk) => {
            g.clear();
            g.lineStyle(6 * (1 - kk) + 1, 0xa98cff, 0.9 * (1 - kk)).lineBetween(fx.x0, fx.y0, fx.x1, fx.y1);
            g.lineStyle(2, 0xffffff, 1 - kk).lineBetween(fx.x0, fx.y0, fx.x1, fx.y1);
          },
        });
        this.spark(fx.x1, fx.y1, 0xa98cff, 8, 90);
        break;
      }
      case 'attune':
        this.ring(fx.x, fx.y - 20, CATEGORY_TINT[fx.cat] ?? 0xffffff, 4, 34, 0.5);
        this.flashGlow(fx.x, fx.y - 20, CATEGORY_TINT[fx.cat] ?? 0xffffff, 2.4, 0.5);
        break;
      case 'roots':
        this.puff(fx.x, fx.y, 3);
        this.spark(fx.x, fx.y - 4, fx.r > 30 ? 0xff9a5a : 0x9a6a3a, Math.min(14, 4 + fx.r / 4), 110);
        break;
      case 'fall':
        for (let i = 0; i < 6; i++) this.scene.time.delayedCall(i * 70, () => this.puff(fx.x + (Math.random() - 0.5) * 20, fx.y + (Math.random() - 0.5) * 40, 2));
        this.spark(fx.x, fx.y, 0x9a8f80, 16, 80);
        break;
      case 'bossIntro':
        this.onBossIntro(fx.name);
        this.scene.cameras.main.flash(300, 60, 40, 90);
        break;
      case 'upgrade':
        this.spark(fx.x, fx.y - 8, 0xe8cf7e, 20, 130);
        this.ring(fx.x, fx.y - 8, 0xe8cf7e, 4, 36, 0.5);
        this.flashGlow(fx.x, fx.y - 8, 0xe8cf7e, 2.6, 0.5);
        break;
      case 'shake':
        if (this.shakeEnabled) this.scene.cameras.main.shake(fx.dur * 1000, Math.min(0.02, fx.amount / 480));
        break;
      case 'micro':
        this.secrets.micro(fx.id, fx.x, fx.y, fx.v);
        break;
      case 'sfx':
        this.audio.play(fx.id, fx.x, fx.y);
        break;
    }
  }

  /** Brief visual for a newly discovered fusion around the player. */
  fusionBloom(color: number): void {
    const p = this.world.player;
    this.ring(p.x, p.y - 10, color, 6, 40, 0.6);
    this.flashGlow(p.x, p.y - 10, color, 3, 0.6);
    this.spark(p.x, p.y - 10, color, 24, 140);
  }

  /** Holds the celebration frame for a moment (while the player stands still). */
  victoryPose(): void {
    this.victoryT = 3;
  }
  private victoryT = 0;
}

// ------------------------------------------------------------------ frame pickers

export function heroFrame(facing: number, pose: string, t: number, step: number): string {
  const dir = dir4FromAngle(facing);
  let name = 'idle0';
  if (pose === 'idle') name = Math.floor(t * 2) % 2 ? 'idle1' : 'idle0';
  else if (pose === 'walk') name = `walk${Math.floor(t * 9) % 4}`;
  else if (pose.startsWith('attack')) name = t < BAL.player.attack.windup[step] ? 'attack0' : 'attack1';
  else if (pose === 'dodge') name = 'dodge0';
  else if (pose === 'cast') name = 'cast0';
  else if (pose === 'hurt') name = 'hurt0';
  else if (pose === 'dead') name = 'dead0';
  return `${dir}_${name}`;
}

function enemyFrame(e: Enemy | Actor & { kind: string }): string {
  const dir = Math.cos(e.facing) >= 0 ? 'right' : 'left';
  const poses = ENEMY_POSES[e.kind];
  let p = e.pose;
  if (p === 'idle') p = poses.includes('idle1') && Math.floor(e.poseT * 3) % 2 ? 'idle1' : 'idle0';
  else if (p === 'walk') p = Math.floor(e.poseT * 7) % 2 ? 'walk1' : 'walk0';
  if (!poses.includes(p)) p = p === 'stunned' ? 'hurt' : 'idle0';
  return `${e.kind}_${dir}_${p}`;
}
