import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newSave, parseSave } from '../src/game/save.ts';
import { Recorder } from '../src/sim/echo/Recorder.ts';
import { castEcho, blinkDestination, FusionCtx } from '../src/sim/echo/caster.ts';
import { ALL_ECHOES } from '../src/sim/echo/types.ts';
import { getFusion, curatedFusions } from '../src/sim/echo/data.ts';
import { Skitterling, Thudhorn, Emberling } from '../src/sim/enemies.ts';
import { emptyInput } from '../src/sim/input.ts';
import { TileMap } from '../src/sim/TileMap.ts';
import { World } from '../src/sim/World.ts';
import { createGrove } from '../src/world/grove.ts';
import { buildGroveRows } from '../src/world/groveMap.ts';
import { Boulder, Bramble, Plate } from '../src/sim/props.ts';
import { TILE } from '../src/config/balance.ts';

/** Open arena with walls around it. */
function arena(w = 30, h = 20): World {
  const rows = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => (x === 0 || y === 0 || x === w - 1 || y === h - 1 ? '#' : '.')).join(''));
  return new World(new TileMap(rows), 100, 100, 7);
}

function run(world: World, ticks: number, input = emptyInput()): void {
  for (let i = 0; i < ticks; i++) world.step({ ...input });
}

test('grove map: every row has the same width and required markers exist', () => {
  const rows = buildGroveRows();
  assert.ok(rows.every((r) => r.length === rows[0].length));
  const map = new TileMap(rows);
  for (const ch of ['P', 'K', 'S', 'O', 'c', 'e', 's', 'h']) assert.ok(map.markers.some((m) => m.ch === ch), `marker ${ch}`);
  assert.equal(map.markers.filter((m) => m.ch === 'p').length, 3);
});

test('grove is traversable: start reaches the bramble choke point by walking', () => {
  const g = createGrove(newSave());
  const map = g.world.map;
  // flood fill over walkable tiles (ignoring props) from the start
  const seen = new Set<string>();
  const q: [number, number][] = [[Math.floor(g.start.x / TILE), Math.floor(g.start.y / TILE)]];
  while (q.length) {
    const [x, y] = q.pop()!;
    const k = `${x},${y}`;
    if (seen.has(k) || map.flagsAt(x, y) & 1) continue;
    seen.add(k);
    q.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
  assert.ok(seen.has('15,21'), 'brambles reachable');
  assert.ok(seen.has('9,18'), 'first emberling reachable');
  assert.ok(seen.has('30,20'), 'meadow edge reachable (brambles are props)');
  assert.ok(!seen.has('40,22'), 'hollow NOT reachable without Blink');
  assert.ok(!seen.has('24,11'), 'secret alcove NOT reachable without Blink');
});

test('recorder keeps exactly the window and orders frames chronologically', () => {
  const r = new Recorder(1); // 60 frames
  for (let t = 1; t <= 100; t++) r.record(t, { x: t, y: 0, facing: 0, pose: 'idle' });
  r.pushAction({ tick: 30, kind: 'slash', angle: 0, step: 0 }); // already outside the window
  r.pushAction({ tick: 90, kind: 'slash', angle: 0, step: 0 });
  r.record(101, { x: 101, y: 0, facing: 0, pose: 'idle' });
  const snap = r.snapshot();
  assert.equal(snap.frames.length, 60);
  assert.equal(snap.frames[0].x, 42);
  assert.equal(snap.frames[59].x, 101);
  assert.equal(snap.actions.length, 1);
  assert.equal(snap.actions[0].tick, 90 - 42);
});

test('recorder never stores Mirror casts (no recursion)', () => {
  const r = new Recorder(1);
  r.record(1, { x: 0, y: 0, facing: 0, pose: 'idle' });
  r.pushAction({ tick: 1, kind: 'cast', angle: 0, tx: 0, ty: 0, carrier: 'mirror' });
  assert.equal(r.snapshot().actions.length, 0);
});

test('every ordered fusion pair resolves to a name; all 56 curated', () => {
  assert.equal(curatedFusions().length, 56);
  for (const a of ALL_ECHOES) for (const b of ALL_ECHOES) if (a !== b) assert.ok(getFusion(a, b).name.length > 0);
});

test('every ordered fusion can be cast and resolves without errors', () => {
  for (const a of ALL_ECHOES) {
    for (const b of ALL_ECHOES) {
      if (a === b) continue;
      const w = arena();
      run(w, 120); // build some recording history
      const en = new Skitterling(140, 100);
      w.addEnemy(en);
      run(w, 40);
      const ctx = castEcho(w, { carrier: a, infusion: b, x: w.player.x, y: w.player.y, angle: 0, tx: 140, ty: 100, power: 1, replay: false });
      run(w, 600);
      assert.equal(w.effects.length, 0, `${a}>${b} leaves no dangling effects`);
      assert.ok(ctx.log.length >= 0);
    }
  }
});

test('infusion end trigger always fires once; others are capped', () => {
  const w = arena();
  const ctx = new FusionCtx('pulse', 1);
  for (let i = 0; i < 5; i++) ctx.emit(w, 'start', 50, 50);
  ctx.emit(w, 'end', 50, 50);
  ctx.emit(w, 'end', 50, 50);
  assert.equal(ctx.log.filter((l) => l.ev === 'start').length, 2);
  assert.equal(ctx.log.filter((l) => l.ev === 'end').length, 1);
});

test('blink infusion is a movement: fires at most once', () => {
  const w = arena();
  const ctx = new FusionCtx('blink', 1);
  ctx.emit(w, 'impact', 60, 60);
  ctx.emit(w, 'end', 80, 80);
  assert.equal(ctx.log.length, 1);
});

test('blink crosses a fracture gap but not a wall', () => {
  const rows = ['##########', '#...xx...#', '#...##...#', '##########'];
  const w = new World(new TileMap(rows), 3 * 16 + 8, 1 * 16 + 8);
  const across = blinkDestination(w, w.player.x, w.player.y, 0, 66, 5);
  assert.ok(across.x > 6 * 16, `landed past the gap at ${across.x}`);
  const wallStart = { x: 3 * 16 + 8, y: 2 * 16 + 8 };
  const blocked = blinkDestination(w, wallStart.x, wallStart.y, 0, 66, 5);
  assert.ok(blocked.x < 4 * 16, 'wall stops blink');
});

test('mirror double replays a recorded slash and damages an enemy', () => {
  const w = arena();
  const p = w.player;
  p.grantEcho('mirror');
  const en = new Thudhorn(125, 100); // tanky so it survives
  w.addEnemy(en);
  run(w, 40); // let it spawn
  en.active = true;
  en.state = 'stunned'; // keep it still
  // slash once toward the enemy
  run(w, 1, { ...emptyInput(), attack: true, aimX: 125, aimY: 100 });
  run(w, 30);
  const hpAfterSlash = en.hp;
  en.state = 'stunned';
  en.stateT = 0;
  castEcho(w, { carrier: 'mirror', infusion: null, x: p.x, y: p.y, angle: 0, tx: 0, ty: 0, power: 1, replay: false });
  for (let i = 0; i < 300; i++) {
    en.stateT = 0;
    w.step(emptyInput());
  }
  assert.ok(en.hp < hpAfterSlash, `ghost hit: ${hpAfterSlash} -> ${en.hp}`);
});

test('simulation is deterministic for identical inputs', () => {
  const sim = () => {
    const w = arena();
    w.player.grantEcho('ember');
    w.player.grantEcho('pulse');
    w.addEnemy(new Skitterling(200, 120));
    w.addEnemy(new Emberling(250, 80));
    for (let i = 0; i < 900; i++) {
      const inp = emptyInput();
      inp.moveX = Math.sin(i / 40);
      inp.moveY = Math.cos(i / 55);
      inp.attack = i % 23 === 0;
      inp.echo = i % 97 === 0;
      inp.dodge = i % 71 === 0;
      inp.aimX = 200;
      inp.aimY = 120;
      w.step(inp);
    }
    return [w.player.x, w.player.y, w.player.hp, ...w.enemies.map((e) => e.hp + e.x)].map((v) => v.toFixed(4)).join();
  };
  assert.equal(sim(), sim());
});

test('fire burns brambles, blades do not; pulse moves boulders', () => {
  const w = arena();
  const b = new Bramble(150, 100);
  w.addProp(b);
  w.player.grantEcho('ember');
  w.areaHit(150, 100, 10, { dmg: 1, team: 'player', sx: 100, sy: 100, knock: 0, tags: ['blade'] });
  run(w, 60);
  assert.equal(b.removed, false);
  w.areaHit(150, 100, 10, { dmg: 1, team: 'player', sx: 100, sy: 100, knock: 0, tags: ['fire'] });
  run(w, 60);
  assert.equal(b.removed, true);
  const boulder = new Boulder(8 * 16 + 8, 6 * 16 + 8);
  w.addProp(boulder);
  w.areaHit(boulder.x, boulder.y, 10, { dmg: 1, team: 'player', sx: boulder.x, sy: boulder.y + 20, knock: 0, tags: ['push'] });
  run(w, 60);
  assert.ok(boulder.y < 6 * 16 + 8, 'boulder moved north');
});

test('a plate is pressed by a Mirror double', () => {
  const w = arena();
  const plate = new Plate(60, 60, 'g');
  w.addProp(plate);
  w.player.grantEcho('mirror');
  // stand on the plate, then walk away
  w.player.x = 60;
  w.player.y = 60;
  run(w, 150);
  for (let i = 0; i < 60; i++) w.step({ ...emptyInput(), moveX: 1 });
  run(w, 2);
  assert.equal(plate.pressed, false);
  castEcho(w, { carrier: 'mirror', infusion: null, x: w.player.x, y: w.player.y, angle: 0, tx: 0, ty: 0, power: 1, replay: false });
  run(w, 10);
  assert.equal(plate.pressed, true);
});

test('save parser survives garbage and keeps valid data', () => {
  assert.deepEqual(parseSave('not json').owned, []);
  assert.deepEqual(parseSave('{"owned":["ember","nope"],"slots":["ember","blink"]}').slots, ['ember', null]);
  const s = parseSave(JSON.stringify({ ...newSave(), owned: ['ember', 'blink'], slots: ['blink', 'ember'] }));
  assert.deepEqual(s.slots, ['blink', 'ember']);
});

test('dead enemies finish their death animation and are removed', () => {
  const w = arena();
  const en = new Skitterling(150, 100);
  w.addEnemy(en);
  run(w, 60); // past the spawn-in invulnerability
  en.receiveHit(w, { dmg: 99, team: 'player', sx: 100, sy: 100, knock: 0 });
  assert.equal(en.dead, true);
  run(w, 60);
  assert.equal(w.enemies.length, 0);
});

test('the player can actually die, and respawn clears the Mirror recording', () => {
  const w = arena();
  const p = w.player;
  run(w, 120);
  p.hp = 1;
  w.applyHit(p, { dmg: 1, team: 'enemy', sx: p.x + 10, sy: p.y, knock: 0 });
  assert.equal(p.state, 'dead');
  run(w, 120);
  assert.equal(p.state, 'dead', 'stays dead (no hurt → move recovery at 0 HP)');
  assert.ok(w.events.some((e) => e.t === 'playerDied'));
  p.respawn(60, 60, w);
  assert.equal(w.recorder.length, 0);
  assert.equal(p.hp, p.maxHp);
});

test('presses made during hit-stop are not lost', () => {
  const w = arena();
  run(w, 10);
  w.hitStop(0.07);
  w.step({ ...emptyInput(), dodge: true });
  run(w, 6);
  assert.equal(w.player.state === 'dodge' || w.player.dodgeCd > 0, true);
});

test('a story Echo drops even if the last enemies of its wave die on the same tick', () => {
  const g = createGrove(newSave());
  const w = g.world;
  w.player.grantEcho('ember');
  for (const p of w.props) if (p instanceof Bramble) p.removed = true;
  w.player.respawn(24 * 16, 21 * 16, w); // inside the meadow: wave 1 spawns
  run(w, 60);
  const wave = w.enemies.filter((e) => !e.dead);
  assert.equal(wave.length, 3);
  for (const e of wave) e.receiveHit(w, { dmg: 99, team: 'player', sx: 0, sy: 0, knock: 0 });
  run(w, 2);
  assert.ok(w.pickups.some((q) => q.echo === 'blink'), 'blink pickup exists');
});

test('a cleared encounter whose Echo was never picked up offers it again on load', () => {
  const save = newSave();
  save.owned = ['ember'];
  save.encounters = ['ember', 'meadow'];
  save.puzzles = ['bramble'];
  const g = createGrove(save);
  assert.ok(g.world.pickups.some((q) => q.echo === 'blink'));
  assert.ok(!g.world.pickups.some((q) => q.echo === 'ember'));
});

test('checkpoint lanterns sit within reach of the main path', () => {
  const map = new TileMap(buildGroveRows());
  const lanterns = map.markers.filter((m) => m.ch === 'L');
  assert.equal(lanterns.length, 3);
  // each lantern must have a walkable path/floor tile within reach
  for (const l of lanterns) {
    let ok = false;
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++) {
        const ch = map.charAt(l.tx + dx, l.ty + dy);
        if ((ch === '=' || ch === 'r') && Math.hypot(dx * 16, dy * 16) < 34) ok = true;
      }
    assert.ok(ok, `lantern at ${l.tx},${l.ty} is near the path`);
  }
});

test('in the hollow, one Pulse from below slides the boulder onto the shrine plate and opens the gate', () => {
  const save = newSave();
  save.owned = ['ember', 'blink', 'pulse'];
  save.encounters = ['ember', 'meadow', 'hollow'];
  save.puzzles = ['bramble'];
  const g = createGrove(save);
  const w = g.world;
  w.player.respawn(44 * 16 + 8, 21 * 16 + 8, w);
  castEcho(w, { carrier: 'pulse', infusion: null, x: w.player.x, y: w.player.y, angle: -Math.PI / 2, tx: 0, ty: 0, power: 1, replay: false });
  run(w, 120);
  const b = w.props.find((p) => p instanceof Boulder)!;
  assert.equal(Math.floor(b.y / 16), 14, `boulder rests on the plate row, got ${b.y / 16}`);
  assert.ok(w.events.some((e) => e.t === 'puzzleSolved' && e.id === 'shrineGate'));
});
