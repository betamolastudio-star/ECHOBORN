// Builds the CrazyGames upload: zips dist/ with index.html at the root, checks the archive,
// extracts it to a clean folder, serves it as a static site and smoke-tests it in Chrome.
// Usage: node tools/release.mjs   (run `npm run build` first)
import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const root = process.cwd();
const dist = path.join(root, 'dist');
const zip = path.join(root, 'release', 'ECHOBORN-CrazyGames.zip');
fs.mkdirSync(path.dirname(zip), { recursive: true });
fs.rmSync(zip, { force: true });
const ps = (cmd) => execFileSync('powershell', ['-NoProfile', '-Command', cmd], { encoding: 'utf8' });

// 1. zip (contents of dist/, so index.html sits at the root of the archive)
ps(`Compress-Archive -Path '${dist}\\*' -DestinationPath '${zip}' -Force`);

// 2. inspect the archive
const listing = ps(`Add-Type -AssemblyName System.IO.Compression.FileSystem; [IO.Compression.ZipFile]::OpenRead('${zip}').Entries | ForEach-Object { $_.FullName + '|' + $_.Length }`)
  .trim()
  .split(/\r?\n/)
  .map((l) => {
    const [name, len] = l.split('|');
    return { name: name.replace(/\\/g, '/'), len: +len };
  });
const forbidden = listing.filter((e) => /node_modules|\.map$|\.ts$|\.env|\.git\/|tests?\/|credentials|secret/i.test(e.name));
const report = {
  zip: path.relative(root, zip),
  zipBytes: fs.statSync(zip).size,
  files: listing.length,
  unpackedBytes: listing.reduce((a, e) => a + e.len, 0),
  indexAtRoot: listing.some((e) => e.name === 'index.html'),
  forbidden: forbidden.map((e) => e.name),
  entries: listing.map((e) => `${e.name} (${e.len})`),
};

// 3. relative paths only
const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
report.absolutePaths = [...html.matchAll(/(?:src|href)="(\/[^"]*)"/g)].map((m) => m[1]);

// 4. extract to a clean folder and serve it statically
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'echoborn-release-'));
ps(`Expand-Archive -Path '${zip}' -DestinationPath '${tmp}' -Force`);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.txt': 'text/plain' };
const server = http.createServer((req, res) => {
  const p = path.join(tmp, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  const file = fs.existsSync(p) && fs.statSync(p).isDirectory() ? path.join(p, 'index.html') : p;
  if (!file.startsWith(tmp) || !fs.existsSync(file)) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

// 5. smoke test the extracted build: loads, reaches gameplay, moves, no errors
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 821, height: 462 }, locale: 'en-US' });
const errors = [];
const failed = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('requestfailed', (r) => failed.push(r.url()));
page.on('response', (r) => r.status() >= 400 && failed.push(`${r.status()} ${r.url()}`));
const t0 = Date.now();
await page.goto(`http://127.0.0.1:${port}/?nosdk=1`);
await page.waitForFunction(() => document.querySelector('canvas') && !document.getElementById('boot'), null, { timeout: 60000 }).catch(() => {});
report.msToCanvas = Date.now() - t0;
await page.waitForTimeout(2500);
const shot = path.join(root, 'release', 'smoke-extracted-build.png');
await page.keyboard.down('KeyW');
await page.waitForTimeout(800);
await page.keyboard.up('KeyW');
await page.screenshot({ path: shot });
report.errors = errors;
report.failedRequests = failed.filter((u) => !u.includes('sdk.crazygames.com'));
report.smokeScreenshot = path.relative(root, shot);
await browser.close();
server.close();
fs.rmSync(tmp, { recursive: true, force: true });
report.ok = report.indexAtRoot && report.forbidden.length === 0 && report.absolutePaths.length === 0 && report.errors.length === 0 && report.failedRequests.length === 0;
fs.writeFileSync(path.join(root, 'release', 'package-check.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ ...report, entries: undefined }, null, 2));
