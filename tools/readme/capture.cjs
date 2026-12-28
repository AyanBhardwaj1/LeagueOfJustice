// README clip capture (owner: readme). Drives the real game in headless Chromium under a virtual clock:
// requestAnimationFrame and performance.now are replaced so every rAF advances exactly 1/60 s, however
// slow software WebGL is on this machine. The sim is deterministic, so the same URL gives the same fight.
//
//   node tools/readme/capture.cjs --url "?mode=versus&test=cpu&level=6&seed=3" --out DIR
//        [--from 0] [--frames 240] [--every 2] [--w 960] [--h 540] [--settle 900] [--probe]
//        [--ls '{"localStorage key":"value"}'] [--ready "js: started when true"]
//        [--until "js test on the view v, fast-forward until true"] [--max 6000] [--pre 150] [--setup "js run in the page once the match exists"] [--bits combo.json]
// --bits: JSON with a per-frame input word for player 1 (tools/readme/combo.mjs), and optionally bits2 for player 2; held as real key presses
// on the default keyboard layout, one sim frame at a time, so the clip shows exactly that sequence.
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
  // --ls '{"key":"value"}': localStorage set before the game loads (e.g. a story save to resume from)
  if (A.ls) await page.addInitScript((kv) => { try { for (const k in kv) localStorage.setItem(k, kv[k]); } catch (e) { /* no storage */ } }, JSON.parse(A.ls));
  await page.goto(base + url, { waitUntil: 'load' });
  // pump frames until the match exists (loading happens on real time; the clock only moves when we tick)
  const t0 = Date.now();
  for (;;) {
    // --ready "js": what counts as started (default: a match exists); story scenes have no match yet
    const ok = await page.evaluate((r) => { window.__vc.tick(1); return r ? !!(window.__loj && new Function('return (' + r + ');')()) : !!(window.__loj && window.__loj.ready && window.__loj.state.mode); }, A.ready || '');
    if (ok) break;
    if (Date.now() - t0 > 60000) { console.error('match never started', logs.slice(0, 5)); process.exit(2); }
    await page.waitForTimeout(30);
  }
  // the renderer's skinned models stream in after the fight starts (main.js RENDER_WAIT_MS); wait for them in real time
  for (let t = Date.now(); Date.now() - t < 120000;) {
    if (!(await page.evaluate(() => !!window.__loj.state.renderPending))) break;
    await page.waitForTimeout(500);
  }
  await page.waitForTimeout(settle);
  if (A.pre) await page.evaluate((n) => window.__vc.tick(n), +A.pre);   // let the round call pass first
  if (A.setup) { await page.evaluate(A.setup); await page.evaluate(() => window.__vc.tick(1)); }
  const scriptFile = A.bits ? JSON.parse(fs.readFileSync(A.bits, 'utf8')) : null;
  const script = scriptFile ? scriptFile.bits : null;
  const script2 = scriptFile && scriptFile.bits2 ? scriptFile.bits2 : [];   // optional: player 2's words too
  // contract section 3 bits -> default player 1 keys (src/input/bindings.js 'standard')
  const KEY = [[1, 'KeyU'], [2, 'KeyI'], [4, 'KeyO'], [8, 'KeyJ'], [16, 'KeyK'], [32, 'KeyL'], [64, 'Semicolon'], [128, 'KeyW'], [256, 'KeyS'], [512, 'KeyA'], [1024, 'KeyD'], [4096, 'KeyM'], [8192, 'Comma']];
  // player 2's default keys (arrows and the number pad)
  const KEY2 = [[1, 'Numpad4'], [2, 'Numpad5'], [4, 'Numpad6'], [8, 'Numpad1'], [16, 'Numpad2'], [32, 'Numpad3'], [64, 'Numpad0'], [128, 'ArrowUp'], [256, 'ArrowDown'], [512, 'ArrowLeft'], [1024, 'ArrowRight'], [4096, 'Numpad7'], [8192, 'Numpad8']];
  const held = new Set();
  async function applyKeys(keys, b) {
    for (const [bit, code] of keys) {
      const want = (b & bit) !== 0;
      if (want && !held.has(code)) { await page.keyboard.down(code); held.add(code); }
      if (!want && held.has(code)) { await page.keyboard.up(code); held.delete(code); }
    }
  }
  async function applyBits(fi) {
    await applyKeys(KEY, fi < script.length ? script[fi] : 0);
    if (script2.length) await applyKeys(KEY2, fi < script2.length ? script2[fi] : 0);
  }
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
  if (A.until) {   // keep fast-forwarding (no drawing) until a test on the view is true, e.g. a tag starts
    const hit = await page.evaluate(([expr, max]) => {
      const test = new Function('v', 'return (' + expr + ');');
      const R = window.__loj.renderer; const keep = R.frame; R.frame = () => {};
      let n = 0; while (n < max && !test(window.__loj.view)) { window.__vc.tick(1); n++; }
      R.frame = keep; return n < max ? window.__loj.view.frame : -1;
    }, [A.until, +(A.max || 6000)]);
    console.log('until: ' + (hit < 0 ? 'never true' : 'true at frame ' + hit));
    if (hit < 0) process.exit(3);
  }
  const info = [];
  if (A.probe) await page.evaluate(() => { window.__loj.renderer.frame = () => {}; });   // probe: timeline only, no drawing
  const total = script ? script.length : frames;
  const shots = Math.ceil(total / every);
  const skip = Math.min(+(A.skip || 0), script ? script.length : 0);   // script frames played without drawing first
  if (skip) {
    const lead = Math.min(skip, 8);   // the last few drawn (no shots) so the camera and effects catch up
    await page.evaluate(() => { const R = window.__loj.renderer; R.__keep = R.frame; R.frame = () => {}; });
    for (let fi = 0; fi < skip; fi++) {
      if (fi === skip - lead) await page.evaluate(() => { const R = window.__loj.renderer; R.frame = R.__keep; });
      await applyBits(fi); await page.evaluate(() => window.__vc.tick(1));
    }
  }
  const shotsLeft = script ? Math.ceil((script.length - skip) / every) : shots;
  for (let s = 0; s < shotsLeft; s++) {
    if (script) {
      for (let k = 0; k < every; k++) { const fi = skip + s * every + k; await applyBits(fi); await page.evaluate(() => window.__vc.tick(1)); }
    } else if (s > 0 || from === 0) await page.evaluate((n) => window.__vc.tick(n), s === 0 ? 1 : every);
    const v = await page.evaluate(() => { const v = window.__loj.view; if (!v) return null; const a = v.p[0], b = v.p[1]; return { f: v.frame, ph: v.phase, r: v.round, t: v.timer, w: [v.wins[0], v.wins[1]], h: [a.health, b.health], c: [a.combo, b.combo], cd: [a.comboDamage, b.comboDamage], s: [a.state, b.state], mv: [a.move, b.move], mf: [a.moveFrame, b.moveFrame], mp: [a.movePhase, b.movePhase], ml: [a.moveLength, b.moveLength], hs: [a.hitstun, b.hitstun], bs: [a.blockstun, b.blockstun], stop: v.hitstop, hsp: [a.hitstopSelf, b.hitstopSelf], in: [a.inputs, b.inputs], id: [a.id, b.id], tm: v.tag ? [0, 1].map((s) => { const t = v.team[s]; return [t.point, t.partner.id, t.partner.present ? t.partner.action : '', t.partner.health]; }) : null }; });
    info.push(v);
    if (!A.probe) await page.screenshot({ path: path.join(out, 'f' + String(s).padStart(5, '0') + '.png') });
    if (s % 20 === 0) process.stdout.write('shot ' + s + '/' + shotsLeft + ' frame ' + (v && v.f) + ' ' + (v && v.ph) + '\n');
  }
  fs.writeFileSync(path.join(out, 'frames.json'), JSON.stringify({ url, from, every, info, errors: logs }, null, 0));
  await browser.close();
  server.close();
  if (logs.length) console.log('page errors:', logs.slice(0, 5));
})().catch((e) => { console.error(e); process.exit(1); });
