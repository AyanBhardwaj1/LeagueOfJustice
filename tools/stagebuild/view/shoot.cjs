#!/usr/bin/env node
// Screenshots of the stage scene files drawn by render's real renderer (owner: stages).
//   node tools/stagebuild/view/shoot.cjs [outDir] [nameFilter]       default outDir: docs/stages/shots
// Software GL (SwiftShader) on this machine: the pictures are right, speed numbers mean nothing.
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'docs', 'stages', 'shots'));
const ONLY = process.argv[3] || '';  // optional: only shots whose name contains this (a stage id works)
// Every stage with a scene script gets: each area at spawn, each corner, and its break (debris in the air).
// EXTRA adds hand-picked views.
const EXTRA = [
  ['tidal_lock_gate_walk_cracks3', 'stage=tidal_lock&area=0&cracks=3&x0=-1.2&x1=1.2'],
  ['tidal_lock_gate_walk_broken', 'stage=tidal_lock&area=0&break=floor&x0=-2.6&x1=2.6&frames=420'],
];
function autoShots() {
  const out = [];
  const ids = fs.readdirSync(path.join(ROOT, 'tools', 'stagebuild', 'scenes')).filter((f) => f.endsWith('.mjs')).map((f) => f.slice(0, -4));
  for (const id of ids) {
    let d;
    try { d = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'stages', `${id}.json`), 'utf8')); } catch { continue; }
    d.areas.forEach((A, i) => {
      const hw = (A.halfWidth || 600) / 100;
      out.push([`${id}_${A.id}`, `stage=${id}&area=${i}`]);
      out.push([`${id}_${A.id}_left`, `stage=${id}&area=${i}&x0=${-(hw - 0.6)}&x1=${-(hw - 3.2)}`]);
      out.push([`${id}_${A.id}_right`, `stage=${id}&area=${i}&x0=${hw - 3.2}&x1=${hw - 0.6}`]);
      const b = A.break;
      if (b && b.part === 'floor') out.push([`${id}_${A.id}_break`, `stage=${id}&area=${i}&break=floor&x0=-2.6&x1=2.6&frames=26`]);
      else if (b && b.part === 'wall') {
        const side = b.side === 'left' ? 'left' : 'right', k = side === 'left' ? -1 : 1;
        const xa = k > 0 ? hw - 2.8 : -(hw - 0.5), xb = k > 0 ? hw - 0.5 : -(hw - 2.8);
        out.push([`${id}_${A.id}_break`, `stage=${id}&area=${i}&break=${side}&x0=${xa}&x1=${xb}&frames=30`]);
      }
    });
  }
  return out;
}
const SHOTS = [...autoShots(), ...EXTRA];

function requirePlaywright() {
  for (const t of ['playwright', '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright']) {
    try { return require(t); } catch { /* next */ }
  }
  throw new Error('playwright is not installed');
}
const MIME = { '.ico': 'image/x-icon', '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.bin': 'application/octet-stream', '.css': 'text/css', '.png': 'image/png' };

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
      if (ONLY && !name.includes(ONLY)) continue;
      const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
      const logs = [];
      // render probes assets/fighters/<id>/model.json and falls back to puppets: that 404 is expected
      page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) logs.push(m.text()); });
      page.on('pageerror', (e) => logs.push(String(e)));
      page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('/assets/fighters/')) logs.push(`${r.status()} ${r.url().replace(/^https?:\/\/[^/]+/, '')}`); });
      await page.goto(`http://127.0.0.1:${port}/tools/stagebuild/view/index.html?${q}`);
      await page.waitForFunction(() => window.__shot === true, null, { timeout: 180000 });
      const e = await page.evaluate(() => window.__error || '');
      const st = await page.evaluate(() => window.__stats || null);
      const file = path.join(OUT, `${name}.jpg`);
      await page.locator('canvas').screenshot({ path: file, type: 'jpeg', quality: 84 });
      if (e || logs.length) { bad++; console.log(`FAIL ${name}: ${e || logs.join(' | ')}`); }
      else console.log(`ok ${name}: render loaded [${st.stageFile}], ${st.drawCalls} draws, ${st.triangles} tris drawn -> ${path.relative(ROOT, file)}`);
      await page.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
