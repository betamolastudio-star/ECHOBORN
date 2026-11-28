// Debug: the hollow tree entrance and the lantern memory, step by step.
import { chromium } from 'playwright-core';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 1216, height: 684 } });
const save = { v: 5, owned: ['ember', 'blink', 'pulse', 'mirror'], slots: ['ember', 'pulse'], intro: true, completed: true, encounters: ['ember', 'meadow', 'hollow'], puzzles: ['bramble'], settings: { locale: 'en' }, story: { refuge: false, seen: ['scene:prologue', 'scene:wake', 'scene:lyra', 'scene:watcher.gap', 'scene:rain'], met: ['lyra'], memories: [], choices: {} }, world: { secrets: [], relics: [], flags: [], visits: {} } };
await ctx.addInitScript((s) => {
  if (sessionStorage.getItem('seeded')) return;
  sessionStorage.setItem('seeded', '1');
  localStorage.setItem('echoborn.save.v1', JSON.stringify(s));
}, save);
const page = await ctx.newPage();
page.on('console', (m) => console.log('console', m.type(), m.text()));
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto('http://127.0.0.1:4181/?debug=1&nosdk=1&area=grove&at=12,34');
await page.waitForFunction(() => window.__echoborn?.world, null, { timeout: 120000 });
await page.waitForTimeout(1500);
const probe = () => page.evaluate(() => {
  const w = window.__echoborn.world;
  const p = w.player;
  const free = (tx, ty) => w.isFree(tx * 16 + 8, ty * 16 + 8, p.r);
  return { p: [(p.x / 16).toFixed(2), (p.y / 16).toFixed(2)], r: p.r, free33: free(12, 33), free32: free(12, 32), free31: free(12, 31), chars: [w.map.charAt(12, 33), w.map.charAt(12, 32), w.map.charAt(12, 31)], solids: w.props.filter((q) => q.solid && Math.abs(q.x - 200) < 30 && Math.abs(q.y - 520) < 40).map((q) => `${q.kind}@${(q.x / 16).toFixed(1)},${(q.y / 16).toFixed(1)} ${q.hw}x${q.hh}`) };
});
console.log('start', JSON.stringify(await probe()));
await page.keyboard.down('KeyW');
await page.waitForTimeout(1500);
await page.keyboard.up('KeyW');
console.log('after W', JSON.stringify(await probe()));
// lantern
await page.evaluate(() => window.__echoborn.world.player.respawn(12 * 16 + 8, 30 * 16 + 8, window.__echoborn.world));
await page.waitForTimeout(300);
const L = await page.evaluate(() => { const l = window.__echoborn.world.props.find((p) => p.sid === 'grove.lantern'); return { x: l.x, y: l.y, solid: l.solid }; });
console.log('lantern', JSON.stringify(L));
const st = () => page.evaluate(() => ({ cine: window.__echoborn.scene.cinematic, busy: window.__echoborn.scene.director.busy, running: window.__echoborn.scene.director.running, modal: window.__echoborn.scene.s.ui.modal, menu: window.__echoborn.scene.menuOpen, pend: window.__echoborn.scene.pendingScenes.length, beats: window.__echoborn.scene.beatsPending, flags: window.__echoborn.save.world.flags.slice(), mem: window.__echoborn.save.story.memories.slice(), talk: !!document.querySelector('.story-talk'), sub: document.querySelector('.story-sub')?.textContent ?? '' }));
await page.evaluate(() => window.__echoborn.scene.runSecretActions(window.__echoborn.scene.secrets.handle({ kind: 'echo', id: 'grove.lantern', tag: 'fire' })));
for (let i = 0; i < 12; i++) {
  await page.waitForTimeout(1500);
  console.log(i, JSON.stringify(await st()));
}
await browser.close();
