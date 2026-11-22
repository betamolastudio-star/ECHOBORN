import { BAL, DT, ECHO_BAL, TICK_RATE } from '../../config/balance.ts';
import { lerp } from '../../core/math.ts';
import { newId, type Actor, type Hit, type Team } from '../Actor.ts';
import type { World } from '../World.ts';
import type { FusionCtx } from './caster.ts';
import type { RecAction, RecFrame, Recording } from './Recorder.ts';
import type { EchoId } from './types.ts';

/** Anything time-based that lives in the world: echo powers, blasts, enemy bombs. */
export abstract class Effect {
  readonly id = newId();
  abstract readonly kind: string;
  dead = false;
  x = 0;
  y = 0;
  t = 0;
  /** Family used for simultaneous-entity caps (see ECHO_BAL.caps). */
  capKey: 'zone' | 'orbit' | 'temporal' | 'phantom' | null = null;
  /** The fusion (carrier>infusion) that created this effect, if any. */
  src: string | null = null;
  /** Removed immediately when the player falls (powers anchored to the player). */
  cancelOnDeath = false;
  /** Enemy projectiles that Orbit cores and Thorn walls can stop. */
  hostile = false;
  abstract update(world: World): void;
  /** Called when an Orbit core or a Thorn wall stops a hostile projectile. */
  intercept(world: World): void {
    this.dead = true;
    world.fx.push({ t: 'tink', x: this.x, y: this.y });
    world.sfx('tink', this.x, this.y);
  }
}

// ---------------------------------------------------------------- blasts

export interface BlastOpts {
  x: number;
  y: number;
  delay: number;
  radius: number;
  dmg: number;
  knock: number;
  team: Team;
  tags: readonly string[];
  /** Follow an actor while the fuse burns (Kindled Wave). */
  follow?: Actor | null;
  small?: boolean;
  onHit?: (a: Actor) => void;
  onDone?: (x: number, y: number) => void;
  /** Visual marker style while the fuse burns. */
  marker?: 'ember' | 'enemy';
}

/** A delayed explosion. Fuse visible as a blinking ring. */
export class Blast extends Effect {
  readonly kind = 'blast';
  readonly o: BlastOpts;
  constructor(o: BlastOpts) {
    super();
    this.o = o;
    this.x = o.x;
    this.y = o.y;
  }
  get progress(): number {
    return this.o.delay > 0 ? Math.min(1, this.t / this.o.delay) : 1;
  }
  update(world: World): void {
    const f = this.o.follow;
    if (f && !f.dead) {
      this.x = f.x;
      this.y = f.y;
    }
    this.t += DT;
    if (this.t < this.o.delay) return;
    const hit: Hit = {
      dmg: this.o.dmg,
      team: this.o.team,
      sx: this.x,
      sy: this.y,
      knock: this.o.knock,
      heavy: !this.o.small,
      tags: this.o.tags,
      stop: this.o.small ? 0 : BAL.hitstop.heavy,
    };
    world.areaHit(this.x, this.y, this.o.radius, hit, this.o.onHit);
    world.fx.push({ t: 'burst', x: this.x, y: this.y, r: this.o.radius, small: this.o.small });
    world.shake(this.o.small ? 1.5 : 3.5, this.o.small ? 0.1 : 0.2);
    world.sfx(this.o.small ? 'burstSmall' : 'burst', this.x, this.y);
    this.o.onDone?.(this.x, this.y);
    this.dead = true;
  }
}

// ---------------------------------------------------------------- ember seed (carrier)

export class EmberSeed extends Effect {
  readonly kind = 'seed';
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  z = 0;
  landed = false;
  private readonly power: number;
  private readonly ctx: FusionCtx;
  constructor(sx: number, sy: number, tx: number, ty: number, power: number, ctx: FusionCtx) {
    super();
    this.sx = this.x = sx;
    this.sy = this.y = sy;
    this.tx = tx;
    this.ty = ty;
    this.power = power;
    this.ctx = ctx;
  }
  update(world: World): void {
    const b = ECHO_BAL.ember;
    this.t += DT;
    if (!this.landed) {
      const k = Math.min(1, this.t / b.flight);
      this.x = lerp(this.sx, this.tx, k);
      this.y = lerp(this.sy, this.ty, k);
      this.z = Math.sin(k * Math.PI) * 18;
      if (k >= 1) {
        this.landed = true;
        this.t = 0;
        world.sfx('seedLand', this.x, this.y);
      }
      return;
    }
    if (this.t >= b.fuse) {
      this.dead = true;
      const p = this.power;
      const ctx = this.ctx;
      world.onResidue?.('cinder', this.x, this.y);
      world.addEffect(
        new Blast({
          x: this.x,
          y: this.y,
          delay: 0,
          radius: b.radius * (0.7 + 0.3 * p),
          dmg: b.damage * p,
          knock: b.knock,
          team: 'player',
          tags: ['fire'],
          onHit: (a) => ctx.emit(world, 'hit', a.x, a.y, a),
          onDone: (x, y) => ctx.emit(world, 'end', x, y),
        }),
      );
    }
  }
}

// ---------------------------------------------------------------- shockwave

export interface WaveOpts {
  x: number;
  y: number;
  radius: number;
  expand: number;
  dmg: number;
  knock: number;
  team: Team;
  /** Turns enemy projectiles around. */
  reflect: boolean;
  onHit?: (a: Actor, first: boolean) => void;
  onDone?: () => void;
}

export class Wave extends Effect {
  readonly kind = 'wave';
  readonly o: WaveOpts;
  private hitIds = new Set<number>();
  private any = false;
  constructor(o: WaveOpts) {
    super();
    this.o = o;
    this.x = o.x;
    this.y = o.y;
  }
  get radius(): number {
    return this.o.radius * Math.min(1, this.t / this.o.expand);
  }
  update(world: World): void {
    if (this.t === 0) {
      world.fx.push({ t: 'wave', x: this.x, y: this.y, r: this.o.radius });
      world.sfx(this.o.radius > 35 ? 'pulse' : 'pulseSmall', this.x, this.y);
    }
    this.t += DT;
    const r = this.radius;
    const hit: Hit = { dmg: this.o.dmg, team: this.o.team, sx: this.x, sy: this.y, knock: this.o.knock, tags: ['push'] };
    world.areaHit(this.x, this.y, r, hit, (a) => {
      this.o.onHit?.(a, !this.any);
      this.any = true;
    }, this.hitIds);
    if (this.o.reflect) {
      // bombs and crystal shards both expose reflect(); duck-typed to keep this module free of enemy imports
      for (const e of world.effects) {
        const r2 = e as Effect & { reflect?: (w: World) => void; reflected?: boolean };
        if (!e.dead && r2.reflect && !r2.reflected && Math.hypot(e.x - this.x, e.y - this.y) < r + 4) r2.reflect(world);
      }
    }
    if (this.t >= this.o.expand) {
      this.dead = true;
      this.o.onDone?.();
    }
  }
}

// ---------------------------------------------------------------- phantom strike (Mirror infusion)

export class Phantom extends Effect {
  readonly kind = 'phantom';
  capKey = 'phantom' as const;
  private readonly delay: number;
  private readonly radius: number;
  private readonly dmg: number;
  private struck = false;
  constructor(x: number, y: number, power: number, scale: number) {
    super();
    this.x = x;
    this.y = y;
    const b = ECHO_BAL.payload.mirror;
    this.delay = b.delay;
    this.radius = b.radius * scale;
    this.dmg = b.damage * power * scale;
  }
  update(world: World): void {
    this.t += DT;
    if (!this.struck && this.t >= this.delay) {
      this.struck = true;
      world.fx.push({ t: 'phantom', x: this.x, y: this.y });
      world.sfx('phantom', this.x, this.y);
      world.areaHit(this.x, this.y, this.radius, { dmg: this.dmg, team: 'player', sx: this.x, sy: this.y, knock: 100, tags: ['blade', 'phantom'], stop: BAL.hitstop.light });
    }
    if (this.t >= this.delay + 0.3) this.dead = true;
  }
}

// ---------------------------------------------------------------- delayed teleport (Blink infusion)

export class PullTeleport extends Effect {
  readonly kind = 'pull';
  constructor(x: number, y: number) {
    super();
    this.x = x;
    this.y = y;
  }
  update(world: World): void {
    this.t += DT;
    if (this.t < ECHO_BAL.payload.blink.delay) return;
    this.dead = true;
    const p = world.player;
    if (p.state === 'dead') return;
    const spot = world.findFreeNear(this.x, this.y, p.r);
    if (!spot) return;
    world.fx.push({ t: 'blink', x0: p.x, y0: p.y, x1: spot.x, y1: spot.y });
    world.sfx('blink', spot.x, spot.y);
    p.x = p.px = spot.x;
    p.y = p.py = spot.y;
    p.iframes = Math.max(p.iframes, 0.12);
  }
}

// ---------------------------------------------------------------- spectral double (Mirror carrier)

export class Ghost extends Effect {
  readonly kind = 'ghost';
  capKey = 'temporal' as const;
  readonly rec: Recording;
  facing = 0;
  pose = 'idle';
  private cursor = 0; // next action index
  private swingHits = new Set<number>();
  private swing: { angle: number; step: number; t: number } | null = null;
  private readonly ctx: FusionCtx;
  private readonly power: number;
  private ended = false;
  /** 0..1 fade for the renderer. */
  alpha = 0;

  constructor(rec: Recording, ctx: FusionCtx, power: number) {
    super();
    this.rec = rec;
    this.ctx = ctx;
    this.power = power;
    const f = rec.frames[0];
    this.x = f.x;
    this.y = f.y;
    this.facing = f.facing;
  }

  get duration(): number {
    return this.rec.frames.length / TICK_RATE / BAL.recording.replaySpeed;
  }

  update(world: World): void {
    if (this.t === 0) {
      world.fx.push({ t: 'spawn', x: this.x, y: this.y });
      this.ctx.emit(world, 'start', this.x, this.y, undefined, () => (this.dead ? null : this));
    }
    this.t += DT;
    const replayTick = this.t * TICK_RATE * BAL.recording.replaySpeed;
    const frames = this.rec.frames;
    const idx = Math.min(frames.length - 1, Math.floor(replayTick));
    const f: RecFrame = frames[idx];
    this.x = f.x;
    this.y = f.y;
    this.facing = f.facing;
    this.pose = f.pose;
    this.alpha = Math.min(1, this.t * 6) * (this.ended ? 0 : 1);

    const actions = this.rec.actions;
    while (this.cursor < actions.length && actions[this.cursor].tick <= replayTick) {
      this.replay(world, actions[this.cursor]);
      this.cursor++;
    }
    this.stepSwing(world);

    if (idx >= frames.length - 1 && !this.swing) {
      this.ended = true;
      this.dead = true;
      world.fx.push({ t: 'spawn', x: this.x, y: this.y });
      if (!this.hostile) world.onResidue?.('node', this.x, this.y);
      this.ctx.emit(world, 'end', this.x, this.y);
    }
  }

  private replay(world: World, a: RecAction): void {
    if (a.kind === 'slash') {
      this.swing = { angle: a.angle, step: a.step, t: 0 };
      this.swingHits = new Set();
      world.fx.push({ t: 'slash', x: this.x, y: this.y, angle: a.angle, step: a.step, ghost: true });
      world.sfx('ghostSlash', this.x, this.y);
    } else if (a.kind === 'cast') {
      // Recorded casts come back as weaker, infusion-less versions. Movement casts are
      // already part of the recorded path.
      if (REPLAYABLE.has(a.carrier)) {
        world.fx.push({ t: 'cast', x: this.x, y: this.y, color: '#c7a4ff' });
        castReplay(world, a.carrier, this.x, this.y, a.tx, a.ty, a.angle, 0.5 * this.power);
      }
    }
  }

  private stepSwing(world: World): void {
    const s = this.swing;
    if (!s) return;
    s.t += DT * BAL.recording.replaySpeed;
    const A = BAL.player.attack;
    if (s.t <= A.active[s.step] + 0.02) {
      const hit: Hit = {
        dmg: A.damage[s.step] * BAL.recording.ghostDamageFactor * this.power,
        team: 'player',
        sx: this.x,
        sy: this.y,
        knock: A.knock[s.step],
        stop: BAL.hitstop.light,
        tags: ['blade', 'ghost'],
      };
      world.arcHit(this.x, this.y - 2, s.angle, A.range[s.step], A.arc[s.step], hit, this.swingHits, (t) => this.ctx.emit(world, 'hit', t.x, t.y, t));
    } else {
      this.swing = null;
    }
  }
}

/** Set by caster.ts to avoid a circular import at module-evaluation time. */
/** Recorded casts a Mirror double re-performs. Blink and Orbit are part of the path or the player; Mirror never recurses. */
export const REPLAYABLE: ReadonlySet<EchoId> = new Set<EchoId>(['ember', 'pulse', 'thorn', 'anchor', 'recall']);
let castReplay: (world: World, carrier: EchoId, x: number, y: number, tx: number, ty: number, angle: number, power: number) => void = () => {};
export const setReplayCaster = (fn: typeof castReplay): void => {
  castReplay = fn;
};

// ---------------------------------------------------------------- enemy bomb

/** Lobbed by Emberlings: a visible ground marker, then a burst. Pulse can send it back. */
export class EnemyBomb extends Effect {
  readonly kind = 'bomb';
  hostile = true;
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  z = 0;
  readonly flight: number;
  readonly fuse: number;
  reflected = false;
  landed = false;
  private readonly radius: number;
  constructor(sx: number, sy: number, tx: number, ty: number, flight: number, fuse: number, radius: number) {
    super();
    this.sx = this.x = sx;
    this.sy = this.y = sy;
    this.tx = tx;
    this.ty = ty;
    this.flight = flight;
    this.fuse = fuse;
    this.radius = radius;
  }
  get markerRadius(): number {
    return this.radius;
  }
  /** Fraction of the total time (flight + fuse) elapsed; drives the marker fill. */
  get progress(): number {
    return Math.min(1, (this.landed ? this.flight + this.t : this.t) / (this.flight + this.fuse));
  }
  reflect(world: World): void {
    // send it back toward where it came from, now hurting enemies
    this.reflected = true;
    this.hostile = false;
    this.sx = this.x;
    this.sy = this.y;
    const ox = this.tx;
    const oy = this.ty;
    const src = world.nearestEnemy(this.x, this.y, 140);
    this.tx = src ? src.x : ox + (ox - this.x);
    this.ty = src ? src.y : oy + (oy - this.y);
    this.landed = false;
    this.t = 0;
    world.sfx('reflect', this.x, this.y);
  }
  update(world: World): void {
    this.t += DT;
    if (!this.landed) {
      const k = Math.min(1, this.t / this.flight);
      this.x = lerp(this.sx, this.tx, k);
      this.y = lerp(this.sy, this.ty, k);
      this.z = Math.sin(k * Math.PI) * 22;
      if (k >= 1) {
        this.landed = true;
        this.t = 0;
        this.hostile = false; // on the ground it can no longer be swatted
      }
      return;
    }
    if (this.t >= (this.reflected ? 0.05 : this.fuse)) {
      this.dead = true;
      const team: Team = this.reflected ? 'player' : 'enemy';
      world.addEffect(
        new Blast({ x: this.x, y: this.y, delay: 0, radius: this.radius, dmg: this.reflected ? 3 : 1, knock: 120, team, tags: ['fire'], small: true }),
      );
    }
  }
}
