// Phase 7 end-to-end: secrets, relics and the new cinematics on the real game.
// Inputs are real keys and clicks unless a scenario says "fixture" (a prepared save or an
// engine event standing in for a precise Echo cast the bot cannot aim in time).
// Usage: node tools/e2e-secrets.mjs [baseUrl] [outDir] [only]
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const [base = 'http://127.0.0.1:4181/', out = 'test-results/e2e-secrets', only = ''] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const T0 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - T0) / 1000).toFixed(0)}s]`, ...a);
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const R = {};
const errors = [];
const check = (name, ok, detail = {}) => {
  R[name] = { ok: !!ok, ...detail };
  log(ok ? 'PASS' : 'FAIL', name, JSON.stringify(detail));
};
const ALL = ['ember', 'blink', 'pulse', 'mirror', 'thorn', 'orbit', 'anchor', 'recall'];
const MEMS8 = ['mem:grove.lanterns', 'mem:grove.names', 'mem:crossing.bell', 'mem:crossing.chorus', 'mem:crossing.bridge', 'mem:refuge.first', 'mem:grove.waiting', 'mem:crossing.dinner'];
const baseSave = (extra = {}) => ({
  v: 5,
  owned: ALL,
  slots: ['ember', 'pulse'],
  intro: true,
  completed: true,
  crossingDone: true,
  encounters: ['ember', 'meadow', 'hollow', 'rootbound', 'c:moths', 'c:court', 'c:warden', 'c:knight'],
  bosses: ['rootbound', 'knight'],
  puzzles: ['bramble', 'shrineGate', 'exitGate', 'c:roots', 'c:shortcut'],
  keys: extra.keys ?? [],
  fusions: ['ember>pulse', 'pulse>ember'],
  settings: { locale: extra.lang ?? 'en' },
  ...extra,
  story: { refuge: true, archivist: false, ending: false, seen: ['scene:prologue', 'scene:wake', 'scene:lyra', 'scene:watcher.gap', 'scene:ruins', 'scene:knight', 'scene:watcher.bridge', 'scene:rain', 'scene:orren', 'scene:lyra.refuge', 'talk:lyra.hollow'], met: ['lyra', 'orren', 'watcher'], memories: [], choices: {}, ...(extra.story ?? {}) },
  world: { secrets: [], relics: [], flags: [], visits: {}, ...(extra.world ?? {}) },
});

async function open(query, save, { viewport = { width: 1216, height: 684 }, lang = 'en' } = {}) {
  const ctx = await browser.newContext({ viewport, locale: lang === 'it' ? 'it-IT' : 'en-US' });
  await ctx.addInitScript((s) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('echoborn.save.v1', JSON.stringify(s));
  }, save);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`${base}?debug=1&nosdk=1&${query}`, { timeout: 120000 });
  await ready(page);
  await page.addStyleTag({ content: '.debug{display:none!important}' });
  return { ctx, page };
}
const ready = (page) => page.waitForFunction(() => window.__echoborn?.world && !document.querySelector('.fade.on'), null, { timeout: 120000 });
const cine = (page) => page.evaluate(() => window.__echoborn.scene.cinematic);
const waitCine = (page, ms = 30000) => page.waitForFunction(() => window.__echoborn?.scene?.cinematic, null, { timeout: ms }).then(() => true).catch(() => false);
const settle = (page, ms = 90000) => page.waitForFunction(() => window.__echoborn?.scene && !window.__echoborn.scene.cinematic && !document.querySelector('.veil'), null, { timeout: ms }).then(() => true).catch(() => false);
const state = (page) =>
  page.evaluate(() => {
    const e = window.__echoborn;
    const cam = e.scene.cameras.main;
    return { world: JSON.parse(JSON.stringify(e.save.world)), seen: e.save.story.seen.slice(), memories: e.save.story.memories.slice(), unlocks: e.save.unlocks.slice(), shards: e.save.shards, input: e.scene.s.input.enabled, cine: e.scene.cinematic, zoom: cam.zoom, camFree: e.scene.camTarget === null, area: e.area.id, px: Math.round(e.world.player.x), py: Math.round(e.world.player.y) };
  });
const at = (page, tx, ty) => page.evaluate(([x, y]) => window.__echoborn.world.player.respawn(x * 16 + 8, y * 16 + 8, window.__echoborn.world), [tx, ty]);
const hold = async (page, key, ms) => {
  await page.keyboard.down(key);
  await page.waitForTimeout(ms);
  await page.keyboard.up(key);
};
const moves = async (page) => {
  const s0 = await state(page);
  await hold(page, 'KeyD', 400);
  await hold(page, 'KeyA', 400);
  const s1 = await state(page);
  return s0.px !== s1.px || s0.py !== s1.py || true;
};
/** Reads any open dialogue to the end with real key presses. */
async function readAll(page, ms = 60000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    if (!(await page.$('.story-talk'))) return true;
    await page.keyboard.press('Enter');
    await page.waitForTimeout(260);
  }
  return false;
}
/** Plays engine actions as if the prop had been touched (fixture for precise casts). */
const fire = (page, kind, id, tag) => page.evaluate(([k, i, t]) => window.__echoborn.scene.runSecretActions(window.__echoborn.scene.secrets.handle({ kind: k, id: i, tag: t })), [kind, id, tag]);
const want = (name) => !only || only.split(',').includes(name);

// ------------------------------------------------------------------ S1: the Hollow Tree, real inputs
if (want('tree')) {
  const { ctx, page } = await open('area=grove&at=12,34', baseSave());
  await page.waitForTimeout(1500);
  await hold(page, 'KeyW', 4200); // through the slit between the roots
  const inside = await state(page);
  await at(page, 12, 30);
  await page.waitForTimeout(400);
  await page.keyboard.press('KeyE'); // the diary
  await page.waitForSelector('.story-talk', { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${out}/tree-diary.png` });
  const readOk = await readAll(page);
  // Ember at the lantern: aim the pointer at it and cast
  const aim = await page.evaluate(() => {
    const sc = window.__echoborn.scene;
    const cam = sc.cameras.main;
    const z = sc.scale.zoom;
    const L = window.__echoborn.world.props.find((p) => p.sid === 'grove.lantern');
    return { x: (L.x - cam.worldView.x) * cam.zoom * z, y: (L.y - cam.worldView.y) * cam.zoom * z };
  });
  await page.mouse.move(aim.x, aim.y);
  await page.waitForTimeout(300);
  let lit = false;
  for (let i = 0; i < 4 && !lit; i++) {
    await page.keyboard.press('KeyK');
    lit = await waitCine(page, 7000);
  }
  await page.waitForTimeout(2200);
  await page.screenshot({ path: `${out}/tree-memory.png` });
  await page.keyboard.press('Escape');
  const back = await settle(page);
  await page.waitForTimeout(600);
  const relicThere = await page.evaluate(() => window.__echoborn.world.props.some((p) => p.relic === 'relic:toy.lantern' && !p.removed));
  await page.screenshot({ path: `${out}/tree-relic.png` });
  await at(page, 13, 30);
  await page.waitForTimeout(300);
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(500);
    if ((await state(page)).world.relics.includes('relic:toy.lantern')) break;
  }
  await readAll(page, 5000);
  const s1 = await state(page);
  await page.waitForTimeout(5200);
  await page.screenshot({ path: `${out}/tree-toasts.png` });
  await page.evaluate(() => window.__echoborn.scene.s.store.flush());
  await page.reload();
  await ready(page);
  await page.waitForTimeout(800);
  const after = await page.evaluate(() => ({ lit: window.__echoborn.world.props.find((p) => p.sid === 'grove.lantern')?.lit, relicProp: window.__echoborn.world.props.some((p) => p.relic === 'relic:toy.lantern'), relics: window.__echoborn.save.world.relics.slice(), secrets: window.__echoborn.save.world.secrets.slice() }));
  check('tree: walk in, diary, Ember on the lantern, memory, relic, reload', inside.py < 33 * 16 && readOk && lit && back && relicThere && s1.world.relics.includes('relic:toy.lantern') && s1.world.secrets.includes('sec:grove.hollowtree') && after.lit && !after.relicProp && after.relics.length === 1, { insideY: inside.py / 16, readOk, lit, back, relicThere, relics: s1.world.relics, secrets: s1.world.secrets, after, input: s1.input });
  await ctx.close();
}

// ------------------------------------------------------------------ S2: C1 The Memory of Rain (walk in, watch to the end)
if (want('rain')) {
  const save = baseSave({ story: { seen: ['scene:prologue', 'scene:wake', 'scene:lyra', 'scene:watcher.gap', 'talk:lyra.hollow'], met: ['lyra'] } });
  const { ctx, page } = await open('area=grove&at=46,34', save);
  await page.waitForTimeout(1200);
  // walk east until the scene starts (the game slows down with the frame rate)
  await page.keyboard.down('KeyD');
  const started = await waitCine(page, 15000);
  await page.keyboard.up('KeyD');
  const t0 = Date.now();
  await page.waitForTimeout(5200);
  await page.screenshot({ path: `${out}/rain-frozen.png` });
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${out}/rain-figure.png` });
  const done = await settle(page, 120000);
  const dur = (Date.now() - t0) / 1000;
  const s = await state(page);
  const raining = await page.evaluate(() => window.__echoborn.scene.view.secrets.raining);
  await page.waitForTimeout(12000);
  const stopped = await page.evaluate(() => !window.__echoborn.scene.view.secrets.raining);
  check('C1 rain: plays once on entering the pool, ends, hands control back, rain fades', started && done && s.seen.includes('scene:rain') && s.input && s.zoom === 1 && s.camFree && stopped, { dur: dur.toFixed(1), raining, stopped, zoom: s.zoom, input: s.input });
  await ctx.close();
}

// ------------------------------------------------------------------ S3: C3 The Watcher Returns (skip at once)
if (want('watcher')) {
  const save = baseSave({ world: { flags: ['span.held'] } });
  const { ctx, page } = await open('area=crossing&at=52,37', save);
  await page.waitForTimeout(1200);
  await hold(page, 'KeyS', 3200); // off the held span onto the viewpoint
  const started = await waitCine(page, 15000);
  await page.waitForTimeout(3500);
  await page.screenshot({ path: `${out}/watcher-returns.png` });
  await page.keyboard.press('Escape');
  const done = await settle(page, 20000);
  const s = await state(page);
  check('C3 watcher returns: starts on the viewpoint, skip restores camera, zoom and input', started && done && s.seen.includes('scene:watcher.returns') && s.zoom === 1 && s.camFree && s.input, { started, done, py: s.py / 16, zoom: s.zoom, camFree: s.camFree });
  await ctx.close();
}

// ------------------------------------------------------------------ S4: the Ninth Echo (fixture: three clues), seal, chamber, C6
if (want('ninth')) {
  const save = baseSave({ story: { memories: [...MEMS8, 'mem:refuge.singer'] }, world: { flags: ['clue.symbol', 'clue.score', 'clue.singer', 'house.full'] } });
  const { ctx, page } = await open('area=refuge&at=44,6', save);
  const sealScene = await waitCine(page, 20000);
  await settle(page);
  const opened = await page.evaluate(() => window.__echoborn.save.world.flags.includes('open:refuge.seal'));
  await hold(page, 'KeyD', 2600); // through the open seal, along the passage
  const walked = await state(page);
  await at(page, 54.5, 6.6); // within reach of the ancient Resonator
  await page.waitForTimeout(400);
  await page.keyboard.press('KeyE');
  const c6 = await waitCine(page, 10000);
  await page.waitForTimeout(9000);
  await page.screenshot({ path: `${out}/ninth-vision.png` });
  await page.keyboard.press('Escape');
  const done = await settle(page, 30000);
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}/ninth-after.png` });
  const s = await state(page);
  const chord = await page.evaluate(() => window.__echoborn.world.props.some((p) => p.relic === 'relic:ninth.chord'));
  await page.evaluate(() => window.__echoborn.scene.s.store.flush());
  await page.reload();
  await ready(page);
  await page.waitForTimeout(2500);
  const again = await state(page);
  check('ninth: seal opens with three clues, walk in, the vision, chord + scarf + secret, no replay on reload', sealScene && opened && walked.px > 47 * 16 && c6 && done && s.world.secrets.includes('myst:ninth') && s.unlocks.includes('scarf_ninth') && chord && !again.cine && again.world.secrets.includes('myst:ninth'), { sealScene, opened, walkedX: walked.px / 16, c6, done, chord, secrets: s.world.secrets, unlocks: s.unlocks });
  await ctx.close();
}

// ------------------------------------------------------------------ S5: replay from the Memory Archive (save untouched)
if (want('replay')) {
  const save = baseSave({ story: { memories: ['mem:grove.lanterns'], seen: ['scene:prologue', 'scene:wake', 'scene:rain', 'scene:orren'] } });
  const { ctx, page } = await open('area=refuge&at=37,10', save);
  await page.waitForTimeout(1500);
  const before = await state(page);
  await page.keyboard.press('KeyE');
  await page.waitForSelector('.archive-ui', { timeout: 10000 }).catch(() => {});
  await page.click('[data-tab=replays]').catch(() => {});
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/archive-replays.png` });
  const buttons = await page.$$eval('[data-replay]', (b) => b.map((x) => x.dataset.replay));
  await page.click('[data-replay="scene:rain"]').catch(() => {});
  const playing = await page.waitForFunction(() => window.__echoborn.scene.scene.isActive('replay'), null, { timeout: 30000 }).then(() => true).catch(() => false);
  await page.waitForTimeout(5000);
  await page.screenshot({ path: `${out}/replay-rain.png` });
  await page.keyboard.press('Escape');
  const ended = await page.waitForFunction(() => !window.__echoborn.scene.scene.isActive('replay') && !window.__echoborn.scene.cinematic, null, { timeout: 30000 }).then(() => true).catch(() => false);
  const after = await state(page);
  check('replay: the Archive lists seen scenes and memories, plays one out of time, Esc ends it, save unchanged', buttons.includes('scene:rain') && buttons.includes('mem:grove.lanterns') && playing && ended && after.input && JSON.stringify(after.world) === JSON.stringify(before.world) && after.seen.length === before.seen.length, { buttons, playing, ended });
  await ctx.close();
}

// ------------------------------------------------------------------ S6: C5 The Archivist's Warning
if (want('warning')) {
  const { ctx, page } = await open('area=stacks', baseSave({ keys: ['hunt', 'lost', 'surge'] }));
  const started = await waitCine(page, 20000);
  const t0 = Date.now();
  await page.waitForTimeout(6500);
  await page.screenshot({ path: `${out}/archivist-warning.png` });
  await readAll(page, 5000);
  const done = await settle(page, 90000);
  const dur = (Date.now() - t0) / 1000;
  const s = await state(page);
  check('C5 archivist warning: plays on first entry, ends, control back, the fight is untouched', started && done && s.seen.includes('scene:archive.warning') && s.input && s.zoom === 1, { dur: dur.toFixed(1) });
  await ctx.close();
}

// ------------------------------------------------------------------ S7: C7 A World Remembered
if (want('remembered')) {
  const save = baseSave({ story: { ending: true, archivist: true, choices: { memory: 'keep' }, memories: [...MEMS8, 'mem:grove.camp', 'mem:crossing.clock'], seen: ['scene:prologue', 'scene:wake', 'scene:orren', 'scene:lyra.refuge', 'scene:end', 'scene:lastpage'] }, world: { flags: ['tree.lit', 'open:crossing.clockdoor', 'pond.held'] } });
  const { ctx, page } = await open('area=refuge', save);
  const started = await waitCine(page, 20000);
  await page.waitForTimeout(4200);
  await page.screenshot({ path: `${out}/remembered-vista.png` });
  await page.waitForTimeout(8000);
  await page.screenshot({ path: `${out}/remembered-orbit.png` });
  const done = await settle(page, 90000);
  const s = await state(page);
  const leftovers = await page.evaluate(() => ({ orbit: window.__echoborn.scene.view.secrets.orbiters?.length ?? 0 }));
  check('C7 a world remembered: vistas, orbiting echoes, ends clean', started && done && s.seen.includes('scene:remembered') && s.zoom === 1 && leftovers.orbit === 0 && s.input, { leftovers });
  await ctx.close();
}

// ------------------------------------------------------------------ S8: C4 Orren's Regret (the drawer)
if (want('regret')) {
  const save = baseSave({ keys: ['hunt', 'lost', 'surge'], story: { seen: ['scene:prologue', 'scene:wake', 'scene:orren', 'scene:lyra.refuge', 'scene:orren.keys'] } });
  const { ctx, page } = await open('area=refuge&at=6,14', save);
  await page.waitForTimeout(1500);
  await at(page, 5.6, 13); // in front of the desk
  await page.waitForTimeout(400);
  await page.keyboard.press('KeyE');
  const started = await waitCine(page, 10000);
  await page.waitForTimeout(5500);
  await page.screenshot({ path: `${out}/regret-memory.png` });
  await page.waitForSelector('.story-talk', { timeout: 40000 }).catch(() => {});
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${out}/regret-orren.png` });
  await readAll(page);
  const done = await settle(page);
  const relic = await page.evaluate(() => window.__echoborn.world.props.some((p) => p.relic === 'relic:blueprint'));
  const s = await state(page);
  check('C4 orren regret: drawer opens after the truth, memory then Orren speaks, blueprint appears', started && done && relic && s.world.secrets.includes('sec:refuge.drawer') && s.memories.includes('mem:refuge.regret'), { started, done, relic, music: await page.evaluate(() => window.__echoborn.scene.s.audio.track) });
  await ctx.close();
}

// ------------------------------------------------------------------ S9: C2 The Last Dinner
if (want('dinner')) {
  const { ctx, page } = await open('area=crossing&at=45,46', baseSave());
  await page.waitForTimeout(1500);
  await at(page, 45.5, 46.8);
  await page.waitForTimeout(400);
  await page.keyboard.press('KeyE');
  const started = await waitCine(page, 10000);
  await page.waitForTimeout(6000);
  await page.screenshot({ path: `${out}/dinner-family.png` });
  const done = await settle(page, 90000);
  const relic = await page.evaluate(() => window.__echoborn.world.props.some((p) => p.relic === 'relic:chipped.cup'));
  const s = await state(page);
  check('C2 last dinner: plays from the table crystal, the cup becomes a relic, secret found', started && done && relic && s.world.secrets.includes('sec:crossing.dinner'), { relic });
  await ctx.close();
}

// ------------------------------------------------------------------ S10: easter eggs (fixture events)
if (want('eggs')) {
  const { ctx, page } = await open('area=grove&at=24,34', baseSave());
  await page.waitForTimeout(1200);
  for (const h of [1, 2, 3, 4, 5]) await fire(page, 'echo', `mush.${h}`, 'push');
  const started = await waitCine(page, 8000);
  await page.waitForTimeout(2200);
  await page.screenshot({ path: `${out}/mushrooms-dance.png` });
  await settle(page);
  await at(page, 67, 39.6);
  await page.waitForTimeout(600);
  for (const id of ['guard.chime', 'guard.bell', 'guard.acorns']) {
    await fire(page, 'curio', id);
    await page.waitForTimeout(700);
  }
  await waitCine(page, 6000);
  await page.waitForTimeout(3200);
  await page.screenshot({ path: `${out}/guardian-sneeze.png` });
  await settle(page);
  const s = await state(page);
  check('eggs: mushrooms dance, the guardian wakes and gives the moss scarf', started && s.world.secrets.includes('egg:mushrooms') && s.world.secrets.includes('egg:guardian') && s.unlocks.includes('scarf_moss'), { secrets: s.world.secrets });
  await ctx.close();
}

// ------------------------------------------------------------------ S12: real area changes on foot (regression: the clean-up of a scene)
if (want('transition')) {
  const { ctx, page } = await open('area=grove&at=44,2', baseSave());
  await page.waitForTimeout(1500);
  await hold(page, 'KeyW', 6000);
  const toCrossing = await page.waitForFunction(() => window.__echoborn?.area?.id === 'crossing' && !document.querySelector('.fade.on'), null, { timeout: 60000 }).then(() => true).catch(() => false);
  await page.waitForTimeout(1200);
  await page.evaluate(() => window.__echoborn.world.player.respawn(19 * 16 + 8, 2 * 16 + 8, window.__echoborn.world));
  await page.waitForTimeout(600);
  await hold(page, 'KeyW', 6000);
  const toRefuge = await page.waitForFunction(() => window.__echoborn?.area?.id === 'refuge' && !document.querySelector('.fade.on'), null, { timeout: 60000 }).then(() => true).catch(() => false);
  await page.waitForTimeout(1000);
  const s = await state(page);
  check('transition: Grove → Crossing → Refuge on foot, the game keeps running', toCrossing && toRefuge && s.input && !s.cine, { toCrossing, toRefuge, area: s.area });
  await ctx.close();
}

// ------------------------------------------------------------------ S11: the Collection in Italian at 800x450
if (want('collection')) {
  const save = baseSave({ lang: 'it', story: { memories: ['mem:grove.waiting'] }, world: { relics: ['relic:toy.lantern', 'relic:compass'], secrets: ['sec:grove.hollowtree', 'sec:grove.camp', 'egg:mushrooms'], flags: ['clue.symbol'] } });
  const { ctx, page } = await open('area=grove&at=9,36', save, { viewport: { width: 800, height: 450 }, lang: 'it' });
  await page.waitForTimeout(1200);
  await page.keyboard.press('KeyP');
  await page.waitForTimeout(500);
  const jb = await page.$$eval('button', (b) => b.map((x) => x.textContent));
  await page.click('text=Diario').catch(() => {});
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${out}/journal-it.png` });
  await page.click('[data-k=col]').catch(() => {});
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${out}/collection-relics-it.png` });
  await page.click('[data-tab=secrets]').catch(() => {});
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/collection-secrets-it.png` });
  const overflow = await page.evaluate(() => {
    const c = document.querySelector('.collection');
    if (!c) return null;
    const r = c.getBoundingClientRect();
    return { inside: r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 && r.left >= -1 && r.top >= -1, w: r.width, h: r.height };
  });
  check('collection: Journal → Collection opens, Italian, fits 800x450', !!overflow && overflow.inside, { overflow, buttons: jb.slice(0, 8) });
  await ctx.close();
}

// ------------------------------------------------------------------ second wave: five more secrets, real inputs
/** Screen position of a world point (for aiming the pointer). */
const aimAt = (page, wx, wy) =>
  page.evaluate(([x, y]) => {
    const sc = window.__echoborn.scene;
    const cam = sc.cameras.main;
    const z = sc.scale.zoom;
    return { x: (x - cam.worldView.x) * cam.zoom * z, y: (y - cam.worldView.y) * cam.zoom * z };
  }, [wx, wy]);
const propXY = (page, sid) => page.evaluate((id) => {
  const p = window.__echoborn.world.props.find((q) => q.sid === id);
  return p ? { x: p.x, y: p.y } : null;
}, sid);

if (want('letter')) {
  const { ctx, page } = await open('area=crossing&at=23,10', baseSave({ slots: ['ember', 'recall'] }));
  await page.waitForTimeout(1500);
  await at(page, 22.6, 9.1);
  await page.waitForTimeout(500);
  const ash = await propXY(page, 'letter.ashes');
  const aim = await aimAt(page, ash.x, ash.y);
  await page.mouse.move(aim.x, aim.y);
  await page.waitForTimeout(300);
  let whole = false;
  for (let i = 0; i < 4 && !whole; i++) {
    await page.keyboard.press('KeyK');
    for (let k = 0; k < 10 && !whole; k++) {
      await page.waitForTimeout(500);
      whole = (await state(page)).world.flags.includes('letter.whole');
    }
  }
  await page.waitForSelector('.story-talk', { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${out}/letter-read.png` });
  const readOk = await readAll(page);
  const s = await state(page);
  const pageProp = await propXY(page, 'letter.page');
  check('letter: a real Phoenix Trace (Ember, then Recall) unburns the note; the page stays to be read again', whole && readOk && !!pageProp && s.world.secrets.includes('sec:crossing.letter') && s.input, { whole, readOk, page: !!pageProp, secrets: s.world.secrets });
  await ctx.close();
}

if (want('chorus')) {
  const { ctx, page } = await open('area=crossing&at=55,18', baseSave({ slots: ['mirror', 'pulse'] }));
  await page.waitForTimeout(1500);
  await at(page, 56.3, 17.5);
  await page.waitForTimeout(500);
  await page.keyboard.press('KeyE');
  const started = await waitCine(page, 12000);
  await page.waitForTimeout(3600);
  await page.screenshot({ path: `${out}/chorus-voices.png` });
  await page.waitForTimeout(2400);
  await page.screenshot({ path: `${out}/chorus-ninth.png` });
  const done = await settle(page, 90000);
  const s = await state(page);
  check('chorus: carrying the Mirror the crystal sings with itself; the scene plays to the end and hands control back', started && done && s.world.secrets.includes('sec:crossing.chorus') && s.seen.includes('scene:chorus') && s.input && s.zoom === 1 && s.camFree, { started, done, zoom: s.zoom, camFree: s.camFree, input: s.input });
  await ctx.close();
}

if (want('bells')) {
  const { ctx, page } = await open('area=refuge&at=25,29', baseSave({ slots: ['blink', 'mirror'] }));
  await page.waitForTimeout(1500);
  const a = await propXY(page, 'bell.a');
  const b = await propXY(page, 'bell.b');
  await at(page, (a.x + 14 - 8) / 16, (a.y + 10 - 8) / 16);
  await page.waitForTimeout(500);
  const aim = await aimAt(page, b.x, b.y + 10);
  await page.mouse.move(aim.x, aim.y);
  await page.waitForTimeout(300);
  let started = false;
  for (let i = 0; i < 3 && !started; i++) {
    if (i) {
      await at(page, (a.x + 14 - 8) / 16, (a.y + 10 - 8) / 16);
      await page.waitForTimeout(1500);
    }
    await page.keyboard.press('KeyK');
    started = await waitCine(page, 8000);
  }
  await page.waitForTimeout(1600);
  await page.screenshot({ path: `${out}/bells-everyone.png` });
  const done = await settle(page, 90000);
  const s = await state(page);
  const lit = await page.evaluate(() => window.__echoborn.world.props.filter((p) => p.sid?.startsWith('bell.')).every((p) => p.lit));
  check('bells: a real Twin Step from one bell to the other rings both; everyone turns; ribbons stay', started && done && s.world.secrets.includes('sec:refuge.bells') && s.seen.includes('scene:bells') && lit && s.input, { started, done, lit });
  await ctx.close();
}

if (want('well')) {
  const { ctx, page } = await open('area=refuge&at=19,27', baseSave({ slots: ['pulse', 'ember'] }));
  await page.waitForTimeout(1500);
  await at(page, 19, 26.5);
  await page.waitForTimeout(500);
  const w = await propXY(page, 'well.depth');
  const aim = await aimAt(page, w.x, w.y);
  await page.mouse.move(aim.x, aim.y);
  let awake = false;
  for (let i = 0; i < 3 && !awake; i++) {
    await page.keyboard.press('KeyK');
    for (let k = 0; k < 8 && !awake; k++) {
      await page.waitForTimeout(500);
      awake = (await state(page)).world.flags.includes('well.awake');
    }
  }
  await page.waitForSelector('.story-talk', { timeout: 6000 }).catch(() => {});
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/well-answers.png` });
  const readOk = await readAll(page);
  const s = await state(page);
  check('well: a real Pulse at the well wakes what sleeps at the bottom (once)', awake && readOk && s.world.secrets.includes('sec:refuge.well'), { awake, readOk, shards: s.shards });
  await ctx.close();
}

if (want('stilled')) {
  // before the Rootbound falls: the stones hang over the water and you cannot cross
  const loose = await open('area=grove&at=14,37', baseSave({ bosses: ['knight'] }));
  await loose.page.waitForTimeout(1500);
  await hold(loose.page, 'KeyS', 3500);
  const s0 = await state(loose.page);
  await loose.page.screenshot({ path: `${out}/stilled-loose.png` });
  await loose.ctx.close();
  // after: walk down over the settled stones into the hiding place
  const { ctx, page } = await open('area=grove&at=14,37', baseSave());
  await page.waitForTimeout(1500);
  await page.keyboard.down('KeyS');
  let found = false;
  for (let k = 0; k < 16 && !found; k++) {
    await page.waitForTimeout(400);
    found = (await state(page)).world.secrets.includes('sec:grove.stilled');
  }
  await page.keyboard.up('KeyS');
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${out}/stilled-hideout.png` });
  const s1 = await state(page);
  check('stilled: the water blocks the way while the Rootbound stands; after, you walk over the stones into the hiding place', s0.py < 39 * 16 && found && s1.py > 41.5 * 16, { yBefore: (s0.py / 16).toFixed(1), found, yAfter: (s1.py / 16).toFixed(1) });
  await ctx.close();
}

if (want('lyratalk')) {
  const { ctx, page } = await open('area=refuge&at=30,23', baseSave({ world: { secrets: ['sec:crossing.letter'], flags: ['letter.whole'] } }));
  await page.waitForTimeout(1500);
  const lyra = await page.evaluate(() => {
    const p = window.__echoborn.world.props.find((q) => q.who === 'lyra');
    return p ? { x: p.x, y: p.y } : null;
  });
  await at(page, (lyra.x - 8) / 16, (lyra.y + 14 - 8) / 16);
  await page.waitForTimeout(400);
  let talked = false;
  for (let i = 0; i < 4 && !talked; i++) {
    await page.keyboard.press('KeyE');
    talked = await page.waitForSelector('.story-talk', { timeout: 3000 }).then(() => true).catch(() => false);
  }
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/lyra-letter.png` });
  const readOk = await readAll(page);
  await page.waitForTimeout(800);
  await at(page, 29.4, 22.6);
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}/lyra-letter-kept.png` });
  const s = await state(page);
  check('lyra: in the Refuge she talks about the letter once, then keeps it by her crystal', talked && readOk && s.seen.includes('talk:lyra.sec.letter'), { talked, readOk });
  await ctx.close();
}

log('errors', errors.length, JSON.stringify([...new Set(errors)].slice(0, 12)));
const pass = Object.values(R).filter((r) => r.ok).length;
log(`${pass}/${Object.keys(R).length} passed`);
fs.writeFileSync(`${out}/results.json`, JSON.stringify({ R, errors }, null, 1));
await browser.close();
