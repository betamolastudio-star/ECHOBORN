import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: { width: 1216, height: 684 }, locale: 'en-US' });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await page.goto('http://127.0.0.1:4180/?debug=1&nosdk=1&area=grove&at=44,10&echoes=ember,blink,pulse');
await page.waitForFunction(() => window.__echoborn?.world, null, { timeout: 30000 });
await page.waitForTimeout(2000);
const info = () => page.evaluate(() => {
  const w = window.__echoborn.world;
  const t = w.player.interactTarget(w);
  const sh = w.props.find((p) => p.kind === 'shrine');
  return { p: [Math.round(w.player.x), Math.round(w.player.y)], target: t?.kind ?? null, shrine: sh ? [sh.x, sh.y, sh.interactable, sh.spent] : null, owned: [...w.player.owned], gates: w.props.filter((p) => p.kind === 'gate').map((g) => `${g.group}:${g.open}`).join(' ') };
});
console.log(JSON.stringify(await info()));
for (let i = 0; i < 6; i++) { await page.keyboard.down('KeyW'); await page.waitForTimeout(150); await page.keyboard.up('KeyW'); }
console.log(JSON.stringify(await info()));
await page.keyboard.press('KeyE');
await page.waitForTimeout(1500);
console.log(JSON.stringify(await info()), await page.evaluate(() => document.querySelector('.veil')?.innerText.slice(0, 60)));
await b.close();
