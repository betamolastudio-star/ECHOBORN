// Screenshots the production build at CrazyGames reference sizes, incl. touch.
import { chromium } from 'playwright-core';
const [base, out] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const sizes = [
  { name: 'iframe-821x462', width: 821, height: 462 },
  { name: 'desktop-1920x1080', width: 1920, height: 1080 },
  { name: 'mobile-800x450', width: 800, height: 450, touch: true },
];
for (const s of sizes) {
  const ctx = await browser.newContext({ viewport: { width: s.width, height: s.height }, hasTouch: !!s.touch, isMobile: !!s.touch, deviceScaleFactor: s.touch ? 2 : 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`${base}?debug=1&nosdk=1&echoes=ember,blink`);
  await page.waitForFunction(() => window.__echoborn?.world, null, { timeout: 20000 });
  if (s.touch) await page.touchscreen.tap(s.width * 0.3, s.height * 0.5);
  await page.waitForTimeout(2800);
  await page.screenshot({ path: `${out}/${s.name}.png` });
  const info = await page.evaluate(() => ({ zoom: window.__echoborn.scene.game.scale.zoom, w: window.__echoborn.scene.game.scale.width, h: window.__echoborn.scene.game.scale.height, renderer: window.__echoborn.scene.game.renderer.type === 2 ? 'webgl' : 'canvas' }));
  console.log(s.name, JSON.stringify(info), errors.length ? errors : 'no errors');
  await ctx.close();
}
await browser.close();
