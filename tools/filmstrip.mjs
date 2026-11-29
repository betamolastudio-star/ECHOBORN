// Plays a story scene or Echo Memory in the real game and grabs frames at a fixed interval.
// Usage: node tools/filmstrip.mjs <query> <sceneOrMemoryId> [frames=8] [everyMs=1500] [outDir]
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const [query, id, frames = '8', every = '1500', out = 'test-results/filmstrip'] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ALL = ['ember', 'blink', 'pulse', 'mirror', 'thorn', 'orbit', 'anchor', 'recall'];
const save = {
  v: 5, owned: ALL, slots: ['ember', 'pulse'], fusions: ['ember>pulse'], intro: true, completed: true, crossingDone: true,
  encounters: ['ember', 'meadow', 'hollow', 'rootbound', 'c:moths', 'c:court', 'c:warden', 'c:knight'], bosses: ['rootbound', 'knight'],
  puzzles: ['bramble', 'shrineGate', 'exitGate', 'c:roots', 'c:shortcut'], settings: { locale: 'en' },
  story: { refuge: true, archivist: false, ending: false, seen: ['scene:prologue', 'scene:wake', 'scene:lyra', 'scene:watcher.gap', 'scene:ruins', 'scene:knight', 'scene:watcher.bridge', 'scene:rain', 'scene:orren', 'scene:lyra.refuge', 'scene:archive.warning', 'scene:remembered'], met: ['lyra', 'orren', 'watcher'], memories: ['mem:grove.lanterns', 'mem:crossing.bridge'], choices: {} },
  world: { secrets: [], relics: [], flags: ['tree.lit', 'open:crossing.clockdoor', 'pond.held', 'span.held'], visits: {} },
};
const ctx = await browser.newContext({ viewport: { width: 1216, height: 684 } });
await ctx.addInitScript((s) => {
  if (sessionStorage.getItem('seeded')) return;
  sessionStorage.setItem('seeded', '1');
  localStorage.setItem('echoborn.save.v1', JSON.stringify(s));
}, save);
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(`${process.env.BASE ?? 'http://127.0.0.1:4181/'}?debug=1&nosdk=1&${query}`, { timeout: 120000 });
await page.waitForFunction(() => window.__echoborn?.world && !document.querySelector('.fade.on'), null, { timeout: 120000 });
await page.addStyleTag({ content: '.debug{display:none!important}' });
await page.waitForTimeout(1500);
const t0 = Date.now();
await page.evaluate((sid) => {
  const sc = window.__echoborn.scene;
  void sc.playSecret(sid.startsWith('mem:') ? 'memory' : 'scene', sid);
}, id);
for (let i = 0; i < Number(frames); i++) {
  await page.waitForTimeout(Number(every));
  await page.screenshot({ path: `${out}/${id.replace(/[:.]/g, '_')}_${String(i).padStart(2, '0')}.png` });
}
await page.waitForFunction(() => !window.__echoborn.scene.cinematic, null, { timeout: 120000 }).catch(() => {});
console.log(id, 'ended after', ((Date.now() - t0) / 1000).toFixed(1), 's; errors', errors.length, errors.slice(0, 3));
await browser.close();
