import { DT } from '../config/balance.ts';
import { angleTo, dist } from '../core/math.ts';
import { Actor, type Hit } from './Actor.ts';
import { EnemyBomb, Wave } from './echo/effects.ts';
import type { EchoId } from './echo/types.ts';
import { Pickup } from './props.ts';
import type { World } from './World.ts';

export type TeleKind = 'lunge' | 'throw' | 'charge' | 'slam' | 'phase' | 'beam' | 'fan' | null;

export abstract class Enemy extends Actor {
  readonly team = 'enemy' as const;
  abstract readonly kind: string;
  active = false;
  removed = false;
  state = 'spawn';
  stateT = 0;
  deathT = 0;
  /** Echo dropped on death (scripted encounters set this). */
  dropEcho: EchoId | null = null;
  encounter: string | null = null;
  /** Telegraph info for the renderer. */
  tele: TeleKind = null;
  teleP = 0;
  teleAngle = 0;
  /** Telegraphed destination (Phasemoth reappearance). */
  teleX = 0;
  teleY = 0;
  /** Bosses show a health bar and are announced. */
  boss: string | null = null;
  /** Takes extra damage while > 0 (stunned). */
  vulnerable = 0;
  /** Training targets: ignored by music, objectives and "is a fight on" checks. */
  passive = false;
  /** Expedition elites (see elite.ts): trait name, shield points, speed, death effect. */
  elite: string | null = null;
  eliteShield = 0;
  speedMul = 1;
  onDeathExtra: ((world: World) => void) | null = null;
  /** Distinct fusions that hurt this enemy (the "Twofold" challenge). */
  fusionHits = new Set<string>();
  private stuckT = 0;
  private lastX = 0;
  private lastY = 0;
  protected strafeSign = 1;

  constructor(x: number, y: number, r: number, hp: number) {
    super(x, y, r, hp);
    this.lastX = x;
    this.lastY = y;
  }

  protected enter(s: string): void {
    this.state = s;
    this.stateT = 0;
    this.tele = null;
  }

  update(world: World): void {
    this.preStep();
    this.stateT += DT;
    if (this.vulnerable > 0) this.vulnerable -= DT;
    if (this.state === 'spawn') {
      this.setPose('spawn');
      this.iframes = 0.1;
      if (this.stateT > 0.55) {
        this.active = true;
        this.strafeSign = world.rng.chance(0.5) ? 1 : -1;
        this.onSpawned(world);
      }
      return;
    }
    if (this.dead) {
      this.deathT += DT;
      this.vx = this.vy = 0;
      this.integrate(world);
      if (this.deathT > 0.5) this.removed = true;
      return;
    }
    this.think(world);
    const blocked = this.integrate(world);
    this.trackStuck(world, blocked);
  }

  /** Hasty elites move faster: applied to each step, never written back into vx/vy (states
   *  that only damp the previous velocity would otherwise compound it every tick). */
  override get speedFactor(): number {
    return super.speedFactor * this.speedMul;
  }

  protected abstract onSpawned(world: World): void;
  protected abstract think(world: World): void;

  /** Moves toward a point, probing around obstacles. */
  protected steer(world: World, tx: number, ty: number, speed: number): void {
    const base = angleTo(this.x, this.y, tx, ty);
    const offsets = [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8];
    for (const o of offsets) {
      const a = base + o * this.strafeSign;
      if (world.isFree(this.x + Math.cos(a) * (this.r + 6), this.y + Math.sin(a) * (this.r + 6), this.r)) {
        this.vx = Math.cos(a) * speed;
        this.vy = Math.sin(a) * speed;
        return;
      }
    }
    this.vx = this.vy = 0;
  }

  protected strafe(world: World, around: Actor, keep: number, speed: number): void {
    const a = angleTo(around.x, around.y, this.x, this.y);
    const d = dist(this.x, this.y, around.x, around.y);
    const tangent = a + (Math.PI / 2) * this.strafeSign;
    const radial = (keep - d) * 0.05;
    const vx = Math.cos(tangent) + Math.cos(a) * radial;
    const vy = Math.sin(tangent) + Math.sin(a) * radial;
    const l = Math.hypot(vx, vy) || 1;
    const nx = this.x + (vx / l) * (this.r + 6);
    const ny = this.y + (vy / l) * (this.r + 6);
    if (!world.isFree(nx, ny, this.r)) this.strafeSign *= -1;
    this.vx = (vx / l) * speed;
    this.vy = (vy / l) * speed;
  }

  /** If an enemy makes no progress for a while it picks a new strafe side. */
  private trackStuck(world: World, blocked: boolean): void {
    const moved = Math.hypot(this.x - this.lastX, this.y - this.lastY);
    const wants = Math.hypot(this.vx, this.vy) > 5;
    if (wants && (blocked || moved < 0.05)) this.stuckT += DT;
    else this.stuckT = Math.max(0, this.stuckT - DT);
    this.lastX = this.x;
    this.lastY = this.y;
    if (this.stuckT > 0.6) {
      this.stuckT = 0;
      this.strafeSign *= -1;
      const a = world.rng.range(0, Math.PI * 2);
      this.kvx = Math.cos(a) * 60;
      this.kvy = Math.sin(a) * 60;
    }
  }

  receiveHit(world: World, hit: Hit): number {
    if (!this.active) return 0;
    if (this.elite && hit.team === 'player' && world.hitSrc) this.fusionHits.add(world.hitSrc);
    if (this.eliteShield > 0 && hit.dmg > 0 && !this.dead) {
      const absorbed = Math.min(this.eliteShield, hit.dmg);
      this.eliteShield -= absorbed;
      hit = { ...hit, dmg: hit.dmg - absorbed };
      if (hit.dmg <= 0) {
        world.fx.push({ t: 'tink', x: this.x, y: this.y });
        world.sfx('tink', this.x, this.y);
        return 0;
      }
    }
    const h = this.vulnerable > 0 ? { ...hit, dmg: hit.dmg * 1.5 } : hit;
    const dealt = super.receiveHit(world, h);
    if (dealt > 0 && !this.dead) this.onHurt(world, hit);
    return dealt;
  }

  protected onHurt(_world: World, _hit: Hit): void {}

  die(world: World): void {
    this.dead = true;
    this.tele = null;
    world.fx.push({ t: 'death', x: this.x, y: this.y, kind: this.kind });
    world.events.push({ t: 'enemyKilled', kind: this.kind, elite: this.elite !== null, fusions: this.fusionHits.size });
    world.player.onEnemyKilled();
    this.onDeathExtra?.(world);
    world.sfx('enemyDie', this.x, this.y);
    const at = world.findFreeNear(this.x, this.y, 4) ?? { x: world.player.x, y: world.player.y };
    if (this.dropEcho) world.addPickup(new Pickup(at.x, at.y, 'echo', this.dropEcho));
    else if (world.player.hp < world.player.maxHp && world.rng.chance(0.25)) world.addPickup(new Pickup(at.x, at.y, 'mote', null));
  }
}

// ------------------------------------------------------------------ Skitterling

/** Chaser: circles the player, telegraphs, then lunges in a straight line. */
export class Skitterling extends Enemy {
  readonly kind = 'skitterling';
  private lungeA = 0;
  private lungeHit = false;
  private circleFor = 1;

  constructor(x: number, y: number) {
    super(x, y, 5, 3);
  }

  protected onSpawned(world: World): void {
    this.enter('approach');
    this.circleFor = world.rng.range(0.5, 1.3);
  }

  protected think(world: World): void {
    const p = world.player;
    const d = dist(this.x, this.y, p.x, p.y);
    switch (this.state) {
      case 'approach':
        this.setPose('walk');
        this.steer(world, p.x, p.y, 72);
        this.facing = angleTo(this.x, this.y, p.x, p.y);
        if (d < 56) {
          this.enter('circle');
          this.circleFor = world.rng.range(0.5, 1.3);
        }
        break;
      case 'circle':
        this.setPose('walk');
        this.strafe(world, p, 44, 58);
        this.facing = angleTo(this.x, this.y, p.x, p.y);
        if (d > 80) this.enter('approach');
        else if (this.stateT > this.circleFor && world.lineClear(this.x, this.y, p.x, p.y)) {
          this.enter('windup');
          world.sfx('skitterTele', this.x, this.y);
        }
        break;
      case 'windup': {
        this.vx = this.vy = 0;
        this.setPose('windup');
        // tracks the player during the first part of the wind-up, then commits
        if (this.stateT < 0.25) this.lungeA = angleTo(this.x, this.y, p.x, p.y);
        this.facing = this.lungeA;
        this.tele = 'lunge';
        this.teleAngle = this.lungeA;
        this.teleP = this.stateT / 0.45;
        if (this.stateT >= 0.45) {
          this.enter('lunge');
          this.lungeHit = false;
          world.sfx('lunge', this.x, this.y);
        }
        break;
      }
      case 'lunge': {
        this.setPose('lunge');
        const sp = 220 * (1 - this.stateT / 0.32) + 40;
        this.vx = Math.cos(this.lungeA) * sp;
        this.vy = Math.sin(this.lungeA) * sp;
        if (!this.lungeHit && dist(this.x, this.y, p.x, p.y) < this.r + p.r + 3) {
          this.lungeHit = world.applyHit(p, { dmg: 1, team: 'enemy', sx: this.x, sy: this.y, knock: 150 }) > 0 || p.iframes > 0;
        }
        if (this.stateT >= 0.32) this.enter('recover');
        break;
      }
      case 'recover':
        this.setPose('idle');
        this.vx *= 0.85;
        this.vy *= 0.85;
        if (this.stateT > 0.6) {
          this.enter('circle');
          this.circleFor = world.rng.range(0.7, 1.6);
        }
        break;
      case 'stagger':
        this.setPose('hurt');
        this.vx = this.vy = 0;
        if (this.stateT > 0.28) this.enter('circle');
        break;
    }
  }

  protected onHurt(): void {
    if (this.state !== 'lunge') this.enter('stagger');
  }
}

// ------------------------------------------------------------------ Emberling

/** Artillery: keeps its distance and lobs bombs that land on a visible marker. */
export class Emberling extends Enemy {
  readonly kind = 'emberling';
  private reload = 1.2;

  constructor(x: number, y: number) {
    super(x, y, 6, 4);
  }

  protected onSpawned(world: World): void {
    this.enter('keep');
    this.reload = world.rng.range(0.6, 1.2);
  }

  protected think(world: World): void {
    const p = world.player;
    const d = dist(this.x, this.y, p.x, p.y);
    this.facing = angleTo(this.x, this.y, p.x, p.y);
    switch (this.state) {
      case 'keep':
        this.reload -= DT;
        this.setPose('walk');
        if (d < 40) {
          this.enter('hop');
        } else if (d > 115) this.steer(world, p.x, p.y, 40);
        else if (d < 70) this.steer(world, this.x * 2 - p.x, this.y * 2 - p.y, 36);
        else this.strafe(world, p, 90, 22);
        if (this.reload <= 0 && d < 150 && world.lineClear(this.x, this.y, p.x, p.y)) {
          this.enter('charge');
          world.sfx('emberTele', this.x, this.y);
        }
        break;
      case 'hop': {
        this.setPose('lunge');
        const a = angleTo(p.x, p.y, this.x, this.y);
        this.vx = Math.cos(a) * 110;
        this.vy = Math.sin(a) * 110;
        if (this.stateT > 0.3) this.enter('keep');
        break;
      }
      case 'charge':
        this.vx = this.vy = 0;
        this.setPose('windup');
        this.tele = 'throw';
        this.teleP = this.stateT / 0.55;
        if (this.stateT >= 0.55) {
          // aim slightly ahead of the player's movement
          const tx = p.x + p.vx * 0.25;
          const ty = p.y + p.vy * 0.25;
          world.addEffect(new EnemyBomb(this.x, this.y - 6, tx, ty, 0.6, 0.55, 18));
          world.sfx('emberThrow', this.x, this.y);
          this.reload = world.rng.range(1.8, 2.5);
          this.enter('keep');
        }
        break;
      case 'stagger':
        this.setPose('hurt');
        this.vx = this.vy = 0;
        if (this.stateT > 0.25) this.enter('keep');
        break;
    }
  }

  protected onHurt(): void {
    this.enter('stagger');
  }
}

// ------------------------------------------------------------------ Thudhorn

/** Heavy charger: telegraphed straight charges; slams the ground when you're close. Stunned by walls. */
export class Thudhorn extends Enemy {
  readonly kind = 'thudhorn';
  private chargeA = 0;
  private chargeHit = false;
  private chargeCd = 1;
  private slamCd = 0;

  constructor(x: number, y: number) {
    super(x, y, 9, 16);
    this.knockResist = 0.75;
  }

  protected onSpawned(): void {
    this.enter('stalk');
  }

  protected think(world: World): void {
    const p = world.player;
    const d = dist(this.x, this.y, p.x, p.y);
    if (this.chargeCd > 0) this.chargeCd -= DT;
    if (this.slamCd > 0) this.slamCd -= DT;
    switch (this.state) {
      case 'stalk':
        this.setPose('walk');
        this.facing = angleTo(this.x, this.y, p.x, p.y);
        this.steer(world, p.x, p.y, 30);
        if (d < 36 && this.slamCd <= 0) {
          this.enter('slamWind');
          world.sfx('thudTele', this.x, this.y);
        } else if (d < 150 && d > 40 && this.chargeCd <= 0 && world.lineClear(this.x, this.y, p.x, p.y)) {
          this.enter('aim');
          world.sfx('thudTele', this.x, this.y);
        }
        break;
      case 'aim':
        this.vx = this.vy = 0;
        this.setPose('windup');
        if (this.stateT < 0.5) this.chargeA = angleTo(this.x, this.y, p.x, p.y);
        this.facing = this.chargeA;
        this.tele = 'charge';
        this.teleAngle = this.chargeA;
        this.teleP = this.stateT / 0.8;
        if (this.stateT >= 0.8) {
          this.enter('charge');
          this.chargeHit = false;
          world.sfx('charge', this.x, this.y);
        }
        break;
      case 'charge': {
        this.setPose('lunge');
        const sp = Math.min(200, 80 + this.stateT * 500);
        this.vx = Math.cos(this.chargeA) * sp;
        this.vy = Math.sin(this.chargeA) * sp;
        if (!this.chargeHit && dist(this.x, this.y, p.x, p.y) < this.r + p.r + 3) {
          this.chargeHit = world.applyHit(p, { dmg: 2, team: 'enemy', sx: this.x, sy: this.y, knock: 230, heavy: true }) > 0 || p.iframes > 0;
        }
        // hitting a wall stuns it: the opening the fight is built around
        const ahead = world.isFree(this.x + Math.cos(this.chargeA) * 4, this.y + Math.sin(this.chargeA) * 4, this.r);
        if (!ahead && this.stateT > 0.1) {
          this.enter('stunned');
          this.vulnerable = 1.8;
          world.shake(4, 0.25);
          world.sfx('thud', this.x, this.y);
          world.fx.push({ t: 'thud', x: this.x + Math.cos(this.chargeA) * this.r, y: this.y + Math.sin(this.chargeA) * this.r });
        } else if (this.stateT > 1.15) this.enter('skid');
        break;
      }
      case 'skid':
        this.setPose('idle');
        this.vx *= 0.85;
        this.vy *= 0.85;
        if (this.stateT > 0.55) {
          this.chargeCd = world.rng.range(1.4, 2.4);
          this.enter('stalk');
        }
        break;
      case 'stunned':
        this.setPose('stunned');
        this.vx = this.vy = 0;
        if (this.stateT > 1.8) {
          this.chargeCd = world.rng.range(1.2, 2);
          this.enter('stalk');
        }
        break;
      case 'slamWind':
        this.vx = this.vy = 0;
        this.setPose('windup');
        this.tele = 'slam';
        this.teleP = this.stateT / 0.6;
        if (this.stateT >= 0.6) {
          world.addEffect(new Wave({ x: this.x, y: this.y, radius: 40, expand: 0.2, dmg: 1, knock: 210, team: 'enemy', reflect: false }));
          world.shake(3, 0.2);
          this.slamCd = 2.4;
          this.enter('recover');
        }
        break;
      case 'recover':
        this.setPose('idle');
        if (this.stateT > 0.6) this.enter('stalk');
        break;
    }
  }
}

export const ENEMY_FACTORY: Record<string, (x: number, y: number) => Enemy> = {
  s: (x, y) => new Skitterling(x, y),
  e: (x, y) => new Emberling(x, y),
  h: (x, y) => new Thudhorn(x, y),
};
