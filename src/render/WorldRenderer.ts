import Phaser from 'phaser';
import { BAL, TILE } from '../config/balance.ts';
import { dir4FromAngle, hash2, lerp } from '../core/math.ts';
import { paintGround, paintRowStrip, STRIP_OVER } from '../art/world.ts';
import type { Audio } from '../audio/Audio.ts';
import type { Actor } from '../sim/Actor.ts';
import { Blast, EmberSeed, EnemyBomb, Ghost, Phantom, Wave, type Effect } from '../sim/echo/effects.ts';
import { ECHOES } from '../sim/echo/data.ts';
import type { Enemy } from '../sim/enemies.ts';
import type { Player } from '../sim/Player.ts';
import { Boulder, Bramble, Gate, Lantern, Pickup, Plate, Shrine, Sign, type Prop } from '../sim/props.ts';
import type { Fx, World } from '../sim/World.ts';
import { addSheet } from './textures.ts';

const D_GROUND = -100000;
const D_DECAL = -50000;
const D_SHADOW = -40000;
const D_TOP = 100000;

const ENEMY_POSES: Record<string, string[]> = {
  emberling: ['idle0', 'idle1', 'walk0', 'walk1', 'windup', 'lunge', 'hurt', 'spawn'],
  skitterling: ['idle0', 'walk0', 'walk1', 'windup', 'lunge', 'hurt', 'spawn'],
  thudhorn: ['idle0', 'walk0', 'walk1', 'windup', 'lunge', 'stunned', 'hurt', 'spawn'],
};

const hexNum = (s: string) => parseInt(s.slice(1), 16);

interface Transient {
  obj: Phaser.GameObjects.Image | Phaser.GameObjects.Container;
  t: number;
  life: number;
  step: (o: Transient, k: number) => void;
}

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
  /** Hides the guide wisp (e.g. during the intro beat). */
  wispVisible = true;

  constructor(scene: Phaser.Scene, world: World, audio: Audio) {
    this.scene = scene;
    this.world = world;
    this.audio = audio;
    const map = world.map;

    // ground and baked rows
    const ground = paintGround(map);
    addSheet(scene, 'ground', ground, { g: [0, 0, ground.width, ground.height] });
    scene.add.image(0, 0, 'ground', 'g').setOrigin(0).setDepth(D_GROUND);
    for (let ty = 0; ty < map.h; ty++) {
      const s = paintRowStrip(map, ty);
      if (!s) continue;
      const key = `strip${ty}`;
      addSheet(scene, key, s, { s: [0, 0, s.width, s.height] });
      scene.add.image(0, ty * TILE - STRIP_OVER, key, 's').setOrigin(0).setDepth((ty + 1) * TILE);
    }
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
    scene.add.image(0, 0, 'fx', 'glow').setScrollFactor(0).setOrigin(0.5).setScale(18).setTint(0xffe2a8).setAlpha(0.13).setBlendMode(Phaser.BlendModes.ADD).setDepth(D_TOP + 10);
    if (scene.game.renderer.type === Phaser.WEBGL) {
      try {
        cam.postFX.addVignette(0.5, 0.5, 0.92, 0.28);
      } catch {
        /* postFX not available */
      }
    }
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
    this.updateTransients(dt);
    this.ambient(dt);
    for (const fx of w.fx) this.handleFx(fx);
    w.fx.length = 0;
  }

  private syncPlayer(p: Player, a: number): void {
    const x = lerp(p.px, p.x, a);
    const y = lerp(p.py, p.y, a);
    const v = this.player;
    v.sprite.setPosition(Math.round(x), Math.round(y) + 2).setDepth(y);
    v.shadow.setPosition(Math.round(x), Math.round(y) + 1);
    const celebrating = this.victoryT > 0 && p.pose === 'idle';
    v.sprite.setFrame(celebrating ? 'down_victory0' : heroFrame(p.facing, p.pose, p.poseT, p.comboStep));
    // flashing while invulnerable after a hit (not during dodges)
    const blink = p.iframes > 0 && p.state !== 'dodge' && p.state !== 'dead' && Math.floor(p.iframes * 20) % 2 === 0;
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
      if (!v) {
        v = this.makeActorView(e.kind, `${e.kind}_right_spawn`, e.kind === 'thudhorn' ? 'fx_shadowL' : 'fx_shadowM');
        this.enemyViews.set(e.id, v);
      }
      const x = lerp(e.px, e.x, a);
      const y = lerp(e.py, e.y, a);
      v.sprite.setPosition(Math.round(x), Math.round(y) + Math.ceil(e.r * 0.5)).setDepth(y);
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
    }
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
    if (p instanceof Gate) return [img(p.style === 'rift' ? 'gateRift0' : 'gateVines0').setOrigin(0.5, 1).setPosition(p.x, p.y + 8).setDepth(p.y + 7)];
    if (p instanceof Shrine) {
      const glow = s.add.image(p.x, p.y - 16, 'fx', 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(0xc7a4ff).setScale(1.4).setDepth(p.y + 6);
      return [img('shrine').setOrigin(0.5, 1).setPosition(p.x, p.y + 6).setDepth(p.y + 5), s.add.image(p.x, p.y - 18, 'props', 'crystal').setDepth(p.y + 6), glow];
    }
    if (p instanceof Lantern) {
      const glow = s.add.image(p.x, p.y - 16, 'fx', 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(0xffc070).setScale(2.2).setDepth(D_TOP - 20);
      return [img('lantern').setOrigin(0.5, 1).setPosition(p.x, p.y + 4).setDepth(p.y + 3), glow];
    }
    if (p instanceof Sign) return [img('sign').setOrigin(0.5, 1).setPosition(p.x, p.y + 6).setDepth(p.y + 5)];
    return [];
  }

  private updatePropView(p: Prop, v: Phaser.GameObjects.Image[]): void {
    if (p instanceof Bramble && p.burning >= 0) {
      const k = p.burning / 0.6;
      v[0].setTint(Math.floor(this.time * 20) % 2 ? 0xffa060 : 0xff6040).setScale(1, 1 - k * 0.7).setAlpha(1 - k * 0.5);
    } else if (p instanceof Boulder) {
      v[0].setPosition(p.x, p.y + 6).setDepth(p.y + 6);
      v[1].setPosition(p.x, p.y + 6);
      if (p.interactable) this.drawPrompt(p.x, p.y - 14, p);
    } else if (p instanceof Plate) v[0].setFrame(p.pressed ? 'plateOn' : 'plate');
    else if (p instanceof Gate) {
      const f = Math.floor(this.time * 6 + p.x * 0.1) % 3;
      v[0].setFrame(`${p.style === 'rift' ? 'gateRift' : 'gateVines'}${f}`);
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
    }
  }

  /** Small bobbing marker over interactables near the player. */
  private drawPrompt(x: number, y: number, prop?: Prop): void {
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
    const color = p.echo ? hexNum(ECHOES[p.echo].color) : 0xa8dc7c;
    const core = s.add.image(p.x, p.y, 'props', p.echo ? `orb_${p.echo}` : 'mote');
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
  }

  private effectImage(e: Effect, frame: string, tint: number): Phaser.GameObjects.Image {
    let v = this.effectViews.get(e.id);
    if (!v) {
      v = this.scene.add.image(e.x, e.y, 'fx', frame).setTint(tint);
      this.effectViews.set(e.id, v);
    }
    return v;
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
    if (this.ambientT > 0) return;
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
      case 'shake':
        if (this.shakeEnabled) this.scene.cameras.main.shake(fx.dur * 1000, Math.min(0.02, fx.amount / 480));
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
