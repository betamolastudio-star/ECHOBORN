/**
 * Phase 7 presentation: decor (animated, culled outside the camera), the views of the
 * secret props, micro events and the stage effects of the new cinematics (rain that
 * stops in mid-air, a golden world that never broke, memory windows, echoes orbiting
 * the hero, a reflection that moves first).
 *
 * Owned by WorldRenderer; it borrows the renderer's particles and transients through `Kit`.
 */
import Phaser from 'phaser';
import { TILE } from '../config/balance.ts';
import { hash2, lerp } from '../core/math.ts';
import { paintGround, paintRowStrip, STRIP_OVER } from '../art/world.ts';
import type { DecorSpec } from '../secrets/layout.ts';
import { ECHOES } from '../sim/echo/data.ts';
import type { EchoId } from '../sim/echo/types.ts';
import type { Prop } from '../sim/props.ts';
import { Curio, EchoTarget, GhostSpan, ReflectBridge, RelicProp, SecretWall, SettleSteps, Sleeper, Wisp } from '../sim/secrets.ts';
import { TileMap } from '../sim/TileMap.ts';
import type { World } from '../sim/World.ts';
import { buildCrossingRows } from '../world/crossingMap.ts';
import { buildGroveRows } from '../world/groveMap.ts';

const D_DECAL = -50000;
const D_TOP = 100000;
const T = (t: number) => t * TILE + 8;

export interface Transient {
  obj: Phaser.GameObjects.Image | Phaser.GameObjects.Container;
  t: number;
  life: number;
  step: (o: Transient, k: number) => void;
}

export interface Kit {
  scene: Phaser.Scene;
  world: World;
  time(): number;
  gTop: Phaser.GameObjects.Graphics;
  gGround: Phaser.GameObjects.Graphics;
  spark(x: number, y: number, tint: number, n: number, speed?: number): void;
  puff(x: number, y: number, n: number): void;
  flashGlow(x: number, y: number, tint: number, scale: number, life?: number): void;
  ring(x: number, y: number, tint: number, from: number, to: number, life?: number): void;
  push(t: Transient): void;
  prompt(x: number, y: number, prop: Prop): void;
  sfx(id: string, x?: number, y?: number): void;
}

interface DecorView {
  spec: DecorSpec;
  img: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image | null;
  x: number;
  y: number;
}

/** Vista windows for "A World Remembered": which places and what changed there. */
export interface VistaInfo {
  area: 'grove' | 'crossing';
  /** Centre tile and crop size (tiles). */
  at: [number, number];
  sprites: { frame: string; tex?: string; at: [number, number]; glow?: number }[];
  title: string;
  sub: string;
  /** The place as it would be without the Fracture: the void under the bridges is a river again. */
  whole?: boolean;
}

export class SecretsView {
  private readonly k: Kit;
  private decor: DecorView[] = [];
  private altWorld = false;
  private overlay: Phaser.GameObjects.Rectangle | null = null;
  private flashRect: Phaser.GameObjects.Rectangle | null = null;
  private rain: { img: Phaser.GameObjects.Image; x: number; y: number; v: number }[] = [];
  private rainState: 'off' | 'fall' | 'frozen' | 'fading' = 'off';
  private rainT = 0;
  private orbiters: Phaser.GameObjects.Image[] = [];
  private vista: Phaser.GameObjects.Container | null = null;
  private reflection: Phaser.GameObjects.Image | null = null;
  private reflectionGlow: Phaser.GameObjects.Image | null = null;
  private reflectT = 0;
  private shafts: Phaser.GameObjects.Image[] = [];
  private traceT = -1;
  private danceT = -1;
  private singT = -1;
  private clockRunT = -1;
  private cupDown = false;
  private doorT = -1;
  private lampT = -1;
  /** Called when the rain has faded out completely (the game layer brings the music back). */
  onRainEnd: () => void = () => {};
  /** Echo ids the hero carries (for the orbit). */
  owned: () => EchoId[] = () => [];

  constructor(k: Kit) {
    this.k = k;
  }

  get alt(): boolean {
    return this.altWorld;
  }

  // ------------------------------------------------------------------ decor

  setDecor(specs: DecorSpec[]): void {
    for (const d of this.decor) {
      d.img.destroy();
      d.glow?.destroy();
    }
    const s = this.k.scene;
    this.decor = specs.map((spec) => {
      const x = spec.at[0] * TILE + 8;
      const y = spec.at[1] * TILE + 8;
      const tex = s.textures.get('secrets');
      const frame = tex.has(spec.frame) ? spec.frame : tex.has(`${spec.frame}0`) ? `${spec.frame}0` : '__BASE';
      const img = s.add.image(x, y + 8, 'secrets', frame).setOrigin(0.5, 1).setFlipX(!!spec.flip);
      if (frame === '__BASE') img.setVisible(false);
      img.setDepth(spec.flat ? D_DECAL + 8 + (spec.depth ?? 0) * 0.01 : y + 7 + (spec.depth ?? 0));
      if (spec.alpha !== undefined) img.setAlpha(spec.alpha);
      const glow = spec.glow !== undefined ? s.add.image(x, y - 4, 'fx', 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(spec.glow).setScale(1.1).setAlpha(0.35).setDepth(D_TOP - 24) : null;
      return { spec, img, glow, x, y };
    });
  }

  private animateDecor(dt: number): void {
    const cam = this.k.scene.cameras.main.worldView;
    const t = this.k.time();
    const p = this.k.world.player;
    for (const d of this.decor) {
      const on = d.x > cam.x - 80 && d.x < cam.right + 80 && d.y > cam.y - 100 && d.y < cam.bottom + 100;
      d.img.setVisible(on && d.img.frame.name !== '__BASE');
      d.glow?.setVisible(on);
      if (!on) continue;
      const sp = d.spec;
      const ph = (sp.p ?? 0) + d.x * 0.013;
      switch (sp.anim) {
        case 'bob':
          d.img.y = d.y + 8 + Math.sin(t * 2 + ph) * 1.5;
          break;
        case 'hover':
          // frozen in the stopped second: a slow drift up and down, never falling
          d.img.y = d.y + 8 - 6 + Math.sin(t * 0.7 + ph) * 1.2;
          d.img.angle = Math.sin(t * 0.5 + ph) * 4;
          break;
        case 'drift':
          d.img.y = d.y + 8 + Math.sin(t * 0.6 + ph) * 5;
          d.img.x = d.x + Math.sin(t * 0.35 + ph) * 4;
          d.img.angle = Math.sin(t * 0.4 + ph) * 8;
          break;
        case 'sway':
          d.img.angle = Math.sin(t * 1.4 + ph) * 3;
          break;
        case 'flicker':
          if (d.glow) d.glow.setAlpha(0.42 + Math.sin(t * 9 + ph) * 0.05 + Math.sin(t * 23) * 0.03);
          break;
        case 'pulse':
          if (d.glow) d.glow.setAlpha(0.22 + Math.sin(t * 2.2 + ph) * 0.12);
          break;
        case 'clock':
          this.drawClock(d, t);
          break;
        case 'spark':
          // Orren's repair: a few sparks now and then
          if (Math.random() < dt * 0.8) {
            this.k.spark(d.x, d.y - 6, 0xffd36e, 3, 50);
            if (Math.random() < 0.3) this.k.sfx('tink', d.x, d.y);
          }
          break;
        case 'fracture':
          // the Fracture still loose here: violet motes rising, now and then a small tear of light
          if (Math.random() < dt * 2.2) this.k.spark(d.x + (Math.random() - 0.5) * 18, d.y - 2 - Math.random() * 8, 0xb48cff, 1, 16);
          if (Math.random() < dt * 0.25) this.k.ring(d.x, d.y - 4, 0xa98cff, 2, 12, 0.5);
          break;
      }
      if (sp.fadeIn) {
        const [x0, y0, x1, y1] = sp.fadeIn;
        const inside = p.x > x0 * TILE && p.x < (x1 + 1) * TILE && p.y > y0 * TILE && p.y < (y1 + 1) * TILE;
        d.img.setAlpha(lerp(d.img.alpha, inside ? (sp.fadeTo ?? 0.18) : 1, Math.min(1, dt * 8)));
      }
      if (sp.frame === 'sealDoor') {
        const open = this.k.world.props.some((q) => q instanceof SecretWall && q.style === 'seal' && q.open);
        d.img.setAlpha(lerp(d.img.alpha, open ? 0 : 1, Math.min(1, dt * 2)));
      }
      if (sp.frame === 'cup' && this.cupDown) {
        d.img.y = lerp(d.img.y, d.y + 10, Math.min(1, dt * 10));
        d.img.angle = 0;
      }
      if (sp.frame.startsWith('doorLoop')) d.img.setFrame(this.doorT > 0 && Math.floor(this.doorT * 3) % 2 === 0 ? 'doorLoop1' : 'doorLoop0');
      if (sp.frame === 'oldLantern') d.img.setFrame(this.lampT > 0 ? 'oldLanternOn' : 'oldLantern');
    }
  }

  /** Clock hands: a stopped hour (p), or running (p < 0, after the gears remembered). */
  private drawClock(d: DecorView, t: number): void {
    const big = d.spec.frame === 'clockHands';
    const cx = d.x;
    const cy = big ? d.y - 2 : d.img.y - 8;
    let hour = d.spec.p ?? 0;
    if (hour < 0 || (big && this.clockRunT >= 0)) hour = 9 + ((this.clockRunT >= 0 ? this.clockRunT * 0.08 : 0) + t * 0.0003);
    else if (!big) hour += Math.floor(t * 0.5 + (d.spec.p ?? 0)) % 2 ? 0.02 : 0; // the small clocks twitch, stuck
    const r = big ? 8 : 4;
    const ah = (hour / 12) * Math.PI * 2 - Math.PI / 2;
    const am = ((hour % 1) * Math.PI * 2) - Math.PI / 2;
    const g = this.k.gTop;
    g.lineStyle(1, 0x3a2e40, 1);
    g.lineBetween(cx, cy, cx + Math.cos(ah) * r * 0.6, cy + Math.sin(ah) * r * 0.6);
    g.lineBetween(cx, cy, cx + Math.cos(am) * r, cy + Math.sin(am) * r);
  }

  // ------------------------------------------------------------------ prop views

  /** Images for a Phase 7 prop, or null if the prop is not one of ours. */
  makeView(p: Prop): Phaser.GameObjects.Image[] | null {
    const s = this.k.scene;
    const glow = (x: number, y: number, tint: number, scale = 1.2) => s.add.image(x, y, 'fx', 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(tint).setScale(scale).setAlpha(0).setDepth(D_TOP - 21);
    if (p instanceof Curio) {
      if (!p.frame) return [];
      return [s.add.image(p.x, p.y + p.hh + 2, 'secrets', p.frame).setOrigin(0.5, 1).setDepth(p.y + p.hh + 1), glow(p.x, p.y - 8, 0xc8a8ff)];
    }
    if (p instanceof RelicProp) {
      const id = `r_${p.relic}`;
      return [s.add.image(p.x, p.y, 'secrets', s.textures.get('secrets').has(id) ? id : 'r_relic:ninth.chord').setDepth(p.y + 6), glow(p.x, p.y - 2, 0xffe8a0, 1)];
    }
    if (p instanceof EchoTarget) {
      if (!p.frame) return [];
      return [s.add.image(p.x, p.y + p.hh + 2, 'secrets', p.frame).setOrigin(0.5, 1).setDepth(p.y + p.hh + 1), glow(p.x, p.y - 6, 0xffc070)];
    }
    if (p instanceof SecretWall) {
      if (p.style === 'seal') return [];
      const frame = p.style === 'roots' ? 'wallRoots' : p.style === 'slab' ? 'wallSlab' : 'wallBrick';
      return [s.add.image(p.x, p.y + 8, 'secrets', frame).setOrigin(0.5, 1).setDepth(p.y + 7)];
    }
    if (p instanceof Wisp) return [s.add.image(p.x, p.y, 'fx', 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(0xd8f0ff).setScale(0.55).setDepth(D_TOP - 3), s.add.image(p.x, p.y, 'fx', 'fx_spark').setDepth(D_TOP - 2)];
    if (p instanceof ReflectBridge || p instanceof GhostSpan) {
      const frame = p instanceof ReflectBridge ? 'plankTile' : 'spanTile';
      return p.tiles.map(([tx, ty]) => s.add.image(tx * TILE + 8, ty * TILE + 8, 'secrets', frame).setDepth(D_DECAL + 3));
    }
    if (p instanceof Sleeper) return [s.add.image(p.x, p.y + 14, 'secrets', 'sleeper0').setOrigin(0.5, 1).setDepth(p.y + 14)];
    if (p instanceof SettleSteps) return p.tiles.map(([tx, ty]) => s.add.image(tx * TILE + 8, ty * TILE + 12, 'secrets', 'stepStone').setOrigin(0.5, 1).setDepth(ty * TILE + 4));
    return null;
  }

  /** Per-frame update of a Phase 7 prop view. True if handled. */
  updateView(p: Prop, v: Phaser.GameObjects.Image[]): boolean {
    if (!this.isOurs(p)) return false;
    // culling: views far from the camera are hidden and not animated
    const cam = this.k.scene.cameras.main.worldView;
    if (p.x + p.hw < cam.x - 64 || p.x - p.hw > cam.right + 64 || p.y + p.hh < cam.y - 96 || p.y - p.hh > cam.bottom + 96) {
      for (const o of v) if (o.visible) o.setVisible(false);
      return true;
    }
    for (const o of v) if (!o.visible) o.setVisible(true);
    const t = this.k.time();
    if (p instanceof Curio) {
      if (v[0]) {
        const alt = `${p.frame}${p.state === 'open' ? 'Open' : p.state === 'fig' ? 'Fig' : ''}`;
        if (p.state && this.k.scene.textures.get('secrets').has(alt)) v[0].setFrame(alt);
        if (p.frame === 'chorusCrystal') {
          // it glows in the colour of the echo you carry: what it would sing, for players without sound
          const id = this.k.world.player.slots[0] ?? this.k.world.player.slots[1];
          const tint = id ? parseInt(ECHOES[id].color.slice(1), 16) : 0x9a90b8;
          v[1].setTint(tint).setAlpha(0.2 + Math.sin(t * 2.4) * 0.1);
          v[0].setTint(id ? 0xffffff : 0xb8b0c8);
        } else if (p.frame === 'letterPage') v[1].setTint(0xffd8a0).setAlpha(0.22 + Math.sin(t * 3) * 0.08);
        else v[1].setAlpha(p.state === 'lit' ? 0.5 + Math.sin(t * 5) * 0.1 : p.frame.startsWith('note') ? 0.14 + Math.sin(t * 2 + p.x) * 0.08 : 0);
      }
      this.k.prompt(p.x, p.y - p.hh - (v[0] ? (v[0].height || 12) : 10) - 2, p);
      return true;
    }
    if (p instanceof RelicProp) {
      if (this.altWorld) {
        for (const o of v) o.setVisible(false);
        return true;
      }
      const bob = Math.sin(t * 3 + p.id) * 2;
      v[0].setPosition(p.x, p.y - 6 + bob);
      v[1].setPosition(p.x, p.y - 6 + bob).setAlpha(0.45 + Math.sin(t * 4) * 0.12);
      if (Math.random() < 0.04) this.k.spark(p.x + (Math.random() - 0.5) * 10, p.y - 8, 0xffe8a0, 1, 14);
      this.k.prompt(p.x, p.y - 20, p);
      return true;
    }
    if (p instanceof EchoTarget) {
      if (!v[0]) return true;
      const on = p.lit || p.litT > 0;
      if (p.frame === 'lanternOld') v[0].setFrame(on ? 'lanternOldOn' : 'lanternOld');
      else if (p.frame === 'brazier') v[0].setFrame(on ? 'brazierOn' : 'brazier');
      else if (p.frame === 'lampCrystal') v[0].setFrame(on ? 'lampCrystalOn' : 'lampCrystal');
      else if (p.frame.startsWith('mush')) {
        v[0].setTint(on ? 0xffffff : 0x9a8ab8);
        const dance = this.danceT >= 0 ? Math.sin(this.danceT * 9 + Number(p.sid.slice(5)) * 0.4) : 0;
        v[0].setScale(1 + dance * 0.12, 1 - dance * 0.12 + (on ? 0.04 * Math.sin(t * 4) : 0));
        v[0].angle = this.danceT >= 0 ? Math.sin(this.danceT * 4.5 + p.x) * 12 : 0;
      } else if (p.frame === 'gears') v[0].angle = this.clockRunT >= 0 ? -this.clockRunT * 300 : 0;
      else if (p.frame === 'signalBell') {
        // a ribbon once they have called everyone home; a swing whenever one is struck
        v[0].setFrame(p.lit ? 'signalBellOn' : 'signalBell');
        v[0].angle = p.litT > 0 ? Math.sin(t * 16) * 10 * Math.min(1, p.litT / 0.8) : 0;
        v[1].setAlpha(0);
        return true;
      }
      const tint = p.frame === 'lampCrystal' ? 0x9fe8ff : p.frame.startsWith('mush') ? 0xc7a4ff : 0xffc070;
      v[1].setTint(tint).setAlpha(on ? 0.4 + Math.sin(t * 7 + p.x) * 0.06 : 0);
      if (p.frame === 'ashes' && p.litT > 0 && Math.random() < 0.3) this.k.spark(p.x + (Math.random() - 0.5) * 12, p.y - 2, 0xffa860, 1, 18);
      return true;
    }
    if (p instanceof SecretWall) {
      // the Ninefold Seal: nine sockets around the door, lit one by one (six, plus one per clue)
      if (p.style === 'seal' && Math.floor(p.y / TILE) === 5 && (!p.open || p.openT < 2)) {
        const cx = p.x;
        const cy = p.y + 10;
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * Math.PI * 2 - Math.PI / 2;
          const lit = i < p.lights || p.open;
          const x = cx + Math.cos(a) * 6;
          const y = cy + Math.sin(a) * 9;
          this.k.gTop.fillStyle(0x0a0814, 1).fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3);
          if (lit) this.k.gTop.fillStyle(i === 8 ? 0xffffff : 0xc8a8ff, 0.75 + Math.sin(t * 3 + i) * 0.25).fillRect(Math.round(x), Math.round(y), 1, 1);
        }
      }
      if (!v[0]) return true;
      if (p.open) {
        const k = Math.min(1, p.openT / 0.8);
        if (p.style === 'roots') v[0].setTint(Math.floor(t * 20) % 2 ? 0xffa060 : 0xff6040).setScale(1, 1 - k);
        else if (p.style === 'slab') v[0].setY(p.y + 8 + k * 10).setAlpha(1 - k);
        else v[0].setAlpha(1 - k);
        if (k >= 1) v[0].setVisible(false);
      }
      return true;
    }
    if (p instanceof Wisp) {
      const bob = Math.sin(t * 3) * 2;
      const hop = p.noticed >= 0 && p.noticed < 0.7 ? -Math.sin((p.noticed / 0.7) * Math.PI) * 6 : 0;
      v[0].setPosition(p.x, p.y - 10 + bob + hop).setAlpha(0.6 + Math.sin(t * 6) * 0.15);
      v[1].setPosition(Math.round(p.x), Math.round(p.y - 10 + bob + hop));
      if (Math.random() < 0.3) this.k.spark(p.x, p.y - 10, 0xd8f0ff, 1, 10);
      return true;
    }
    if (p instanceof ReflectBridge) {
      for (const im of v) {
        if (p.held) im.setAlpha(1).setFlipY(false).clearTint().setBlendMode(Phaser.BlendModes.NORMAL);
        else im.setAlpha(p.show * 0.5).setFlipY(true).setTint(0xbfe6ff).setBlendMode(Phaser.BlendModes.ADD);
      }
      if (!p.held && p.show > 0.5) this.k.gGround.lineStyle(1, 0xe6f6ff, 0.35 * p.show).strokeRect(p.x - p.hw, p.y - p.hh, p.hw * 2, p.hh * 2);
      return true;
    }
    if (p instanceof GhostSpan) {
      for (const im of v) {
        if (p.state === 'held') im.setAlpha(1).clearTint().setBlendMode(Phaser.BlendModes.NORMAL);
        else if (p.state === 'called') im.setAlpha(Math.floor(t * 10) % 2 ? 0.75 : 0.45).setTint(0xffd0e8).setBlendMode(Phaser.BlendModes.ADD);
        else im.setAlpha(0.16 + Math.sin(t * 3) * 0.06).setTint(0xffb3d9).setBlendMode(Phaser.BlendModes.ADD);
      }
      if (p.state === 'called') this.k.gTop.lineStyle(1, 0xffb3d9, 0.8).strokeRect(p.x - p.hw, p.y - p.hh, p.hw * 2, (p.hh * 2 * p.calledT) / 2.6);
      return true;
    }
    if (p instanceof SettleSteps) {
      // trembling in the air while the Fracture is loose; once settled, they sit on the water
      p.tiles.forEach(([tx, ty], i) => {
        const im = v[i];
        if (!im) return;
        const bx = tx * TILE + 8;
        const by = ty * TILE + 12;
        if (!p.settled) {
          const jitter = Math.floor(t * 7 + i * 3) % 9 === 0 ? (i % 2 ? 1 : -1) : 0;
          im.setPosition(bx + jitter, by - 10 + Math.sin(t * 1.4 + i * 1.3) * 1.6).setTint(0xc8b4ff).setAlpha(0.92).setDepth(ty * TILE + 14);
          if (Math.random() < 0.02) this.k.spark(bx, by - 8, 0xb48cff, 1, 12);
        } else {
          const k = Math.min(1, p.settleT / 0.5);
          im.setPosition(bx, by - 10 * (1 - k) * (1 - k)).clearTint().setAlpha(1).setDepth(ty * TILE + 4);
          // a small splash as each stone lands (only when it lands in front of you)
          if (k >= 1 && p.settleT < 5 && !this.splashed.has(im)) {
            this.splashed.add(im);
            this.k.puff(bx, by - 2, 3);
          }
        }
      });
      return true;
    }
    if (p instanceof Sleeper) {
      let frame = `sleeper${Math.floor(t * 0.8) % 2}`;
      let flip = false;
      if (p.wakeT >= 0) {
        const w = p.wakeT;
        if (w < 1.2) frame = 'sleeper2';
        else if (w < 2.6) {
          frame = 'sleeper2';
          flip = Math.floor(w * 2) % 2 === 1;
        } else if (w < 3.4) frame = 'sleeper3';
        else if (w < 4.6) frame = 'sleeper2';
        if (w >= 2.6 && w < 2.7 && !this.sneezed) {
          this.sneezed = true;
          this.sneeze(p);
        }
      } else this.sneezed = false;
      v[0].setFrame(frame).setFlipX(flip);
      // zZ when asleep and the player is near
      if (p.wakeT < 0 && Math.random() < 0.02 && Math.hypot(this.k.world.player.x - p.x, this.k.world.player.y - p.y) < 160) this.zee(p.x + 22, p.y - 10);
      return true;
    }
    return false;
  }

  private sneezed = false;
  private splashed = new WeakSet<Phaser.GameObjects.Image>();
  /** True while "scene:chorus" sings (its timed notes check it, so a skip silences them). */
  chorusLive = false;

  /** A small speech bubble (? ! … ♪) over someone in the world; needs the 'emotes' texture. */
  bubble(x: number, y: number, icon: string, life = 1.8): void {
    const s = this.k.scene;
    if (!s.textures.exists('emotes') || !s.textures.get('emotes').has(icon)) return;
    const b = s.add.image(x, y, 'emotes', icon).setOrigin(0.5, 1).setDepth(D_TOP + 6).setScale(0.2);
    this.k.push({ obj: b, t: 0, life, step: (o, k) => (o.obj as Phaser.GameObjects.Image).setScale(Math.min(1, 0.2 + o.t * 6)).setAlpha(k > 0.8 ? (1 - k) * 5 : 1) });
  }

  /** The empty ninth place in the Chorus: an outline that flickers, then is wiped away. */
  ninthGhost(x: number, y: number): void {
    const s = this.k.scene;
    const im = s.add.image(x, y + 6, 'chars', s.textures.get('chars').has('keeper0') ? 'keeper0' : '__BASE').setOrigin(0.5, 1).setTintFill(0xffffff).setAlpha(0).setDepth(y + 5);
    let wiped = false;
    this.k.ring(x, y - 8, 0xffffff, 4, 22, 0.7);
    this.k.push({
      obj: im,
      t: 0,
      life: 2.6,
      step: (o, k) => {
        const img = o.obj as Phaser.GameObjects.Image;
        // a white figure almost stands in the empty place, flickering... then is wiped away from the top
        if (k < 0.55) img.setAlpha(Math.floor(o.t * 12) % 2 ? 0.72 : 0.38);
        else {
          if (!wiped) {
            wiped = true;
            this.k.spark(x, y - 22, 0xffffff, 6, 26);
          }
          const w = (k - 0.55) / 0.45;
          img.setAlpha(0.7 * (1 - w)).setCrop(0, w * img.height, img.width, img.height);
        }
      },
    });
  }

  private isOurs(p: Prop): boolean {
    return p instanceof Curio || p instanceof RelicProp || p instanceof EchoTarget || p instanceof SecretWall || p instanceof Wisp || p instanceof ReflectBridge || p instanceof GhostSpan || p instanceof Sleeper || p instanceof SettleSteps;
  }

  private sneeze(p: Sleeper): void {
    this.k.sfx('sneeze', p.x, p.y);
    for (let i = 0; i < 14; i++) {
      const leaf = this.k.scene.add.image(p.x + 24, p.y - 4, 'fx', 'fx_leaf').setDepth(D_TOP - 4).setTint(0x8fcf5a);
      const vx = -30 + Math.random() * 60;
      const vy = -60 - Math.random() * 40;
      this.k.push({ obj: leaf, t: 0, life: 1.6, step: (o, k) => (o.obj as Phaser.GameObjects.Image).setPosition(p.x + 24 + vx * o.t, p.y - 4 + vy * o.t + 70 * o.t * o.t).setAngle(o.t * 300).setAlpha(1 - k) });
    }
  }

  private zee(x: number, y: number): void {
    emoteDot(this.k, x, y, 0xe8e2d0);
  }

  // ------------------------------------------------------------------ micro events

  micro(id: string, x: number, y: number, v: number): void {
    const s = this.k.scene;
    switch (id) {
      case 'birds': {
        this.k.sfx('birds', x, y);
        for (let i = 0; i < 4 + v; i++) {
          const bx = x + (Math.random() - 0.5) * 60;
          const by = y - 20 + (Math.random() - 0.5) * 20;
          const b = s.add.image(bx, by, 'secrets', 'bird0').setDepth(D_TOP - 6);
          const dx = -40 - Math.random() * 40;
          const dy = -60 - Math.random() * 30;
          this.k.push({ obj: b, t: 0, life: 2.4, step: (o, k) => (o.obj as Phaser.GameObjects.Image).setPosition(bx + dx * o.t, by + dy * o.t).setFrame(Math.floor(o.t * 12) % 2 ? 'bird1' : 'bird0').setAlpha(1 - k * k) });
        }
        break;
      }
      case 'rabbit': {
        const dir = v % 2 ? 1 : -1;
        const r = s.add.image(x - dir * 30, y + 6, 'secrets', 'rabbit0').setDepth(y + 6).setFlipX(dir < 0);
        this.k.push({ obj: r, t: 0, life: 1.4, step: (o, k) => (o.obj as Phaser.GameObjects.Image).setPosition(x - dir * 30 + dir * 70 * k, y + 6 - Math.abs(Math.sin(o.t * 14)) * 3).setFrame(Math.floor(o.t * 10) % 2 ? 'rabbit1' : 'rabbit0').setAlpha(k > 0.85 ? (1 - k) / 0.15 : 1) });
        this.k.puff(x + dir * 40, y + 6, 4);
        break;
      }
      case 'leaves':
        for (let i = 0; i < 6; i++) {
          const lx = x + (Math.random() - 0.5) * 50;
          const ly = y - 60 - Math.random() * 20;
          const leaf = s.add.image(lx, ly, 'fx', 'fx_leaf').setTint(0xffe28a).setDepth(D_TOP - 4).setBlendMode(Phaser.BlendModes.ADD);
          const sway = Math.random() * 6;
          this.k.push({ obj: leaf, t: 0, life: 3.5, step: (o, k) => (o.obj as Phaser.GameObjects.Image).setPosition(lx + Math.sin(o.t * 2 + sway) * 10, ly + o.t * 22).setAngle(Math.sin(o.t * 3) * 40).setAlpha(1 - k) });
        }
        break;
      case 'hum':
        this.k.ring(x, y - 8, 0xc7a4ff, 6, 34, 0.9);
        this.k.sfx('hum', x, y);
        break;
      case 'deer': {
        const d = s.add.image(x + 30, y - 30, 'secrets', 'deer').setDepth(y - 30).setAlpha(0).setFlipX(v % 2 === 0);
        this.k.push({ obj: d, t: 0, life: 4, step: (o, k) => (o.obj as Phaser.GameObjects.Image).setAlpha(Math.sin(k * Math.PI) * 0.8) });
        break;
      }
      case 'chime':
        this.k.sfx('tick', x, y);
        this.k.ring(T(19), T(42), 0xe8cf7e, 4, 20, 0.6);
        break;
      case 'door':
        this.doorT = 1.4;
        this.k.sfx('creak', x, y);
        break;
      case 'drift': {
        const st = s.add.image(x + (v - 1) * 20, y, 'secrets', 'ruinStone').setTint(0xc8b4ff).setDepth(y);
        this.k.push({ obj: st, t: 0, life: 3, step: (o, k) => (o.obj as Phaser.GameObjects.Image).setY(y - Math.sin(k * Math.PI) * 18).setAngle(Math.sin(k * Math.PI) * 25) });
        this.k.sfx('hum', x, y);
        break;
      }
      case 'puddle':
        for (let i = 0; i < 2; i++) {
          const gx = x - 14 + i * 10;
          const g = s.add.image(gx, y + 16, 'refuge', i ? 'npcScribe0' : 'npcCarto0').setFlipY(true).setTint(0x9fd0ff).setAlpha(0).setDepth(D_DECAL + 9).setBlendMode(Phaser.BlendModes.ADD);
          this.k.push({ obj: g, t: 0, life: 2.6, step: (o, k) => (o.obj as Phaser.GameObjects.Image).setX(gx + k * 22).setAlpha(Math.sin(k * Math.PI) * 0.45) });
        }
        break;
      case 'lamp':
        this.lampT = 6;
        this.k.flashGlow(T(34.4), T(35.6) - 12, 0xffc070, 1.4, 0.6);
        this.k.sfx('lantern', x, y);
        break;
      case 'cat': {
        const dir = v % 2 ? 1 : -1;
        const cx0 = x - dir * 120;
        const c = s.add.image(cx0, y, 'secrets', 'cat0').setDepth(y).setFlipX(dir < 0);
        this.k.push({ obj: c, t: 0, life: 5, step: (o, k) => (o.obj as Phaser.GameObjects.Image).setPosition(cx0 + dir * 240 * k, y).setFrame(Math.floor(o.t * 6) % 2 ? 'cat1' : 'cat0').setDepth(y) });
        break;
      }
      case 'lamplight':
        this.k.flashGlow(T(28), T(23) - 16, 0xffc070, 2.4, 0.8);
        this.k.spark(T(28), T(23) - 18, 0xffd36e, 8, 40);
        break;
      case 'heart':
        this.k.ring(T(25), T(20) - 20, 0xc8a8ff, 10, 60, 1);
        this.k.sfx('hum', x, y);
        break;
    }
  }

  // ------------------------------------------------------------------ notes, trace

  note(x: number, y: number, n: number, tint = 0xc7a4ff): void {
    const s = this.k.scene;
    this.k.ring(x, y - 10, tint, 4, 26, 0.6);
    // the notches float up: how high this note sings, for players without sound
    for (let i = 0; i < Math.max(1, n); i++) {
      const im = s.add.image(x - (n - 1) * 3 + i * 6, y - 18, 'fx', 'fx_px').setTint(tint).setScale(2, 4).setDepth(D_TOP + 2);
      this.k.push({ obj: im, t: 0, life: 1.4, step: (o, k) => (o.obj as Phaser.GameObjects.Image).setY(y - 18 - k * 16).setAlpha(1 - k) });
    }
  }

  /** The Three Stones draw their star from the watching stone (about 2.4 s). */
  trace(): void {
    if (this.traceT < 0 || this.traceT > 2.4) this.traceT = 0;
  }

  private drawTrace(dt: number): void {
    if (this.traceT < 0) return;
    this.traceT += dt;
    const pts = [
      [T(30), T(6) - 8],
      [T(35), T(7) - 8],
      [T(34), T(4) - 8],
    ];
    const g = this.k.gTop;
    const k = Math.min(1, this.traceT / 1.6);
    const segs = pts.length - 1;
    for (let i = 0; i < segs; i++) {
      const f = Math.max(0, Math.min(1, k * segs - i));
      if (f <= 0) continue;
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      g.lineStyle(2, 0xc7a4ff, 0.8 * (this.traceT > 2.4 ? Math.max(0, 1 - (this.traceT - 2.4)) : 1));
      g.lineBetween(x0, y0, x0 + (x1 - x0) * f, y0 + (y1 - y0) * f);
      g.fillStyle(0xe6dcff, 0.9).fillCircle(x0, y0, 2);
    }
    if (k >= 1) {
      // the star appears faintly where the strokes meet, eight points and a gap
      const cx = (pts[0][0] + pts[1][0] + pts[2][0]) / 3;
      const cy = (pts[0][1] + pts[1][1] + pts[2][1]) / 3 - 10;
      const a = Math.max(0, Math.min(1, (this.traceT - 1.6) / 0.4)) * (this.traceT > 2.6 ? Math.max(0, 1 - (this.traceT - 2.6)) : 1);
      for (let i = 0; i < 9; i++) {
        const ang = (i / 9) * Math.PI * 2 - Math.PI / 2;
        if (i === 8) continue;
        g.lineStyle(1, 0xe6dcff, 0.7 * a).lineBetween(cx, cy, cx + Math.cos(ang) * 12, cy + Math.sin(ang) * 12);
      }
    }
    if (this.traceT > 3.6) this.traceT = -1;
  }

  // ------------------------------------------------------------------ stage commands

  rainOn(): void {
    const s = this.k.scene;
    const cam = s.cameras.main;
    for (const r of this.rain) r.img.destroy();
    this.rain = [];
    for (let i = 0; i < 90; i++) {
      const img = s.add.image(0, 0, 'fx', 'fx_px').setScrollFactor(0).setTint(0xbcd8f0).setScale(1, 5).setAlpha(0.6).setDepth(D_TOP + 6);
      this.rain.push({ img, x: Math.random() * cam.width, y: Math.random() * cam.height, v: 260 + Math.random() * 120 });
    }
    this.rainState = 'fall';
    this.rainT = 0;
    this.k.sfx('rainStart');
  }

  rainFreeze(): void {
    if (this.rainState === 'off') return;
    this.rainState = 'frozen';
    for (const r of this.rain) r.img.setTint(0xd8c8ff).setScale(1.5, 1.5).setAlpha(0.9);
  }

  rainResume(): void {
    if (this.rainState === 'off') return;
    this.rainState = 'fading';
    this.rainT = 0;
    for (const r of this.rain) r.img.setTint(0xbcd8f0).setScale(1, 5).setAlpha(0.6);
  }

  private updateRain(dt: number): void {
    if (this.rainState === 'off') return;
    const cam = this.k.scene.cameras.main;
    this.rainT += dt;
    const fade = this.rainState === 'fading' ? Math.max(0, 1 - Math.max(0, this.rainT - 6) / 4) : 1;
    for (const r of this.rain) {
      if (this.rainState !== 'frozen') {
        r.y += r.v * dt;
        r.x -= r.v * 0.12 * dt;
        if (r.y > cam.height) {
          r.y -= cam.height + 10;
          r.x = Math.random() * cam.width;
        }
        if (r.x < 0) r.x += cam.width;
      } else r.x += Math.sin(this.k.time() * 2 + r.v) * 0.02;
      r.img.setPosition(r.x, r.y).setAlpha((this.rainState === 'frozen' ? 0.9 : 0.6) * fade);
    }
    if (this.rainState !== 'frozen' && Math.random() < dt * 30 * fade) {
      const v = cam.worldView;
      this.k.puff(v.x + Math.random() * v.width, v.y + Math.random() * v.height, 1);
    }
    if (fade <= 0) {
      for (const r of this.rain) r.img.destroy();
      this.rain = [];
      this.rainState = 'off';
      this.onRainEnd();
    }
  }

  get raining(): boolean {
    return this.rainState !== 'off';
  }

  flash(color: number, s = 0.5): void {
    const sc = this.k.scene;
    const cam = sc.cameras.main;
    this.flashRect?.destroy();
    const r = sc.add.rectangle(0, 0, cam.width * 2, cam.height * 2, color, 1).setOrigin(0).setScrollFactor(0).setDepth(D_TOP + 40);
    this.flashRect = r;
    sc.tweens.add({ targets: r, alpha: 0, duration: s * 1000, ease: 'Sine.easeIn', onComplete: () => r.destroy() });
  }

  /** The world that never broke: a warm grade, everyone who lives here now hidden. */
  grade(on: boolean): void {
    const sc = this.k.scene;
    this.overlay?.destroy();
    this.overlay = null;
    this.altWorld = on;
    if (!on) return;
    const cam = sc.cameras.main;
    this.overlay = sc.add.rectangle(0, 0, cam.width * 2, cam.height * 2, 0xffd890, 0.16).setOrigin(0).setScrollFactor(0).setDepth(D_TOP + 8).setBlendMode(Phaser.BlendModes.ADD);
  }

  shatter(): void {
    const sc = this.k.scene;
    const cam = sc.cameras.main;
    const g = sc.add.graphics().setScrollFactor(0).setDepth(D_TOP + 39);
    g.lineStyle(2, 0xffffff, 1);
    const cx = cam.width / 2;
    const cy = cam.height / 2;
    for (let i = 0; i < 9; i++) {
      let x = cx;
      let y = cy;
      const a0 = (i / 9) * Math.PI * 2;
      for (let j = 0; j < 6; j++) {
        const a = a0 + (hash2(i, j, 3) - 0.5) * 0.8;
        const nx = x + Math.cos(a) * 40;
        const ny = y + Math.sin(a) * 40;
        g.lineBetween(x, y, nx, ny);
        x = nx;
        y = ny;
      }
    }
    sc.tweens.add({ targets: g, alpha: 0, duration: 700, delay: 250, onComplete: () => g.destroy() });
    this.flash(0xffffff, 0.4);
  }

  shaft(x: number, y: number, on: boolean): void {
    for (const s of this.shafts) s.destroy();
    this.shafts = [];
    if (!on) return;
    const img = this.k.scene.add.image(x, y, 'fx', 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff0c0).setScale(1.6, 6).setRotation(0.4).setAlpha(0).setDepth(D_TOP - 25);
    this.k.scene.tweens.add({ targets: img, alpha: 0.18, duration: 900 });
    this.shafts.push(img);
  }

  distort(x: number, y: number): void {
    for (let i = -5; i <= 5; i++) this.k.spark(x + i * 10, y + Math.sin(i) * 3, 0xc7a4ff, 2, 30);
    this.k.ring(x, y, 0xc7a4ff, 4, 60, 0.5);
    this.flash(0xc7a4ff, 0.25);
  }

  crack(x: number, y: number): void {
    this.k.spark(x, y, 0xe6dcff, 18, 120);
    this.k.ring(x, y, 0xffffff, 4, 40, 0.4);
  }

  /** The reflection in the garden mirror: Ilo as she might have been, moving first. */
  reflectionOn(on: boolean, mirror: { x: number; y: number }): void {
    this.reflection?.destroy();
    this.reflectionGlow?.destroy();
    this.reflection = this.reflectionGlow = null;
    if (!on) return;
    const s = this.k.scene;
    const key = s.textures.exists('hero_scarf_faded') ? 'hero_scarf_faded' : 'hero';
    // small enough to stay inside the glass of the mirror
    this.reflection = s.add.image(mirror.x, mirror.y + 7, key, 'down_idle0').setOrigin(0.5, 1).setDepth(mirror.y + 12).setAlpha(0).setScale(0.68).setTint(0xd8e8f0);
    this.reflectionGlow = s.add.image(mirror.x, mirror.y - 4, 'fx', 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(0xa98cff).setScale(0.35).setDepth(mirror.y + 13).setAlpha(0);
    s.tweens.add({ targets: this.reflection, alpha: 0.85, duration: 700 });
    this.reflectT = 0;
  }

  private updateReflection(dt: number): void {
    if (!this.reflection) return;
    this.reflectT += dt;
    const t = this.reflectT;
    // it raises its hand (the cast pose) a moment before Ilo does, then the light at its chest
    this.reflection.setFrame(t > 1.2 && t < 2.6 ? 'down_cast0' : 'down_idle' + (Math.floor(t * 1.6) % 2));
    this.reflectionGlow?.setAlpha(t > 1.8 ? 0.5 + Math.sin(t * 5) * 0.15 : 0);
  }

  get reflectingPose(): boolean {
    return !!this.reflection && this.reflectT > 1.5 && this.reflectT < 2.9;
  }

  mushDance(): void {
    this.danceT = 0;
  }

  heartSing(): void {
    this.singT = 0;
  }

  clockRun(): void {
    this.clockRunT = 0;
  }

  setCupDown(v: boolean): void {
    this.cupDown = v;
  }

  // ------------------------------------------------------------------ A World Remembered

  orbitEchoes(on: boolean): void {
    for (const o of this.orbiters) o.destroy();
    this.orbiters = [];
    if (!on) return;
    for (const id of this.owned()) this.orbiters.push(this.k.scene.add.image(0, 0, 'props', `orb_${id}`).setDepth(D_TOP - 1).setAlpha(0).setScale(0.7));
  }

  private updateOrbiters(): void {
    if (!this.orbiters.length) return;
    const p = this.k.world.player;
    const t = this.k.time();
    this.orbiters.forEach((o, i) => {
      const a = t * 1.3 + (i / this.orbiters.length) * Math.PI * 2;
      // a wide, slow ring: the hero stays visible in the middle of her echoes
      o.setPosition(p.x + Math.cos(a) * 38, p.y - 12 + Math.sin(a) * 15).setDepth(Math.sin(a) > 0 ? p.y + 10 : p.y - 10).setAlpha(Math.min(1, o.alpha + 0.03));
    });
  }

  /** Shows one memory window: a baked, circular view of a place and what changed there. */
  showVista(info: VistaInfo | null, label: (title: string, sub: string) => void): void {
    this.vista?.destroy();
    this.vista = null;
    if (!info) return;
    const s = this.k.scene;
    const key = `vista_${info.area}_${info.at.join('_')}_${info.whole ? 'whole_' : ''}${info.sprites.map((p) => `${p.frame}${p.glow ?? ''}`).join('-')}`;
    if (!s.textures.exists(key)) s.textures.addCanvas(key, bakeVista(s, info));
    const cam = s.cameras.main;
    const c = s.add.container(cam.width * 0.5, cam.height * 0.46).setScrollFactor(0).setDepth(D_TOP + 30).setAlpha(0);
    const img = s.add.image(0, 0, key);
    c.add(img);
    this.vista = c;
    s.tweens.add({ targets: c, alpha: 1, duration: 500 });
    s.tweens.add({ targets: img, scale: { from: 1.05, to: 1 }, duration: 2600 });
    label(info.title, info.sub);
  }

  // ------------------------------------------------------------------ per frame

  update(dt: number): void {
    this.animateDecor(dt);
    this.updateRain(dt);
    this.updateOrbiters();
    this.updateReflection(dt);
    this.drawTrace(dt);
    if (this.doorT > 0) this.doorT -= dt;
    if (this.lampT > 0) this.lampT -= dt;
    if (this.clockRunT >= 0) {
      this.clockRunT += dt;
      if (this.clockRunT > 4) this.clockRunT = -1;
    }
    if (this.danceT >= 0) {
      this.danceT += dt;
      if (Math.random() < dt * 8) {
        const p = this.k.world.player;
        this.k.spark(p.x + (Math.random() - 0.5) * 140, p.y - 20 + (Math.random() - 0.5) * 60, 0xd8f08a, 1, 20);
      }
      if (this.danceT > 5.6) this.danceT = -1;
    }
    if (this.singT >= 0) {
      this.singT += dt;
      const hx = T(25);
      const hy = T(20) - 30;
      if (Math.random() < dt * 20) this.k.spark(hx + (Math.random() - 0.5) * 200, hy - 60 + Math.random() * 40, 0xc8a8ff, 1, 30);
      if (Math.floor(this.singT * 2) !== Math.floor((this.singT - dt) * 2)) this.k.ring(hx, hy + 10, 0xc8a8ff, 10, 70, 1.2);
      if (this.singT > 6) this.singT = -1;
    }
  }

  /** Ends every stage effect (a scene finished or was skipped). Rain keeps falling and fades. */
  reset(): void {
    this.chorusLive = false;
    if (this.rainState === 'frozen') this.rainResume();
    this.grade(false);
    this.orbitEchoes(false);
    this.vista?.destroy();
    this.vista = null;
    this.reflectionOn(false, { x: 0, y: 0 });
    this.shaft(0, 0, false);
    this.flashRect?.destroy();
    this.flashRect = null;
  }

  /** The scene is going away: drop every object without touching anything else (safe twice). */
  destroy(): void {
    this.chorusLive = false;
    this.rainState = 'off';
    this.overlay?.destroy();
    this.overlay = null;
    this.flashRect?.destroy();
    this.flashRect = null;
    this.vista?.destroy();
    this.vista = null;
    this.reflection?.destroy();
    this.reflectionGlow?.destroy();
    this.reflection = this.reflectionGlow = null;
    for (const o of this.orbiters) o.destroy();
    this.orbiters = [];
    for (const s of this.shafts) s.destroy();
    this.shafts = [];
    for (const r of this.rain) r.img.destroy();
    this.rain = [];
    for (const d of this.decor) {
      d.img.destroy();
      d.glow?.destroy();
    }
    this.decor = [];
  }
}

function emoteDot(k: Kit, x: number, y: number, tint: number): void {
  const im = k.scene.add.image(x, y, 'fx', 'fx_px').setTint(tint).setScale(3).setDepth(D_TOP + 1);
  k.push({ obj: im, t: 0, life: 2, step: (o, kk) => (o.obj as Phaser.GameObjects.Image).setPosition(x + Math.sin(o.t * 3) * 4 + o.t * 6, y - o.t * 14).setScale(3 - kk * 2).setAlpha(1 - kk) });
}

/** Paints a small circular window of another area (ground + a few sprites), cached as a texture. */
function bakeVista(scene: Phaser.Scene, info: VistaInfo): HTMLCanvasElement {
  const W = 15;
  const H = 10;
  const rows = info.area === 'grove' ? buildGroveRows() : buildCrossingRows();
  const x0 = Math.max(0, Math.round(info.at[0] - W / 2));
  const y0 = Math.max(0, Math.round(info.at[1] - H / 2));
  const crop = rows.slice(y0, y0 + H).map((r) => r.slice(x0, x0 + W)).map((r) => (info.whole ? r.replace(/v/g, '~') : r));
  // props and spawns are painted as their ground; the crop is a tiny map of its own
  const cropMap = new TileMap(crop);
  const ground = paintGround(cropMap);
  const size = 150;
  const c = document.createElement('canvas');
  c.width = size + 8;
  c.height = size + 8;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.save();
  g.beginPath();
  g.arc(c.width / 2, c.height / 2, size / 2, 0, Math.PI * 2);
  g.clip();
  const scale = size / Math.min(ground.width, ground.height);
  const ox = c.width / 2 - (ground.width * scale) / 2;
  const oy = c.height / 2 - (ground.height * scale) / 2;
  g.drawImage(ground, ox, oy, ground.width * scale, ground.height * scale);
  // the forest canopy and rocks of each row, so the place looks like the place
  for (let ty = 0; ty < cropMap.h; ty++) {
    const strip = paintRowStrip(cropMap, ty);
    if (strip) g.drawImage(strip, ox, oy + (ty * TILE - STRIP_OVER) * scale, strip.width * scale, strip.height * scale);
  }
  for (const sp of info.sprites) {
    const tex = scene.textures.get(sp.tex ?? 'secrets');
    const fr = tex.get(sp.frame);
    if (!fr || fr.name === '__BASE') continue;
    const src = tex.getSourceImage() as HTMLCanvasElement;
    const px = ox + ((sp.at[0] - x0) * TILE + 8) * scale;
    const py = oy + ((sp.at[1] - y0) * TILE + 16) * scale;
    if (sp.glow !== undefined) {
      const gr = g.createRadialGradient(px, py - fr.height * scale * 0.5, 0, px, py - fr.height * scale * 0.5, 26);
      const hex = '#' + sp.glow.toString(16).padStart(6, '0');
      gr.addColorStop(0, hex + 'cc');
      gr.addColorStop(1, hex + '00');
      g.fillStyle = gr;
      g.fillRect(px - 30, py - fr.height * scale - 30, 60, fr.height * scale + 60);
    }
    g.drawImage(src, fr.cutX, fr.cutY, fr.cutWidth, fr.cutHeight, px - (fr.width * scale) / 2, py - fr.height * scale, fr.width * scale, fr.height * scale);
  }
  // a violet memory tint toward the rim
  const rim = g.createRadialGradient(c.width / 2, c.height / 2, size * 0.25, c.width / 2, c.height / 2, size / 2);
  rim.addColorStop(0, 'rgba(0,0,0,0)');
  rim.addColorStop(1, 'rgba(60,30,120,0.55)');
  g.fillStyle = rim;
  g.fillRect(0, 0, c.width, c.height);
  g.restore();
  g.lineWidth = 3;
  g.strokeStyle = '#e8cf7e';
  g.beginPath();
  g.arc(c.width / 2, c.height / 2, size / 2 + 1, 0, Math.PI * 2);
  g.stroke();
  g.lineWidth = 1;
  g.strokeStyle = '#a98cff';
  g.beginPath();
  g.arc(c.width / 2, c.height / 2, size / 2 + 3.5, 0, Math.PI * 2);
  g.stroke();
  return c;
}

export const echoColor = (id: EchoId): number => parseInt(ECHOES[id].color.slice(1), 16);
