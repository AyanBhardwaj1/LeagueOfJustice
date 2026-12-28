// League of Justice: render dev page driver. Owner: render.
// Two fighters cycle their moves through a scripted fake view (stubview.js) so every animation, effect
// and camera path can be looked at without the sim. URL: ?a=meridian&b=gravel_saint&stage=greybox
// &boxes=1 &hud=0 &q=auto|low|medium|high &auto=0 (paused; drive with window.__dev for screenshots)

import { createRenderer } from './renderer.js';
import { createStubView, createDirector, directorStep } from './stubview.js';

const qs = new URLSearchParams(location.search);
const canvas = document.getElementById('gl');
const hud = document.getElementById('hud');
if (qs.get('hud') === '0') { hud.classList.add('off'); document.getElementById('keys').style.display = 'none'; }

async function getJson(url) {
  try { const r = await fetch(url); if (!r.ok) return null; return await r.json(); } catch (e) { return null; }
}

const ids = [qs.get('a') || 'meridian', qs.get('b') || 'gravel_saint'];
const stageId = qs.get('stage') || 'greybox';
const [fa, fb, st] = await Promise.all([getJson('../../data/fighters/' + ids[0] + '.json'), getJson('../../data/fighters/' + ids[1] + '.json'), getJson('../../data/stages/' + stageId + '.json')]);

const R = createRenderer(canvas, { quality: qs.get('q') || 'auto', models: qs.get('models') !== '0' });
R.resize();
addEventListener('resize', () => R.resize());
await R.load({ fighters: [fa, fb], stage: st });
if (qs.get('boxes') === '1') R.setOptions({ showBoxes: true });

const plan = qs.get('plan') ? qs.get('plan').split(',') : undefined;
let director = createDirector([fa, fb], { plan, intro: qs.get('intro') ? +qs.get('intro') : 90 });
let viewA = createStubView(), viewB = createStubView();
let prev = viewA, now = viewB;
// events of all steps since the last render
const frameEv = { count: 0, data: new Int32Array(8 * 256) };

function step() {
  // prev <- now, now <- next (copy so both views stay valid)
  const t = prev; prev = now; now = t;
  copyInto(now, prev);
  const e = directorStep(director, now);
  for (let i = 0; i < e.count && frameEv.count < 256; i++) {
    frameEv.data.set(e.data.subarray(i * 8, i * 8 + 8), frameEv.count * 8); frameEv.count++;
  }
}
function copyInto(dst, src) {
  dst.frame = src.frame; dst.phase = src.phase; dst.round = src.round; dst.timer = src.timer; dst.hitstop = src.hitstop; dst.superBy = src.superBy;
  dst.stage.area = src.stage.area; dst.stage.wallBroken = src.stage.wallBroken; dst.stage.cracks = src.stage.cracks;
  for (let i = 0; i < 2; i++) {
    const a = dst.p[i], b = src.p[i];
    for (const k in b) { const v = b[k]; if (v && typeof v === 'object' && v.set && v.length !== undefined) a[k].set(v); else a[k] = v; }
  }
  for (let i = 0; i < 16; i++) Object.assign(dst.ents[i], src.ents[i]);
}

let paused = qs.get('auto') === '0', speed = 1, acc = 0, last = performance.now(), boxes = qs.get('boxes') === '1';
const QS = ['auto', 'low', 'medium', 'high']; let qi = Math.max(0, QS.indexOf(qs.get('q') || 'auto'));
addEventListener('keydown', (e) => {
  if (e.key === ' ') paused = !paused;
  else if (e.key === '.') { step(); }
  else if (e.key === 'b') { boxes = !boxes; R.setOptions({ showBoxes: boxes }); }
  else if (e.key === 'h') hud.classList.toggle('off');
  else if (e.key === 'q') { qi = (qi + 1) % QS.length; R.setOptions({ quality: QS[qi] }); }
  else if (e.key === '1') speed = 1; else if (e.key === '2') speed = 0.25; else if (e.key === '3') speed = 0.1;
});

let hudT = 0;
function render(alpha) {
  R.frame(prev, now, alpha, frameEv);
  frameEv.count = 0;
}
function loop(t) {
  const dt = Math.min(250, t - last); last = t;
  if (!paused) {
    acc += dt * speed;
    let n = 0;
    while (acc >= 1000 / 60 && n < 4) { step(); acc -= 1000 / 60; n++; }
    if (n === 4) acc = 0;
  }
  render(paused ? 1 : acc / (1000 / 60));
  if (t - hudT > 250 && !hud.classList.contains('off')) {
    hudT = t;
    const s = R.stats;
    hud.textContent = `League of Justice render dev\n${s.gpuName}\nfps ${s.fps}  cpu ${s.cpuMs} ms  gpu ${s.gpuMs < 0 ? 'n/a' : s.gpuMs + ' ms'}\n` +
      `draws ${s.drawCalls}  tris ${(s.triangles / 1000).toFixed(1)}k\ninternal ${s.internalW}x${s.internalH} (${(s.pixels / 1e6).toFixed(2)} MP) scale ${s.scale} dpr ${s.dpr}\n` +
      `quality ${s.quality} msaa ${s.samples} shadow ${s.shadowSize} targets ${s.targetMB} MB\n` +
      `frame ${now.frame} ${now.phase}  p0 ${now.p[0].state} ${now.p[0].move}  p1 ${now.p[1].state} ${now.p[1].move}`;
  }
  if (!window.__devStop) requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// For screenshots / tests: advance the script deterministically and render a few frames.
window.__dev = {
  R, get view() { return now; }, director: () => director,
  pause() { paused = true; },
  advance(n) { for (let i = 0; i < n; i++) step(); },
  goto(frame) {
    paused = true;
    if (frame < now.frame) { director = createDirector([fa, fb], { plan }); viewA = createStubView(); viewB = createStubView(); prev = viewA; now = viewB; }
    while (now.frame < frame) { step(); if (frame - now.frame > (window.__keepEv || 6)) frameEv.count = 0; }
  },
  render(n, alpha) { for (let i = 0; i < (n || 1); i++) render(alpha == null ? 1 : alpha); return R.stats; },
  stats() { return JSON.parse(JSON.stringify(R.stats)); },
  stop() { window.__devStop = true; },
};
