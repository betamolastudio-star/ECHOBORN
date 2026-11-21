import { DT } from '../config/balance.ts';
import { angleDiff } from '../core/math.ts';
import { Effect } from './echo/effects.ts';
import { F_SHOT } from './TileMap.ts';
import type { World } from './World.ts';

/**
 * Enemy attack areas. Every hazard shows its full shape for `warn` seconds before it
 * can hurt: this is what makes the new enemies and bosses fair and readable.
 */
export type HazardShape =
  | { k: 'circle'; r: number }
  | { k: 'line'; x1: number; y1: number; w: number }
  | { k: 'sector'; angle: number; arc: number; r: number };

export type HazardStyle = 'roots' | 'beam' | 'slash' | 'scar' | 'slam' | 'resonance';

export interface HazardOpts {
  x: number;
  y: number;
  shape: HazardShape;
  warn: number;
  active: number;
  dmg: number;
  knock: number;
  style: HazardStyle;
  /** Also hurts enemies (resin pod explosions, reflected attacks). */
  hurtsEnemies?: boolean;
  /** The player's own explosions (resin pods) never hurt the player. */
  sparesPlayer?: boolean;
}

export class Hazard extends Effect {
  readonly kind = 'hazard';
  readonly o: HazardOpts;
  private hit = false;
  private fired = false;
  private struckEnemies = false;

  constructor(o: HazardOpts) {
    super();
    this.o = o;
    this.x = o.x;
    this.y = o.y;
  }

  /** 0..1 progress of the warning. */
  get warnP(): number {
    return this.o.warn > 0 ? Math.min(1, this.t / this.o.warn) : 1;
  }

  get live(): boolean {
    return this.t >= this.o.warn;
  }

  contains(px: number, py: number, pr: number): boolean {
    const s = this.o.shape;
    if (s.k === 'circle') return Math.hypot(px - this.x, py - this.y) < s.r + pr;
    if (s.k === 'line') {
      const dx = s.x1 - this.x;
      const dy = s.y1 - this.y;
      const len2 = dx * dx + dy * dy || 1;
      const k = Math.max(0, Math.min(1, ((px - this.x) * dx + (py - this.y) * dy) / len2));
      return Math.hypot(px - (this.x + dx * k), py - (this.y + dy * k)) < s.w / 2 + pr;
    }
    const d = Math.hypot(px - this.x, py - this.y);
    if (d > s.r + pr) return false;
    if (d < 6) return true;
    return Math.abs(angleDiff(s.angle, Math.atan2(py - this.y, px - this.x))) <= s.arc / 2;
  }

  update(world: World): void {
    this.t += DT;
    if (this.t < this.o.warn) return;
    if (!this.fired) {
      this.fired = true;
      world.fx.push(this.o.style === 'beam' && this.o.shape.k === 'line' ? { t: 'beam', x0: this.x, y0: this.y, x1: this.o.shape.x1, y1: this.o.shape.y1 } : { t: 'roots', x: this.x, y: this.y, r: this.o.shape.k === 'circle' ? this.o.shape.r : 24 });
      world.sfx(this.o.style === 'beam' ? 'beam' : this.o.style === 'slash' ? 'slashHeavy' : this.o.style === 'roots' ? 'roots' : 'thud', this.x, this.y);
      if (this.o.style === 'slam' || this.o.style === 'roots') world.shake(2.5, 0.15);
    }
    const p = world.player;
    if (!this.hit && !this.o.sparesPlayer && p.state !== 'dead' && this.contains(p.x, p.y, p.r * 0.6)) {
      if (world.applyHit(p, { dmg: this.o.dmg, team: 'enemy', sx: this.x, sy: this.y, knock: this.o.knock }) > 0) this.hit = true;
    }
    if (this.o.hurtsEnemies && !this.struckEnemies) {
      this.struckEnemies = true;
      for (const e of world.enemies) if (!e.dead && e.active && this.contains(e.x, e.y, e.r)) world.applyHit(e, { dmg: this.o.dmg, team: 'player', sx: this.x, sy: this.y, knock: this.o.knock, tags: ['fire'], heavy: true });
    }
    if (this.t >= this.o.warn + this.o.active) this.dead = true;
  }
}

/** A crystal shard: Orbit cores swat it, Thorn walls stop it, Pulse sends it back. */
export class Shard extends Effect {
  readonly kind = 'shard';
  hostile = true;
  vx: number;
  vy: number;
  private life: number;
  private readonly dmg: number;
  reflected = false;

  constructor(x: number, y: number, angle: number, speed: number, dmg = 1, life = 1.6) {
    super();
    this.x = x;
    this.y = y;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.dmg = dmg;
    this.life = life;
  }

  get angle(): number {
    return Math.atan2(this.vy, this.vx);
  }

  update(world: World): void {
    this.t += DT;
    this.x += this.vx * DT;
    this.y += this.vy * DT;
    if (this.t > this.life || world.map.flagsAtPx(this.x, this.y) & F_SHOT) {
      this.dead = true;
      world.fx.push({ t: 'tink', x: this.x, y: this.y });
      return;
    }
    if (this.reflected) {
      for (const e of world.enemies) {
        if (e.dead || !e.active || Math.hypot(e.x - this.x, e.y - 4 - this.y) > e.r + 3) continue;
        world.applyHit(e, { dmg: 2, team: 'player', sx: this.x, sy: this.y, knock: 80, tags: ['push'] });
        this.dead = true;
        return;
      }
      return;
    }
    const p = world.player;
    if (p.state !== 'dead' && Math.hypot(p.x - this.x, p.y - 4 - this.y) < p.r + 2) {
      world.applyHit(p, { dmg: this.dmg, team: 'enemy', sx: this.x - this.vx, sy: this.y - this.vy, knock: 90 });
      this.dead = true;
    }
  }

  /** Pulse turns shards around; they then hurt enemies. */
  reflect(): void {
    this.reflected = true;
    this.hostile = false;
    this.vx = -this.vx * 1.2;
    this.vy = -this.vy * 1.2;
    this.t = 0;
  }
}

/** Raycast for beams: stops at walls and at blocking zones (a Thorn wall is cover). */
export function beamEnd(world: World, x: number, y: number, angle: number, max: number): { x: number; y: number } {
  const cx = Math.cos(angle);
  const cy = Math.sin(angle);
  let ex = x;
  let ey = y;
  for (let d = 0; d <= max; d += 3) {
    const px = x + cx * d;
    const py = y + cy * d;
    if (world.map.flagsAtPx(px, py) & F_SHOT || (d > 8 && world.zoneBlocks(px, py, 2))) break;
    ex = px;
    ey = py;
  }
  return { x: ex, y: ey };
}
