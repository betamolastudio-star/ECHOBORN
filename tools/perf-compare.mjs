// Frame rate and display-object counts at the same spots on two builds (same machine, same
// software renderer). Usage: node tools/perf-compare.mjs <urlA> <urlB> [seconds=6]
import { chromium } from 'playwright-core';

const [A = 'http://127.0.0.1:4182/', B = 'http://127.0.0.1:4180/', secs = '6'] = process.argv.slice(2);
const SPOTS = [
  ['grove waking clearing', 'area=grove&at=12,35'],
  ['grove meadow', 'area=grove&at=24,21'],
  ['crossing arrival plaza', 'area=crossing&at=32,45'],
  ['refuge plaza', 'area=refuge&at=25,24'],
];
const ALL = ['ember', 'blink', 'pulse', 'mirror', 'thorn', 'orbit', 'anchor', 'recall'];
const save = {
  v: 5, owned: ALL, slots: ['ember', 'pulse'], fusions: ['ember>pulse'], intro: true, completed: true, crossingDone: true,
  encounters: ['ember', 'meadow', 'hollow', 'rootbound', 'c:moths', 'c:court', 'c:warden', 'c:knight'], bosses: ['rootbound', 'knight'],
  puzzles: ['bramble', 'shrineGate', 'exitGate', 'c:roots', 'c:shortcut'], settings: { locale: 'en' },
  story: { refuge: true, seen: ['scene:prologue', 'scene:wake', 'scene:lyra', 'scene:watcher.gap', 'scene:ruins', 'scene:knight', 'scene:watcher.bridge', 'scene:rain', 'scene:orren', 'scene:lyra.refuge'], met: ['lyra', 'orren', 'watcher'], memories: [], choices: {} },
  world: { secrets: [], relics: [], flags: [], visits: {} },
};
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function measure(base, query) {
  const ctx = await browser.newContext({ viewport: { width: 1216, height: 684 } });
  await ctx.addInitScript((s) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('echoborn.save.v1', JSON.stringify(s));
  }, save);
  const page = await ctx.newPage();
  await page.goto(`${base}?debug=1&nosdk=1&${query}`, { timeout: 120000 });
  await page.waitForFunction(() => window.__echoborn?.world && !document.querySelector('.fade.on'), null, { timeout: 120000 });
  await page.waitForTimeout(3000);
  const r = await page.evaluate(async (ms) => {
    const sc = window.__echoborn.scene;
    let frames = 0;
    let worst = 0;
    let last = performance.now();
    const t0 = last;
    await new Promise((done) => {
      const tick = (now) => {
        frames++;
        worst = Math.max(worst, now - last);
        last = now;
        if (now - t0 < ms) requestAnimationFrame(tick);
        else done();
      };
      requestAnimationFrame(tick);
    });
    const vis = sc.children.list.filter((o) => o.visible).length;
    return { fps: (frames * 1000) / (performance.now() - t0), worst, objects: sc.children.list.length, visible: vis, props: window.__echoborn.world.props.length };
  }, Number(secs) * 1000);
  await ctx.close();
  return r;
}

for (const [name, q] of SPOTS) {
  const a = await measure(A, q);
  const b = await measure(B, q);
  console.log(`${name.padEnd(24)} | A fps ${a.fps.toFixed(1)} worst ${a.worst.toFixed(0)}ms objs ${a.objects} vis ${a.visible} props ${a.props} | B fps ${b.fps.toFixed(1)} worst ${b.worst.toFixed(0)}ms objs ${b.objects} vis ${b.visible} props ${b.props}`);
}
await browser.close();
