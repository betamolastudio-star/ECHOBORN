/**
 * Phase 7 world props: the generic pieces every secret is built from. They only report
 * what happened (a GameEvent `secret`) and keep the visible state the renderer reads; what
 * an interaction means lives in src/secrets/engine.ts, so no object carries its own story
 * logic and the whole thing stays testable without Phaser.
 */
import { DT, TILE } from '../config/balance.ts';
import { N } from '../i18n/mark.ts';
import type { Hit } from './Actor.ts';
import { OrbitGroup } from './echo/prims.ts';
import { Prop } from './props.ts';
import type { World } from './World.ts';

const emit = (world: World, kind: 'curio' | 'relic' | 'zone' | 'echo', id: string, tag?: string, src?: string) =>
  world.events.push({ t: 'secret', kind, id, tag, ...(src ? { src } : {}) });

/** Something you can look at or use: a diary, a cup, a painting, a drawer, a stone. */
export class Curio extends Prop {
  readonly kind = 'curio';
  readonly sid: string;
  /** Texture frame in the "secrets" sheet ('' = drawn by the map or invisible). */
  frame: string;
  /** Free-form visual state the engine sets (e.g. 'open', 'lit', 'n3'). */
  state = '';
  constructor(x: number, y: number, sid: string, frame: string, o: { solid?: boolean; hw?: number; hh?: number; prompt?: string } = {}) {
    super(x, y);
    this.sid = sid;
    this.frame = frame;
    this.solid = o.solid ?? false;
    this.hw = o.hw ?? 5;
    this.hh = o.hh ?? 4;
    this.interactable = true;
    this.prompt = o.prompt ?? N('Look');
  }
  interact(world: World): void {
    emit(world, 'curio', this.sid);
  }
}

/** A Lost Relic waiting to be picked up. */
export class RelicProp extends Prop {
  readonly kind = 'relicProp';
  readonly relic: string;
  constructor(x: number, y: number, relic: string) {
    super(x, y);
    this.relic = relic;
    this.hw = 5;
    this.hh = 5;
    this.interactable = true;
    this.prompt = N('Take');
  }
  interact(world: World): void {
    if (this.removed) return;
    this.removed = true;
    world.fx.push({ t: 'upgrade', x: this.x, y: this.y });
    emit(world, 'relic', this.relic);
  }
}

/** Invisible trigger: reports when the player walks in (after having been outside once). */
export class Tripwire extends Prop {
  readonly kind = 'tripwire';
  readonly sid: string;
  private armed = false;
  inside = false;
  /** A wire that fires every time you enter (micro reactions) instead of once per area visit. */
  readonly repeat: boolean;
  private fired = false;
  constructor(x: number, y: number, hw: number, hh: number, sid: string, repeat = false) {
    super(x, y);
    this.hw = hw;
    this.hh = hh;
    this.sid = sid;
    this.repeat = repeat;
  }
  update(world: World): void {
    const p = world.player;
    const inside = p.state !== 'dead' && Math.abs(p.x - this.x) < this.hw && Math.abs(p.y - this.y) < this.hh;
    if (!inside) this.armed = true;
    if (inside && !this.inside && this.armed && (this.repeat || !this.fired)) {
      this.fired = true;
      emit(world, 'zone', this.sid);
    }
    this.inside = inside;
  }
}

export type EchoTag = 'fire' | 'push' | 'blade' | 'blink' | 'anchor' | 'recall' | 'orbit' | 'ghost' | 'thorn';

/**
 * Reacts to Echoes: Ember (fire), Pulse (push), blades, Blink, Anchor chains, Recall discs,
 * Orbit cores, Mirror doubles. Reports each accepted touch once (with a short cooldown),
 * with the fusion that caused it (`world.hitSrc`, e.g. "ember>recall"), so a secret can
 * answer one way of forging only. Enemy fire never lights anything.
 */
export class EchoTarget extends Prop {
  readonly kind = 'echoTarget';
  readonly sid: string;
  readonly accepts: readonly EchoTag[];
  frame: string;
  /** Lit/active look, set by the engine (persistent) or timed (litT seconds left). */
  lit = false;
  litT = 0;
  /** Extra visual state for the renderer. */
  state = '';
  private cool = 0;
  constructor(x: number, y: number, sid: string, accepts: readonly EchoTag[], frame: string, o: { solid?: boolean; hw?: number; hh?: number } = {}) {
    super(x, y);
    this.sid = sid;
    this.accepts = accepts;
    this.frame = frame;
    this.solid = o.solid ?? true;
    this.hw = o.hw ?? 5;
    this.hh = o.hh ?? 5;
  }
  /** Seconds between two reports (the Twin Bells need two quick strikes to count). */
  coolTime = 0.45;
  private touch(world: World, tag: EchoTag): boolean {
    if (!this.accepts.includes(tag) || this.cool > 0) return false;
    this.cool = this.coolTime;
    emit(world, 'echo', this.sid, tag, world.hitSrc ?? undefined);
    return true;
  }
  onHit(world: World, hit: Hit): void {
    if (hit.team !== 'player') return;
    const tags = hit.tags ?? [];
    for (const t of ['fire', 'push', 'ghost', 'blink', 'thorn', 'blade'] as EchoTag[]) if (tags.includes(t) && this.touch(world, t)) return;
  }
  onAnchor(world: World, _s: number): void {
    this.touch(world, 'anchor');
  }
  acceptsAnchor(): boolean {
    return this.accepts.includes('anchor');
  }
  onRecall(world: World): boolean {
    return this.touch(world, 'recall');
  }
  update(world: World): void {
    super.update(world);
    if (this.cool > 0) this.cool -= DT;
    if (this.litT > 0) this.litT -= DT;
    if (!this.accepts.includes('orbit')) return;
    for (const e of world.effects) {
      if (!(e instanceof OrbitGroup) || e.dead) continue;
      for (const c of e.cores) if (Math.abs(c.x - this.x) < this.hw + 4 && Math.abs(c.y - this.y) < this.hh + 6) this.touch(world, 'orbit');
    }
  }
}

export type WallStyle = 'roots' | 'slab' | 'brick' | 'seal';

/** A barrier that hides a secret. Solid until the engine opens it (persisted as a flag). */
export class SecretWall extends Prop {
  readonly kind = 'secretWall';
  readonly group: string;
  readonly style: WallStyle;
  open = false;
  /** Seconds since it opened (renderer animation). */
  openT = 0;
  /** Lit sockets on the Ninefold Seal (renderer). */
  lights = 0;
  constructor(x: number, y: number, group: string, style: WallStyle, open: boolean) {
    super(x, y);
    this.group = group;
    this.style = style;
    this.open = open;
    this.solid = !open;
    this.openT = open ? 99 : 0;
  }
  setOpen(world: World): void {
    if (this.open) return;
    this.open = true;
    this.solid = false;
    this.openT = 0;
    world.fx.push({ t: 'gate', x: this.x, y: this.y, open: true });
  }
  update(world: World): void {
    super.update(world);
    if (this.open) this.openT += DT;
  }
}

/** An invisible blocker under decor furniture (tables, tents, statues). */
export class Solid extends Prop {
  readonly kind = 'solid';
  constructor(x: number, y: number, hw: number, hh: number) {
    super(x, y);
    this.solid = true;
    this.hw = hw;
    this.hh = hh;
  }
}

/**
 * The Following Wisp: waits at the edge of a clearing, floats ahead along its path while
 * the player stays close, waits when they fall behind, and puffs away if struck.
 */
export class Wisp extends Prop {
  readonly kind = 'wisp';
  readonly path: { x: number; y: number }[];
  private i = 0;
  arrived = false;
  gone = false;
  /** Seconds since it noticed the player (renderer: a little hop). */
  noticed = -1;
  constructor(path: { x: number; y: number }[]) {
    super(path[0].x, path[0].y);
    this.path = path;
    this.hw = 5;
    this.hh = 6;
  }
  onHit(world: World, hit: Hit): void {
    if (this.gone || this.arrived || hit.team !== 'player') return;
    this.gone = true;
    this.removed = true;
    world.fx.push({ t: 'burst', x: this.x, y: this.y - 8, r: 10, small: true });
    world.events.push({ t: 'hint', text: N('The little light scatters. It may be back another time.') });
  }
  update(world: World): void {
    super.update(world);
    if (this.gone || this.arrived) return;
    const p = world.player;
    const d = Math.hypot(p.x - this.x, p.y - this.y);
    if (this.noticed < 0) {
      if (d < 56) {
        this.noticed = 0;
        world.sfx('wisp', this.x, this.y);
      }
      return;
    }
    this.noticed += DT;
    if (this.noticed < 0.7 || d > 72) return; // waits for you
    const tgt = this.path[Math.min(this.i + 1, this.path.length - 1)];
    const dx = tgt.x - this.x;
    const dy = tgt.y - this.y;
    const dd = Math.hypot(dx, dy);
    const sp = (d < 40 ? 62 : 40) * DT;
    if (dd <= sp) {
      this.x = tgt.x;
      this.y = tgt.y;
      this.i++;
      if (this.i >= this.path.length - 1) {
        this.arrived = true;
        world.events.push({ t: 'secret', kind: 'zone', id: 'wisp.arrived' });
      }
    } else {
      this.x += (dx / dd) * sp;
      this.y += (dy / dd) * sp;
    }
  }
}

/**
 * The Silent Pond: its surface shows a bridge for a moment every few seconds. Chain the
 * reflection with Anchor while it shows and the bridge stays, for good.
 */
export class ReflectBridge extends Prop {
  readonly kind = 'reflectBridge';
  readonly tiles: [number, number][];
  held = false;
  /** 0..1 how visible the reflection is now. */
  show = 0;
  private phase = 0;
  constructor(tiles: [number, number][], held: boolean) {
    const xs = tiles.map((t) => t[0]);
    const ys = tiles.map((t) => t[1]);
    super(((Math.min(...xs) + Math.max(...xs) + 1) / 2) * TILE, ((Math.min(...ys) + Math.max(...ys) + 1) / 2) * TILE);
    this.tiles = tiles;
    this.hw = ((Math.max(...xs) - Math.min(...xs) + 1) * TILE) / 2;
    this.hh = ((Math.max(...ys) - Math.min(...ys) + 1) * TILE) / 2;
    this.held = held;
  }
  /** Placed by the area builder so the tiles match the saved state. */
  apply(world: World): void {
    for (const [tx, ty] of this.tiles) world.map.setGround(tx, ty, this.held ? 'b' : '~');
  }
  get reflecting(): boolean {
    return this.show > 0.35;
  }
  /** Once the bridge stays, chains fly over the pond like over any water. */
  acceptsAnchor(): boolean {
    return !this.held;
  }
  onAnchor(world: World, _s: number): void {
    if (this.held) return;
    if (!this.reflecting) {
      world.events.push({ t: 'hint', text: N('The chain sinks into plain water. Wait for the pond to remember.') });
      return;
    }
    this.held = true;
    this.show = 1;
    this.apply(world);
    world.sfx('solve', this.x, this.y);
    world.shake(2, 0.3);
    world.events.push({ t: 'secret', kind: 'echo', id: 'pond.bridge', tag: 'anchor' });
  }
  update(world: World): void {
    super.update(world);
    if (this.held) return;
    // a 7-second breath: the bridge shows for about 2.4 seconds
    this.phase = (this.phase + DT) % 7;
    const k = this.phase < 4.6 ? 0 : this.phase < 5.1 ? (this.phase - 4.6) / 0.5 : this.phase < 6.5 ? 1 : (7 - this.phase) / 0.5;
    this.show = Math.max(0, Math.min(1, k));
  }
}

/**
 * The Broken Bridge: a ghost span. A Recall disc calls it back for a moment (it flickers,
 * not yet solid); an Anchor chain in that moment holds it for good. Never solid under the
 * player until held, so nobody falls through it.
 */
export class GhostSpan extends Prop {
  readonly kind = 'ghostSpan';
  readonly tiles: [number, number][];
  state: 'ghost' | 'called' | 'held';
  calledT = 0;
  constructor(tiles: [number, number][], held: boolean) {
    const xs = tiles.map((t) => t[0]);
    const ys = tiles.map((t) => t[1]);
    super(((Math.min(...xs) + Math.max(...xs) + 1) / 2) * TILE, ((Math.min(...ys) + Math.max(...ys) + 1) / 2) * TILE);
    this.tiles = tiles;
    this.hw = ((Math.max(...xs) - Math.min(...xs) + 1) * TILE) / 2;
    this.hh = ((Math.max(...ys) - Math.min(...ys) + 1) * TILE) / 2;
    this.state = held ? 'held' : 'ghost';
  }
  apply(world: World): void {
    for (const [tx, ty] of this.tiles) world.map.setGround(tx, ty, this.state === 'held' ? 'k' : 'v');
  }
  acceptsAnchor(): boolean {
    return this.state !== 'held';
  }
  onRecall(world: World): boolean {
    if (this.state === 'held') return false;
    this.state = 'called';
    this.calledT = 2.6;
    world.sfx('rewind', this.x, this.y);
    world.events.push({ t: 'secret', kind: 'echo', id: 'bridge.span', tag: 'recall' });
    return true;
  }
  onAnchor(world: World, _s: number): void {
    if (this.state === 'held') return;
    if (this.state !== 'called') {
      world.events.push({ t: 'hint', text: N('The chain passes through the ghost of the bridge. There is nothing to hold yet.') });
      return;
    }
    this.state = 'held';
    this.apply(world);
    world.sfx('solve', this.x, this.y);
    world.shake(2, 0.3);
    world.events.push({ t: 'secret', kind: 'echo', id: 'bridge.span', tag: 'anchor' });
  }
  update(world: World): void {
    super.update(world);
    if (this.state !== 'called') return;
    this.calledT -= DT;
    if (this.calledT <= 0) {
      this.state = 'ghost';
      world.fx.push({ t: 'fall', x: this.x, y: this.y });
    }
  }
}

/**
 * The Stilled Stones: while the Fracture is loose in the Grove, a few flagstones hang over
 * the little pond, trembling. When the Rootbound falls the anomalies quiet down and they
 * settle into a path. The state comes from the save (the boss), so a reload agrees with it.
 */
export class SettleSteps extends Prop {
  readonly kind = 'settleSteps';
  readonly tiles: [number, number][];
  settled: boolean;
  /** Seconds since they settled (renderer: the stones drop into place). */
  settleT: number;
  constructor(tiles: [number, number][], settled: boolean) {
    const xs = tiles.map((t) => t[0]);
    const ys = tiles.map((t) => t[1]);
    super(((Math.min(...xs) + Math.max(...xs) + 1) / 2) * TILE, ((Math.min(...ys) + Math.max(...ys) + 1) / 2) * TILE);
    this.tiles = tiles;
    this.hw = ((Math.max(...xs) - Math.min(...xs) + 1) * TILE) / 2;
    this.hh = ((Math.max(...ys) - Math.min(...ys) + 1) * TILE) / 2;
    this.settled = settled;
    this.settleT = settled ? 99 : 0;
  }
  apply(world: World): void {
    for (const [tx, ty] of this.tiles) world.map.setGround(tx, ty, this.settled ? 'r' : '~');
  }
  settle(world: World): void {
    if (this.settled) return;
    this.settled = true;
    this.settleT = 0;
    this.apply(world);
    world.sfx('stoneSlide', this.x, this.y);
  }
  update(world: World): void {
    super.update(world);
    if (this.settled) this.settleT += DT;
  }
}

/** The Sleeping Guardian behind the Rootwood. Pure presentation state; the engine drives it. */
export class Sleeper extends Prop {
  readonly kind = 'sleeper';
  /** 0 asleep … 3 awake. */
  stir = 0;
  /** Seconds into the waking routine (-1 = not waking). */
  wakeT = -1;
  constructor(x: number, y: number) {
    super(x, y);
    this.hw = 30;
    this.hh = 14;
  }
  update(world: World): void {
    super.update(world);
    if (this.wakeT >= 0) {
      this.wakeT += DT;
      if (this.wakeT > 7) {
        this.wakeT = -1;
        this.stir = 0;
      }
    }
  }
}

/**
 * A small world event (a bird taking off, a clock striking, a cat crossing): fires when the
 * player walks in, with a chance and a cooldown drawn from the area's seeded RNG, so a
 * session is reproducible and nothing important ever depends on it.
 */
export class MicroTrigger extends Prop {
  readonly kind = 'micro';
  readonly mid: string;
  readonly chance: number;
  readonly cooldown: number;
  private cool = 0;
  private wasIn = false;
  constructor(x: number, y: number, hw: number, hh: number, mid: string, chance: number, cooldown: number) {
    super(x, y);
    this.hw = hw;
    this.hh = hh;
    this.mid = mid;
    this.chance = chance;
    this.cooldown = cooldown;
  }
  update(world: World): void {
    if (this.cool > 0) this.cool -= DT;
    const p = world.player;
    const inside = p.state !== 'dead' && Math.abs(p.x - this.x) < this.hw && Math.abs(p.y - this.y) < this.hh;
    if (inside && !this.wasIn && this.cool <= 0) {
      this.cool = this.cooldown;
      if (world.rng.next() < this.chance) {
        const v = Math.floor(world.rng.next() * 3);
        world.fx.push({ t: 'micro', id: this.mid, x: this.x, y: this.y, v });
        world.events.push({ t: 'micro', id: this.mid });
      }
    }
    this.wasIn = inside;
  }
}
