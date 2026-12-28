// Kit effects tests (owner: render). Node only: no GL. Run: node --expose-gc tests/render/kitfx.test.mjs
// Every effect and projectile look compiles from a move's fx tag, every fighter's fx tags are known names,
// the whole showcase (dev.html?plan=fx) runs finite inside the pool caps, tag slot swaps work, and the
// per-frame path allocates nothing.

import { readFileSync, readdirSync } from 'node:fs';
import { PerformanceObserver, constants } from 'node:perf_hooks';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAnimator, updateAnimator, emitAnimator } from '../../src/render/animator.js';
import { createKitFx, compileKit, clearKit, updateKit, swapKitSlots, showcaseMoves, SHOWCASE_PLAN, EFFECT_NAMES, PROJ_NAMES } from '../../src/render/kitfx.js';
import { createFx, updateFx, updateDebris } from '../../src/render/fx.js';
import { createBatch, BLOB_FLOATS, CAPS_FLOATS } from '../../src/render/inst.js';
import { createStubView, createDirector, directorStep, copyView } from '../../src/render/stubview.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
let passed = 0, failed = 0;
function check(name, cond, why) { if (cond) { passed++; console.log('ok ' + name); } else { failed++; console.log('FAIL ' + name + (why ? ' ' + why : '')); } }
const json = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const finite = (a, n) => { for (let i = 0; i < n; i++) if (!Number.isFinite(a[i])) return false; return true; };

// ---------------------------------------------------------------- every name compiles
{
  const K = createKitFx();
  const mv = (id, fx, proj) => ({ id, startup: 8, active: 10, recovery: 12, anim: 'palmHigh', fx, projectile: proj });
  const moves = EFFECT_NAMES.map((n, i) => mv('e' + i, n)).concat(PROJ_NAMES.map((n, i) => mv('p' + i, null, { speed: 6, life: 40, fx: n })));
  const found = compileKit(K, 0, { id: 'all', moves, fx: { dash: 'lightningDash', air: 'hover', run: 'afterimage' } });
  check('every effect name compiles (' + EFFECT_NAMES.length + ')', EFFECT_NAMES.every((n) => found.includes(n) || found.includes(n.replace(/s$/, ''))), found.join(' '));
  check('every projectile look compiles (' + PROJ_NAMES.length + ')', found.filter((f) => f.startsWith('proj:')).length === PROJ_NAMES.length);
  check('fighter fx (dash, air, run) compile', K.fighter[0].dash && K.fighter[0].air && K.fighter[0].run);
  // object form with options, a list, and a fake that looks like another move
  const K2 = createKitFx();
  const f2 = compileKit(K2, 1, { id: 'opts', moves: [
    mv('a', { name: 'energyBeam', from: 'feet', to: 'ceiling', color: '#ffd21a' }),
    mv('b', ['vines', 'spores']),
    mv('c', null, { speed: 7, life: 60, fx: 'streamers' }),
    mv('d', null, { speed: 7, life: 60, fake: true, looksLike: 'c' }),
  ] });
  check('object form, list form and looksLike compile', f2.length === 5 && K2.proj[1].get('d') && K2.proj[1].get('d').fake && K2.proj[1].get('d').name === 'streamers', f2.join(' '));
}

// ---------------------------------------------------------------- the roster's fx tags are all known
{
  const unknown = [];
  let tags = 0;
  for (const f of readdirSync(join(root, 'data/fighters')).filter((x) => x.endsWith('.json'))) {
    const j = json('data/fighters/' + f);
    const names = [];
    for (const m of j.moves || []) {
      if (m.fx != null) for (const r of (Array.isArray(m.fx) ? m.fx : [m.fx])) names.push(typeof r === 'string' ? r : r.name);
      if (m.projectile && m.projectile.fx != null) names.push('proj:' + (typeof m.projectile.fx === 'string' ? m.projectile.fx : m.projectile.fx.name));
    }
    if (j.fx) for (const k of ['dash', 'air', 'run']) if (j.fx[k]) names.push(typeof j.fx[k] === 'string' ? j.fx[k] : j.fx[k].name);
    tags += names.length;
    const K = createKitFx();
    const found = compileKit(K, 0, j);
    for (const n of names) if (!found.includes(n) && !unknown.includes(f + ':' + n)) unknown.push(f.replace('.json', '') + ':' + n);
  }
  check('every fx tag in data/fighters is a known effect (' + tags + ' tags)', unknown.length === 0, unknown.join(' '));
}

// ---------------------------------------------------------------- the showcase, headless
const fa = json('data/fighters/meridian.json'), fb = json('data/fighters/gravel_saint.json');
fa.moves = fa.moves.concat(showcaseMoves()); fb.moves = fb.moves.concat(showcaseMoves());
fa.fx = { dash: 'lightningDash', air: 'hover' };
const anims = [createAnimator(fa, 0), createAnimator(fb, 1)];
const K = createKitFx(); compileKit(K, 0, fa); compileKit(K, 1, fb);
const F = createFx(); const Bb = createBatch(640, BLOB_FLOATS), Cb = createBatch(96, CAPS_FLOATS);
const D = createDirector([fa, fb], { plan: SHOWCASE_PLAN, intro: 90 });
const ctx = { vn: null, anims, floorY: 0, wallL: -6, wallR: 6, ox: 0, oy: 0, oz: 0, dt: 1 / 60, t: 0, advanced: true, frozen0: false, frozen1: false, fx: F, Bb, Cb, events: null };
// record the director's views first (the stub allocates; the renderer's path must not)
const recP = [], recN = [], recE = [];
{
  const prev = createStubView(), now = createStubView();
  for (let f = 0; f < 6000 && D.lap === 0; f++) {
    copyView(prev, now); const ev = directorStep(D, now);
    const a = createStubView(), b = createStubView(); copyView(a, prev); copyView(b, now);
    recP.push(a); recN.push(b); recE.push({ count: ev.count, data: ev.data.slice() });
  }
}
const N = recN.length;
const seen = new Set();
let bad = '', maxAdd = 0, maxAlpha = 0, maxSlots = 0;
function run(n, watch) {
  for (let j = 0; j < n; j++) {
    const f = j % N, p = recP[f], v = recN[f];
    if (f === 0) clearKit(K);
    Bb.n = 0; Cb.n = 0;
    for (let i = 0; i < 2; i++) { updateAnimator(anims[i], p.p[i], v.p[i], 1, v.frame, v.hitstop > 0, j / 60, 1 / 60, 0, 0, 0); emitAnimator(anims[i], Bb, Cb); }
    ctx.vn = v; ctx.t = j / 60; ctx.events = recE[f]; ctx.frozen0 = v.hitstop > 0 || v.p[0].hitstopSelf > 0; ctx.frozen1 = v.hitstop > 0 || v.p[1].hitstopSelf > 0;
    updateKit(K, ctx); updateFx(F, 1 / 60); updateDebris(F, 1 / 60, 0, Bb);
    if (watch) {
      if (K.add.n > maxAdd) maxAdd = K.add.n; if (K.alpha.n > maxAlpha) maxAlpha = K.alpha.n; if (K.live > maxSlots) maxSlots = K.live;
      if (!bad && (!finite(K.add.inst, K.add.n * 16) || !finite(K.alpha.inst, K.alpha.n * 16))) bad = 'frame ' + f + ' ' + v.p[0].move + ' ' + v.p[1].move;
      for (let i = 0; i < 2; i++) if (v.p[i].move.startsWith('fx:') && K.add.n + K.alpha.n > 0) seen.add(v.p[i].move);
    }
  }
}
run(N, true);
const all = showcaseMoves().map((m) => m.id);
const quiet = ['fx:gas', 'fx:frostBreath', 'fx:hover'];   // particles only, or shown by the fighter's air fx
const missing = all.filter((id) => !seen.has(id) && !quiet.includes(id));
check('showcase: ' + N + ' frames, every effect drew segments (' + seen.size + ' of ' + all.length + ')', missing.length === 0, 'none for ' + missing.join(' '));
check('showcase: segments finite', !bad, bad);
check('showcase: pools under caps (add ' + maxAdd + '/640, alpha ' + maxAlpha + '/320, slots ' + maxSlots + '/40)', maxAdd < 640 && maxAlpha < 320 && maxSlots < 40);

// ---------------------------------------------------------------- tag slot swap
{
  const Kt = createKitFx();
  compileKit(Kt, 0, { id: 'a', moves: [{ id: 'x', startup: 5, active: 5, recovery: 5, fx: 'vines' }] });
  compileKit(Kt, 2, { id: 'b', moves: [{ id: 'y', startup: 5, active: 5, recovery: 5, fx: 'heatBeam' }], fx: { air: 'hover' } });
  swapKitSlots(Kt, 0);
  check('tag: swapKitSlots puts the partner\'s kit on point', Kt.moves[0].has('y') && Kt.moves[2].has('x') && Kt.fighter[0].air && !Kt.fighter[2].air);
}

// ---------------------------------------------------------------- zero allocation
if (typeof global.gc === 'function') {
  // Warm up until every effect function is optimized: each one only runs while its effect is live, so the
  // rarer ones reach TurboFan late; until then V8's baseline tiers box doubles (a few KB per effect frame).
  run(N * 16, false);
  global.gc(); global.gc();
  const h0 = process.memoryUsage().heapUsed;
  let minor = 0;
  const obs = new PerformanceObserver((list) => { for (const e of list.getEntries()) if (e.detail && e.detail.kind === constants.NODE_PERFORMANCE_GC_MINOR) minor++; });
  obs.observe({ entryTypes: ['gc'] });
  run(N * 3, false);
  await new Promise((r) => setTimeout(r, 50));
  obs.disconnect();
  global.gc(); global.gc();
  const grew = process.memoryUsage().heapUsed - h0;
  check('kit effects allocate nothing per frame once optimized (' + N * 3 + ' frames: ' + minor + ' minor GCs, ' + (grew / 1024).toFixed(1) + ' KB kept)', minor <= 1 && grew < 192 * 1024);
} else console.log('skip zero allocation (run with --expose-gc)');

console.log(passed + ' passed, ' + failed + ' failed');
process.exitCode = failed ? 1 : 0;
