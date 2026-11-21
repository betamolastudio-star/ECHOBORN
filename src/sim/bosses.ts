import { DT } from '../config/balance.ts';
import { N } from '../i18n/mark.ts';
import { angleDiff, angleTo, dist } from '../core/math.ts';
import type { Hit } from './Actor.ts';
import { EnemyBomb } from './echo/effects.ts';
import { Enemy } from './enemies.ts';
import { Hazard } from './hazards.ts';
import { Pickup } from './props.ts';
import type { UpgradeId } from './upgrades.ts';
import type { World } from './World.ts';

/** Shared boss plumbing: intro, phase change, drops. */
abstract class Boss extends Enemy {
  phase = 1;
  protected abstract readonly reward: UpgradeId;
  /** Echo dropped if the player does not own it yet (Thorn is guaranteed by the end of the Crossing). */
  protected fallbackEcho: 'thorn' | null = 'thorn';

  protected checkPhase(world: World, onPhase2: () => void): void {
    if (this.phase === 1 && this.hp <= this.maxHp * 0.5) {
      this.phase = 2;
      world.events.push({ t: 'bossPhase', id: this.kind });
      world.shake(5, 0.4);
      world.sfx('bossPhase', this.x, this.y);
      onPhase2();
    }
  }

  die(world: World): void {
    this.dead = true;
    this.tele = null;
    world.fx.push({ t: 'death', x: this.x, y: this.y, kind: this.kind });
    world.fx.push({ t: 'shake', amount: 6, dur: 0.6 });
    world.sfx('bossDie', this.x, this.y);
    world.hitStop(0.25);
    world.events.push({ t: 'enemyKilled', kind: this.kind });
    world.events.push({ t: 'bossDefeated', id: this.kind });
    dropBossRewards(world, this.x, this.y, this.reward, this.fallbackEcho);
  }
}

/**
 * Boss rewards: the upgrade, plus Thorn if the player still lacks it. Also used on
 * load, so rewards left on the ground are never lost to a reload or an area change.
 */
export function dropBossRewards(world: World, x: number, y: number, reward: UpgradeId, echo: 'thorn' | null): void {
  const near = (dx: number) => world.findFreeNear(x + dx, y + 4, 4) ?? { x: world.player.x, y: world.player.y };
  if (!world.player.upgrades.has(reward) && !world.pickups.some((p) => p.upgrade === reward)) {
    const a = near(-10);
    world.addPickup(new Pickup(a.x, a.y, 'upgrade', null, reward));
  }
  if (echo && !world.player.owned.has(echo) && !world.pickups.some((p) => p.echo === echo)) {
    const b = near(10);
    world.addPickup(new Pickup(b.x, b.y, 'echo', echo));
  }
}

/** Which upgrade each boss encounter gives (used to restore unclaimed rewards). */
export const BOSS_REWARD: Record<string, UpgradeId> = { rootbound: 'heartwood', 'c:knight': 'sigil' };

// ------------------------------------------------------------------ Rootbound Sentinel

/**
 * Ancient tree guardian, rooted in place. Bark halves most damage (fire bites
 * harder); after its heavy Overgrowth slam it slumps, exposing a crystal heart that
 * takes double damage. Resin pods in the arena explode with fire and stun it.
 */
export class RootboundSentinel extends Boss {
  readonly kind = 'rootbound';
  protected readonly reward = 'heartwood' as const;
  private attacks = 0;
  private sweepCd = 0;
  exhausted = 0;

  constructor(x: number, y: number) {
    super(x, y, 16, 110);
    this.knockResist = 1;
    this.boss = N('The Rootbound Sentinel');
  }

  protected onSpawned(world: World): void {
    this.enter('wake');
    world.fx.push({ t: 'bossIntro', name: this.boss! });
    world.sfx('bossIntro');
  }

  receiveHit(world: World, hit: Hit): number {
    const fire = hit.tags?.includes('fire');
    const mul = this.exhausted > 0 ? 2 : fire ? 0.8 : 0.5;
    const dealt = super.receiveHit(world, { ...hit, dmg: hit.dmg * mul, knock: 0 });
    // a resin pod blast (big fire hit) knocks it into its exhausted state
    if (fire && hit.dmg >= 8 && !this.dead && this.exhausted <= 0) this.slump(world, 2.6);
    return dealt;
  }

  private slump(world: World, sec: number): void {
    this.exhausted = sec;
    this.enter('exhausted');
    world.sfx('thud', this.x, this.y);
    world.events.push({ t: 'hint', text: N('Its heart is exposed: strike now!') });
  }

  protected think(world: World): void {
    const p = world.player;
    const d = dist(this.x, this.y, p.x, p.y);
    this.vx = this.vy = 0;
    this.facing = angleTo(this.x, this.y, p.x, p.y);
    if (this.sweepCd > 0) this.sweepCd -= DT;
    if (this.exhausted > 0) this.exhausted -= DT;
    this.checkPhase(world, () => world.events.push({ t: 'hint', text: N('The Rootbound Sentinel tears its roots free: they now race toward you in lines.') }));
    const quick = this.phase === 2 ? 0.7 : 1;
    switch (this.state) {
      case 'wake':
        this.setPose('spawn');
        if (this.stateT > 1.6) this.enter('idle');
        break;
      case 'idle':
        this.setPose(Math.floor(this.poseT * 2) % 2 ? 'idle1' : 'idle0');
        if (this.stateT < 0.9 * quick) break;
        this.attacks++;
        if (this.attacks % 4 === 0) this.overgrowth(world);
        else if (d < 66 && this.sweepCd <= 0) this.sweep(world);
        else if (this.attacks % 2 === 0) this.seeds(world);
        else this.erupt(world);
        break;
      case 'erupt':
      case 'seeds':
        this.setPose(this.stateT < 0.5 ? 'windup' : 'lunge');
        if (this.stateT > 1.3 * quick) this.enter('idle');
        break;
      case 'sweep':
        this.setPose(this.stateT < 1 ? 'windup' : 'lunge');
        if (this.stateT > 1.5) this.enter('idle');
        break;
      case 'overgrowth':
        this.setPose(this.stateT < 1.7 ? 'windup' : 'lunge');
        if (this.stateT > 1.95) this.slump(world, 3.4);
        break;
      case 'exhausted':
        this.setPose('exhausted');
        if (this.exhausted <= 0) this.enter('idle');
        break;
    }
  }

  private erupt(world: World): void {
    const p = world.player;
    this.enter('erupt');
    world.sfx('rootsTele', this.x, this.y);
    if (this.phase === 1) {
      const pts = [
        [p.x, p.y],
        [p.x + 28, p.y - 10],
        [p.x - 26, p.y + 12],
      ];
      for (const [x, y] of pts) world.addEffect(new Hazard({ x, y, shape: { k: 'circle', r: 14 }, warn: 0.9, active: 0.18, dmg: 1, knock: 150, style: 'roots' }));
    } else {
      // a line of roots racing from the guardian toward you
      const a = angleTo(this.x, this.y, p.x, p.y);
      for (let i = 1; i <= 7; i++) {
        const x = this.x + Math.cos(a) * (8 + i * 18);
        const y = this.y + Math.sin(a) * (8 + i * 18);
        world.addEffect(new Hazard({ x, y, shape: { k: 'circle', r: 12 }, warn: 0.6 + i * 0.1, active: 0.15, dmg: 1, knock: 150, style: 'roots' }));
      }
    }
  }

  private seeds(world: World): void {
    const p = world.player;
    this.enter('seeds');
    for (const [ox, oy] of [
      [0, 0],
      [34, 8],
      [-30, -12],
    ])
      world.addEffect(new EnemyBomb(this.x, this.y - 30, p.x + ox, p.y + oy, 0.75, 0.5, 18));
    world.sfx('emberThrow', this.x, this.y);
  }

  private sweep(world: World): void {
    this.enter('sweep');
    this.sweepCd = 4;
    world.addEffect(new Hazard({ x: this.x, y: this.y, shape: { k: 'circle', r: 60 }, warn: 1, active: 0.15, dmg: 1, knock: 240, style: 'slam' }));
    world.sfx('thudTele', this.x, this.y);
  }

  private overgrowth(world: World): void {
    this.enter('overgrowth');
    world.addEffect(new Hazard({ x: this.x, y: this.y, shape: { k: 'circle', r: 92 }, warn: 1.7, active: 0.2, dmg: 2, knock: 280, style: 'slam' }));
    world.events.push({ t: 'hint', text: N('Overgrowth! Get out of the ring.') });
    world.sfx('bossCharge', this.x, this.y);
  }
}

// ------------------------------------------------------------------ Fractured Knight

/**
 * A knight broken by the Fracture. Triple slashes in shifting directions; a
 * telegraphed dash that leaves time scars which erupt a moment later. At half health
 * it shatters and learns Echo Rewind: an afterimage replays each dash backwards.
 */
export class FracturedKnight extends Boss {
  readonly kind = 'knight';
  protected readonly reward = 'sigil' as const;
  private slashes = 0;
  private slashA = 0;
  private dashCd = 2;
  private dashFrom = { x: 0, y: 0 };
  private dashTo = { x: 0, y: 0 };

  constructor(x: number, y: number) {
    super(x, y, 10, 100);
    this.knockResist = 0.85;
    this.boss = N('The Fractured Knight');
  }

  protected onSpawned(world: World): void {
    this.enter('wake');
    world.fx.push({ t: 'bossIntro', name: this.boss! });
    world.sfx('bossIntro');
  }

  protected think(world: World): void {
    const p = world.player;
    const d = dist(this.x, this.y, p.x, p.y);
    if (this.dashCd > 0) this.dashCd -= DT;
    if (this.state !== 'shatter') this.checkPhase(world, () => this.enter('shatter'));
    switch (this.state) {
      case 'wake':
        this.vx = this.vy = 0;
        this.setPose('spawn');
        if (this.stateT > 1.7) this.enter('stalk');
        break;
      case 'stalk':
        this.setPose('walk');
        this.facing = angleTo(this.x, this.y, p.x, p.y);
        this.steer(world, p.x, p.y, 44);
        if (d > 70 && this.dashCd <= 0 && world.lineClear(this.x, this.y, p.x, p.y)) this.aimDash(world);
        else if (d < 48) {
          this.slashes = this.phase === 2 ? 4 : 3;
          this.nextSlash(world);
        }
        break;
      case 'slash':
        this.facing = this.slashA;
        this.vx = Math.cos(this.slashA) * (this.stateT > 0.6 ? 50 : 0);
        this.vy = Math.sin(this.slashA) * (this.stateT > 0.6 ? 50 : 0);
        this.setPose(this.stateT < 0.6 ? 'windup' : 'lunge');
        if (this.stateT > 0.78) {
          if (--this.slashes > 0) this.nextSlash(world);
          else {
            // the reward for reading the combo: a clear opening
            this.vulnerable = 0.9;
            this.enter('recover');
          }
        }
        break;
      case 'aim':
        this.vx = this.vy = 0;
        this.setPose('windup');
        if (this.stateT >= 0.7) {
          this.enter('dash');
          world.sfx('charge', this.x, this.y);
        }
        break;
      case 'dash': {
        this.setPose('dash');
        const k = Math.min(1, this.stateT / 0.26);
        const tx = this.dashFrom.x + (this.dashTo.x - this.dashFrom.x) * k;
        const ty = this.dashFrom.y + (this.dashTo.y - this.dashFrom.y) * k;
        this.vx = this.vy = 0;
        world.moveBox(this, tx - this.x, ty - this.y);
        if (k >= 1) this.afterDash(world);
        break;
      }
      case 'recover':
        this.vx = this.vy = 0;
        this.setPose('vulnerable');
        if (this.stateT > (this.vulnerable > 0 ? 1.2 : 0.9)) this.enter('stalk');
        break;
      case 'shatter':
        this.vx = this.vy = 0;
        this.setPose('vulnerable');
        if (this.stateT < DT * 1.5) {
          world.addEffect(new Hazard({ x: this.x, y: this.y, shape: { k: 'circle', r: 64 }, warn: 1, active: 0.15, dmg: 1, knock: 260, style: 'resonance' }));
          world.events.push({ t: 'hint', text: N('The Knight shatters and remembers: every dash will now echo back the way it came.') });
        }
        if (this.stateT > 1.5) this.enter('stalk');
        break;
    }
  }

  private nextSlash(world: World): void {
    const p = world.player;
    // each slash re-aims, alternating a small offset so the arcs sweep different ways
    const off = (this.slashes % 2 === 0 ? 1 : -1) * (this.phase === 2 ? 0.35 : 0.2);
    const want = angleTo(this.x, this.y, p.x, p.y) + off;
    // the first slash aims at you; follow-ups can only turn ~35°, so circling around it works
    const first = this.state !== 'slash';
    this.slashA = first ? want : this.slashA + Math.max(-0.6, Math.min(0.6, angleDiff(this.slashA, want)));
    this.enter('slash');
    world.addEffect(new Hazard({ x: this.x, y: this.y, shape: { k: 'sector', angle: this.slashA, arc: 2.5, r: 40 }, warn: 0.6, active: 0.1, dmg: 1, knock: 130, style: 'slash' }));
    world.sfx('wardenTele', this.x, this.y);
  }

  private aimDash(world: World): void {
    const p = world.player;
    const a = angleTo(this.x, this.y, p.x, p.y);
    // the dash stops short of walls so the telegraph shows the real path
    let len = 0;
    for (; len < 150; len += 4) if (!world.isFree(this.x + Math.cos(a) * (len + 4), this.y + Math.sin(a) * (len + 4), this.r)) break;
    this.dashFrom = { x: this.x, y: this.y };
    this.dashTo = { x: this.x + Math.cos(a) * len, y: this.y + Math.sin(a) * len };
    this.facing = a;
    this.enter('aim');
    world.addEffect(new Hazard({ x: this.x, y: this.y, shape: { k: 'line', x1: this.dashTo.x, y1: this.dashTo.y, w: 20 }, warn: 0.7, active: 0.26, dmg: 2, knock: 230, style: 'slash' }));
    world.sfx('thudTele', this.x, this.y);
  }

  private afterDash(world: World): void {
    const { x: x0, y: y0 } = this.dashFrom;
    const { x: x1, y: y1 } = this.dashTo;
    const len = Math.hypot(x1 - x0, y1 - y0);
    // time scars along the path erupt a moment later
    for (let s = 0; s <= len; s += 24) {
      const k = len ? s / len : 0;
      world.addEffect(new Hazard({ x: x0 + (x1 - x0) * k, y: y0 + (y1 - y0) * k, shape: { k: 'circle', r: 12 }, warn: 1, active: 0.15, dmg: 1, knock: 120, style: 'scar' }));
    }
    if (this.phase === 2) {
      // Echo Rewind: an afterimage replays the dash backwards
      world.addEffect(new Hazard({ x: x1, y: y1, shape: { k: 'line', x1: x0, y1: y0, w: 18 }, warn: 1.05, active: 0.22, dmg: 1, knock: 200, style: 'beam' }));
      world.fx.push({ t: 'rewindMark', x: x1, y: y1, delay: 1.05 });
    }
    this.vulnerable = 1.2;
    this.dashCd = this.phase === 2 ? 2.4 : 3.2;
    this.enter('recover');
  }
}
