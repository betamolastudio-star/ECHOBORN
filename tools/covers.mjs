// Renders the three store covers from the build. Usage: node tools/covers.mjs <baseUrl> <outDir>
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const [base = 'http://127.0.0.1:4180/', out = 'release/covers'] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const sizes = { landscape: [1920, 1080], portrait: [800, 1200], square: [800, 800] };
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [kind, [w, h]] of Object.entries(sizes)) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${base}?cover=${kind}&nosdk=1`);
  await page.waitForFunction(() => window.__coverReady === true, null, { timeout: 60000 });
  await page.waitForTimeout(1200);
  const file = `${out}/echoborn-cover-${kind}-${w}x${h}.png`;
  await page.locator('canvas').screenshot({ path: file });
  console.log(file, errors.length ? errors : 'ok');
  await page.close();
}
await browser.close();
