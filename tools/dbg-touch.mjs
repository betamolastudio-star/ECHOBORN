// Debug probe for the Phase 5 touch "Strike" check: replays its steps and logs what the input
// layer and the player do around the tap. Usage: node tools/dbg-touch.mjs [baseUrl]
import { chromium } from 'playwright-core';

const base = process.argv[2] ?? 'http://127.0.0.1:4180/';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 800, height: 450 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, locale: 'en-US' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(`${base}?debug=1&nosdk=1&area=grove&at=17,21&echoes=ember,blink`, { timeout: 120000 });
await page.waitForFunction(() => window.__echoborn?.area?.id === 'grove' && !document.querySelector('.fade.on'), null, { timeout: 120000 });
await page.waitForTimeout(1200);
await page.touchscreen.tap(400, 225);
await page.waitForTimeout(300);
// instrument the input layer
await page.evaluate(() => {
  const inp = window.__echoborn.scene.s.input;
  window.__log = [];
  const press = inp.press.bind(inp);
  inp.press = (b) => {
    window.__log.push(`press ${b} enabled=${inp.enabled} t=${window.__echoborn.world.tick}`);
    press(b);
  };
  const consume = inp.consume.bind(inp);
  inp.consume = (aim) => {
    const s = consume(aim);
    if (s.attack || s.echo) window.__log.push(`consume attack=${s.attack} echo=${s.echo} t=${window.__echoborn.world.tick} state=${window.__echoborn.world.player.state}`);
    return s;
  };
});
const box = async (cls) => page.evaluate((c) => {
  const b = document.querySelector(`.tbtn.${c}`);
  const r = b.getBoundingClientRect();
  return [r.x + r.width / 2, r.y + r.height / 2];
}, cls);
const [ex, ey] = await box('echo');
await page.touchscreen.tap(ex, ey);
const card = await page.waitForSelector('.card button', { timeout: 3000 }).catch(() => null);
if (card) {
  const bb = await card.boundingBox();
  await page.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2);
}
await page.waitForTimeout(1500);
await page.evaluate(() => { const e = window.__echoborn; e.world.player.respawn(17 * 16 + 8, 21 * 16 + 8, e.world); });
await page.waitForTimeout(400);
// the stick drag, exactly as the Phase 5 test does it (real touch events through CDP)
const cdp = await ctx.newCDPSession(page);
const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
await touch('touchStart', 120, 330);
for (let i = 1; i <= 6; i++) {
  await touch('touchMove', 120 + i * 8, 330);
  await page.waitForTimeout(30);
}
await page.waitForTimeout(900);
await touch('touchEnd', 0, 0);
await page.waitForTimeout(200);
console.log('after stick', await page.evaluate(() => { const e = window.__echoborn; return { x: Math.round(e.world.player.x / 16), y: Math.round(e.world.player.y / 16), state: e.world.player.state, move: e.scene.s.input.touchMove, el: (() => { const b = document.querySelector('.tbtn.attack').getBoundingClientRect(); const el = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return `${el?.tagName}.${el?.className}`; })() }; }));
const [ax, ay] = await box('attack');
for (let round = 0; round < 2; round++) {
  await page.touchscreen.tap(ax, ay);
  for (let i = 0; i < 10; i++) {
    await page.waitForTimeout(150);
    const s = await page.evaluate(() => {
      const e = window.__echoborn;
      const p = e.world.player;
      return `t=${e.world.tick} state=${p.state} buf=${p.attackBuffer?.toFixed?.(2)} frozen=${p.frozen} enabled=${e.scene.s.input.enabled} cine=${e.scene.cinematic} paused=${e.scene.paused ?? '-'} modal=${!!document.querySelector('.veil')} menu=${e.scene.menuOpen}`;
    });
    console.log(round, s);
  }
}
console.log((await page.evaluate(() => window.__log)).join('\n'));
console.log('errors', errors);
await browser.close();
