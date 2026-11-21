import { DT } from '../config/balance.ts';
import { Effect, Ghost, Wave } from './echo/effects.ts';
import { AnchorBolt, RecallDisc } from './echo/prims.ts';
import type { Enemy } from './enemies.ts';
import { Prop } from './props.ts';
import type { World } from './World.ts';

/**
 * Echo Residue: some casts leave a visible trace in the world for a few seconds.
 *
 * | Residue | Left by                       | On its own                                        |
 * |---------|-------------------------------|---------------------------------------------------|
 * | rift    | Blink (departure point)       | stepping in warps you to the arrival point        |
 * | cinder  | Ember impact, Glass Step dodge| burns enemies standing in it                       |
 * | node    | Mirror (where the double ends)| your next cast made inside it is 30% stronger      |
 *
 * Interactions (the reason the system exists): a Pulse wave destabilises a residue
 * into a burst; an Anchor chain fixes it in place for 12 s (fixed residues press
 * residue sockets); a Recall disc carries it back to you; a Mirror double walking
 * through one re-triggers it. Enemies use rifts too, and Echo Wardens eat residues.
 *
 * Residues live only in the post-Crossing content (Refuge, expeditions, the Stacks),
 * are deterministic sim effects, are capped (4, or 6 with Residue Weaver; the oldest
 * fades first) and are never saved: a scene change clears them.
 */
export type ResidueKind = 'rift' | 'cinder' | 'node';

export const RESIDUE = {
  life: 5,
  fixedLife: 12,
  radius: { rift: 7, cinder: 14, node: 12 } as Record<ResidueKind, number>,
  burst: { radius: 28, dmg: 2 },
  cinderTick: 0.5,
  nodePower: 1.3,
};

export class Residue extends Effect {
  readonly kind = 'residue';
  readonly type: ResidueKind;
  /** The rift's other end (Blink's arrival point). */
  x2: number;
  y2: number;
  life: number;
  fixed = false;
  /** Carried by a Recall disc. */
  carrier: RecallDisc | null = null;
  private tickT = 0;
  private cooldown = new Map<number, number>();
  private ghostTouched = new Set<number>();
  private readonly lifeMul: number;

  constructor(type: ResidueKind, x: number, y: number, lifeMul = 1, x2 = x, y2 = y) {
    super();
    this.type = type;
    this.x = x;
    this.y = y;
    this.x2 = x2;
    this.y2 = y2;
    this.lifeMul = lifeMul;
    this.life = RESIDUE.life * lifeMul;
  }

  get radius(): number {
    return RESIDUE.radius[this.type];
  }

  /** 0..1 remaining, for the renderer. */
  get remaining(): number {
    return Math.max(0, this.life / ((this.fixed ? RESIDUE.fixedLife : RESIDUE.life) * this.lifeMul));
  }

  update(world: World): void {
    this.t += DT;
    if (this.carrier) {
      // riding a Recall disc: dropped at the player's feet when the disc comes home
      if (this.carrier.dead) {
        this.x = world.player.x;
        this.y = world.player.y;
        this.carrier = null;
        world.fx.push({ t: 'residue', x: this.x, y: this.y, kind: this.type, ev: 'drop' });
      } else {
        this.x = this.carrier.x;
        this.y = this.carrier.y;
        return;
      }
    }
    this.life -= DT;
    if (this.life <= 0) {
      this.dead = true;
      return;
    }
    for (const [id, t] of this.cooldown) if (t - DT <= 0) this.cooldown.delete(id);
    else this.cooldown.set(id, t - DT);

    // reactions to the player's other powers
    for (const e of world.effects) {
      if (e === this || e.dead) continue;
      const d = Math.hypot(e.x - this.x, e.y - this.y);
      if (e instanceof Wave && e.o.team === 'player' && d < e.radius + this.radius) return this.burst(world, 1);
      if (e instanceof AnchorBolt && d < this.radius + 4 && !this.fixed) this.fix(world);
      if (e instanceof RecallDisc && e.phase !== 'out' && d < this.radius + 4 && !this.fixed) {
        this.carrier = e;
        world.fx.push({ t: 'residue', x: this.x, y: this.y, kind: this.type, ev: 'carry' });
        return;
      }
      if (e instanceof Ghost && d < this.radius && !this.ghostTouched.has(e.id)) {
        this.ghostTouched.add(e.id);
        this.echoBurst(world, 0.5);
      }
    }

    // what it does on its own
    if (this.type === 'rift') this.stepRift(world);
    else if (this.type === 'cinder') this.stepCinder(world);

    // Echo Wardens feed on residue
    for (const en of world.enemies) {
      if (en.dead || !en.active || en.kind !== 'warden') continue;
      if (Math.hypot(en.x - this.x, en.y - this.y) < this.radius + en.r) {
        (en as Enemy & { absorbResidue?: (w: World) => void }).absorbResidue?.(world);
        world.fx.push({ t: 'residue', x: this.x, y: this.y, kind: this.type, ev: 'eaten' });
        this.dead = true;
        return;
      }
    }
  }

  private stepRift(world: World): void {
    const warp = (a: { id: number; x: number; y: number; px: number; py: number; r: number }, team: 'player' | 'enemy') => {
      if (this.cooldown.has(a.id)) return;
      const nearA = Math.hypot(a.x - this.x, a.y - this.y) < this.radius;
      const nearB = Math.hypot(a.x - this.x2, a.y - this.y2) < this.radius;
      if (!nearA && !nearB) return;
      const tx = nearA ? this.x2 : this.x;
      const ty = nearA ? this.y2 : this.y;
      if (!world.isFree(tx, ty, a.r)) return;
      world.fx.push({ t: 'blink', x0: a.x, y0: a.y, x1: tx, y1: ty });
      a.x = a.px = tx;
      a.y = a.py = ty;
      this.cooldown.set(a.id, 0.8);
      world.sfx(team === 'player' ? 'blink' : 'rift', tx, ty);
    };
    const p = world.player;
    if (p.state !== 'dead' && p.state !== 'dodge') warp(p, 'player');
    for (const en of world.enemies) if (en.active && !en.dead && !en.passive && !en.boss) warp(en, 'enemy');
  }

  private stepCinder(world: World): void {
    this.tickT -= DT;
    if (this.tickT > 0) return;
    this.tickT = RESIDUE.cinderTick;
    world.areaHit(this.x, this.y, this.radius, { dmg: 0.5, team: 'player', sx: this.x, sy: this.y, knock: 0, tags: ['fire'] });
  }

  /** Anchor: fixed in place for longer; fixed residues press residue sockets. */
  fix(world: World): void {
    this.fixed = true;
    this.life = RESIDUE.fixedLife * this.lifeMul;
    world.fx.push({ t: 'residue', x: this.x, y: this.y, kind: this.type, ev: 'fix' });
    world.sfx('chain', this.x, this.y);
  }

  /** Pulse: the trace collapses into a burst (cinder burns, rift pulls, node refills resonance). */
  burst(world: World, k: number): void {
    if (this.dead) return;
    this.dead = true;
    this.echoBurst(world, k);
    if (this.type === 'node') world.player.resonance = Math.min(world.player.resMax, world.player.resonance + 25);
  }

  private echoBurst(world: World, k: number): void {
    const tags = this.type === 'cinder' ? ['fire', 'residue'] : ['residue'];
    world.areaHit(this.x, this.y, RESIDUE.burst.radius, { dmg: RESIDUE.burst.dmg * k, team: 'player', sx: this.x, sy: this.y, knock: this.type === 'rift' ? -120 : 120, tags });
    for (const pr of world.props) if (pr instanceof CrackedWall && Math.hypot(pr.x - this.x, pr.y - this.y) < RESIDUE.burst.radius + 8) pr.shatter(world);
    world.fx.push({ t: 'residue', x: this.x, y: this.y, kind: this.type, ev: 'burst' });
    world.sfx('pulse', this.x, this.y);
    world.shake(2, 0.15);
  }
}

/** Turns residue on for a world (post-Crossing areas). Uses the player's run modifiers for life and cap. */
export function enableResidue(world: World): void {
  world.onResidue = (kind, x, y, x2, y2) => {
    const ms = world.player.ms;
    const live = world.effects.filter((e): e is Residue => e instanceof Residue && !e.dead);
    while (live.length >= ms.residueMax) {
      const oldest = live.shift()!;
      oldest.dead = true;
    }
    world.effects.push(new Residue(kind, x, y, ms.residueLifeMul, x2 ?? x, y2 ?? y));
    world.fx.push({ t: 'residue', x, y, kind, ev: 'spawn' });
    world.events.push({ t: 'residueLeft', kind });
  };
}

/** Cast power bonus when the player stands in a node (consumes it). */
export function nodeBonus(world: World): number {
  for (const e of world.effects) {
    if (e instanceof Residue && !e.dead && e.type === 'node' && !e.carrier && Math.hypot(e.x - world.player.x, e.y - world.player.y) < e.radius) {
      e.dead = true;
      world.fx.push({ t: 'residue', x: e.x, y: e.y, kind: 'node', ev: 'burst' });
      return RESIDUE.nodePower;
    }
  }
  return 1;
}

/** A socket pressed while a fixed residue rests on it (expedition puzzles). */
export class ResidueSocket extends Prop {
  readonly kind = 'residueSocket';
  readonly group: string;
  pressed = false;
  constructor(x: number, y: number, group: string) {
    super(x, y);
    this.group = group;
  }
  update(world: World): void {
    super.update(world);
    const was = this.pressed;
    this.pressed = world.effects.some((e) => e instanceof Residue && !e.dead && e.fixed && !e.carrier && Math.hypot(e.x - this.x, e.y - this.y) < 12);
    if (this.pressed !== was) world.sfx(this.pressed ? 'plateOn' : 'plateOff', this.x, this.y);
  }
}

/** Opens its gates for good when every socket of the group is pressed at once. */
export class ResidueLock extends Prop {
  readonly kind = 'residueLock';
  readonly group: string;
  solved = false;
  constructor(group: string) {
    super(0, 0);
    this.group = group;
    this.hw = this.hh = 0;
  }
  update(world: World): void {
    if (this.solved) return;
    const s = world.props.filter((p): p is ResidueSocket => p instanceof ResidueSocket && p.group === this.group);
    if (s.length && s.every((p) => p.pressed)) {
      this.solved = true;
      world.events.push({ t: 'puzzleSolved', id: this.group });
      world.sfx('solve');
    }
  }
}

/** A cracked wall hiding an alcove: a residue burst or a Pulse wave breaks it. */
export class CrackedWall extends Prop {
  readonly kind = 'crackedWall';
  broken = false;
  constructor(x: number, y: number) {
    super(x, y);
    this.solid = true;
  }
  onHit(world: World, hit: { tags?: readonly string[] }): void {
    if (hit.tags?.includes('push') || hit.tags?.includes('residue')) this.shatter(world);
  }
  shatter(world: World): void {
    if (this.broken) return;
    this.broken = true;
    this.solid = false;
    this.removed = true;
    world.fx.push({ t: 'death', x: this.x, y: this.y, kind: 'wall' });
    world.sfx('thud', this.x, this.y);
    world.events.push({ t: 'secretFound' });
  }
}
