// End-to-end playthrough bot for Whispering Grove.
// Usage: node tools/e2e.mjs [baseUrl] [outDir] [width] [height]
// Drives real keyboard/mouse input; reads state through the debug hook (?debug=1).
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const base = process.argv[2] ?? 'http://127.0.0.1:5173/';
const out = process.argv[3] ?? 'test-results';
const W = +(process.argv[4] ?? 1216);
const H = +(process.argv[5] ?? 684);
fs.mkdirSync(out, { recursive: true });

const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: { width: W, height: H } });
const errors = [];
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));

const log = (...a) => console.log(`[${((Date.now() - T0) / 1000).toFixed(1)}s]`, ...a);
const T0 = Date.now();
await page.goto(`${base}?debug=1&nosdk=1`);
await page.waitForFunction(() => window.__echoborn?.world, null, { timeout: 20000 });
log('game ready');

const shot = async (name) => {
  await page.screenshot({ path: `${out}/${name}.png` });
  log('screenshot', name);
};
const state = () =>
  page.evaluate(() => {
    const w = window.__echoborn.world;
    const p = w.player;
    const cam = window.__echoborn.scene.cameras.main;
    const z = window.__echoborn.scene.game.scale.zoom;
    return {
      p: { x: p.x, y: p.y, hp: p.hp, state: p.state, res: p.resonance, cd: p.echoCd },
      cam: { x: cam.worldView.x, y: cam.worldView.y, z },
      enemies: w.enemies.filter((e) => !e.dead && e.active).map((e) => ({ x: e.x, y: e.y, kind: e.kind, tele: e.tele, state: e.state, hp: e.hp })),
      spawning: w.enemies.some((e) => e.state === 'spawn'),
      pickups: w.pickups.map((q) => ({ x: q.x, y: q.y, type: q.type })),
      modal: document.querySelector('.veil') ? document.querySelector('.veil').innerText.slice(0, 80) : null,
      objective: w.objective?.text ?? null,
      owned: [...p.owned],
      slots: p.slots,
      brambles: w.props.filter((q) => q.kind === 'bramble').length,
      gatesOpen: w.props.filter((q) => q.kind === 'gate').map((g) => g.open),
      tick: w.tick,
    };
  });

const keys = { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD' };
const held = new Set();
async function hold(dirs) {
  for (const k of Object.values(keys)) {
    const want = dirs.includes(k);
    if (want && !held.has(k)) {
      await page.keyboard.down(k);
      held.add(k);
    } else if (!want && held.has(k)) {
      await page.keyboard.up(k);
      held.delete(k);
    }
  }
}
const release = () => hold([]);
const toScreen = (s, x, y) => ({ x: (x - s.cam.x) * s.cam.z, y: (y - s.cam.y) * s.cam.z });
const wait = (ms) => page.waitForTimeout(ms);

async function handleModal(s, pref = {}) {
  if (!s.modal) return false;
  const text = s.modal;
  const name = text.includes('Fusion discovered') ? 'fusion' : text.includes('New echo') ? 'echo' : text.includes('Place') ? 'equip' : text.includes('grove is quiet') ? 'complete' : 'modal';
  if (!shotsTaken.has(name + (pref.tag ?? ''))) {
    shotsTaken.add(name + (pref.tag ?? ''));
    await wait(name === 'fusion' ? 1500 : 300);
    await shot(`modal-${name}${pref.tag ?? ''}`);
  }
  log('modal:', text.replace(/\s+/g, ' ').slice(0, 70));
  await wait(400);
  if (name === 'equip') {
    const btns = await page.$$('.veil .socket-btn');
    await btns[pref.equipSlot ?? 0].click();
  } else {
    await page.click('.veil .btn');
  }
  await wait(300);
  return true;
}
const shotsTaken = new Set();

/** BFS over walkable tiles (using the game's own collision test), returns tile-centre waypoints. */
async function planPath(tx, ty) {
  return page.evaluate(([tx, ty]) => {
    const w = window.__echoborn.world;
    const p = w.player;
    const T = 16;
    const sx = Math.floor(p.x / T);
    const sy = Math.floor(p.y / T);
    const gx = Math.floor(tx / T);
    const gy = Math.floor(ty / T);
    const free = (x, y) => w.isFree(x * T + 8, y * T + 8, 5);
    const key = (x, y) => y * 1000 + x;
    const prev = new Map([[key(sx, sy), -1]]);
    const q = [[sx, sy]];
    while (q.length) {
      const [x, y] = q.shift();
      if (x === gx && y === gy) break;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const ny = y + dy;
        const k = key(nx, ny);
        if (prev.has(k) || !(free(nx, ny) || (nx === gx && ny === gy))) continue;
        prev.set(k, key(x, y));
        q.push([nx, ny]);
      }
    }
    if (!prev.has(key(gx, gy))) return null;
    const out = [];
    for (let k = key(gx, gy); k !== -1; k = prev.get(k)) out.push([(k % 1000) * T + 8, Math.floor(k / 1000) * T + 8]);
    return out.reverse().slice(1);
  }, [tx, ty]);
}

/** Walks along a BFS path; falls back to a straight walk for the last stretch. */
async function goTo(tx, ty, opts = {}) {
  const path = await planPath(tx, ty);
  if (path && path.length > 1) {
    for (const [wx, wy] of path.slice(0, -1)) await walk(wx, wy, { ...opts, tol: 5, timeout: 2500 });
  }
  return walk(tx, ty, opts);
}

/** Greedy walk toward a world point with obstacle side-stepping. */
async function walk(tx, ty, { tol = 6, timeout = 12000, fight = false } = {}) {
  const t0 = Date.now();
  let lastD = Infinity;
  let stuck = 0;
  while (Date.now() - t0 < timeout) {
    const s = await state();
    if (await handleModal(s)) continue;
    if (fight && s.enemies.length) {
      await release();
      await fightAll();
      continue;
    }
    const dx = tx - s.p.x;
    const dy = ty - s.p.y;
    const d = Math.hypot(dx, dy);
    if (d < tol) break;
    if (d > lastD - 0.5) stuck++;
    else stuck = 0;
    lastD = d;
    const dirs = [];
    let ax = dx;
    let ay = dy;
    if (stuck > 6) {
      // side-step perpendicular for a moment
      [ax, ay] = Math.random() < 0.5 ? [-dy, dx] : [dy, -dx];
      stuck = 0;
    }
    const th = Math.min(3, tol * 0.5); // per-axis dead zone must be smaller than the arrival tolerance
    if (ax > th) dirs.push(keys.right);
    if (ax < -th) dirs.push(keys.left);
    if (ay > th) dirs.push(keys.down);
    if (ay < -th) dirs.push(keys.up);
    await hold(dirs);
    await wait(60);
  }
  await release();
  return state();
}

async function aimAt(s, x, y) {
  const p = toScreen(s, x, y);
  await page.mouse.move(p.x, p.y);
}

async function cast(x, y) {
  const s = await state();
  await aimAt(s, x, y);
  await page.mouse.down({ button: 'right' });
  await page.mouse.up({ button: 'right' });
}

async function fightAll(timeout = 90000, opts = {}) {
  const t0 = Date.now();
  let lastCast = 0;
  while (Date.now() - t0 < timeout) {
    const s = await state();
    if (await handleModal(s, opts)) continue;
    if (!s.enemies.length) {
      if (s.spawning) {
        await wait(200);
        continue;
      }
      await wait(600);
      const s2 = await state();
      if (!s2.enemies.length && !s2.spawning) break;
      continue;
    }
    if (s.p.state === 'dead') {
      await release();
      await wait(500);
      continue;
    }
    // nearest enemy
    const e = s.enemies.reduce((a, b) => (Math.hypot(a.x - s.p.x, a.y - s.p.y) < Math.hypot(b.x - s.p.x, b.y - s.p.y) ? a : b));
    const d = Math.hypot(e.x - s.p.x, e.y - s.p.y);
    // dodge telegraphed attacks aimed at us
    const threat = s.enemies.find((q) => q.tele && Math.hypot(q.x - s.p.x, q.y - s.p.y) < (q.kind === 'thudhorn' ? 150 : 60));
    if (threat) {
      const ax = s.p.x - threat.x;
      const ay = s.p.y - threat.y;
      // sidestep perpendicular to the attacker
      const sx = -ay;
      const sy = ax;
      const dirs = [];
      if (sx > 1) dirs.push(keys.right);
      if (sx < -1) dirs.push(keys.left);
      if (sy > 1) dirs.push(keys.down);
      if (sy < -1) dirs.push(keys.up);
      await hold(dirs);
      await wait(120);
      await page.keyboard.press('Space');
      await wait(200);
      continue;
    }
    if (s.p.res > 60 && s.p.cd <= 0 && Date.now() - lastCast > 1500 && d < 90 && opts.cast !== false) {
      lastCast = Date.now();
      await release();
      await cast(e.x, e.y);
      await wait(150);
      continue;
    }
    if (d > 20) {
      const dirs = [];
      if (e.x - s.p.x > 4) dirs.push(keys.right);
      if (e.x - s.p.x < -4) dirs.push(keys.left);
      if (e.y - s.p.y > 4) dirs.push(keys.down);
      if (e.y - s.p.y < -4) dirs.push(keys.up);
      await hold(dirs);
      await aimAt(s, e.x, e.y);
      await wait(70);
    } else {
      await release();
      await aimAt(s, e.x, e.y);
      await page.mouse.down();
      await page.mouse.up();
      await wait(110);
    }
  }
  await release();
}

async function collectPickups(timeout = 8000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const s = await state();
    if (await handleModal(s, { equipSlot: 0 })) continue;
    if (!s.pickups.length) {
      await wait(400);
      const s2 = await state();
      if (await handleModal(s2, { equipSlot: 0 })) continue;
      if (!s2.pickups.length) break;
      continue;
    }
    const q = s.pickups[0];
    await goTo(q.x, q.y, { tol: 5, timeout: 4000 });
  }
}

async function drainModals(ms = 2500, opts = {}) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const s = await state();
    if (!(await handleModal(s, opts))) await wait(200);
  }
}

const T = (t) => t * 16 + 8;
const results = {};

// 1) intro
await wait(2600);
await shot('01-intro');

// 2) walk north to the first emberling and fight it
await goTo(T(7.5), T(33));
await goTo(T(8.5), T(27));
await goTo(T(9), T(23));
await wait(300);
await shot('02-first-enemy');
await fightAll(60000, { cast: false });
await collectPickups();
await drainModals(1500);
let s = await state();
results.ember = s.owned.includes('ember');
log('owned', s.owned);

// 3) burn the brambles
await goTo(T(12), T(21));
await cast(T(15), T(21));
await wait(2600);
s = await state();
results.bramblesBurned = s.brambles === 0;
await shot('03-brambles');
log('brambles left', s.brambles);

// 4) meadow fight, blink drop, fusion reveal (retried after a fall)
for (let attempt = 0; attempt < 3; attempt++) {
  await goTo(T(18), T(21), { fight: true, timeout: 15000 });
  await goTo(T(24), T(21), { fight: true, timeout: 15000 });
  await fightAll(120000);
  await collectPickups();
  await drainModals(3000);
  await fightAll(120000);
  await collectPickups();
  await drainModals(2000);
  s = await state();
  if (s.owned.includes('blink') && s.objective !== 'Clear the meadow') break;
  log('meadow retry', attempt + 1);
}
s = await state();
results.blink = s.owned.includes('blink');
await shot('04-meadow-cleared');

// 5) cross the gap with Blink first
await goTo(T(30.5), T(20), { timeout: 15000, fight: true });
s = await state();
if (s.slots[0] !== 'blink') {
  await page.keyboard.press('KeyQ');
  await wait(300);
  await drainModals(2500);
}
s = await state();
log('slots before gap', s.slots);
await wait(1200); // let resonance refill
await cast(T(36), T(20));
await wait(700);
s = await state();
results.crossedGap = s.p.x > 34 * 16;
await shot('05-gap');
log('after blink x tile', (s.p.x / 16).toFixed(1));

// 6) the hollow: thudhorn + wave 2
for (let attempt = 0; attempt < 3; attempt++) {
  s = await state();
  if (s.p.x < 34 * 16) {
    // respawned before the gap: cross again
    await goTo(T(30.5), T(20), { timeout: 15000 });
    if ((await state()).slots[0] !== 'blink') await page.keyboard.press('KeyQ');
    await wait(1200);
    await cast(T(36), T(20));
    await wait(700);
  }
  await goTo(T(40), T(21), { timeout: 10000 });
  await wait(800);
  if (attempt === 0) await shot('06-hollow');
  await fightAll(150000, { equipSlot: 0 });
  await collectPickups();
  await drainModals(3000, { equipSlot: 0 });
  await fightAll(120000, { equipSlot: 0 });
  await collectPickups();
  await drainModals(2000, { equipSlot: 0 });
  s = await state();
  if (s.owned.includes('pulse') && s.objective !== 'Survive the hollow') break;
  log('hollow retry', attempt + 1);
}
s = await state();
results.pulse = s.owned.includes('pulse');
log('slots after hollow', s.slots, 'owned', s.owned);

// 7) boulder: Pulse first, stand below and cast
if (s.slots[0] !== 'pulse') {
  await page.evaluate(() => {
    const p = window.__echoborn.world.player;
    if (p.owned.has('pulse')) p.slots = ['pulse', p.slots.find((x) => x && x !== 'pulse') ?? null];
  });
}
await goTo(T(44), T(21), { tol: 4 });
await wait(1500);
await cast(T(44), T(19));
await wait(1500);
s = await state();
await shot('07-boulder');
results.shrineGateOpen = s.gatesOpen.slice(3, 6).every((o) => o);
log('gates', s.gatesOpen.join(','));

// 8) shrine
await goTo(T(44), T(15), { tol: 5 });
await goTo(T(44), T(10), { tol: 5 });
await walk(T(44), T(9) - 2, { tol: 3, timeout: 2000 });
await page.keyboard.press('KeyE');
await wait(900);
await collectPickups();
await drainModals(3500, { equipSlot: 0 });
s = await state();
results.mirror = s.owned.includes('mirror');
log('slots after shrine', s.slots);
await shot('08-shrine');

// 9) twin plates with the Mirror double
if (s.slots[0] !== 'mirror') {
  await page.evaluate(() => {
    const p = window.__echoborn.world.player;
    if (p.owned.has('mirror')) p.slots = ['mirror', p.slots.find((x) => x && x !== 'mirror') ?? null];
  });
  await drainModals(2500);
}
await goTo(T(44), T(5), { tol: 5 });
await goTo(T(42), T(3), { tol: 3 });
await wait(3300);
await goTo(T(46), T(3), { tol: 3, timeout: 4000 });
await cast(T(42), T(3));
await wait(600);
await shot('09-mirror-double');
await wait(2500);
s = await state();
results.exitOpen = s.gatesOpen.slice(0, 3).every((o) => o); // exit gates come first in marker order
log('gates', s.gatesOpen.join(','));

// 10) exit
await goTo(T(44.5), T(0), { tol: 6, timeout: 8000 });
await wait(1200);
s = await state();
await shot('10-complete');
results.completed = await page.evaluate(() => window.__echoborn.save.completed);
await drainModals(1500);

const tele = await page.evaluate(() => window.echobornTelemetry.current());
results.telemetry = tele.milestones;
results.deaths = tele.deaths;
results.errors = errors;
results.seconds = Math.round((Date.now() - T0) / 1000);
fs.writeFileSync(`${out}/e2e-results.json`, JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));
await browser.close();
