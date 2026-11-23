import { BAL, DT } from '../config/balance.ts';
import { angleTo } from '../core/math.ts';
import { Actor, type Hit } from './Actor.ts';
import { castEcho } from './echo/caster.ts';
import { ECHOES, fusionCost } from './echo/data.ts';
import type { EchoId } from './echo/types.ts';
import type { Prop } from './props.ts';
import { upgradeStats, type UpgradeId } from './upgrades.ts';
import { modStats, type ModStats } from './runmods.ts';
import { resonanceBonus } from '../game/meta.ts';
import { nodeBonus } from './residue.ts';
import type { World } from './World.ts';

/** How close (px from a prop's edge) the player must be to interact. */
export const INTERACT_REACH = 16;

type PState = 'move' | 'attack' | 'dodge' | 'hurt' | 'dead';

const A = BAL.player.attack;

export class Player extends Actor {
  readonly team = 'player' as const;
  state: PState = 'move';
  stateT = 0;
  comboStep = 0;
  private comboTimer = 0;
  private attackBuffer = 0;
  private swingHits = new Set<number>();
  private swingSwept = false;
  dodgeCd = 0;
  private dodgeX = 0;
  private dodgeY = 1;
  resonance: number = BAL.resonance.max;
  echoCd = 0;
  echoCdMax = 1;
  aimAngle = Math.PI / 2;
  private actionFacingT = 0;
  private castPoseT = 0;
  slots: [EchoId | null, EchoId | null] = [null, null];
  owned = new Set<EchoId>();
  upgrades = new Set<UpgradeId>();
  /** Derived from upgrades, Heart Crystal unlocks and run modifiers (see recompute). */
  cdMul = 1;
  regenMul = 1;
  resMax: number = BAL.resonance.max;
  /** Run modifiers active for the current expedition. */
  mods = new Set<string>();
  ms: ModStats = modStats(new Set());
  private meta: readonly string[] = [];
  /** Inside an unstable time field (the Archivist): moves slower while > 0. */
  slowT = 0;
  /** Overture: the next cast after a dodge is empowered. */
  overtureReady = false;
  private deadReported = false;
  /** Set by the game layer to freeze control (dialogue, reveal cards). */
  frozen = false;

  constructor(x: number, y: number) {
    super(x, y, BAL.player.radius, BAL.player.maxHp);
  }

  get attacking(): boolean {
    return this.state === 'attack';
  }

  /** Gives an Echo. Returns false if it was already owned. Fills the first empty slot. */
  grantEcho(id: EchoId): boolean {
    if (this.owned.has(id)) return false;
    this.owned.add(id);
    if (!this.slots[0]) this.slots[0] = id;
    else if (!this.slots[1]) this.slots[1] = id;
    return true;
  }

  grantUpgrade(id: UpgradeId): void {
    this.upgrades.add(id);
    this.recompute();
  }

  /** Permanent Heart Crystal unlocks that touch the player (Resonator coils). */
  setMeta(unlocks: readonly string[]): void {
    this.meta = [...unlocks];
    this.recompute();
  }

  removeMod(id: string): void {
    this.mods.delete(id);
    this.recompute();
  }

  /** Adds a run modifier for the current expedition. */
  addMod(id: string): void {
    this.mods.add(id);
    this.recompute();
  }

  /** Recomputes every derived stat; health gained is granted, health lost is clamped. */
  recompute(): void {
    const u = upgradeStats(this.upgrades);
    this.ms = modStats(this.mods);
    const maxHp = Math.max(2, u.maxHp + this.ms.maxHpDelta);
    const gained = maxHp - this.maxHp;
    this.maxHp = maxHp;
    this.hp = Math.max(1, Math.min(this.maxHp, this.hp + Math.max(0, gained)));
    this.cdMul = u.cdMul * this.ms.cdMul;
    this.regenMul = u.regenMul * this.ms.regenMul;
    this.resMax = BAL.resonance.max + resonanceBonus(this.meta);
    this.resonance = Math.min(this.resonance, this.resMax);
  }

  /** Called by an enemy when it dies (Echo Thirst). */
  onEnemyKilled(): void {
    if (this.ms.killResonance) this.resonance = Math.min(this.resMax, this.resonance + this.ms.killResonance);
  }

  swapSlots(): void {
    if (this.slots[0] && this.slots[1]) this.slots = [this.slots[1], this.slots[0]];
  }

  currentCost(): number {
    const [c, i] = this.slots;
    if (!c) return 0;
    return fusionCost(c, i, BAL.resonance.fusionPayloadCostFactor);
  }

  update(world: World): void {
    this.preStep();
    const inp = world.input;
    if (this.dodgeCd > 0) this.dodgeCd -= DT;
    if (this.slowT > 0) this.slowT -= DT;
    if (this.echoCd > 0) this.echoCd -= DT;
    if (this.comboTimer > 0) this.comboTimer -= DT;
    if (this.attackBuffer > 0) this.attackBuffer -= DT;
    if (this.actionFacingT > 0) this.actionFacingT -= DT;
    if (this.castPoseT > 0) this.castPoseT -= DT;
    this.resonance = Math.min(this.resMax, this.resonance + BAL.resonance.regenPerSec * this.regenMul * DT);
    this.stateT += DT;

    if (this.state === 'dead') {
      this.vx = this.vy = 0;
      this.integrate(world);
      this.setPose('dead');
      if (this.stateT > 1.3 && !this.deadReported) {
        this.deadReported = true;
        world.events.push({ t: 'playerDied' });
      }
      return;
    }

    const frozen = this.frozen;
    const mx = frozen ? 0 : inp.moveX;
    const my = frozen ? 0 : inp.moveY;
    const moving = mx * mx + my * my > 0.01;
    this.updateAim(world, mx, my, moving);

    if (!frozen) {
      if (inp.attack) this.attackBuffer = A.buffer;
      if (inp.swap) this.swapSlots();
      if (inp.dodge && this.dodgeCd <= 0 && this.state !== 'dodge' && this.state !== 'hurt') this.startDodge(world, mx, my, moving);
      if (inp.echo && (this.state === 'move' || this.inRecovery())) this.tryCast(world);
      if (inp.interact) this.tryInteract(world);
    }

    switch (this.state) {
      case 'move':
        this.stepMove(mx, my, moving);
        if (this.attackBuffer > 0 && !frozen) this.startAttack(world);
        break;
      case 'attack':
        this.stepAttack(world);
        break;
      case 'dodge':
        this.stepDodge();
        break;
      case 'hurt':
        this.vx *= 0.8;
        this.vy *= 0.8;
        this.setPose('hurt');
        if (this.stateT > 0.2) this.enter('move');
        break;
    }
    this.integrate(world);
  }

  private enter(s: PState): void {
    this.state = s;
    this.stateT = 0;
  }

  private updateAim(world: World, mx: number, my: number, moving: boolean): void {
    const inp = world.input;
    if (inp.aimX !== null && inp.aimY !== null) {
      this.aimAngle = angleTo(this.x, this.y, inp.aimX, inp.aimY);
    } else {
      // auto-aim: nearest enemy roughly in the direction we're facing or moving
      const base = moving ? Math.atan2(my, mx) : this.facing;
      const target = world.nearestEnemy(this.x, this.y, 120, base, Math.PI * 1.1) ?? world.nearestEnemy(this.x, this.y, 46);
      this.aimAngle = target ? angleTo(this.x, this.y, target.x, target.y) : base;
    }
    if (this.actionFacingT > 0) this.facing = this.aimAngle;
    else if (moving && this.state === 'move') this.facing = Math.atan2(my, mx);
  }

  private stepMove(mx: number, my: number, moving: boolean): void {
    const len = Math.hypot(mx, my);
    const s = BAL.player.speed * this.ms.speedMul * (this.slowT > 0 ? 0.6 : 1);
    const tx = len > 0 ? (mx / Math.max(1, len)) * s : 0;
    const ty = len > 0 ? (my / Math.max(1, len)) * s : 0;
    const k = Math.min(1, BAL.player.accel * DT);
    this.vx += (tx - this.vx) * k;
    this.vy += (ty - this.vy) * k;
    if (this.castPoseT > 0) this.setPose('cast');
    else this.setPose(moving ? 'walk' : 'idle');
  }

  // ---------- melee ----------

  private inRecovery(): boolean {
    const s = this.comboStep;
    return this.state === 'attack' && this.stateT > A.windup[s] + A.active[s];
  }

  private startAttack(world: World): void {
    if (this.comboTimer <= 0) this.comboStep = 0;
    this.attackBuffer = 0;
    this.swingHits.clear();
    this.swingSwept = false;
    this.facing = this.aimAngle;
    this.actionFacingT = 0.35;
    this.enter('attack');
    this.setPose(`attack${this.comboStep}`);
    world.recorder.pushAction({ tick: world.tick, kind: 'slash', angle: this.aimAngle, step: this.comboStep });
    world.events.push({ t: 'attack' });
    world.sfx(this.comboStep === 2 ? 'slashHeavy' : 'slash');
  }

  private stepAttack(world: World): void {
    const s = this.comboStep;
    const wind = A.windup[s];
    const act = A.active[s];
    const rec = A.recovery[s];
    const t = this.stateT;
    const fwd = t < wind + act ? A.lunge[s] : 0;
    this.vx = Math.cos(this.facing) * fwd;
    this.vy = Math.sin(this.facing) * fwd;
    if (t >= wind && t < wind + act) {
      if (!this.swingSwept) {
        this.swingSwept = true;
        world.fx.push({ t: 'slash', x: this.x, y: this.y, angle: this.facing, step: s });
      }
      const hit: Hit = {
        dmg: A.damage[s],
        team: 'player',
        sx: this.x,
        sy: this.y,
        knock: A.knock[s],
        heavy: s === 2,
        stop: s === 2 ? BAL.hitstop.heavy : BAL.hitstop.light,
        tags: ['blade'],
      };
      const hits = world.arcHit(this.x, this.y - 2, this.facing, A.range[s], A.arc[s], hit, this.swingHits);
      if (hits.length) {
        this.resonance = Math.min(this.resMax, this.resonance + BAL.resonance.perMeleeHit * hits.length);
        this.echoCd = Math.max(0, this.echoCd - 0.15);
        if (s === 2) world.shake(2, 0.12);
      }
    }
    // chain into the next combo step as soon as recovery starts, if buffered
    if (t >= wind + act + 0.04 && this.attackBuffer > 0 && s < 2) {
      this.comboStep = s + 1;
      this.comboTimer = A.comboWindow;
      this.startAttack(world);
      return;
    }
    if (t >= wind + act + rec) {
      this.comboTimer = A.comboWindow;
      this.comboStep = s < 2 ? s + 1 : 0;
      if (s === 2) this.comboTimer = 0;
      this.enter('move');
    }
  }

  // ---------- dodge ----------

  private startDodge(world: World, mx: number, my: number, moving: boolean): void {
    const a = moving ? Math.atan2(my, mx) : this.facing;
    this.dodgeX = Math.cos(a);
    this.dodgeY = Math.sin(a);
    this.facing = a;
    this.actionFacingT = 0;
    this.iframes = Math.max(this.iframes, BAL.player.dodge.iframes);
    this.dodgeCd = BAL.player.dodge.cooldown * this.ms.dodgeCdMul + BAL.player.dodge.duration;
    if (this.ms.overture) this.overtureReady = true;
    if (this.ms.dodgeCinder) world.onResidue?.('cinder', this.x, this.y);
    this.comboTimer = 0;
    this.enter('dodge');
    this.setPose('dodge');
    world.recorder.pushAction({ tick: world.tick, kind: 'dodge', angle: a });
    world.fx.push({ t: 'dodge', x: this.x, y: this.y });
    world.sfx('dodge');
  }

  private stepDodge(): void {
    const d = BAL.player.dodge;
    const k = 1 - this.stateT / d.duration;
    const sp = d.speed * (0.35 + 0.65 * Math.max(0, k));
    this.vx = this.dodgeX * sp;
    this.vy = this.dodgeY * sp;
    if (this.stateT >= d.duration) {
      this.vx *= 0.4;
      this.vy *= 0.4;
      this.enter('move');
    }
  }

  // ---------- echoes ----------

  private tryCast(world: World): void {
    const [carrier, infusion] = this.slots;
    if (!carrier) {
      world.events.push({ t: 'castFailed', reason: 'empty' });
      return;
    }
    if (this.echoCd > 0) {
      world.events.push({ t: 'castFailed', reason: 'cooldown' });
      return;
    }
    const cost = this.currentCost();
    if (this.resonance < cost) {
      world.events.push({ t: 'castFailed', reason: 'resonance' });
      world.sfx('denied');
      return;
    }
    this.resonance -= cost;
    this.echoCd = this.echoCdMax = ECHOES[carrier].cooldown * this.cdMul;
    this.facing = this.aimAngle;
    this.actionFacingT = 0.3;
    this.castPoseT = 0.22;
    if (this.state === 'attack') this.enter('move');
    const inp = world.input;
    let tx: number;
    let ty: number;
    if (inp.aimX !== null && inp.aimY !== null) {
      tx = inp.aimX;
      ty = inp.aimY;
    } else {
      const target = world.nearestEnemy(this.x, this.y, 120, this.aimAngle, Math.PI * 0.6);
      tx = target ? target.x : this.x + Math.cos(this.aimAngle) * 70;
      ty = target ? target.y : this.y + Math.sin(this.aimAngle) * 70;
    }
    world.recorder.pushAction({ tick: world.tick, kind: 'cast', angle: this.aimAngle, tx, ty, carrier });
    const power = this.ms.powerMul * (this.overtureReady ? 1.6 : 1) * (world.onResidue ? nodeBonus(world) : 1);
    if (infusion) world.lastFusion = { id: `${carrier}>${infusion}`, t: world.time };
    this.overtureReady = false;
    world.hitSrc = infusion ? `${carrier}>${infusion}` : null;
    castEcho(world, { carrier, infusion, x: this.x, y: this.y, angle: this.aimAngle, tx, ty, power, replay: false });
    world.hitSrc = null;
    world.events.push({ t: 'cast', carrier, infusion });
    world.fx.push({ t: 'cast', x: this.x, y: this.y, color: ECHOES[carrier].color });
  }

  private tryInteract(world: World): void {
    this.interactTarget(world)?.interact(world);
  }

  /** The interactable prop within reach, measured from the prop's edge so big props are as easy to use as small ones. */
  interactTarget(world: World): Prop | null {
    let best: Prop | null = null;
    let bestD = INTERACT_REACH;
    for (const p of world.props) {
      if (!p.interactable) continue;
      const dx = Math.max(0, Math.abs(p.x - this.x) - p.hw);
      const dy = Math.max(0, Math.abs(p.y - this.y) - p.hh);
      // ties (standing inside two reaches) go to the nearer centre
      const d = Math.hypot(dx, dy) + Math.hypot(p.x - this.x, p.y - this.y) * 0.01;
      if (d < bestD) {
        best = p;
        bestD = d;
      }
    }
    return best;
  }

  // ---------- damage ----------

  receiveHit(world: World, hit: Hit): number {
    if (this.state === 'dead') return 0;
    const dealt = super.receiveHit(world, this.ms.extraDamageTaken && hit.dmg > 0 ? { ...hit, dmg: hit.dmg + this.ms.extraDamageTaken } : hit);
    // die() may have just run inside super.receiveHit and switched the state
    if (dealt > 0 && (this.state as PState) !== 'dead') {
      this.iframes = BAL.player.hurtIframes;
      this.enter('hurt');
      world.shake(3, 0.18);
      world.sfx('hurt');
    }
    return dealt;
  }

  die(world: World): void {
    // The player body stays in the world in a "dead" state until the game layer respawns it.
    this.dead = true;
    this.enter('dead');
    world.cancelPlayerEffects();
    this.iframes = 99;
    world.shake(5, 0.3);
    world.sfx('death');
  }

  /** Restores the player at a checkpoint. */
  respawn(x: number, y: number, world?: World): void {
    world?.recorder.clear(); // the Mirror must never replay a path from before the fall
    const at = world?.findFreeNear(x, y, this.r) ?? { x, y };
    this.x = this.px = at.x;
    this.y = this.py = at.y;
    this.vx = this.vy = this.kvx = this.kvy = 0;
    this.hp = this.maxHp;
    this.dead = false;
    this.deadReported = false;
    this.iframes = 1.2;
    this.resonance = this.resMax;
    this.echoCd = 0;
    this.enter('move');
    this.setPose('idle');
  }

  heal(n: number): void {
    this.hp = Math.min(this.maxHp, this.hp + n);
  }
}
