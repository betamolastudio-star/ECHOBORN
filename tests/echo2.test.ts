import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allFusions, ECHOES, getFusion } from '../src/sim/echo/data.ts';
import { castEcho, FusionCtx, PAIR_OVERRIDES } from '../src/sim/echo/caster.ts';
import { ALL_ECHOES, type EchoId } from '../src/sim/echo/types.ts';
import { Dummy, profileFusion, type FusionProfile } from '../src/sim/echo/profile.ts';
import { OrbitGroup, RecallDisc, Zone } from '../src/sim/echo/prims.ts';
import { EnemyBomb } from '../src/sim/echo/effects.ts';
import { emptyInput } from '../src/sim/input.ts';
import { TileMap } from '../src/sim/TileMap.ts';
import { World } from '../src/sim/World.ts';
import { ECHO_BAL } from '../src/config/balance.ts';

function arena(): World {
  const rows = Array.from({ length: 22 }, (_, y) => Array.from({ length: 34 }, (_, x) => (x === 0 || y === 0 || x === 33 || y === 21 ? '#' : '.')).join(''));
  return new World(new TileMap(rows), 120, 176, 5);
}
const run = (w: World, n: number) => {
  for (let i = 0; i < n; i++) w.step(emptyInput());
};
const dummy = (w: World, x: number, y: number, heavy = false) => {
  const d = new Dummy(x, y, heavy);
  d.state = 'idle';
  d.active = true;
  w.addEnemy(d);
  return d;
};
const cast = (w: World, c: EchoId, i: EchoId | null, tx = 190, ty = 176) =>
  castEcho(w, { carrier: c, infusion: i, x: w.player.x, y: w.player.y, angle: Math.atan2(ty - w.player.y, tx - w.player.x), tx, ty, power: 1, replay: false });

const PAIRS: [EchoId, EchoId][] = [];
for (const a of ALL_ECHOES) for (const b of ALL_ECHOES) if (a !== b) PAIRS.push([a, b]);

test('8 echoes, 56 ordered fusions, every one hand-named and unique', () => {
  assert.equal(ALL_ECHOES.length, 8);
  assert.equal(allFusions().length, 56);
  assert.equal(new Set(allFusions().map((f) => f.name)).size, 56);
  for (const f of allFusions()) assert.ok(f.text.length > 20 && !/touched/.test(f.name), f.name);
});

const profiles = new Map<string, FusionProfile>(PAIRS.map(([a, b]) => [`${a}>${b}`, profileFusion(a, b)]));

test('every fusion runs in the standard scenario and affects the fight', () => {
  for (const [k, p] of profiles) {
    for (const v of [p.damage, p.control, p.mobility]) assert.ok(Number.isFinite(v), `${k} finite`);
    assert.ok(p.damage > 0 || p.control > 0 || p.mobility > 20 || p.defense > 0, `${k} does something`);
  }
});

const signature = (k: string) => {
  const p = profiles.get(k)!;
  return JSON.stringify([p.kinds.slice().sort(), p.events, Math.round(p.damage), Math.round(p.control), Math.round(p.mobility / 10), p.reach, p.defense]);
};

test('reversing the order of the two echoes always changes the behaviour', () => {
  for (const [a, b] of PAIRS) assert.notEqual(signature(`${a}>${b}`), signature(`${b}>${a}`), `${a}>${b} vs ${b}>${a}`);
});

test('all 56 behaviour signatures are distinct', () => {
  const seen = new Map<string, string>();
  for (const [a, b] of PAIRS) {
    const s = signature(`${a}>${b}`);
    assert.ok(!seen.has(s), `${a}>${b} duplicates ${seen.get(s)}`);
    seen.set(s, `${a}>${b}`);
  }
});

test('balance: no fusion dominates on damage per resonance; control, mobility and defense all have options', () => {
  const all = [...profiles.values()];
  const dpc = all.map((p) => p.damage / p.cost).sort((x, y) => x - y);
  const median = dpc[Math.floor(dpc.length / 2)];
  for (const p of all) assert.ok(p.damage / p.cost <= median * 4, `${p.key} damage/cost ${(p.damage / p.cost).toFixed(3)} vs median ${median.toFixed(3)}`);
  assert.ok(Math.max(...all.map((p) => p.control)) >= 4, 'some fusion is a strong controller');
  assert.ok(Math.max(...all.map((p) => p.mobility)) >= 50, 'some fusion is a strong mover');
  assert.ok(all.filter((p) => p.defense > 0).length >= 6, 'several fusions stop projectiles');
});

test('pair overrides are few: composition does the work', () => {
  assert.ok(Object.keys(PAIR_OVERRIDES).length <= 10);
});

test('Briar Gate and Razor Departure are genuinely different', () => {
  const a = profiles.get('thorn>blink')!;
  const b = profiles.get('blink>thorn')!;
  assert.ok(a.mobility > 40 && b.mobility > 40, `both move you (${a.mobility}, ${b.mobility})`);
  assert.notEqual(signature('thorn>blink'), signature('blink>thorn'));
});

test('Thorn walls block enemies and stop bombs', () => {
  const w = arena();
  const d = dummy(w, 200, 176);
  cast(w, 'thorn', null, 170, 176);
  run(w, 10);
  const zone = w.effects.find((e) => e instanceof Zone) as Zone;
  assert.ok(zone, 'wall exists');
  for (let i = 0; i < 40; i++) {
    d.vx = -60;
    d.integrate(w);
  }
  assert.ok(d.x > zone.x, `blocked at the wall (${d.x.toFixed(1)} vs wall ${zone.x.toFixed(1)})`);
  const bomb = new EnemyBomb(240, 176, 120, 176, 0.5, 0.5, 18);
  w.effects.push(bomb);
  run(w, 40);
  assert.ok(bomb.dead && !bomb.landed, 'bomb stopped by the wall');
});

test('an enemy standing where a wall grows can always walk out', () => {
  const w = arena();
  const d = dummy(w, 170, 176);
  cast(w, 'thorn', null, 170, 176);
  run(w, 10);
  const x0 = d.x;
  for (let i = 0; i < 30; i++) {
    d.vx = 60;
    d.integrate(w);
  }
  assert.ok(d.x > x0 + 10);
});

test('Anchor roots normal enemies, only slows heavy ones', () => {
  const w = arena();
  const light = dummy(w, 180, 176);
  cast(w, 'anchor', null, 180, 176);
  run(w, 20);
  assert.ok(light.rootT > 0);
  const w2 = arena();
  const heavy = dummy(w2, 180, 176, true);
  cast(w2, 'anchor', null, 180, 176);
  run(w2, 20);
  assert.equal(heavy.rootT, 0);
  assert.ok(heavy.slowT > 0);
});

test('Orbit cores intercept an incoming bomb and vanish if the player falls', () => {
  const w = arena();
  cast(w, 'orbit', null);
  const bomb = new EnemyBomb(200, 120, w.player.x, w.player.y, 0.6, 0.5, 18);
  w.effects.push(bomb);
  run(w, 50);
  assert.ok(bomb.dead && !bomb.landed);
  assert.ok(w.effects.some((e) => e instanceof OrbitGroup));
  w.player.hp = 1;
  w.applyHit(w.player, { dmg: 1, team: 'enemy', sx: 0, sy: 0, knock: 0 });
  run(w, 1);
  assert.ok(!w.effects.some((e) => e instanceof OrbitGroup));
});

test('Recall disc flies back along exactly the path it recorded', () => {
  const w = arena();
  const ctx = cast(w, 'recall', 'ember', 200, 150);
  let disc: RecallDisc | undefined;
  const out: { x: number; y: number }[] = [];
  const back: { x: number; y: number }[] = [];
  for (let i = 0; i < 120; i++) {
    run(w, 1);
    disc ??= w.effects.find((e) => e instanceof RecallDisc) as RecallDisc | undefined;
    if (!disc) continue;
    if (disc.phase === 'out') out.push({ x: disc.x, y: disc.y });
    else if (disc.phase === 'back' && !disc.dead) back.push({ x: disc.x, y: disc.y });
  }
  assert.ok(disc && disc.dead, 'disc came home');
  const outRev = out.slice().reverse();
  for (let i = 1; i < Math.min(5, back.length); i++) assert.deepEqual(back[i], outRev[i]);
  assert.deepEqual(
    ctx.log.map((l) => l.ev),
    ['impact', 'end'],
    'Reignition bursts at the turn and at home',
  );
});

test('caps: spamming lasting powers never exceeds the per-family limits', () => {
  const w = arena();
  for (let i = 0; i < 25; i++) {
    for (const c of ['thorn', 'orbit', 'recall', 'mirror'] as EchoId[]) cast(w, c, 'thorn');
    run(w, 2);
    const count = (k: string) => w.effects.filter((e) => e.capKey === k && !e.dead).length;
    assert.ok(count('zone') <= ECHO_BAL.caps.zone, `zones ${count('zone')}`);
    assert.ok(count('orbit') <= ECHO_BAL.caps.orbit, `orbits ${count('orbit')}`);
    assert.ok(count('temporal') <= ECHO_BAL.caps.temporal, `temporal ${count('temporal')}`);
    assert.ok(w.effects.length <= ECHO_BAL.caps.total + 4);
  }
});

test('edge cases: target removed mid-chain, Mirror with no data, movement after death', () => {
  const w = arena();
  const d = dummy(w, 180, 176);
  const ctx = cast(w, 'anchor', 'pulse', 180, 176);
  run(w, 10);
  d.removed = true;
  w.enemies = w.enemies.filter((e) => !e.removed);
  run(w, 200);
  assert.ok(ctx.log.some((l) => l.ev === 'end'), 'the chain still resolves');
  assert.equal(w.effects.filter((e) => !e.dead).length, 0);
  for (const inf of ALL_ECHOES.filter((x) => x !== 'mirror')) {
    const w2 = arena();
    w2.recorder.clear();
    cast(w2, 'mirror', inf);
    run(w2, 600);
    assert.equal(w2.effects.filter((e) => !e.dead).length, 0, `mirror>${inf} cleaned up`);
  }
  const w3 = arena();
  dummy(w3, 170, 176);
  cast(w3, 'orbit', 'blink');
  w3.player.hp = 1;
  w3.applyHit(w3.player, { dmg: 1, team: 'enemy', sx: 0, sy: 0, knock: 0 });
  const x = w3.player.x;
  run(w3, 120);
  assert.equal(w3.player.x, x);
});

test('determinism with all eight echoes', () => {
  const sim = () => {
    const w = arena();
    for (const p of [
      [170, 160],
      [200, 190],
      [230, 170],
    ])
      dummy(w, p[0], p[1]);
    for (let i = 0; i < 600; i++) {
      if (i % 40 === 0) {
        const c = ALL_ECHOES[(i / 40) % 8];
        const inf = ALL_ECHOES[(i / 40 + 3) % 8];
        cast(w, c, inf === c ? null : inf);
      }
      w.step({ ...emptyInput(), moveX: Math.sin(i / 30) * 0.5 });
    }
    return [w.player.x, w.player.y, ...w.enemies.map((e) => e.hp + e.x * 0.001)].map((v) => v.toFixed(4)).join();
  };
  assert.equal(sim(), sim());
});

test('infusion rules still hold for lasting carriers: end fires once', () => {
  const w = arena();
  const ctx = new FusionCtx('pulse', 1, 'thorn', 120, 176, 0);
  ctx.emit(w, 'end', 1, 1);
  ctx.emit(w, 'end', 1, 1);
  assert.equal(ctx.log.length, 1);
  assert.ok(ECHOES.recall.accepts.includes('end'));
  assert.equal(getFusion('anchor', 'orbit').name, 'Gravitational Prison');
});
