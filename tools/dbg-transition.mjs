// Debug: walk out of the Grove's north exit and watch the area change step by step.
import { chromium } from 'playwright-core';
const [base = 'http://127.0.0.1:4181/'] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 1216, height: 684 } });
const ALL = ['ember', 'blink', 'pulse', 'mirror', 'thorn', 'orbit', 'anchor', 'recall'];
const save = { v: 5, owned: ALL, slots: ['ember', 'pulse'], fusions: ['ember>pulse'], intro: true, completed: true, crossingDone: true, encounters: ['ember', 'meadow', 'hollow', 'rootbound', 'c:moths', 'c:court', 'c:warden', 'c:knight'], bosses: ['rootbound', 'knight'], puzzles: ['bramble', 'shrineGate', 'exitGate', 'c:roots', 'c:shortcut'], settings: { locale: 'en' }, story: { refuge: true, seen: ['scene:prologue', 'scene:wake', 'scene:lyra', 'scene:watcher.gap', 'scene:ruins', 'scene:knight', 'scene:watcher.bridge', 'scene:rain', 'scene:orren', 'scene:lyra.refuge'], met: ['lyra', 'orren', 'watcher'], memories: [], choices: {} }, world: { secrets: [], relics: [], flags: [], visits: {} } };
await ctx.addInitScript((s) => {
  if (sessionStorage.getItem('seeded')) return;
  sessionStorage.setItem('seeded', '1');
  localStorage.setItem('echoborn.save.v1', JSON.stringify(s));
}, save);
const page = await ctx.newPage();
page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && !m.text().includes('GL Driver') && console.log('console', m.type(), m.text()));
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto(`${base}?debug=1&nosdk=1&area=grove&at=44,3`);
await page.waitForFunction(() => window.__echoborn?.world, null, { timeout: 120000 });
await page.waitForTimeout(1500);
const st = () => page.evaluate(() => {
  const e = window.__echoborn;
  const p = e.world.player;
  const ex = e.world.props.find((q) => q.kind === 'areaExit');
  return { area: e.area.id, p: [(p.x / 16).toFixed(2), (p.y / 16).toFixed(2)], leaving: e.scene.leaving, cine: e.scene.cinematic, fade: !!document.querySelector('.fade.on'), exit: ex ? { x: ex.x, y: ex.y, hw: ex.hw, hh: ex.hh, armed: ex.armed, fired: ex.fired } : null, gates: e.world.props.filter((q) => q.kind === 'gate' && q.y < 40).map((g) => `${g.group}:${g.open}`) };
});
console.log('start', JSON.stringify(await st()));
await page.keyboard.down('KeyW');
for (let i = 0; i < 8; i++) {
  await page.waitForTimeout(700);
  console.log(i, JSON.stringify(await st()));
}
await page.keyboard.up('KeyW');
for (let i = 0; i < 6; i++) {
  await page.waitForTimeout(1500);
  console.log('after', i, JSON.stringify(await st().catch((e) => ({ err: e.message }))));
}
await browser.close();
