// Visual tour: one screenshot per key scene, for art and UI reviews.
// Usage: node tools/tour.mjs <baseUrl> <outDir> [width] [height]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const [base = 'http://127.0.0.1:4180/', out = 'test-results/tour', w = '1216', h = '684'] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const all = 'echoes=ember,blink,pulse,mirror,thorn,orbit,anchor,recall';
const scenes = [
  ['01-grove-start', 'area=grove', 3500, []],
  ['02-grove-meadow', `area=grove&at=24,21&${all}`, 3500, []],
  ['03-grove-hollow', `area=grove&at=43,22&${all}`, 5000, []],
  ['04-crossing-arrival', `area=crossing&${all}`, 3500, []],
  ['05-crossing-court', `area=crossing&at=32,21&${all}`, 5000, []],
  ['06-refuge-plaza', `area=refuge&at=25,24&${all}`, 3500, []],
  ['07-refuge-forge', `area=refuge&at=10,16&${all}`, 3500, ['KeyE']],
  ['08-refuge-table', `area=refuge&at=39,17&${all}`, 3500, ['KeyE']],
  ['09-expedition-fight', `area=expedition&mode=hunt&seed=5&at=33,90&${all}`, 6000, []],
  ['10-archivist', `area=stacks&at=22,16&${all}`, 6000, []],
  ['11-codex', `area=grove&at=24,30&${all}`, 3000, ['Tab']],
  ['12-pause', `area=refuge&at=25,24&${all}`, 3000, ['KeyP']],
];
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, locale: 'en-US' });
const errors = [];
for (const [name, q, wait, keys] of scenes) {
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  await page.goto(`${base}?debug=1&nosdk=1&lang=en&${q}`);
  await page.waitForFunction(() => window.__echoborn?.world, null, { timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(wait);
  // hide the debug overlay: these shots are for art review
  await page.addStyleTag({ content: '.debug{display:none!important}' });
  for (const k of keys) {
    await page.keyboard.press(k);
    await page.waitForTimeout(700);
  }
  await page.screenshot({ path: `${out}/${name}.png` });
  await page.close();
  console.log('shot', name);
}
console.log(errors.length ? errors.join('\n') : 'no page errors');
await browser.close();
