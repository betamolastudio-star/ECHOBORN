// Phase 5 scenarios on the production build that the long bot playthrough does not cover:
//  14  touch input on a phone-sized landscape viewport (real touch events through CDP)
//  13  save and resume, including a corrupted main save recovered from the backup copy
//  F1  failure path: death in the Grove -> respawn at the checkpoint, the hero can move again
//  F2  failure path: two deaths in an expedition -> results -> "Return to the Refuge"
//  F3  retention path: results -> "Set out again" starts a new expedition at once
// Deaths are caused by a lethal hit injected through ?debug=1 (a declared fixture: the point is
// what happens after the death, not how the hero dies). Everything else is real input.
// Usage: node tools/e2e-p5.mjs [baseUrl] [outDir]
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const base = process.argv[2] ?? 'http://127.0.0.1:4180/';
const out = process.argv[3] ?? 'test-results/p5e2e';
fs.mkdirSync(out, { recursive: true });
const T0 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - T0) / 1000).toFixed(0)}s]`, ...a);
const R = {};
const errors = [];
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const SAVE = 'echoborn.save.v1';

const ready = (page, area) => page.waitForFunction((a) => window.__echoborn?.area?.id === a && !document.querySelector('.fade.on'), area, { timeout: 120000 });
const player = (page) => page.evaluate(() => { const p = window.__echoborn.world.player; return { x: p.x, y: p.y, hp: p.hp, state: p.state, res: p.resonance }; });
const kill = (page) => page.evaluate(() => { const p = window.__echoborn.world.player; p.iframes = 0; p.receiveHit(window.__echoborn.world, { dmg: 99, team: 'enemy', sx: p.x + 10, sy: p.y, knock: 0 }); });
// The simulation slows down with the frame rate (60 ticks/s at most 8 per frame), so on a slow machine a death,
// its fade and the respawn take much longer in real time: wait on conditions, never on fixed times.
const respawned = (page, ms = 120000) =>
  page
    .waitForFunction(() => {
      const e = window.__echoborn;
      const p = e?.world?.player;
      return !!p && p.state !== 'dead' && p.hp > 0 && !p.frozen && !e.scene.cinematic && !document.querySelector('.fade.on');
    }, null, { timeout: ms })
    .then(() => true)
    .catch(() => false);
/** Holds a key until the hero has moved `px` pixels along x (or the time runs out). */
async function walkUntilMoved(page, key, px, ms = 20000) {
  const x0 = (await player(page)).x;
  await page.keyboard.down(key);
  await page.waitForFunction(([x0, px]) => Math.abs(window.__echoborn.world.player.x - x0) > px, [x0, px], { timeout: ms }).catch(() => {});
  await page.keyboard.up(key);
}
const watch = (page, tag) => {
  page.on('pageerror', (e) => errors.push(`${tag}: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`${tag}: ${m.text()}`));
};
const check = (name, ok, detail) => {
  R[name] = { ok: !!ok, ...(detail ?? {}) };
  log(ok ? 'PASS' : 'FAIL', name, detail ? JSON.stringify(detail) : '');
};

// ---------------------------------------------------------------- 14: touch
{
  const ctx = await browser.newContext({ viewport: { width: 800, height: 450 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, locale: 'en-US' });
  const page = await ctx.newPage();
  watch(page, 'touch');
  await page.goto(`${base}?debug=1&nosdk=1&area=grove&at=17,21&echoes=ember,blink`, { timeout: 120000 });
  await ready(page, 'grove');
  await page.waitForTimeout(1200);
  await page.touchscreen.tap(400, 225); // the first touch switches the controls on
  await page.waitForTimeout(300);
  // 'Use' only shows next to something usable: show it here to check it fits with the others
  await page.evaluate(() => document.querySelector('.tbtn.interact')?.classList.add('show'));
  await page.waitForTimeout(250);
  const boxes = await page.evaluate(() =>
    [...document.querySelectorAll('.tbtn')].map((b) => {
      const r = b.getBoundingClientRect();
      return { cls: b.className, x: r.x, y: r.y, w: r.width, h: r.height };
    }),
  );
  const inside = boxes.every((b) => b.x >= 0 && b.y >= 0 && b.x + b.w <= 800 && b.y + b.h <= 450);
  const overlap = boxes.some((a, i) => boxes.some((b, j) => i < j && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h));
  const minSize = Math.min(...boxes.map((b) => Math.min(b.w, b.h)));
  await page.screenshot({ path: `${out}/touch-buttons-800x450.png` });
  await page.evaluate(() => document.querySelector('.tbtn.interact')?.classList.remove('show'));
  check('touch.buttons', boxes.length === 5 && inside && !overlap && minSize >= 40, { count: boxes.length, inside, overlap, minSize: Math.round(minSize) });
  // Echo and Strike buttons drive the same actions as the keyboard
  const center = async (cls) => {
    const b = boxes.find((b) => b.cls.includes(cls));
    return [b.x + b.w / 2, b.y + b.h / 2];
  };
  await page.waitForTimeout(300);
  const r0 = (await player(page)).res;
  const [ex, ey] = await center('echo');
  await page.touchscreen.tap(ex, ey);
  const r1 = await page
    .waitForFunction((r0) => { const r = window.__echoborn.world.player.resonance; return r < r0 ? r : false; }, r0, { timeout: 3000 })
    .then((h) => h.jsonValue())
    .catch(() => r0);
  check('touch.echo', r1 < r0, { resonance: [Math.round(r0), Math.round(r1)] });
  // the first fusion opens its discovery card (the game pauses); a tap on its button closes it
  const cardBtn = await page.waitForSelector('.card button', { timeout: 3000 }).catch(() => null);
  await page.screenshot({ path: `${out}/touch-800x450.png` });
  if (cardBtn) {
    const bb = await cardBtn.boundingBox();
    await page.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2);
  }
  const closed = await page.waitForFunction(() => !document.querySelector('.card'), null, { timeout: 3000 }).then(() => true).catch(() => false);
  check('touch.cardDismiss', !!cardBtn && closed, { card: !!cardBtn, closed });
  // drag the virtual stick to the right with real touch events (Flashfire's dash may have carried
  // the hero against a tree: put them back on the open path first, a declared fixture)
  const t0 = await page.evaluate(() => window.__echoborn.world.tick);
  await page.waitForFunction((t0) => window.__echoborn.world.tick > t0 + 150, t0, { timeout: 60000 }).catch(() => {});
  await page.evaluate(() => { const e = window.__echoborn; e.world.player.respawn(17 * 16 + 8, 21 * 16 + 8, e.world); });
  await page.waitForTimeout(400);
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const before = await player(page);
  await touch('touchStart', 120, 330);
  for (let i = 1; i <= 6; i++) {
    await touch('touchMove', 120 + i * 8, 330);
    await page.waitForTimeout(30);
  }
  await page.waitForTimeout(900);
  const moved = await player(page);
  await touch('touchEnd', 0, 0);
  await page.waitForTimeout(200);
  // released: the stick hides and the movement input is zero (position alone can be moved by a hit)
  const rel = await page.evaluate(() => ({ on: document.querySelector('.stick')?.classList.contains('on'), move: window.__echoborn.scene.s.input.touchMove }));
  check('touch.stick', moved.x - before.x > 20 && Math.abs(moved.y - before.y) < 12 && rel.on === false && rel.move.x === 0 && rel.move.y === 0, { dx: Math.round(moved.x - before.x), dy: Math.round(moved.y - before.y), afterRelease: rel });
  // measured now (the layout can change once 'Use' hides); on a slow phone-sized canvas a tap and the
  // frames after it can take seconds, so the swing gets a generous deadline
  const [ax, ay] = await page.evaluate(() => {
    const r = document.querySelector('.tbtn.attack').getBoundingClientRect();
    return [r.x + r.width / 2, r.y + r.height / 2];
  });
  const swung = page.waitForFunction(() => window.__echoborn.world.player.state === 'attack', null, { timeout: 30000, polling: 'raf' }).then(() => 'attack').catch(() => 'none');
  await page.touchscreen.tap(ax, ay);
  const st = await swung;
  const why = await page.evaluate(([x, y]) => {
    const e = window.__echoborn;
    const el = document.elementFromPoint(x, y);
    return { at: el ? `${el.tagName}.${el.className}` : null, cine: e.scene.cinematic, modal: !!document.querySelector('.veil'), input: e.scene.s.input.enabled, pstate: e.world.player.state, frozen: e.world.player.frozen, tile: [Math.round(e.world.player.x / 16), Math.round(e.world.player.y / 16)], seen: e.save.story.seen };
  }, [ax, ay]);
  check('touch.strike', st === 'attack', { state: st, ...(st === 'attack' ? {} : why) });
  await ctx.close();
}

// ---------------------------------------------------------------- 13: save and resume
{
  const ctx = await browser.newContext({ viewport: { width: 1216, height: 684 }, locale: 'en-US' });
  const page = await ctx.newPage();
  watch(page, 'save');
  await page.goto(`${base}?nosdk=1&debug=1`, { timeout: 120000 });
  await ready(page, 'grove');
  // real progress: walk, then the game persists on its own (checkpoint lanterns / periodic flush)
  await page.evaluate(() => window.__echoborn.save.owned.length);
  const seeded = { v: 3, owned: ['ember', 'blink', 'pulse', 'mirror', 'orbit', 'anchor', 'recall'], slots: ['orbit', 'anchor'], area: 'refuge', bosses: ['knight'], intro: true, fusions: ['ember>blink', 'anchor>orbit'], shards: 7, settings: { locale: 'en' } };
  await page.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [SAVE, seeded]);
  await page.reload({ timeout: 120000 });
  await ready(page, 'refuge');
  const a = await page.evaluate(() => { const s = window.__echoborn.save; return { area: s.area, owned: s.owned.length, slots: s.slots, fusions: s.fusions.length, shards: s.shards }; });
  check('save.resume', a.area === 'refuge' && a.owned === 7 && a.slots.join() === 'orbit,anchor' && a.fusions === 2, a);
  // the game writes the backup copy on its next flush; force one, then corrupt the main save
  await page.evaluate(() => window.__echoborn.scene.persist?.(true));
  await page.waitForTimeout(1500);
  const hasBackup = await page.evaluate((k) => !!localStorage.getItem(`${k}.bak`), SAVE);
  await page.evaluate((k) => localStorage.setItem(k, '{"v":3,"owned":["emb'), SAVE);
  await page.reload({ timeout: 120000 });
  await ready(page, 'refuge').catch(() => {});
  const b = await page.evaluate(() => { const s = window.__echoborn?.save; return s ? { area: s.area, owned: s.owned.length, fusions: s.fusions.length } : null; });
  check('save.corruptedRecovered', hasBackup && b && b.area === 'refuge' && b.owned === 7 && b.fusions === 2, { hasBackup, after: b });
  await ctx.close();
}

// ---------------------------------------------------------------- F1: death in the Grove
{
  const ctx = await browser.newContext({ viewport: { width: 1216, height: 684 }, locale: 'en-US' });
  const page = await ctx.newPage();
  watch(page, 'death');
  await page.goto(`${base}?debug=1&nosdk=1&area=grove&at=17,21&echoes=ember`, { timeout: 120000 });
  await ready(page, 'grove');
  await page.waitForTimeout(800);
  const deaths0 = await page.evaluate(() => window.__echoborn.save.stats.deaths);
  await kill(page);
  const back = await respawned(page);
  const p0 = await player(page);
  await walkUntilMoved(page, 'KeyD', 10);
  const p1 = await player(page);
  const deaths1 = await page.evaluate(() => window.__echoborn.save.stats.deaths);
  check('fail.groveDeathRespawn', back && deaths1 === deaths0 + 1 && p0.hp > 0 && p1.x - p0.x > 10, { back, deaths: [deaths0, deaths1], hp: p0.hp, moved: Math.round(p1.x - p0.x) });
  await ctx.close();
}

// ---------------------------------------------------------------- F2 + F3: expedition failure and quick restart
{
  const ctx = await browser.newContext({ viewport: { width: 1216, height: 684 }, locale: 'en-US' });
  await ctx.addInitScript(([k]) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem(k, JSON.stringify({ v: 3, owned: ['ember', 'blink', 'pulse', 'mirror', 'orbit', 'anchor', 'recall'], slots: ['ember', 'pulse'], area: 'refuge', bosses: ['knight'], intro: true, settings: { locale: 'en' } }));
  }, [SAVE]);
  const page = await ctx.newPage();
  watch(page, 'expedition');
  await page.goto(`${base}?debug=1&nosdk=1&area=expedition&mode=hunt&seed=11`, { timeout: 120000 });
  await ready(page, 'expedition');
  await page.waitForTimeout(1000);
  const run0 = await page.evaluate(() => window.__echoborn.area.run.id);
  await kill(page);
  const again1 = await respawned(page);
  const second = await page.evaluate(() => ({ resolve: window.__echoborn.area.run.resolve, hp: window.__echoborn.world.player.hp }));
  check('fail.expeditionSecondChance', again1 && second.resolve === 0 && second.hp > 0, { back: again1, ...second });
  await kill(page);
  const card = await page.waitForSelector('[data-k=again]', { timeout: 120000 }).catch(() => null);
  await page.screenshot({ path: `${out}/expedition-results-fallen.png` });
  check('fail.expeditionResults', !!card);
  // F3: set out again -> a new run begins without passing through the Refuge
  if (card) await card.click();
  await page.waitForFunction((id) => window.__echoborn?.area?.id === 'expedition' && window.__echoborn.area.run?.id !== id && !document.querySelector('.fade.on'), run0, { timeout: 120000 }).catch(() => {});
  const run1 = await page.evaluate(() => ({ area: window.__echoborn.area.id, id: window.__echoborn.area.run?.id, quick: !!window.echobornTelemetry.current().milestones.quickRestart }));
  check('retention.setOutAgain', run1.area === 'expedition' && run1.id !== run0 && run1.quick, { from: run0, ...run1 });
  // and the other branch: fall twice again, then go home
  await respawned(page);
  await kill(page);
  await respawned(page);
  await kill(page);
  const home = await page.waitForSelector('[data-k=home]', { timeout: 120000 }).catch(() => null);
  if (home) await home.click();
  await ready(page, 'refuge').catch(() => {});
  const back = await page.evaluate(() => ({ area: window.__echoborn.area.id, runs: window.__echoborn.save.runs }));
  check('fail.returnToRefuge', back.area === 'refuge', back);
  await ctx.close();
}

await browser.close();
R.errors = errors;
R.passed = Object.values(R).filter((v) => v && v.ok === true).length;
R.failed = Object.entries(R).filter(([, v]) => v && v.ok === false).map(([k]) => k);
R.seconds = Math.round((Date.now() - T0) / 1000);
fs.writeFileSync(`${out}/e2e-p5-results.json`, JSON.stringify(R, null, 2));
log('passed', R.passed, 'failed', R.failed, 'errors', errors.length);
