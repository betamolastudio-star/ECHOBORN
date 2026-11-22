import { test } from 'node:test';
import assert from 'node:assert/strict';
import { castEcho } from '../src/sim/echo/caster.ts';
import type { EchoId } from '../src/sim/echo/types.ts';
import { makeElite } from '../src/sim/elite.ts';
import { ENEMY_FACTORY } from '../src/sim/enemies.ts';
import { Hazard } from '../src/sim/hazards.ts';
import { emptyInput } from '../src/sim/input.ts';
import { TrainingDummy } from '../src/sim/refuge.ts';
import { enableResidue, Residue, ResidueLock, ResidueSocket } from '../src/sim/residue.ts';
import { TileMap } from '../src/sim/TileMap.ts';
import { World } from '../src/sim/World.ts';

const run = (w: World, n: number, inp = emptyInput()) => {
  for (let i = 0; i < n; i++) w.step({ ...inp });
};
const arena = (residue = true) => {
  const rows = Array.from({ length: 24 }, (_, y) => Array.from({ length: 40 }, (_, x) => (x === 0 || y === 0 || x === 39 || y === 23 ? '#' : '.')).join(''));
  const w = new World(new TileMap(rows), 120, 180, 3);
  if (residue) enableResidue(w);
  return w;
};
const cast = (w: World, carrier: EchoId, infusion: EchoId | null, tx: number, ty: number) => {
  const p = w.player;
  castEcho(w, { carrier, infusion, x: p.x, y: p.y, angle: Math.atan2(ty - p.y, tx - p.x), tx, ty, power: 1, replay: false });
};
const residues = (w: World) => w.effects.filter((e): e is Residue => e instanceof Residue && !e.dead);

test('residue: Blink leaves a rift; stepping into it warps you to where you landed', () => {
  const w = arena();
  w.player.grantEcho('blink');
  cast(w, 'blink', null, 240, 180);
  const r = residues(w);
  assert.equal(r.length, 1);
  assert.equal(r[0].type, 'rift');
  const landed = { x: w.player.x, y: w.player.y };
  assert.ok(landed.x > 150);
  // walk back into the departure point
  w.player.x = w.player.px = r[0].x;
  w.player.y = w.player.py = r[0].y;
  run(w, 2);
  assert.ok(Math.hypot(w.player.x - landed.x, w.player.y - landed.y) < 2, 'warped to the arrival point');
});

test('residue: enemies use rifts too', () => {
  const w = arena();
  w.player.grantEcho('blink');
  cast(w, 'blink', null, 240, 180);
  const r = residues(w)[0];
  const en = ENEMY_FACTORY.s(r.x, r.y);
  en.active = true;
  en.state = 'idle';
  w.addEnemy(en);
  w.player.x = w.player.px = 400; // out of the way
  run(w, 2);
  assert.ok(Math.hypot(en.x - r.x2, en.y - r.y2) < 6, 'the skitterling came through');
});

test('residue: Ember leaves a cinder that burns enemies; a Pulse wave bursts it', () => {
  const w = arena();
  w.player.grantEcho('ember');
  cast(w, 'ember', null, 200, 180);
  run(w, 120); // seed flies, lands, bursts
  const c = residues(w).find((r) => r.type === 'cinder');
  assert.ok(c, 'a cinder remains where the seed burst');
  const en = ENEMY_FACTORY.h(c.x + 20, c.y);
  en.active = true;
  en.state = 'idle';
  w.addEnemy(en);
  const hp0 = en.hp;
  w.player.x = w.player.px = c.x - 30;
  cast(w, 'pulse', null, c.x, c.y);
  run(w, 20);
  assert.ok(!residues(w).includes(c), 'the residue collapsed');
  assert.ok(en.hp < hp0, 'the burst hurt the enemy next to it');
});

test('residue: Anchor fixes a residue for 12 s; fixed residues on both sockets open the lock', () => {
  const w = arena();
  w.addProp(new ResidueSocket(100, 100, 'vault:1'));
  w.addProp(new ResidueSocket(300, 100, 'vault:1'));
  w.addProp(new ResidueLock('vault:1'));
  w.onResidue!('cinder', 100, 100);
  w.onResidue!('cinder', 300, 100);
  const [a, b] = residues(w);
  w.player.x = w.player.px = 100;
  w.player.y = w.player.py = 160;
  cast(w, 'anchor', null, 100, 100);
  run(w, 30);
  assert.ok(a.fixed, 'the chain fixed the first residue');
  assert.ok(a.life > 8);
  b.fix(w);
  run(w, 2);
  assert.ok(w.events.some((e) => e.t === 'puzzleSolved' && e.id === 'vault:1') || (w.props.find((p) => p instanceof ResidueLock) as ResidueLock).solved);
});

test('residue: a Recall disc carries a residue back to you', () => {
  const w = arena();
  w.onResidue!('node', 220, 180);
  const r = residues(w)[0];
  cast(w, 'recall', null, 260, 180);
  for (let i = 0; i < 240 && !r.carrier; i++) run(w, 1);
  assert.ok(r.carrier, 'picked up on the way back');
  run(w, 240);
  assert.ok(Math.hypot(r.x - w.player.x, r.y - w.player.y) < 4, 'dropped at the player');
});

test('residue: at most 4 at once (the oldest fades), 6 with Residue Weaver; none in the Grove', () => {
  const w = arena();
  for (let i = 0; i < 6; i++) w.onResidue!('cinder', 60 + i * 30, 100);
  assert.equal(residues(w).length, 4);
  w.player.addMod('weaver');
  for (let i = 0; i < 6; i++) w.onResidue!('cinder', 60 + i * 30, 140);
  assert.equal(residues(w).length, 6);
  assert.equal(residues(w)[0].life, 10, 'and they last twice as long');
  const g = arena(false);
  g.player.grantEcho('blink');
  cast(g, 'blink', null, 240, 180);
  assert.equal(residues(g).length, 0, 'areas without residue keep their old rules');
});

test('residue: casting inside a node empowers the echo once', () => {
  const w = arena();
  w.player.grantEcho('ember');
  w.player.slots = ['ember', null];
  w.onResidue!('node', w.player.x, w.player.y);
  const en = ENEMY_FACTORY.h(w.player.x + 40, w.player.y);
  en.active = true;
  en.state = 'idle';
  en.maxHp = en.hp = 100;
  w.addEnemy(en);
  run(w, 1, { ...emptyInput(), echo: true, aimX: en.x, aimY: en.y });
  assert.equal(residues(w).filter((r) => r.type === 'node').length, 0, 'the node is spent');
});

// ------------------------------------------------------------------ run modifiers

test('run modifiers change play: Fractured hurts more, Bulwark adds health and slows, Thirst feeds on kills', () => {
  const w = arena();
  const p = w.player;
  p.addMod('fractured');
  const hp0 = p.hp;
  p.receiveHit(w, { dmg: 1, team: 'enemy', sx: p.x + 10, sy: p.y, knock: 0 });
  assert.equal(hp0 - p.hp, 2, 'one extra bead lost per hit');
  const b = arena().player;
  const before = b.maxHp;
  b.addMod('bulwark');
  assert.equal(b.maxHp, before + 2);
  assert.ok(b.ms.speedMul < 1);
  const t = arena();
  t.player.addMod('thirst');
  t.player.resonance = 10;
  const en = ENEMY_FACTORY.s(200, 180);
  en.active = true;
  en.state = 'idle';
  t.addEnemy(en);
  en.die(t);
  assert.equal(t.player.resonance, 22);
});

// ------------------------------------------------------------------ elites

test('elites: tougher, shielded ones absorb, splitting ones leave two Skitterlings, vengeful ones warn before their last ring', () => {
  const w = arena();
  const sh = makeElite(ENEMY_FACTORY.h(200, 180), 'shielded');
  const base = ENEMY_FACTORY.h(0, 0).maxHp;
  assert.ok(sh.maxHp >= base * 2.4);
  sh.active = true;
  sh.state = 'idle';
  w.addEnemy(sh);
  assert.equal(sh.receiveHit(w, { dmg: 2, team: 'player', sx: 150, sy: 180, knock: 0 }), 0, 'the shield takes the first hits');
  const sp = makeElite(ENEMY_FACTORY.s(260, 180), 'splitting');
  w.addEnemy(sp);
  const n0 = w.enemies.length;
  sp.die(w);
  assert.equal(w.enemies.length, n0 + 2);
  const vg = makeElite(ENEMY_FACTORY.s(300, 180), 'vengeful');
  w.addEnemy(vg);
  vg.die(w);
  const hz = w.effects.find((e) => e instanceof Hazard) as Hazard;
  assert.ok(hz && hz.o.warn >= 0.8, 'a telegraphed ring, never instant damage');
});

test('training dummies never die, count damage, and the shielded one only takes hits from the north', () => {
  const w = arena();
  const d = new TrainingDummy(200, 180, 'still');
  d.active = true;
  w.addEnemy(d);
  for (let i = 0; i < 5; i++) d.receiveHit(w, { dmg: 3000, team: 'player', sx: 190, sy: 180, knock: 0 });
  assert.equal(d.dead, false);
  assert.equal(d.hp, d.maxHp);
  assert.ok(d.dps > 0);
  const s = new TrainingDummy(260, 180, 'shield');
  s.active = true;
  w.addEnemy(s);
  assert.equal(s.receiveHit(w, { dmg: 2, team: 'player', sx: 260, sy: 200, knock: 0 }), 0, 'blocked from the south');
  assert.ok(s.receiveHit(w, { dmg: 2, team: 'player', sx: 260, sy: 160, knock: 0 }) > 0, 'lands from the north');
});

// ------------------------------------------------------------------ code review regressions

test('review: a splitting elite\'s Skitterlings belong to its encounter (the room stays locked until they fall)', async () => {
  const { EncounterRun } = await import('../src/world/area.ts');
  const w = arena();
  const enc = new EncounterRun({ id: 'x:1', area: [1, 1, 30, 20], waves: [[{ k: 's', x: 12, y: 11, elite: 'splitting' }]] }, false);
  w.player.x = w.player.px = 150;
  w.player.y = w.player.py = 150;
  w.script = (wd) => enc.update(wd);
  for (let i = 0; i < 60; i++) w.step({ ...emptyInput() });
  assert.equal(enc.state, 'active');
  const elite = enc.enemies[0];
  elite.die(w);
  for (let i = 0; i < 5; i++) w.step({ ...emptyInput() });
  assert.equal(enc.state, 'active', 'two Skitterlings are still alive');
  for (const e of w.enemies) if (!e.dead) e.die(w);
  for (let i = 0; i < 5; i++) w.step({ ...emptyInput() });
  assert.equal(enc.state, 'done');
});

test('review: Twofold counts the fusions whose effects actually hit the elite', () => {
  const w = arena();
  const el = makeElite(ENEMY_FACTORY.h(200, 180), 'hasty');
  el.active = true;
  el.state = 'idle';
  w.addEnemy(el);
  // a melee hit right after a fusion was cast elsewhere does not count
  w.lastFusion = { id: 'orbit>anchor', t: w.time };
  el.receiveHit(w, { dmg: 1, team: 'player', sx: 150, sy: 180, knock: 0 });
  w.hitSrc = 'ember>blink';
  el.receiveHit(w, { dmg: 1, team: 'player', sx: 150, sy: 180, knock: 0 });
  w.hitSrc = 'pulse>ember';
  el.receiveHit(w, { dmg: el.hp + 50, team: 'player', sx: 150, sy: 180, knock: 0 });
  w.hitSrc = null;
  const ev = w.events.find((e) => e.t === 'enemyKilled') as { fusions?: number } | undefined;
  assert.equal(ev?.fusions, 2);
});

test('review: buying the training grounds adds them to the Refuge at once', async () => {
  const { createRefuge, addTraining } = await import('../src/world/refuge.ts');
  const { newSave } = await import('../src/game/save.ts');
  const a = createRefuge(newSave());
  const count = () => a.world.enemies.filter((e) => e.kind === 'dummy').length;
  assert.equal(count(), 1);
  addTraining(a.world);
  addTraining(a.world);
  assert.equal(count(), 3, 'moving and shielded dummies, once');
  assert.ok(a.world.props.some((p) => (p as { station?: string }).station === 'spar'));
  // the moving dummy actually moves once it has appeared
  const mover = a.world.enemies.find((e) => (e as { variant?: string }).variant === 'move')!;
  const x0 = mover.x;
  for (let i = 0; i < 120; i++) a.world.step({ ...emptyInput() });
  assert.ok(Math.abs(mover.x - x0) > 5, 'it strides back and forth');
});

test('review: at three modifiers a new one replaces the oldest', () => {
  const p = arena().player;
  p.addMod('fractured');
  p.addMod('stable');
  p.addMod('weaver');
  p.removeMod('fractured');
  p.addMod('bulwark');
  assert.deepEqual([...p.mods], ['stable', 'weaver', 'bulwark']);
  assert.equal(p.ms.extraDamageTaken, 0, 'the removed modifier no longer applies');
});

test('review: a real fusion cast is credited to the elite it hits, a fusion cast away is not', () => {
  const w = arena(false);
  const p = w.player;
  p.grantEcho('ember');
  p.grantEcho('pulse');
  p.slots = ['ember', 'pulse'];
  const el = makeElite(ENEMY_FACTORY.h(p.x + 40, p.y), 'shielded');
  el.active = true;
  el.state = 'idle';
  el.maxHp = el.hp = 500;
  w.addEnemy(el);
  // cast away from the elite: nothing reaches it
  run(w, 1, { ...emptyInput(), echo: true, aimX: p.x - 200, aimY: p.y });
  run(w, 90);
  assert.equal(el.fusionHits.size, 0, 'a fusion that never touched the elite is not counted');
  // cast at it: the blast and its pulse land
  p.resonance = p.resMax;
  p.echoCd = 0;
  run(w, 1, { ...emptyInput(), echo: true, aimX: el.x, aimY: el.y });
  run(w, 90);
  assert.ok(el.fusionHits.has('ember>pulse'), `credited: ${[...el.fusionHits]}`);
  assert.equal(w.hitSrc, null);
});

test('review: a hasty elite slows down after a lunge instead of speeding up', () => {
  const w = arena(false);
  const el = makeElite(ENEMY_FACTORY.s(200, 180), 'hasty');
  el.active = true;
  w.addEnemy(el);
  (el as unknown as { enter(s: string): void }).enter('recover');
  el.vx = 200;
  el.vy = 0;
  const x0 = el.x;
  for (let i = 0; i < 30; i++) w.step({ ...emptyInput() });
  assert.ok(Math.abs(el.vx) < 10, `velocity decays: ${el.vx}`);
  // faster than a normal Skitterling would drift, but bounded (200 px/s damped ×0.85 per tick)
  assert.ok(el.x - x0 < 30, `travelled ${el.x - x0}px`);
});
