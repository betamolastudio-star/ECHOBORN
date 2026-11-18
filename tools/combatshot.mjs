// Captures frames during a real fight in the hollow to review effects and telegraphs.
// Usage: node tools/combatshot.mjs <baseUrl> <outDir>
import { chromium } from 'playwright-core';

const [base, out] = process.argv.slice(2);
const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1216, height: 684 } });
await page.goto(`${base}?debug=1&nosdk=1&echoes=ember,pulse&at=40,22`);
await page.waitForFunction(() => window.__echoborn?.world, null, { timeout: 20000 });
await page.waitForTimeout(800);
for (const el of await page.$$('.veil .btn')) await el.click().catch(() => {});
await page.keyboard.down('KeyD');
await page.waitForTimeout(500);
await page.keyboard.up('KeyD');
await page.waitForTimeout(1600);

const st = () =>
  page.evaluate(() => {
    const w = window.__echoborn.world;
    const c = window.__echoborn.scene.cameras.main;
    const e = w.enemies.find((x) => x.active && !x.dead);
    return { e: e && { x: e.x, y: e.y, tele: e.tele }, cam: { x: c.worldView.x, y: c.worldView.y, z: window.__echoborn.scene.game.scale.zoom } };
  });

let n = 0;
for (let i = 0; i < 60 && n < 4; i++) {
  const s = await st();
  if (!s.e) {
    await page.waitForTimeout(200);
    continue;
  }
  await page.mouse.move((s.e.x - s.cam.x) * s.cam.z, (s.e.y - s.cam.y) * s.cam.z);
  if (s.e.tele && n < 2) {
    await page.screenshot({ path: `${out}/combat-${n++}-tele.png` });
    await page.waitForTimeout(900);
    continue;
  }
  if (i % 6 === 3) {
    await page.mouse.down({ button: 'right' });
    await page.mouse.up({ button: 'right' });
    await page.waitForTimeout(240);
    await page.screenshot({ path: `${out}/combat-${n++}-cast.png` });
  } else {
    await page.mouse.down();
    await page.mouse.up();
  }
  await page.waitForTimeout(160);
}
console.log('captured', n);
await browser.close();
