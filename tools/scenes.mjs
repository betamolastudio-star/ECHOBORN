// Visual review: captures key Phase 3 situations with real input.
// Usage: node tools/scenes.mjs <baseUrl> <outDir>
import { chromium } from 'playwright-core';

const [base, out] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const all = 'ember,blink,pulse,mirror,thorn,anchor,orbit,recall';
const errors = [];

async function open(query, w = 1216, h = 684) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`${base}?debug=1&nosdk=1&${query}`);
  await page.waitForFunction(() => window.__echoborn?.world, null, { timeout: 20000 });
  await page.waitForTimeout(600);
  for (const b of await page.$$('.veil .btn')) await b.click().catch(() => {});
  return page;
}
const toScreen = (page, x, y) =>
  page.evaluate(([x, y]) => {
    const c = window.__echoborn.scene.cameras.main;
    const z = window.__echoborn.scene.game.scale.zoom;
    return { x: (x - c.worldView.x) * z, y: (y - c.worldView.y) * z };
  }, [x, y]);
const T = (t) => t * 16 + 8;

// 1. Rootbound fight
{
  const page = await open(`area=grove&at=66,38&echoes=${all}`);
  await page.evaluate(() => {
    const p = window.__echoborn.world.player;
    p.slots = ['ember', 'pulse'];
  });
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(300);
  await page.keyboard.up('KeyW');
  await page.waitForTimeout(4200);
  await page.screenshot({ path: `${out}/p3-rootbound.png` });
  await page.close();
}
// 2. Knight fight
{
  const page = await open(`area=crossing&at=24,6&echoes=${all}`);
  await page.waitForTimeout(3500);
  const s = await toScreen(page, T(19), T(6));
  await page.mouse.move(s.x, s.y);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${out}/p3-knight.png` });
  await page.close();
}
// 3. Drift span + anchor chain
{
  const page = await open(`area=crossing&at=42,19&echoes=${all}`);
  await page.evaluate(() => {
    const a = window.__echoborn.area;
    for (const e of a.encounters) if (e.def.id === 'c:court' || e.def.id === 'c:moths') e.state = 'done';
    window.__echoborn.world.player.slots = ['anchor', 'orbit'];
  });
  await page.waitForTimeout(800);
  const span = await page.evaluate(() => {
    const s = window.__echoborn.world.props.find((p) => p.kind === 'driftSpan');
    return { x: s.x, y: s.alignedY };
  });
  for (let i = 0; i < 80; i++) {
    const d = await page.evaluate(() => {
      const s = window.__echoborn.world.props.find((p) => p.kind === 'driftSpan');
      return Math.abs(s.y - s.alignedY);
    });
    if (d < 4) break;
    await page.waitForTimeout(50);
  }
  const s = await toScreen(page, span.x, span.y);
  await page.mouse.move(s.x, s.y);
  await page.mouse.down({ button: 'right' });
  await page.mouse.up({ button: 'right' });
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${out}/p3-anchor.png` });
  await page.close();
}
// 4. Codex with the matrix
{
  const page = await open(`area=crossing&at=32,30&echoes=${all}`);
  await page.evaluate(() => {
    const s = window.__echoborn.save;
    s.fusions.push('thorn>blink', 'anchor>orbit', 'recall>ember', 'ember>pulse', 'orbit>anchor');
  });
  await page.keyboard.press('Tab');
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/p3-codex.png` });
  await page.close();
}
// 5. Codex on a small iframe
{
  const page = await open(`area=crossing&at=32,30&echoes=${all}`, 821, 462);
  await page.keyboard.press('Tab');
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/p3-codex-small.png` });
  await page.close();
}
console.log(errors.length ? errors.join('\n') : 'no console errors');
await browser.close();
