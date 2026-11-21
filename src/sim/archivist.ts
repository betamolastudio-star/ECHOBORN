import { DT, TICK_RATE } from '../config/balance.ts';
import { angleTo } from '../core/math.ts';
import { N } from '../i18n/mark.ts';
import type { Hit } from './Actor.ts';
import { Effect } from './echo/effects.ts';
import type { RecAction, Recording } from './echo/Recorder.ts';
import { Enemy } from './enemies.ts';
import { Hazard } from './hazards.ts';
import type { World } from './World.ts';

/**
 * THE ARCHIVIST — Keeper of Forgotten Actions.
 *
 * Core mechanic, Temporal Imitation: the Archivist records the player (a visible "REC"
 * window that reuses the Mirror's deterministic recorder) and then replays those
 * actions against them as a hostile copy. Every replayed action becomes a telegraphed
 * hazard where the player made it (slash → arc, Ember → burst, Blink → line, ...), so
 * the replay can always be read and avoided.
 *
 * Mastery, Echo Backlash: while recording, the Archivist marks the sigil where it will
 * stand during the replay. Anything the copy replays onto that sigil hits the Archivist
 * itself: it staggers and takes double damage. A player who deliberately "performs"
 * attacks on the sigil while being recorded turns its own weapon against it. Dodging a
 * whole replay without a scratch also opens a short window.
 *
 * Phases: 1 Observation (simple attacks, slow recordings), 2 Reflection (replays mixed
 * with its own attacks, unstable time fields), 3 Fractured Memory (a looping Temporal
 * Copy of the player while it channels Erasure; destroying the copy breaks the channel;
 * if Erasure completes, only the three glowing alcoves are safe).
 */
export const ARCH = {
  hp: 260,
  recordT: 3.8, // shorter than the recorder's 4 s window: nothing done under REC is ever lost
  replayDelay: 0.9,
  warnScale: 1,
  backlashDmg: 8,
  backlashStagger: 3,
  dodgeWindow: 2.5,
  channelT: 10,
  copyHp: 8,
  speed: 26,
};

type ArchState = 'intro' | 'idle' | 'volley' | 'sweep' | 'record' | 'replay' | 'staggered' | 'channel' | 'stunned';

/** Turns one recorded action into a telegraphed hazard at the copy's position. */
function actionHazard(world: World, a: RecAction, x: number, y: number, warn: number): Hazard | null {
  const H = (o: Partial<ConstructorParameters<typeof Hazard>[0]> & { shape: ConstructorParameters<typeof Hazard>[0]['shape'] }) => {
    const h = new Hazard({ x, y, warn, active: 0.12, dmg: 1, knock: 140, style: 'resonance', ...o });
    world.addEffect(h);
    return h;
  };
  if (a.kind === 'slash') return H({ shape: { k: 'sector', angle: a.angle, arc: 1.8, r: 28 }, style: 'slash' });
  if (a.kind !== 'cast') return null;
  const ray = (len: number, w: number) => ({ k: 'line' as const, x1: x + Math.cos(a.angle) * len, y1: y + Math.sin(a.angle) * len, w });
  switch (a.carrier) {
    case 'ember':
      return H({ x: a.tx, y: a.ty, shape: { k: 'circle', r: 26 }, warn: warn + 0.15 });
    case 'pulse':
      return H({ shape: { k: 'circle', r: 38 }, style: 'slam' });
    case 'blink':
      return H({ shape: ray(70, 10), style: 'beam' });
    case 'thorn':
      return H({ shape: ray(60, 14), style: 'roots' });
    case 'anchor':
      return H({ shape: ray(110, 6), style: 'beam' });
    case 'orbit':
      return H({ shape: { k: 'circle', r: 24 } });
    case 'recall':
      return H({ shape: ray(90, 8), style: 'beam' });
    default:
      return null;
  }
}

/** The hostile copy of a recording (phases 1–2): replays the path and turns actions into hazards. */
export class HostileEcho extends Effect {
  readonly kind = 'hostileEcho';
  readonly rec: Recording;
  facing = 0;
  pose = 'idle';
  alpha = 0;
  private cursor = 0;
  private readonly boss: Archivist;
  private pending: Hazard[] = [];
  private hpStart: number;
  playerHit = false;
  backlash = false;
  constructor(rec: Recording, boss: Archivist, world: World) {
    super();
    this.rec = rec;
    this.boss = boss;
    const f = rec.frames[0];
    this.x = f.x;
    this.y = f.y;
    this.hpStart = world.player.hp;
  }
  update(world: World): void {
    this.t += DT;
    const tick = this.t * TICK_RATE;
    const fr = this.rec.frames;
    const idx = Math.min(fr.length - 1, Math.floor(tick));
    this.x = fr[idx].x;
    this.y = fr[idx].y;
    this.facing = fr[idx].facing;
    this.pose = fr[idx].pose;
    this.alpha = Math.min(1, this.t * 4);
    while (this.cursor < this.rec.actions.length && this.rec.actions[this.cursor].tick <= tick) {
      const h = actionHazard(world, this.rec.actions[this.cursor], this.x, this.y, 0.45 * ARCH.warnScale);
      if (h) this.pending.push(h);
      this.cursor++;
    }
    // a replayed action that lands on the Archivist's sigil hits the Archivist
    for (const h of this.pending) {
      if (!h.live || (h as Hazard & { _checked?: boolean })._checked) continue;
      (h as Hazard & { _checked?: boolean })._checked = true;
      if (!this.backlash && !this.boss.dead && h.contains(this.boss.x, this.boss.y, this.boss.r)) {
        this.backlash = true;
        this.boss.backlash(world);
      }
    }
    if (world.player.hp < this.hpStart) this.playerHit = true;
    this.hpStart = Math.min(this.hpStart, world.player.hp);
    if (idx >= fr.length - 1 && this.pending.every((h) => h.dead)) {
      this.dead = true;
      this.boss.replayEnded(world, this.playerHit, this.backlash);
    }
  }
}

/** Phase 3: a Temporal Copy of the player that loops a recording. It can be struck down. */
export class TemporalCopy extends Enemy {
  readonly kind = 'temporalCopy';
  readonly rec: Recording;
  private cursor = 0;
  private loopT = 0;
  readonly owner: Archivist;
  pose2 = 'idle';
  constructor(rec: Recording, boss: Archivist) {
    const f = rec.frames[0];
    super(f.x, f.y, 6, ARCH.copyHp);
    this.rec = rec;
    this.owner = boss;
    this.knockResist = 1;
  }
  protected onSpawned(): void {
    this.enter('loop');
  }
  protected think(world: World): void {
    this.loopT += DT;
    const tick = this.loopT * TICK_RATE * 0.9;
    const fr = this.rec.frames;
    if (tick >= fr.length) {
      this.loopT = 0;
      this.cursor = 0;
      return;
    }
    const f = fr[Math.floor(tick)];
    this.vx = (f.x - this.x) * TICK_RATE * 0.5;
    this.vy = (f.y - this.y) * TICK_RATE * 0.5;
    this.facing = f.facing;
    this.pose2 = f.pose;
    this.setPose(f.pose === 'walk' ? 'walk' : 'idle');
    while (this.cursor < this.rec.actions.length && this.rec.actions[this.cursor].tick <= tick) {
      actionHazard(world, this.rec.actions[this.cursor], this.x, this.y, 0.5);
      this.cursor++;
    }
  }
  die(world: World): void {
    super.die(world);
    this.owner.copyDestroyed(world);
  }
}

/** Erasure: the whole arena except three alcoves. Shown for 1.6 s before it lands. */
export class Erasure extends Effect {
  readonly kind = 'erasure';
  readonly safe: { x: number; y: number; r: number }[];
  readonly warn = 1.6;
  private done = false;
  constructor(x: number, y: number, safe: { x: number; y: number; r: number }[]) {
    super();
    this.x = x;
    this.y = y;
    this.safe = safe;
  }
  get warnP(): number {
    return Math.min(1, this.t / this.warn);
  }
  update(world: World): void {
    this.t += DT;
    if (this.t >= this.warn && !this.done) {
      this.done = true;
      const p = world.player;
      const sheltered = this.safe.some((s) => Math.hypot(p.x - s.x, p.y - s.y) < s.r);
      world.fx.push({ t: 'erasure', x: this.x, y: this.y });
      world.sfx('erasure');
      world.shake(6, 0.5);
      if (!sheltered && p.state !== 'dead') world.applyHit(p, { dmg: 2, team: 'enemy', sx: this.x, sy: this.y, knock: 120 });
    }
    if (this.t > this.warn + 0.4) this.dead = true;
  }
}

/** Unstable time fields (phase 2): the player moves slowly inside. */
export class TimeField extends Effect {
  readonly kind = 'timeField';
  readonly r = 26;
  readonly life: number;
  constructor(x: number, y: number, life = 9) {
    super();
    this.x = x;
    this.y = y;
    this.life = life;
  }
  update(world: World): void {
    this.t += DT;
    const p = world.player;
    if (Math.hypot(p.x - this.x, p.y - this.y) < this.r) p.slowT = 0.1;
    if (this.t > this.life) this.dead = true;
  }
}

export class Archivist extends Enemy {
  readonly kind = 'archivist';
  phase: 1 | 2 | 3 = 1;
  aState: ArchState = 'intro';
  private t = 0;
  /** Where it will stand during the replay (drawn while recording). */
  sigil: { x: number; y: number } | null = null;
  recording = false;
  /** 0..1 while recording, for the renderer's REC mark. */
  recP = 0;
  private recStartTick = 0;
  private cycle = 0;
  private copy: TemporalCopy | null = null;
  private lastRec: Recording | null = null;
  channelP = 0;
  backlashT = 0;
  readonly home: { x: number; y: number };
  readonly lecterns: { x: number; y: number }[];
  readonly alcoves: { x: number; y: number; r: number }[];
  backlashes = 0;

  constructor(x: number, y: number, lecterns: { x: number; y: number }[], alcoves: { x: number; y: number; r: number }[]) {
    super(x, y, 12, ARCH.hp);
    this.boss = N('The Archivist');
    this.home = { x, y };
    this.lecterns = lecterns;
    this.alcoves = alcoves;
    this.knockResist = 1;
  }

  protected onSpawned(world: World): void {
    this.enter('fight');
    world.sfx('bossIntro');
    this.go('idle', 1.4);
  }

  private go(s: ArchState, t: number): void {
    this.aState = s;
    this.t = t;
    this.tele = null;
  }

  protected think(world: World): void {
    const p = world.player;
    this.facing = angleTo(this.x, this.y, p.x, p.y);
    this.t -= DT;
    if (this.backlashT > 0) this.backlashT -= DT;
    this.vx = this.vy = 0;
    // phases
    const k = this.hp / this.maxHp;
    if (this.phase === 1 && k < 0.66) this.enterPhase(world, 2);
    else if (this.phase === 2 && k < 0.33) this.enterPhase(world, 3);

    switch (this.aState) {
      case 'idle': {
        this.setPose('idle');
        // drift toward the home point, keeping some distance from the player
        const d = Math.hypot(p.x - this.x, p.y - this.y);
        if (d < 50) this.steer(world, this.x * 2 - p.x, this.y * 2 - p.y, ARCH.speed);
        else this.steer(world, this.home.x, this.home.y, ARCH.speed * 0.6);
        if (this.t <= 0) this.nextMove(world);
        break;
      }
      case 'volley':
      case 'sweep':
        this.setPose('attack');
        if (this.t <= 0) this.go('idle', this.phase === 1 ? 1.2 : 0.8);
        break;
      case 'record':
        this.setPose('cast');
        this.recP = 1 - this.t / ARCH.recordT;
        if (this.phase >= 2 && Math.floor(this.t * 60) % 108 === 0 && this.t < ARCH.recordT - 1) this.castVolley(world, 3, false);
        if (this.t <= 0) this.endRecording(world);
        break;
      case 'replay':
        this.setPose('cast');
        break;
      case 'staggered':
      case 'stunned':
        this.setPose('hurt');
        if (this.t <= 0) {
          this.vulnerable = 0;
          this.go('idle', 1);
        }
        break;
      case 'channel':
        this.setPose('cast');
        this.channelP = 1 - this.t / ARCH.channelT;
        if (this.t <= 0) {
          world.addEffect(new Erasure(this.home.x, this.home.y, this.alcoves));
          this.copy = null;
          for (const e of world.enemies) if (e instanceof TemporalCopy && !e.dead) e.removed = true;
          this.channelP = 0;
          this.go('idle', 2.2);
        }
        break;
      default:
        if (this.t <= 0) this.go('idle', 1);
    }
  }

  private enterPhase(world: World, n: 2 | 3): void {
    this.phase = n;
    world.events.push({ t: 'bossPhase', id: `archivist${n}` });
    world.sfx('bossPhase');
    world.shake(5, 0.4);
    if (this.aState !== 'replay' && this.aState !== 'record') this.go('idle', 1);
  }

  private nextMove(world: World): void {
    this.cycle++;
    if (this.phase === 3 && !this.copy && this.lastRec) return this.startChannel(world);
    // every third move is a recording (every second one later on)
    if (this.cycle % (this.phase === 1 ? 3 : 2) === 0) return this.startRecording(world);
    if (this.cycle % 2 === 0) this.castSweep(world);
    else this.castVolley(world, this.phase === 1 ? 3 : 5);
  }

  /** Fan of telegraphed page-cuts toward the player. During a recording or a replay it keeps its state. */
  private castVolley(world: World, n: number, setState = true): void {
    const p = world.player;
    const base = angleTo(this.x, this.y, p.x, p.y);
    for (let i = 0; i < n; i++) {
      const a = base + (i - (n - 1) / 2) * 0.32;
      world.addEffect(new Hazard({ x: this.x, y: this.y, shape: { k: 'line', x1: this.x + Math.cos(a) * 150, y1: this.y + Math.sin(a) * 150, w: 6 }, warn: 0.65, active: 0.1, dmg: 1, knock: 120, style: 'beam' }));
    }
    world.sfx('shards', this.x, this.y);
    if (setState) this.go('volley', 0.8);
  }

  private castSweep(world: World): void {
    const p = world.player;
    world.addEffect(new Hazard({ x: this.x, y: this.y, shape: { k: 'sector', angle: angleTo(this.x, this.y, p.x, p.y), arc: 2.1, r: 72 }, warn: 0.85, active: 0.12, dmg: 1, knock: 200, style: 'slash' }));
    world.sfx('bossCharge', this.x, this.y);
    this.go('sweep', 1);
  }

  private startRecording(world: World): void {
    this.recording = true;
    this.recP = 0;
    this.recStartTick = world.tick;
    // the sigil: the lectern farthest from the player (it reads from there)
    const p = world.player;
    this.sigil = [...this.lecterns].sort((a, b) => Math.hypot(b.x - p.x, b.y - p.y) - Math.hypot(a.x - p.x, a.y - p.y))[0];
    world.events.push({ t: 'archivistRec' });
    world.sfx('rec');
    this.go('record', ARCH.recordT);
  }

  private endRecording(world: World): void {
    this.recording = false;
    const rec = world.recorder.snapshot();
    // keep only what happened while the REC mark was shown
    const keep = Math.min(rec.frames.length, world.tick - this.recStartTick);
    const cut = rec.frames.length - keep;
    const trimmed: Recording = { frames: rec.frames.slice(cut), actions: rec.actions.filter((a) => a.tick >= cut).map((a) => ({ ...a, tick: a.tick - cut })), seconds: keep / TICK_RATE };
    this.lastRec = trimmed;
    if (trimmed.frames.length < 10) return this.go('idle', 1);
    // step onto the sigil and replay
    const s = this.sigil!;
    world.fx.push({ t: 'blink', x0: this.x, y0: this.y, x1: s.x, y1: s.y });
    this.x = this.px = s.x;
    this.y = this.py = s.y;
    world.sfx('replay');
    world.addEffect(new HostileEcho(trimmed, this, world));
    if (this.phase >= 2) {
      // unstable time fields appear around the arena
      for (const l of this.lecterns) if (l !== s) world.addEffect(new TimeField((l.x + this.home.x) / 2, (l.y + this.home.y) / 2));
      this.castVolley(world, 3, false);
    }
    this.go('replay', 99);
  }

  /** The replay finished. A clean dodge leaves it open; a backlash already staggered it. */
  replayEnded(world: World, playerHit: boolean, backlash: boolean): void {
    this.sigil = null;
    if (backlash || this.aState === 'staggered') return;
    if (!playerHit) {
      this.vulnerable = ARCH.dodgeWindow;
      world.events.push({ t: 'hint', text: N('Perfectly read. The Archivist falters.') });
      this.go('stunned', ARCH.dodgeWindow);
    } else this.go('idle', 1);
  }

  /** Its own replay hit it (Echo Backlash). */
  backlash(world: World): void {
    if (this.dead) return;
    this.backlashes++;
    this.backlashT = ARCH.backlashStagger;
    this.vulnerable = ARCH.backlashStagger;
    world.applyHit(this, { dmg: ARCH.backlashDmg, team: 'player', sx: this.x, sy: this.y - 10, knock: 0, tags: ['residue'], heavy: true });
    world.events.push({ t: 'archivistBacklash' });
    world.fx.push({ t: 'burst', x: this.x, y: this.y, r: 30 });
    world.sfx('backlash', this.x, this.y);
    world.shake(5, 0.35);
    if (this.aState !== 'channel') this.go('staggered', ARCH.backlashStagger);
  }

  private startChannel(world: World): void {
    const rec = this.lastRec!;
    this.copy = new TemporalCopy(rec, this);
    world.addEnemy(this.copy);
    world.fx.push({ t: 'spawn', x: this.copy.x, y: this.copy.y });
    world.events.push({ t: 'hint', text: N('A copy of you, looping what you did. Break it to stop the Erasure. If you cannot, find a glowing alcove.') });
    this.x = this.px = this.home.x;
    this.y = this.py = this.home.y;
    this.go('channel', ARCH.channelT);
  }

  copyDestroyed(world: World): void {
    this.copy = null;
    if (this.aState === 'channel') {
      this.channelP = 0;
      this.vulnerable = 4;
      world.sfx('bossPhase');
      this.go('stunned', 4);
    }
  }

  receiveHit(world: World, hit: Hit): number {
    // channelling, it is mostly out of reach: the copy is the way
    if (this.aState === 'channel') hit = { ...hit, dmg: hit.dmg * 0.25 };
    if (this.backlashT > 0) hit = { ...hit, dmg: hit.dmg * 1.35 };
    return super.receiveHit(world, hit);
  }

  die(world: World): void {
    super.die(world);
    for (const e of world.effects) if (e instanceof HostileEcho || e instanceof TimeField || e instanceof Erasure || (e instanceof Hazard && !e.o.sparesPlayer)) e.dead = true;
    for (const e of world.enemies) if (e instanceof TemporalCopy) e.removed = true;
    world.events.push({ t: 'bossDefeated', id: 'archivist' });
    world.sfx('bossDie');
  }
}
