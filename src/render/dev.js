// League of Justice: render dev page driver. Owner: render.
// Two fighters cycle their moves through a scripted fake view (stubview.js) so every animation, effect
// and camera path can be looked at without the sim. URL: ?a=meridian&b=gravel_saint&stage=greybox
// &boxes=1 &hud=0 &q=auto|low|medium|high &auto=0 (paused; drive with window.__dev for screenshots)
// ?sim=1: the real sim instead, two CPUs (&lv=1..6, &seed=N) fighting a best of 3; &tag=a2,b2 makes it a 2v2 tag match.

import { createRenderer } from './renderer.js';
import { createStubView, createDirector, directorStep } from './stubview.js';
import { showcaseMoves, SHOWCASE_PLAN } from './kitfx.js';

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

// ?plan=fx: every kit effect in turn, through synthetic moves that carry move.fx (the real data path)
const fxShow = qs.get('plan') === 'fx';
if (fxShow) {
  for (const f of [fa, fb]) if (f) { f.moves = (f.moves || []).concat(showcaseMoves()); }
  if (fa) fa.fx = { dash: 'lightningDash', air: 'hover' };
}

// ?sim=1: a real match between two CPUs
const simMode = qs.get('sim') === '1';
const tagIds = qs.get('tag') ? qs.get('tag').split(',') : null;
const tapT = qs.get('tapT') === '1';
let SIM = null, partners = null;
if (simMode) {
  const [simM, viewM, loadM, cpuM, rulesJ] = await Promise.all([import('../sim/sim.js'), import('../sim/view.js'), import('../data/load.js'), import('../ai/cpu.js'), getJson('../../data/rules.json')]);
  if (tagIds) partners = await Promise.all(tagIds.map((id) => getJson('../../data/fighters/' + id + '.json')));
  const rules = loadM.compileRules(rulesJ);
  const comp = (j) => loadM.compileFighter(j, rules);
  const stage = st ? loadM.compileStage(st, rules) : null;
  const seed = +(qs.get('seed') || 5), lv = +(qs.get('lv') || 6);
  SIM = {
    simM, viewM,
    make() {
      const tag = !!partners;
      const F = tag ? [[comp(fa), comp(partners[0])], [comp(fb), comp(partners[1])]] : [comp(fa), comp(fb)];
      const J = tag ? [[fa, partners[0]], [fb, partners[1]]] : [fa, fb];
      const m = simM.createMatch({ fighters: F, rules, stage, seed, mode: tag ? 'tag' : 'versus' });
      const cpus = [0, 1].map((i) => tag ? cpuM.createCpu({ level: lv, player: i, mode: 'tag', rules: rulesJ, seed: seed * 7 + i, fighters: J })
        : cpuM.createCpu({ level: lv, player: i, mode: 'versus', rules: rulesJ, seed: seed * 7 + i, fighter: J[i], opponent: J[1 - i] }));
      return { m, cpus };
    },
  };
}

const R = createRenderer(canvas, { quality: qs.get('q') || 'auto', models: qs.get('models') !== '0' });
R.resize();
addEventListener('resize', () => R.resize());
await R.load({ fighters: [fa, fb], partners, stage: st });
if (qs.get('boxes') === '1') R.setOptions({ showBoxes: true });

const plan = fxShow ? SHOWCASE_PLAN : qs.get('plan') ? qs.get('plan').split(',') : undefined;
let director = createDirector([fa, fb], { plan, intro: qs.get('intro') ? +qs.get('intro') : 90 });
let viewA = SIM ? SIM.viewM.createView() : createStubView(), viewB = SIM ? SIM.viewM.createView() : createStubView();
let prev = viewA, now = viewB;
let match = SIM ? SIM.make() : null;
if (match) { SIM.viewM.fillView(match.m, prev); SIM.viewM.fillView(match.m, now); }
// events of all steps since the last render
const frameEv = { count: 0, data: new Int32Array(8 * 256) };

function step() {
  if (match) {
    // the real sim: the CPUs read the latest view, the sim steps, the older view object is refilled
    const t = prev; prev = now; now = t;
    const ev = match.m.events;
    let b0 = match.cpus[0].think(prev, ev), b1 = match.cpus[1].think(prev, ev);
    // &tapT=1: tap T for both now and then (the computer players rarely use their traits: doors, echo, Burr)
    if (tapT) { const f = prev.frame | 0; for (let i = 0; i < 2; i++) { const q = (f + i * 150) % 300; if (q < 2) { if (i) b1 = q === 0 ? 8 : 0; else b0 = q === 0 ? 8 : 0; } } }
    SIM.simM.step(match.m, b0, b1);
    SIM.viewM.fillView(match.m, now);
    for (let i = 0; i < ev.count && frameEv.count < 256; i++) { frameEv.data.set(ev.data.subarray(i * 8, i * 8 + 8), frameEv.count * 8); frameEv.count++; }
    if (now.phase === 'matchEnd' && !qs.get('noloop')) { match = SIM.make(); SIM.viewM.fillView(match.m, prev); SIM.viewM.fillView(match.m, now); }
    return;
  }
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
      `frame ${now.frame} ${now.phase}  p0 ${now.p[0].state} ${now.p[0].move}  p1 ${now.p[1].state} ${now.p[1].move}\nkit fx ${s.fxSegs} ribbons, ${R.debug.kit.live} live`;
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
    if (frame < now.frame) {
      if (match) { match = SIM.make(); SIM.viewM.fillView(match.m, prev); SIM.viewM.fillView(match.m, now); }
      else { director = createDirector([fa, fb], { plan }); viewA = createStubView(); viewB = createStubView(); prev = viewA; now = viewB; }
    }
    let guard = 0;
    while (now.frame < frame && guard++ < 60000) { step(); if (frame - now.frame > (window.__keepEv || 6)) frameEv.count = 0; }
  },
  render(n, alpha) { for (let i = 0; i < (n || 1); i++) render(alpha == null ? 1 : alpha); return R.stats; },
  /** Play to `frame` the way the game does: one step + one render per frame at a fixed 1/60 s (captures). */
  play(frame, lead) {
    paused = true;
    R.setOptions({ fixedDt: 1 / 60 });
    this.goto(Math.max(1, frame - (lead || 40)));
    let guard = 0;
    while (now.frame < frame && guard++ < 60000) { step(); render(1); }
    return R.stats;
  },
  stats() { return JSON.parse(JSON.stringify(R.stats)); },
  stop() { window.__devStop = true; },
};
