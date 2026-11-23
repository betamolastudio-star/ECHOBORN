// Phase 4 playthrough steps, shared by the full playthrough (after the Crossing) and by
// tools/e2e-p4.mjs (which starts from a post-Crossing save to iterate faster).
// Every fight may fall back to the declared QA assist (enemies held at 1 HP); results
// record bot wins and assisted wins separately.

export async function phase4(ctx) {
  const { page, bot, log, R, shot, errors } = ctx;
  const { goTo, walk, fightAll, collectPickups, wait, T } = bot;
  const ev = (fn, arg) => page.evaluate(fn, arg);
  const areaIs = async (a, ms = 20000) => {
    await page.waitForFunction((a) => window.__echoborn?.area?.id === a && !document.querySelector('.fade.on'), a, { timeout: ms }).catch(() => {});
    await wait(900);
    return ev(() => window.__echoborn.area.id) === a || (await ev(() => window.__echoborn.area.id)) === a;
  };
  const save = () => ev(() => JSON.parse(JSON.stringify(window.__echoborn.save)));
  const modalText = () => ev(() => document.querySelector('.veil')?.innerText ?? '');
  const clickText = async (txt) => {
    const btns = await page.$$('.veil button');
    for (const b of btns) if ((await b.innerText()).trim().toLowerCase().includes(txt.toLowerCase())) {
      await b.click();
      await wait(300);
      return true;
    }
    return false;
  };
  const press = async (key) => {
    await page.keyboard.press(key);
    await wait(500);
  };
  const assist = async (on) =>
    ev((on) => {
      clearInterval(window.__qaAssist);
      if (on)
        window.__qaAssist = setInterval(() => {
          for (const e of window.__echoborn.world.enemies) if (e.active && !e.dead && !e.passive) e.hp = Math.min(e.hp, 1);
          // declared QA assist also keeps the bot alive (its reaction time is the limit, not the game)
          const p = window.__echoborn.world.player;
          if (p.state !== 'dead') p.hp = p.maxHp;
        }, 100);
    }, on);
  /** Walks to a station's spot (tile coords) and presses the interact key. */
  const use = async (tx, ty) => {
    for (let i = 0; i < 3; i++) {
      await goTo(T(tx), T(ty), { tol: 4, timeout: 40000 });
      await walk(T(tx), T(ty) - 6, { tol: 3, timeout: 2500 });
      await press('KeyE');
      await wait(400);
      if (await modalText()) return true;
    }
    return false;
  };

  /** Starts the expedition of the given mode from the table. */
  const launch = async (mode, opts = {}) => {
    const opened = await use(39, 17);
    if (!opened) return false;
    await wait(400);
    if (!(await shotOnce('p4-table'))) await wait(1);
    if (opts.challenge) {
      await page.check('.veil .table-opts input[type=checkbox]').catch(() => {});
      await wait(300);
    }
    const idx = { hunt: 0, lost: 1, surge: 2 }[mode];
    const charts = await page.$$('.veil .chart');
    await (await charts[idx].$('button')).click();
    return areaIs('expedition', 30000);
  };
  const shots = new Set();
  const shotOnce = async (n) => {
    if (shots.has(n)) return true;
    shots.add(n);
    await shot(n);
    return false;
  };

  // ------------------------------------------------------------------ the Refuge
  R.p4 = {};
  // from: 'archivist' skips the Refuge and expedition steps (a declared fixture save is used)
  if (ctx.from !== 'archivist') {
  log('phase 4: climbing the Spire');
  if ((await ev(() => window.__echoborn.area.id)) === 'crossing') {
    await goTo(T(19), T(2), { tol: 6, timeout: 60000 });
    await walk(T(19), T(0) - 4, { tol: 4, timeout: 4000 });
  }
  R.p4.refuge = await areaIs('refuge');
  log(R.p4.refuge ? 'OK refuge' : 'FAILED refuge');
  await wait(1500);
  await shot('p4-refuge');

  // the Forge opens the Codex
  R.p4.forge = await use(10, 15);
  await wait(500);
  await shot('p4-forge');
  R.p4.forgeTitled = (await modalText()).includes('Forge');
  await press('Escape');
  await clickText('Close');
  log(R.p4.forge ? 'OK forge' : 'FAILED forge');
  // the training dummy counts damage
  // stand next to the first dummy and strike it (aim through the real mouse)
  const dummy = await ev(() => { const d = window.__echoborn.world.enemies.find((e) => e.kind === 'dummy'); return [d.x, d.y]; });
  await goTo(dummy[0] + 14, dummy[1], { tol: 4, timeout: 20000 });
  for (let i = 0; i < 6; i++) {
    await bot.cast(dummy[0], dummy[1]).catch(() => {});
    const s = await bot.state();
    const cam = s.cam;
    await page.mouse.move((dummy[0] - cam.x) * cam.z, (dummy[1] - cam.y) * cam.z);
    await page.mouse.down();
    await page.mouse.up();
    await wait(300);
  }
  R.p4.dummy = await ev(() => window.__echoborn.world.enemies.some((e) => e.kind === 'dummy' && e.recentHits > 0));
  log(R.p4.dummy ? 'OK training dummy' : 'FAILED training dummy');

  // ------------------------------------------------------------------ an expedition
  /** Plays the current expedition room by room. Returns 'clear', 'fail' or 'stuck'. */
  const playExpedition = async (label, assisted = false) => {
    if (assisted) await assist(true);
    const before = (await save()).runs.completed;
    const outcome = async () => ((await save()).runs.completed > before ? 'clear' : 'fail');
    const lay = await ev(() => {
      const a = window.__echoborn.area;
      return a.layout.rooms.map((r) => ({ i: r.index, role: r.role, x0: r.x0, y0: r.y0, waves: r.waves.length }));
    });
    const order = ['zone1', 'forkSafe', 'special', 'reward', 'zone2', 'finale'];
    for (const role of order) {
      const r = lay.find((q) => q.role === role);
      const cx = T(r.x0 + 9.5);
      const cy = T(r.y0 + 6);
      for (let attempt = 0; attempt < 4; attempt++) {
        if ((await ev(() => window.__echoborn.area.id)) !== 'expedition' || (await ev(() => window.__echoborn.area.run?.finished))) break;
        await goTo(cx, cy, { fight: true, tol: 10, timeout: 40000 });
        const done = async () => ev((i) => {
          const e = window.__echoborn.area.encounters.find((q) => q.def.id === `x:${i}`);
          return !e || e.state === 'done';
        }, r.i);
        for (let k = 0; k < 6 && !(await done()); k++) {
          await fightAll(30000, { equipSlot: 1 });
          if (!(await done()) && k >= 3 && !assisted) {
            if (!R.p4[`${label}Assist`]) log(`QA assist in ${label} ${role}`);
            R.p4[`${label}Assist`] = true;
            await assist(true);
          }
        }
        if (!assisted) await assist(false);
        await collectPickups();
        if (await done()) break;
      }
      if (role === 'zone1') await shotOnce('p4-expedition-fight');
      if (role === 'reward') {
        const altar = await ev(() => {
          const a = window.__echoborn.world.props.find((p) => p.kind === 'altar' && !p.used && p.variant === 'mods');
          return a ? [a.x, a.y] : null;
        });
        if (altar) {
          await goTo(altar[0], altar[1] + 16, { tol: 6, timeout: 20000 });
          await press('KeyE');
          await shotOnce('p4-reward-choice');
          R.p4[`${label}Mod`] = await clickText('Take it');
        }
      }
      if (role === 'special' && label === 'surge') {
        const altar = await ev(() => {
          const a = window.__echoborn.world.props.find((p) => p.kind === 'altar' && !p.used && p.variant === 'surge');
          return a ? [a.x, a.y] : null;
        });
        if (altar) {
          await goTo(altar[0], altar[1] + 16, { tol: 6, timeout: 20000 });
          await press('KeyE');
          await shotOnce('p4-surge-altar');
          R.p4.surgeSwap = (await clickText('Take it')) && (await clickText('Replace'));
        }
      }
      if (role === 'finale' && label.startsWith('lost')) await solveVault(r);
    }
    // the portal
    const portal = await ev(() => {
      const p = window.__echoborn.world.props.find((q) => q.kind === 'portal');
      return p ? [p.x, p.y, p.open] : null;
    });
    if (portal && portal[2]) {
      await goTo(portal[0], portal[1] + 10, { tol: 6, timeout: 30000 });
      await walk(portal[0], portal[1], { tol: 3, timeout: 3000 });
    }
    if (assisted) await assist(false);
    for (let i = 0; i < 30; i++) {
      if ((await ev(() => window.__echoborn.area.id)) === 'refuge' && !(await modalText())) return outcome();
      const t = await modalText();
      if (t.includes('Expedition cleared') || t.includes('The echo fades')) {
        await shotOnce(`p4-results-${label}`);
        await clickText('Return to the Refuge');
        await areaIs('refuge', 30000);
        return outcome();
      }
      if (t) await clickText('');
      await wait(500);
    }
    return (await ev(() => window.__echoborn.area.id)) === 'refuge' ? outcome() : 'stuck';
  };

  /** Lost Memories vault: leave a cinder on each socket with Ember, fix it with Anchor. */
  const solveVault = async (r) => {
    const sockets = await ev((i) => window.__echoborn.world.props.filter((p) => p.kind === 'residueSocket' && p.group === `vault:${i}`).map((p) => [p.x, p.y]), r.i);
    for (let attempt = 0; attempt < 3; attempt++) {
      for (const [sx, sy] of sockets) {
        await bot.equip('ember', 'anchor');
        await goTo(sx, sy + 40, { tol: 8, timeout: 20000 });
        await bot.cast(sx, sy);
        await wait(1700); // the seed flies, bursts, leaves a cinder
        await page.keyboard.press('KeyQ'); // Anchor first
        await wait(250);
        await bot.cast(sx, sy);
        await wait(900);
        await page.keyboard.press('KeyQ');
        await wait(200);
      }
      if (await ev((i) => window.__echoborn.save.puzzles.includes(`vault:${i}`) || window.__echoborn.world.props.some((p) => p.kind === 'residueLock' && p.group === `vault:${i}` && p.solved), r.i)) {
        R.p4.vaultByBot = true;
        log('OK vault puzzle (bot)');
        return;
      }
    }
    // declared QA assist: the sockets are marked solved so the rest of the flow can be verified
    log('QA assist: vault');
    R.p4.vaultAssist = true;
    await ev((i) => {
      const w = window.__echoborn.world;
      for (const p of w.props) if (p.kind === 'residueLock' && p.group === `vault:${i}`) p.solved = true;
      w.events.push({ t: 'puzzleSolved', id: `vault:${i}` });
    }, r.i);
    await wait(1000);
  };

  // Fracture Hunt
  R.p4.huntLaunch = await launch('hunt');
  log(R.p4.huntLaunch ? 'OK hunt launched' : 'FAILED hunt launch');
  R.p4.hunt = R.p4.huntLaunch ? await playExpedition('hunt') : 'not started';
  log('hunt:', R.p4.hunt);
  if (R.p4.hunt !== 'clear') {
    await areaIs('refuge', 30000);
    log('QA assist: Fracture Hunt replayed with enemies held at 1 HP');
    R.p4.huntAssistedRun = (await launch('hunt')) ? await playExpedition('huntA', true) : 'not started';
    log('hunt (assisted):', R.p4.huntAssistedRun);
  }
  const s1 = await save();
  R.p4.shardsAfterHunt = s1.shards;
  R.p4.keysAfterHunt = s1.keys;

  // spend shards at the Heart: Echo Surge charts if affordable, else the cheapest unlock
  R.p4.heartOpened = await use(25, 22);
  await wait(400);
  await shotOnce('p4-heart');
  const bought = await ev(() => {
    const rows = [...document.querySelectorAll('.veil .shop-row')];
    const surge = rows.find((r) => r.innerText.includes('Echo Surge charts'));
    const b = surge?.querySelector('button:not([disabled])') ?? rows.map((r) => r.querySelector('button:not([disabled])')).find(Boolean);
    if (!b) return null;
    b.click();
    return b.closest('.shop-row').querySelector('b').innerText;
  });
  await wait(400);
  await clickText('Close');
  R.p4.bought = bought;
  R.p4.unlocks = (await save()).unlocks;
  log('bought:', bought, R.p4.unlocks);

  // reload: the shards, keys and unlocks must survive
  await ev(() => window.__echoborn.scene.s.store.flush());
  const before = await save();
  await page.reload();
  await page.waitForFunction(() => window.__echoborn?.world, null, { timeout: 20000 });
  await wait(1500);
  const after = await save();
  R.p4.reloadArea = (await ev(() => window.__echoborn.area.id)) === 'refuge';
  R.p4.reloadShards = after.shards === before.shards;
  R.p4.reloadUnlocks = JSON.stringify(after.unlocks) === JSON.stringify(before.unlocks);
  R.p4.reloadKeys = JSON.stringify(after.keys) === JSON.stringify(before.keys);
  R.p4.reloadRuns = after.runs.completed === before.runs.completed;
  log('reload:', JSON.stringify({ area: R.p4.reloadArea, shards: R.p4.reloadShards, unlocks: R.p4.reloadUnlocks, keys: R.p4.reloadKeys }));

  // Lost Memories, then Echo Surge
  R.p4.lostLaunch = await launch('lost');
  R.p4.lost = R.p4.lostLaunch ? await playExpedition('lost') : 'not started';
  log('lost:', R.p4.lost);
  if (R.p4.lost !== 'clear') {
    await areaIs('refuge', 30000);
    log('QA assist: Lost Memories replayed with enemies held at 1 HP');
    R.p4.lostAssistedRun = (await launch('lost')) ? await playExpedition('lostA', true) : 'not started';
    log('lost (assisted):', R.p4.lostAssistedRun);
  }
  if ((await save()).unlocks.includes('surge')) {
    R.p4.surgeLaunch = await launch('surge');
    R.p4.surge = R.p4.surgeLaunch ? await playExpedition('surge') : 'not started';
    log('surge:', R.p4.surge);
    if (R.p4.surge !== 'clear') {
      await areaIs('refuge', 30000);
      log('QA assist: Echo Surge replayed with enemies held at 1 HP');
      R.p4.surgeAssistedRun = (await launch('surge')) ? await playExpedition('surge', true) : 'not started';
      log('surge (assisted):', R.p4.surgeAssistedRun);
    }
  } else R.p4.surge = 'locked (not enough shards)';
  R.p4.keys = (await save()).keys;

  } else R.p4.keys = (await save()).keys; // started at the Archivist (fixture save)

  // ------------------------------------------------------------------ the Archivist
  if (R.p4.keys.length < 3) {
    log('QA shortcut: missing Memory Keys granted to test the Archivist');
    R.p4.keysGrantedByQA = 3 - R.p4.keys.length;
    await ev(() => {
      const s = window.__echoborn.save;
      for (const m of ['hunt', 'lost', 'surge']) if (!s.keys.includes(m)) s.keys.push(m);
      window.__echoborn.scene.s.store.save(s, true);
    });
    await page.reload();
    await page.waitForFunction(() => window.__echoborn?.world, null, { timeout: 20000 });
    await wait(1200);
  }
  await use(25, 6);
  await shotOnce('p4-gate');
  await clickText('Enter');
  R.p4.stacks = await areaIs('stacks', 30000);
  log(R.p4.stacks ? 'OK stacks' : 'FAILED stacks');
  // the fight: the bot first, then the declared assist
  const bossDown = () => ev(() => window.__echoborn.save.bosses.includes('archivist') || window.__echoborn.save.story.archivist);
  for (let attempt = 0; attempt < 3 && !(await bossDown()); attempt++) {
    await goTo(T(20), T(19), { tol: 8, timeout: 30000 });
    await wait(2500);
    await shotOnce('p4-archivist');
    await fightAll(200000, { equipSlot: 1 });
    R.p4.archivistPhase = await ev(() => window.__echoborn.world.enemies.find((e) => e.kind === 'archivist')?.phase ?? null);
    if (!(await bossDown())) log('archivist retry', attempt + 1);
  }
  R.p4.archivist = await bossDown();
  if (!R.p4.archivist) {
    log('QA assist: Archivist');
    await assist(true);
    for (let i = 0; i < 20 && !(await bossDown()); i++) {
      await goTo(T(20), T(19), { tol: 8, timeout: 20000 });
      await fightAll(20000, { equipSlot: 1 });
    }
    await assist(false);
    R.p4.archivistAssisted = await bossDown();
  }
  R.p4.backlashes = await ev(() => window.echobornTelemetry.current().milestones.archivistBacklash !== undefined);
  // the story pages and the return
  for (let i = 0; i < 12; i++) {
    const t = await modalText();
    if (t) {
      if (i === 0) await shot('p4-ending');
      await clickText(t.includes('Return to the Refuge') ? 'Return' : 'Continue');
    }
    if ((await ev(() => window.__echoborn.area.id)) === 'refuge' && !(await modalText()) && i > 2) break;
    await wait(1500);
  }
  await areaIs('refuge', 30000);
  for (let i = 0; i < 8; i++) {
    const t = await modalText();
    if (t) {
      await shotOnce('p4-mending');
      await clickText('Continue');
    }
    await wait(1200);
  }
  const s3 = await save();
  R.p4.story = s3.story;
  R.p4.challengeUnlocked = s3.story.archivist;
  // a Challenge Mode expedition starts
  R.p4.challengeLaunch = await launch('hunt', { challenge: true });
  R.p4.challengeRun = await ev(() => window.__echoborn.area.id === 'expedition' && window.__echoborn.area.plan.challenge === true);
  log(R.p4.challengeRun ? 'OK challenge expedition started' : 'FAILED challenge expedition');
  await wait(2000);
  await shot('p4-challenge');
  R.p4.telemetry = await ev(() => {
    const t = window.echobornTelemetry.current();
    return { milestones: t.milestones, expeditions: t.expeditions, bosses: t.bosses, retries: t.retries, menuSeconds: Math.round(t.menuSeconds), playSeconds: Math.round(t.playSeconds) };
  });
  R.p4.errors = errors.slice();
  return R.p4;
}
