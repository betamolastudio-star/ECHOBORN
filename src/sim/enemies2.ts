import { DT } from '../config/balance.ts';
import { angleTo, dist } from '../core/math.ts';
import type { Hit } from './Actor.ts';
import { Enemy } from './enemies.ts';
import type { EchoCategory } from './echo/types.ts';
import { beamEnd, Hazard, Shard } from './hazards.ts';
import { F_SHOT } from './TileMap.ts';
import type { World } from './World.ts';

// ------------------------------------------------------------------ Phasemoth

/**
 * Dimensional predator. It drifts sideways, marks where it will reappear (a visible
 * ring), phases there, telegraphs a short dive, dives, then sits grounded and
 * vulnerable. Chasing it is pointless; reading the mark is the counter.
 */
export class Phasemoth extends Enemy {
  readonly kind = 'phasemoth';
  private driftFor = 1.4;
  private diveA = 0;
  private diveHit = false;

  constructor(x: number, y: number) {
    super(x, y, 5, 4);
    this.collideMask = F_SHOT; // flies over water, gaps and the void
  }

  protected onSpawned(world: World): void {
    this.enter('drift');
    this.driftFor = world.rng.range(1, 1.8);
  }

  protected think(world: World): void {
    const p = world.player;
    const d = dist(this.x, this.y, p.x, p.y);
    switch (this.state) {
      case 'drift':
        this.setPose(Math.floor(this.poseT * 8) % 2 ? 'idle1' : 'idle0');
        this.strafe(world, p, 70, 46);
        this.facing = angleTo(this.x, this.y, p.x, p.y);
        if (this.stateT > this.driftFor) this.pickMark(world);
        break;
      case 'mark':
        // hovers in place, flickering, while the destination ring fills
        this.vx = this.vy = 0;
        this.setPose('windup');
        this.tele = 'phase';
        this.teleP = this.stateT / 0.65;
        if (this.stateT >= 0.65) {
          world.fx.push({ t: 'blink', x0: this.x, y0: this.y - 8, x1: this.teleX, y1: this.teleY - 8 });
          this.x = this.px = this.teleX;
          this.y = this.py = this.teleY;
          world.sfx('phase', this.x, this.y);
          this.enter('aim');
        }
        break;
      case 'aim':
        this.vx = this.vy = 0;
        this.setPose('windup');
        if (this.stateT < 0.12) this.diveA = angleTo(this.x, this.y, p.x, p.y);
        this.facing = this.diveA;
        this.tele = 'lunge';
        this.teleAngle = this.diveA;
        this.teleP = this.stateT / 0.32;
        if (this.stateT >= 0.32) {
          this.enter('dive');
          this.diveHit = false;
          world.sfx('lunge', this.x, this.y);
        }
        break;
      case 'dive': {
        this.setPose('lunge');
        this.vx = Math.cos(this.diveA) * 240;
        this.vy = Math.sin(this.diveA) * 240;
        if (!this.diveHit && d < this.r + p.r + 3) this.diveHit = world.applyHit(p, { dmg: 1, team: 'enemy', sx: this.x, sy: this.y, knock: 140 }) > 0 || p.iframes > 0;
        if (this.stateT >= 0.22) {
          this.enter('grounded');
          this.vulnerable = 0.95;
        }
        break;
      }
      case 'grounded':
        this.vx *= 0.8;
        this.vy *= 0.8;
        this.setPose('vulnerable');
        if (this.stateT > 0.95) {
          this.enter('drift');
          this.driftFor = world.rng.range(0.9, 1.6);
        }
        break;
      case 'stagger':
        this.setPose('hurt');
        this.vx = this.vy = 0;
        if (this.stateT > 0.2) this.enter('drift');
        break;
    }
    // a hovering moth never sinks into a wall when knocked
    if (!world.isFree(this.x, this.y, this.r, F_SHOT)) this.kvx = this.kvy = 0;
  }

  /** Reappears beside the player, never inside a wall, never on top of them. */
  private pickMark(world: World): void {
    const p = world.player;
    const base = angleTo(p.x, p.y, this.x, this.y);
    for (const turn of [1.9, -1.9, 2.6, -2.6, 1.2, -1.2]) {
      const a = base + turn * (world.rng.chance(0.5) ? 1 : -1);
      const tx = p.x + Math.cos(a) * 48;
      const ty = p.y + Math.sin(a) * 40;
      if (world.isFree(tx, ty, this.r, F_SHOT)) {
        this.teleX = tx;
        this.teleY = ty;
        this.enter('mark');
        world.sfx('phaseMark', tx, ty);
        return;
      }
    }
    this.enter('drift');
    this.driftFor = 0.6;
  }

  protected onHurt(): void {
    if (this.state === 'drift') this.enter('stagger');
  }
}

// ------------------------------------------------------------------ Echo Warden

export const CATEGORY_OF_TAG: Record<string, EchoCategory> = {
  fire: 'flame',
  thorn: 'flame',
  push: 'force',
  anchor: 'force',
  blink: 'space',
  orbit: 'space',
  ghost: 'time',
  phantom: 'time',
  recall: 'time',
};

export const categoryOf = (tags: readonly string[] | undefined): EchoCategory | null => {
  if (!tags) return null;
  for (const t of tags) if (CATEGORY_OF_TAG[t]) return CATEGORY_OF_TAG[t];
  return null;
};

/**
 * Resonance hunter. Three hits of the same echo family within a few seconds make it
 * attune: its halo turns that family's colour and that family deals a quarter
 * damage for 7 seconds. Blades are never resisted; switching echoes always works.
 */
export class EchoWarden extends Enemy {
  readonly kind = 'warden';
  attuned: EchoCategory | null = null;
  /** Residue it has eaten: absorbs the next hits. */
  residueShield = 0;
  absorbResidue(world: World): void {
    this.residueShield = 3;
    world.fx.push({ t: 'heal', x: this.x, y: this.y });
  }
  attuneT = 0;
  private recent: { cat: EchoCategory; t: number }[] = [];
  private sweepA = 0;
  private resonateCd = 3;
  private clock = 0;

  constructor(x: number, y: number) {
    super(x, y, 8, 18);
    this.knockResist = 0.6;
  }

  protected onSpawned(): void {
    this.enter('stalk');
  }

  receiveHit(world: World, hit: Hit): number {
    if (this.residueShield > 0 && this.active && !this.dead && hit.dmg > 0) {
      this.residueShield--;
      world.fx.push({ t: 'tink', x: this.x, y: this.y });
      world.sfx('tink', this.x, this.y);
      return 0;
    }
    const cat = categoryOf(hit.tags);
    if (cat && this.active && !this.dead) {
      if (cat === this.attuned) hit = { ...hit, dmg: hit.dmg * 0.25 };
      this.recent.push({ cat, t: this.clock });
      this.recent = this.recent.filter((r) => this.clock - r.t < 6);
      const same = this.recent.filter((r) => r.cat === cat).length;
      if (same >= 3 && this.attuned !== cat) {
        this.attuned = cat;
        this.attuneT = 7;
        this.recent = [];
        this.enter('attune');
        world.fx.push({ t: 'attune', x: this.x, y: this.y, cat });
        world.sfx('attune', this.x, this.y);
        world.events.push({ t: 'hint', text: `The Warden has attuned to ${cat} echoes: they barely scratch it now. Switch to another family, or use your blade.` });
      }
    }
    return super.receiveHit(world, hit);
  }

  protected think(world: World): void {
    const p = world.player;
    const d = dist(this.x, this.y, p.x, p.y);
    this.clock += DT;
    if (this.attuneT > 0) {
      this.attuneT -= DT;
      if (this.attuneT <= 0) this.attuned = null;
    }
    if (this.resonateCd > 0) this.resonateCd -= DT;
    switch (this.state) {
      case 'stalk':
        this.setPose('walk');
        this.facing = angleTo(this.x, this.y, p.x, p.y);
        this.steer(world, p.x, p.y, 28);
        if (this.attuned && this.resonateCd <= 0 && d < 70) {
          this.enter('resonate');
          world.addEffect(new Hazard({ x: this.x, y: this.y, shape: { k: 'circle', r: 52 }, warn: 0.8, active: 0.12, dmg: 1, knock: 200, style: 'resonance' }));
        } else if (d < 40) {
          this.enter('sweep');
          this.sweepA = angleTo(this.x, this.y, p.x, p.y);
          world.addEffect(new Hazard({ x: this.x, y: this.y, shape: { k: 'sector', angle: this.sweepA, arc: 2.4, r: 42 }, warn: 0.62, active: 0.1, dmg: 1, knock: 170, style: 'slash' }));
          world.sfx('wardenTele', this.x, this.y);
        }
        break;
      case 'sweep':
        this.vx = this.vy = 0;
        this.facing = this.sweepA;
        this.setPose(this.stateT < 0.62 ? 'windup' : 'lunge');
        if (this.stateT > 1.25) this.enter('stalk');
        break;
      case 'resonate':
        this.vx = this.vy = 0;
        this.setPose('attune');
        if (this.stateT > 1.1) {
          this.resonateCd = 5;
          this.enter('stalk');
        }
        break;
      case 'attune':
        this.vx = this.vy = 0;
        this.setPose('attune');
        if (this.stateT > 0.7) this.enter('stalk');
        break;
    }
  }
}

// ------------------------------------------------------------------ Fracture Sentinel

/**
 * Living crystal turret. It alternates a tracking beam (cover and Thorn walls block
 * it) and a fan of shards (Orbit swats them, Pulse returns them), then vents and is
 * vulnerable. Standing next to it triggers a short ground pulse.
 */
export class FractureSentinel extends Enemy {
  readonly kind = 'sentinel';
  private aimA = 0;
  private next: 'beam' | 'fan' = 'beam';

  constructor(x: number, y: number) {
    super(x, y, 8, 11);
    this.knockResist = 1;
  }

  protected onSpawned(): void {
    this.enter('dormant');
  }

  protected think(world: World): void {
    const p = world.player;
    const d = dist(this.x, this.y, p.x, p.y);
    this.vx = this.vy = 0;
    const sees = d < 170 && world.lineClear(this.x, this.y - 12, p.x, p.y);
    switch (this.state) {
      case 'dormant':
        this.setPose('idle0');
        if (sees) this.enter('wake');
        break;
      case 'wake':
        this.setPose('idle1');
        if (this.stateT > 0.5) this.enter(d < 28 ? 'pulse' : this.next === 'beam' ? 'aimBeam' : 'aimFan');
        break;
      case 'aimBeam':
        this.setPose('windup');
        if (this.stateT < 0.6) this.aimA = angleTo(this.x, this.y - 12, p.x, p.y);
        this.facing = this.aimA;
        this.tele = 'beam';
        this.teleAngle = this.aimA;
        this.teleP = this.stateT / 0.95;
        if (this.stateT >= 0.95) {
          const end = beamEnd(world, this.x, this.y - 12, this.aimA, 220);
          world.addEffect(new Hazard({ x: this.x, y: this.y - 12, shape: { k: 'line', x1: end.x, y1: end.y, w: 8 }, warn: 0, active: 0.14, dmg: 1, knock: 120, style: 'beam' }));
          this.next = 'fan';
          this.enter('fire');
        }
        break;
      case 'aimFan':
        this.setPose('windup');
        if (this.stateT < 0.5) this.aimA = angleTo(this.x, this.y - 12, p.x, p.y);
        this.facing = this.aimA;
        this.tele = 'fan';
        this.teleAngle = this.aimA;
        this.teleP = this.stateT / 0.85;
        if (this.stateT >= 0.85) {
          for (let i = -2; i <= 2; i++) world.addEffect(new Shard(this.x, this.y - 12, this.aimA + i * 0.26, 125));
          world.sfx('shards', this.x, this.y);
          this.next = 'beam';
          this.enter('fire');
        }
        break;
      case 'fire':
        this.setPose('lunge');
        if (this.stateT > 0.25) {
          this.enter('vent');
          this.vulnerable = 1.3;
        }
        break;
      case 'vent':
        this.setPose('vulnerable');
        if (this.stateT > 1.3) this.enter(sees ? (d < 28 ? 'pulse' : this.next === 'beam' ? 'aimBeam' : 'aimFan') : 'dormant');
        break;
      case 'pulse':
        this.setPose('windup');
        if (this.stateT < DT * 1.5) world.addEffect(new Hazard({ x: this.x, y: this.y, shape: { k: 'circle', r: 34 }, warn: 0.55, active: 0.1, dmg: 1, knock: 210, style: 'resonance' }));
        if (this.stateT > 0.8) this.enter('wake');
        break;
    }
  }
}
