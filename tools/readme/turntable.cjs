// Turntable for the README's models section (owner: readme). Opens the fighter viewer
// (tools/charbuild/viewer.html) once per fighter under a virtual clock, turns the camera round the model in even
// steps and screenshots each one. tools/readme/turntable.py then lays the shots out as an animated grid.
//
//   node tools/readme/turntable.cjs --out DIR [--ids meridian,caber,...] [--steps 36] [--w 240] [--h 360]
//        [--pose relaxed] [--pitch 4] [--start 0] [--mask]
// Writes DIR/<id>/t000.png ... and DIR/turntable.json (ids, steps, triangle counts).
// --mask: no floor and a pure magenta clear, for outlines (tools/readme/modelsil.py traces them for roster.svg).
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
const out = path.resolve(A.out || '/tmp/readme-turntable');
const ids = (A.ids || 'meridian,gravel_saint,the_curfew,kiln,sable_choir,caber,tremolo,the_regent').split(',');
const steps = +(A.steps || 36), W = +(A.w || 240), H = +(A.h || 360);
const pose = A.pose || 'relaxed', pitch = +(A.pitch === undefined ? 4 : A.pitch), start = +(A.start || 0);
// the viewer draws its floor as the only 4-vertex triangle strip, and clears to its backdrop colour
const MASK = `(() => {
  const P = WebGL2RenderingContext.prototype, draw = P.drawArrays, clear = P.clearColor;
  P.drawArrays = function (mode, first, count) { if (mode === this.TRIANGLE_STRIP && count === 4) return; return draw.call(this, mode, first, count); };
  P.clearColor = function () { return clear.call(this, 1, 0, 1, 1); };
})();`;

// every rAF is one tick we run ourselves, so a shot is taken only after the frame for its angle has drawn
const CLOCK = `(() => {
  let now = 0, q = [];
  performance.now = () => now;
  window.requestAnimationFrame = (cb) => { q.push(cb); return q.length; };
  window.cancelAnimationFrame = () => {};
  window.__vc = { tick(n) { for (let i = 0; i < n; i++) { now += 1000 / 60; const run = q; q = []; for (const cb of run) cb(now); } } };
})();`;

(async () => {
  const pw = loadPlaywright();
  if (!pw) { console.error('playwright missing'); process.exit(1); }
  const server = await serve(ROOT);
  const base = 'http://127.0.0.1:' + server.address().port + '/';
  const browser = await launch(pw);
  const meta = { ids, steps, w: W, h: H, pose, models: {} };
  try {
    for (const id of ids) {
      const dir = path.join(out, id); fs.mkdirSync(dir, { recursive: true });
      const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
      const logs = []; page.on('pageerror', (e) => logs.push(e.message));
      await page.addInitScript(CLOCK);
      if (A.mask) await page.addInitScript(MASK);
      await page.goto(`${base}tools/charbuild/viewer.html?id=${id}&ui=0&w=${W}&h=${H}&view=full&pose=${pose}&pitch=${pitch}`);
      const t0 = Date.now();
      for (;;) {   // the model loads in real time; keep the clock moving until the viewer has drawn three frames
        const ok = await page.evaluate(() => { window.__vc.tick(1); return window.__ready === true; });
        if (ok) break;
        if (Date.now() - t0 > 150000) { console.error(id, 'never ready', logs.slice(0, 3)); process.exit(2); }
        await page.waitForTimeout(50);
      }
      for (let s = 0; s < steps; s++) {
        await page.evaluate((yaw) => { window.__viewer.state.yaw = yaw; window.__vc.tick(1); }, start + s * 360 / steps);
        await page.screenshot({ path: path.join(dir, 't' + String(s).padStart(3, '0') + '.png') });
      }
      meta.models[id] = await page.evaluate(() => { const J = window.__viewer.inst.model ? window.__viewer.inst.model.json : null; return { stats: document.getElementById('stats').textContent.split('\n')[0], height: J ? J.height : null }; });
      console.log(id, ((Date.now() - t0) / 1000).toFixed(1) + 's', meta.models[id].stats, logs.slice(0, 2).join(' | '));
      await page.close();
    }
  } finally {
    fs.writeFileSync(path.join(out, 'turntable.json'), JSON.stringify(meta, null, 1));
    await browser.close(); server.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
