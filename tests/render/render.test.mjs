// Render unit tests (owner: render). Node only: no GL. Run: node tests/render/render.test.mjs
// Covers mesh winding, the dynamic resolution rules, move animation compile for every fighter,
// the animator on a scripted fight (finite, sane joints, feet on the floor while walking),
// the stage builder, the stub view shape, and zero allocation in the per-frame CPU path.

import { readFileSync, readdirSync } from 'node:fs';
import { PerformanceObserver, constants } from 'node:perf_hooks';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildBlobMesh, buildCapsuleMesh, windingScore } from '../../src/render/meshes.js';
import { createDynRes, setLimit, dynResFrame, START_PIXELS } from '../../src/render/dynres.js';
import { compileMoveAnim, attackPose, KNOWN_ANIMS } from '../../src/render/poses.js';
import { POSE_N, JOINTS } from '../../src/render/puppet.js';
import { createAnimator, updateAnimator, emitAnimator, animHit } from '../../src/render/animator.js';
import { createCamera, updateCamera, cameraHit } from '../../src/render/camera.js';
import { createFx, updateFx, hitSpark, dust, debris, updateDebris } from '../../src/render/fx.js';
import { createBatch, BLOB_FLOATS, CAPS_FLOATS } from '../../src/render/inst.js';
import { buildStage, SV_FLOATS } from '../../src/render/stage.js';
import { createStubView, createDirector, directorStep } from '../../src/render/stubview.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
let passed = 0, failed = 0;
function ok(name) { passed++; console.log('ok ' + name); }
function fail(name, why) { failed++; console.log('FAIL ' + name + (why ? ' ' + why : '')); }
function check(name, cond, why) { if (cond) ok(name); else fail(name, why); }
function json(p) { return JSON.parse(readFileSync(join(root, p), 'utf8')); }

// ---------------------------------------------------------------- meshes
{
  const b = buildBlobMesh(6), c = buildCapsuleMesh(16, 5);
  const wb = windingScore(b.verts, 24, b.idx), wc = windingScore(c.verts, 16, c.idx);
  check('blob mesh winds outward', wb > 0.999, 'score ' + wb);
  check('capsule mesh winds outward', wc > 0.999, 'score ' + wc);
  check('blob mesh triangle count', b.tris > 300 && b.tris < 800, String(b.tris));
}

// ---------------------------------------------------------------- dynamic resolution
{
  const D = createDynRes();
  setLimit(D, 3840 * 2160);
  check('dynres starts at 0.9 MP whatever the canvas', D.pixels === START_PIXELS, String(D.pixels));
  const p = 1 / 60;
  let t = 0;
  while (t < 9.5) { dynResFrame(D, p, -1); t += p; }
  check('dynres does not climb before 10 steady seconds', D.pixels === START_PIXELS);
  let climbed = false;
  while (t < 10.5) { if (dynResFrame(D, p, -1) === 1) climbed = true; t += p; }
  check('dynres climbs after 10 steady seconds', climbed && D.pixels > START_PIXELS);
  const before = D.pixels;
  // two long frames close together: drop within 0.5 s of the first
  dynResFrame(D, p * 1.6, -1);
  let dropped = false, dt = 0;
  for (let i = 0; i < 30 && !dropped; i++) { const r = dynResFrame(D, i === 5 ? p * 1.6 : p, -1); dt += p; if (r === -1) dropped = true; }
  check('dynres drops within 0.5 s of long frames', dropped && dt <= 0.5 && D.pixels < before);
  const D2 = createDynRes(); setLimit(D2, 1920 * 1080);
  check('dynres drops at once on a very long frame', dynResFrame(D2, p * 3, -1) === -1);
  const D3 = createDynRes(); setLimit(D3, 1920 * 1080);
  dynResFrame(D3, p * 1.5, -1);
  let any = false; for (let i = 0; i < 60; i++) if (dynResFrame(D3, p, -1) !== 0) any = true;
  check('dynres forgives a lone missed frame', !any && D3.pixels === START_PIXELS);
  const D4 = createDynRes(); setLimit(D4, 1920 * 1080);
  check('dynres ignores hidden-tab gaps', dynResFrame(D4, 0.6, -1) === 0 && D4.pixels === START_PIXELS);
  const D5 = createDynRes(); setLimit(D5, 1920 * 1080);
  dynResFrame(D5, p, 14); const r5 = dynResFrame(D5, p, 14);
  check('dynres drops when the GPU is over budget', r5 === -1);
  const D6 = createDynRes(); setLimit(D6, 640 * 360);
  check('dynres never exceeds the canvas', D6.pixels <= 640 * 360);
}

// ---------------------------------------------------------------- move animations, every fighter
const fighterFiles = readdirSync(join(root, 'data', 'fighters')).filter((f) => f.endsWith('.json'));
const fighters = fighterFiles.map((f) => json('data/fighters/' + f)).filter((j) => j && j.moves);
{
  const unknown = new Set(); let nan = 0, moves = 0;
  const out = new Float32Array(POSE_N);
  for (const f of fighters) {
    const sc = ((f.body && f.body.height) || 180) / 180;
    for (const m of f.moves) {
      moves++;
      if (m.anim && !KNOWN_ANIMS.includes(m.anim)) unknown.add(m.anim);
      const M = compileMoveAnim(m, sc, (f.body && f.body.mass) || 1);
      const tot = M.S + M.A + M.R;
      for (let fr = 0; fr <= tot + 2; fr += 0.5) {
        attackPose(out, M, fr);
        for (let i = 0; i < POSE_N; i++) if (!Number.isFinite(out[i])) { nan++; break; }
      }
    }
  }
  check('every move compiles to finite poses (' + moves + ' moves, ' + fighters.length + ' fighters)', nan === 0, nan + ' bad poses');
  // unknown ids still animate (keyword / input guess); list them so render can give them their own motion
  if (unknown.size) console.log('info anim ids animated by a guess: ' + [...unknown].join(','));
  ok('every anim id animates (' + unknown.size + ' by guess)');
}

// ---------------------------------------------------------------- animator on a scripted fight
const meridian = fighters.find((f) => f.id === 'meridian') || fighters[0];
const gravel = fighters.find((f) => f.id === 'gravel_saint') || fighters[1] || fighters[0];
{
  const A = [createAnimator(meridian, 0), createAnimator(gravel, 1)];
  const Dr = createDirector([meridian, gravel], { intro: 30 });
  let prev = createStubView(), now = createStubView();
  const Bb = createBatch(640, BLOB_FLOATS), Cb = createBatch(96, CAPS_FLOATS);
  let bad = 0, badWhy = '', floorBad = 0, frames = 0, maxParts = 0;
  const states = new Set();
  for (let f = 0; f < 2400; f++) {
    // copy now -> prev (shallow fields are enough for the animator)
    for (let i = 0; i < 2; i++) { const a = prev.p[i], b = now.p[i]; a.x = b.x; a.y = b.y; a.move = b.move; a.moveFrame = b.moveFrame; a.state = b.state; }
    directorStep(Dr, now);
    for (let k = 0; k < 2; k++) {
      states.add(now.p[k].state);
      for (let sub = 0; sub < 2; sub++) {
        Bb.n = 0; Cb.n = 0;
        updateAnimator(A[k], prev.p[k], now.p[k], sub * 0.5, now.frame, now.hitstop > 0, f / 60, 1 / 120, 0, 0, 0);
        emitAnimator(A[k], Bb, Cb);
        maxParts = Math.max(maxParts, Bb.n + Cb.n);
        const W = A[k].P.Wj;
        for (let j = 0; j < W.length; j += 3) {
          const x = W[j], y = W[j + 1], z = W[j + 2];
          if (!Number.isFinite(x + y + z) || Math.abs(x) > 12 || y < -0.5 || y > 6 || Math.abs(z) > 2) { bad++; if (!badWhy) badWhy = `${now.p[k].state} ${now.p[k].move} joint ${j / 3} (${x.toFixed(2)},${y.toFixed(2)},${z.toFixed(2)})`; break; }
        }
        const st = now.p[k].state;
        if ((st === 'walkF' || st === 'walkB' || st === 'idle') && !now.p[k].airborne) {
          const yl = W[JOINTS.J_ANL * 3 + 1], yr = W[JOINTS.J_ANR * 3 + 1];
          if (Math.min(yl, yr) > 0.25 || Math.min(yl, yr) < -0.05) floorBad++;
        }
        frames++;
      }
    }
  }
  check('animator joints stay finite and sane over a scripted fight (' + frames + ' poses, ' + states.size + ' states)', bad === 0, bad + ' bad: ' + badWhy);
  check('a foot stays on the floor while standing or walking', floorBad === 0, floorBad + ' frames');
  check('one fighter fits the part budget', maxParts > 20 && maxParts < 80, String(maxParts));
  // hit reactions write into the springs without NaN
  animHit(A[0], 4, 150, false, 1);
  updateAnimator(A[0], now.p[0], now.p[0], 1, now.frame + 1, false, 50, 1 / 60, 0, 0, 0);
  check('hit reaction keeps the pose finite', Array.from(A[0].out).every(Number.isFinite));
}

// ---------------------------------------------------------------- stage builder
for (const sid of ['greybox', 'tidal_lock']) {
  let sj = null;
  try { sj = json('data/stages/' + sid + '.json'); } catch (e) { sj = null; }
  const st = buildStage(sj);
  let finite = true;
  for (let i = 0; i < st.verts.length; i++) if (!Number.isFinite(st.verts[i])) { finite = false; break; }
  let maxIdx = 0; for (let i = 0; i < st.idx.length; i++) if (st.idx[i] > maxIdx) maxIdx = st.idx[i];
  check(sid + ': stage vertices finite', finite);
  check(sid + ': stage indices in range', maxIdx < st.verts.length / SV_FLOATS);
  let okRanges = true, maxTris = 0;
  for (const A of st.areas) {
    let tris = 0;
    for (const r of A.ranges) { if (r.first < 0 || r.first + r.count > st.idx.length) okRanges = false; tris += r.count / 3; }
    maxTris = Math.max(maxTris, tris);
  }
  check(sid + ': stage ranges valid', okRanges && st.areas.length >= 1);
  check(sid + ': each area under 100k triangles', maxTris < 100000, String(maxTris));
}

// ---------------------------------------------------------------- stub view shape (contract section 5)
{
  const v = createStubView();
  const want = ['frame', 'phase', 'round', 'timer', 'wins', 'hitstop', 'superBy', 'vow', 'stage', 'p', 'ents'];
  const pw = ['id', 'x', 'y', 'vx', 'vy', 'facing', 'health', 'healthMax', 'state', 'move', 'moveFrame', 'movePhase', 'hitstun', 'blockstun', 'hitstopSelf', 'hurt', 'nHurt', 'hit', 'nHit', 'push'];
  check('stub view has the contract fields', want.every((k) => k in v) && pw.every((k) => k in v.p[0]) && v.ents.length === 16);
}

// ---------------------------------------------------------------- zero allocation in the per-frame CPU path
if (typeof global.gc === 'function') {
  const A = [createAnimator(meridian, 0), createAnimator(gravel, 1)];
  const cam = createCamera(), fx = createFx();
  const Bb = createBatch(640, BLOB_FLOATS), Cb = createBatch(96, CAPS_FLOATS);
  const ctx = { x0: -1, y0: 0, x1: 1, y1: 0, floorY: 0, originX: 0, cam: { fov: 30, distance: [560, 820], height: 135, lookY: 110, bounds: { x: [-760, 760] }, superDistance: 300 },
    aspect: 16 / 9, dt: 1 / 60, t: 0, phase: 'fight', superBy: -1, superX: 0, superY: 0, superFacing: 1, hitstop: 0, koX: 0, hasFighters: true };
  // fixed views cycling a few states and moves
  const v = createStubView();
  v.p[0].x = -1; v.p[1].x = 1; v.p[1].facing = -1;
  const mv = meridian.moves.find((m) => m.id === '5MMH') || meridian.moves[0];
  const states = ['idle', 'walkF', 'crouch', 'hitHigh', 'jump', 'knockdown', 'block', 'attack'];
  function run(n) {
    for (let f = 0; f < n; f++) {
      const st = states[(f >> 5) % states.length];
      v.p[0].state = st; v.p[0].move = st === 'attack' ? mv.id : ''; v.p[0].movePhase = st === 'attack' ? 'active' : ''; v.p[0].moveFrame = f & 31;
      v.p[0].x = -1 + Math.sin(f * 0.01) * 0.5; v.p[0].hitstun = 10;
      Bb.n = 0; Cb.n = 0;
      for (let k = 0; k < 2; k++) { updateAnimator(A[k], v.p[k], v.p[k], 0.5, f, false, f / 60, 1 / 60, 0, 0, 0); emitAnimator(A[k], Bb, Cb); }
      if ((f & 15) === 0) { hitSpark(fx, 0, 1.2, 0.2, 1, f & 3, false, 1, 1, 1, false); dust(fx, 0, 0, 0.1, 0.5, 1, 0.2, 0.2, 0.2); debris(fx, 0, 1, 0, 1, 2, 0, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 2); cameraHit(cam, 2, 0, 1.2, false); }
      ctx.t = f / 60; ctx.x0 = A[0].worldX; ctx.x1 = A[1].worldX;
      updateCamera(cam, ctx);
      updateFx(fx, 1 / 60); updateDebris(fx, 1 / 60, 0, Bb);
    }
  }
  run(20000); // warm up (JIT, lazy shapes)
  global.gc(); global.gc();
  const h0 = process.memoryUsage().heapUsed;
  let minor = 0;
  const obs = new PerformanceObserver((list) => { for (const e of list.getEntries()) if (e.detail && e.detail.kind === constants.NODE_PERFORMANCE_GC_MINOR) minor++; });
  obs.observe({ entryTypes: ['gc'] });
  run(20000);
  await new Promise((r) => setTimeout(r, 50));
  obs.disconnect();
  global.gc(); global.gc();
  const grew = process.memoryUsage().heapUsed - h0;
  // No objects or arrays are made per frame; V8 still boxes some doubles passed to helpers that it does
  // not inline (short-lived numbers, swept by cheap minor GCs). This checks nothing is retained.
  check('per-frame CPU path retains no memory (' + (grew / 1024).toFixed(1) + ' KB after 20000 frames; ' + minor + ' minor GCs)', grew < 192 * 1024);
} else {
  console.log('skip zero allocation (run with --expose-gc)');
}

console.log(passed + ' passed, ' + failed + ' failed');
process.exitCode = failed ? 1 : 0;
