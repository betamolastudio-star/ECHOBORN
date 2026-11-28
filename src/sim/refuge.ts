import { DT } from '../config/balance.ts';
import { N } from '../i18n/mark.ts';
import type { Hit } from './Actor.ts';
import { Enemy } from './enemies.ts';
import { Prop } from './props.ts';
import type { World } from './World.ts';

/**
 * The Hollow Refuge's simulation pieces: solid buildings, interactive stations,
 * wandering villagers and training dummies. Stations only raise events; the game layer
 * opens the matching window, so the simulation stays UI-free.
 */

/** A static, solid sprite: houses, wells, fences. Collides with its footprint only. */
export class Building extends Prop {
  readonly kind = 'building';
  readonly frame: string;
  /** Pixels of sprite below the footprint centre (where the sprite's base sits). */
  readonly baseY: number;
  constructor(x: number, y: number, frame: string, hw: number, hh: number, solid = true) {
    super(x, y);
    this.frame = frame;
    this.hw = hw;
    this.hh = hh;
    this.solid = solid;
    this.baseY = hh;
  }
}

export type StationId = 'forge' | 'table' | 'archive' | 'heart' | 'gate' | 'spar';

/** Something to use: raises a `station` event with its id. */
export class Station extends Prop {
  readonly kind = 'station';
  readonly station: StationId;
  constructor(x: number, y: number, station: StationId, hw: number, hh: number, prompt: string) {
    super(x, y);
    this.station = station;
    this.hw = hw;
    this.hh = hh;
    this.interactable = true;
    this.prompt = prompt;
  }
  interact(world: World): void {
    world.events.push({ t: 'station', id: this.station });
  }
}

/** A villager who idles and strolls inside a small radius, and talks when asked. */
export class Villager extends Prop {
  readonly kind = 'villager';
  readonly who: string;
  readonly homeX: number;
  readonly homeY: number;
  private readonly roam: number;
  private tx: number;
  private ty: number;
  private wait = 0;
  facing = 1;
  moving = false;
  /** Phase 7: a daily routine (walk to each stop, stay a while) instead of wandering at random. */
  route: { x: number; y: number; wait: number; face?: number }[] | null = null;
  private stop = 0;
  /** What the villager is doing at the current stop (the renderer shows it). */
  doing = '';
  constructor(x: number, y: number, who: string, roam: number) {
    super(x, y);
    this.who = who;
    this.homeX = x;
    this.homeY = y;
    this.roam = roam;
    this.tx = x;
    this.ty = y;
    this.hw = 5;
    this.hh = 4;
    this.solid = true;
    this.interactable = true;
    this.prompt = N('Talk');
  }
  update(world: World): void {
    super.update(world);
    this.moving = false;
    // stop and face the player when they come close to talk
    const p = world.player;
    if (Math.hypot(p.x - this.x, p.y - this.y) < 30) {
      this.facing = p.x >= this.x ? 1 : -1;
      return;
    }
    if (this.wait > 0) {
      this.wait -= DT;
      return;
    }
    const dx = this.tx - this.x;
    const dy = this.ty - this.y;
    const d = Math.hypot(dx, dy);
    if (this.route && d < 1) {
      // arrived: do the thing this stop is for, then head for the next one
      const cur = this.route[this.stop];
      this.wait = cur.wait;
      if (cur.face) this.facing = cur.face;
      this.stop = (this.stop + 1) % this.route.length;
      const nx = this.route[this.stop];
      this.tx = nx.x;
      this.ty = nx.y;
      return;
    }
    if (!this.route && (d < 1 || this.roam <= 0)) {
      this.wait = world.rng.range(1.5, 4);
      const a = world.rng.range(0, Math.PI * 2);
      const r = world.rng.range(0, this.roam);
      this.tx = this.homeX + Math.cos(a) * r;
      this.ty = this.homeY + Math.sin(a) * r * 0.6;
      return;
    }
    const sp = 18 * DT;
    const nx = this.x + (dx / d) * Math.min(sp, d);
    const ny = this.y + (dy / d) * Math.min(sp, d);
    // villagers never walk into walls or the player
    this.solid = false;
    const free = world.isFree(nx, ny, 5);
    this.solid = true;
    if (!free || Math.hypot(p.x - nx, p.y - ny) < 12) {
      this.wait = 1;
      // a villager on a routine keeps heading for the same stop once the way is clear
      if (this.route) return;
      this.tx = this.x;
      this.ty = this.y;
      return;
    }
    this.x = nx;
    this.y = ny;
    this.facing = dx >= 0 ? 1 : -1;
    this.moving = true;
  }
  interact(world: World): void {
    world.events.push({ t: 'talk', id: this.who });
  }
}

export type DummyKind = 'still' | 'move' | 'shield';

/**
 * A training target. It never attacks and never dies (health refills), tracks the damage
 * it took in the last few seconds, and is ignored by music, objectives and encounters.
 * The moving one strides back and forth; the shielded one only takes damage from behind
 * or from area effects, which teaches flanking with Blink and Recall.
 */
export class TrainingDummy extends Enemy {
  readonly kind = 'dummy';
  readonly variant: DummyKind;
  private readonly ox: number;
  private hits: { t: number; dmg: number }[] = [];
  private clock = 0;
  constructor(x: number, y: number, variant: DummyKind) {
    super(x, y, 6, 9999);
    this.variant = variant;
    this.ox = x;
    this.passive = true;
    this.knockResist = 1;
  }
  protected onSpawned(): void {
    this.enter('idle');
  }
  protected think(world: World): void {
    this.clock += DT;
    if (this.variant === 'move') {
      const target = this.ox + Math.sin(this.clock * 0.9) * 36;
      this.vx = (target - this.x) * 6;
      this.vy = 0;
    } else {
      this.vx = this.vy = 0;
    }
    this.facing = world.player.x >= this.x ? 0 : Math.PI;
    this.setPose('idle');
    this.hp = this.maxHp;
    while (this.hits.length && this.clock - this.hits[0].t > 4) this.hits.shift();
  }
  receiveHit(world: World, hit: Hit): number {
    // the shield faces south, toward the plaza: only hits coming from the north side land
    if (this.variant === 'shield' && hit.sy > this.y - 2) {
      world.fx.push({ t: 'tink', x: this.x, y: this.y });
      world.sfx('tink', this.x, this.y);
      return 0;
    }
    const d = super.receiveHit(world, hit);
    if (d > 0) this.hits.push({ t: this.clock, dmg: d });
    this.hp = this.maxHp;
    return d;
  }
  /** Damage per second over the last few seconds (shown above the dummy). */
  get dps(): number {
    if (this.hits.length === 0) return 0;
    const total = this.hits.reduce((a, h) => a + h.dmg, 0);
    return total / Math.max(1, this.clock - this.hits[0].t);
  }
  get recentHits(): number {
    return this.hits.length;
  }
  die(): void {
    // dummies never die
  }
}
