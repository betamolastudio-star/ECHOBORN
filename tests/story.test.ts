import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newSave, parseSave, SAVE_VERSION } from '../src/game/save.ts';
import { addMemory, choose, choiceOf, markSeen, meet } from '../src/story/state.ts';
import { mainQuest, QUEST_ORDER } from '../src/story/quests.ts';
import { MEMORIES, SCENES, SPEAKER_NAMES, TALKS } from '../src/story/script.ts';
import { createGrove } from '../src/world/grove.ts';
import { createCrossing } from '../src/world/crossing.ts';
import { createRefuge } from '../src/world/refuge.ts';
import { createStacks } from '../src/world/stacks.ts';
import { TILE } from '../src/config/balance.ts';

test('save v4: a Phase 5 (v3) save keeps everything and gets sensible story defaults', () => {
  const v3 = {
    v: 3,
    owned: ['ember', 'blink', 'pulse'],
    slots: ['ember', 'blink'],
    fusions: ['ember>blink'],
    bosses: ['rootbound', 'knight'],
    intro: true,
    completed: true,
    crossingDone: true,
    area: 'refuge',
    shards: 42,
    keys: ['hunt'],
    story: { refuge: true, archivist: false, ending: false },
  };
  const s = parseSave(JSON.stringify(v3));
  assert.equal(s.v, SAVE_VERSION);
  assert.equal(SAVE_VERSION, 4);
  assert.deepEqual(s.owned, ['ember', 'blink', 'pulse']);
  assert.deepEqual(s.fusions, ['ember>blink']);
  assert.equal(s.shards, 42);
  assert.deepEqual(s.keys, ['hunt']);
  assert.equal(s.story.refuge, true);
  assert.equal(s.story.chapter, 1);
  // a returning player is not sent back through what they already lived
  for (const id of ['scene:prologue', 'scene:wake', 'scene:rootbound', 'scene:knight']) assert.ok(s.story.seen.includes(id), id);
  assert.deepEqual(s.story.memories, []);
  assert.deepEqual(s.story.choices, {});
});

test('save v4: story data round-trips and hostile values are dropped', () => {
  const s = newSave();
  markSeen(s, 'scene:lyra');
  addMemory(s, 'mem:grove.lanterns');
  meet(s, 'lyra');
  choose(s, 'memory', 'keep');
  s.story.discovery = 'Something found';
  const back = parseSave(JSON.stringify(s));
  assert.deepEqual(back.story, s.story);
  const bad = parseSave(JSON.stringify({ v: 4, story: { seen: ['scene:ok', 42, '<script>', 'x'], memories: ['scene:nope', 'mem:fine'], met: ['lyra', 'nobody'], choices: { memory: 'keep', 'bad key': 'x', other: 7 }, chapter: 99 } }));
  assert.deepEqual(bad.story.seen, ['scene:ok']);
  assert.deepEqual(bad.story.memories, ['mem:fine']);
  assert.deepEqual(bad.story.met, ['lyra']);
  assert.deepEqual(bad.story.choices, { memory: 'keep' });
  assert.equal(bad.story.chapter, 1);
});

test('story writes are idempotent: replaying or skipping a scene never applies an effect twice', () => {
  const s = newSave();
  assert.equal(markSeen(s, 'scene:lyra'), true);
  assert.equal(markSeen(s, 'scene:lyra'), false);
  assert.equal(addMemory(s, 'mem:crossing.bridge'), true);
  assert.equal(addMemory(s, 'mem:crossing.bridge'), false);
  assert.equal(meet(s, 'orren'), true);
  assert.equal(meet(s, 'orren'), false);
  assert.equal(choose(s, 'memory', 'seal'), 'seal');
  assert.equal(choose(s, 'memory', 'keep'), 'seal', 'the first answer stands');
  assert.equal(choiceOf(s, 'memory'), 'seal');
  assert.equal(s.story.seen.length, 1);
});

test('main quest follows the chapter from waking up to the end, whatever path led there', () => {
  const s = newSave();
  const q = () => mainQuest(s).id;
  assert.equal(q(), 'quest:wake');
  s.owned.push('ember');
  assert.equal(q(), 'quest:grove');
  s.completed = true;
  assert.equal(q(), 'quest:crossing');
  s.encounters.push('c:court');
  assert.equal(q(), 'quest:knight');
  s.bosses.push('knight');
  assert.equal(q(), 'quest:refuge');
  s.story.refuge = true;
  assert.equal(q(), 'quest:orren');
  meet(s, 'orren');
  assert.equal(q(), 'quest:keys');
  assert.equal(mainQuest(s).params?.n, 0);
  s.keys.push('hunt', 'lost', 'surge');
  assert.equal(q(), 'quest:archive');
  s.story.archivist = true;
  assert.equal(q(), 'quest:choice');
  choose(s, 'memory', 'keep');
  assert.equal(q(), 'quest:done');
  assert.equal(QUEST_ORDER.at(-1), 'quest:done');
});

test('script integrity: every scene talk exists, every speaker has a name, choices are complete', () => {
  for (const sc of Object.values(SCENES)) {
    for (const st of sc.steps) if (st.k === 'talk') assert.ok(TALKS[st.id], `${sc.id} → ${st.id}`);
    const actors = new Set<string>();
    for (const st of sc.steps) {
      if (st.k === 'actor') actors.add(st.id);
      if ((st.k === 'move' || st.k === 'remove' || st.k === 'pose') && !actors.has(st.id)) assert.fail(`${sc.id}: ${st.k} on unknown actor ${st.id}`);
    }
  }
  for (const t of Object.values(TALKS)) {
    assert.ok(t.lines.length > 0, t.id);
    for (const l of t.lines) {
      assert.ok(SPEAKER_NAMES[l.who], `${t.id}: speaker ${l.who}`);
      assert.ok(l.text.length <= 140, `${t.id}: line too long for the dialogue box (${l.text.length}): ${l.text}`);
    }
    if (t.choice) {
      assert.ok(t.choice.options.length >= 2 && t.choice.options.length <= 3);
      for (const o of t.choice.options) assert.match(o.value, /^[a-z]+$/);
    }
  }
  const ids = MEMORIES.map((m) => m.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const m of MEMORIES) assert.match(m.id, /^mem:[a-z.]+$/);
});

test('every Echo Memory stands on walkable ground in its area', () => {
  const s = newSave();
  s.owned = ['ember', 'blink', 'pulse', 'mirror', 'thorn', 'orbit', 'anchor', 'recall'];
  const areas = { grove: createGrove(s), crossing: createCrossing(s, null), refuge: createRefuge(s), stacks: createStacks(s) };
  for (const m of MEMORIES) {
    const w = areas[m.area].world;
    const [tx, ty] = m.at;
    assert.ok(w.isFree(tx * TILE + 8, ty * TILE + 8, 4), `${m.id} at ${tx},${ty} is blocked`);
  }
});
