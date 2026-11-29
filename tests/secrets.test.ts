import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newSave, parseSave, SAVE_VERSION, type SaveData } from '../src/game/save.ts';
import { createGrove } from '../src/world/grove.ts';
import { createCrossing } from '../src/world/crossing.ts';
import { createRefuge } from '../src/world/refuge.ts';
import { placeStory } from '../src/story/place.ts';
import { SecretEngine, type SecretAction } from '../src/secrets/engine.ts';
import { propsFor, decorFor, MUSHROOMS, STONE_ORDER, MELODY, NOTES, BRAZIERS, ORBIT_LAMPS, HOUSE_ITEMS } from '../src/secrets/layout.ts';
import { SECRETS, RELICS, CHAINS, COLLECTION } from '../src/secrets/data.ts';
import { MEMORIES, SCENES, REPLAYABLE, SCENE_AREA, TALKS } from '../src/story/script.ts';
import { F_BLINK, F_WALK } from '../src/sim/TileMap.ts';
import type { World } from '../src/sim/World.ts';
import { Curio, EchoTarget, GhostSpan, ReflectBridge, RelicProp, SecretWall, SettleSteps, Tripwire, Wisp } from '../src/sim/secrets.ts';
import { TILE } from '../src/config/balance.ts';
import { emptyInput } from '../src/sim/input.ts';
import { SECRET_TALKS, secretTalk } from '../src/secrets/talks.ts';

const ALL = ['ember', 'blink', 'pulse', 'mirror', 'thorn', 'orbit', 'anchor', 'recall'] as const;
const OPEN = ['open:grove.roots', 'open:grove.slab', 'pond.held', 'open:crossing.clockdoor', 'open:crossing.bell', 'span.held', 'open:refuge.seal'];

function save(extra: Partial<SaveData> = {}, flags: string[] = []): SaveData {
  const s = newSave();
  s.owned = [...ALL];
  s.intro = true;
  s.completed = true;
  Object.assign(s, extra);
  s.world.flags.push(...flags);
  return s;
}

function build(area: 'grove' | 'crossing' | 'refuge', s: SaveData): { world: World; eng: SecretEngine; start: { x: number; y: number } } {
  const a = area === 'grove' ? createGrove(s) : area === 'crossing' ? createCrossing(s, null) : createRefuge(s, null);
  placeStory(area, a.world, s);
  const eng = new SecretEngine(s, a.world, area);
  return { world: a.world, eng, start: a.start };
}

/** Tiles reachable on foot from a point (optionally Blinking across blink-able tiles). */
function reach(world: World, from: { x: number; y: number }, blink = false): Set<string> {
  const m = world.map;
  const ok = (tx: number, ty: number) => {
    const f = m.flagsAt(tx, ty);
    if (f & F_WALK && !(blink && f & F_BLINK)) return false;
    return world.isFree(tx * TILE + 8, ty * TILE + 8, 4, 0);
  };
  const seen = new Set<string>();
  const q: [number, number][] = [[Math.floor(from.x / TILE), Math.floor(from.y / TILE)]];
  seen.add(q[0].join(','));
  while (q.length) {
    const [x, y] = q.shift()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      const k = `${nx},${ny}`;
      if (seen.has(k) || !m.inBounds(nx, ny) || !ok(nx, ny)) continue;
      seen.add(k);
      q.push([nx, ny]);
    }
  }
  return seen;
}

/** A prop at (tx, ty) can be used if its own tile or a neighbour is reachable. */
const usable = (r: Set<string>, at: [number, number]) => {
  const tx = Math.floor(at[0] + 0.5 - 0.0001);
  const ty = Math.floor(at[1] + 0.5 - 0.0001);
  for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) if (r.has(`${tx + dx},${ty + dy}`)) return true;
  return false;
};

const drain = (eng: SecretEngine, world: World): SecretAction[] => {
  const out: SecretAction[] = [];
  for (const e of world.events.splice(0)) if (e.t === 'secret') out.push(...eng.handle({ kind: e.kind, id: e.id, tag: e.tag, src: e.src }));
  return out;
};

const target = (world: World, id: string) => world.props.find((p): p is EchoTarget => p instanceof EchoTarget && p.sid === id)!;
const curioOf = (world: World, id: string) => world.props.find((p): p is Curio => p instanceof Curio && p.sid === id)!;
const strike = (world: World, t: EchoTarget, tags: string[], team: 'player' | 'enemy' = 'player') => t.onHit(world, { dmg: 1, team, sx: 0, sy: 0, knock: 0, tags });
/** Lets time pass for a few props (cooldowns run down; the world clock moves). */
const wait = (world: World, props: { update(w: World): void }[], ticks: number) => {
  for (let i = 0; i < ticks; i++) {
    world.tick++;
    for (const p of props) p.update(world);
  }
};
const hints = (acts: SecretAction[]) => acts.flatMap((a) => (a.a === 'hint' ? [a.text] : [])).join(' | ');
const CROSSING_DONE = ['c:moths', 'c:court', 'c:warden', 'c:knight'];

test('save v5: v4 saves migrate with an empty world state; hostile data is dropped', () => {
  const v4 = JSON.stringify({ v: 4, owned: ['ember'], story: { seen: ['scene:prologue'] } });
  const s = parseSave(v4);
  assert.equal(s.v, SAVE_VERSION);
  assert.equal(SAVE_VERSION, 5);
  assert.deepEqual(s.world, { secrets: [], relics: [], flags: [], visits: {} });
  const bad = parseSave(JSON.stringify({ v: 5, world: { secrets: ['sec:ok', 'nope', 7, '<b>'], relics: ['relic:a', 'sec:x'], flags: ['ok.flag', 'BAD FLAG'], visits: { grove: 3, '<x>': 1, crossing: 'many' } } }));
  assert.deepEqual(bad.world.secrets, ['sec:ok']);
  assert.deepEqual(bad.world.relics, ['relic:a']);
  assert.deepEqual(bad.world.flags, ['ok.flag']);
  assert.deepEqual(bad.world.visits, { grove: 3 });
});

test('data integrity: ids unique, chains point at real things, relic and secret counts on target', () => {
  const ids = SECRETS.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(new Set(RELICS.map((r) => r.id)).size, RELICS.length);
  assert.ok(COLLECTION.length >= 8 && COLLECTION.length <= 12, `relics ${COLLECTION.length}`);
  assert.ok(SECRETS.filter((s) => s.cat === 'egg').length >= 6);
  const env = SECRETS.filter((s) => s.cat === 'secret').length;
  assert.ok(env >= 20 && env <= 25, `environmental secrets ${env} (target 20-25)`);
  assert.equal(CHAINS.length, 3);
  for (const c of CHAINS)
    for (const st of c.steps) {
      const n = st.need;
      const ok = n.startsWith('flag:') || n.startsWith('scene:') ? true : n.startsWith('mem:') ? MEMORIES.some((m) => m.id === n) : n.startsWith('relic:') ? RELICS.some((r) => r.id === n) : ids.includes(n);
      assert.ok(ok, `${c.id} → ${n}`);
      if (n.startsWith('scene:')) assert.ok(SCENES[n], n);
    }
  for (const id of REPLAYABLE) assert.ok(SCENES[id] && SCENE_AREA[id], id);
  for (const t of [...SECRETS.map((s) => [s.name, s.note, s.hint]), ...RELICS.map((r) => [r.name, r.desc, r.story, r.hint])].flat()) assert.ok(t.length <= 160, t);
});

test('every secret prop stands on reachable ground once its puzzle is solved', () => {
  for (const area of ['grove', 'crossing', 'refuge'] as const) {
    const s = save({ bosses: ['rootbound', 'knight'], puzzles: ['bramble', 'shrineGate', 'exitGate', 'c:roots', 'c:drift', 'c:shortcut'] }, OPEN);
    const { world, start } = build(area, s);
    const r = reach(world, start, true);
    for (const p of propsFor(area, s)) {
      if (p.k === 'micro' || p.k === 'wall') continue;
      assert.ok(usable(r, p.at), `${area} ${p.k} ${'id' in p ? p.id : ''} at ${p.at}`);
    }
    for (const m of MEMORIES.filter((x) => x.area === area)) assert.ok(usable(r, m.at), `${area} memory ${m.id} at ${m.at}`);
  }
});

test('hidden places stay hidden until their secret is solved (no shortcut around a puzzle)', () => {
  const g = build('grove', save({ bosses: ['rootbound'], puzzles: ['bramble', 'shrineGate', 'exitGate'] }));
  const rg = reach(g.world, g.start, false);
  assert.ok(!usable(rg, [26, 5]), 'stones cell');
  assert.ok(!rg.has('32,34'), 'pond grotto');
  assert.ok(!rg.has('6,43'), 'dry roots hollow');
  assert.ok(!rg.has('64,8'), 'workshop on foot');
  assert.ok(reach(g.world, g.start, true).has('64,8'), 'workshop with Blink');
  assert.ok(rg.has('13,29'), 'the hollow tree is open on foot (its secret is noticing it)');
  const c = build('crossing', save({ bosses: ['knight'] }));
  const rc = reach(c.world, c.start, true);
  assert.ok(!rc.has('11,45'), 'clock room');
  assert.ok(!rc.has('62,6'), 'bell alcove');
  assert.ok(!rc.has('55,40'), 'viewpoint');
  const r = build('refuge', save());
  const rr = reach(r.world, r.start, false);
  assert.ok(!rr.has('54,5'), 'forgotten chamber');
  assert.ok(!rr.has('42,32'), 'islet on foot');
  assert.ok(reach(r.world, r.start, true).has('42,32'), 'islet with Blink');
});

test('the Hollow Tree: diary, Ember on the lantern, the memory, then the relic (once)', () => {
  const s = save();
  const { world, eng } = build('grove', s);
  const diary = world.props.find((p) => p instanceof Curio && p.sid === 'grove.diary')!;
  diary.interact(world);
  const read = drain(eng, world);
  assert.ok(read.some((a) => a.a === 'read'));
  const lantern = world.props.find((p) => p instanceof EchoTarget && p.sid === 'grove.lantern')!;
  lantern.onHit(world, { dmg: 1, team: 'player', sx: 0, sy: 0, knock: 0, tags: ['blade'] });
  assert.equal(drain(eng, world).length, 0, 'a blade does nothing');
  lantern.onHit(world, { dmg: 1, team: 'player', sx: 0, sy: 0, knock: 0, tags: ['fire'] });
  const acts = drain(eng, world);
  assert.ok(acts.some((a) => a.a === 'memory' && a.id === 'mem:grove.waiting'));
  assert.ok(!world.props.some((p) => p instanceof RelicProp && p.relic === 'relic:toy.lantern'), 'the relic waits for the memory');
  s.story.memories.push('mem:grove.waiting');
  eng.onMemory('mem:grove.waiting');
  const relic = world.props.find((p): p is RelicProp => p instanceof RelicProp && p.relic === 'relic:toy.lantern')!;
  assert.ok(relic);
  relic.interact(world);
  const got = drain(eng, world);
  assert.ok(got.some((a) => a.a === 'relic'));
  assert.ok(got.some((a) => a.a === 'found' && a.id === 'sec:grove.hollowtree'));
  assert.equal(eng.handle({ kind: 'relic', id: 'relic:toy.lantern' }).length, 0, 'never twice');
  // reloaded: lantern still lit, relic gone
  const again = build('grove', s);
  assert.ok((again.world.props.find((p) => p instanceof EchoTarget && p.sid === 'grove.lantern') as EchoTarget).lit);
  assert.ok(!again.world.props.some((p) => p instanceof RelicProp && p.relic === 'relic:toy.lantern'));
});

test('the Three Stones: the drawn order opens the cell; a wrong touch resets without harm', () => {
  const s = save();
  const { world, eng } = build('grove', s);
  const touch = (id: string) => {
    (world.props.find((p) => p instanceof Curio && p.sid === id) as Curio).interact(world);
    return drain(eng, world);
  };
  touch(STONE_ORDER[0]);
  touch(STONE_ORDER[2]); // wrong
  assert.ok(!s.world.flags.includes('open:grove.slab'));
  for (const id of STONE_ORDER) touch(id);
  assert.ok(s.world.flags.includes('open:grove.slab'));
  assert.ok((world.props.find((p) => p instanceof SecretWall && p.group === 'grove.slab') as SecretWall).open);
  assert.ok(s.world.secrets.includes('sec:grove.stones'));
  const sym = touch('grove.symbol');
  assert.ok(sym.some((a) => a.a === 'clue' && a.n === 1));
});

test('the Silent Pond holds only an Anchor thrown while it remembers the bridge', () => {
  const s = save();
  const { world, eng } = build('grove', s);
  const pond = world.props.find((p): p is ReflectBridge => p instanceof ReflectBridge)!;
  assert.equal(world.map.charAt(36, 34), '~');
  pond.show = 0;
  pond.onAnchor(world, 5);
  assert.ok(!pond.held);
  pond.show = 1;
  pond.onAnchor(world, 5);
  assert.ok(pond.held);
  drain(eng, world);
  assert.ok(s.world.secrets.includes('sec:grove.pond'));
  assert.equal(world.map.charAt(36, 34), 'b');
  const re = build('grove', s);
  assert.equal(re.world.map.charAt(36, 34), 'b', 'still there after a reload');
});

test('the Dancing Mushrooms dance only shortest first', () => {
  const s = save();
  const { world, eng } = build('grove', s);
  const push = (h: number) => eng.handle({ kind: 'echo', id: `mush.${h}`, tag: 'push' });
  push(1);
  push(3);
  assert.ok(!s.world.secrets.includes('egg:mushrooms'));
  let last: SecretAction[] = [];
  for (const [, , h] of [...MUSHROOMS].sort((a, b) => a[2] - b[2])) last = push(h);
  assert.ok(last.some((a) => a.a === 'scene' && a.id === 'scene:mushrooms'));
  assert.ok(s.world.secrets.includes('egg:mushrooms'));
  void world;
});

test('the Following Wisp waits in a place picked by visits, and leads to the glade', () => {
  const spots = new Set<string>();
  for (let v = 0; v < 3; v++) {
    const s = save({ puzzles: ['bramble'] });
    s.world.visits.grove = v;
    const { world } = build('grove', s);
    const w = world.props.find((p): p is Wisp => p instanceof Wisp)!;
    spots.add(`${w.x},${w.y}`);
  }
  assert.equal(spots.size, 3);
  const s = save();
  const { world, eng } = build('grove', s);
  const w = world.props.find((p): p is Wisp => p instanceof Wisp)!;
  const target = w.path[w.path.length - 1];
  // walk the player alongside the wisp until it arrives
  for (let i = 0; i < 60 * 60 && !w.arrived; i++) {
    world.player.x = w.x - 10;
    world.player.y = w.y + 6;
    w.update(world);
  }
  assert.ok(w.arrived);
  assert.equal(`${w.x},${w.y}`, `${target.x},${target.y}`);
  drain(eng, world);
  assert.ok(s.world.secrets.includes('sec:grove.wisp'));
  assert.ok(world.props.some((p) => p instanceof RelicProp && p.relic === 'relic:glass.bell'));
});

test('Crossing: Recall on the gears opens the clock room; Recall then Anchor holds the broken bridge', () => {
  const s = save({ bosses: ['knight'] });
  const { world, eng } = build('crossing', s);
  const gears = world.props.find((p): p is EchoTarget => p instanceof EchoTarget && p.sid === 'clock.gears')!;
  gears.onRecall(world);
  const acts = drain(eng, world);
  assert.ok(acts.some((a) => a.a === 'scene' && a.id === 'scene:clock'));
  assert.ok(s.world.flags.includes('open:crossing.clockdoor'));
  const span = world.props.find((p): p is GhostSpan => p instanceof GhostSpan)!;
  span.onAnchor(world, 5);
  assert.equal(span.state, 'ghost', 'nothing to hold yet');
  span.onRecall(world);
  span.onAnchor(world, 5);
  assert.equal(span.state, 'held');
  drain(eng, world);
  assert.ok(s.world.secrets.includes('sec:crossing.bridge'));
  assert.equal(world.map.charAt(52, 36), 'k');
});

test('Crossing: braziers by tally, the four lamps in one turn, the armour after the bridge memory', () => {
  const s = save({ bosses: ['knight'] });
  const { world, eng } = build('crossing', s);
  for (const [id] of [...BRAZIERS].sort((a, b) => a[3] - b[3])) eng.handle({ kind: 'echo', id, tag: 'fire' });
  assert.ok(s.world.secrets.includes('sec:crossing.braziers'));
  for (const [id] of ORBIT_LAMPS) eng.handle({ kind: 'echo', id, tag: 'orbit' });
  assert.ok(s.world.secrets.includes('sec:crossing.orbit'));
  assert.ok(world.props.some((p) => p instanceof RelicProp && p.relic === 'relic:torn.photo'));
  assert.ok(eng.handle({ kind: 'curio', id: 'crossing.armor' }).every((a) => a.a !== 'memory'), 'means nothing yet');
  s.story.memories.push('mem:crossing.bridge');
  assert.ok(eng.handle({ kind: 'curio', id: 'crossing.armor' }).some((a) => a.a === 'memory' && a.id === 'mem:crossing.captain'));
});

test('the Ninth Echo: three clues in three areas light the seal; the chamber, the chord, the scarf, once', () => {
  const s = save({ bosses: ['knight', 'rootbound'] });
  s.story.memories.push(...HOUSE_ITEMS.map(([m]) => m));
  const g = build('grove', s);
  g.eng.handle({ kind: 'curio', id: 'grove.symbol' });
  const c = build('crossing', s);
  c.eng.handle({ kind: 'curio', id: 'clock.score' });
  const r = build('refuge', s);
  // the house is full: its memory crystal appears; recovering it is the third clue
  r.eng.onMemory('mem:refuge.first');
  assert.ok(s.world.flags.includes('house.full'));
  s.story.memories.push('mem:refuge.singer');
  const acts = r.eng.onMemory('mem:refuge.singer');
  assert.ok(acts.some((a) => a.a === 'chain' && a.id === 'chain:ninth'));
  assert.ok(r.eng.sealReady());
  r.eng.openSeal();
  const rr = reach(r.world, r.start, false);
  assert.ok(rr.has('54,4') || rr.has('53,5'), 'the chamber is open');
  assert.ok(r.eng.handle({ kind: 'curio', id: 'ninth.resonator' }).some((a) => a.a === 'scene' && a.id === 'scene:ninth'));
  const done = r.eng.onScene('scene:ninth');
  assert.ok(done.some((a) => a.a === 'found' && a.id === 'myst:ninth'));
  assert.ok(done.some((a) => a.a === 'cosmetic' && a.id === 'scarf_ninth'));
  assert.ok(r.world.props.some((p) => p instanceof RelicProp && p.relic === 'relic:ninth.chord'));
  assert.equal(r.eng.onScene('scene:ninth').filter((a) => a.a === 'cosmetic' || a.a === 'found').length, 0, 'never twice');
  assert.ok(s.unlocks.includes('scarf_ninth'));
});

test('the Secret Melody: the motif on the organ makes the Heart sing', () => {
  const s = save();
  const { eng } = build('refuge', s);
  assert.deepEqual(MELODY.map((n) => Object.values(NOTES).find((x) => x.n === n)!.midi), [69, 74, 76, 77, 76, 74]);
  eng.handle({ kind: 'curio', id: 'organ.k3' });
  let last: SecretAction[] = [];
  for (const n of MELODY) last = eng.handle({ kind: 'curio', id: `organ.k${n}` });
  assert.ok(last.some((a) => a.a === 'scene' && a.id === 'scene:melody'));
  assert.ok(s.world.secrets.includes('egg:melody'));
});

test('Orren’s drawer stays shut until he has told the truth', () => {
  const s = save();
  const { eng } = build('refuge', s);
  assert.ok(eng.handle({ kind: 'curio', id: 'orren.desk' }).every((a) => a.a !== 'scene'));
  s.story.seen.push('scene:orren.keys');
  assert.ok(eng.handle({ kind: 'curio', id: 'orren.desk' }).some((a) => a.a === 'scene' && a.id === 'scene:regret'));
  assert.ok(s.world.secrets.includes('sec:refuge.drawer'));
});

test('decor is deterministic and only depends on the save', () => {
  const a = save();
  const b = save();
  for (const area of ['grove', 'crossing', 'refuge', 'stacks']) assert.deepEqual(decorFor(area, a), decorFor(area, b));
  a.world.flags.push('tree.lit');
  assert.notDeepEqual(decorFor('grove', a), decorFor('grove', b));
});

// ------------------------------------------------------------------ review regressions (Phase 7 code review)

test('a lit lantern whose memory never played plays it again (fight, reload): the relic is never lost', () => {
  const s = save();
  s.world.flags.push('tree.lit', 'lit:grove.lantern'); // lit, then the page closed before the memory
  const { world, eng } = build('grove', s);
  assert.ok(!world.props.some((p) => p instanceof RelicProp && p.relic === 'relic:toy.lantern'));
  assert.ok(eng.handle({ kind: 'echo', id: 'grove.lantern', tag: 'fire' }).some((a) => a.a === 'memory' && a.id === 'mem:grove.waiting'), 'another Ember replays it');
  assert.ok(eng.handle({ kind: 'zone', id: 'tree.inside' }).some((a) => a.a === 'memory'), 'walking into the tree replays it');
  // the memory is recorded when it starts: even cut short, the relic is there on the next visit
  s.story.memories.push('mem:grove.waiting');
  const again = build('grove', s);
  assert.ok(again.world.props.some((p) => p instanceof RelicProp && p.relic === 'relic:toy.lantern'));
  assert.equal(again.eng.handle({ kind: 'zone', id: 'tree.inside' }).length, 0, 'and it does not play again');
});

test('Orren’s drawer: opened but its memory never played, the desk plays it again', () => {
  const s = save();
  s.story.seen.push('scene:orren.keys');
  s.world.flags.push('drawer.open');
  const { eng, world } = build('refuge', s);
  assert.ok(eng.handle({ kind: 'curio', id: 'orren.desk' }).some((a) => a.a === 'scene' && a.id === 'scene:regret'));
  assert.equal((world.props.find((p) => p instanceof Curio && p.sid === 'orren.desk') as Curio).state, 'open', 'the drawer looks open');
  s.story.memories.push('mem:refuge.regret');
  assert.ok(eng.handle({ kind: 'curio', id: 'orren.desk' }).every((a) => a.a !== 'scene'), 'once remembered, it is only a drawer');
  const again = build('refuge', s);
  assert.ok(again.world.props.some((p) => p instanceof RelicProp && p.relic === 'relic:blueprint'));
});

test('a memory recorded before the page closed still completes its secret on the next load (quietly, once)', () => {
  const s = save();
  s.story.memories.push('mem:refuge.singer', 'mem:grove.camp', ...HOUSE_ITEMS.map(([m]) => m));
  build('refuge', s);
  assert.ok(s.world.flags.includes('clue.singer'));
  assert.ok(s.world.flags.includes('house.full'));
  assert.ok(s.world.secrets.includes('sec:refuge.house'));
  assert.ok(s.world.secrets.includes('sec:grove.camp'));
  const shards = s.shards;
  build('refuge', s);
  assert.equal(s.shards, shards, 'nothing is paid twice');
});

test('Anchor chains fly through secret props that do not take an anchor (no wasted cast)', async () => {
  const { AnchorBolt } = await import('../src/sim/echo/prims.ts');
  const s = save();
  const { world } = build('grove', s);
  const mush = world.props.find((p): p is EchoTarget => p instanceof EchoTarget && p.sid === 'mush.3')!;
  assert.equal(mush.acceptsAnchor(), false);
  let bitProp: unknown = 'none';
  const bolt = new AnchorBolt(mush.x - 30, mush.y, 0, 120, (b) => (bitProp = b.prop));
  for (let i = 0; i < 30 && !bolt.dead; i++) bolt.update(world);
  assert.ok(bitProp === null || bitProp === 'none', 'the chain did not stop on the mushroom');
  const pond = world.props.find((p): p is ReflectBridge => p instanceof ReflectBridge)!;
  assert.equal(pond.acceptsAnchor(), true, 'the remembering pond still takes it');
  pond.held = true;
  assert.equal(pond.acceptsAnchor(), false, 'a held bridge lets chains fly over the water');
});

test('puzzles solved in an earlier visit look solved after a reload', () => {
  const s = save({ bosses: ['knight'] }, ['orbit.open', 'open:crossing.bell']);
  const { world } = build('crossing', s);
  assert.equal((world.props.find((p) => p instanceof Curio && p.sid === 'orbit.statue') as Curio).state, 'open');
  assert.ok(world.props.filter((p): p is EchoTarget => p instanceof EchoTarget && p.sid.startsWith('lamp.')).every((t) => t.lit));
  assert.ok(world.props.filter((p): p is EchoTarget => p instanceof EchoTarget && p.sid.startsWith('brazier.')).every((t) => t.lit));
});

test('the smaller secrets: dry roots, camp, reflection, islet, workshop, wrong memory, each paid once', () => {
  const s = save({ bosses: ['knight'] });
  const g = build('grove', s);
  const roots = g.world.props.find((p): p is EchoTarget => p instanceof EchoTarget && p.sid === 'grove.roots')!;
  roots.onHit(g.world, { dmg: 1, team: 'player', sx: 0, sy: 0, knock: 0, tags: ['fire'] });
  drain(g.eng, g.world);
  assert.ok(s.world.secrets.includes('sec:grove.roots'));
  assert.ok((g.world.props.find((p) => p instanceof SecretWall && p.group === 'grove.roots') as SecretWall).open);
  const shards = s.shards;
  assert.ok(g.eng.handle({ kind: 'curio', id: 'grove.cache' }).some((a) => a.a === 'shards'));
  assert.equal(g.eng.handle({ kind: 'curio', id: 'grove.cache' }).filter((a) => a.a === 'shards').length, 0, 'the cache pays once');
  assert.ok(s.shards > shards);
  g.eng.handle({ kind: 'curio', id: 'camp.pack' });
  assert.ok(s.world.relics.includes('relic:compass') && s.world.secrets.includes('sec:grove.camp'));
  const dev = g.eng.handle({ kind: 'zone', id: 'dev.enter' });
  assert.ok(dev.some((a) => a.a === 'found' && a.id === 'egg:workshop'));
  assert.ok(g.eng.handle({ kind: 'curio', id: 'dev.gift' }).some((a) => a.a === 'cosmetic' && a.id === 'scarf_sketch'));
  assert.equal(g.eng.handle({ kind: 'curio', id: 'dev.gift' }).filter((a) => a.a === 'cosmetic').length, 0);
  const c = build('crossing', s);
  assert.ok(c.eng.handle({ kind: 'curio', id: 'garden.mirror' }).some((a) => a.a === 'scene' && a.id === 'scene:reflection'));
  c.eng.onScene('scene:reflection');
  assert.ok(s.world.secrets.includes('egg:reflection'));
  const r = build('refuge', s);
  r.eng.handle({ kind: 'relic', id: 'relic:figurine' });
  assert.ok(s.world.secrets.includes('sec:refuge.islet'));
  s.story.memories.push('mem:refuge.council');
  r.eng.onMemory('mem:refuge.council');
  assert.ok(s.world.secrets.includes('egg:council'));
});

test('the Watcher chain completes from the camp memory, the viewpoint scene and the reflection', () => {
  const s = save({ bosses: ['knight'] }, ['span.held']);
  s.story.memories.push('mem:grove.camp');
  const c = build('crossing', s);
  assert.ok(c.eng.handle({ kind: 'zone', id: 'zone.viewpoint' }).some((a) => a.a === 'scene' && a.id === 'scene:watcher.returns'));
  s.story.seen.push('scene:watcher.returns');
  assert.equal(c.eng.handle({ kind: 'zone', id: 'zone.viewpoint' }).length, 0, 'it plays once');
  const done = c.eng.onScene('scene:reflection');
  assert.ok(done.some((a) => a.a === 'chain' && a.id === 'chain:watcher'));
});

// ------------------------------------------------------------------ second wave (five more secrets)

test('the Unburnt Letter answers only Phoenix Trace (Ember then Recall) and explains the near misses', () => {
  const s = save({ bosses: ['knight'], encounters: CROSSING_DONE });
  const { world, eng } = build('crossing', s);
  const ash = target(world, 'letter.ashes');
  const burn = (src: string | null) => {
    world.hitSrc = src;
    strike(world, ash, ['fire']);
    world.hitSrc = null;
    const acts = drain(eng, world);
    wait(world, [ash], 40);
    return acts;
  };
  assert.match(hints(burn(null)), /only ever goes one way/, 'plain fire');
  assert.match(hints(burn('ember>pulse')), /forged fire/, 'the right carrier, the wrong infusion');
  assert.match(hints(burn('recall>ember')), /has to be the one that turns back/, 'the right pair in the wrong order');
  assert.equal(hints(burn(null)), '', 'each nudge once per visit');
  strike(world, ash, ['fire'], 'enemy');
  assert.equal(drain(eng, world).length, 0, 'enemy fire never counts');
  assert.ok(!s.world.secrets.includes('sec:crossing.letter'));
  const ok = burn('ember>recall');
  assert.ok(ok.some((a) => a.a === 'found' && a.id === 'sec:crossing.letter'));
  assert.ok(ok.some((a) => a.a === 'read' && a.lines.some((l) => l.includes('write my name somewhere'))));
  assert.ok(ash.removed, 'the ash is gone');
  assert.ok(curioOf(world, 'letter.page'), 'the page can be read again');
  const before = s.shards;
  assert.equal(eng.handle({ kind: 'echo', id: 'letter.ashes', tag: 'fire', src: 'ember>recall' }).length, 0, 'never twice');
  assert.equal(s.shards, before);
  const again = build('crossing', s);
  assert.ok(curioOf(again.world, 'letter.page'), 'reload: the page');
  assert.ok(!again.world.props.some((p) => p instanceof EchoTarget && p.sid === 'letter.ashes'), 'reload: no ash');
});

test('the Unburnt Letter: a real Phoenix Trace cast by the player unburns it (and plain Ember does not)', () => {
  for (const [slots, expect] of [
    [['ember', null], false],
    [['ember', 'recall'], true],
  ] as [[string, string | null], boolean][]) {
    const s = save({ bosses: ['knight'], encounters: CROSSING_DONE });
    const { world, eng } = build('crossing', s);
    const ash = target(world, 'letter.ashes');
    const p = world.player;
    p.x = p.px = ash.x - 36;
    p.y = p.py = ash.y;
    p.slots = slots as typeof p.slots;
    world.step({ ...emptyInput(), echo: true, aimX: ash.x, aimY: ash.y });
    let n = 0;
    for (let i = 0; i < 180; i++) {
      world.step(emptyInput());
      n += drain(eng, world).length;
    }
    assert.ok(n > 0, `${slots}: the fire reached the ash`);
    assert.equal(s.world.secrets.includes('sec:crossing.letter'), expect, `${slots}`);
  }
});

test('the Chorus Crystal sings the voice you carry; carrying the Mirror it sings with itself', () => {
  const s = save({ bosses: ['knight'], encounters: CROSSING_DONE });
  const { world, eng } = build('crossing', s);
  const crystal = curioOf(world, 'chorus.crystal');
  const listen = (slots: [string | null, string | null]) => {
    world.player.slots = slots as typeof world.player.slots;
    crystal.interact(world);
    return drain(eng, world);
  };
  const silent = listen([null, null]);
  assert.ok(!silent.some((a) => a.a === 'note') && /silent/.test(hints(silent)));
  const two = listen(['ember', 'pulse']);
  assert.deepEqual(two.flatMap((a) => (a.a === 'note' ? [a.midi] : [])), [62, 65], 'one voice per echo carried');
  assert.match(hints(two), /your Ember/);
  assert.ok(!two.some((a) => a.a === 'found'));
  const duet = listen(['pulse', 'mirror']);
  assert.equal(duet.filter((a) => a.a === 'note').length, 3, 'the Mirror sings twice');
  assert.ok(duet.some((a) => a.a === 'scene' && a.id === 'scene:chorus'));
  assert.ok(duet.some((a) => a.a === 'found' && a.id === 'sec:crossing.chorus'));
  const later = listen(['mirror', null]);
  assert.ok(!later.some((a) => a.a === 'scene' || a.a === 'found'), 'the scene plays once (the Archive replays it)');
  assert.ok(REPLAYABLE.includes('scene:chorus') && SCENE_AREA['scene:chorus'] === 'crossing');
});

test('the Twin Bells ring for everyone only together: one bell, a slow walk or a Pulse never do', () => {
  const s = save();
  const { world, eng } = build('refuge', s);
  const a = target(world, 'bell.a');
  const b = target(world, 'bell.b');
  strike(world, a, ['blade']);
  const alone = drain(eng, world);
  assert.ok(alone.some((x) => x.a === 'sfx' && x.id === 'bell') && /rings alone/.test(hints(alone)));
  wait(world, [a, b], 70); // walking from one bell to the other takes about a second
  strike(world, b, ['blade']);
  drain(eng, world);
  assert.ok(!s.world.secrets.includes('sec:refuge.bells'), 'too slow');
  wait(world, [a, b], 70);
  strike(world, a, ['push']);
  strike(world, b, ['push']);
  assert.equal(drain(eng, world).length, 0, 'a shove is not a strike');
  // your double strikes one while you strike the other
  strike(world, a, ['blade', 'ghost']);
  wait(world, [a, b], 12);
  strike(world, b, ['blade']);
  const home = drain(eng, world);
  assert.ok(home.some((x) => x.a === 'scene' && x.id === 'scene:bells'));
  assert.ok(home.some((x) => x.a === 'found' && x.id === 'sec:refuge.bells'));
  assert.ok(a.lit && b.lit, 'ribbons');
  const again = build('refuge', s);
  assert.ok(target(again.world, 'bell.a').lit && target(again.world, 'bell.b').lit, 'still there after a reload');
  strike(again.world, target(again.world, 'bell.a'), ['blade']);
  assert.ok(!drain(again.eng, again.world).some((x) => x.a === 'found' || x.a === 'scene'), 'once');
});

test('the Twin Bells with real casts: a Twin Step from one bell to the other rings both at once', () => {
  const s = save();
  const { world, eng } = build('refuge', s);
  const a = target(world, 'bell.a');
  const b = target(world, 'bell.b');
  const p = world.player;
  p.x = p.px = a.x + 14;
  p.y = p.py = a.y + 10;
  p.slots = ['blink', 'mirror'];
  world.step({ ...emptyInput(), echo: true, aimX: b.x, aimY: b.y + 10 });
  for (let i = 0; i < 120 && !s.world.secrets.includes('sec:refuge.bells'); i++) {
    world.step(emptyInput());
    drain(eng, world);
  }
  assert.ok(s.world.secrets.includes('sec:refuge.bells'));
});

test('the Twin Bells with real casts: strike one, walk to the other, cast Mirror, strike with your double', () => {
  const s = save();
  const { world, eng } = build('refuge', s);
  const a = target(world, 'bell.a');
  const b = target(world, 'bell.b');
  const p = world.player;
  p.x = p.px = a.x + 14;
  p.y = p.py = a.y + 2;
  p.slots = ['mirror', null];
  const hits: string[] = [];
  const step = (inp = emptyInput()) => {
    world.step(inp);
    for (const e of world.events.splice(0)) if (e.t === 'secret') {
      if (e.kind === 'echo') hits.push(`${e.id}:${e.tag}`);
      eng.handle({ kind: e.kind, id: e.id, tag: e.tag, src: e.src });
    }
  };
  step({ ...emptyInput(), attack: true, aimX: a.x, aimY: a.y });
  for (let i = 0; i < 30; i++) step();
  assert.ok(hits.includes('bell.a:blade'), 'your blade rang the first bell');
  for (let i = 0; i < 200 && p.x < b.x - 14; i++) step({ ...emptyInput(), moveX: 1 });
  assert.ok(p.x >= b.x - 14, 'walked to the second bell');
  step({ ...emptyInput(), echo: true, aimX: b.x, aimY: b.y });
  // watch your double: the moment it strikes the first bell, strike the second
  let struck = false;
  for (let i = 0; i < 420 && !s.world.secrets.includes('sec:refuge.bells'); i++) {
    const cue = hits.includes('bell.a:ghost') && !struck;
    if (cue) struck = true;
    step(cue ? { ...emptyInput(), attack: true, aimX: b.x, aimY: b.y } : emptyInput());
  }
  assert.ok(hits.includes('bell.a:ghost'), 'the double rang the first bell');
  assert.ok(s.world.secrets.includes('sec:refuge.bells'), `both rang together (${hits.join(', ')})`);
});

test('the Well That Answers: a Pulse wakes it once; a blade only clangs', () => {
  const s = save();
  const { world, eng } = build('refuge', s);
  const well = target(world, 'well.depth');
  strike(world, well, ['blade']);
  assert.equal(drain(eng, world).length, 0);
  curioOf(world, 'well.rim').interact(world);
  assert.ok(drain(eng, world).some((a) => a.a === 'read' && a.lines.some((l) => l.includes('Knock, and it answers'))));
  const before = s.shards;
  strike(world, well, ['push']);
  const woke = drain(eng, world);
  assert.ok(woke.some((a) => a.a === 'found' && a.id === 'sec:refuge.well'));
  assert.ok(s.shards > before && s.world.flags.includes('well.awake'));
  assert.ok(decorFor('refuge', s).some((d) => d.at[0] === 19 && d.glow === 0xa98cff), 'the well glows from now on');
  wait(world, [well], 40);
  strike(world, well, ['push']);
  const after = drain(eng, world);
  assert.ok(after.some((a) => a.a === 'note') && !after.some((a) => a.a === 'found' || a.a === 'shards'), 'it only hums back');
});

test('the Stilled Stones: out of reach while the Rootbound stands; its fall settles them, live and after a reload', () => {
  const s = save({ puzzles: ['bramble', 'shrineGate', 'exitGate'] });
  const g = build('grove', s);
  assert.ok(!reach(g.world, g.start, true).has('14,42'), 'the hiding place, even with Blink');
  const steps = g.world.props.find((p): p is SettleSteps => p instanceof SettleSteps)!;
  assert.equal(steps.settled, false);
  assert.ok(decorFor('grove', s).some((d) => d.anim === 'fracture'), 'violet motes while the Fracture is loose');
  assert.deepEqual(g.eng.onBoss('knight'), [], 'the Crossing boss changes nothing here');
  s.bosses.push('rootbound');
  const acts = g.eng.onBoss('rootbound');
  assert.ok(acts.some((a) => a.a === 'calm') && /stones settle/.test(hints(acts)));
  assert.ok(steps.settled);
  assert.ok(reach(g.world, g.start, false).has('14,42'), 'on foot, over the settled stones');
  assert.ok(!decorFor('grove', s).some((d) => d.anim === 'fracture'), 'the motes are gone');
  // walking in finds the secret; the tin pays once
  const wire = g.world.props.find((p): p is Tripwire => p instanceof Tripwire && p.sid === 'still.enter')!;
  const pl = g.world.player;
  pl.x = 14 * TILE + 8;
  pl.y = 38 * TILE + 8;
  wire.update(g.world);
  pl.y = 42.6 * TILE + 8;
  wire.update(g.world);
  assert.ok(drain(g.eng, g.world).some((a) => a.a === 'found' && a.id === 'sec:grove.stilled'));
  const tin = curioOf(g.world, 'still.tin');
  tin.interact(g.world);
  assert.ok(drain(g.eng, g.world).some((a) => a.a === 'shards'));
  tin.interact(g.world);
  assert.ok(!drain(g.eng, g.world).some((a) => a.a === 'shards'), 'once');
  const again = build('grove', s);
  assert.ok(again.world.props.some((p) => p instanceof SettleSteps && p.settled), 'settled from the start after a reload');
  assert.ok(reach(again.world, again.start, false).has('14,42'));
});

test('the Ninth Echo vision shows places you know, whole: the Crossing over a river, Hollowmere alive', () => {
  const steps = SCENES['scene:ninth'].steps;
  const vistas = steps.flatMap((s) => (s.k === 'stage' && s.cmd === 'vista' ? [s.v] : []));
  assert.deepEqual(vistas, [10, 11]);
  const off = steps.findIndex((s) => s.k === 'stage' && s.cmd === 'vistaOff');
  const shatter = steps.findIndex((s) => s.k === 'stage' && s.cmd === 'shatter');
  assert.ok(off > 0 && off < shatter, 'the windows close before the vision breaks');
});

test('after the Knight the Crossing quiets down: no motes, a warm light in the walled door', () => {
  const loose = decorFor('crossing', save());
  const calm = decorFor('crossing', save({ bosses: ['knight'] }));
  assert.ok(loose.some((d) => d.anim === 'fracture') && !calm.some((d) => d.anim === 'fracture'));
  assert.equal(loose.find((d) => d.frame === 'walledDoor')!.glow, 0xa98cff);
  assert.equal(calm.find((d) => d.frame === 'walledDoor')!.glow, 0xffc890);
});

test('Lyra and Orren comment on discoveries once each, most important first; the letter waits for the Refuge', () => {
  const s = save();
  assert.equal(secretTalk('lyra', s, 'refuge'), null);
  s.world.secrets.push('sec:grove.hollowtree', 'sec:crossing.letter', 'sec:crossing.chorus');
  assert.equal(secretTalk('lyra', s, 'crossing'), 'talk:lyra.sec.chorus', 'away from the Refuge the letter waits');
  assert.equal(secretTalk('lyra', s, 'refuge'), 'talk:lyra.sec.letter');
  s.story.seen.push('talk:lyra.sec.letter');
  assert.equal(secretTalk('lyra', s, 'refuge'), 'talk:lyra.sec.chorus');
  assert.equal(secretTalk('orren', s, 'refuge'), 'talk:orren.sec.chorus');
  assert.ok(decorFor('refuge', s).some((d) => d.frame === 'letterKept'), 'the letter stays by her crystal');
  for (const t of SECRET_TALKS) {
    assert.ok(TALKS[t.id], t.id);
    assert.ok(TALKS[t.id].lines.every((l) => l.who === t.who), `${t.id} speaker`);
    assert.ok(SECRETS.some((x) => x.id === t.after), `${t.id} → ${t.after}`);
  }
});
