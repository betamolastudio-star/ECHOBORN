import { DT } from '../config/balance.ts';
import { F_WALK } from './TileMap.ts';
import type { World } from './World.ts';

export type Team = 'player' | 'enemy';

/** Everything that can deal damage goes through a Hit. */
export interface Hit {
  dmg: number;
  team: Team;
  /** Source position, used for knockback direction. */
  sx: number;
  sy: number;
  knock: number;
  heavy?: boolean;
  /** Tags let props and enemies react (fire burns brambles, push moves boulders...). */
  tags?: readonly string[];
  /** Hit-stop on impact (seconds). */
  stop?: number;
}

let nextId = 1;
export const newId = (): number => nextId++;

export abstract class Actor {
  readonly id = newId();
  x: number;
  y: number;
  px: number;
  py: number;
  vx = 0;
  vy = 0;
  /** Knockback velocity, decays every tick. */
  kvx = 0;
  kvy = 0;
  r: number;
  hp: number;
  maxHp: number;
  abstract readonly team: Team;
  facing = Math.PI / 2;
  dead = false;
  iframes = 0;
  flash = 0;
  rootT = 0;
  slowT = 0;
  /** 0 = full knockback, 1 = immune. */
  knockResist = 0;
  /** Animation hint for the renderer. */
  pose = 'idle';
  poseT = 0;
  /** Collides with tiles using these flags. */
  collideMask = F_WALK;

  constructor(x: number, y: number, r: number, hp: number) {
    this.x = this.px = x;
    this.y = this.py = y;
    this.r = r;
    this.hp = this.maxHp = hp;
  }

  setPose(p: string): void {
    if (this.pose !== p) {
      this.pose = p;
      this.poseT = 0;
    }
  }

  /** Common per-tick bookkeeping. Subclasses call this first. */
  preStep(): void {
    this.px = this.x;
    this.py = this.y;
    this.poseT += DT;
    // clamp: repeated subtraction of 1/60 leaves tiny positive residues (2e-17) that would block hits
    if (this.iframes > 0) this.iframes = this.iframes - DT < 1e-6 ? 0 : this.iframes - DT;
    if (this.flash > 0) this.flash -= DT;
    if (this.rootT > 0) this.rootT -= DT;
    if (this.slowT > 0) this.slowT -= DT;
  }

  get speedFactor(): number {
    if (this.rootT > 0) return 0;
    return this.slowT > 0 ? 0.45 : 1;
  }

  /** Integrates velocity + knockback and resolves tile/solid collisions. Returns true if blocked. */
  integrate(world: World): boolean {
    const sx = (this.vx * this.speedFactor + this.kvx) * DT;
    const sy = (this.vy * this.speedFactor + this.kvy) * DT;
    const decay = Math.pow(0.0008, DT); // knockback falls off quickly
    this.kvx *= decay;
    this.kvy *= decay;
    if (Math.abs(this.kvx) < 2) this.kvx = 0;
    if (Math.abs(this.kvy) < 2) this.kvy = 0;
    return world.moveBox(this, sx, sy);
  }

  /** Applies a hit. Returns the damage dealt (0 if ignored). */
  receiveHit(world: World, hit: Hit): number {
    if (this.dead || this.iframes > 0 || hit.team === this.team) return 0;
    this.hp -= hit.dmg;
    this.flash = 0.12;
    if (this.rootT <= 0 && hit.knock > 0) {
      const k = hit.knock * (1 - this.knockResist);
      const dx = this.x - hit.sx;
      const dy = this.y - hit.sy;
      const d = Math.hypot(dx, dy) || 1;
      this.kvx = (dx / d) * k;
      this.kvy = (dy / d) * k;
    }
    if (this.hp <= 0) {
      this.hp = 0;
      this.die(world);
    }
    return hit.dmg;
  }

  die(_world: World): void {
    this.dead = true;
  }
}
