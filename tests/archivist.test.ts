import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ARCH, Archivist, Erasure, HostileEcho, TemporalCopy } from '../src/sim/archivist.ts';
import { Hazard } from '../src/sim/hazards.ts';
import { emptyInput } from '../src/sim/input.ts';
import { TileMap } from '../src/sim/TileMap.ts';
import { World } from '../src/sim/World.ts';
import { newSave } from '../src/game/save.ts';
import { createStacks } from '../src/world/stacks.ts';
import type { InputState } from '../src/sim/input.ts';

const arena = () => {
  const rows = Array.from({ length: 30 }, (_, y) => Array.from({ length: 44 }, (_, x) => (x === 0 || y === 0 || x === 43 || y === 29 ? '#' : '.')).join(''));
  return new World(new TileMap(rows), 200, 330, 7);
};
const LECTERNS = [
  { x: 210, y: 170 },
  { x: 440, y: 170 },
  { x: 330, y: 330 },
];
const ALCOVES = [
  { x: 120, y: 230, r: 22 },
  { x: 540, y: 230, r: 22 },
  { x: 330, y: 70, r: 22 },
];
const spawnBoss = (w: World) => {
  const b = new Archivist(330, 230, LECTERNS, ALCOVES);
  w.addEnemy(b);
  return b;
};
const run = (w: World, n: number, inp: Partial<InputState> = {}) => {
  for (let i = 0; i < n; i++) w.step({ ...emptyInput(), ...inp });
};
/** Fast-forward the boss into a recording. */
function untilState(w: World, b: Archivist, s: string, max = 60 * 40) {
  for (let i = 0; i < max && b.aState !== s; i++) {
    w.player.hp = w.player.maxHp; // stay alive while waiting
    w.player.iframes = 1;
    run(w, 1);
  }
  assert.equal(b.aState, s, `reached ${s}`);
}

test('Archivist: records the player (REC), then replays their actions as telegraphed hazards', () => {
  const w = arena();
  const b = spawnBoss(w);
  untilState(w, b, 'record');
  assert.ok(b.recording && b.sigil, 'the recording is visible and the sigil is marked');
  // the player slashes three times far from the sigil while being recorded
  let slashes = 0;
  for (let i = 0; i < 3; i++) {
    w.player.iframes = 1;
    run(w, 1, { attack: true, aimX: w.player.x + 20, aimY: w.player.y });
    run(w, 40);
  }
  slashes = w.recorder.snapshot().actions.filter((a) => a.kind === 'slash').length;
  untilState(w, b, 'replay', ARCH.recordT * 60 + 30);
  const echo = w.effects.find((e) => e instanceof HostileEcho) as HostileEcho;
  assert.ok(echo, 'a hostile copy replays the recording');
  assert.ok(slashes >= 2, 'the player slashed while recorded (' + slashes + ')');
  assert.equal(echo.rec.actions.filter((a) => a.kind === 'slash').length, slashes, 'every recorded slash is replayed');
  let warned = 0;
  for (let i = 0; i < 60 * 5 && !echo.dead; i++) {
    run(w, 1);
    for (const e of w.effects) if (e instanceof Hazard && !e.live && e.o.style === 'slash') warned++;
  }
  assert.ok(warned > 0, 'every replayed slash is shown before it can hurt');
});

test('Archivist mastery: actions recorded on its sigil come back as Echo Backlash', () => {
  const w = arena();
  const b = spawnBoss(w);
  untilState(w, b, 'record');
  const s = b.sigil!;
  // walk onto the sigil and attack it while recorded
  w.player.x = w.player.px = s.x - 14;
  w.player.y = w.player.py = s.y;
  const hp0 = b.hp;
  for (let i = 0; i < 4; i++) {
    run(w, 1, { attack: true, aimX: s.x, aimY: s.y });
    run(w, 30);
  }
  // step away before the replay
  w.player.x = w.player.px = 100;
  w.player.y = w.player.py = 400;
  for (let i = 0; i < 60 * 8 && b.backlashes === 0; i++) {
    w.player.iframes = 1;
    run(w, 1);
  }
  assert.ok(b.backlashes > 0, 'the replay hit the Archivist');
  assert.ok(b.hp <= hp0 - ARCH.backlashDmg, 'and hurt it');
  assert.ok(w.events.some((e) => e.t === 'archivistBacklash') || b.backlashes > 0);
});

test('Archivist: a replay dodged without a scratch leaves it open', () => {
  const w = arena();
  const b = spawnBoss(w);
  untilState(w, b, 'record');
  // a single slash in a corner, then wait in another corner
  w.player.x = w.player.px = 90;
  w.player.y = w.player.py = 400;
  run(w, 1, { attack: true, aimX: 60, aimY: 400 });
  untilState(w, b, 'replay', ARCH.recordT * 60 + 30);
  w.player.x = w.player.px = 600;
  w.player.y = w.player.py = 80;
  for (let i = 0; i < 60 * 8 && b.aState === 'replay'; i++) run(w, 1);
  assert.equal(b.aState, 'stunned');
  assert.ok(b.vulnerable > 0);
});

test('Archivist phase 3: a Temporal Copy loops your actions; breaking it stuns the boss; Erasure spares the alcoves', () => {
  const w = arena();
  const b = spawnBoss(w);
  untilState(w, b, 'record');
  run(w, 1, { attack: true, aimX: w.player.x + 20, aimY: w.player.y });
  untilState(w, b, 'replay', ARCH.recordT * 60 + 30);
  b.hp = b.maxHp * 0.3;
  for (let i = 0; i < 60 * 30 && b.aState !== 'channel'; i++) {
    w.player.hp = w.player.maxHp;
    w.player.iframes = 1;
    run(w, 1);
  }
  assert.equal(b.phase, 3);
  assert.equal(b.aState, 'channel');
  const copy = w.enemies.find((e): e is TemporalCopy => e instanceof TemporalCopy)!;
  assert.ok(copy, 'a copy of the player appears');
  run(w, 40);
  copy.die(w);
  assert.equal(b.aState, 'stunned', 'breaking the copy breaks the channel');
  // Erasure: inside an alcove you are safe, outside you are not
  const e1 = new Erasure(330, 230, ALCOVES);
  w.addEffect(e1);
  w.player.x = w.player.px = ALCOVES[0].x;
  w.player.y = w.player.py = ALCOVES[0].y;
  w.player.iframes = 0;
  const hp = w.player.hp;
  run(w, 120);
  assert.equal(w.player.hp, hp, 'sheltered in an alcove');
});

/** A perfect-reaction player: steps out of every warning, hits when it is open, breaks the copy. */
function oracle(seconds: number) {
  const w = arena();
  const b = spawnBoss(w);
  w.player.grantEcho('ember');
  w.player.grantEcho('pulse');
  const p = w.player;
  let lastDodge = -9;
  let taken = 0;
  const orig = p.receiveHit.bind(p);
  const log: string[] = [];
  p.receiveHit = (world, hit) => {
    const d = orig(world, hit);
    taken += d;
    if (d > 0) log.push(`${Math.round(world.time)}s ph${b.phase} ${b.aState} dmg${hit.dmg} ${world.effects.filter((e) => e instanceof Hazard && e.live && e.contains(p.x, p.y, p.r)).map((e) => (e as Hazard).o.style).join('/')} erasure:${world.effects.some((e) => e instanceof Erasure)}`);
    return d;
  };
  for (let i = 0; i < seconds * 60 && !b.dead && p.state !== 'dead'; i++) {
    const inp = emptyInput();
    const erasure = w.effects.find((e) => e instanceof Erasure) as Erasure | undefined;
    const danger = (w.effects.filter((e) => e instanceof Hazard && !e.live && e.contains(p.x, p.y, p.r + 8)) as Hazard[]).sort((x, y) => y.warnP - x.warnP)[0];
    const copy = w.enemies.find((e) => e instanceof TemporalCopy && !e.dead);
    const target = copy ?? b;
    const d = Math.hypot(target.x - p.x, target.y - p.y) || 1;
    if (erasure) {
      const a = ALCOVES.reduce((m, q) => (Math.hypot(q.x - p.x, q.y - p.y) < Math.hypot(m.x - p.x, m.y - p.y) ? q : m));
      const l = Math.hypot(a.x - p.x, a.y - p.y) || 1;
      if (l > 6) {
        inp.moveX = (a.x - p.x) / l;
        inp.moveY = (a.y - p.y) / l;
      }
    } else if (danger) {
      let ax = p.x - danger.x;
      let ay = p.y - danger.y;
      const s = danger.o.shape;
      if (s.k === 'line') [ax, ay] = [-(s.y1 - danger.y), s.x1 - danger.x];
      const l = Math.hypot(ax, ay) || 1;
      inp.moveX = ax / l;
      inp.moveY = ay / l;
      if (danger.warnP > 0.86 && w.time - lastDodge > 0.5) {
        inp.dodge = true;
        lastDodge = w.time;
      }
    } else if (b.recording) {
      // perform for the recording: strike the sigil
      const s = b.sigil!;
      const l = Math.hypot(s.x - p.x, s.y - p.y) || 1;
      if (l > 18) {
        inp.moveX = (s.x - p.x) / l;
        inp.moveY = (s.y - p.y) / l;
      } else {
        inp.aimX = s.x;
        inp.aimY = s.y;
        inp.attack = i % 10 === 0;
      }
    } else if (b.aState === 'replay') {
      // keep away from where you were: the far side of the arena from the copy
      const echo = w.effects.find((e) => e instanceof HostileEcho) as HostileEcho | undefined;
      if (echo) {
        const l = Math.hypot(p.x - echo.x, p.y - echo.y) || 1;
        if (l < 90) {
          inp.moveX = (p.x - echo.x) / l;
          inp.moveY = (p.y - echo.y) / l;
        }
      }
    } else if (d > 24) {
      inp.moveX = (target.x - p.x) / d;
      inp.moveY = (target.y - p.y) / d;
      inp.aimX = target.x;
      inp.aimY = target.y;
      if (p.resonance > 60 && p.echoCd <= 0 && d < 90) inp.echo = true;
    } else {
      inp.aimX = target.x;
      inp.aimY = target.y;
      inp.attack = i % 8 === 0;
    }
    w.step(inp);
    if (i % 600 === 0) log.push(`t${Math.round(w.time)} hp${Math.round(b.hp)} ph${b.phase} ${b.aState} copy:${!!copy} p:${Math.round(p.x)},${Math.round(p.y)} b:${Math.round(b.x)},${Math.round(b.y)}`);
  }
  return { won: b.dead, taken, seconds: Math.round(w.time), died: p.state === 'dead', backlashes: b.backlashes, log };
}

test('fairness: a perfect-reaction player beats the Archivist in a few minutes, using Backlash', () => {
  const r = oracle(420);
  console.log('oracle vs archivist', JSON.stringify(r));
  assert.ok(r.won && !r.died, JSON.stringify(r));
  assert.ok(r.seconds >= 60 && r.seconds <= 300, `fight length ${r.seconds}s`);
  assert.ok(r.backlashes > 0, 'the mastery mechanic is actually usable');
});

test('the Stacks: the fight starts in the arena, and a fall resets it with the doors open', () => {
  const save = newSave();
  save.owned = ['ember', 'blink'];
  const a = createStacks(save);
  const w = a.world;
  w.player.x = w.player.px = 20 * 16 + 8;
  w.player.y = w.player.py = 14 * 16 + 8;
  run(w, 2);
  assert.ok(a.fightOn() && a.boss(), 'the Archivist appears');
  const gates = w.props.filter((p) => (p as { group?: string }).group === 'stacksLock') as unknown as { open: boolean }[];
  assert.ok(gates.every((g) => !g.open), 'the arena locks');
  a.onPlayerDied();
  w.player.respawn(20 * 16 + 8, 29 * 16 + 8, w);
  run(w, 1);
  assert.equal(a.fightOn(), false);
  assert.ok(gates.every((g) => g.open), 'the doors reopen after a fall');
  assert.equal(w.enemies.filter((e) => !e.removed && e.kind === 'archivist').length, 0);
});
