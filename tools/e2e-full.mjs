// Full playthrough from a new game (Phases 2–4): Whispering Grove (with its optional guardian), Shattered
// Crossing to the Fractured Knight, optional rooms, then a reload to verify the save.
// Usage: node tools/e2e-full.mjs [baseUrl] [outDir]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { createBot } from './bot.mjs';
import { phase4 } from './p4steps.mjs';

const base = process.argv[2] ?? 'http://127.0.0.1:4173/';
const out = process.argv[3] ?? 'test-results/full';
fs.mkdirSync(out, { recursive: true });
const T0 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - T0) / 1000).toFixed(0)}s]`, ...a);

const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const context = await browser.newContext({ viewport: { width: 1216, height: 684 }, locale: 'en-US' });
const page = await context.newPage();
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
await page.goto(`${base}?debug=1&nosdk=1`);
await page.waitForFunction(() => window.__echoborn?.world, null, { timeout: 20000 });
const bot = createBot(page, out, log);
const { goTo, walk, cast, fightAll, collectPickups, drainModals, equip, wait, T, state, shot } = bot;
const R = {};
const step = async (name, fn, check, attempts = 3) => {
  for (let i = 0; i < attempts; i++) {
    await fn(i);
    if (await check()) {
      R[name] = true;
      log('OK', name);
      return true;
    }
    log('retry', name, i + 1);
  }
  R[name] = false;
  log('FAILED', name);
  // why: dump the scene's pause/freeze flags so a stuck state is diagnosable
  log(
    'flags',
    JSON.stringify(
      await page.evaluate(() => {
        const sc = window.__echoborn.scene;
        const w = window.__echoborn.world;
        return {
          paused: sc.paused,
          menuOpen: sc.menuOpen,
          modal: sc.s.ui.modal,
          veil: !!document.querySelector('.veil'),
          hidden: sc.hidden,
          leaving: sc.leaving,
          frozen: w.player.frozen,
          beatsPending: sc.beatsPending,
          inputEnabled: sc.s.input.enabled,
          tick: w.tick,
          objective: w.objective?.text,
          encounters: window.__echoborn.area.encounters.map((e) => `${e.def.id}:${e.state}`),
        };
      }),
    ),
  );
  if (!FIGHTS.has(name)) return false;
  // Declared QA assist for fights only: enemies are held at 1 HP so the rest of the
  // game (puzzles, area changes, saves) can still be verified. Reported as <name>Assisted.
  await page.evaluate(() => {
    window.__qaAssist = setInterval(() => {
      for (const e of window.__echoborn.world.enemies) if (e.active && !e.dead) e.hp = Math.min(e.hp, 1);
    }, 100);
  });
  await fn(attempts);
  await page.evaluate(() => clearInterval(window.__qaAssist));
  R[`${name}Assisted`] = await check();
  log(R[`${name}Assisted`] ? 'OK with QA assist' : 'FAILED even with QA assist', name);
  return R[`${name}Assisted`];
};
/** Steps that are fights (the only ones the QA assist may help with). */
const FIGHTS = new Set(['ember', 'blink', 'pulse', 'orbit', 'anchor', 'recall', 'rootbound', 'knight']);
/** QA assist, reported separately from bot wins: brings a boss to 1 HP, then the bot finishes it. */
const assistBoss = async (kind, approach) => {
  await approach();
  for (let i = 0; i < 40; i++) {
    const dead = await page.evaluate((kind) => {
      const b = window.__echoborn.world.enemies.find((e) => e.kind === kind && !e.dead);
      if (b && b.active) b.hp = Math.min(b.hp, 1);
      return window.__echoborn.save.bosses.includes(kind);
    }, kind);
    if (dead) break;
    await fightAll(3000, { equipSlot: 1 });
  }
  await collectPickups();
  await drainModals(3000, { equipSlot: 1 });
  return page.evaluate((kind) => window.__echoborn.save.bosses.includes(kind), kind);
};
const cleared = async (id) => page.evaluate((id) => window.__echoborn.area.encounters.some((e) => e.def.id === id && e.state === 'done'), id);
/** Polls a condition for a few seconds (saves land a moment after the event). */
const eventually = async (fn, ms = 4000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    if (await fn()) return true;
    await wait(250);
  }
  return false;
};
const owns = async (id) => (await state()).owned.includes(id);
const areaIs = async (a) => {
  await page.waitForFunction((a) => window.__echoborn?.area?.id === a, a, { timeout: 15000 }).catch(() => {});
  return (await state()).area === a;
};

// ======================================================== Whispering Grove
await wait(2500);
await step('ember', async () => {
  await goTo(T(8.5), T(27));
  await goTo(T(9), T(22));
  await fightAll(60000, { cast: false });
  await collectPickups();
  await drainModals(1500);
}, () => owns('ember'));
await step('brambles', async () => {
  await goTo(T(12), T(21));
  await cast(T(15), T(21));
  await wait(2600);
}, async () => (await page.evaluate(() => window.__echoborn.world.props.filter((p) => p.kind === 'bramble').length)) === 0);
await step('blink', async () => {
  await goTo(T(24), T(21), { fight: true, timeout: 20000 });
  await fightAll();
  await collectPickups();
  await drainModals(2500);
  await fightAll();
  await collectPickups();
}, () => owns('blink'));
await step('gap', async () => {
  await goTo(T(30.5), T(20), { timeout: 15000 });
  await equip('blink', 'ember');
  await wait(1200);
  await cast(T(36), T(20));
  await wait(700);
}, async () => (await state()).p.x > 34 * 16);
await step('pulse', async (i) => {
  if (i > 0 && (await state()).p.x < 34 * 16) {
    await goTo(T(30.5), T(20));
    await equip('blink', null);
    await wait(1200);
    await cast(T(36), T(20));
    await wait(700);
  }
  await goTo(T(40), T(21), { timeout: 10000 });
  await fightAll(150000, { equipSlot: 0 });
  await collectPickups();
  await drainModals(2500, { equipSlot: 0 });
  await fightAll(120000, { equipSlot: 0 });
  await collectPickups();
}, async () => (await owns('pulse')) && (await cleared('hollow')));

// optional: the Rootbound Sentinel
await step('rootbound', async () => {
  await equip('ember', 'pulse');
  await goTo(T(53), T(33), { timeout: 20000 });
  await goTo(T(63), T(35), { timeout: 15000 });
  await wait(1800);
  await shot('g-rootbound');
  await fightAll(240000, { equipSlot: 1 });
  await collectPickups();
  await drainModals(3000, { equipSlot: 1 });
}, async () => (await page.evaluate(() => window.__echoborn.save.bosses.includes('rootbound'))) && (await owns('thorn')), 2);
if (!R.rootbound) {
  R.rootboundAssisted = await assistBoss('rootbound', async () => {
    await goTo(T(53), T(33), { timeout: 20000 });
    await goTo(T(63), T(35), { timeout: 15000 });
    await wait(2500);
  });
  log('rootbound completed with QA assist:', R.rootboundAssisted);
}

await step('boulder', async () => {
  await equip('pulse', null);
  await goTo(T(44), T(21), { tol: 4, timeout: 30000 });
  await wait(1500);
  await cast(T(44), T(19));
  await wait(2000);
}, () => eventually(() => page.evaluate(() => window.__echoborn.save.puzzles.includes('shrineGate'))));
await step('mirror', async () => {
  await goTo(T(44), T(10), { tol: 5 });
  // step right up to the shrine and use it (retry closer: a slow machine stops a few pixels short)
  for (let i = 0; i < 4 && !(await owns('mirror')); i++) {
    await walk(T(44), T(9) - 2 - i * 3, { tol: 3, timeout: 3000 });
    await page.keyboard.press('KeyE');
    await wait(900);
    await drainModals(1500, { equipSlot: 0 });
  }
  await collectPickups();
  await drainModals(3000, { equipSlot: 0 });
}, () => owns('mirror'));
await step('plates', async () => {
  await equip('mirror', null);
  await goTo(T(44), T(5), { tol: 5 });
  // discover the pair here first, so no discovery window freezes the puzzle later
  await page.keyboard.press('KeyK');
  await drainModals(2500);
  for (let i = 0; i < 80; i++) {
    const p = (await state()).p;
    if (p.cd <= 0 && p.res >= 75) break;
    await wait(250);
  }
  // stand on A long enough that the Mirror's whole 4 s window is there, cast on A (the double
  // then holds A for about 2.7 s) and walk east across B to the wall: crossing B while the double
  // holds A solves it, so no precise stop is needed despite the bot's input latency
  const [pa, pb] = await page.evaluate(() => window.__echoborn.world.props.filter((p) => p.kind === 'plate' && p.y < 100).map((p) => [p.x, p.y]));
  await goTo(pa[0], pa[1], { tol: 6 });
  await bot.stepOnto(pa[0], pa[1]);
  await wait(4300);
  await page.keyboard.press('KeyK');
  await page.keyboard.down(bot.keys.right);
  await wait(((pb[0] - pa[0] + 30) / 82) * 1000);
  await page.keyboard.up(bot.keys.right);
  await wait(600);
  await drainModals(3000);
  log('plates', JSON.stringify(await page.evaluate(() => ({ plates: window.__echoborn.world.props.filter((p) => p.kind === 'plate').map((p) => p.pressed), slots: window.__echoborn.world.player.slots, p: [Math.round(window.__echoborn.world.player.x), Math.round(window.__echoborn.world.player.y)] }))));
}, async () => page.evaluate(() => window.__echoborn.save.puzzles.includes('exitGate')));
await step('toCrossing', async () => {
  await goTo(T(44.5), T(0), { tol: 6, timeout: 8000 });
  await wait(2500);
}, () => areaIs('crossing'));
await wait(1500);
await shot('c-arrival');
if (!(await areaIs('crossing'))) {
  log('could not reach the Crossing; stopping the Crossing steps');
  R.errors = errors;
  bot.writeJson('e2e-full-results.json', R);
  console.log(JSON.stringify(R, null, 2));
  await browser.close();
  process.exit(1);
}

// ======================================================== Shattered Crossing
await step('orbit', async () => {
  await goTo(T(32), T(31), { fight: true, timeout: 25000 });
  await fightAll();
  await collectPickups();
  await drainModals(2500, { equipSlot: 1 });
}, async () => (await owns('orbit')) && (await cleared('c:moths')));
await step('anchor', async () => {
  await equip('orbit', 'pulse');
  await goTo(T(32), T(22), { fight: true, timeout: 25000 });
  await shot('c-court');
  await fightAll(180000, { equipSlot: 1 });
  await collectPickups();
  await drainModals(2500, { equipSlot: 1 });
  await fightAll(120000, { equipSlot: 1 });
  await collectPickups();
}, async () => (await owns('anchor')) && (await cleared('c:court')));
await step('drift', async () => {
  await equip('anchor', 'orbit');
  await goTo(T(42), T(19), { tol: 4, timeout: 20000 });
  for (let i = 0; i < 120; i++) {
    const d = await page.evaluate(() => {
      const s = window.__echoborn.world.props.find((p) => p.kind === 'driftSpan');
      return Math.abs(s.y - s.alignedY);
    });
    if (d < 5) break;
    await wait(40);
  }
  const span = await page.evaluate(() => {
    const s = window.__echoborn.world.props.find((p) => p.kind === 'driftSpan');
    return { x: s.x, y: s.alignedY };
  });
  await cast(span.x, span.y);
  await wait(700);
  await shot('c-drift');
  await goTo(T(48), T(19), { tol: 5, timeout: 8000 });
}, async () => (await state()).p.x > 47 * 16);
await step('recall', async () => {
  await goTo(T(53), T(18), { fight: true, timeout: 15000 });
  await fightAll(180000, { equipSlot: 1 });
  await collectPickups();
  await drainModals(2500, { equipSlot: 1 });
}, async () => (await owns('recall')) && (await cleared('c:warden')));
await step('fallenSpan', async () => {
  await equip('recall', 'ember');
  await goTo(T(53), T(14), { tol: 4, timeout: 15000 });
  await walk(T(53), T(13), { tol: 3, timeout: 2000 });
  await wait(1500);
  await cast(T(53), T(9));
  await wait(1300);
  await shot('c-recall');
  await goTo(T(53), T(7), { tol: 5, timeout: 8000 });
}, async () => (await state()).p.y < 9 * 16);
await step('lever', async () => {
  await goTo(T(35), T(6), { tol: 4, timeout: 20000 });
  await page.keyboard.press('KeyE');
  await wait(800);
}, async () => page.evaluate(() => window.__echoborn.save.puzzles.includes('c:shortcut')));
await step('knight', async () => {
  await equip('recall', 'ember');
  await goTo(T(26), T(5), { tol: 5, timeout: 20000 });
  await wait(2200);
  await shot('c-knight');
  await fightAll(300000, { equipSlot: 1 });
  await collectPickups();
  await wait(1200);
  await shot('c-complete');
  await drainModals(3000, { equipSlot: 1 });
}, async () => page.evaluate(() => window.__echoborn.save.bosses.includes('knight')), 3);
if (!R.knight) {
  R.knightAssisted = await assistBoss('knight', async () => {
    await goTo(T(26), T(5), { tol: 5, timeout: 30000 });
    await wait(2500);
  });
  await shot('c-complete');
  log('knight completed with QA assist:', R.knightAssisted);
}

// optional rooms: the garden first, because the star island is only reachable with Blink first
await step('rootGarden', async () => {
  await equip('thorn', null);
  await goTo(T(13), T(31), { tol: 4, timeout: 40000 });
  await wait(1300);
  await cast(T(11), T(30));
  await wait(1400);
  await cast(T(15), T(33));
  await wait(800);
  await goTo(T(4), T(31), { tol: 5, timeout: 10000 });
  await collectPickups();
  await drainModals(2000);
}, async () => page.evaluate(() => window.__echoborn.save.upgrades.includes('bloom')), 2);

await step('starChart', async () => {
  await equip('blink', null);
  await goTo(T(45), T(31), { tol: 4, timeout: 40000 });
  await wait(900);
  await cast(T(51), T(31));
  await wait(800);
  await collectPickups();
  await drainModals(2000);
}, async () => page.evaluate(() => window.__echoborn.save.upgrades.includes('starmap')), 2);
// ======================================================== persistence across a reload
await page.evaluate(() => window.__echoborn.scene.s.store.flush());
const before = await page.evaluate(() => JSON.parse(JSON.stringify(window.__echoborn.save)));
await page.reload();
await page.waitForFunction(() => window.__echoborn?.world, null, { timeout: 20000 });
await wait(1200);
const after = await page.evaluate(() => ({ save: window.__echoborn.save, area: window.__echoborn.area.id, owned: [...window.__echoborn.world.player.owned], maxHp: window.__echoborn.world.player.maxHp }));
R.reloadArea = after.area === before.area;
R.reloadEchoes = after.owned.length === before.owned.length;
R.reloadUpgrades = JSON.stringify(after.save.upgrades.slice().sort()) === JSON.stringify(before.upgrades.slice().sort());
R.reloadFusions = after.save.fusions.length === before.fusions.length;
R.heartwoodApplied = !before.upgrades.includes('heartwood') || after.maxHp === 7;

const tele = await page.evaluate(() => window.echobornTelemetry.current());
R.save = { area: after.area, owned: after.owned, upgrades: after.save.upgrades, bosses: after.save.bosses, fusions: after.save.fusions.length, puzzles: after.save.puzzles };
R.telemetryBeforeReload = before.stats;
R.milestonesAfterReload = tele.milestones;
// ======================================================== Phase 4: the Refuge, expeditions, the Archivist
bot.writeJson('e2e-full-results.json', R);
await phase4({ page, bot, log, R, shot, errors });
R.errors = errors;
R.seconds = Math.round((Date.now() - T0) / 1000);
bot.writeJson('e2e-full-results.json', R);
console.log(JSON.stringify(R, null, 2));
await browser.close();
