import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newSave, parseSave, SAVE_VERSION } from '../src/game/save.ts';
import { buyUnlock, canBuy, claim, completeChallenge, completeRun, dailyPlan, dateKey, failRun, resonanceBonus, settleAbandonedRun, stacksOpen, type RunSummary } from '../src/game/meta.ts';
import { L, resolveLocale, setLocale } from '../src/i18n/index.ts';

// ------------------------------------------------------------------ save v3

test('save v3: a Phase 3 (v2) save migrates with every new field defaulted', () => {
  const v2 = JSON.stringify({
    v: 2,
    owned: ['ember', 'blink', 'thorn'],
    slots: ['thorn', 'ember'],
    fusions: ['thorn>ember'],
    encounters: ['ember'],
    puzzles: [],
    lanterns: [],
    area: 'crossing',
    checkpoint: { area: 'crossing', x: 100, y: 200 },
    intro: true,
    completed: true,
    crossingDone: true,
    upgrades: ['sigil'],
    bosses: ['knight'],
    stats: { playTime: 900, deaths: 3, kills: 40, casts: 99 },
    settings: { music: 0.5, sfx: 0.5, shake: true, bindings: {} },
  });
  const s = parseSave(v2);
  assert.equal(s.v, SAVE_VERSION);
  assert.ok(s.v >= 3, 'migrated to the current version');
  assert.deepEqual([s.area, s.checkpoint?.area, s.bosses, s.upgrades], ['crossing', 'crossing', ['knight'], ['sigil']]);
  assert.deepEqual([s.shards, s.unlocks, s.keys, s.challenges, s.cosmetic, s.daily], [0, [], [], [], null, null]);
  assert.deepEqual([s.story.refuge, s.story.archivist, s.story.ending], [false, false, false]);
  assert.equal(s.runs.active, null);
  assert.equal(s.settings.locale, null);
});

test('save v3: round trip keeps progression, runs and the language choice', () => {
  const s = newSave();
  s.area = 'refuge';
  s.shards = 77;
  s.unlocks = ['archive', 'surge'];
  s.keys = ['hunt', 'lost'];
  s.challenges = ['secret'];
  s.cosmetic = 'scarf_void';
  s.story.archivist = true;
  s.daily = '2026-11-21';
  s.settings.locale = 'it';
  s.fusionUse = { 'blink>ember': 4 };
  s.runs = { started: 5, completed: 3, abandoned: 1, best: { hunt: 412 }, history: [{ mode: 'hunt', seed: 9, time: 412, shards: 40, result: 'clear', challenge: false, daily: false }], active: { id: 5, mode: 'lost', seed: 3, challenge: false, daily: false, premod: null } };
  const b = parseSave(JSON.stringify(s));
  assert.deepEqual(b, s);
});

test('save v3: corrupted or hostile fields fall back safely', () => {
  const bad = parseSave(JSON.stringify({ v: 3, shards: -50, keys: ['hunt', 'hunt', 'nope'], area: 'expedition', daily: 'yesterday', runs: { history: [{ mode: 'bad' }, null], active: { id: 'x' } }, fusionUse: { 'drop table': 3 } }));
  assert.equal(bad.shards, 0);
  assert.deepEqual(bad.keys, ['hunt']);
  assert.equal(bad.area, 'grove', 'an expedition is never resumed directly');
  assert.equal(bad.daily, null);
  assert.deepEqual(bad.runs.history, []);
  assert.equal(bad.runs.active, null);
  assert.deepEqual(bad.fusionUse, {});
  assert.equal(parseSave('{not json').v, SAVE_VERSION);
});

// ------------------------------------------------------------------ meta progression

test('unlocks: cost, prerequisites, never charged twice', () => {
  const s = newSave();
  s.shards = 200;
  assert.equal(canBuy(s, 'resonator2'), 'locked');
  assert.equal(buyUnlock(s, 'resonator1'), 'ok');
  assert.equal(s.shards, 150);
  assert.equal(buyUnlock(s, 'resonator1'), 'owned');
  assert.equal(s.shards, 150);
  assert.equal(buyUnlock(s, 'resonator2'), 'ok');
  assert.equal(resonanceBonus(s.unlocks), 20);
  assert.equal(canBuy(s, 'scarf_gold'), 'locked', 'the gold scarf waits for the Archivist');
  s.shards = 10;
  assert.equal(buyUnlock(s, 'archive'), 'shards');
  assert.equal(s.shards, 10);
  assert.equal(buyUnlock(s, 'nope'), 'unknown');
});

test('rewards: the same id is never paid twice (double events, reloads)', () => {
  const s = newSave();
  assert.equal(claim(s, 'boss:knight', 25), 25);
  assert.equal(claim(s, 'boss:knight', 25), 0);
  assert.equal(s.shards, 25);
  assert.equal(completeChallenge(s, 'secret'), 10);
  assert.equal(completeChallenge(s, 'secret'), 0);
  assert.equal(s.shards, 35);
});

test('expedition rewards: paid once per run, key on first clear, daily once per day', () => {
  const s = newSave();
  s.runs.active = { id: 1, mode: 'hunt', seed: 42, challenge: false, daily: true, premod: null };
  const r: RunSummary = { mode: 'hunt', challenge: false, daily: true, elites: 2, fragments: 0, risky: 1, distinctFusions: 3, hits: 4 };
  const a = completeRun(s, 1, r, 420, 42, '2026-11-21');
  assert.ok(a.paid > 0 && a.newKey);
  assert.equal(a.paid, 28 + 10 + 5 + 15 + 20);
  assert.deepEqual(s.keys, ['hunt']);
  assert.equal(s.daily, '2026-11-21');
  assert.equal(s.runs.active, null);
  const again = completeRun(s, 1, r, 420, 42, '2026-11-21');
  assert.equal(again.paid, 0, 'a duplicated "run complete" event pays nothing');
  // a second daily run the same day: no daily bonus, no new key
  s.runs.active = { id: 2, mode: 'hunt', seed: 42, challenge: false, daily: true, premod: null };
  const b = completeRun(s, 2, r, 400, 42, '2026-11-21');
  assert.equal(b.paid, 28 + 10 + 5);
  assert.equal(s.runs.best.hunt, 400);
  assert.equal(s.runs.history.length, 2);
});

test('abandoned and failed runs are recorded without rewards', () => {
  const s = newSave();
  s.runs.active = { id: 3, mode: 'lost', seed: 1, challenge: false, daily: false, premod: null };
  assert.equal(settleAbandonedRun(s), true);
  assert.equal(s.runs.abandoned, 1);
  assert.equal(settleAbandonedRun(s), false);
  s.runs.active = { id: 4, mode: 'lost', seed: 1, challenge: false, daily: false, premod: null };
  failRun(s, 4, 'lost', 100, 1, false, false);
  assert.equal(s.runs.history[0].result, 'fail');
  assert.equal(s.shards, 0);
});

test('the Stacks open with three Memory Keys', () => {
  const s = newSave();
  s.keys = ['hunt', 'lost'];
  assert.equal(stacksOpen(s), false);
  s.keys.push('surge');
  assert.equal(stacksOpen(s), true);
});

test('daily fracture: same day, same seed and mode; different days differ', () => {
  assert.deepEqual(dailyPlan('2026-11-21'), dailyPlan('2026-11-21'));
  const seeds = new Set(['2026-11-21', '2026-11-22', '2026-11-23', '2026-11-24'].map((d) => dailyPlan(d).seed));
  assert.equal(seeds.size, 4);
  assert.equal(dateKey(new Date(2026, 0, 5)), '2026-01-05');
});

// ------------------------------------------------------------------ localisation

test('localisation: Italian entries, English fallback, placeholders kept', () => {
  setLocale('it');
  assert.equal(L('Italiano'), 'Italiano');
  assert.equal(L('A string nobody translated'), 'A string nobody translated', 'missing entries fall back to English');
  assert.equal(L('{attack} to strike, {n} left', { n: 3 }), '{attack} to strike, 3 left');
  setLocale('en');
});

test('locale resolution: explicit choice, then CrazyGames, then browser, then English', () => {
  assert.equal(resolveLocale('en', 'it-IT', 'it'), 'en');
  assert.equal(resolveLocale(null, 'it-IT', 'en-US'), 'it');
  assert.equal(resolveLocale(null, 'de-DE', 'it-CH'), 'it');
  assert.equal(resolveLocale(null, 'fr-FR', 'es-ES'), 'en');
  assert.equal(resolveLocale(null, null, null), 'en');
});

test('localisation: every shown string has an Italian entry with the same placeholders', async () => {
  const { sourceKeys, dataKeys } = await import('../tools/i18n-keys.ts');
  const { catalogue } = await import('../src/i18n/index.ts');
  const it = catalogue('it');
  const keys = new Set([...sourceKeys(), ...dataKeys()]);
  assert.ok(keys.size > 500, `found ${keys.size} strings`);
  const missing = [...keys].filter((k) => !(k in it));
  assert.deepEqual(missing, [], 'missing Italian entries');
  const ph = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
  const broken = Object.entries(it).filter(([en, tr]) => ph(en) !== ph(tr));
  assert.deepEqual(broken, [], 'placeholders must survive translation');
});
