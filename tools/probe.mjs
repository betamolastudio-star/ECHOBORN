// Focused probes for single encounters. Usage: node tools/probe.mjs <baseUrl> <outDir> <rootbound|plates|knight>
import { chromium } from 'playwright-core';
import { createBot } from './bot.mjs';

const [base, out, which] = process.argv.slice(2);
const T0 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - T0) / 1000).toFixed(0)}s]`, ...a);
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1216, height: 684 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const q = {
  rootbound: 'area=grove&at=60,34&echoes=ember,blink,pulse',
  plates: 'area=grove&at=44,6&echoes=ember,blink,pulse,mirror,thorn',
  // same route as the full playthrough: from the Mirror shrine
  plates2: 'area=grove&at=44,10&echoes=ember,blink,pulse,mirror,thorn',
  knight: 'area=crossing&at=30,5&echoes=ember,blink,pulse,mirror,orbit,anchor,recall,thorn',
}[which];
await page.goto(`${base}?debug=1&nosdk=1&${q}`);
await page.waitForFunction(() => window.__echoborn?.world, null, { timeout: 20000 });
const bot = createBot(page, out, log);
await bot.drainModals(1500);
const boss = () =>
  page.evaluate(() => {
    const w = window.__echoborn.world;
    const b = w.enemies.find((e) => e.boss);
    return { hp: b ? +b.hp.toFixed(1) : null, state: b?.state, exhausted: b?.exhausted, php: w.player.hp, deaths: window.__echoborn.save.stats.deaths, boss: window.__echoborn.save.bosses };
  });

if (which === 'rootbound' || which === 'knight') {
  if (which === 'rootbound') {
    await bot.equip('ember', 'pulse');
    await bot.goTo(bot.T(63), bot.T(35), { timeout: 10000 });
  } else {
    await bot.equip(process.argv[5] ?? 'recall', process.argv[6] ?? 'ember');
    await bot.goTo(bot.T(26), bot.T(5), { timeout: 10000 });
  }
  // record what hurts the player: source position, damage and the hazards around
  await page.evaluate(() => {
    const w = window.__echoborn.world;
    const p = w.player;
    window.__hurt = [];
    const orig = p.receiveHit.bind(p);
    p.receiveHit = (world, hit) => {
      const d = orig(world, hit);
      if (d > 0) {
        const hz = w.effects.filter((e) => e.kind === 'hazard' && e.live && e.contains(p.x, p.y, p.r)).map((e) => e.o.style);
        const bombs = w.effects.filter((e) => e.kind === 'blast').length;
        const shards = w.effects.filter((e) => e.kind === 'shard').length;
        window.__hurt.push({ t: +w.time.toFixed(1), dmg: hit.dmg, hz, bombs, shards, knock: hit.knock });
      }
      return d;
    };
  });
  const t0 = Date.now();
  const timer = setInterval(async () => log('boss', JSON.stringify(await boss().catch(() => ({})))), 10000);
  await bot.fightAll(200000, { equipSlot: 1 });
  clearInterval(timer);
  log('done after', Math.round((Date.now() - t0) / 1000), 's', JSON.stringify(await boss()));
  log('hurt by', JSON.stringify(await page.evaluate(() => window.__hurt)));
  await bot.shot(`probe-${which}`);
} else {
  await bot.equip('mirror', null);
  await bot.goTo(bot.T(44), bot.T(5), { tol: 5 });
  // discover the pair here first, so no discovery window freezes the puzzle later
  await page.keyboard.press('KeyK');
  await bot.drainModals(2500);
  for (let i = 0; i < 80; i++) {
    const p = (await bot.state()).p;
    if (p.cd <= 0 && p.res >= 75) break;
    await bot.wait(250);
  }
  // stand on A long enough that the Mirror's whole 4 s window is there, cast on A (the double
  // then holds A for about 2.7 s) and walk east across B to the wall: crossing B while the double
  // holds A solves it, so no precise stop is needed despite the bot's input latency
  const [pa, pb] = await page.evaluate(() => window.__echoborn.world.props.filter((p) => p.kind === 'plate' && p.y < 100).map((p) => [p.x, p.y]));
  await bot.goTo(pa[0], pa[1], { tol: 6 });
  await bot.stepOnto(pa[0], pa[1]);
  await bot.wait(4300);
  await page.keyboard.press('KeyK');
  await page.keyboard.down(bot.keys.right);
  await bot.wait(((pb[0] - pa[0] + 30) / 82) * 1000);
  await page.keyboard.up(bot.keys.right);
  await bot.wait(600);
  log('plates', JSON.stringify(await page.evaluate(() => ({ pressed: window.__echoborn.world.props.filter((p) => p.kind === 'plate').map((p) => p.pressed), p: [Math.round(window.__echoborn.world.player.x), Math.round(window.__echoborn.world.player.y)] }))));
  log('solved', await page.evaluate(() => window.__echoborn.save.puzzles.includes('exitGate')));
}
log('errors', errors.length ? errors : 'none');
await browser.close();
