// Phase 4 playthrough from a post-Crossing save (faster iteration than the full run).
// Usage: node tools/e2e-p4.mjs [baseUrl] [outDir]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { createBot } from './bot.mjs';
import { phase4 } from './p4steps.mjs';

const base = process.argv[2] ?? 'http://127.0.0.1:4173/';
const out = process.argv[3] ?? 'test-results/p4run';
fs.mkdirSync(out, { recursive: true });
const T0 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - T0) / 1000).toFixed(0)}s]`, ...a);
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const context = await browser.newContext({ viewport: { width: 1216, height: 684 }, locale: 'en-US' });
// a save as it is right after the Fractured Knight (Phase 3 complete)
await context.addInitScript(() => {
  if (sessionStorage.getItem('seeded')) return;
  sessionStorage.setItem('seeded', '1');
  const save = {
    v: 3,
    owned: ['ember', 'blink', 'pulse', 'mirror', 'thorn', 'orbit', 'anchor', 'recall'],
    slots: ['ember', 'pulse'],
    fusions: ['blink>ember', 'ember>pulse', 'pulse>thorn', 'mirror>thorn', 'orbit>pulse', 'anchor>orbit', 'recall>ember'],
    encounters: ['ember', 'meadow', 'hollow', 'rootbound', 'c:moths', 'c:court', 'c:warden', 'c:knight'],
    puzzles: ['bramble', 'shrineGate', 'exitGate', 'c:drift', 'c:span', 'c:shortcut'],
    lanterns: [],
    area: 'crossing',
    checkpoint: { area: 'crossing', x: 19 * 16 + 8, y: 4 * 16 + 8 },
    intro: true,
    completed: true,
    crossingDone: true,
    upgrades: ['heartwood', 'sigil'],
    bosses: ['rootbound', 'knight'],
    stats: { playTime: 1100, deaths: 2, kills: 60, casts: 200 },
    settings: { music: 0.6, sfx: 0.8, shake: true, locale: 'en', bindings: {} },
  };
  localStorage.setItem('echoborn.save.v1', JSON.stringify(save));
});
const page = await context.newPage();
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
await page.goto(`${base}?debug=1&nosdk=1`);
await page.waitForFunction(() => window.__echoborn?.world, null, { timeout: 20000 });
const bot = createBot(page, out, log);
const R = {};
await phase4({ page, bot, log, R, shot: bot.shot, errors });
R.seconds = Math.round((Date.now() - T0) / 1000);
bot.writeJson('e2e-p4-results.json', R);
console.log(JSON.stringify(R, null, 2));
await browser.close();
