// Phase 6 narrative scenarios on a build. Fixtures (prepared saves, a boss brought down
// through ?debug=1) are declared per scenario; inputs inside scenes are real keys and clicks.
// Usage: node tools/e2e-story.mjs [baseUrl] [outDir] [only]
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const [base = 'http://127.0.0.1:4180/', out = 'test-results/e2e-story', only = ''] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const T0 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - T0) / 1000).toFixed(0)}s]`, ...a);
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const R = {};
const errors = [];
const check = (name, ok, detail = {}) => {
  R[name] = { ok: !!ok, ...detail };
  log(ok ? 'PASS' : 'FAIL', name, JSON.stringify(detail));
};
const SAVE = 'echoborn.save.v1';
const ALL = ['ember', 'blink', 'pulse', 'mirror', 'thorn', 'orbit', 'anchor', 'recall'];
const baseSave = (extra) => ({ v: 4, owned: ALL, slots: ['ember', 'pulse'], intro: true, completed: true, settings: { locale: 'en' }, ...extra, story: { refuge: false, archivist: false, ending: false, seen: ['scene:prologue', 'scene:wake'], met: [], memories: [], choices: {}, ...(extra?.story ?? {}) } });

async function open(query, save, { lang = 'en', viewport = { width: 1216, height: 684 } } = {}) {
  const ctx = await browser.newContext({ viewport, locale: lang === 'it' ? 'it-IT' : 'en-US' });
  if (save)
    await ctx.addInitScript(([k, s]) => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem(k, JSON.stringify(s));
    }, [SAVE, save]);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`${base}?debug=1&nosdk=1${query ? `&${query}` : ''}`, { timeout: 120000 });
  return { ctx, page };
}
const ready = (page, area) => page.waitForFunction((a) => window.__echoborn?.world && (!a || window.__echoborn.area.id === a) && !document.querySelector('.fade.on'), area, { timeout: 120000 });
const story = (page) => page.evaluate(() => {
  const e = window.__echoborn;
  return { ...JSON.parse(JSON.stringify(e.save.story)), cine: e.scene.cinematic, modal: !!document.querySelector('.veil'), input: e.scene.s.input.enabled, area: e.area.id };
});
const settle = (page, ms = 60000) => page.waitForFunction(() => window.__echoborn?.scene && !window.__echoborn.scene.cinematic && !document.querySelector('.veil'), null, { timeout: ms }).then(() => true).catch(() => false);
const waitCine = (page, ms = 20000) => page.waitForFunction(() => window.__echoborn?.scene?.cinematic || document.querySelector('.story-talk'), null, { timeout: ms }).then(() => true).catch(() => false);
/** Reads a conversation to the end with real key presses; stops at a choice. */
async function readTalk(page, ms = 60000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    if (await page.$('.story-talk.choosing')) return 'choice';
    if (!(await page.$('.story-talk'))) {
      if (!(await page.evaluate(() => window.__echoborn.scene.cinematic))) return 'done';
      await page.waitForTimeout(300);
      continue;
    }
    await page.keyboard.press('Enter');
    await page.waitForTimeout(220);
  }
  return 'timeout';
}
const moves = async (page) => {
  const p0 = await page.evaluate(() => [window.__echoborn.world.player.x, window.__echoborn.world.player.y]);
  for (const k of ['KeyD', 'KeyA']) {
    await page.keyboard.down(k);
    await page.waitForTimeout(450);
    await page.keyboard.up(k);
  }
  const p1 = await page.evaluate(() => [window.__echoborn.world.player.x, window.__echoborn.world.player.y]);
  return Math.round(Math.abs(p1[0] - p0[0]) + Math.abs(p1[1] - p0[1])) > 0 || (await page.evaluate(() => window.__echoborn.scene.s.input.enabled));
};
const run = async (name, fn) => {
  if (only && !name.includes(only)) return;
  try {
    await fn();
  } catch (e) {
    check(name, false, { error: String(e.message ?? e).slice(0, 200) });
  }
};

// 1. the prologue, watched to the end (brand-new game, no fixture)
await run('prologue.full', async () => {
  const { ctx, page } = await open('', null);
  const shown = await page.waitForSelector('.story-skip', { timeout: 60000 }).then(() => true).catch(() => false);
  const t0 = Date.now();
  await ready(page, 'grove');
  const secs = (Date.now() - t0) / 1000;
  await page.waitForTimeout(1500);
  const st = await story(page);
  check('prologue.full', shown && st.seen.includes('scene:prologue') && !st.cine && st.input && (await moves(page)), { seconds: +secs.toFixed(1) });
  await ctx.close();
});

// 2. the prologue skipped at once
await run('prologue.skip', async () => {
  const { ctx, page } = await open('', null);
  await page.waitForSelector('.story-skip', { timeout: 60000 });
  await page.waitForTimeout(800);
  const t0 = Date.now();
  await page.keyboard.press('Escape');
  await ready(page, 'grove');
  const secs = (Date.now() - t0) / 1000;
  const st = await story(page);
  check('prologue.skip', st.seen.includes('scene:prologue') && secs < 15 && (await moves(page)), { secondsToGameplay: +secs.toFixed(1) });
  await ctx.close();
});

// 3. replayed from the pause menu
await run('prologue.replay', async () => {
  const { ctx, page } = await open('', baseSave({ area: 'grove' }));
  await ready(page, 'grove');
  await page.keyboard.press('KeyP');
  await page.waitForSelector('[data-k=prologue]', { timeout: 10000 });
  await page.click('[data-k=prologue]');
  const started = await page.waitForSelector('.story-skip', { timeout: 30000 }).then(() => true).catch(() => false);
  await page.waitForTimeout(1500);
  await page.keyboard.press('Escape');
  const back = await settle(page);
  const st = await story(page);
  check('prologue.replay', started && back && st.area === 'grove' && st.input && (await moves(page)));
  await ctx.close();
});

// 4. meeting Lyra (real walking into the trigger after the first echo)
await run('lyra.meet', async () => {
  const { ctx, page } = await open('area=grove&at=8,19&echoes=ember', baseSave({ area: 'grove', completed: false, owned: [], slots: [null, null], encounters: ['ember'] }));
  await ready(page, 'grove');
  await page.keyboard.down('KeyD');
  const started = await waitCine(page);
  await page.keyboard.up('KeyD');
  const read = await readTalk(page);
  await settle(page);
  const st = await story(page);
  await page.screenshot({ path: `${out}/lyra.png` });
  check('lyra.meet', started && read === 'done' && st.met.includes('lyra') && st.seen.includes('talk:lyra.meet') && (await page.evaluate(() => window.__echoborn.world.props.some((p) => p.kind === 'storyNpc' && p.who === 'lyra'))) && (await moves(page)), { discovery: st.discovery });
  await ctx.close();
});

// 5. an Echo Memory, then the same memory skipped
await run('memory.play+skip', async () => {
  const { ctx, page } = await open('area=grove&at=23,10&echoes=ember,blink', baseSave({ area: 'grove' }));
  await ready(page, 'grove');
  await page.waitForTimeout(500);
  await page.keyboard.press('KeyE');
  const started = await waitCine(page);
  const t0 = Date.now();
  await settle(page);
  const secs = (Date.now() - t0) / 1000;
  const st = await story(page);
  await page.evaluate(() => window.__echoborn.world.player.respawn(23 * 16 + 8, 10 * 16 + 8, window.__echoborn.world));
  await page.waitForTimeout(400);
  await page.keyboard.press('KeyE');
  await waitCine(page);
  await page.waitForTimeout(300);
  await page.keyboard.press('Escape');
  const skipped = await settle(page, 5000);
  check('memory.play+skip', started && st.memories.includes('mem:grove.lanterns') && skipped && (await moves(page)), { seconds: +secs.toFixed(1) });
  await ctx.close();
});

// 6. the ruins of the Crossing, on arrival
await run('crossing.ruins', async () => {
  const { ctx, page } = await open('area=crossing', baseSave({ area: 'crossing', story: { met: ['lyra'] } }));
  await ready(page, 'crossing');
  const started = await waitCine(page, 30000);
  const read = await readTalk(page);
  await settle(page);
  const st = await story(page);
  check('crossing.ruins', started && read === 'done' && st.seen.includes('scene:ruins') && /Chorus/.test(st.discovery ?? ''), {});
  await ctx.close();
});

// 7. the Knight: intro scene, then (fixture) defeat, the bridge memory and the Watcher
await run('knight.memory', async () => {
  const save = baseSave({ area: 'crossing', encounters: ['c:moths', 'c:court', 'c:warden'], puzzles: ['c:drift', 'c:span', 'c:shortcut'], story: { met: ['lyra'], seen: ['scene:prologue', 'scene:wake', 'scene:ruins'] } });
  const { ctx, page } = await open('area=crossing&at=19,10', save);
  await ready(page, 'crossing');
  await page.keyboard.down('KeyW');
  const intro = await waitCine(page, 30000);
  await page.keyboard.up('KeyW');
  await settle(page);
  // fixture: the Knight is brought down at once (the fight itself is covered by the Phase 3-5 tests)
  await page.waitForFunction(() => window.__echoborn.world.enemies.some((e) => e.kind === 'knight' && e.active), null, { timeout: 30000 });
  await page.evaluate(() => {
    const w = window.__echoborn.world;
    const k = w.enemies.find((e) => e.kind === 'knight');
    k.hp = 0;
    k.die(w);
  });
  const mem = await waitCine(page, 30000);
  await page.waitForTimeout(4000);
  await page.screenshot({ path: `${out}/knight-memory.png` });
  for (let i = 0; i < 40; i++) {
    const card = await page.$('.veil .card button');
    if (card) await card.click();
    if (await page.evaluate(() => window.__echoborn.save.story.seen.includes('scene:watcher.bridge') && !window.__echoborn.scene.cinematic && window.__echoborn.scene.beatsPending === 0 && !document.querySelector('.veil'))) break;
    await page.waitForTimeout(1000);
  }
  const st = await story(page);
  check('knight.memory', intro && mem && st.seen.includes('scene:knight') && st.memories.includes('mem:crossing.bridge') && st.seen.includes('scene:watcher.bridge') && st.met.includes('watcher') && (await moves(page)), {});
  await ctx.close();
});

// 8-10. Orren, then Lyra in the Refuge, then the Journal
await run('refuge.orren+lyra+journal', async () => {
  const { ctx, page } = await open('at=14,17', baseSave({ area: 'refuge', bosses: ['knight', 'rootbound'], crossingDone: true, story: { refuge: true, met: ['lyra'] } }));
  await ready(page, 'refuge');
  await page.waitForTimeout(600);
  await page.keyboard.press('KeyE');
  const o = await waitCine(page);
  await readTalk(page);
  await settle(page);
  let st = await story(page);
  const orrenOk = o && st.met.includes('orren') && st.seen.includes('talk:orren.meet');
  // Lyra waits at 31,21
  await page.evaluate(() => window.__echoborn.world.player.respawn(31 * 16 + 8, 22 * 16 + 8, window.__echoborn.world));
  await page.waitForTimeout(500);
  await page.keyboard.press('KeyE');
  const l = await waitCine(page);
  await readTalk(page);
  await settle(page);
  st = await story(page);
  const lyraOk = l && st.seen.includes('scene:lyra.refuge') && /Teo/.test(st.discovery ?? '');
  // the Journal: objective, discovery, people
  await page.keyboard.press('KeyP');
  await page.click('[data-k=journal]');
  await page.waitForSelector('.journal', { timeout: 10000 });
  const j = await page.evaluate(() => ({ quest: document.querySelector('.j-quest b')?.textContent, people: document.querySelectorAll('.j-people li').length, disc: document.querySelector('.j-disc span')?.textContent }));
  await page.screenshot({ path: `${out}/journal.png` });
  check('refuge.orren+lyra+journal', orrenOk && lyraOk && /Memory Keys/.test(j.quest ?? '') && j.people >= 2 && !!j.disc, { journal: j });
  await ctx.close();
});

// 11-12. the Archive: entry scene, then (fixture) defeat, the Last Page: Escape stops at the choice
await run('archive.choice.seal', async () => {
  const { ctx, page } = await open('', baseSave({ area: 'stacks', bosses: ['knight'], keys: ['hunt', 'lost', 'surge'], story: { refuge: true, met: ['lyra', 'orren'], seen: ['scene:prologue', 'scene:wake', 'scene:lyra.refuge', 'scene:orren.keys'] } }));
  await ready(page, 'stacks');
  await page.keyboard.down('KeyW');
  const entered = await waitCine(page, 30000);
  await page.keyboard.up('KeyW');
  await readTalk(page);
  await settle(page);
  // Phase 7: the Archivist's Warning plays on arrival; then the arena and its own entry scene
  if (await page.evaluate(() => window.__echoborn.save.story.seen.includes('scene:archive.warning') && !window.__echoborn.save.story.seen.includes('scene:archive'))) {
    await page.keyboard.down('KeyW');
    await waitCine(page, 60000);
    await page.keyboard.up('KeyW');
    await readTalk(page);
    await settle(page);
  }
  await page.waitForFunction(() => window.__echoborn.world.enemies.some((e) => e.kind === 'archivist' && e.active), null, { timeout: 30000 });
  await page.evaluate(() => {
    const w = window.__echoborn.world;
    const b = w.enemies.find((e) => e.kind === 'archivist');
    b.hp = 0;
    b.die(w);
  });
  await page.waitForSelector('.story-talk', { timeout: 30000 });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
  const atChoice = !!(await page.$('.story-talk.choosing'));
  await page.keyboard.press('Digit2');
  await readTalk(page);
  await page.waitForFunction(() => window.__echoborn?.area?.id === 'refuge', null, { timeout: 60000 });
  for (let i = 0; i < 60; i++) {
    const card = await page.$('.veil .card button');
    if (card) await card.click();
    if (await page.evaluate(() => window.__echoborn.save.story.seen.includes('scene:end') && !window.__echoborn.scene.cinematic && window.__echoborn.scene.beatsPending === 0 && !document.querySelector('.veil'))) break;
    await page.waitForTimeout(1000);
  }
  const st = await story(page);
  const keepsake = await page.evaluate(() => window.__echoborn.world.props.find((p) => p.kind === 'keepsake')?.variant ?? null);
  await page.screenshot({ path: `${out}/after-seal.png` });
  // conditional dialogue: Lyra answers the choice
  await page.evaluate(() => window.__echoborn.world.player.respawn(31 * 16 + 8, 22 * 16 + 8, window.__echoborn.world));
  await page.waitForTimeout(500);
  await page.keyboard.press('KeyE');
  await waitCine(page);
  await page.waitForSelector('.story-talk', { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(1500);
  const lyraText = await page.evaluate(() => document.querySelector('.talk-text')?.textContent ?? '');
  await readTalk(page);
  await settle(page);
  const st2 = await story(page);
  check('archive.choice.seal', entered && atChoice && st.choices.memory === 'seal' && st.ending && keepsake === 'lectern' && st2.seen.includes('talk:lyra.after.seal') && (await moves(page)), { lyraText: lyraText.slice(0, 60) });
  await ctx.close();
});

// 13. the page closed during the Last Page: the choice comes back, and counts once
await run('reload.during.lastpage', async () => {
  const { ctx, page } = await open('', baseSave({ area: 'stacks', bosses: ['knight'], keys: ['hunt', 'lost', 'surge'], story: { refuge: true, met: ['lyra', 'orren'], seen: ['scene:prologue', 'scene:wake', 'scene:archive'] } }));
  await ready(page, 'stacks');
  await page.evaluate(() => {
    void window.__echoborn.scene.archivistDefeated();
  });
  await page.waitForSelector('.story-talk', { timeout: 30000 });
  await page.waitForTimeout(800);
  await page.reload({ timeout: 120000 });
  await ready(page);
  const area = await page.evaluate(() => window.__echoborn.area.id);
  await page.waitForSelector('.story-talk', { timeout: 60000 });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  await page.keyboard.press('Digit1');
  await readTalk(page);
  for (let i = 0; i < 60; i++) {
    const card = await page.$('.veil .card button');
    if (card) await card.click();
    if (await page.evaluate(() => window.__echoborn.save.story.ending && window.__echoborn.save.story.seen.includes('scene:end') && !window.__echoborn.scene.cinematic && window.__echoborn.scene.beatsPending === 0 && !document.querySelector('.veil'))) break;
    await page.waitForTimeout(1000);
  }
  const st = await story(page);
  const claims = await page.evaluate(() => window.__echoborn.save.rewardsClaimed.filter((r) => r === 'boss:archivist').length);
  check('reload.during.lastpage', area === 'refuge' && st.choices.memory === 'keep' && st.ending && claims === 1 && (await moves(page)), { area, claims });
  await ctx.close();
});

// 14. Italian: the same scene, in Italian, fits the dialogue box
await run('italian.dialogue', async () => {
  const { ctx, page } = await open('area=grove&at=8,19&echoes=ember&lang=it', baseSave({ area: 'grove', completed: false, owned: [], slots: [null, null], encounters: ['ember'], settings: { locale: 'it' } }), { lang: 'it', viewport: { width: 800, height: 450 } });
  await ready(page, 'grove');
  await page.keyboard.down('KeyD');
  await waitCine(page);
  await page.keyboard.up('KeyD');
  await page.waitForSelector('.story-talk', { timeout: 30000 });
  // show the longest line in full and check it fits
  let worst = 0;
  let sample = '';
  const texts = [];
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Enter');
    await page.waitForTimeout(250);
    const m = await page.evaluate(() => {
      const box = document.querySelector('.story-talk');
      const t = document.querySelector('.talk-text');
      if (!box || !t) return null;
      const b = box.getBoundingClientRect();
      return { over: b.bottom > window.innerHeight || b.top < 0 ? 1 : 0, text: t.textContent, h: b.height };
    });
    if (!m) break;
    if (m.over) worst++;
    texts.push(m.text);
    if (m.text.length > sample.length) sample = m.text;
    await page.keyboard.press('Enter');
    await page.waitForTimeout(250);
  }
  await page.screenshot({ path: `${out}/italian-800x450.png` });
  await readTalk(page);
  check('italian.dialogue', worst === 0 && texts.some((t) => /Sono Lyra|anello|Non agitarlo|emberling/.test(t)), { sample: sample.slice(0, 80), lines: texts.length });
  await ctx.close();
});

await browser.close();
R.errors = errors;
R.passed = Object.values(R).filter((v) => v?.ok === true).length;
R.failed = Object.entries(R).filter(([, v]) => v?.ok === false).map(([k]) => k);
R.seconds = Math.round((Date.now() - T0) / 1000);
fs.writeFileSync(`${out}/e2e-story-results.json`, JSON.stringify(R, null, 2));
log('passed', R.passed, 'failed', R.failed, 'errors', errors.length);
