import { test } from 'node:test';
import assert from 'node:assert/strict';

// minimal browser shims for the platform layer
const store = new Map<string, string>();
let storageBroken = false;
const g = globalThis as unknown as Record<string, unknown>;
g.window = globalThis;
g.localStorage = {
  getItem: (k: string) => {
    if (storageBroken) throw new Error('blocked');
    return store.get(k) ?? null;
  },
  setItem: (k: string, v: string) => {
    if (storageBroken) throw new Error('blocked');
    store.set(k, v);
  },
  removeItem: (k: string) => store.delete(k),
};

const { ADS_ENABLED, CrazyGames } = await import('../src/platform/CrazyGames.ts');
const { Persistence } = await import('../src/platform/Persistence.ts');
const { newSave } = await import('../src/game/save.ts');

/** A recording fake of the CrazyGames SDK v3 surface the adapter uses. */
function fakeSdk(opts: { dataThrows?: boolean; muted?: boolean } = {}) {
  const calls: string[] = [];
  const data = new Map<string, string>();
  const sdk = {
    environment: 'crazygames',
    game: {
      gameplayStart: () => calls.push('gameplayStart'),
      gameplayStop: () => calls.push('gameplayStop'),
      loadingStart: () => calls.push('loadingStart'),
      loadingStop: () => calls.push('loadingStop'),
      happytime: () => calls.push('happytime'),
      settings: { muteAudio: !!opts.muted, disableChat: false },
      addSettingsChangeListener: () => {},
    },
    ad: { requestAd: () => calls.push('requestAd'), hasAdblock: async () => false },
    data: {
      getItem: (k: string) => {
        if (opts.dataThrows) throw new Error('dataModuleDisabled');
        return data.get(k) ?? null;
      },
      setItem: (k: string, v: string) => {
        if (opts.dataThrows) throw new Error('dataModuleDisabled');
        data.set(k, v);
      },
      removeItem: (k: string) => data.delete(k),
    },
    user: { systemInfo: { locale: 'it-IT', device: { type: 'mobile' } } },
  };
  return { sdk, calls, data };
}
const withSdk = (sdk: unknown) => {
  const cg = new CrazyGames();
  (cg as unknown as { sdk: unknown }).sdk = sdk;
  return cg;
};

test('CrazyGames adapter: gameplay and loading events are idempotent and paired', () => {
  const { sdk, calls } = fakeSdk();
  const cg = withSdk(sdk);
  cg.loadingStart();
  cg.loadingStart();
  cg.loadingStop();
  cg.gameplayStart();
  cg.gameplayStart();
  cg.gameplayStop();
  cg.gameplayStop();
  cg.gameplayStart();
  assert.deepEqual(calls, ['loadingStart', 'loadingStop', 'gameplayStart', 'gameplayStop', 'gameplayStart']);
});

test('CrazyGames adapter: happytime is rate limited; locale, device and mute come from the SDK', () => {
  const { sdk, calls } = fakeSdk({ muted: true });
  const cg = withSdk(sdk);
  cg.happytime();
  cg.happytime();
  assert.equal(calls.filter((c) => c === 'happytime').length, 1);
  assert.equal(cg.locale, 'it-IT');
  assert.equal(cg.deviceType, 'mobile');
  assert.equal(cg.muted, true);
});

test('CrazyGames adapter: Basic Launch never requests an ad and never blocks', async () => {
  assert.equal(ADS_ENABLED, false);
  const { sdk, calls } = fakeSdk();
  const cg = withSdk(sdk);
  let started = false;
  await cg.requestMidgame(() => (started = true));
  assert.equal(started, false);
  assert.ok(!calls.includes('requestAd'));
});

test('CrazyGames adapter: without an SDK everything is a safe no-op', async () => {
  const cg = new CrazyGames();
  cg.gameplayStart();
  cg.happytime();
  await cg.requestMidgame(() => {});
  assert.equal(cg.active, false);
  assert.equal(cg.getItem('x'), null);
  assert.equal(cg.setItem('x', 'y'), false);
});

test('saves: the Data Module is used when it works; a disabled module falls back to local storage', () => {
  const ok = fakeSdk();
  const p1 = new Persistence(withSdk(ok.sdk));
  assert.equal(p1.backend, 'crazygames');
  const s = newSave();
  s.shards = 42;
  p1.save(s, true);
  assert.ok(ok.data.get('echoborn.save.v1')?.includes('"shards":42'));
  assert.equal(p1.load().shards, 42);
  const off = fakeSdk({ dataThrows: true });
  const p2 = new Persistence(withSdk(off.sdk));
  assert.equal(p2.backend, 'local');
});

test('saves: a corrupted main save is recovered from the backup copy', () => {
  store.clear();
  const p = new Persistence(new CrazyGames());
  const s = newSave();
  s.shards = 77;
  s.keys = ['hunt'];
  p.save(s, true);
  store.set('echoborn.save.v1', '{"shards": 77, "keys": ["hu'); // a cut-off write
  const q = new Persistence(new CrazyGames());
  const back = q.load();
  assert.equal(back.shards, 77);
  assert.deepEqual(back.keys, ['hunt']);
  assert.equal(q.restored, true);
});

test('saves: when storage is unavailable the game keeps running in memory', () => {
  storageBroken = true;
  const p = new Persistence(new CrazyGames());
  assert.equal(p.backend, 'memory');
  p.save(newSave(), true);
  assert.equal(p.load().v, newSave().v);
  storageBroken = false;
});
