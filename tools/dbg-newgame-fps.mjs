// Frame rate of a brand-new game in the Grove (no save), on one or more builds.
import { chromium } from 'playwright-core';
const urls = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const base of urls) {
  const page = await (await browser.newContext({ viewport: { width: 1216, height: 684 } })).newPage();
  await page.goto(`${base}?debug=1&nosdk=1&area=grove&at=17,21&echoes=ember`, { timeout: 120000 });
  await page.waitForFunction(() => window.__echoborn?.world, null, { timeout: 120000 });
  await page.waitForTimeout(2500);
  const r = await page.evaluate(async () => {
    const e = window.__echoborn;
    const t0 = performance.now();
    const k0 = e.world.tick;
    let frames = 0;
    await new Promise((done) => {
      const f = () => {
        frames++;
        if (performance.now() - t0 < 5000) requestAnimationFrame(f);
        else done();
      };
      requestAnimationFrame(f);
    });
    const dt = (performance.now() - t0) / 1000;
    return { fps: +(frames / dt).toFixed(1), ticksPerSec: +((e.world.tick - k0) / dt).toFixed(1), props: e.world.props.length, enemies: e.world.enemies.length, effects: e.world.effects.length, objects: e.scene.children.list.length, transients: e.scene.view.transients?.length };
  });
  console.log(base, JSON.stringify(r));
  await page.context().close();
}
await browser.close();
