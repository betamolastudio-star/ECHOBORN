import { BAL, ECHO_BAL, TICK_RATE } from '../../config/balance.ts';
import type { Actor } from '../Actor.ts';
import { F_BLINK, F_WALK } from '../TileMap.ts';
import type { World } from '../World.ts';
import { ECHOES } from './data.ts';
import { Blast, EmberSeed, Ghost, Phantom, PullTeleport, Wave, setReplayCaster } from './effects.ts';
import type { Recording } from './Recorder.ts';
import type { EchoEvent, EchoId } from './types.ts';

/**
 * Routes the events of one cast's carrier to its infusion, enforcing the rules in
 * the GDD: `end` always fires once; other events share `maxTriggers`; movement
 * infusions fire at most once.
 */
export class FusionCtx {
  private used = 0;
  private endUsed = false;
  private moved = false;
  readonly infusion: EchoId | null;
  readonly power: number;
  /** Debug/test log of resolved infusion triggers. */
  readonly log: { ev: EchoEvent; x: number; y: number }[] = [];

  constructor(infusion: EchoId | null, power: number) {
    this.infusion = infusion;
    this.power = power;
  }

  emit(world: World, ev: EchoEvent, x: number, y: number, target?: Actor): void {
    const id = this.infusion;
    if (!id) return;
    const info = ECHOES[id];
    if (!info.accepts.includes(ev)) return;
    if (ev === 'end') {
      if (this.endUsed) return;
      this.endUsed = true;
    } else {
      if (this.used >= info.maxTriggers) return;
      this.used++;
    }
    if (info.movement) {
      if (this.moved) return;
      this.moved = true;
    }
    this.log.push({ ev, x, y });
    applyInfusion(world, id, x, y, this.power, ev === 'hit' ? 0.85 : 1, target);
  }
}

function applyInfusion(world: World, id: EchoId, x: number, y: number, power: number, scale: number, target?: Actor): void {
  const P = ECHO_BAL.payload;
  switch (id) {
    case 'ember':
      world.addEffect(
        new Blast({
          x,
          y,
          delay: P.ember.delay,
          radius: P.ember.radius * scale,
          dmg: P.ember.damage * power * scale,
          knock: P.ember.knock,
          team: 'player',
          tags: ['fire'],
          follow: target ?? null,
          small: true,
          marker: 'ember',
        }),
      );
      break;
    case 'pulse':
      world.addEffect(
        new Wave({ x, y, radius: P.pulse.radius * scale, expand: 0.16, dmg: P.pulse.damage * power, knock: P.pulse.knock, team: 'player', reflect: true }),
      );
      break;
    case 'mirror':
      world.addEffect(new Phantom(x, y, power, scale));
      break;
    case 'blink':
      world.addEffect(new PullTeleport(x, y));
      break;
  }
}

export interface CastSpec {
  carrier: EchoId;
  infusion: EchoId | null;
  x: number;
  y: number;
  angle: number;
  tx: number;
  ty: number;
  power: number;
  replay: boolean;
}

/** Entry point: runs the carrier and wires its events to the infusion. */
export function castEcho(world: World, s: CastSpec): FusionCtx {
  const ctx = new FusionCtx(s.infusion, s.power);
  switch (s.carrier) {
    case 'ember':
      castEmber(world, ctx, s.x, s.y, s.tx, s.ty, s.power);
      break;
    case 'pulse':
      castPulse(world, ctx, s.x, s.y, s.power);
      break;
    case 'blink':
      castBlink(world, ctx, s.angle, s.power);
      break;
    case 'mirror':
      castMirror(world, ctx, s.power);
      break;
  }
  return ctx;
}

function castEmber(world: World, ctx: FusionCtx, x: number, y: number, tx: number, ty: number, power: number): void {
  const b = ECHO_BAL.ember;
  let dx = tx - x;
  let dy = ty - y;
  const d = Math.hypot(dx, dy);
  if (d > b.throwRange) {
    dx = (dx / d) * b.throwRange;
    dy = (dy / d) * b.throwRange;
  }
  if (d < 12) {
    // too close to the body: throw a short distance forward instead
    const a = Math.atan2(dy || 1, dx);
    dx = Math.cos(a) * 24;
    dy = Math.sin(a) * 24;
  }
  // the seed is lobbed, so it flies over obstacles, but it can't land inside a wall
  let lx = x + dx;
  let ly = y + dy;
  for (let k = 1; k >= 0 && !world.isFree(lx, ly, 2); k -= 0.1) {
    lx = x + dx * k;
    ly = y + dy * k;
  }
  world.addEffect(new EmberSeed(x, y - 6, lx, ly, power, ctx));
  world.sfx('emberThrow', x, y);
}

function castPulse(world: World, ctx: FusionCtx, x: number, y: number, power: number): void {
  const b = ECHO_BAL.pulse;
  world.addEffect(
    new Wave({
      x,
      y,
      radius: b.radius * (0.7 + 0.3 * power),
      expand: b.expand,
      dmg: b.damage * power,
      knock: b.knock,
      team: 'player',
      reflect: true,
      onHit: (a, first) => {
        if (first) ctx.emit(world, 'impact', a.x, a.y, a);
        ctx.emit(world, 'hit', a.x, a.y, a);
      },
      onDone: () => ctx.emit(world, 'end', x, y),
    }),
  );
  world.shake(2, 0.12);
}

/** Computes where a blink from (x,y) along `angle` lands. Gaps (F_BLINK) can be crossed, walls cannot. */
export function blinkDestination(world: World, x: number, y: number, angle: number, range: number, hs: number): { x: number; y: number } {
  const cx = Math.cos(angle);
  const cy = Math.sin(angle);
  let best = { x, y };
  for (let d = 2; d <= range; d += 2) {
    const px = x + cx * d;
    const py = y + cy * d;
    const solidWall = world.map.boxHits(px, py, hs - 1, F_WALK) && !onlyGaps(world, px, py, hs - 1);
    if (solidWall || !world.isFree(px, py, hs - 1, 0)) break; // tiles that aren't gaps, or solid props, stop the blink
    if (world.isFree(px, py, hs)) best = { x: px, y: py };
  }
  return best;
}

/** True if every walk-blocking tile under the box is a crossable gap. */
function onlyGaps(world: World, x: number, y: number, hs: number): boolean {
  const T = 16;
  const x0 = Math.floor((x - hs) / T);
  const x1 = Math.floor((x + hs - 0.001) / T);
  const y0 = Math.floor((y - hs) / T);
  const y1 = Math.floor((y + hs - 0.001) / T);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const f = world.map.flagsAt(tx, ty);
      if (f & F_WALK && !(f & F_BLINK)) return false;
    }
  }
  return true;
}

function castBlink(world: World, ctx: FusionCtx, angle: number, power: number): void {
  const p = world.player;
  const b = ECHO_BAL.blink;
  const x0 = p.x;
  const y0 = p.y;
  ctx.emit(world, 'start', x0, y0);
  const dest = blinkDestination(world, x0, y0, angle, b.range, p.r);
  // damage enemies crossed on the way
  const len = Math.hypot(dest.x - x0, dest.y - y0);
  if (len > 1) {
    const already = new Set<number>();
    const n = Math.ceil(len / 6);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      world.areaHit(x0 + (dest.x - x0) * t, y0 + (dest.y - y0) * t, 5, { dmg: b.passDamage * power, team: 'player', sx: x0, sy: y0, knock: 60, tags: ['blink'] }, (a) => ctx.emit(world, 'hit', a.x, a.y, a), already);
    }
  }
  p.x = p.px = dest.x;
  p.y = p.py = dest.y;
  p.iframes = Math.max(p.iframes, b.iframes);
  world.fx.push({ t: 'blink', x0, y0, x1: dest.x, y1: dest.y });
  world.sfx('blink', dest.x, dest.y);
  ctx.emit(world, 'end', dest.x, dest.y);
}

function castMirror(world: World, ctx: FusionCtx, power: number): void {
  let rec: Recording = world.recorder.snapshot();
  if (rec.seconds < BAL.recording.minLength) {
    // Not enough history yet: the double appears at your side and strikes once.
    const p = world.player;
    const frames = Array.from({ length: Math.round(TICK_RATE * 0.5) }, () => ({ x: p.x, y: p.y, facing: p.facing, pose: 'idle' }));
    rec = { frames, actions: [{ tick: 3, kind: 'slash', angle: p.aimAngle, step: 2 }], seconds: 0.5 };
  }
  world.addEffect(new Ghost(rec, ctx, power));
  world.sfx('mirror');
}

// Replayed casts inside a Mirror recording: carrier only, reduced power.
setReplayCaster((world, carrier, x, y, tx, ty, power) => {
  const ctx = new FusionCtx(null, power);
  if (carrier === 'ember') castEmber(world, ctx, x, y, tx, ty, power);
  else castPulse(world, ctx, x, y, power);
});
