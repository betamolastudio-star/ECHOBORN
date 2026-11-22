// Records a 20 s gameplay preview from the production build in one continuous take
// (the bundled ffmpeg cannot concatenate clips). Cuts between areas restart the scene
// without the black fade. Usage: node tools/video.mjs <baseUrl> <landscape|portrait> <outDir>
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const [base = 'http://127.0.0.1:4180/', kind = 'landscape', out = 'release/videos'] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const raw = path.join(out, `raw-${kind}`);
fs.rmSync(raw, { recursive: true, force: true });
fs.mkdirSync(raw, { recursive: true });
// capture small, upscale 2.4x nearest-neighbour to 1080p
// the game shows ~400x225 world pixels at 800x450: the closest framing it offers
const view = kind === 'landscape' ? { width: 800, height: 450 } : { width: 300, height: 450 };
const final = kind === 'landscape' ? { width: 1920, height: 1080 } : { width: 720, height: 1080 };
const cover = fs.readFileSync(`release/covers/echoborn-cover-${kind === 'landscape' ? 'landscape-1920x1080' : 'portrait-800x1200'}.png`).toString('base64');

const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: view, locale: 'en-US', recordVideo: { dir: raw, size: view } });
const T0 = Date.now();
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const all = 'ember,blink,pulse,mirror,thorn,orbit,anchor,recall';
await page.goto(`${base}?debug=1&nosdk=1&lang=en&area=grove&at=17,21&echoes=${all}`);
await page.waitForFunction(() => window.__echoborn?.world, null, { timeout: 60000 });
// clean frame: no debug overlay, no tutorial text; every fusion already known (no reveal cards)
await page.addStyleTag({ content: '.debug,.hint,.toast,.banner{display:none!important}' });
const prep = () =>
  page.evaluate(() => {
    const e = window.__echoborn;
    const ids = [];
    for (const a of ['ember', 'blink', 'pulse', 'mirror', 'thorn', 'orbit', 'anchor', 'recall']) for (const b of ['ember', 'blink', 'pulse', 'mirror', 'thorn', 'orbit', 'anchor', 'recall']) if (a !== b) ids.push(`${a}>${b}`);
    e.save.fusions = ids;
    e.save.intro = true;
  });
await prep();
await page.waitForTimeout(1500);
// the static cover is the opening frame, then it gives way to the game
await page.evaluate((src) => {
  const im = document.createElement('img');
  im.id = 'cover';
  im.src = `data:image/png;base64,${src}`;
  Object.assign(im.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', objectFit: 'cover', zIndex: '99', transition: 'opacity .45s', imageRendering: 'pixelated' });
  document.body.append(im);
}, cover);
await page.waitForTimeout(300);
const start = (Date.now() - T0) / 1000;
const wait = (ms) => page.waitForTimeout(ms);
const toScreen = (x, y) =>
  page.evaluate(([x, y]) => {
    const sc = window.__echoborn.scene;
    const wv = sc.cameras.main.worldView;
    const z = sc.game.scale.zoom;
    return [(x - wv.x) * z, (y - wv.y) * z];
  }, [x, y]);
const nearestEnemy = () =>
  page.evaluate(() => {
    const w = window.__echoborn.world;
    const p = w.player;
    const en = w.enemies.filter((e) => e.active && !e.dead && !e.passive).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    return en ? [en.x, en.y] : [p.x + 40, p.y];
  });
const castAt = async (pair) => {
  await page.evaluate((pair) => (window.__echoborn.world.player.slots = pair), pair);
  const [x, y] = await nearestEnemy();
  const [sx, sy] = await toScreen(x, y);
  await page.mouse.move(sx, sy);
  await page.mouse.down({ button: 'right' });
  await page.mouse.up({ button: 'right' });
};
const slash = async () => {
  const [x, y] = await nearestEnemy();
  const [sx, sy] = await toScreen(x, y);
  await page.mouse.move(sx, sy);
  await page.mouse.down();
  await page.mouse.up();
};
const hold = async (key, ms) => {
  await page.keyboard.down(key);
  await wait(ms);
  await page.keyboard.up(key);
};
const cut = async (area, tx, ty) => {
  await page.evaluate(([area, tx, ty]) => {
    const sc = window.__echoborn.scene;
    sc.scene.restart({ area });
    // the new scene sets __echoborn again; place the hero once it exists
    const t = setInterval(() => {
      const e = window.__echoborn;
      if (e?.area?.id === area) {
        clearInterval(t);
        e.world.player.respawn(tx * 16 + 8, ty * 16 + 8, e.world);
      }
    }, 20);
  }, [area, tx, ty]);
  await page.waitForFunction((a) => window.__echoborn?.area?.id === a, area);
  await prep();
};

// 0–2 s: the cover
await wait(1500);
await page.evaluate(() => (document.getElementById('cover').style.opacity = '0'));
// 2–5 s: walking into the meadow; Skitterlings appear
await hold('KeyD', 1400);
await wait(900);
// 5–9 s: two echoes fuse: a gravity well, then a shock step through the pack
await castAt(['anchor', 'orbit']);
await wait(1300);
await slash();
await wait(400);
await castAt(['blink', 'pulse']);
await wait(1500);
// 9–13 s: the Sentinel Court: beams, Skitterlings, a corridor of thorns
await cut('crossing', 32, 21);
await wait(1300);
await castAt(['thorn', 'blink']);
await wait(1100);
await castAt(['ember', 'pulse']);
await wait(1200);
// 13–20 s: the Archivist records the hero and plays the actions back
await cut('stacks', 20, kind === 'landscape' ? 16 : 18);
await wait(1600);
await page.evaluate(() => {
  const b = window.__echoborn.world.enemies.find((e) => e.kind === 'archivist');
  if (b && b.active) b.startRecording(window.__echoborn.world);
});
for (let i = 0; i < 3; i++) {
  await slash();
  await hold(i % 2 ? 'KeyA' : 'KeyD', 260);
}
await page.evaluate(() => {
  const b = window.__echoborn.world.enemies.find((e) => e.kind === 'archivist');
  if (b && b.aState === 'record') b.endRecording(window.__echoborn.world);
});
await hold('KeyS', 500);
await page.keyboard.press('Space');
await wait(1400);
await castAt(['recall', 'ember']);
await wait(1600);
const end = (Date.now() - T0) / 1000;
const video = page.video();
await page.close();
const src = await video.path();
await ctx.close();
await browser.close();

fs.writeFileSync(path.join(raw, 'take.json'), JSON.stringify({ src, start, end }));
// trim to the take, upscale, encode VP9 without audio
const dur = Math.min(20, end - start);
const outFile = path.join(out, `echoborn-preview-${kind}-${final.width}x${final.height}.webm`);
const ff = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'ffmpeg-1013', 'ffmpeg-win64.exe');
execFileSync(ff, ['-y', '-ss', start.toFixed(2), '-t', dur.toFixed(2), '-i', src, '-vf', `scale=${final.width}:${final.height}:flags=neighbor`, '-c:v', 'libvpx-vp9', '-b:v', '6M', '-deadline', 'realtime', '-cpu-used', '8', '-row-mt', '1', '-an', outFile], { stdio: 'inherit' });
const mb = fs.statSync(outFile).size / 1e6;
console.log(JSON.stringify({ outFile, seconds: +dur.toFixed(2), mb: +mb.toFixed(2), errors }));
