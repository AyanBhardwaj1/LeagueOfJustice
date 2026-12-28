// README clip capture (owner: readme). Drives the real game in headless Chromium under a virtual clock:
// requestAnimationFrame and performance.now are replaced so every rAF advances exactly 1/60 s, however
// slow software WebGL is on this machine. The sim is deterministic, so the same URL gives the same fight.
//
//   node tools/readme/capture.cjs --url "?mode=versus&test=cpu&level=6&seed=3" --out DIR
//        [--from 0] [--frames 240] [--every 2] [--w 960] [--h 540] [--settle 900] [--probe]
// Writes DIR/f00000.png ... and DIR/frames.json (frame, phase, health, combo per shot).
'use strict';
const path = require('node:path');
const fs = require('node:fs');
const ROOT = path.resolve(__dirname, '..', '..');
const { serve, launch, loadPlaywright } = require(path.join(ROOT, 'tests/smoke/lib.cjs'));

const A = {};
for (let i = 2; i < process.argv.length; i++) {
  const k = process.argv[i];
  if (k.startsWith('--')) { const n = process.argv[i + 1]; if (n === undefined || n.startsWith('--')) A[k.slice(2)] = true; else { A[k.slice(2)] = n; i++; } }
}
const url = A.url || '?mode=versus&test=cpu&level=6&seed=3';
const out = path.resolve(A.out || '/tmp/readme-capture');
const from = +(A.from || 0), frames = +(A.frames || 240), every = +(A.every || 2);
const W = +(A.w || 960), H = +(A.h || 540), settle = +(A.settle || 600);

const CLOCK = `(() => {
  const STEP = 1000 / 60 + 1e-4; let now = 0; let q = [];
  const realNow = performance.now.bind(performance);
  performance.now = () => now;
  Date.now = ((d) => () => 1767000000000 + now)(Date.now);
  window.requestAnimationFrame = (cb) => { q.push(cb); return q.length; };
  window.cancelAnimationFrame = () => {};
  window.__vc = {
    tick(n) { for (let i = 0; i < n; i++) { now += STEP; const run = q; q = []; for (const cb of run) { try { cb(now); } catch (e) { console.error(e); } } } return now; },
    get now() { return now; }, realNow,
  };
})();`;

(async () => {
  const pw = loadPlaywright();
  if (!pw) { console.error('playwright missing'); process.exit(1); }
  fs.mkdirSync(out, { recursive: true });
  const server = await serve(ROOT);
  const base = 'http://127.0.0.1:' + server.address().port + '/';
  const browser = await launch(pw);
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const logs = [];
  page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text()); });
  page.on('pageerror', (e) => logs.push('pageerror ' + e.message));
  await page.addInitScript(CLOCK);
  await page.goto(base + url, { waitUntil: 'load' });
  // pump frames until the match exists (loading happens on real time; the clock only moves when we tick)
  const t0 = Date.now();
  for (;;) {
    const ok = await page.evaluate(() => { window.__vc.tick(1); return !!(window.__loj && window.__loj.ready && window.__loj.state.mode); });
    if (ok) break;
    if (Date.now() - t0 > 60000) { console.error('match never started', logs.slice(0, 5)); process.exit(2); }
    await page.waitForTimeout(30);
  }
  await page.waitForTimeout(settle);
  // fast-forward without drawing (software GL is slow), then draw a pre-roll so camera, animation and effects settle
  const preroll = Math.min(from, +(A.preroll || 90));
  if (from - preroll > 0) {
    await page.evaluate((n) => {
      const R = window.__loj.renderer; const keep = R.frame; R.frame = () => {};
      for (let i = 0; i < n; i += 120) window.__vc.tick(Math.min(120, n - i));
      R.frame = keep;
    }, from - preroll);
  }
  if (preroll > 0) await page.evaluate((n) => window.__vc.tick(n), preroll);
  const info = [];
  const shots = Math.ceil(frames / every);
  for (let s = 0; s < shots; s++) {
    if (s > 0 || from === 0) await page.evaluate((n) => window.__vc.tick(n), s === 0 ? 1 : every);
    const v = await page.evaluate(() => { const v = window.__loj.view; return v ? { f: v.frame, ph: v.phase, r: v.round, t: v.timer, w: [v.wins[0], v.wins[1]], h: [v.p[0].health, v.p[1].health], c: [v.p[0].combo, v.p[1].combo], s: [v.p[0].state, v.p[1].state], mv: [v.p[0].move, v.p[1].move] } : null; });
    info.push(v);
    if (!A.probe) await page.screenshot({ path: path.join(out, 'f' + String(s).padStart(5, '0') + '.png') });
    if (s % 20 === 0) process.stdout.write('shot ' + s + '/' + shots + ' frame ' + (v && v.f) + ' ' + (v && v.ph) + '\n');
  }
  fs.writeFileSync(path.join(out, 'frames.json'), JSON.stringify({ url, from, every, info, errors: logs }, null, 0));
  await browser.close();
  server.close();
  if (logs.length) console.log('page errors:', logs.slice(0, 5));
})().catch((e) => { console.error(e); process.exit(1); });
