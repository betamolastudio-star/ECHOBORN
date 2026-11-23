// Shared playthrough bot: real keyboard/mouse input, state read through ?debug=1.
import fs from 'node:fs';

export function createBot(page, out, log) {
  const shotsTaken = new Set();
  const keys = { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD' };
  const held = new Set();
  const wait = (ms) => page.waitForTimeout(ms);
  const T = (t) => t * 16 + 8;

  const shot = async (name) => {
    await page.screenshot({ path: `${out}/${name}.png` });
    log('screenshot', name);
  };

  const state = () =>
    page.evaluate(() => {
      const eb = window.__echoborn;
      const w = eb.world;
      const p = w.player;
      const cam = eb.scene.cameras.main;
      const z = eb.scene.game.scale.zoom;
      // the most urgent danger: a warning area we are standing in, or a telegraphing enemy close by
      let danger = null;
      for (const e of w.effects) {
        const bombIn = e.kind === 'bomb' && !e.reflected && Math.hypot(p.x - e.tx, p.y - e.ty) < e.markerRadius + p.r + 8;
        if ((e.kind === 'hazard' && !e.live && e.contains(p.x, p.y, p.r + 10)) || bombIn) {
          const sh = e.kind === 'hazard' ? e.o.shape : { k: 'circle' };
          const cx = e.kind === 'bomb' ? e.tx : e.x;
          const cy = e.kind === 'bomb' ? e.ty : e.y;
          const k = e.kind === 'hazard' ? e.warnP : e.progress;
          if (!danger || k > danger.k) danger = { x: cx, y: cy, k, line: sh.k === 'line' ? { x1: sh.x1, y1: sh.y1 } : null };
        }
      }
      return {
        area: eb.area.id,
        p: { x: p.x, y: p.y, hp: p.hp, state: p.state, res: p.resonance, cd: p.echoCd },
        cam: { x: cam.worldView.x, y: cam.worldView.y, z },
        enemies: w.enemies.filter((e) => !e.dead && e.active).map((e) => ({ x: e.x, y: e.y, kind: e.kind, tele: e.tele, state: e.state, hp: e.hp, boss: !!e.boss, open: e.vulnerable > 0 || e.state === 'exhausted' || e.state === 'recover' || e.state === 'stunned' })),
        spawning: w.enemies.some((e) => e.state === 'spawn'),
        pickups: w.pickups.map((q) => ({ x: q.x, y: q.y, type: q.type })),
        modal: document.querySelector('.veil') ? document.querySelector('.veil').innerText.slice(0, 90) : null,
        objective: w.objective?.text ?? null,
        owned: [...p.owned],
        slots: p.slots,
        danger,
        tick: w.tick,
      };
    });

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
  const dirsTo = (dx, dy, th = 3) => {
    const d = [];
    if (dx > th) d.push(keys.right);
    if (dx < -th) d.push(keys.left);
    if (dy > th) d.push(keys.down);
    if (dy < -th) d.push(keys.up);
    return d;
  };

  async function handleModal(s, pref = {}) {
    if (!s.modal) return false;
    const text = s.modal;
    const name = text.includes('Fusion discovered') ? 'fusion' : text.includes('New echo') ? 'echo' : text.includes('Place') ? 'equip' : text.includes('Permanent upgrade') ? 'upgrade' : text.includes('Fusions') ? 'codex' : 'modal';
    if (!shotsTaken.has(name)) {
      shotsTaken.add(name);
      await wait(name === 'fusion' ? 1500 : 300);
      await shot(`modal-${name}`);
    }
    log('modal:', text.replace(/\s+/g, ' ').slice(0, 70));
    await wait(350);
    if (name === 'equip') {
      const btns = await page.$$('.veil .socket-btn');
      await btns[pref.equipSlot ?? 0].click();
    } else await page.click('.veil .btn');
    await wait(300);
    return true;
  }

  async function planPath(tx, ty) {
    return page.evaluate(([tx, ty]) => {
      const w = window.__echoborn.world;
      const p = w.player;
      const T = 16;
      const sx = Math.floor(p.x / T);
      const sy = Math.floor(p.y / T);
      const gx = Math.floor(tx / T);
      const gy = Math.floor(ty / T);
      // area exits are walkable but leave the area: never route through one
      const exits = w.props.filter((pr) => pr.kind === 'areaExit');
      const onExit = (x, y) => exits.some((e) => Math.abs(x * T + 8 - e.x) < e.hw + 8 && Math.abs(y * T + 8 - e.y) < e.hh + 8);
      const free = (x, y) => w.isFree(x * T + 8, y * T + 8, 5) && !onExit(x, y);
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
      let ax = dx;
      let ay = dy;
      if (stuck > 6) {
        [ax, ay] = Math.random() < 0.5 ? [-dy, dx] : [dy, -dx];
        stuck = 0;
      }
      await hold(dirsTo(ax, ay, Math.min(3, tol * 0.5)));
      await wait(60);
    }
    await release();
    return state();
  }

  async function goTo(tx, ty, opts = {}) {
    const path = await planPath(tx, ty);
    if (path && path.length > 1) for (const [wx, wy] of path.slice(0, -1)) await walk(wx, wy, { ...opts, tol: 5, timeout: 2500 });
    return walk(tx, ty, opts);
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

  async function fightAll(timeout = 120000, opts = {}) {
    const t0 = Date.now();
    let lastCast = 0;
    let lastDodge = 0;
    let circle = 1;
    let lastFlip = Date.now();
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
      // step out of any warning area first; dodge through it only when it is about to fire
      if (s.danger) {
        let ax = s.p.x - s.danger.x;
        let ay = s.p.y - s.danger.y;
        if (s.danger.line) {
          const lx = s.danger.line.x1 - s.danger.x;
          const ly = s.danger.line.y1 - s.danger.y;
          [ax, ay] = [-ly, lx]; // sidestep a line
          if (ax * (s.p.x - s.danger.x) + ay * (s.p.y - s.danger.y) < 0) [ax, ay] = [-ax, -ay];
        }
        if (Math.hypot(ax, ay) < 1) [ax, ay] = [1, 0.3];
        await hold(dirsTo(ax, ay, 0.5));
        // dodge right before the strike: the dodge's invulnerability (0.17s) must cover the hit
        if (s.danger.k > 0.8 && Date.now() - lastDodge > 650) {
          lastDodge = Date.now();
          await page.keyboard.press('Space');
        }
        await wait(70);
        continue;
      }
      if (Date.now() - lastFlip > 2600) {
        circle = -circle;
        lastFlip = Date.now();
      }
      const e = s.enemies.reduce((a, b) => (Math.hypot(a.x - s.p.x, a.y - s.p.y) < Math.hypot(b.x - s.p.x, b.y - s.p.y) ? a : b));
      const d = Math.hypot(e.x - s.p.x, e.y - s.p.y);
      const ranged = (q) => q.tele === 'beam' || q.tele === 'fan';
      const threat = s.enemies.find((q) => q.tele && q.tele !== 'phase' && (ranged(q) || Math.hypot(q.x - s.p.x, q.y - s.p.y) < (q.kind === 'thudhorn' ? 150 : 70)));
      if (threat) {
        await hold(dirsTo(-(s.p.y - threat.y), s.p.x - threat.x, 1));
        await wait(110);
        if (Date.now() - lastDodge > 650) {
          lastDodge = Date.now();
          await page.keyboard.press('Space');
        }
        await wait(120);
        continue;
      }
      if (s.p.res > 55 && s.p.cd <= 0 && Date.now() - lastCast > 1400 && d < 100 && opts.cast !== false) {
        lastCast = Date.now();
        await release();
        await cast(e.x, e.y);
        await wait(150);
        continue;
      }
      // bosses: keep out of melee range and only close in during their openings
      if (e.boss && !e.open) {
        if (d < 72) {
          // circle away rather than backing into a wall: half away, half sideways
          const ax = (s.p.x - e.x) / d;
          const ay = (s.p.y - e.y) / d;
          await hold(dirsTo(ax - ay * circle, ay + ax * circle, 0.3));
          await aimAt(s, e.x, e.y);
          await wait(70);
          continue;
        }
        await release();
        if (s.p.cd <= 0 && s.p.res > 40) await cast(e.x, e.y);
        await wait(90);
        continue;
      }
      const reach = e.boss ? 26 : 20;
      if (d > reach) {
        await hold(dirsTo(e.x - s.p.x, e.y - s.p.y, 4));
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

  async function collectPickups(timeout = 9000) {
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

  /** Equips a pair through the real Codex UI (Tab, socket, tile). */
  async function equip(first, second) {
    const s = await state();
    if (s.slots[0] === first && (second === null || s.slots[1] === second)) return;
    await page.keyboard.press('Tab');
    await wait(300);
    const pick = async (socket, id) => {
      const sockets = await page.$$('.veil .socket-btn');
      await sockets[socket].click();
      await wait(120);
      const tiles = await page.$$('.veil .echo-tile');
      const names = await Promise.all(tiles.map((t) => t.innerText()));
      const i = names.findIndex((n) => n.toLowerCase().includes(id));
      if (i >= 0) await tiles[i].click();
      await wait(120);
    };
    await pick(0, first);
    if (second) await pick(1, second);
    if (!shotsTaken.has('codex-equip')) {
      shotsTaken.add('codex-equip');
      await shot('codex-equip');
    }
    await page.click('.veil .actions .btn');
    await wait(300);
    log('equipped', (await state()).slots.join('>'));
  }

  /**
   * Steps onto (x, y) within 3 px. Each axis is one timed key press computed from the
   * distance (speed 82 px/s; the smoothing lag and the coast after release cancel out),
   * so the move costs one position read instead of a slow polling loop.
   */
  async function stepOnto(x, y) {
    const SPEED = 82;
    for (let round = 0; round < 5; round++) {
      const p = await page.evaluate(() => ({ x: window.__echoborn.world.player.x, y: window.__echoborn.world.player.y }));
      const dx = x - p.x;
      const dy = y - p.y;
      if (Math.abs(dx) <= 3 && Math.abs(dy) <= 3) return true;
      for (const [d, pos, neg] of [[dx, keys.right, keys.left], [dy, keys.down, keys.up]]) {
        if (Math.abs(d) <= 3) continue;
        const k = d > 0 ? pos : neg;
        await page.keyboard.down(k);
        await wait(Math.max(25, (Math.abs(d) / SPEED) * 1000));
        await page.keyboard.up(k);
      }
      await wait(220);
    }
    return false;
  }

  const writeJson = (name, data) => fs.writeFileSync(`${out}/${name}`, JSON.stringify(data, null, 2));

  return { state, shot, goTo, walk, stepOnto, cast, fightAll, collectPickups, drainModals, equip, wait, T, release, hold, writeJson, keys };
}
