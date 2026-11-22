// Contact sheet of a video: seeks a <video> element in Chrome and screenshots frames.
// Usage: node tools/video-frames.mjs <video.webm> <out.png> [frames=8]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
const [file, out, n = '8'] = process.argv.slice(2);
const b64 = fs.readFileSync(file).toString('base64');
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
await page.setContent(`<body style="margin:0;background:#111"><video id="v" muted style="display:none" src="data:video/webm;base64,${b64}"></video><div id="g" style="display:grid;grid-template-columns:repeat(4,1fr);gap:4px"></div></body>`);
const info = await page.evaluate(async (n) => {
  const v = document.getElementById('v');
  await new Promise((r) => (v.readyState >= 1 ? r() : (v.onloadedmetadata = r)));
  const dur = v.duration;
  const g = document.getElementById('g');
  for (let i = 0; i < n; i++) {
    v.currentTime = Math.min(dur - 0.05, (dur * i) / (n - 1));
    await new Promise((r) => (v.onseeked = r));
    const c = document.createElement('canvas');
    c.width = 396;
    c.height = Math.round((396 * v.videoHeight) / v.videoWidth);
    c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
    const wrap = document.createElement('div');
    wrap.style.cssText = 'color:#ccc;font:12px sans-serif';
    wrap.append(c, document.createTextNode(` t=${v.currentTime.toFixed(1)}s`));
    g.append(wrap);
  }
  return { duration: dur, width: v.videoWidth, height: v.videoHeight };
}, +n);
await page.locator('#g').screenshot({ path: out });
console.log(JSON.stringify({ file: path.basename(file), ...info, mb: +(fs.statSync(file).size / 1e6).toFixed(2) }));
await browser.close();
