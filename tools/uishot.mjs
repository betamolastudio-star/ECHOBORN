// Opens a page at a debug spot, presses keys, screenshots. Usage:
// node tools/uishot.mjs <url> <out.png> <w> <h> <keys comma-separated> [waitMs]
import { chromium } from 'playwright-core';
const [url, out, w = '1216', h = '684', keys = '', wait = '3000'] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: +w, height: +h } });
const errors = [];
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
page.on('console', (m) => m.type() === 'error' && errors.push(`[error] ${m.text()}`));
await page.goto(url);
await page.waitForTimeout(+wait);
for (const k of keys.split(',').filter(Boolean)) {
  if (k.startsWith('wait')) await page.waitForTimeout(+k.slice(4));
  else if (k.startsWith('click:')) await page.click(k.slice(6));
  else await page.keyboard.press(k);
  await page.waitForTimeout(250);
}
await page.waitForTimeout(400);
await page.screenshot({ path: out });
console.log(errors.length ? errors.join('\n') : 'no console errors');
await browser.close();
