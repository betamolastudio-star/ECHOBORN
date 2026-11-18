import { BAL } from '../../config/balance.ts';
import { Enemy } from '../enemies.ts';
import { emptyInput } from '../input.ts';
import { TileMap } from '../TileMap.ts';
import { World } from '../World.ts';
import { castEcho } from './caster.ts';
import { ECHOES, fusionCost } from './data.ts';
import { EnemyBomb, type Effect } from './effects.ts';
import type { EchoId } from './types.ts';

/** A target that never moves or attacks: used to measure powers, never shipped in a level. */
export class Dummy extends Enemy {
  readonly kind = 'dummy';
  constructor(x: number, y: number, heavy = false) {
    super(x, y, heavy ? 9 : 6, 999);
    if (heavy) this.knockResist = 0.75;
  }
  protected onSpawned(): void {
    this.enter('idle');
  }
  protected think(): void {
    this.vx = this.vy = 0;
  }
}

export interface FusionProfile {
  key: string;
  damage: number;
  /** Enemy-seconds spent rooted or slowed. */
  control: number;
  /** Player displacement caused by the power (px). */
  mobility: number;
  /** Distinct enemies affected. */
  reach: number;
  /** Hostile projectiles stopped. */
  defense: number;
  cost: number;
  cooldown: number;
  /** Effect kinds spawned, in order of first appearance (behaviour signature). */
  kinds: string[];
  /** Infusion events that fired. */
  events: string[];
}

function arena(): World {
  const w = 34;
  const h = 22;
  const rows = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => (x === 0 || y === 0 || x === w - 1 || y === h - 1 ? '#' : '.')).join(''));
  return new World(new TileMap(rows), 120, 176, 99);
}

/**
 * Standard scenario: 4 dummies in front of the player (one heavy), a recorded walk
 * and slash for Mirror, and an incoming bomb for defensive powers. Fully deterministic.
 */
export function profileFusion(carrier: EchoId, infusion: EchoId | null, seconds = 6): FusionProfile {
  const w = arena();
  const p = w.player;
  const kinds: string[] = [];
  const orig = w.addEffect.bind(w);
  w.addEffect = (e: Effect) => {
    if (!kinds.includes(e.kind)) kinds.push(e.kind);
    orig(e);
  };
  const dummies = [new Dummy(176, 168), new Dummy(196, 186), new Dummy(214, 166), new Dummy(160, 196, true)];
  for (const d of dummies) {
    d.state = 'idle';
    d.active = true;
    w.addEnemy(d);
  }
  // a short recorded history: walk toward the dummies and slash once
  for (let i = 0; i < 70; i++) w.step({ ...emptyInput(), moveX: i < 50 ? 0.6 : 0, attack: i === 55, aimX: 180, aimY: 176 });
  const x0 = p.x;
  const y0 = p.y;
  const hp0 = dummies.map((d) => d.hp);
  // an incoming bomb, lobbed at the player, tests interception
  const bomb = new EnemyBomb(150, 150, p.x, p.y, 0.9, 0.5, 18);
  w.effects.push(bomb);
  const ctx = castEcho(w, { carrier, infusion, x: p.x, y: p.y, angle: 0, tx: 190, ty: 176, power: 1, replay: false });
  let control = 0;
  let moved = 0;
  let lastX = x0; // instant moves (Blink) happen inside the cast itself
  let lastY = y0;
  for (let i = 0; i < seconds * 60; i++) {
    w.step(emptyInput());
    for (const d of dummies) if (d.rootT > 0 || d.slowT > 0) control += 1 / 60;
    moved += Math.hypot(p.x - lastX, p.y - lastY);
    lastX = p.x;
    lastY = p.y;
  }
  const damage = dummies.reduce((s, d, i) => s + (hp0[i] - d.hp), 0);
  const reach = dummies.filter((d, i) => d.hp < hp0[i] || d.rootT > 0 || d.slowT > 0).length;
  void x0;
  void y0;
  const defense = (bomb.dead && !bomb.landed) || bomb.reflected ? 1 : 0;
  return {
    key: infusion ? `${carrier}>${infusion}` : carrier,
    damage: Math.round(damage * 10) / 10,
    control: Math.round(control * 10) / 10,
    mobility: Math.round(moved),
    reach,
    defense,
    cost: fusionCost(carrier, infusion, BAL.resonance.fusionPayloadCostFactor),
    cooldown: ECHOES[carrier].cooldown,
    kinds,
    events: ctx.log.map((l) => l.ev),
  };
}
