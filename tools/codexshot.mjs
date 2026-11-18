// Codex at the small CrazyGames iframe sizes. node tools/codexshot.mjs <baseUrl> <outDir>
import { chromium } from 'playwright-core';
const [base, out] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [w, h, n, touch] of [
  [821, 462, 'codex-821', false],
  [800, 450, 'codex-800-touch', true],
  [932, 430, 'codex-932-touch', true],
]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch });
  const p = await ctx.newPage();
  await p.goto(`${base}?debug=1&nosdk=1&area=crossing&at=32,30&echoes=ember,blink,pulse,mirror,thorn,anchor,orbit,recall`);
  await p.waitForFunction(() => window.__echoborn?.world, null, { timeout: 20000 });
  await p.waitForTimeout(800);
  for (const x of await p.$$('.veil .btn')) await x.click().catch(() => {});
  if (touch) {
    await p.touchscreen.tap(w * 0.3, h * 0.5);
    await p.waitForTimeout(200);
    await p.tap('.corner .icon-btn');
  } else await p.keyboard.press('Tab');
  await p.waitForTimeout(500);
  // tap a matrix cell to equip a pair (works without hover)
  const cells = await p.$$('.matrix .cell.untried');
  if (cells[10]) await (touch ? cells[10].tap() : cells[10].click());
  await p.waitForTimeout(200);
  await p.screenshot({ path: `${out}/${n}.png` });
  const slots = await p.evaluate(() => window.__echoborn.world.player.slots);
  console.log(n, 'slots after tapping a cell:', slots.join('>'));
  await ctx.close();
}
await b.close();
