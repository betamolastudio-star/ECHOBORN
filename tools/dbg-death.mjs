// Debug: die in the Grove on a new game and watch the respawn step by step.
import { chromium } from 'playwright-core';
const [base = 'http://127.0.0.1:4181/'] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 1216, height: 684 } })).newPage();
page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && !m.text().includes('GL Driver') && console.log('console', m.type(), m.text()));
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto(`${base}?debug=1&nosdk=1&area=grove&at=17,21&echoes=ember`);
await page.waitForFunction(() => window.__echoborn?.world, null, { timeout: 120000 });
await page.waitForTimeout(800);
const st = () => page.evaluate(() => {
  const e = window.__echoborn;
  const sc = e.scene;
  const p = e.world.player;
  return { state: p.state, hp: p.hp, dying: sc.dying, cine: sc.cinematic, beats: sc.beatsPending, frozen: p.frozen, modal: sc.s.ui.modal, fade: !!document.querySelector('.fade.on'), tick: e.world.tick, timeEvents: sc.time._active?.length ?? sc.time.getAllEvents?.().length, paused: sc.paused, deaths: e.save.stats.deaths, intro: sc.introT };
});
console.log('before', JSON.stringify(await st()));
await page.evaluate(() => { const p = window.__echoborn.world.player; p.iframes = 0; p.receiveHit(window.__echoborn.world, { dmg: 99, team: 'enemy', sx: p.x + 10, sy: p.y, knock: 0 }); });
for (let i = 0; i < 10; i++) {
  await page.waitForTimeout(1200);
  console.log(i, JSON.stringify(await st()));
}
await browser.close();
