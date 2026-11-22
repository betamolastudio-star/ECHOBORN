import { BAL, ECHO_BAL, TICK_RATE } from '../../config/balance.ts';
import type { Actor } from '../Actor.ts';
import { F_BLINK, F_WALK } from '../TileMap.ts';
import type { World } from '../World.ts';
import { ECHOES } from './data.ts';
import { Blast, EmberSeed, Ghost, Phantom, PullTeleport, Wave, setReplayCaster } from './effects.ts';
import {
  AnchorBolt,
  OrbitGroup,
  RecallDisc,
  alive,
  Rewind,
  Tether,
  Zone,
  echoDash,
  lineCells,
  patchCells,
  root,
  spiralCells,
  wallCells,
  yank,
  type Host,
} from './prims.ts';
import type { Recording } from './Recorder.ts';
import type { EchoEvent, EchoId } from './types.ts';

// =====================================================================================
// Infusion responses: data, not code. Each infusion maps the events it hears to one
// primitive. Primitives are implemented once in PRIMS below.
// =====================================================================================

export type Prim =
  | { k: 'blast'; r: number; dmg: number; delay: number }
  | { k: 'wave'; r: number }
  | { k: 'phantom' }
  | { k: 'teleport' }
  | { k: 'patch'; n: number; r: number; life: number }
  | { k: 'spiral' }
  | { k: 'root'; dur: number }
  | { k: 'snare'; r: number; life: number; pull: number }
  | { k: 'core' }
  | { k: 'well' }
  | { k: 'yank' }
  | { k: 'rewind' };

type Responses = Partial<Record<EchoEvent, Prim>>;

const P = ECHO_BAL.payload;
const EMBER_BLAST: Prim = { k: 'blast', r: P.ember.radius, dmg: P.ember.damage, delay: P.ember.delay };
const WAVE: Prim = { k: 'wave', r: P.pulse.radius };
const PATCH: Prim = { k: 'patch', n: P.thorn.cells, r: P.thorn.cellR, life: P.thorn.life };

export const RESPONSES: Record<EchoId, Responses> = {
  ember: { start: EMBER_BLAST, impact: EMBER_BLAST, hit: EMBER_BLAST, end: EMBER_BLAST, tick: { k: 'blast', r: 12, dmg: 1, delay: 0.2 } },
  blink: { impact: { k: 'teleport' }, end: { k: 'teleport' } },
  pulse: { start: WAVE, impact: WAVE, end: WAVE, tick: { k: 'wave', r: 20 } },
  mirror: { start: { k: 'phantom' }, impact: { k: 'phantom' }, end: { k: 'phantom' }, tick: { k: 'phantom' } },
  thorn: { start: PATCH, impact: PATCH, end: PATCH, hit: { k: 'patch', n: 1, r: 9, life: 2.5 }, tick: { k: 'patch', n: 1, r: 8, life: 2 } },
  anchor: {
    impact: { k: 'root', dur: P.anchor.root },
    hit: { k: 'root', dur: P.anchor.root },
    end: { k: 'snare', r: P.anchor.fieldR, life: P.anchor.field, pull: 0 },
    tick: { k: 'snare', r: 16, life: 1.5, pull: 0 },
  },
  orbit: { start: { k: 'core' }, impact: { k: 'core' }, hit: { k: 'core' }, end: { k: 'core' } },
  recall: { hit: { k: 'yank' }, impact: { k: 'yank' }, end: { k: 'rewind' } },
};

/**
 * Per-pair adjustments. Kept deliberately small: most pairs are distinct purely by
 * composition. An override can narrow the events heard, swap a response, or replace
 * the carrier entirely (`cast`).
 */
interface PairOverride {
  accepts?: readonly EchoEvent[];
  responses?: Responses;
  cast?: (world: World, ctx: FusionCtx, s: CastSpec) => void;
}

export const PAIR_OVERRIDES: Record<string, PairOverride> = {
  'thorn>blink': { cast: (w, ctx, s) => castBriarGate(w, ctx, s) },
  'blink>thorn': { accepts: ['start'], responses: { start: { k: 'spiral' } } },
  'recall>ember': { accepts: ['impact', 'end'] },
  'ember>recall': { accepts: ['end'] },
  'anchor>orbit': { accepts: ['impact'], responses: { impact: { k: 'well' } } },
  'recall>orbit': { accepts: ['impact', 'end'] },
  'recall>pulse': { accepts: ['impact', 'end'] },
  'recall>mirror': { accepts: ['impact', 'end'] },
  // Phase 5 balance: the weakest pair in the audit. Wider, longer patches under every enemy
  // the disc cuts, and a spiral of spikes where it lands.
  'recall>thorn': { accepts: ['hit', 'end'], responses: { hit: { k: 'patch', n: 1, r: 12, life: 3 }, end: { k: 'spiral' } } },
};

// =====================================================================================
// FusionCtx: routes one cast's events to its infusion.
// Rules: `end` fires once; other events share maxTriggers; movement infusions fire once.
// =====================================================================================

export interface EventInfo {
  ev: EchoEvent;
  x: number;
  y: number;
  scale: number;
  target?: Actor;
  follow?: Host;
}

export class FusionCtx {
  private used = 0;
  private endUsed = false;
  private moved = false;
  readonly carrier: EchoId | null;
  readonly infusion: EchoId | null;
  readonly power: number;
  /** Where (and toward where) the cast happened: Recall drags things back here. */
  readonly ox: number;
  readonly oy: number;
  readonly angle: number;
  private readonly override: PairOverride | undefined;
  /** Debug/test log of resolved infusion triggers. */
  readonly log: { ev: EchoEvent; x: number; y: number }[] = [];

  constructor(infusion: EchoId | null, power: number, carrier: EchoId | null = null, ox = 0, oy = 0, angle = 0) {
    this.infusion = infusion;
    this.power = power;
    this.carrier = carrier;
    this.ox = ox;
    this.oy = oy;
    this.angle = angle;
    this.override = carrier && infusion ? PAIR_OVERRIDES[`${carrier}>${infusion}`] : undefined;
  }

  emit(world: World, ev: EchoEvent, x: number, y: number, target?: Actor, follow?: Host): void {
    const id = this.infusion;
    if (!id) return;
    const info = ECHOES[id];
    const accepts = this.override?.accepts ?? info.accepts;
    if (!accepts.includes(ev)) return;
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
    const prim = this.override?.responses?.[ev] ?? RESPONSES[id][ev];
    if (!prim) return;
    this.log.push({ ev, x, y });
    runPrim(world, this, prim, { ev, x, y, scale: ev === 'hit' ? 0.85 : 1, target, follow });
  }
}

const targetAlive = alive;

function runPrim(world: World, ctx: FusionCtx, prim: Prim, e: EventInfo): void {
  const power = ctx.power;
  const { x, y, scale, target } = e;
  switch (prim.k) {
    case 'blast':
      world.addEffect(
        new Blast({
          x,
          y,
          delay: prim.delay,
          radius: prim.r * scale,
          dmg: prim.dmg * power * scale,
          knock: P.ember.knock,
          team: 'player',
          tags: ['fire'],
          follow: target ?? null,
          small: true,
          marker: 'ember',
        }),
      );
      return;
    case 'wave':
      world.addEffect(new Wave({ x, y, radius: prim.r * scale, expand: 0.16, dmg: P.pulse.damage * power, knock: P.pulse.knock, team: 'player', reflect: true }));
      return;
    case 'phantom':
      world.addEffect(new Phantom(x, y, power, scale));
      return;
    case 'teleport':
      world.addEffect(new PullTeleport(x, y));
      return;
    case 'patch': {
      const px = targetAlive(target) ? target.x : x;
      const py = targetAlive(target) ? target.y : y;
      world.addEffect(new Zone({ cells: patchCells(px, py, prim.n, prim.r * scale), life: prim.life, dmg: P.thorn.dmg * power, tickEvery: 0.5, slow: true, pull: 0, blocks: false, style: 'thorn' }));
      world.sfx('thornSmall', px, py);
      return;
    }
    case 'spiral':
      world.addEffect(new Zone({ cells: spiralCells(x, y, 11, 32, 6), life: 3, dmg: 1 * power, tickEvery: 0.4, slow: true, pull: 0, blocks: false, style: 'thorn', grow: 0.35 }));
      world.sfx('thorn', x, y);
      return;
    case 'root':
      if (targetAlive(target)) {
        root(target, prim.dur);
        world.addEffect(new Tether(target.x, target.y + 4, target, prim.dur, () => {}));
        world.sfx('chain', target.x, target.y);
      } else {
        runPrim(world, ctx, { k: 'snare', r: P.anchor.fieldR, life: P.anchor.field, pull: 0 }, e);
      }
      return;
    case 'snare':
      world.addEffect(new Zone({ cells: [{ x, y, r: prim.r * scale }], life: prim.life, dmg: 0, tickEvery: 1, slow: true, pull: prim.pull, blocks: false, style: 'snare' }));
      return;
    case 'core':
    case 'well': {
      const host = coreHost(world, e);
      const well = prim.k === 'well';
      world.addEffect(
        new OrbitGroup({
          host: host.fn,
          onPlayer: host.player,
          cores: well ? 2 : 1,
          radius: well ? 16 : P.orbit.radius,
          spin: well ? 3.5 : 6,
          life: well ? 2.8 : P.orbit.life,
          dmg: P.orbit.dmg * power,
          icd: 0.5,
          well: well ? { r: 38, pull: 34 } : undefined,
        }),
      );
      world.sfx('orbitSmall', x, y);
      return;
    }
    case 'yank':
      if (targetAlive(target)) {
        yank(target, ctx.ox, ctx.oy, P.recall.yank);
        world.fx.push({ t: 'rewind', x: target.x, y: target.y });
      }
      return;
    case 'rewind': {
      const carrier = ctx.carrier;
      if (!carrier) return;
      world.fx.push({ t: 'rewindMark', x, y, delay: P.recall.rewindDelay });
      world.addEffect(new Rewind(x, y, P.recall.rewindDelay, () => ECHO_OF[carrier](world, ctx, x, y, power * P.recall.rewindPower)));
      return;
    }
  }
}

/** Where an infusion core orbits: the struck enemy, a followed host (the Mirror double), the player, or the point. */
function coreHost(world: World, e: EventInfo): { fn: Host; player: boolean } {
  if (targetAlive(e.target)) {
    const t = e.target;
    let last = { x: t.x, y: t.y };
    return {
      player: false,
      fn: () => {
        if (targetAlive(t)) last = { x: t.x, y: t.y };
        return last;
      },
    };
  }
  if (e.follow) {
    const f = e.follow;
    let last = { x: e.x, y: e.y };
    return {
      player: false,
      fn: () => {
        const p = f();
        if (p) last = { x: p.x, y: p.y };
        return last;
      },
    };
  }
  const p = world.player;
  if (Math.hypot(p.x - e.x, p.y - e.y) < 12) return { player: true, fn: () => (p.state === 'dead' ? null : p) };
  const pt = { x: e.x, y: e.y };
  return { player: false, fn: () => pt };
}

// =====================================================================================
// "Echo of" a power: what Recall re-performs where a power ended.
// =====================================================================================

type EchoOf = (world: World, ctx: FusionCtx, x: number, y: number, power: number) => void;

export const ECHO_OF: Record<EchoId, EchoOf> = {
  ember: (w, _c, x, y, p) => w.addEffect(new Blast({ x, y, delay: 0, radius: 24, dmg: ECHO_BAL.ember.damage * p, knock: 120, team: 'player', tags: ['fire'] })),
  blink: (w, c, x, y, p) => {
    echoDash(w, x, y, c.ox, c.oy, 1.2 * p);
    w.sfx('blink', x, y);
  },
  pulse: (w, _c, x, y, p) => w.addEffect(new Wave({ x, y, radius: 36, expand: 0.2, dmg: ECHO_BAL.pulse.damage * p, knock: ECHO_BAL.pulse.knock, team: 'player', reflect: true })),
  mirror: (w, _c, x, y, p) => w.addEffect(new Phantom(x, y, p, 1.2)),
  thorn: (w, c, x, y, p) => {
    const T = ECHO_BAL.thorn;
    w.addEffect(new Zone({ cells: wallCells(x, y, c.angle, T.cells, T.spacing, T.cellR), life: T.life * 0.75, dmg: T.dmg * p, tickEvery: T.tickEvery, slow: false, pull: 0, blocks: true, style: 'thorn' }));
    w.sfx('thorn', x, y);
  },
  anchor: (w, _c, x, y) => {
    w.addEffect(new Zone({ cells: [{ x, y, r: 30 }], life: 2, dmg: 0, tickEvery: 1, slow: true, pull: 20, blocks: false, style: 'snare' }));
    for (const e of w.enemies) if (!e.dead && e.active && Math.hypot(e.x - x, e.y - y) < 30) root(e, 0.6);
    w.sfx('chain', x, y);
  },
  orbit: (w, _c, x, y, p) => {
    const pt = { x, y };
    w.addEffect(new OrbitGroup({ host: () => pt, onPlayer: false, cores: 2, radius: 16, spin: 6, life: 2.5, dmg: ECHO_BAL.orbit.dmg * p, icd: 0.5 }));
  },
  recall: () => {},
};

// =====================================================================================
// Carriers
// =====================================================================================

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

type Carrier = (world: World, ctx: FusionCtx, s: CastSpec) => void;

export const CARRIERS: Record<EchoId, Carrier> = {
  ember: (w, ctx, s) => castEmber(w, ctx, s.x, s.y, s.tx, s.ty, s.power),
  blink: (w, ctx, s) => castBlink(w, ctx, s.angle, s.power),
  pulse: (w, ctx, s) => castPulse(w, ctx, s.x, s.y, s.power),
  mirror: (w, ctx, s) => castMirror(w, ctx, s.power),
  thorn: (w, ctx, s) => castThorn(w, ctx, s),
  anchor: (w, ctx, s) => castAnchor(w, ctx, s),
  orbit: (w, ctx, s) => castOrbit(w, ctx, s),
  recall: (w, ctx, s) => castRecall(w, ctx, s),
};

/** Entry point: runs the carrier (or a pair override) and wires its events to the infusion. */
export function castEcho(world: World, s: CastSpec): FusionCtx {
  const ctx = new FusionCtx(s.infusion, s.power, s.carrier, s.x, s.y, s.angle);
  const override = s.infusion ? PAIR_OVERRIDES[`${s.carrier}>${s.infusion}`] : undefined;
  if (override?.cast) override.cast(world, ctx, s);
  else CARRIERS[s.carrier](world, ctx, s);
  return ctx;
}

/** Clamps an aim point to `range` from the caster and pulls it out of walls. */
function landingPoint(world: World, x: number, y: number, tx: number, ty: number, range: number, min: number, minLen = min): { x: number; y: number } {
  let dx = tx - x;
  let dy = ty - y;
  const d = Math.hypot(dx, dy);
  if (d > range) {
    dx = (dx / d) * range;
    dy = (dy / d) * range;
  }
  if (d < min) {
    const a = Math.atan2(dy || 1, dx);
    dx = Math.cos(a) * minLen;
    dy = Math.sin(a) * minLen;
  }
  let lx = x + dx;
  let ly = y + dy;
  for (let k = 1; k >= 0 && !world.isFree(lx, ly, 2); k -= 0.1) {
    lx = x + dx * k;
    ly = y + dy * k;
  }
  return { x: lx, y: ly };
}

function castEmber(world: World, ctx: FusionCtx, x: number, y: number, tx: number, ty: number, power: number): void {
  // aimed at its own feet, Ember throws a short distance forward instead
  const l = landingPoint(world, x, y, tx, ty, ECHO_BAL.ember.throwRange, 12, 24);
  world.addEffect(new EmberSeed(x, y - 6, l.x, l.y, power, ctx));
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
  if (len > 12) world.onResidue?.('rift', x0, y0, dest.x, dest.y);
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

function castThorn(world: World, ctx: FusionCtx, s: CastSpec): void {
  const T = ECHO_BAL.thorn;
  const l = landingPoint(world, s.x, s.y, s.tx, s.ty, T.range, 22);
  const angle = Math.atan2(l.y - s.y, l.x - s.x);
  world.addEffect(
    new Zone({
      cells: wallCells(l.x, l.y, angle, T.cells, T.spacing, T.cellR),
      life: T.life,
      dmg: T.dmg * s.power,
      tickEvery: T.tickEvery,
      slow: false,
      pull: 0,
      blocks: true,
      style: 'thorn',
      onFirstHit: (a) => ctx.emit(world, 'hit', a.x, a.y, a),
      tickPeriod: 1,
      onTick: (x, y) => ctx.emit(world, 'tick', x, y),
      onEnd: (x, y) => ctx.emit(world, 'end', x, y),
    }),
  );
  ctx.emit(world, 'start', l.x, l.y);
  world.sfx('thorn', l.x, l.y);
  world.shake(1.5, 0.1);
}

/** Thorn first, Blink second: a corridor of spikes along the aim that you dash straight through. */
function castBriarGate(world: World, ctx: FusionCtx, s: CastSpec): void {
  const p = world.player;
  const a = s.angle;
  const len = 64;
  const px = -Math.sin(a) * 11;
  const py = Math.cos(a) * 11;
  const x0 = p.x + Math.cos(a) * 6;
  const y0 = p.y + Math.sin(a) * 6;
  const x1 = p.x + Math.cos(a) * len;
  const y1 = p.y + Math.sin(a) * len;
  const cells = [...lineCells(x0 + px, y0 + py, x1 + px, y1 + py, 7, 5), ...lineCells(x0 - px, y0 - py, x1 - px, y1 - py, 7, 5)];
  world.addEffect(new Zone({ cells, life: 3.5, dmg: ECHO_BAL.thorn.dmg * s.power, tickEvery: 0.4, slow: true, pull: 0, blocks: true, style: 'thorn', onFirstHit: (e) => ctx.emit(world, 'hit', e.x, e.y, e) }));
  const dest = blinkDestination(world, p.x, p.y, a, len + 2, p.r);
  const from = { x: p.x, y: p.y };
  // the dash cuts through anything inside the corridor
  echoDash(world, from.x, from.y, dest.x, dest.y, ECHO_BAL.blink.passDamage * s.power);
  p.x = p.px = dest.x;
  p.y = p.py = dest.y;
  p.iframes = Math.max(p.iframes, 0.2);
  world.fx.push({ t: 'blink', x0: from.x, y0: from.y, x1: dest.x, y1: dest.y });
  world.sfx('thorn', from.x, from.y);
  world.sfx('blink', dest.x, dest.y);
}

function castAnchor(world: World, ctx: FusionCtx, s: CastSpec): void {
  const A = ECHO_BAL.anchor;
  world.addEffect(
    new AnchorBolt(s.x, s.y, s.angle, A.range, (b) => {
      if (b.target) {
        const t = b.target;
        // events first, so a Recall infusion can still reel the target before the root bites
        ctx.emit(world, 'impact', t.x, t.y, t);
        world.applyHit(t, { dmg: 0.5 * s.power, team: 'player', sx: s.x, sy: s.y, knock: 0, tags: ['anchor'] });
        ctx.emit(world, 'hit', t.x, t.y, t);
        root(t, A.root);
        world.addEffect(new Tether(t.x, t.y + 4, t, A.root, (x, y) => ctx.emit(world, 'end', x, y, t)));
      } else if (b.prop) {
        b.prop.onAnchor(world, A.hold);
        ctx.emit(world, 'impact', b.x, b.y);
        world.addEffect(new Tether(b.x, b.y, null, A.hold, (x, y) => ctx.emit(world, 'end', x, y)));
      } else {
        // a stake in the ground: a snare that slows anything crossing it
        world.addEffect(new Zone({ cells: [{ x: b.x, y: b.y, r: A.stakeR }], life: A.stake, dmg: 0, tickEvery: 1, slow: true, pull: 0, blocks: false, style: 'snare', onEnd: (x, y) => ctx.emit(world, 'end', x, y) }));
        ctx.emit(world, 'impact', b.x, b.y);
      }
      world.sfx('chain', b.x, b.y);
    }),
  );
  world.sfx('chainThrow', s.x, s.y);
}

function castOrbit(world: World, ctx: FusionCtx, s: CastSpec): void {
  const O = ECHO_BAL.orbit;
  const p = world.player;
  world.addEffect(
    new OrbitGroup(
      {
        host: () => (p.state === 'dead' ? null : p),
        onPlayer: true,
        cores: O.cores,
        radius: O.radius,
        spin: O.spin,
        life: O.life,
        dmg: O.dmg * s.power,
        icd: O.icd,
        onImpact: (x, y, t) => ctx.emit(world, 'impact', x, y, t),
        onHit: (a) => ctx.emit(world, 'hit', a.x, a.y, a),
        tickPeriod: 1.25,
        onTick: (x, y) => ctx.emit(world, 'tick', x, y),
        onEnd: (x, y) => ctx.emit(world, 'end', x, y),
      },
      s.angle,
    ),
  );
  ctx.emit(world, 'start', p.x, p.y);
  world.sfx('orbit', p.x, p.y);
}

function castRecall(world: World, ctx: FusionCtx, s: CastSpec): void {
  const R = ECHO_BAL.recall;
  const range = Math.min(R.range, Math.max(36, Math.hypot(s.tx - s.x, s.ty - s.y)));
  ctx.emit(world, 'start', s.x, s.y);
  world.addEffect(
    new RecallDisc(s.x, s.y - 6, s.angle, range, s.power, {
      onHit: (a) => ctx.emit(world, 'hit', a.x, a.y, a),
      onImpact: (x, y) => ctx.emit(world, 'impact', x, y + 6),
      onEnd: (x, y) => ctx.emit(world, 'end', x, y + 6),
    }),
  );
  world.sfx('discThrow', s.x, s.y);
}

// Replayed casts inside a Mirror recording: carrier only, reduced power.
setReplayCaster((world, carrier, x, y, tx, ty, angle, power) => {
  const spec: CastSpec = { carrier, infusion: null, x, y, angle, tx, ty, power, replay: true };
  CARRIERS[carrier](world, new FusionCtx(null, power, carrier, x, y, angle), spec);
});
