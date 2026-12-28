// Render end-to-end against the real sim (owner: render). Node only: no GL.
// Two level-6 CPUs fight a real match (src/sim + src/ai); every frame's view and events drive the renderer's
// CPU side exactly as frame() does: animators, kit effects (the recast kits' fx tags), effects, camera.
// Checks: the match reaches a KO and its end, every instance and matrix stays finite, the effect pools stay
// under their caps, projectiles get their kit looks, and a 2v2 tag match keeps point and partner bodies right.
// Run: node --expose-gc tests/render/sim-e2e.test.mjs

import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createMatch, step } from '../../src/sim/sim.js';
import { createView, fillView } from '../../src/sim/view.js';
import { compileRules, compileFighter, compileStage } from '../../src/data/load.js';
import { createCpu } from '../../src/ai/cpu.js';
import { createAnimator, updateAnimator, emitAnimator } from '../../src/render/animator.js';
import { createKitFx, compileKit, updateKit, swapKitSlots } from '../../src/render/kitfx.js';
import { createFx, updateFx, updateDebris } from '../../src/render/fx.js';
import { createCamera, updateCamera, cameraHit } from '../../src/render/camera.js';
import { createBatch, BLOB_FLOATS, CAPS_FLOATS } from '../../src/render/inst.js';
import { createPartnerView, stepPartnerView } from '../../src/render/tagrig.js';
import { TRAIT_VARS } from '../../src/sim/traits/index.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
let passed = 0, failed = 0;
function check(name, cond, why) { if (cond) { passed++; console.log('ok ' + name); } else { failed++; console.log('FAIL ' + name + (why ? ' ' + why : '')); } }
const json = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const RJ = json('data/rules.json'), R = compileRules(RJ);
const EV_KO = 9, EV_HIT = 1, EV_PROJ_SPAWN = 29;

const finite = (a, n) => { for (let i = 0; i < n; i++) if (!Number.isFinite(a[i])) return false; return true; };

/** One match: ids [a, b] (versus) or [[a1, a2], [b1, b2]] (tag). Returns what it saw. */
function playMatch(ids, stageId, seed, maxFrames, poke, tpoke) {
  const tag = Array.isArray(ids[0]);
  const J = tag ? ids.map((t) => t.map((id) => json('data/fighters/' + id + '.json'))) : ids.map((id) => json('data/fighters/' + id + '.json'));
  const Fc = tag ? J.map((t) => t.map((j) => compileFighter(j, R))) : J.map((j) => compileFighter(j, R));
  const st = compileStage(json('data/stages/' + stageId + '.json'), R);
  const m = createMatch({ fighters: Fc, rules: R, stage: st, seed, mode: tag ? 'tag' : 'versus' });
  const cpus = [0, 1].map((i) => tag
    ? createCpu({ level: 6, player: i, mode: 'tag', rules: RJ, seed: seed * 7 + i, fighters: J })
    : createCpu({ level: 6, player: i, mode: 'versus', rules: RJ, seed: seed * 7 + i, fighter: J[i], opponent: J[1 - i] }));
  // render side, as frame() keeps it
  const point = tag ? [J[0][0], J[1][0]] : J;
  const anims = [createAnimator(point[0], 0), createAnimator(point[1], 1)];
  const mem = tag ? [[anims[0], createAnimator(J[0][1], 2)], [anims[1], createAnimator(J[1][1], 3)]] : null;
  const K = createKitFx();
  const ck = (slot, j) => compileKit(K, slot, j, undefined, TRAIT_VARS[j.id]).length;
  const found = ck(0, point[0]) + ck(1, point[1]) + (tag ? ck(2, J[0][1]) + ck(3, J[1][1]) : 0);
  const F = createFx(), cam = createCamera();
  const Bb = createBatch(640, BLOB_FLOATS), Cb = createBatch(96, CAPS_FLOATS);
  const camCtx = { x0: 0, y0: 0, x1: 0, y1: 0, floorY: 0, originX: 0, originZ: 0, cam: st.camera || json('data/stages/' + stageId + '.json').areas[0].camera || {},
    aspect: 16 / 9, dt: 1 / 60, t: 0, phase: 'fight', superBy: -1, superX: 0, superY: 0, superFacing: 1, hitstop: 0, koX: 0, hasFighters: true };
  const kctx = { vn: null, anims, floorY: 0, wallL: -6, wallR: 6, ox: 0, oy: 0, oz: 0, dt: 1 / 60, t: 0, advanced: true, frozen0: false, frozen1: false, fx: F, Bb, Cb, events: null };
  const pointOf = [0, 0], pOn = [0, 0], PV = [createPartnerView(), createPartnerView()], PP = [createPartnerView(), createPartnerView()];
  let views = [createView(), createView()];
  const out = { frames: 0, ko: 0, hits: 0, projSpawn: 0, phases: new Set(), bad: '', maxAdd: 0, maxAlpha: 0, maxB: 0, maxSlots: 0, found,
    swaps: 0, wrongBody: 0, partnerFrames: 0, partnerStates: new Set(), projLooks: 0, projDefault: 0, end: '', propFrames: 0, propLying: 0,
    echoFrames: 0, echoReplay: 0, doorFrames: 0, compFrames: 0, compRide: 0, orbitFrames: 0, auraFrames: 0, patchFrames: 0, auraStyles: new Set() };
  fillView(m, views[0]);
  for (let f = 0; f < maxFrames; f++) {
    const vp = views[0], vn = views[1];
    let b0 = cpus[0].think(vp, m.events), b1 = cpus[1].think(vp, m.events);
    if (poke) { b0 = poke(f, 0, b0, vp); b1 = poke(f, 1, b1, vp); }
    step(m, b0, b1);
    fillView(m, vn);
    const ev = m.events;
    for (let k = 0; k < ev.count; k++) { const t = ev.data[k * 8]; if (t === EV_KO) out.ko++; else if (t === EV_HIT) out.hits++; else if (t === EV_PROJ_SPAWN) out.projSpawn++; }
    out.phases.add(vn.phase);
    // tag: swap the point member's animator and kit, pose the partner on screen
    if (tag) for (let s = 0; s < 2; s++) {
      const pt = vn.team[s].point === 1 ? 1 : 0;
      if (pt !== pointOf[s]) { pointOf[s] = pt; anims[s] = mem[s][pt]; swapKitSlots(K, s); pOn[s] = 0; out.swaps++; }
      if (anims[s].id && vn.p[s].id && anims[s].id !== vn.p[s].id) out.wrongBody++;
    }
    Bb.n = 0; Cb.n = 0;
    const stop = vn.hitstop > 0;
    for (let i = 0; i < 2; i++) { updateAnimator(anims[i], vp.p[i], vn.p[i], 1, vn.frame, stop, f / 60, 1 / 60, 0, 0, 0); emitAnimator(anims[i], Bb, Cb); }
    if (tag) for (let s = 0; s < 2; s++) {
      const pv = vn.team[s].partner;
      if (!pv.present) { pOn[s] = 0; continue; }
      const A = mem[s][1 - pointOf[s]];
      stepPartnerView(PV[s], PP[s], pv, pOn[s]); pOn[s] = 1;
      updateAnimator(A, PP[s], PV[s], 1, vn.frame, stop, f / 60, 1 / 60, 0, 0, 0); emitAnimator(A, Bb, Cb);
      out.partnerFrames++; out.partnerStates.add(PV[s].state);
      if (!finite(A.P.Wj, A.P.Wj.length) && !out.bad) out.bad = 'partner joints at frame ' + f + ' (' + pv.state + ')';
    }
    kctx.vn = vn; kctx.t = f / 60; kctx.events = ev; kctx.frozen0 = stop || vn.p[0].hitstopSelf > 0; kctx.frozen1 = stop || vn.p[1].hitstopSelf > 0;
    kctx.wallL = -(vn.stage.halfWidth || 6); kctx.wallR = vn.stage.halfWidth || 6;
    if (tpoke) tpoke(vn, f);   // render-side only: trait values the computer players never reach (heat, plates)
    updateKit(K, kctx);
    for (let i = 0; i < 2; i++) {
      if (K.propOn[i]) { out.propFrames++; const P = K.fighter[i] && K.fighter[i].prop; if (P && ((P.floor >> vn.p[i].trait[P.state]) & 1)) out.propLying++; }
      if (K.doorK[i * 2] > 0.5 || K.doorK[i * 2 + 1] > 0.5) out.doorFrames++;
      if (K.compOn[i]) { out.compFrames++; if (K.compRide[i]) out.compRide++; }
      if (K.patchK[i * 2] > 0.5 || K.patchK[i * 2 + 1] > 0.5) out.patchFrames++;
      const AU = K.fighter[i] && K.fighter[i].aura;
      if (AU) for (const a of AU) if (vn.p[i].trait[a.v] > a.min) { out.auraFrames++; out.auraStyles.add(a.style); }
      if (K.fighter[i] && K.fighter[i].orbit && vn.p[i].trait[K.fighter[i].orbit.count] > 0) out.orbitFrames++;
      if (K.echoK[i] > 0.5) { out.echoFrames++; for (let w = 0; w < 2; w++) if (vn.frame >= K.echoWin[i * 4 + w * 2] && vn.frame < K.echoWin[i * 4 + w * 2 + 1]) out.echoReplay++; }
    }
    updateFx(F, 1 / 60); updateDebris(F, 1 / 60, 0, Bb);
    for (let e = 0; e < vn.ents.length; e++) { const en = vn.ents[e]; if (en.active && en.move) { if (K.proj[en.owner === 1 ? 1 : 0].get(en.move) || K.proj[(en.owner === 1 ? 1 : 0) + 2].get(en.move)) out.projLooks++; else out.projDefault++; } }
    for (let k = 0; k < ev.count; k++) if (ev.data[k * 8] === EV_HIT) cameraHit(cam, ev.data[k * 8 + 4] | 0, 0, 1.2, false);
    camCtx.x0 = anims[0].worldX; camCtx.y0 = anims[0].worldY; camCtx.x1 = anims[1].worldX; camCtx.y1 = anims[1].worldY;
    camCtx.phase = vn.phase; camCtx.superBy = vn.superBy == null ? -1 : vn.superBy; camCtx.hitstop = vn.hitstop | 0; camCtx.t = f / 60;
    camCtx.koX = vn.p[0].health <= 0 ? anims[0].worldX : anims[1].worldX;
    if (camCtx.superBy === 0 || camCtx.superBy === 1) { const sa = anims[camCtx.superBy]; camCtx.superX = sa.worldX; camCtx.superY = sa.worldY; camCtx.superFacing = sa.facing; }
    updateCamera(cam, camCtx);
    out.maxAdd = Math.max(out.maxAdd, K.add.n); out.maxAlpha = Math.max(out.maxAlpha, K.alpha.n); out.maxB = Math.max(out.maxB, Bb.n); out.maxSlots = Math.max(out.maxSlots, K.live);
    if (!out.bad) {
      if (!finite(K.add.inst, K.add.n * 16) || !finite(K.alpha.inst, K.alpha.n * 16)) out.bad = 'kit segments at frame ' + f + ' (' + vn.p[0].move + ' / ' + vn.p[1].move + ')';
      else if (!finite(Bb.data, Bb.n * BLOB_FLOATS) || !finite(Cb.data, Cb.n * CAPS_FLOATS)) out.bad = 'body instances at frame ' + f + ' (' + vn.p[0].state + ' / ' + vn.p[1].state + ')';
      else if (!finite(cam.viewProj, 16)) out.bad = 'camera at frame ' + f + ' (' + vn.phase + ')';
    }
    views = [vn, vp];
    out.frames = f + 1;
    if (vn.phase === 'matchEnd') { out.end = 'matchEnd'; break; }
  }
  return out;
}

// ---------------------------------------------------------------- versus: two recast kits to a KO
const VS = [['kiln', 'breaker_nine', 'greybox', 5], ['the_curfew', 'understory', 'greybox', 9], ['staccato', 'paper_tiger', 'greybox', 13]];
// (a round can end on time: the AI and kits change; the KO path only has to be crossed by one of the three)
let vsKo = 0;
for (const [a, b, stg, seed] of VS) {
  const r = playMatch([a, b], stg, seed, 24000);
  const name = a + ' vs ' + b;
  vsKo += r.ko;
  check(name + ': match reaches its end (' + r.frames + ' frames, ' + r.ko + ' KO, ' + r.hits + ' hits)', r.end === 'matchEnd' && r.hits > 0, 'end ' + r.end + ', phases ' + [...r.phases].join(','));
  check(name + ': kit compiled effects from the fighters\' fx tags (' + r.found + ')', r.found >= 6);
  check(name + ': every instance and matrix finite', !r.bad, r.bad);
  check(name + ': effect pools under caps (add ' + r.maxAdd + '/640, alpha ' + r.maxAlpha + '/320, blobs ' + r.maxB + '/640, slots ' + r.maxSlots + '/40)',
    r.maxAdd < 640 && r.maxAlpha < 320 && r.maxB < 640 && r.maxSlots < 40);
  if (r.projSpawn) check(name + ': projectiles drawn with their kit looks (' + r.projLooks + ' frames, ' + r.projDefault + ' default)', r.projLooks > 0 && r.projDefault <= r.projLooks);
}

check('versus: KO events reached the renderer in at least one match (' + vsKo + ' KOs)', vsKo >= 1);

// ---------------------------------------------------------------- trait-driven looks: Ledger's door flying home, Ninefold's echo
{
  // the computer player never presses T for Ninefold yet: tap T (8) now and then so the echo gets placed
  const r = playMatch(['ledger', 'ninefold'], 'greybox', 11, 24000, (f, side, b) => side === 1 && f % 360 < 2 ? (f % 360 === 0 ? 8 : 0) : b);
  check('ledger vs ninefold: match ends (' + r.frames + ' frames, ' + r.ko + ' KO)', r.end === 'matchEnd');
  check('ledger: the door is drawn from the trait vars on its way home (' + r.propFrames + ' frames, ' + r.propLying + ' dropped)', r.propFrames > 0);
  check('ninefold: the echo stands (' + r.echoFrames + ' frames, ' + r.echoReplay + ' replaying a move)', r.echoFrames > 0);
  check('ledger vs ninefold: every instance and matrix finite', !r.bad, r.bad);
  check('ledger vs ninefold: pools under caps (add ' + r.maxAdd + ', alpha ' + r.maxAlpha + ', blobs ' + r.maxB + ')', r.maxAdd < 640 && r.maxAlpha < 320 && r.maxB < 640);
}

// ---------------------------------------------------------------- more trait looks: Tangent's doors, Burr, the Regent's moons
{
  // tap T for both now and then (the computer players rarely use it): doors for Tangent, Burr's dive for Bramble
  const tapT = (f, side, b) => (f + side * 150) % 300 < 2 ? ((f + side * 150) % 300 === 0 ? 8 : 0) : b;
  const r = playMatch(['tangent', 'bramble_and_burr'], 'greybox', 3, 24000, tapT);
  check('tangent vs bramble_and_burr: match ends (' + r.frames + ' frames)', r.end === 'matchEnd');
  check('tangent: standing doors drawn from the trait vars (' + r.doorFrames + ' frames)', r.doorFrames > 0);
  check('bramble_and_burr: Burr flies by her and on her shots (' + r.compFrames + ' frames, ' + r.compRide + ' on a shot)', r.compFrames > 0 && r.compRide > 0);
  check('tangent vs bramble_and_burr: every instance and matrix finite', !r.bad, r.bad);
  const sv = playMatch(['svalla', 'redline'], 'greybox', 4, 24000, tapT);
  check('svalla vs redline: ice patches from the trait vars (' + sv.patchFrames + ' frames)', sv.patchFrames > 0);
  // the CPUs never fill Redline's heat or Svalla's plates: set them on the view (the sim is not touched) to draw them
  const hp = playMatch(['svalla', 'redline'], 'greybox', 4, 6000, tapT, (vn, f) => {
    vn.p[0].trait[2] = (f >> 9) % 3; vn.p[1].trait[0] = 400 + ((f * 3) % 600); vn.p[1].trait[1] = (f % 600) < 120 ? 120 - (f % 600) : 0;
  });
  check('svalla vs redline: rime plates, heat haze and overheat smoke drawn (' + hp.auraFrames + ' frames, styles ' + [...hp.auraStyles].join(',') + ')', hp.auraStyles.has(7) && hp.auraStyles.has(1) && hp.auraStyles.has(2));
  check('svalla vs redline: every instance and matrix finite, pools under caps (add ' + hp.maxAdd + ', alpha ' + hp.maxAlpha + ', blobs ' + hp.maxB + ')', !sv.bad && !hp.bad && hp.maxAdd < 640 && hp.maxAlpha < 320, sv.bad || hp.bad);
  const og = playMatch(['ossuary', 'glasswing'], 'greybox', 6, 24000, tapT);
  check('ossuary vs glasswing: auras drawn (' + og.auraFrames + ' frames, styles ' + [...og.auraStyles].join(',') + '), all finite', og.auraFrames > 0 && !og.bad, og.bad);
  const v = playMatch(['velvet_hammer', 'ninefold'], 'greybox', 8, 24000);
  check('velvet_hammer: the maul flies home from the trait vars (' + v.propFrames + ' frames, ' + v.propLying + ' dropped)', v.propFrames > 0);
  check('velvet_hammer vs ninefold: every instance and matrix finite', !v.bad, v.bad);
  const q = playMatch(['the_regent', 'caber'], 'greybox', 5, 24000);
  check('the_regent: iron moons orbit (' + q.orbitFrames + ' frames)', q.orbitFrames > 0);
  check('the_regent vs caber: every instance and matrix finite, pools under caps (blobs ' + q.maxB + ')', !q.bad && q.maxB < 640, q.bad);
}

// ---------------------------------------------------------------- tag: four fighters, swaps and partners
{
  const r = playMatch([['kiln', 'breaker_nine'], ['understory', 'paper_tiger']], 'greybox', 7, 30000);
  check('tag: match reaches its end (' + r.frames + ' frames, ' + r.swaps + ' point swaps)', r.end === 'matchEnd');
  check('tag: the point body always matches view.p (' + r.wrongBody + ' wrong frames)', r.wrongBody === 0);
  check('tag: partners were posed on screen (' + r.partnerFrames + ' frames: ' + [...r.partnerStates].join(', ') + ')', r.partnerFrames > 0);
  check('tag: every instance and matrix finite', !r.bad, r.bad);
  check('tag: effect pools under caps (add ' + r.maxAdd + ', alpha ' + r.maxAlpha + ', blobs ' + r.maxB + ')', r.maxAdd < 640 && r.maxAlpha < 320 && r.maxB < 640);
}

console.log(passed + ' passed, ' + failed + ' failed');
process.exitCode = failed ? 1 : 0;
