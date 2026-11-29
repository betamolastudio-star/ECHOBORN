// Phase 7 visual check: screenshots of every new place (and optional actions) on a prepared save.
// Usage: node tools/secretshot.mjs [baseUrl] [outDir] [filter] [--it]
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const [base = 'http://127.0.0.1:4181/', out = 'test-results/secrets', filter = ''] = args;
const lang = process.argv.includes('--it') ? 'it' : 'en';
const small = process.argv.includes('--small');
fs.mkdirSync(out, { recursive: true });
const T0 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - T0) / 1000).toFixed(0)}s]`, ...a);
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];

const ALL = ['ember', 'blink', 'pulse', 'mirror', 'thorn', 'orbit', 'anchor', 'recall'];
export const baseSave = (extra = {}) => ({
  v: 5,
  owned: ALL,
  slots: ['ember', 'pulse'],
  intro: true,
  completed: true,
  crossingDone: true,
  encounters: ['ember', 'meadow', 'hollow', 'rootbound', 'c:moths', 'c:court', 'c:warden', 'c:knight'],
  bosses: ['rootbound', 'knight'],
  puzzles: ['bramble', 'shrineGate', 'exitGate', 'c:roots', 'c:shortcut'],
  settings: { locale: lang },
  ...extra,
  story: { refuge: true, archivist: false, ending: false, seen: ['scene:prologue', 'scene:wake', 'scene:lyra', 'scene:watcher.gap', 'scene:ruins', 'scene:knight', 'scene:watcher.bridge', 'scene:rain', 'scene:orren', 'talk:lyra.hollow'], met: ['lyra', 'orren', 'watcher'], memories: [], choices: {}, ...(extra.story ?? {}) },
  world: { secrets: [], relics: [], flags: [], visits: {}, ...(extra.world ?? {}) },
});

async function open(query, save) {
  const ctx = await browser.newContext({ viewport: small ? { width: 800, height: 450 } : { width: 1216, height: 684 }, locale: lang === 'it' ? 'it-IT' : 'en-US' });
  await ctx.addInitScript((s) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('echoborn.save.v1', JSON.stringify(s));
  }, save);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`${base}?debug=1&nosdk=1&${query}`, { timeout: 120000 });
  await page.waitForFunction(() => window.__echoborn?.world && !document.querySelector('.fade.on'), null, { timeout: 120000 });
  await page.addStyleTag({ content: '.debug{display:none!important}' });
  await page.waitForTimeout(1200);
  return { ctx, page };
}

const SHOTS = [
  { name: 'grove-tree-outside', q: 'area=grove&at=12,35' },
  { name: 'grove-tree-inside', q: 'area=grove&at=13,30', save: { world: { flags: ['tree.lit', 'lit:grove.lantern', 'tree.memory'] } } },
  { name: 'grove-roots', q: 'area=grove&at=7,40' },
  { name: 'grove-glade', q: 'area=grove&at=7,8', save: { world: { flags: ['wisp.glade'] } } },
  { name: 'grove-wisp', q: 'area=grove&at=7,20' },
  { name: 'grove-mushrooms', q: 'area=grove&at=24,35' },
  { name: 'grove-pond', q: 'area=grove&at=43,34', wait: 5200 },
  { name: 'grove-pond-held', q: 'area=grove&at=38,34', save: { world: { flags: ['pond.held'] } } },
  { name: 'grove-camp', q: 'area=grove&at=58,21' },
  { name: 'grove-stones', q: 'area=grove&at=33,8', wait: 2600 },
  { name: 'grove-stones-cell', q: 'area=grove&at=27,5', save: { world: { flags: ['open:grove.slab'] } } },
  { name: 'grove-guardian', q: 'area=grove&at=67,39' },
  { name: 'grove-workshop', q: 'area=grove&at=64,9' },
  { name: 'grove-deadend', q: 'area=grove&at=55,8' },
  { name: 'crossing-clock', q: 'area=crossing&at=19,46' },
  { name: 'crossing-clockroom', q: 'area=crossing&at=12,45', save: { world: { flags: ['open:crossing.clockdoor'] } } },
  { name: 'crossing-dinner', q: 'area=crossing&at=44,46' },
  { name: 'crossing-orbit', q: 'area=crossing&at=36,31' },
  { name: 'crossing-armor', q: 'area=crossing&at=27,18' },
  { name: 'crossing-braziers', q: 'area=crossing&at=55,5' },
  { name: 'crossing-bridge', q: 'area=crossing&at=52,33' },
  { name: 'crossing-viewpoint', q: 'area=crossing&at=55,41', save: { world: { flags: ['span.held'] }, story: { seen: ['scene:prologue', 'scene:wake', 'scene:ruins', 'scene:watcher.returns'] } } },
  { name: 'crossing-garden', q: 'area=crossing&at=5,31' },
  { name: 'refuge-house-empty', q: 'area=refuge&at=6,9' },
  { name: 'refuge-house-full', q: 'area=refuge&at=6,9', save: { story: { memories: ['mem:grove.lanterns', 'mem:grove.names', 'mem:crossing.bell', 'mem:crossing.chorus', 'mem:crossing.bridge', 'mem:refuge.first', 'mem:grove.waiting', 'mem:crossing.dinner'] }, world: { flags: ['house.full'] } } },
  { name: 'refuge-seal', q: 'area=refuge&at=45,6' },
  { name: 'refuge-chamber', q: 'area=refuge&at=54,8', save: { world: { flags: ['open:refuge.seal', 'clue.symbol', 'clue.score', 'clue.singer'] } } },
  { name: 'refuge-organ', q: 'area=refuge&at=15,23' },
  { name: 'refuge-forge', q: 'area=refuge&at=10,16' },
  { name: 'refuge-islet', q: 'area=refuge&at=42,29' },
  // second wave: five more secrets and the anomalies that quiet down after a boss
  { name: 'grove-stilled-loose', q: 'area=grove&at=14,37', wait: 1600, save: { bosses: ['knight'] } },
  { name: 'grove-stilled-calm', q: 'area=grove&at=14,37' },
  { name: 'grove-hideout', q: 'area=grove&at=14,42', wait: 4200 },
  { name: 'crossing-letter', q: 'area=crossing&at=23,10', wait: 4200 },
  { name: 'crossing-letter-whole', q: 'area=crossing&at=23,10', save: { world: { flags: ['letter.whole'] } } },
  { name: 'crossing-chorus', q: 'area=crossing&at=55,18', wait: 2600 },
  { name: 'crossing-chorus-mirror', q: 'area=crossing&at=55,18', wait: 2600, save: { slots: ['mirror', 'pulse'] } },
  { name: 'crossing-door-loose', q: 'area=crossing&at=27,29', wait: 1600, save: { bosses: ['rootbound'], encounters: ['ember', 'meadow', 'hollow', 'rootbound', 'c:moths', 'c:court', 'c:warden'] } },
  { name: 'crossing-door-calm', q: 'area=crossing&at=27,29', wait: 1600 },
  { name: 'refuge-bells', q: 'area=refuge&at=25,29' },
  { name: 'refuge-bells-rung', q: 'area=refuge&at=25,29', save: { world: { flags: ['bells.rung', 'lit:bell.a', 'lit:bell.b'] } } },
  { name: 'refuge-well-awake', q: 'area=refuge&at=19,28', save: { world: { flags: ['well.awake'] } } },
  { name: 'refuge-letter-kept', q: 'area=refuge&at=29,23', save: { story: { seen: ['scene:prologue', 'scene:wake', 'scene:lyra', 'scene:orren', 'scene:lyra.refuge', 'talk:lyra.sec.letter'] } } },
];

for (const s of SHOTS) {
  if (filter && !s.name.includes(filter)) continue;
  const { ctx, page } = await open(s.q, baseSave(s.save));
  await page.waitForTimeout(s.wait ?? 600);
  await page.screenshot({ path: `${out}/${s.name}.png` });
  log('shot', s.name);
  await ctx.close();
}
log('errors', errors.length, JSON.stringify(errors.slice(0, 10)));
await browser.close();
