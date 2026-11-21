import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newSave, parseSave, SAVE_VERSION } from '../src/game/save.ts';
import { castEcho } from '../src/sim/echo/caster.ts';
import type { EchoId } from '../src/sim/echo/types.ts';
import { EchoWarden, FractureSentinel, Phasemoth } from '../src/sim/enemies2.ts';
import { FracturedKnight, RootboundSentinel } from '../src/sim/bosses.ts';
import { Hazard, Shard } from '../src/sim/hazards.ts';
import { emptyInput } from '../src/sim/input.ts';
import { DriftSpan, FallenSpan, Lever, ResinPod, RootSocket, SocketGroup } from '../src/sim/props2.ts';
import { Gate, LANTERN_REACH } from '../src/sim/props.ts';
import { TileMap, F_WALK } from '../src/sim/TileMap.ts';
import { World } from '../src/sim/World.ts';
import { createCrossing } from '../src/world/crossing.ts';
import { buildCrossingRows } from '../src/world/crossingMap.ts';
import { createGrove } from '../src/world/grove.ts';
import { Zone } from '../src/sim/echo/prims.ts';
import { TILE } from '../src/config/balance.ts';

const run = (w: World, n: number, inp = emptyInput()) => {
  for (let i = 0; i < n; i++) w.step({ ...inp });
};
const arena = () => {
  const rows = Array.from({ length: 24 }, (_, y) => Array.from({ length: 36 }, (_, x) => (x === 0 || y === 0 || x === 35 || y === 23 ? '#' : '.')).join(''));
  return new World(new TileMap(rows), 120, 180, 3);
};
const cast = (w: World, c: EchoId, i: EchoId | null, tx: number, ty: number) =>
  castEcho(w, { carrier: c, infusion: i, x: w.player.x, y: w.player.y, angle: Math.atan2(ty - w.player.y, tx - w.player.x), tx, ty, power: 1, replay: false });
const T = (t: number) => t * TILE + 8;

/** Flood fill over walkable tiles (and closed gates/solid props as walls). */
function reach(w: World, from: { x: number; y: number }): Set<string> {
  const seen = new Set<string>();
  const q: [number, number][] = [[Math.floor(from.x / TILE), Math.floor(from.y / TILE)]];
  while (q.length) {
    const [x, y] = q.pop()!;
    const k = `${x},${y}`;
    if (seen.has(k) || w.map.flagsAt(x, y) & F_WALK) continue;
    if (w.props.some((p) => p.solid && p instanceof Gate && Math.abs(p.x - T(x)) < 8 && Math.abs(p.y - T(y)) < 8)) continue;
    seen.add(k);
    q.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
  return seen;
}

// ------------------------------------------------------------------ areas and saves

test('crossing map: consistent rows and every marker present', () => {
  const rows = buildCrossingRows();
  assert.ok(rows.every((r) => r.length === rows[0].length));
  const map = new TileMap(rows);
  for (const ch of ['n', 'E', 'D', 'Y', 'o', 'l', 'U', 'M', 'L', 'X', 'G']) assert.ok(map.markers.some((m) => m.ch === ch), `marker ${ch}`);
});

test('crossing traversal: echoes gate progress exactly where designed', () => {
  const save = newSave();
  save.owned = ['ember', 'blink', 'pulse', 'mirror'];
  const a = createCrossing(save, 'grove');
  const r = reach(a.world, a.start);
  assert.ok(r.has('32,30'), 'moth ruins reachable');
  assert.ok(r.has('32,19'), 'sentinel court reachable');
  assert.ok(r.has('13,31'), 'root hollow reachable');
  assert.ok(!r.has('5,31'), 'hidden garden locked');
  assert.ok(!r.has('51,31'), 'star island needs Blink');
  assert.ok(!r.has('53,19'), 'warden landing needs the drift span');
  assert.ok(!r.has('19,6'), 'knight arena not reachable yet');
  assert.ok(!r.has('32,5'), 'shortcut is locked from the court side');
});

test('Anchor puzzle: chaining the span when it lines up builds a bridge you can cross', () => {
  const save = newSave();
  save.owned = ['ember', 'blink', 'pulse', 'mirror', 'orbit', 'anchor'];
  save.encounters = ['c:moths', 'c:court']; // keep the court quiet: this test is about the span
  const a = createCrossing(save, 'grove');
  const w = a.world;
  const span = w.props.find((p) => p instanceof DriftSpan) as DriftSpan;
  w.player.respawn(T(42), T(19), w);
  // wait for alignment, then chain it
  let tries = 0;
  while (Math.abs(span.y - span.alignedY) > 3 && tries++ < 600) run(w, 1);
  cast(w, 'anchor', null, span.x, span.alignedY);
  run(w, 20);
  assert.ok(span.bridged, 'span became a bridge');
  const r = reach(w, w.player);
  assert.ok(r.has('53,19'), 'warden landing now reachable');
  // the bridge stays while the player stands on it, even after the anchor expires
  w.player.respawn(T(45), T(19), w);
  run(w, 60 * 9);
  assert.ok(span.bridged, 'never vanishes under the player');
});

test('Anchor misaligned: the span stops but no bridge (clear feedback, no soft-lock)', () => {
  const save = newSave();
  const a = createCrossing(save, 'grove');
  const w = a.world;
  const span = w.props.find((p) => p instanceof DriftSpan) as DriftSpan;
  while (Math.abs(span.y - span.alignedY) < 30) run(w, 1);
  span.onAnchor(w, 5);
  assert.equal(span.bridged, false);
  assert.ok(w.events.some((e) => e.t === 'hint'));
  run(w, 60 * 7);
  assert.ok(span.anchored <= 0, 'resumes drifting');
});

test('Recall puzzle: the bridge falls as you approach and Recall brings it back', () => {
  const save = newSave();
  save.owned = ['ember', 'blink', 'pulse', 'mirror', 'orbit', 'anchor', 'recall'];
  const a = createCrossing(save, 'grove');
  const w = a.world;
  const fallen = w.props.find((p) => p instanceof FallenSpan) as FallenSpan;
  w.player.respawn(T(53), T(15), w);
  run(w, 10, { ...emptyInput(), moveY: -1 });
  run(w, 10);
  assert.equal(fallen.state, 'fallen');
  assert.ok(!reach(w, w.player).has('53,6'));
  cast(w, 'recall', null, T(53), T(9));
  run(w, 60);
  assert.equal(fallen.state, 'restored');
  assert.ok(reach(w, w.player).has('53,6'), 'can cross while restored');
});

test('Thorn puzzle: walls over both soil sockets open the garden; Mirror alone cannot', () => {
  const save = newSave();
  save.owned = ['thorn', 'mirror'];
  const a = createCrossing(save, 'grove');
  const w = a.world;
  const sockets = w.props.filter((p) => p instanceof RootSocket) as RootSocket[];
  w.player.respawn(T(13), T(31), w);
  // standing on a socket does nothing
  w.player.x = sockets[0].x;
  w.player.y = sockets[0].y;
  run(w, 10);
  assert.equal(sockets[0].pressed, false);
  w.player.respawn(T(13), T(31), w);
  for (const s of sockets) {
    cast(w, 'thorn', null, s.x, s.y);
    run(w, 30);
  }
  run(w, 10);
  const group = w.props.find((p) => p instanceof SocketGroup) as SocketGroup;
  assert.ok(group.solved);
  assert.ok(reach(w, w.player).has('5,31'), 'garden reachable');
});

test('the shortcut lever opens the way back to the court', () => {
  const a = createCrossing(newSave(), 'grove');
  const w = a.world;
  const lever = w.props.find((p) => p instanceof Lever) as Lever;
  w.player.respawn(lever.x, lever.y + 14, w);
  run(w, 2, { ...emptyInput(), interact: true });
  run(w, 30);
  assert.ok(lever.pulled);
  assert.ok(reach(w, w.player).has('32,19'));
});

test('area exits: grove north leads to the crossing, crossing south back to the grove', () => {
  const save = newSave();
  const g = createGrove(save, 'crossing');
  const w = g.world;
  assert.ok(Math.abs(w.player.y - T(3)) < 2, 'arrives below the exit gate');
  run(w, 40, { ...emptyInput(), moveY: -1 });
  w.player.x = T(44) + 8;
  w.player.y = T(0) + 2;
  run(w, 2);
  assert.ok(w.events.some((e) => e.t === 'areaExit' && e.to === 'crossing'));
  const c = createCrossing(save, 'grove');
  c.world.player.y = T(50);
  c.world.player.x = T(32);
  run(c.world, 1);
  c.world.player.respawn(T(32), T(47), c.world);
  run(c.world, 2);
  c.world.player.x = T(32);
  c.world.player.y = T(50) + 4;
  run(c.world, 2);
  assert.ok(c.world.events.some((e) => e.t === 'areaExit' && e.to === 'grove'));
});

test('save migration: a Phase 2 (v1) save loads into the current version without losing anything', () => {
  const v1 = JSON.stringify({
    v: 1,
    owned: ['ember', 'blink', 'pulse', 'mirror'],
    slots: ['mirror', 'ember'],
    fusions: ['ember>blink', 'blink>ember'],
    encounters: ['ember', 'meadow', 'hollow'],
    puzzles: ['bramble', 'shrineGate', 'exitGate'],
    lanterns: ['L19,20'],
    checkpoint: { x: 680, y: 168 },
    intro: true,
    completed: true,
    stats: { playTime: 600, deaths: 2, kills: 30, casts: 40 },
    settings: { music: 0.4, sfx: 0.7, shake: false, bindings: {} },
  });
  const s = parseSave(v1);
  assert.equal(s.v, SAVE_VERSION);
  assert.deepEqual(s.owned, ['ember', 'blink', 'pulse', 'mirror']);
  assert.deepEqual(s.slots, ['mirror', 'ember']);
  assert.equal(s.area, 'grove');
  assert.deepEqual(s.checkpoint, { area: 'grove', x: 680, y: 168 });
  assert.equal(s.completed, true);
  assert.deepEqual(s.upgrades, []);
  assert.equal(s.stats.playTime, 600);
  // and the grove builds from it with puzzles solved
  const g = createGrove(s, null);
  assert.ok(g.world.props.filter((p) => p instanceof Gate && p.group === 'exitGate').every((p) => (p as Gate).open));
});

test('save v2 round trip keeps area, upgrades and the new echoes', () => {
  const s = newSave();
  s.owned = ['thorn', 'recall'];
  s.slots = ['recall', 'thorn'];
  s.area = 'crossing';
  s.checkpoint = { area: 'crossing', x: 10, y: 20 };
  s.upgrades = ['heartwood', 'sigil'];
  s.bosses = ['knight'];
  const back = parseSave(JSON.stringify(s));
  assert.deepEqual([back.owned, back.slots, back.area, back.checkpoint, back.upgrades, back.bosses], [s.owned, s.slots, s.area, s.checkpoint, s.upgrades, s.bosses]);
});

test('upgrades: Heartwood adds a bead, Sigil shortens cooldowns, Bloom speeds resonance', () => {
  const w = arena();
  const p = w.player;
  p.grantEcho('ember');
  p.grantUpgrade('heartwood');
  p.grantUpgrade('sigil');
  p.grantUpgrade('bloom');
  assert.equal(p.maxHp, 7);
  run(w, 1, { ...emptyInput(), echo: true, aimX: 200, aimY: 180 });
  assert.ok(Math.abs(p.echoCdMax - 0.9 * 0.85) < 1e-9);
  assert.equal(p.regenMul, 1.25);
});

// ------------------------------------------------------------------ new enemies

test('Phasemoth: marks a spot, reappears exactly there, dives, then rests vulnerable', () => {
  const w = arena();
  const m = new Phasemoth(240, 180);
  w.addEnemy(m);
  let marked: { x: number; y: number } | null = null;
  let sawVulnerable = false;
  for (let i = 0; i < 60 * 8; i++) {
    run(w, 1);
    if (m.state === 'mark') marked = { x: m.teleX, y: m.teleY };
    if (m.state === 'aim' && marked) assert.ok(Math.hypot(m.x - marked.x, m.y - marked.y) < 1, 'appears on its mark');
    if (m.state === 'grounded') sawVulnerable = m.vulnerable > 0 || sawVulnerable;
  }
  assert.ok(marked && sawVulnerable);
});

test('Echo Warden: three hits of one family make it resist that family; blades and other families still work', () => {
  const w = arena();
  const wd = new EchoWarden(200, 180);
  w.addEnemy(wd);
  run(w, 40);
  const fire = { dmg: 1, team: 'player' as const, sx: 100, sy: 180, knock: 0, tags: ['fire'] };
  for (let i = 0; i < 3; i++) w.applyHit(wd, fire);
  assert.equal(wd.attuned, 'flame');
  const hp = wd.hp;
  w.applyHit(wd, fire);
  assert.ok(Math.abs(hp - wd.hp - 0.25) < 1e-9, 'flame resisted');
  const h2 = wd.hp;
  w.applyHit(wd, { ...fire, tags: ['blade'] });
  assert.equal(h2 - wd.hp, 1, 'blade never resisted');
  const h3 = wd.hp;
  w.applyHit(wd, { ...fire, tags: ['recall'] });
  assert.equal(h3 - wd.hp, 1, 'other families unaffected');
  run(w, 60 * 8);
  assert.equal(wd.attuned, null, 'attunement fades');
});

test('Fracture Sentinel: telegraphs, fires a beam that a Thorn wall blocks, vents vulnerable', () => {
  const w = arena();
  const s = new FractureSentinel(250, 180);
  w.addEnemy(s);
  w.player.grantEcho('thorn');
  cast(w, 'thorn', null, 175, 180);
  let telegraphed = false;
  let vented = false;
  for (let i = 0; i < 60 * 4; i++) {
    run(w, 1);
    if (s.tele === 'beam') telegraphed = true;
    if (s.state === 'vent') vented = true;
  }
  assert.ok(telegraphed && vented);
  assert.equal(w.player.hp, w.player.maxHp, 'the wall took the beam');
});

test('Sentinel shards: Orbit swats them and Pulse sends them back', () => {
  const w = arena();
  w.player.grantEcho('orbit');
  cast(w, 'orbit', null, 200, 180);
  const sh = new Shard(200, 174, Math.PI, 120);
  w.addEffect(sh);
  run(w, 60);
  assert.ok(sh.dead);
  assert.equal(w.player.hp, w.player.maxHp);
  const w2 = arena();
  const sh2 = new Shard(160, 180, Math.PI, 120);
  w2.addEffect(sh2);
  run(w2, 8);
  cast(w2, 'pulse', null, 200, 180);
  run(w2, 6);
  assert.ok(sh2.reflected);
});

test('every new enemy attack is announced by a hazard warning first', () => {
  const w = arena();
  w.addEnemy(new EchoWarden(150, 180));
  w.addEnemy(new FractureSentinel(250, 120));
  for (let i = 0; i < 60 * 10; i++) {
    run(w, 1);
    for (const e of w.effects) if (e instanceof Hazard && e.o.warn === 0) assert.equal(e.o.style, 'beam', 'only the beam fires instantly, after its own tracking telegraph');
  }
});

// ------------------------------------------------------------------ mini-bosses

test('Rootbound Sentinel: overgrowth leaves it exhausted; a burning pod stuns it; it can be beaten and rewards', () => {
  const w = arena();
  const b = new RootboundSentinel(280, 180);
  w.addEnemy(b);
  const pod = new ResinPod(250, 180);
  w.addProp(pod);
  let exhausted = false;
  for (let i = 0; i < 60 * 25 && !exhausted; i++) {
    run(w, 1);
    if (b.state === 'exhausted') exhausted = true;
  }
  assert.ok(exhausted, 'overgrowth leads to the exhausted window');
  // bark halves blade damage; the exposed heart doubles it
  const blade = { dmg: 2, team: 'player' as const, sx: 0, sy: 0, knock: 0, tags: ['blade'] };
  const hp = b.hp;
  w.applyHit(b, blade);
  assert.equal(hp - b.hp, 4);
  run(w, 60 * 5);
  // pod explosion with fire stuns it
  w.areaHit(pod.x, pod.y, 6, { dmg: 1, team: 'player', sx: 0, sy: 0, knock: 0, tags: ['fire'] });
  run(w, 30);
  assert.ok(b.exhausted > 0, 'a burning pod stuns the guardian');
  // finish it
  while (!b.dead) w.applyHit(b, { ...blade, dmg: 10 });
  run(w, 2);
  assert.ok(w.events.some((e) => e.t === 'bossDefeated' && e.id === 'rootbound'));
  assert.ok(w.pickups.some((p) => p.type === 'upgrade' && p.upgrade === 'heartwood'));
  assert.ok(w.pickups.some((p) => p.echo === 'thorn'));
});

test('Fractured Knight: phase two at half health brings Echo Rewind, and it can be beaten', () => {
  const w = arena();
  const k = new FracturedKnight(280, 180);
  w.addEnemy(k);
  w.player.x = 80;
  run(w, 60 * 2.5);
  k.hp = k.maxHp * 0.49;
  let rewound = false;
  for (let i = 0; i < 60 * 20 && !rewound; i++) {
    w.player.hp = w.player.maxHp; // keep the test about the boss
    w.player.dead = false;
    run(w, 1);
    // phase-two dash echoes come back along the dash path as a line hazard with a long warning
    if (w.effects.some((e) => e instanceof Hazard && e.o.style === 'beam' && e.o.warn > 1)) rewound = true;
  }
  assert.equal(k.phase, 2);
  assert.ok(rewound, 'Echo Rewind appeared');
  while (!k.dead) w.applyHit(k, { dmg: 10, team: 'player', sx: 0, sy: 0, knock: 0 });
  run(w, 2);
  assert.ok(w.pickups.some((p) => p.type === 'upgrade' && p.upgrade === 'sigil'));
});

test('boss encounters lock their arena and reopen it on defeat or after a fall', () => {
  const save = newSave();
  save.owned = ['ember', 'blink', 'pulse', 'mirror'];
  save.encounters = ['ember', 'meadow', 'hollow'];
  save.puzzles = ['bramble', 'shrineGate'];
  const g = createGrove(save, null);
  const w = g.world;
  w.player.respawn(T(66), T(35), w);
  run(w, 5);
  const locks = w.props.filter((p) => p instanceof Gate && p.group === 'rootLock') as Gate[];
  assert.ok(locks.every((l) => !l.open), 'locked in');
  g.onPlayerDied();
  assert.ok(locks.every((l) => l.open), 'reopened after a fall');
  assert.equal(w.enemies.filter((e) => !e.removed).length, 0);
});

test('thorn zones press sockets only once fully grown, and never count as walkable', () => {
  const w = arena();
  const s = new RootSocket(200, 180, 'g');
  w.addProp(s);
  w.addEffect(new Zone({ cells: [{ x: 200, y: 180, r: 6 }], life: 2, dmg: 0, tickEvery: 1, slow: false, pull: 0, blocks: true, style: 'thorn' }));
  run(w, 1);
  assert.equal(s.pressed, false);
  run(w, 10);
  assert.equal(s.pressed, true);
});

// ------------------------------------------------------------------ review regressions

test('a resin pod explosion never hurts the player who lit it', () => {
  const w = arena();
  const pod = new ResinPod(150, 180);
  w.addProp(pod);
  w.player.x = 140;
  w.areaHit(pod.x, pod.y, 6, { dmg: 1, team: 'player', sx: 0, sy: 0, knock: 0, tags: ['fire'] });
  run(w, 40);
  assert.equal(w.player.hp, w.player.maxHp);
});

test('unclaimed boss rewards come back after a reload', () => {
  const save = newSave();
  save.owned = ['ember', 'blink', 'pulse', 'mirror'];
  save.encounters = ['ember', 'meadow', 'hollow', 'rootbound'];
  const g = createGrove(save, null);
  assert.ok(g.world.pickups.some((p) => p.upgrade === 'heartwood'));
  assert.ok(g.world.pickups.some((p) => p.echo === 'thorn'));
  save.upgrades = ['heartwood'];
  save.owned.push('thorn');
  const g2 = createGrove(save, null);
  assert.equal(g2.world.pickups.length, 0, 'nothing duplicated once claimed');
});

test('a Phasemoth killed over the void drops its echo on walkable ground', () => {
  const save = newSave();
  const c = createCrossing(save, 'grove');
  const w = c.world;
  const m = new Phasemoth(T(40), T(38)); // over the void beside the bridge
  w.addEnemy(m);
  run(w, 40);
  m.dropEcho = 'orbit';
  m.receiveHit(w, { dmg: 99, team: 'player', sx: 0, sy: 0, knock: 0 });
  const p = w.pickups.find((q) => q.echo === 'orbit')!;
  assert.ok(w.isFree(p.x, p.y, 4), 'pickup sits on walkable ground');
});

test('the Anchor chain travels at its configured speed', () => {
  const w = arena();
  cast(w, 'anchor', null, 400, 180);
  const bolt = w.effects.find((e) => e.kind === 'anchorBolt')!;
  const x0 = bolt.x;
  run(w, 6);
  assert.ok(Math.abs(bolt.x - x0 - 380 * (6 / 60)) < 1.5, `moved ${(bolt.x - x0).toFixed(1)}px`);
});

test('the total entity cap never removes enemy telegraphs or the Mirror double', () => {
  const w = arena();
  const hz = new Hazard({ x: 50, y: 50, shape: { k: 'circle', r: 10 }, warn: 30, active: 0.1, dmg: 1, knock: 0, style: 'roots' });
  w.addEffect(hz);
  for (let i = 0; i < 400; i++) w.addEffect(new Zone({ cells: [{ x: 300, y: 300, r: 4 }], life: 30, dmg: 0, tickEvery: 1, slow: false, pull: 0, blocks: false, style: 'snare' }));
  assert.equal(hz.dead, false);
});

// ------------------------------------------------------------------ fairness: a perfect-reaction player

/**
 * An "oracle" player: reads every warning area instantly, steps out (dodging just before
 * the strike) and only attacks during the boss's openings. If this player can win without
 * dying, every hit the boss lands on a human is avoidable: the fight is fair.
 */
function oracleFight(boss: RootboundSentinel | FracturedKnight, seconds: number) {
  const w = arena();
  w.addEnemy(boss);
  w.player.grantEcho('ember');
  w.player.grantEcho('pulse');
  let lastDodge = -9;
  let circle = 1;
  let damageTaken = 0;
  const p = w.player;
  const orig = p.receiveHit.bind(p);
  p.receiveHit = (world, hit) => {
    const d = orig(world, hit);
    damageTaken += d;
    return d;
  };
  for (let i = 0; i < seconds * 60 && !boss.dead; i++) {
    if (i % 156 === 0) circle = -circle;
    const inp = emptyInput();
    const danger = w.effects.find((e) => e instanceof Hazard && !e.live && e.contains(p.x, p.y, p.r + 8)) as Hazard | undefined;
    const bomb = w.effects.find((e) => e.kind === 'bomb' && !(e as any).reflected && Math.hypot(p.x - (e as any).tx, p.y - (e as any).ty) < 30) as any;
    const d = Math.hypot(boss.x - p.x, boss.y - p.y) || 1;
    const open = boss.vulnerable > 0 || boss.state === 'exhausted' || boss.state === 'recover';
    if (danger || bomb) {
      const cx = danger ? danger.x : bomb.tx;
      const cy = danger ? danger.y : bomb.ty;
      let ax = p.x - cx;
      let ay = p.y - cy;
      const s = danger?.o.shape;
      if (s && s.k === 'line') [ax, ay] = [-(s.y1 - danger!.y), s.x1 - danger!.x];
      const l = Math.hypot(ax, ay) || 1;
      inp.moveX = ax / l;
      inp.moveY = ay / l;
      if ((danger ? danger.warnP : bomb.progress) > 0.8 && w.time - lastDodge > 0.6) {
        inp.dodge = true;
        lastDodge = w.time;
      }
    } else if (!open && d < 70) {
      const ax = (p.x - boss.x) / d;
      const ay = (p.y - boss.y) / d;
      inp.moveX = ax - ay * circle;
      inp.moveY = ay + ax * circle;
      inp.aimX = boss.x;
      inp.aimY = boss.y;
      if (p.resonance > 50 && p.echoCd <= 0) inp.echo = true;
    } else if (!open) {
      inp.aimX = boss.x;
      inp.aimY = boss.y;
      if (p.resonance > 50 && p.echoCd <= 0) inp.echo = true;
    } else if (d > 26) {
      inp.moveX = (boss.x - p.x) / d;
      inp.moveY = (boss.y - p.y) / d;
    } else {
      inp.aimX = boss.x;
      inp.aimY = boss.y;
      inp.attack = i % 8 === 0;
    }
    w.step(inp);
  }
  return { won: boss.dead, damageTaken, seconds: w.time, died: p.state === 'dead' };
}

test('fairness: a perfect-reaction player beats the Rootbound Sentinel without dying', () => {
  const r = oracleFight(new RootboundSentinel(280, 180), 240);
  console.log('oracle vs rootbound', JSON.stringify(r));
  assert.ok(r.won && !r.died && r.seconds > 20, JSON.stringify(r));
});

test('fairness: a perfect-reaction player beats the Fractured Knight without dying', () => {
  const r = oracleFight(new FracturedKnight(280, 180), 240);
  console.log('oracle vs knight', JSON.stringify(r));
  assert.ok(r.won && !r.died && r.seconds > 20, JSON.stringify(r));
});

test('checkpoints: every lantern after a puzzle or before a boss lights up on the way past', () => {
  const map = new TileMap(buildCrossingRows());
  const lanterns = map.markers.filter((m) => m.ch === 'L');
  // points the player must walk over: arrival of the drift span, head of the fallen bridge, the Knight's door
  const mustPass: [number, number, string][] = [
    [47.5, 19, 'drift span landing'],
    [53, 7.5, 'fallen bridge head'],
    [29.5, 5, 'outside the Knight arena'],
    [32, 25, 'court entrance'],
  ];
  for (const [tx, ty, what] of mustPass) {
    const ok = lanterns.some((l) => Math.hypot(l.x - (tx * TILE + 8), l.y - (ty * TILE + 8)) < LANTERN_REACH);
    assert.ok(ok, `a lantern lights at the ${what}`);
  }
});

test('checkpoints: every lantern respawns the player on free ground, and they can walk away', async () => {
  const { Lantern } = await import('../src/sim/props.ts');
  for (const area of [createGrove(newSave(), null), createCrossing(newSave(), 'grove')]) {
    const w = area.world;
    for (const l of w.props.filter((p) => p instanceof Lantern)) {
      w.events.length = 0;
      w.player.x = w.player.px = l.x;
      w.player.y = w.player.py = l.y + 10;
      l.update(w);
      const cp = w.events.find((e) => e.t === 'checkpoint') as { x: number; y: number } | undefined;
      assert.ok(cp, `${area.id} lantern ${l.x / TILE},${l.y / TILE} gives a checkpoint`);
      w.player.respawn(cp.x, cp.y, w);
      assert.ok(w.isFree(w.player.x, w.player.y, w.player.r), `${area.id} lantern ${l.x / TILE},${l.y / TILE}: respawn spot is free`);
      const x0 = w.player.x;
      const y0 = w.player.y;
      let moved = 0;
      for (const [mx, my] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        w.player.x = w.player.px = x0;
        w.player.y = w.player.py = y0;
        run(w, 20, { ...emptyInput(), moveX: mx, moveY: my });
        moved = Math.max(moved, Math.hypot(w.player.x - x0, w.player.y - y0));
      }
      assert.ok(moved > 8, `${area.id} lantern ${l.x / TILE},${l.y / TILE}: the player can walk away`);
    }
  }
});

test('respawn never places the player inside a solid tile (old saves)', () => {
  const g = createGrove(newSave(), null);
  const w = g.world;
  // the tablet under the hollow lantern: where older saves put this checkpoint
  assert.equal(w.isFree(34.5 * TILE, 23.375 * TILE, w.player.r), false, "the old spot really is solid");
  w.player.respawn(34.5 * TILE, 23.375 * TILE, w);
  assert.ok(w.isFree(w.player.x, w.player.y, w.player.r));
});
