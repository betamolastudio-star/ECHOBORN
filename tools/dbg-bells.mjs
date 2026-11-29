// Debug probe: plays scene:bells and samples the bells' swing and the '!' bubbles over time.
// Usage: node tools/dbg-bells.mjs [baseUrl]
import { chromium } from 'playwright-core';

const base = process.argv[2] ?? 'http://127.0.0.1:4180/';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 1216, height: 684 } });
await ctx.addInitScript(() => {
  if (sessionStorage.getItem('seeded')) return;
  sessionStorage.setItem('seeded', '1');
  localStorage.setItem('echoborn.save.v1', JSON.stringify({ v: 5, owned: ['ember', 'blink', 'mirror'], intro: true, completed: true, story: { refuge: true, seen: ['scene:prologue', 'scene:wake', 'scene:lyra', 'scene:orren', 'scene:lyra.refuge'], met: ['lyra', 'orren'], memories: [], choices: {} } }));
});
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(`${base}?debug=1&nosdk=1&area=refuge&at=25,29`, { timeout: 120000 });
await page.waitForFunction(() => window.__echoborn?.world && !document.querySelector('.fade.on'), null, { timeout: 120000 });
await page.waitForTimeout(1500);
await page.evaluate(() => void window.__echoborn.scene.playSecret('scene', 'scene:bells'));
const t0 = Date.now();
for (let i = 0; i < 14; i++) {
  await page.waitForTimeout(300);
  const s = await page.evaluate(() => {
    const sc = window.__echoborn.scene;
    const bells = window.__echoborn.world.props.filter((p) => p.sid?.startsWith('bell.')).map((p) => +p.litT.toFixed(2));
    const bubbles = sc.children.list.filter((o) => o.texture?.key === 'emotes').map((o) => `${Math.round(o.x)},${Math.round(o.y)},a${o.alpha.toFixed(2)},s${o.scale.toFixed(2)}`);
    return { cine: sc.cinematic, bells, bubbles, emotes: sc.textures.exists('emotes'), fps: Math.round(sc.game.loop.actualFps) };
  });
  console.log(((Date.now() - t0) / 1000).toFixed(1), JSON.stringify(s));
}
console.log('errors', errors);
await browser.close();
