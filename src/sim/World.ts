import { DT, TICK_RATE } from '../config/balance.ts';
import { angleDiff, dist2, Rng } from '../core/math.ts';
import type { Actor, Hit } from './Actor.ts';
import { ECHO_BAL } from '../config/balance.ts';
import type { Effect } from './echo/effects.ts';
import { Zone, OrbitGroup } from './echo/prims.ts';
import { Recorder } from './echo/Recorder.ts';
import type { Enemy } from './enemies.ts';
import type { InputState } from './input.ts';
import { Player } from './Player.ts';
import type { Pickup, Prop } from './props.ts';
import { F_SHOT, F_WALK, type TileMap } from './TileMap.ts';
import type { EchoId } from './echo/types.ts';
import type { UpgradeId } from './upgrades.ts';

/** Visual/audio events for the presentation layer. Drained every rendered frame. */
export type Fx =
  | { t: 'slash'; x: number; y: number; angle: number; step: number; ghost?: boolean }
  | { t: 'hit'; x: number; y: number; dmg: number; heavy?: boolean; player?: boolean }
  | { t: 'burst'; x: number; y: number; r: number; small?: boolean }
  | { t: 'wave'; x: number; y: number; r: number }
  | { t: 'blink'; x0: number; y0: number; x1: number; y1: number }
  | { t: 'phantom'; x: number; y: number }
  | { t: 'dodge'; x: number; y: number }
  | { t: 'spawn'; x: number; y: number }
  | { t: 'death'; x: number; y: number; kind: string }
  | { t: 'pickup'; x: number; y: number; color: string }
  | { t: 'cast'; x: number; y: number; color: string }
  | { t: 'telegraph'; x: number; y: number }
  | { t: 'burn'; x: number; y: number }
  | { t: 'thud'; x: number; y: number }
  | { t: 'tink'; x: number; y: number }
  | { t: 'gate'; x: number; y: number; open: boolean }
  | { t: 'plate'; x: number; y: number; on: boolean }
  | { t: 'heal'; x: number; y: number }
  | { t: 'rift'; x: number; y: number }
  | { t: 'rewind'; x: number; y: number }
  | { t: 'rewindMark'; x: number; y: number; delay: number }
  | { t: 'dash'; x0: number; y0: number; x1: number; y1: number }
  | { t: 'beam'; x0: number; y0: number; x1: number; y1: number }
  | { t: 'attune'; x: number; y: number; cat: string }
  | { t: 'roots'; x: number; y: number; r: number }
  | { t: 'fall'; x: number; y: number }
  | { t: 'bossIntro'; name: string }
  | { t: 'upgrade'; x: number; y: number }
  | { t: 'erasure'; x: number; y: number }
  | { t: 'residue'; x: number; y: number; kind: string; ev: 'spawn' | 'fix' | 'burst' | 'carry' | 'drop' | 'eaten' }
  | { t: 'shake'; amount: number; dur: number }
  /** A Phase 7 micro event (bird, clock, cat...): drawn by the renderer. */
  | { t: 'micro'; id: string; x: number; y: number; v: number }
  | { t: 'sfx'; id: string; x?: number; y?: number };

/** Gameplay events for the game layer (UI, progression, save, telemetry). */
export type GameEvent =
  | { t: 'echoGained'; id: EchoId; x: number; y: number }
  | { t: 'echoOverflow'; id: EchoId }
  | { t: 'enemyKilled'; kind: string; elite?: boolean; fusions?: number }
  | { t: 'playerHurt' }
  | { t: 'playerDied' }
  | { t: 'attack' }
  | { t: 'cast'; carrier: EchoId; infusion: EchoId | null }
  | { t: 'castFailed'; reason: 'resonance' | 'cooldown' | 'empty' }
  | { t: 'checkpoint'; id: string; x: number; y: number }
  | { t: 'puzzleSolved'; id: string }
  | { t: 'hint'; text: string }
  | { t: 'encounterStart'; id: string }
  | { t: 'encounterClear'; id: string }
  | { t: 'bossPhase'; id: string }
  | { t: 'bossDefeated'; id: string }
  | { t: 'upgradeGained'; id: UpgradeId }
  | { t: 'areaExit'; to: string }
  /** A Refuge station (Forge, Expedition Table, Archive, Heart Crystal, the Archivist's gate). */
  | { t: 'station'; id: string }
  | { t: 'talk'; id: string }
  /** An Echo Memory crystal was touched. */
  | { t: 'memory'; id: string }
  | { t: 'secretFound' }
  | { t: 'fragment' }
  | { t: 'archivistRec' }
  | { t: 'archivistBacklash' }
  | { t: 'runExit' }
  | { t: 'residueLeft'; kind: string }
  /** Phase 7: a secret prop was used (curio, relic, tripwire, echo touch). See src/secrets/engine.ts. */
  | { t: 'secret'; kind: 'curio' | 'relic' | 'zone' | 'echo'; id: string; tag?: string; src?: string }
  | { t: 'micro'; id: string };

export class World {
  tick = 0;
  readonly rng: Rng;
  readonly map: TileMap;
  readonly player: Player;
  readonly recorder = new Recorder();
  enemies: Enemy[] = [];
  effects: Effect[] = [];
  props: Prop[] = [];
  pickups: Pickup[] = [];
  fx: Fx[] = [];
  events: GameEvent[] = [];
  hitstop = 0;
  /** Set by the game layer before each tick. */
  input!: InputState;
  /** Optional scripted hook run every tick (encounters, hints). */
  script: ((w: World) => void) | null = null;
  /**
   * Echo Residue hook (see residue.ts). Null in areas without residue (the Grove and the
   * Crossing keep their Phase 3 rules); installed by enableResidue().
   */
  /** The last fusion cast and when (the "Twofold" challenge counts fusions per elite). */
  lastFusion: { id: string; t: number } | null = null;
  /** The fusion whose effect is resolving right now (set while casting and while that cast's
   *  effects update): lets an elite know which fusions really touched it. */
  hitSrc: string | null = null;
  onResidue: ((kind: 'rift' | 'cinder' | 'node', x: number, y: number, x2?: number, y2?: number) => void) | null = null;
  /** Current objective shown in the HUD and guided by the wisp. */
  objective: { text: string; x: number; y: number; params?: Record<string, string | number> } | null = null;

  constructor(map: TileMap, px: number, py: number, seed = 1) {
    this.map = map;
    this.rng = new Rng(seed);
    this.player = new Player(px, py);
  }

  get time(): number {
    return this.tick / TICK_RATE;
  }

  /** Presses made during a hit-stop freeze, replayed on the next real tick. */
  private carried: InputState | null = null;

  step(input: InputState): void {
    if (this.carried) {
      const c = this.carried;
      input = { ...input, attack: input.attack || c.attack, dodge: input.dodge || c.dodge, echo: input.echo || c.echo, swap: input.swap || c.swap, interact: input.interact || c.interact };
    }
    this.input = input;
    if (this.hitstop > 0) {
      this.carried = input;
      this.hitstop -= DT;
      // keep interpolation stable during freeze frames
      this.player.px = this.player.x;
      this.player.py = this.player.y;
      for (const e of this.enemies) {
        e.px = e.x;
        e.py = e.y;
      }
      return;
    }
    this.carried = null;
    this.tick++;
    this.refreshZones();
    this.player.update(this);
    this.recorder.record(this.tick, this.player);
    for (const e of this.enemies) e.update(this); // dead enemies still tick their death animation
    for (const fx of this.effects) {
      if (fx.dead) continue;
      this.hitSrc = fx.src;
      fx.update(this);
    }
    this.hitSrc = null;
    for (const p of this.props) p.update(this);
    for (const p of this.pickups) p.update(this);
    this.separateEnemies();
    this.script?.(this);
    this.enemies = this.enemies.filter((e) => !e.removed);
    this.effects = this.effects.filter((e) => !e.dead);
    this.props = this.props.filter((p) => !p.removed);
    this.pickups = this.pickups.filter((p) => !p.taken);
  }

  // ---------- spatial queries ----------

  /** True if a box at x,y with half-size hs is free of blocking tiles and solid props. */
  isFree(x: number, y: number, hs: number, mask = F_WALK): boolean {
    if (this.map.boxHits(x, y, hs, mask)) return false;
    for (const p of this.props) {
      if (!p.solid) continue;
      if (Math.abs(x - p.x) < hs + p.hw && Math.abs(y - p.y) < hs + p.hh) return false;
    }
    return true;
  }

  /** Axis-separated movement with sub-stepping. Returns true if any axis was blocked. */
  moveBox(a: Actor, dx: number, dy: number): boolean {
    const hs = a.r;
    let blocked = false;
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 4));
    const sx = dx / steps;
    const sy = dy / steps;
    for (let i = 0; i < steps; i++) {
      const zoned = a.team === 'enemy' && !this.zoneBlocks(a.x, a.y, hs);
      if (sx !== 0) {
        if (this.isFree(a.x + sx, a.y, hs, a.collideMask) && !(zoned && this.zoneBlocks(a.x + sx, a.y, hs))) a.x += sx;
        else {
          blocked = true;
          a.kvx = 0;
        }
      }
      if (sy !== 0) {
        if (this.isFree(a.x, a.y + sy, hs, a.collideMask) && !(zoned && this.zoneBlocks(a.x, a.y + sy, hs))) a.y += sy;
        else {
          blocked = true;
          a.kvy = 0;
        }
      }
    }
    return blocked;
  }

  /** Finds the nearest free spot around a point (spiral search). */
  findFreeNear(x: number, y: number, hs: number): { x: number; y: number } | null {
    if (this.isFree(x, y, hs)) return { x, y };
    for (let r = 4; r <= 40; r += 4) {
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        const nx = x + Math.cos(a) * r;
        const ny = y + Math.sin(a) * r;
        if (this.isFree(nx, ny, hs)) return { x: nx, y: ny };
      }
    }
    return null;
  }

  /** Line of sight for projectiles. */
  lineClear(x0: number, y0: number, x1: number, y1: number): boolean {
    const d = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.ceil(d / 4);
    for (let i = 1; i < n; i++) {
      const t = i / n;
      if (this.map.flagsAtPx(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t) & F_SHOT) return false;
    }
    return true;
  }

  targetsFor(team: 'player' | 'enemy'): Actor[] {
    return team === 'player' ? this.enemies.filter((e) => !e.dead && e.active) : this.player.dead ? [] : [this.player];
  }

  /** Damages every opposing actor whose body overlaps the circle. Also notifies props. */
  areaHit(x: number, y: number, radius: number, hit: Hit, onHit?: (a: Actor) => void, already?: Set<number>): Actor[] {
    const out: Actor[] = [];
    for (const a of this.targetsFor(hit.team)) {
      if (already?.has(a.id)) continue;
      const rr = radius + a.r;
      if (dist2(x, y, a.x, a.y) <= rr * rr) {
        already?.add(a.id);
        if (this.applyHit(a, hit) > 0) {
          out.push(a);
          onHit?.(a);
        }
      }
    }
    if (hit.team === 'player') {
      for (const p of this.props) {
        if (p.removed || already?.has(p.id)) continue;
        if (Math.abs(p.x - x) <= radius + p.hw && Math.abs(p.y - y) <= radius + p.hh) {
          already?.add(p.id);
          p.onHit(this, hit);
        }
      }
    }
    return out;
  }

  /** Damages opposing actors within a frontal arc. */
  arcHit(x: number, y: number, angle: number, range: number, arc: number, hit: Hit, already: Set<number>, onHit?: (a: Actor) => void): Actor[] {
    const out: Actor[] = [];
    for (const a of this.targetsFor(hit.team)) {
      if (already.has(a.id)) continue;
      const d2 = dist2(x, y, a.x, a.y);
      const rr = range + a.r;
      if (d2 > rr * rr) continue;
      const ang = Math.atan2(a.y - y, a.x - x);
      // very close targets are always hit, otherwise check the arc
      if (d2 > 64 && Math.abs(angleDiff(angle, ang)) > arc / 2) continue;
      already.add(a.id);
      if (this.applyHit(a, hit) > 0) {
        out.push(a);
        onHit?.(a);
      }
    }
    if (hit.team === 'player') {
      for (const p of this.props) {
        if (p.removed || already.has(p.id)) continue;
        const d = Math.hypot(p.x - x, p.y - y);
        if (d > range + Math.max(p.hw, p.hh)) continue;
        if (d > 10 && Math.abs(angleDiff(angle, Math.atan2(p.y - y, p.x - x))) > arc / 2) continue;
        already.add(p.id);
        p.onHit(this, hit);
      }
    }
    return out;
  }

  applyHit(a: Actor, hit: Hit): number {
    const dealt = a.receiveHit(this, hit);
    if (dealt > 0) {
      this.fx.push({ t: 'hit', x: a.x, y: a.y - 6, dmg: dealt, heavy: hit.heavy, player: a === this.player });
      if (hit.stop) this.hitStop(hit.stop);
      if (a === this.player) this.events.push({ t: 'playerHurt' });
    }
    return dealt;
  }

  nearestEnemy(x: number, y: number, maxDist: number, dirAngle?: number, cone?: number): Enemy | null {
    let best: Enemy | null = null;
    let bestD = maxDist * maxDist;
    for (const e of this.enemies) {
      if (e.dead || !e.active) continue;
      const d = dist2(x, y, e.x, e.y);
      if (d >= bestD) continue;
      if (dirAngle !== undefined && cone !== undefined && Math.abs(angleDiff(dirAngle, Math.atan2(e.y - y, e.x - x))) > cone / 2) continue;
      best = e;
      bestD = d;
    }
    return best;
  }

  private separateEnemies(): void {
    const list = this.enemies;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (a.dead) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (b.dead) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const rr = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= rr * rr || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const push = (rr - d) * 0.5;
        const nx = dx / d;
        const ny = dy / d;
        this.moveBox(a, -nx * push, -ny * push);
        this.moveBox(b, nx * push, ny * push);
      }
    }
  }

  // ---------- registration ----------

  /**
   * Adds an effect, enforcing the per-family caps (oldest retires first) and a hard
   * total ceiling, so spamming powers can never flood the world.
   */
  addEffect(e: Effect): void {
    if (e.src === null) e.src = this.hitSrc; // effects spawned by a fusion's effects inherit it
    this.effects.push(e);
    if (e instanceof Zone && e.o.blocks) this.blockingZones.push(e);
    const caps = ECHO_BAL.caps;
    if (e.capKey) {
      const same = this.effects.filter((x) => x.capKey === e.capKey && !x.dead);
      const over = same.length - caps[e.capKey];
      for (let i = 0; i < over; i++) retire(same[i]);
    }
    // only live effects count, and only the player's lasting powers can be retired:
    // enemy telegraphs, enemy blasts and the Mirror double are never cut short
    if (this.effects.length > caps.total && this.effects.filter((x) => !x.dead).length > caps.total) {
      const victim = this.effects.find((x) => !x.dead && x !== e && (x.capKey === 'zone' || x.capKey === 'orbit' || x.capKey === 'phantom'));
      if (victim) retire(victim);
    }
  }

  /** Enemies cannot walk into blocking zones (Thorn walls); they can always walk out. */
  zoneBlocks(x: number, y: number, hs: number): boolean {
    for (const z of this.blockingZones) if (z.blocksAt(x, y, hs)) return true;
    return false;
  }

  /** Blocking zones, rebuilt once per tick (and when a zone is added) instead of scanning every effect. */
  private blockingZones: Zone[] = [];
  private refreshZones(): void {
    this.blockingZones = this.effects.filter((e): e is Zone => e instanceof Zone && e.o.blocks && !e.dead);
  }

  /** Powers anchored to the player vanish when the player falls. */
  cancelPlayerEffects(): void {
    for (const e of this.effects) if (e.cancelOnDeath) e.dead = true;
  }
  addEnemy(e: Enemy): void {
    this.enemies.push(e);
  }
  addProp(p: Prop): void {
    this.props.push(p);
  }
  addPickup(p: Pickup): void {
    this.pickups.push(p);
  }

  hitStop(sec: number): void {
    this.hitstop = Math.max(this.hitstop, sec);
  }

  shake(amount: number, dur = 0.15): void {
    this.fx.push({ t: 'shake', amount, dur });
  }

  sfx(id: string, x?: number, y?: number): void {
    this.fx.push({ t: 'sfx', id, x, y });
  }
}

/** Retires an effect early; lasting powers still resolve their end so infusions stay consistent. */
function retire(e: Effect): void {
  if (e instanceof Zone || e instanceof OrbitGroup) e.finish();
  else e.dead = true;
}
