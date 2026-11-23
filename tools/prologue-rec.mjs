// Records the prologue of a brand-new game (and the first seconds of play after it).
// Usage: node tools/prologue-rec.mjs [baseUrl] [outDir] [lang=en] [skipAt=0]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
const [base = 'http://127.0.0.1:4181/', out = 'test-results/prologue', lang = 'en', skipAt = '0'] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: 800, height: 450 }, locale: lang === 'it' ? 'it-IT' : 'en-US', recordVideo: { dir: out, size: { width: 800, height: 450 } } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
const t0 = Date.now();
await page.goto(`${base}?nosdk=1&debug=1&lang=${lang}`, { timeout: 120000 });
await page.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 120000 });
const shown = await page.waitForSelector('.story-skip', { timeout: 30000 }).then(() => true).catch(() => false);
if (+skipAt > 0) {
  await page.waitForTimeout(+skipAt * 1000);
  await page.keyboard.press('Escape');
}
await page.waitForFunction(() => window.__echoborn?.area?.id === 'grove', null, { timeout: 90000 }).catch(() => {});
const toGame = (Date.now() - t0) / 1000;
await page.waitForTimeout(3500);
const after = await page.evaluate(() => ({ seen: window.__echoborn.save.story.seen, input: window.__echoborn.scene.s.input.enabled, cine: window.__echoborn.scene.cinematic, skip: !!document.querySelector('.story-skip'), bars: document.body.classList.contains('cinematic') }));
const x0 = await page.evaluate(() => window.__echoborn.world.player.x);
await page.keyboard.down('KeyW');
await page.waitForTimeout(600);
await page.keyboard.up('KeyW');
const moved = Math.round(Math.abs((await page.evaluate(() => window.__echoborn.world.player.y)) - 0) > 0 ? (await page.evaluate(() => window.__echoborn.world.player.y)) : 0);
const v = page.video();
await page.close();
const file = await v.path();
await ctx.close();
await browser.close();
const dest = path.join(out, `prologue-${lang}${+skipAt ? '-skip' : ''}.webm`);
fs.renameSync(file, dest);
console.log(JSON.stringify({ shown, toGame, after, moved, x0, errors, video: dest }));
