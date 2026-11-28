import { DT, ECHO_BAL } from '../../config/balance.ts';
import { angleTo } from '../../core/math.ts';
import type { Actor } from '../Actor.ts';
import type { Enemy } from '../enemies.ts';
import { F_SHOT } from '../TileMap.ts';
import type { World } from '../World.ts';
import { Effect } from './effects.ts';

/**
 * Composable gameplay primitives used by the four Phase 3 echoes and by every
 * infusion. Each one is a small Effect with explicit lifetime, caps and cleanup.
 */

export type Point = { x: number; y: number };
/** Something a primitive can stay attached to. Returns null once the host is gone. */
export type Host = () => Point | null;

/** An actor that still exists in the world (not dead, not removed). */
export const alive = (a: Actor | null | undefined): a is Actor => !!a && !a.dead && !(a as Partial<Enemy>).removed;

/** Root an actor. Heavy actors (knockResist ≥ 0.75: Thudhorn, bosses) are slowed instead. */
export function root(a: Actor, dur: number): void {
  if (a.knockResist >= 0.75) a.slowT = Math.max(a.slowT, dur * 1.4);
  else a.rootT = Math.max(a.rootT, dur);
}

/** Drags an actor toward a point with a knockback impulse (collision-safe, respects roots). */
export function yank(a: Actor, tx: number, ty: number, strength: number): void {
  if (!alive(a) || a.rootT > 0) return;
  const d = Math.hypot(tx - a.x, ty - a.y);
  if (d < 6) return;
  const k = strength * (1 - a.knockResist * 0.7);
  a.kvx = ((tx - a.x) / d) * k;
  a.kvy = ((ty - a.y) / d) * k;
}

// ------------------------------------------------------------------ zones

export interface ZoneCell {
  x: number;
  y: number;
  r: number;
}

export interface ZoneOpts {
  cells: ZoneCell[];
  life: number;
  /** Damage per tick to enemies standing in it (0 = none). */
  dmg: number;
  tickEvery: number;
  slow: boolean;
  /** Pull speed toward the centre (px/s). */
  pull: number;
  /** Blocks enemy movement and enemy projectiles. */
  blocks: boolean;
  style: 'thorn' | 'snare' | 'well';
  grow?: number;
  onFirstHit?: (a: Actor) => void;
  /** Called every `tickPeriod` seconds while the zone stands. */
  onTick?: (x: number, y: number) => void;
  tickPeriod?: number;
  onEnd?: (x: number, y: number) => void;
}

/** A set of circular cells on the ground: thorn walls, thorn patches, snares, gravity wells. */
export class Zone extends Effect {
  readonly kind = 'zone';
  capKey = 'zone' as const;
  readonly o: ZoneOpts;
  private hitAt = new Map<number, number>();
  private seen = new Set<number>();
  private tickT = 0;
  private ended = false;

  constructor(o: ZoneOpts) {
    super();
    this.o = { grow: 0.12, ...o };
    const n = o.cells.length || 1;
    this.x = o.cells.reduce((s, c) => s + c.x, 0) / n;
    this.y = o.cells.reduce((s, c) => s + c.y, 0) / n;
  }

  get grown(): number {
    return Math.min(1, this.t / (this.o.grow ?? 0.12));
  }

  get remaining(): number {
    return Math.max(0, (this.o.grow ?? 0.12) + this.o.life - this.t);
  }

  overlaps(x: number, y: number, r: number): boolean {
    for (const c of this.o.cells) if (Math.hypot(c.x - x, c.y - y) < c.r + r) return true;
    return false;
  }

  /** True when this zone stops an enemy (or a hostile projectile) at that spot. */
  blocksAt(x: number, y: number, hs: number): boolean {
    return this.o.blocks && !this.dead && this.t >= (this.o.grow ?? 0.12) && this.overlaps(x, y, hs);
  }

  update(world: World): void {
    this.t += DT;
    const grow = this.o.grow ?? 0.12;
    if (this.t < grow) return;
    for (const e of world.enemies) {
      if (e.dead || !e.active || !this.overlaps(e.x, e.y, e.r)) continue;
      if (this.o.slow) e.slowT = Math.max(e.slowT, 0.25);
      if (this.o.pull > 0) {
        const d = Math.hypot(this.x - e.x, this.y - e.y);
        if (d > 3) world.moveBox(e, ((this.x - e.x) / d) * this.o.pull * DT * (1 - e.knockResist * 0.6), ((this.y - e.y) / d) * this.o.pull * DT * (1 - e.knockResist * 0.6));
      }
      if (this.o.dmg > 0 && (this.hitAt.get(e.id) ?? -99) + this.o.tickEvery <= this.t) {
        this.hitAt.set(e.id, this.t);
        const dealt = world.applyHit(e, { dmg: this.o.dmg, team: 'player', sx: this.x, sy: this.y, knock: 40, tags: ['thorn'] });
        if (dealt > 0 && !this.seen.has(e.id)) {
          this.seen.add(e.id);
          this.o.onFirstHit?.(e);
        }
      }
    }
    if (this.o.blocks) {
      for (const fx of world.effects) if (fx.hostile && !fx.dead && this.overlaps(fx.x, fx.y, 2)) fx.intercept(world);
    }
    if (this.o.onTick && this.o.tickPeriod) {
      this.tickT += DT;
      if (this.tickT >= this.o.tickPeriod) {
        this.tickT = 0;
        this.o.onTick(this.x, this.y);
      }
    }
    if (this.t >= grow + this.o.life) this.finish();
  }

  /** Ends the zone (also used when a cap retires it): `onEnd` fires once. */
  finish(): void {
    if (this.ended) return;
    this.ended = true;
    this.dead = true;
    this.o.onEnd?.(this.x, this.y);
  }
}

/** Cells for a wall of `n` spikes centred on (x, y), perpendicular to `angle`. */
export function wallCells(x: number, y: number, angle: number, n: number, spacing: number, r: number): ZoneCell[] {
  const px = -Math.sin(angle);
  const py = Math.cos(angle);
  return Array.from({ length: n }, (_, i) => {
    const k = (i - (n - 1) / 2) * spacing;
    return { x: x + px * k, y: y + py * k, r };
  });
}

/** Cells along a line (corridor sides use two of these). */
export function lineCells(x0: number, y0: number, x1: number, y1: number, n: number, r: number): ZoneCell[] {
  return Array.from({ length: n }, (_, i) => {
    const k = n === 1 ? 0.5 : i / (n - 1);
    return { x: x0 + (x1 - x0) * k, y: y0 + (y1 - y0) * k, r };
  });
}

/** A small cluster around a point. */
export function patchCells(x: number, y: number, n: number, r: number): ZoneCell[] {
  if (n <= 1) return [{ x, y, r }];
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + 0.5;
    return { x: x + Math.cos(a) * r * 0.8, y: y + Math.sin(a) * r * 0.6, r };
  });
}

/** An outward spiral of spikes (Razor Departure). */
export function spiralCells(x: number, y: number, n: number, maxR: number, r: number): ZoneCell[] {
  return Array.from({ length: n }, (_, i) => {
    const k = (i + 1) / n;
    const a = k * Math.PI * 3.2;
    return { x: x + Math.cos(a) * maxR * k, y: y + Math.sin(a) * maxR * k * 0.8, r };
  });
}

// ------------------------------------------------------------------ orbiters

export interface OrbitOpts {
  host: Host;
  /** True when the host is the player: the cores vanish if the player falls. */
  onPlayer: boolean;
  cores: number;
  radius: number;
  spin: number;
  life: number;
  dmg: number;
  icd: number;
  /** Slowing gravity well around the host (Gravitational Prison). */
  well?: { r: number; pull: number };
  onImpact?: (x: number, y: number, target?: Actor) => void;
  onHit?: (a: Actor) => void;
  onTick?: (x: number, y: number) => void;
  tickPeriod?: number;
  onEnd?: (x: number, y: number) => void;
}

export class OrbitGroup extends Effect {
  readonly kind = 'orbit';
  capKey = 'orbit' as const;
  readonly o: OrbitOpts;
  readonly cores: Point[] = [];
  private hitAt = new Map<number, number>();
  private impacted = false;
  private tickT = 0;
  private ended = false;
  private readonly phase: number;

  constructor(o: OrbitOpts, phase = 0) {
    super();
    this.o = o;
    this.cancelOnDeath = o.onPlayer;
    this.phase = phase;
    const h = o.host();
    this.x = h?.x ?? 0;
    this.y = h?.y ?? 0;
    this.place();
  }

  get remaining(): number {
    return Math.max(0, this.o.life - this.t);
  }

  private place(): void {
    const a0 = this.phase + this.t * this.o.spin;
    const n = this.o.cores;
    this.cores.length = 0;
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * Math.PI * 2;
      this.cores.push({ x: this.x + Math.cos(a) * this.o.radius, y: this.y - 6 + Math.sin(a) * this.o.radius * 0.75 });
    }
  }

  update(world: World): void {
    this.t += DT;
    const h = this.o.host();
    if (h) {
      this.x = h.x;
      this.y = h.y;
    }
    this.place();
    for (const c of this.cores) {
      for (const e of world.enemies) {
        if (e.dead || !e.active) continue;
        if (Math.hypot(e.x - c.x, e.y - 4 - c.y) > 5 + e.r) continue;
        if ((this.hitAt.get(e.id) ?? -99) + this.o.icd > this.t) continue;
        this.hitAt.set(e.id, this.t);
        const dealt = world.applyHit(e, { dmg: this.o.dmg, team: 'player', sx: this.x, sy: this.y, knock: 70, tags: ['orbit'] });
        if (dealt > 0) {
          this.firstImpact(c.x, c.y, e);
          this.o.onHit?.(e);
        }
      }
      for (const fx of world.effects) {
        if (!fx.hostile || fx.dead || Math.hypot(fx.x - c.x, fx.y - c.y) > 8) continue;
        fx.intercept(world);
        this.firstImpact(c.x, c.y);
      }
    }
    const well = this.o.well;
    if (well) {
      for (const e of world.enemies) {
        if (e.dead || !e.active) continue;
        const d = Math.hypot(this.x - e.x, this.y - e.y);
        if (d > well.r) continue;
        e.slowT = Math.max(e.slowT, 0.25);
        if (d > 6) world.moveBox(e, ((this.x - e.x) / d) * well.pull * DT * (1 - e.knockResist * 0.6), ((this.y - e.y) / d) * well.pull * DT * (1 - e.knockResist * 0.6));
      }
    }
    if (this.o.onTick && this.o.tickPeriod) {
      this.tickT += DT;
      if (this.tickT >= this.o.tickPeriod) {
        this.tickT = 0;
        const c = this.cores[0];
        if (c) this.o.onTick(c.x, c.y + 6);
      }
    }
    if (this.t >= this.o.life) this.finish();
  }

  private firstImpact(x: number, y: number, target?: Actor): void {
    if (this.impacted) return;
    this.impacted = true;
    this.o.onImpact?.(x, y + 6, target);
  }

  finish(): void {
    if (this.ended) return;
    this.ended = true;
    this.dead = true;
    this.o.onEnd?.(this.x, this.y);
  }
}

// ------------------------------------------------------------------ anchor chain

export interface Anchorable {
  x: number;
  y: number;
  hw: number;
  hh: number;
  removed: boolean;
  onAnchor(world: World, seconds: number): void;
  /** Optional: false lets the chain fly on (a secret prop that only reacts to other echoes). */
  acceptsAnchor?(): boolean;
}

export const isAnchorable = (p: unknown): p is Anchorable => typeof (p as Anchorable).onAnchor === 'function';

export interface ChainBite {
  x: number;
  y: number;
  target: Actor | null;
  prop: Anchorable | null;
}

/** A fast chain bolt. Bites the first enemy, anchorable prop or wall it meets. */
export class AnchorBolt extends Effect {
  readonly kind = 'anchorBolt';
  readonly x0: number;
  readonly y0: number;
  private readonly dx: number;
  private readonly dy: number;
  private traveled = 0;
  private readonly range: number;
  private readonly onBite: (b: ChainBite) => void;

  constructor(x: number, y: number, angle: number, range: number, onBite: (b: ChainBite) => void) {
    super();
    this.x = this.x0 = x;
    this.y = this.y0 = y;
    this.dx = Math.cos(angle);
    this.dy = Math.sin(angle);
    this.range = range;
    this.onBite = onBite;
  }

  update(world: World): void {
    this.t += DT;
    const step = ECHO_BAL.anchor.speed * DT;
    for (let s = 0; s < step && !this.dead; s += 4) {
      const d = Math.min(4, step - s); // exact distance per tick, in sub-steps of at most 4px
      this.x += this.dx * d;
      this.y += this.dy * d;
      this.traveled += d;
      for (const e of world.enemies) {
        if (e.dead || !e.active || Math.hypot(e.x - this.x, e.y - this.y) > e.r + 6) continue;
        return this.bite({ x: e.x, y: e.y, target: e, prop: null });
      }
      for (const p of world.props) {
        if (p.removed || !isAnchorable(p) || (p.acceptsAnchor && !p.acceptsAnchor())) continue;
        if (Math.abs(p.x - this.x) <= p.hw + 3 && Math.abs(p.y - this.y) <= p.hh + 3) return this.bite({ x: p.x, y: p.y, target: null, prop: p });
      }
      if (world.map.flagsAtPx(this.x, this.y) & F_SHOT || this.traveled >= this.range) {
        // stop just short of the wall
        return this.bite({ x: this.x - this.dx * 4, y: this.y - this.dy * 4, target: null, prop: null });
      }
    }
  }

  private bite(b: ChainBite): void {
    this.dead = true;
    this.onBite(b);
  }
}

/** The visible chain that holds a bitten target; fires `onEnd` when it snaps. */
export class Tether extends Effect {
  readonly kind = 'tether';
  readonly ax: number;
  readonly ay: number;
  readonly dur: number;
  private readonly target: Actor | null;
  private readonly onEnd: (x: number, y: number) => void;

  constructor(ax: number, ay: number, target: Actor | null, dur: number, onEnd: (x: number, y: number) => void) {
    super();
    this.ax = ax;
    this.ay = ay;
    this.x = target?.x ?? ax;
    this.y = target?.y ?? ay;
    this.target = target;
    this.dur = dur;
    this.onEnd = onEnd;
  }

  get remaining(): number {
    return Math.max(0, this.dur - this.t);
  }

  update(): void {
    this.t += DT;
    const gone = this.target !== null && !alive(this.target);
    if (alive(this.target)) {
      this.x = this.target.x;
      this.y = this.target.y;
    }
    if (this.t >= this.dur || gone) {
      this.dead = true;
      this.onEnd(this.x, this.y);
    }
  }
}

// ------------------------------------------------------------------ recall disc

export interface Recallable {
  x: number;
  y: number;
  hw: number;
  hh: number;
  removed: boolean;
  /** Returns the object to an earlier state. Returns false if there is nothing to return to. */
  onRecall(world: World): boolean;
}

export const isRecallable = (p: unknown): p is Recallable => typeof (p as Recallable).onRecall === 'function';

export interface DiscEvents {
  onHit: (a: Actor) => void;
  onImpact: (x: number, y: number) => void;
  onEnd: (x: number, y: number) => void;
}

/**
 * A disc that records its own path every tick and flies the same path back to
 * where it was thrown. Only this disc rewinds: nothing else in the world does.
 */
export class RecallDisc extends Effect {
  readonly kind = 'recallDisc';
  capKey = 'temporal' as const;
  readonly ox: number;
  readonly oy: number;
  phase: 'out' | 'pause' | 'back' = 'out';
  /** Recorded positions (one per tick on the way out). Public for the renderer's trail. */
  readonly trace: Point[] = [];
  private readonly dx: number;
  private readonly dy: number;
  private traveled = 0;
  private pauseT = 0;
  private hitOut = new Set<number>();
  private hitBack = new Set<number>();
  private touched = new Set<number>();
  private readonly dmg: number;
  private readonly range: number;
  private readonly ev: DiscEvents;

  constructor(x: number, y: number, angle: number, range: number, power: number, ev: DiscEvents) {
    super();
    this.x = this.ox = x;
    this.y = this.oy = y;
    this.dx = Math.cos(angle);
    this.dy = Math.sin(angle);
    this.range = range;
    this.dmg = ECHO_BAL.recall.dmg * power;
    this.ev = ev;
    this.trace.push({ x, y });
  }

  update(world: World): void {
    this.t += DT;
    if (this.phase === 'out') {
      const step = ECHO_BAL.recall.speed * DT;
      const nx = this.x + this.dx * step;
      const ny = this.y + this.dy * step;
      if (world.map.flagsAtPx(nx, ny) & F_SHOT || this.traveled + step > this.range) {
        this.phase = 'pause';
        this.ev.onImpact(this.x, this.y);
        world.sfx('discTurn', this.x, this.y);
      } else {
        this.x = nx;
        this.y = ny;
        this.traveled += step;
        this.trace.push({ x: nx, y: ny });
      }
      this.strike(world, this.hitOut);
      this.touchProps(world);
    } else if (this.phase === 'pause') {
      this.pauseT += DT;
      if (this.pauseT >= ECHO_BAL.recall.pause) {
        this.phase = 'back';
        this.trace.pop(); // we are already at the turning point
      }
    } else {
      const p = this.trace.pop();
      if (!p) {
        this.dead = true;
        this.ev.onEnd(this.ox, this.oy);
        return;
      }
      this.x = p.x;
      this.y = p.y;
      this.strike(world, this.hitBack);
    }
  }

  private strike(world: World, seen: Set<number>): void {
    for (const e of world.enemies) {
      if (e.dead || !e.active || seen.has(e.id) || Math.hypot(e.x - this.x, e.y - 4 - this.y) > e.r + 5) continue;
      seen.add(e.id);
      const dealt = world.applyHit(e, { dmg: this.dmg, team: 'player', sx: this.x, sy: this.y, knock: 60, tags: ['recall'] });
      if (dealt > 0) this.ev.onHit(e);
    }
  }

  private touchProps(world: World): void {
    for (const p of world.props) {
      if (p.removed || this.touched.has(p.id) || !isRecallable(p)) continue;
      if (Math.abs(p.x - this.x) > p.hw + 5 || Math.abs(p.y - this.y) > p.hh + 5) continue;
      this.touched.add(p.id);
      if (p.onRecall(world)) world.fx.push({ t: 'rewind', x: p.x, y: p.y });
    }
  }
}

// ------------------------------------------------------------------ rewind and echoes of a power

/** Waits, then re-performs a power where it ended (Recall as an infusion). */
export class Rewind extends Effect {
  readonly kind = 'rewind';
  capKey = 'temporal' as const;
  readonly delay: number;
  private readonly fire: () => void;
  constructor(x: number, y: number, delay: number, fire: () => void) {
    super();
    this.x = x;
    this.y = y;
    this.delay = delay;
    this.fire = fire;
  }
  update(world: World): void {
    this.t += DT;
    if (this.t >= this.delay) {
      this.dead = true;
      world.sfx('rewind', this.x, this.y);
      this.fire();
    }
  }
}

/** An afterimage dash between two points that cuts every enemy on the line. */
export function echoDash(world: World, x0: number, y0: number, x1: number, y1: number, dmg: number): Actor[] {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const hits: Actor[] = [];
  const already = new Set<number>();
  const n = Math.max(1, Math.ceil(len / 6));
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    hits.push(...world.areaHit(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, 6, { dmg, team: 'player', sx: x0, sy: y0, knock: 50, tags: ['blink', 'phantom'] }, undefined, already));
  }
  world.fx.push({ t: 'dash', x0, y0, x1, y1 });
  return hits;
}

/** Angle helper re-exported for carriers. */
export const aim = angleTo;
