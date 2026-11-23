// Art review sheet: the story sprites (×4) and every portrait (×3), from the Vite dev server.
// Usage: node tools/artsheet.mjs [devUrl=http://127.0.0.1:4181/] [out=test-results/artsheet.png]
import { chromium } from 'playwright-core';
const [base = 'http://127.0.0.1:4181/', out = 'test-results/artsheet.png'] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await page.goto(`${base}?nosdk=1`, { timeout: 120000 });
await page.evaluate(async () => {
  const ch = await import('/src/art/characters.ts');
  const sheet = ch.buildCharacters();
  const wrap = document.createElement('div');
  wrap.id = 'sheet';
  wrap.style.cssText = 'position:fixed;inset:0;z-index:999;background:#2a2f45;padding:12px;display:flex;flex-wrap:wrap;gap:10px;align-content:flex-start;image-rendering:pixelated';
  for (const [name, [x, y, w, h]] of Object.entries(sheet.frames)) {
    const c = document.createElement('canvas');
    c.width = w * 4;
    c.height = h * 4;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.fillStyle = '#4f9a6a';
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(sheet.canvas, x, y, w, h, 0, 0, w * 4, h * 4);
    c.title = name;
    wrap.append(c);
  }
  const br = document.createElement('div');
  br.style.cssText = 'flex-basis:100%;height:0';
  wrap.append(br);
  for (const id of ['lyra', 'orren', 'archivist', 'knight', 'watcher', 'voice'])
    for (const m of ['neutral', 'smile', 'worried']) {
      if (m !== 'neutral' && !['lyra', 'orren', 'archivist'].includes(id)) continue;
      const im = document.createElement('img');
      im.src = ch.portraitUrl(id, m);
      im.style.cssText = 'width:144px;height:144px;background:#171b31;border:2px solid #d9a441';
      wrap.append(im);
    }
  document.body.append(wrap);
  await new Promise((r) => setTimeout(r, 300));
});
await page.locator('#sheet').screenshot({ path: out });
await browser.close();
console.log('wrote', out);
