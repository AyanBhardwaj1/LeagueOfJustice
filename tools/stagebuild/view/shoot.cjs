#!/usr/bin/env node
// Screenshots of the stage scene files drawn by render's real renderer (owner: stages).
//   node tools/stagebuild/view/shoot.cjs [outDir]       default outDir: docs/stages/shots
// Software GL (SwiftShader) on this machine: the pictures are right, speed numbers mean nothing.
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'docs', 'stages', 'shots'));
const SHOTS = [
  ['greybox_room', 'stage=greybox&area=0'],
  ['greybox_room_broken', 'stage=greybox&area=0&state=broken&side=1&x0=3.2&x1=5.4'],
  ['greybox_basement', 'stage=greybox&area=1'],
  ['tidal_lock_gate_walk', 'stage=tidal_lock&area=0'],
  ['tidal_lock_gate_walk_left', 'stage=tidal_lock&area=0&x0=-5.4&x1=-2.8'],
  ['tidal_lock_gate_walk_broken', 'stage=tidal_lock&area=0&state=broken&x0=-2.4&x1=2.4'],
  ['tidal_lock_chamber', 'stage=tidal_lock&area=1'],
  ['tidal_lock_chamber_right', 'stage=tidal_lock&area=1&x0=2.4&x1=4.7'],
];

function requirePlaywright() {
  for (const t of ['playwright', '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright']) {
    try { return require(t); } catch { /* next */ }
  }
  throw new Error('playwright is not installed');
}
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.bin': 'application/octet-stream', '.css': 'text/css', '.png': 'image/png' };

function serve(root) {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const file = path.normalize(path.join(root, p));
    if (!file.startsWith(root)) { res.writeHead(403); res.end(); return; }
    fs.readFile(file, (e, data) => {
      if (e) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(data);
    });
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok(server)));
}

(async () => {
  const { chromium } = requirePlaywright();
  fs.mkdirSync(OUT, { recursive: true });
  const server = await serve(ROOT);
  const port = server.address().port;
  const chrome = ['/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => fs.existsSync(p));
  const browser = await chromium.launch({ executablePath: chrome, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  let bad = 0;
  try {
    for (const [name, q] of SHOTS) {
      const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
      const logs = [];
      page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text()); });
      page.on('pageerror', (e) => logs.push(String(e)));
      await page.goto(`http://127.0.0.1:${port}/tools/stagebuild/view/index.html?${q}`);
      await page.waitForFunction(() => window.__shot === true, null, { timeout: 180000 });
      const e = await page.evaluate(() => window.__error || '');
      const st = await page.evaluate(() => window.__stats || null);
      const file = path.join(OUT, `${name}.png`);
      await page.locator('canvas').screenshot({ path: file });
      if (e || logs.length) { bad++; console.log(`FAIL ${name}: ${e || logs.join(' | ')}`); }
      else console.log(`ok ${name}: ${st.sceneTriangles} scene tris, ${st.drawCalls} draws, ${st.triangles} tris drawn (${st.gpu}) -> ${path.relative(ROOT, file)}`);
      await page.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
