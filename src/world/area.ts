import type { MusicTrack } from '../audio/Audio.ts';
import { TILE } from '../config/balance.ts';
import { BOSS_REWARD, dropBossRewards, FracturedKnight, RootboundSentinel } from '../sim/bosses.ts';
import type { EchoId } from '../sim/echo/types.ts';
import { ENEMY_FACTORY, type Enemy } from '../sim/enemies.ts';
import { EchoWarden, FractureSentinel, Phasemoth } from '../sim/enemies2.ts';
import { Gate, Pickup } from '../sim/props.ts';
import type { World } from '../sim/World.ts';
import { makeElite, type EliteTrait } from '../sim/elite.ts';

export type AreaId = 'grove' | 'crossing' | 'refuge' | 'expedition' | 'stacks';

/** Spawn kinds: s skitterling, e emberling, h thudhorn, m phasemoth, w warden, t sentinel, R rootbound, K knight. */
export type SpawnKind = 's' | 'e' | 'h' | 'm' | 'w' | 't' | 'R' | 'K';
export type Spawn = { k: SpawnKind; x: number; y: number; elite?: string };

const FACTORY: Record<SpawnKind, (x: number, y: number) => Enemy> = {
  ...(ENEMY_FACTORY as Record<'s' | 'e' | 'h', (x: number, y: number) => Enemy>),
  m: (x, y) => new Phasemoth(x, y),
  w: (x, y) => new EchoWarden(x, y),
  t: (x, y) => new FractureSentinel(x, y),
  R: (x, y) => new RootboundSentinel(x, y),
  K: (x, y) => new FracturedKnight(x, y),
};

export const sp = (k: SpawnKind) => (x: number, y: number): Spawn => ({ k, x, y });

export interface EncounterDef {
  id: string;
  /** Trigger rectangle in tiles (inclusive). */
  area: [number, number, number, number];
  waves: Spawn[][];
  /** The last enemy of the first wave carries this Echo. */
  drop?: EchoId;
  lock?: string;
  /** Gates opened for good once cleared (e.g. a boss guarding a path). */
  opens?: string;
  /** Health multiplier for every enemy (Challenge Mode). */
  hpMul?: number;
  /** Elites spawned by this encounter show a boss bar with this name. */
  eliteBoss?: string;
}

export class EncounterRun {
  readonly def: EncounterDef;
  state: 'idle' | 'active' | 'between' | 'done' = 'idle';
  wave = 0;
  enemies: Enemy[] = [];
  private betweenT = 0;
  constructor(def: EncounterDef, done: boolean) {
    this.def = def;
    if (done) this.state = 'done';
  }

  update(world: World): void {
    if (this.state === 'done') return;
    const p = world.player;
    if (this.state === 'idle') {
      const [x0, y0, x1, y1] = this.def.area;
      const tx = p.x / TILE;
      const ty = p.y / TILE;
      if (p.state !== 'dead' && tx >= x0 && tx <= x1 + 1 && ty >= y0 && ty <= y1 + 1) this.start(world);
      return;
    }
    if (this.state === 'between') {
      if (!p.frozen) this.betweenT -= 1 / 60;
      if (this.betweenT <= 0) this.spawnWave(world);
      return;
    }
    // enemies spawned mid-fight (a splitting elite's Skitterlings) belong to this encounter too
    for (const en of world.enemies) if (en.encounter === this.def.id && !en.removed && !this.enemies.includes(en)) this.enemies.push(en);
    const alive = this.enemies.filter((en) => !en.dead);
    if (this.wave === 0 && this.def.drop && alive.length === 1 && !world.player.owned.has(this.def.drop)) alive[0].dropEcho = this.def.drop;
    if (alive.length === 0) {
      if (this.wave === 0) this.guaranteeDrop(world);
      if (this.wave + 1 < this.def.waves.length) {
        this.wave++;
        this.state = 'between';
        this.betweenT = 2.2;
      } else {
        this.state = 'done';
        this.setLock(world, true);
        if (this.def.opens) for (const g of world.props) if (g instanceof Gate && g.group === this.def.opens) g.setOpen(world, true);
        world.events.push({ t: 'encounterClear', id: this.def.id });
      }
    }
  }

  /**
   * The wave carrying a story Echo must always leave it behind, even when its last
   * enemies die on the same tick (nobody was ever "the last one alive").
   */
  private guaranteeDrop(world: World): void {
    const id = this.def.drop;
    if (!id || world.player.owned.has(id) || world.pickups.some((q) => q.echo === id)) return;
    const last = this.enemies[this.enemies.length - 1];
    const at = world.findFreeNear(last?.x ?? world.player.x, last?.y ?? world.player.y, 4) ?? { x: world.player.x, y: world.player.y };
    world.addPickup(new Pickup(at.x, at.y, 'echo', id));
  }

  /** On load: a cleared encounter whose Echo (or boss reward) was never picked up offers it again. */
  restoreDrop(world: World): void {
    const reward = BOSS_REWARD[this.def.id];
    if (this.state === 'done' && reward) {
      const [x0, y0, x1, y1] = this.def.area;
      dropBossRewards(world, ((x0 + x1) / 2) * TILE + 8, ((y0 + y1) / 2) * TILE + 8, reward, 'thorn');
    }
    const id = this.def.drop;
    if (this.state !== 'done' || !id || world.player.owned.has(id)) return;
    const [x0, y0, x1, y1] = this.def.area;
    const at = world.findFreeNear(((x0 + x1) / 2) * TILE + 8, ((y0 + y1) / 2) * TILE + 8, 4);
    if (at) world.addPickup(new Pickup(at.x, at.y, 'echo', id));
  }

  private start(world: World): void {
    this.wave = 0;
    this.setLock(world, false);
    this.spawnWave(world);
    world.events.push({ t: 'encounterStart', id: this.def.id });
  }

  private spawnWave(world: World): void {
    this.state = 'active';
    this.enemies = this.def.waves[this.wave].map((s) => {
      const en = FACTORY[s.k](s.x * TILE + 8, s.y * TILE + 8);
      en.encounter = this.def.id;
      if (this.def.hpMul && this.def.hpMul !== 1) {
        en.maxHp = Math.round(en.maxHp * this.def.hpMul);
        en.hp = en.maxHp;
      }
      if (s.elite) {
        makeElite(en, s.elite as EliteTrait);
        if (this.def.eliteBoss) en.boss = this.def.eliteBoss;
      }
      world.addEnemy(en);
      world.fx.push({ t: 'spawn', x: en.x, y: en.y });
      return en;
    });
    world.sfx('spawn');
  }

  private setLock(world: World, open: boolean): void {
    if (!this.def.lock) return;
    for (const g of world.props) if (g instanceof Gate && g.group === this.def.lock) g.setOpen(world, open);
  }

  /** Called when the player dies mid-fight: the encounter resets cleanly. */
  reset(world: World): void {
    if (this.state === 'done' || this.state === 'idle') return;
    for (const en of this.enemies) en.removed = true;
    this.enemies = [];
    this.state = 'idle';
    this.setLock(world, true);
  }
}

export interface Area {
  id: AreaId;
  world: World;
  /** Where a new game, or a fall with no lantern lit, begins. */
  start: { x: number; y: number };
  /** Arrival points keyed by the area you come from. */
  arrivals: Partial<Record<AreaId, { x: number; y: number }>>;
  encounters: EncounterRun[];
  rift?: { x: number; y: number };
  music: MusicTrack;
  /** Display name for the transition banner. */
  name: string;
  onPlayerDied(): void;
  /** Area-specific contextual hint, or null. Called a few times per second. */
  hint(world: World): string | null;
}

/** Removes hostile leftovers and resets fights after a fall. */
export function resetAfterDeath(world: World, encounters: EncounterRun[]): void {
  for (const enc of encounters) enc.reset(world);
  world.effects = world.effects.filter((fx) => !fx.hostile && fx.kind !== 'bomb' && fx.kind !== 'hazard' && fx.kind !== 'shard');
}
