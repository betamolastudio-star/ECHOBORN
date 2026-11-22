import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALL_MODES, newSave } from '../src/game/save.ts';
import { TileMap, F_WALK, F_BLINK } from '../src/sim/TileMap.ts';
import { generate, MAP_H, MAP_W } from '../src/world/expedition/gen.ts';
import { hashSeed, makePlan } from '../src/world/expedition/plan.ts';
import { ROOM_H, ROOM_W, ROOMS } from '../src/world/expedition/rooms.ts';
import { createExpedition } from '../src/world/expedition/expedition.ts';
import { emptyInput } from '../src/sim/input.ts';
import { TILE } from '../src/config/balance.ts';

test('room templates: 20×13, doors at columns 9-10, only known tiles', () => {
  const known = new Set('#.,ocwxprRSEAMHKUVZIn'.split(''));
  for (const r of ROOMS) {
    assert.equal(r.rows.length, ROOM_H, `${r.id} height`);
    for (const row of r.rows) {
      assert.equal(row.length, ROOM_W, `${r.id} row "${row}"`);
      for (const ch of row) assert.ok(known.has(ch), `${r.id}: unknown tile '${ch}'`);
    }
    const top = r.rows[0].slice(9, 11);
    const bottom = r.rows[ROOM_H - 1].slice(9, 11);
    if (r.kind !== 'entry') assert.notEqual(bottom, '##', `${r.id} has a bottom door`);
    if (!r.kind.startsWith('finale')) assert.equal(top, '..', `${r.id} has a top door`);
  }
});

/** Flood fill from the arrival: walls block, fracture gaps count as crossable (Blink is always owned by then). */
function reachable(rows: string[], sx: number, sy: number): Set<number> {
  const map = new TileMap(rows);
  const seen = new Set<number>([sy * map.w + sx]);
  const q = [[sx, sy]];
  while (q.length) {
    const [x, y] = q.shift()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (!map.inBounds(nx, ny)) continue;
      const k = ny * map.w + nx;
      if (seen.has(k)) continue;
      const f = map.flagsAt(nx, ny);
      if (f & F_WALK && !(f & F_BLINK)) continue;
      seen.add(k);
      q.push([nx, ny]);
    }
  }
  return seen;
}

test('every generated expedition is completable: doors, spawns, altars, fragments and the portal are reachable', () => {
  let checked = 0;
  for (const mode of ALL_MODES)
    for (let i = 0; i < 25; i++) {
      const plan = makePlan(mode, hashSeed('reach', mode, i), { challenge: i % 5 === 0 });
      const lay = generate(plan);
      assert.equal(lay.w, MAP_W);
      assert.equal(lay.h, MAP_H);
      const start = lay.markers.find((m) => m.ch === 'n')!;
      const seen = reachable(lay.rows, start.tx, start.ty);
      const ok = (tx: number, ty: number) => seen.has(ty * MAP_W + tx);
      for (const d of lay.doors) assert.ok(ok(d.tx, d.ty), `${mode} seed ${plan.seed}: door of room ${d.room} at ${d.tx},${d.ty}`);
      for (const m of lay.markers) {
        if (m.ch === 'H') continue; // behind a cracked wall: checked below
        assert.ok(ok(m.tx, m.ty), `${mode} seed ${plan.seed}: '${m.ch}' at ${m.tx},${m.ty} in ${lay.rooms[m.room].template.id}`);
      }
      // hidden fragments are next to a reachable cracked wall's alcove
      for (const h of lay.markers.filter((m) => m.ch === 'H')) {
        const k = lay.markers.find((m) => m.ch === 'K' && m.room === h.room)!;
        assert.ok(k && ok(k.tx, k.ty), 'the cracked wall is reachable');
      }
      // every room with waves has spawn slots for them
      for (const r of lay.rooms) for (const w of r.waves) for (const s of w) assert.ok(ok(s.x, s.y), `spawn at ${s.x},${s.y}`);
      checked++;
    }
  assert.equal(checked, 75);
});

test('seeds are deterministic and different seeds give different expeditions', () => {
  const a = generate(makePlan('hunt', 12345));
  const b = generate(makePlan('hunt', 12345));
  assert.deepEqual(a, b);
  const sigs = new Set<string>();
  const envs = new Set<string>();
  const forkSides = new Set<number>();
  for (let i = 0; i < 30; i++) {
    const plan = makePlan('hunt', hashSeed('var', i));
    const lay = generate(plan);
    envs.add(plan.env);
    sigs.add(lay.rooms.map((r) => r.template.id).join(','));
    forkSides.add(lay.rooms.find((r) => r.role === 'forkRisky')!.x0);
  }
  assert.ok(sigs.size >= 20, `room combinations vary (${sigs.size}/30)`);
  assert.equal(envs.size, 2, 'both environments appear');
  assert.equal(forkSides.size, 2, 'the risky branch appears on both sides');
});

test('modes differ: Lost Memories explores, Hunt fights, Surge borrows echoes', () => {
  const hunt = generate(makePlan('hunt', 77));
  const lost = generate(makePlan('lost', 77));
  const surge = generate(makePlan('surge', 77));
  const enemies = (l: typeof hunt) => l.rooms.reduce((a, r) => a + r.waves.flat().length, 0);
  assert.ok(enemies(hunt) > enemies(lost) + 6, 'Hunt has many more enemies');
  assert.ok(lost.markers.filter((m) => m.ch === 'M' || m.ch === 'H').length >= 4, 'Lost Memories has fragments to find');
  assert.equal(hunt.rooms.find((r) => r.role === 'finale')!.template.kind, 'finaleHunt');
  assert.equal(lost.rooms.find((r) => r.role === 'finale')!.template.kind, 'finaleVault');
  assert.ok(surge.surgeStart && surge.surgeOffer);
  assert.equal(new Set([...surge.surgeStart!, ...surge.surgeOffer!]).size, 4, 'four different echoes');
  assert.equal(hunt.surgeStart, null);
  assert.equal(hunt.offers.length, 2);
});

test('an expedition world builds and runs: the first room locks, the fork closes the other branch', () => {
  const save = newSave();
  save.owned = ['ember', 'blink', 'pulse', 'mirror', 'orbit', 'anchor', 'recall'];
  save.slots = ['ember', 'blink'];
  const area = createExpedition(save, makePlan('hunt', 4242), 1);
  const w = area.world;
  const inp = emptyInput();
  for (let i = 0; i < 60; i++) w.step({ ...inp });
  // walk to the first zone: teleport the player inside it and tick
  const zone1 = area.layout.rooms.find((r) => r.role === 'zone1')!;
  w.player.x = w.player.px = (zone1.x0 + 9.5) * TILE;
  w.player.y = w.player.py = (zone1.y0 + 8) * TILE;
  for (let i = 0; i < 90; i++) w.step({ ...inp });
  const enc = area.encounters.find((e) => e.def.id === `x:${zone1.index}`)!;
  assert.ok(enc.state === 'active' || enc.state === 'between', 'the fight starts when you walk in');
  // the fork: entering the safe room closes the risky branch
  const safe = area.layout.rooms.find((r) => r.role === 'forkSafe')!;
  for (const e of w.enemies) e.removed = true;
  enc.state = 'done';
  w.player.x = w.player.px = (safe.x0 + 9.5) * TILE;
  w.player.y = w.player.py = (safe.y0 + 6) * TILE;
  for (let i = 0; i < 5; i++) w.step({ ...inp });
  assert.equal(area.run.risky, 0);
  assert.ok(area.run.fork);
  const other = area.run.fork === 'L' ? 'fork:R' : 'fork:L';
  const gates = w.props.filter((p) => (p as { group?: string }).group === other) as unknown as { open: boolean }[];
  assert.ok(gates.length > 0 && gates.every((g) => !g.open), 'the other branch is sealed');
});

test('Echo Surge: the run uses a borrowed pair and leaves your own echoes untouched', () => {
  const save = newSave();
  save.owned = ['ember', 'blink'];
  save.slots = ['ember', 'blink'];
  const area = createExpedition(save, makePlan('surge', 99), 2);
  const lay = area.layout;
  assert.deepEqual([...area.world.player.owned].sort(), [...lay.surgeStart!].sort());
  assert.deepEqual(save.owned, ['ember', 'blink']);
});

test('review: every Echo Surge meets its surge altar (the altar hall), so Surgeon is reachable', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const lay = generate(makePlan('surge', seed));
    const special = lay.rooms.find((r) => r.role === 'special')!;
    assert.equal(special.template.id, 'altarHall', `seed ${seed}`);
  }
  // other modes keep drawing their special room at random
  const ids = new Set(Array.from({ length: 30 }, (_, i) => generate(makePlan('hunt', i + 1)).rooms.find((r) => r.role === 'special')!.template.id));
  assert.ok(ids.size > 1);
});

test('review: an elite killed in a room that a fall then resets is counted once', () => {
  const save = newSave();
  save.owned = ['ember', 'blink', 'pulse', 'mirror', 'orbit', 'anchor', 'recall'];
  save.slots = ['ember', 'blink'];
  const area = createExpedition(save, makePlan('hunt', 4242), 1);
  const w = area.world;
  const inp = emptyInput();
  // the game drains events after every step
  const tick = () => {
    w.step({ ...inp });
    w.events.length = 0;
  };
  const zone1 = area.layout.rooms.find((r) => r.role === 'zone1')!;
  w.player.x = w.player.px = (zone1.x0 + 9.5) * TILE;
  w.player.y = w.player.py = (zone1.y0 + 8) * TILE;
  for (let i = 0; i < 90; i++) tick();
  const enc = area.encounters.find((e) => e.def.id === `x:${zone1.index}`)!;
  assert.ok(enc.state === 'active');
  // an elite of this room dies mid-fight, then the hero falls: the room starts over
  w.events.push({ t: 'enemyKilled', kind: 's', elite: true });
  tick();
  assert.equal(area.run.elites, 1);
  area.onPlayerDied();
  assert.equal(area.run.elites, 0, 'the room resets: the elite will come back');
  // killed again and the room is cleared: it counts, once
  w.events.push({ t: 'enemyKilled', kind: 's', elite: true });
  tick();
  for (const e of w.enemies) e.removed = true;
  enc.state = 'done';
  tick();
  area.onPlayerDied();
  assert.equal(area.run.elites, 1, 'a finished room keeps its elites');
});
