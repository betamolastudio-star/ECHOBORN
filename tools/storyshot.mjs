// Story probe: plays a scene in the real game and screenshots it, then checks that control
// comes back. Usage: node tools/storyshot.mjs <baseUrl> <outDir> [case]
//   cases: lyra | memory | ruins | orren | lastpage | all
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const [base = 'http://127.0.0.1:4181/', out = 'test-results/story', which = 'all'] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const T0 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - T0) / 1000).toFixed(0)}s]`, ...a);
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
const R = {};

async function open(query, save, viewport = { width: 1216, height: 684 }) {
  const ctx = await browser.newContext({ viewport, locale: 'en-US' });
  if (save)
    await ctx.addInitScript((s) => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('echoborn.save.v1', JSON.stringify(s));
    }, save);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`${base}?debug=1&nosdk=1&${query}`, { timeout: 120000 });
  await page.waitForFunction(() => window.__echoborn?.world && !document.querySelector('.fade.on'), null, { timeout: 120000 });
  await page.addStyleTag({ content: '.debug{display:none!important}' });
  return { ctx, page };
}
const state = (page) => page.evaluate(() => ({ cine: window.__echoborn.scene.cinematic, modal: !!document.querySelector('.veil'), input: window.__echoborn.scene.s.input.enabled, seen: window.__echoborn.save.story.seen.slice(), mem: window.__echoborn.save.story.memories.slice(), met: window.__echoborn.save.story.met.slice(), choices: { ...window.__echoborn.save.story.choices } }));
const advanceTalk = async (page, shotName) => {
  for (let i = 0; i < 30; i++) {
    const has = await page.$('.story-talk');
    if (!has) return;
    if (shotName && i === 1) await page.screenshot({ path: `${out}/${shotName}.png` });
    const choice = await page.$('.story-talk.choosing .talk-choices .btn');
    if (choice) return 'choice';
    await page.keyboard.press('Enter');
    await page.waitForTimeout(250);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(350);
  }
};
const settle = (page) => page.waitForFunction(() => !window.__echoborn.scene.cinematic && !document.querySelector('.veil'), null, { timeout: 30000 }).then(() => true).catch(() => false);
const movesAfter = async (page) => {
  const x0 = await page.evaluate(() => window.__echoborn.world.player.x);
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(500);
  await page.keyboard.up('KeyD');
  const x1 = await page.evaluate(() => window.__echoborn.world.player.x);
  return Math.round(x1 - x0);
};

if (which === 'lyra' || which === 'all') {
  const { ctx, page } = await open('area=grove&at=8,19&echoes=ember');
  await page.evaluate(() => (window.__echoborn.save.intro = true));
  await page.keyboard.down('KeyD');
  await page.waitForFunction(() => window.__echoborn.scene.cinematic, null, { timeout: 15000 }).catch(() => {});
  await page.keyboard.up('KeyD');
  await page.waitForTimeout(1600);
  await page.screenshot({ path: `${out}/lyra-scene.png` });
  await page.waitForSelector('.story-talk', { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${out}/lyra-talk.png` });
  await advanceTalk(page);
  const ok = await settle(page);
  const st = await state(page);
  R.lyra = { settled: ok, met: st.met.includes('lyra'), seen: st.seen.includes('scene:lyra') && st.seen.includes('talk:lyra.meet'), input: st.input, moved: await movesAfter(page), npc: await page.evaluate(() => window.__echoborn.world.props.some((p) => p.kind === 'storyNpc' && p.who === 'lyra')) };
  log('lyra', JSON.stringify(R.lyra));
  await ctx.close();
}

if (which === 'memory' || which === 'all') {
  const { ctx, page } = await open('area=grove&at=23,10&echoes=ember,blink');
  await page.evaluate(() => (window.__echoborn.save.intro = true));
  await page.waitForTimeout(300);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__echoborn.scene.cinematic, null, { timeout: 8000 }).catch(() => {});
  for (let k = 0; k < 8; k++) {
    await page.waitForTimeout(900);
    await page.screenshot({ path: `${out}/memory-lanterns-${k}.png` });
  }
  const ok = await settle(page);
  const st = await state(page);
  R.memory = { settled: ok, recovered: st.mem.includes('mem:grove.lanterns'), moved: await movesAfter(page) };
  log('memory', JSON.stringify(R.memory));
  // skip test: replay it and press Escape at once
  await page.evaluate(() => window.__echoborn.world.player.respawn(23 * 16 + 8, 10 * 16 + 8, window.__echoborn.world));
  await page.waitForTimeout(300);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__echoborn.scene.cinematic, null, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(400);
  const t0 = Date.now();
  await page.keyboard.press('Escape');
  const ok2 = await settle(page);
  R.memorySkip = { settled: ok2, ms: Date.now() - t0, moved: await movesAfter(page) };
  log('memory skip', JSON.stringify(R.memorySkip));
  await ctx.close();
}

if (which === 'orren' || which === 'all') {
  const save = { v: 4, owned: ['ember', 'blink', 'pulse', 'mirror'], slots: ['ember', 'blink'], area: 'refuge', bosses: ['knight'], intro: true, completed: true, story: { refuge: true, met: ['lyra'] }, settings: { locale: 'en' } };
  const { ctx, page } = await open('at=14,17', save);
  await page.waitForTimeout(800);
  await page.keyboard.press('KeyE');
  await page.waitForSelector('.story-talk', { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${out}/orren-talk.png` });
  await advanceTalk(page);
  const ok = await settle(page);
  const st = await state(page);
  R.orren = { settled: ok, met: st.met.includes('orren'), discovery: await page.evaluate(() => window.__echoborn.save.story.discovery) };
  log('orren', JSON.stringify(R.orren));
  await ctx.close();
}

if (which === 'lastpage' || which === 'all') {
  // the choice: the scene played directly from the Stacks after a (fixture) defeat
  const save = { v: 4, owned: ['ember', 'blink', 'pulse', 'mirror'], slots: ['ember', 'blink'], area: 'stacks', bosses: ['knight'], keys: ['hunt', 'lost', 'surge'], intro: true, completed: true, story: { refuge: true, met: ['lyra', 'orren'] }, settings: { locale: 'en' } };
  const { ctx, page } = await open('', save);
  await page.evaluate(() => {
    void window.__echoborn.scene.archivistDefeated();
  });
  await page.waitForSelector('.story-talk', { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${out}/lastpage-talk.png` });
  // Escape must stop at the choice, never past it
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
  const atChoice = !!(await page.$('.story-talk.choosing'));
  await page.screenshot({ path: `${out}/lastpage-choice.png` });
  await page.keyboard.press('Digit1');
  await advanceTalk(page);
  await page.waitForFunction(() => window.__echoborn?.area?.id === 'refuge', null, { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(6000);
  await page.screenshot({ path: `${out}/ending-mend.png` });
  for (let i = 0; i < 40; i++) {
    const t = await page.$('.story-title.on');
    if (t && i > 3) {
      await page.screenshot({ path: `${out}/ending-title-${i}.png` });
    }
    const card = await page.$('.veil .card button');
    if (card) {
      await card.click();
      await page.waitForTimeout(400);
    }
    if (await page.evaluate(() => window.__echoborn.save.story.ending && !window.__echoborn.scene.cinematic && !document.querySelector('.veil'))) break;
    await page.waitForTimeout(700);
  }
  const st = await state(page);
  R.lastpage = { atChoice, choice: st.choices.memory, ending: await page.evaluate(() => window.__echoborn.save.story.ending), keepsake: await page.evaluate(() => window.__echoborn.world.props.find((p) => p.kind === 'keepsake')?.variant ?? null), moved: await movesAfter(page) };
  log('lastpage', JSON.stringify(R.lastpage));
  await page.screenshot({ path: `${out}/ending-after.png` });
  await ctx.close();
}

await browser.close();
R.errors = errors;
fs.writeFileSync(`${out}/story-results.json`, JSON.stringify(R, null, 2));
log('errors', errors.length, errors.slice(0, 5));
