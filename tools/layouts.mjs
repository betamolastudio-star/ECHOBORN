// Screenshots the production build at CrazyGames reference sizes, incl. touch.
import { chromium } from 'playwright-core';
const [base, out] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
// the six sizes of the Phase 5 brief; the small ones are checked with touch controls on
const sizes = [
  { name: 'iframe-821x462', width: 821, height: 462 },
  { name: 'iframe-907x510', width: 907, height: 510 },
  { name: 'desktop-1216x684', width: 1216, height: 684 },
  { name: 'desktop-1920x1080', width: 1920, height: 1080 },
  { name: 'mobile-800x450', width: 800, height: 450, touch: true },
  { name: 'mobile-1080x607', width: 1080, height: 607, touch: true },
];
const area = process.argv[4] ?? 'grove';
for (const s of sizes) {
  const ctx = await browser.newContext({ viewport: { width: s.width, height: s.height }, hasTouch: !!s.touch, isMobile: !!s.touch, deviceScaleFactor: s.touch ? 2 : 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`${base}?debug=1&nosdk=1&lang=en&area=${area}&echoes=ember,blink,pulse,mirror,orbit,anchor,recall`);
  await page.waitForFunction(() => window.__echoborn?.world, null, { timeout: 20000 });
  if (s.touch) await page.touchscreen.tap(s.width * 0.3, s.height * 0.5);
  await page.waitForTimeout(2800);
  await page.addStyleTag({ content: '.debug{display:none!important}' });
  await page.screenshot({ path: `${out}/${area}-${s.name}.png` });
  const info = await page.evaluate(() => ({ zoom: window.__echoborn.scene.game.scale.zoom, w: window.__echoborn.scene.game.scale.width, h: window.__echoborn.scene.game.scale.height, renderer: window.__echoborn.scene.game.renderer.type === 2 ? 'webgl' : 'canvas' }));
  console.log(s.name, JSON.stringify(info), errors.length ? errors : 'no errors');
  await ctx.close();
}
await browser.close();
