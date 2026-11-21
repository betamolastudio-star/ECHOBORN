// Probe: completes an expedition in the real build by visiting every room and defeating
// its enemies through the debug handle (not a skill test: it checks that the run can
// always be finished: rooms, fork, altar, finale, portal, results, rewards, return).
// Usage: node tools/dbg-run.mjs <baseUrl> <mode> <seed>
import { chromium } from 'playwright-core';
const [base = 'http://127.0.0.1:4173/', mode = 'hunt', seed = '7'] = process.argv.slice(2);
const T0 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - T0) / 1000).toFixed(0)}s]`, ...a);
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1216, height: 684 } });
page.on('pageerror', (e) => log('PAGEERROR', e.message));
await page.goto(`${base}?debug=1&nosdk=1&area=expedition&mode=${mode}&seed=${seed}&echoes=ember,blink,pulse,mirror,orbit,anchor,recall`);
await page.waitForFunction(() => window.__echoborn?.world, null, { timeout: 30000 });
await page.waitForTimeout(2000);
const ev = (fn, a) => page.evaluate(fn, a);
const rooms = await ev(() => window.__echoborn.area.layout.rooms.map((r) => ({ i: r.index, role: r.role, x0: r.x0, y0: r.y0 })));
const order = ['zone1', 'forkSafe', 'special', 'reward', 'zone2', 'finale'];
for (const role of order) {
  const r = rooms.find((q) => q.role === role);
  await ev(([x, y]) => window.__echoborn.world.player.respawn(x, y, window.__echoborn.world), [(r.x0 + 9.5) * 16, (r.y0 + 8) * 16]);
  await page.waitForTimeout(1200);
  for (let k = 0; k < 40; k++) {
    const st = await ev((i) => {
      const a = window.__echoborn.area;
      const e = a.encounters.find((q) => q.def.id === `x:${i}`);
      for (const en of window.__echoborn.world.enemies) if (en.active && !en.dead && !en.passive) en.die(window.__echoborn.world);
      return e ? e.state : 'none';
    }, r.i);
    if (st === 'done' || st === 'none') break;
    await page.waitForTimeout(700);
  }
  // close any card (fusion discoveries...)
  while (await ev(() => !!document.querySelector('.veil'))) {
    await page.click('.veil .btn');
    await page.waitForTimeout(300);
  }
  if (role === 'reward') {
    const a = await ev(() => { const p = window.__echoborn.world.props.find((q) => q.kind === 'altar' && q.variant === 'mods'); return [p.x, p.y]; });
    await ev(([x, y]) => window.__echoborn.world.player.respawn(x, y + 14, window.__echoborn.world), a);
    await page.waitForTimeout(400);
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(800);
    log('altar card:', await ev(() => document.querySelector('.veil')?.innerText.slice(0, 50).replace(/\s+/g, ' ')));
    await page.click('.veil .chart .btn');
    await page.waitForTimeout(400);
    log('mods:', await ev(() => [...window.__echoborn.world.player.mods]));
  }
  if (role === 'finale' && mode === 'lost') {
    await ev((i) => {
      const w = window.__echoborn.world;
      const socks = w.props.filter((p) => p.kind === 'residueSocket' && p.group === `vault:${i}`);
      for (const s of socks) w.onResidue('cinder', s.x, s.y);
      for (const e of w.effects) if (e.kind === 'residue') e.fix(w);
    }, r.i);
    await page.waitForTimeout(1500);
    log('vault solved:', await ev((i) => window.__echoborn.world.props.some((p) => p.kind === 'residueLock' && p.group === `vault:${i}` && p.solved), r.i));
  }
  log(role, 'done', await ev(() => window.__echoborn.world.objective?.text));
}
const portal = await ev(() => { const p = window.__echoborn.world.props.find((q) => q.kind === 'portal'); return p ? [p.x, p.y, p.open] : null; });
log('portal', JSON.stringify(portal));
if (portal?.[2]) await ev(([x, y]) => window.__echoborn.world.player.respawn(x, y, window.__echoborn.world), portal);
await page.waitForTimeout(2500);
log('results:', await ev(() => document.querySelector('.veil')?.innerText.replace(/\s+/g, ' ').slice(0, 300)));
log('save:', JSON.stringify(await ev(() => ({ shards: window.__echoborn.save.shards, keys: window.__echoborn.save.keys, runs: window.__echoborn.save.runs.completed }))));
await page.screenshot({ path: `test-results/p4/run-${mode}-results.png` });
await browser.close();
