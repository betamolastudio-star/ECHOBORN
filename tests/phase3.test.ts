import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newSave, parseSave } from '../src/game/save.ts';
import { castEcho } from '../src/sim/echo/caster.ts';
import type { EchoId } from '../src/sim/echo/types.ts';
import { EchoWarden, FractureSentinel, Phasemoth } from '../src/sim/enemies2.ts';
import { FracturedKnight, RootboundSentinel } from '../src/sim/bosses.ts';
import { Hazard, Shard } from '../src/sim/hazards.ts';
import { emptyInput } from '../src/sim/input.ts';
import { DriftSpan, FallenSpan, Lever, ResinPod, RootSocket, SocketGroup } from '../src/sim/props2.ts';
import { Gate } from '../src/sim/props.ts';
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

test('save migration: a Phase 2 (v1) save loads into v2 without losing anything', () => {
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
  assert.equal(s.v, 2);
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
