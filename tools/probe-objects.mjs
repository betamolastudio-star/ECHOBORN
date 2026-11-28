// Lists the display objects drawn around a world point (debug aid for layering).
// Usage: node tools/probe-objects.mjs <query> <x> <y> [r]
import { chromium } from 'playwright-core';
const [query = 'area=grove&at=12,35', x = '262', y = '436', r = '40'] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 1216, height: 684 } })).newPage();
await page.goto(`http://127.0.0.1:4181/?debug=1&nosdk=1&${query}`);
await page.waitForFunction(() => window.__echoborn?.world, null, { timeout: 120000 });
await page.waitForTimeout(1500);
const list = await page.evaluate(([x, y, r]) => {
  const sc = window.__echoborn.scene;
  const cam = sc.cameras.main;
  const out = [`zoom ${cam.zoom} game ${sc.scale.zoom} view ${JSON.stringify(cam.worldView)}`];
  for (const o of sc.children.list) {
    if (!o.texture || !o.visible) continue;
    const b = o.getBounds();
    if (b.right < x - r || b.left > x + r || b.bottom < y - r || b.top > y + r) continue;
    out.push(`${o.texture.key}:${o.frame.name} depth=${Math.round(o.depth)} at ${Math.round(o.x)},${Math.round(o.y)} a=${o.alpha.toFixed(2)}`);
  }
  return out;
}, [Number(x), Number(y), Number(r)]);
console.log(list.join('\n'));
await browser.close();
