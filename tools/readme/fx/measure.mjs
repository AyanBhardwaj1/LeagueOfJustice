// Measures, with the real sim and data, every number the animated README diagrams in docs/readme/fx/ show that
// is not a plain data value: per-frame move traces (phase, hit stop, advantage the sim itself reports), the hit and
// hurt boxes the view writes each frame, a 236+H through the real input buffer, the meter after real hits and
// blocks, two runs of the same inputs hashed frame by frame, save + restore time and a rollback.
// Writes tools/readme/fx/measured.json. Owner: readme-fx.
//   node tools/readme/fx/measure.mjs            (about 2 s; add --perf to also run tests/perf/modules.test.mjs, ~30 s)
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createMatch, step, save, restore, hash, snapshotSize, resetPositions, setOption } from '../../../src/sim/sim.js';
import { createView, fillView } from '../../../src/sim/view.js';
import { compileRules, compileFighter, compileStage } from '../../../src/data/load.js';
import * as E from '../../../src/sim/events.js';
import { pOff, P_BUF_AGE, P_BUF_BTN, P_METER } from '../../../src/sim/layout.js';
import * as LAY from '../../../src/sim/layout.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const read = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
const RJ = read('data/rules.json');
const R = compileRules(RJ);
const F = {};
const fighter = (id) => (F[id] ??= compileFighter(read(`data/fighters/${id}.json`), R));
const STAGE = compileStage(read('data/stages/greybox.json'), R);
const L = 1, M = 2, H = 4, UP = 128, DOWN = 256, LEFT = 512, RIGHT = 1024;
const dir = (d) => { const x = ((d - 1) % 3) - 1, y = d >= 7 ? 1 : (d <= 3 ? -1 : 0); return (x > 0 ? RIGHT : x < 0 ? LEFT : 0) | (y > 0 ? UP : y < 0 ? DOWN : 0); };
const BTN = { L, M, H };
const out = { _about: 'Written by tools/readme/fx/measure.mjs from the real sim and data. Do not edit by hand.', when: new Date().toISOString().slice(0, 10) };

function training(a = 'meridian', b = 'meridian', layout = 'close') {
  const m = createMatch({ fighters: [fighter(a), fighter(b)], rules: R, stage: STAGE, seed: 1, mode: 'training' });
  resetPositions(m, layout);
  setOption(m, 'infiniteMeter', true);
  for (let i = 0; i < 20; i++) step(m, 0, 0);
  return m;
}
// input frames for a numpad motion + button, e.g. '236236H' -> [2,3,6,2,3,6+H]
function motionFrames(input) {
  const mm = /^(\d*)([LMH]+)$/.exec(input);
  const ds = mm[1].split('').map(Number), b = mm[2].split('').reduce((a, c) => a | BTN[c], 0);
  if (!ds.length) return [b];
  return ds.map((d, i) => dir(d) | (i === ds.length - 1 ? b : 0));
}
const ids = (m, p) => m.T[p].ids;

// ---- 1. per-frame move traces: on hit, on block, and on whiff (boxes)
function trace(input, moveId, guard, layout = 'close', frames = 160) {
  const m = training('meridian', 'meridian', layout);
  if (guard) setOption(m, 'dummyGuard', 'all');
  const v = createView();
  const seq = motionFrames(input);
  const rows = [];
  let started = -1;
  for (let f = 0; f < frames; f++) {
    step(m, f < seq.length ? seq[f] : 0, 0);
    fillView(m, v);
    const ev = [];
    for (let k = 0; k < m.events.count; k++) {
      const o = k * 8, t = m.events.data[o], p = m.events.data[o + 2];
      if (t === E.MOVE_START && p === 0 && started < 0 && ids(m, 0)[m.events.data[o + 3]] === moveId) started = f;
      if (t === E.HIT || t === E.BLOCK) ev.push([t === E.HIT ? 'hit' : 'block', m.events.data[o + 3]]);
      if (t === E.SUPER_FLASH) ev.push(['flash', m.events.data[o + 4]]);
    }
    const a = v.p[0], d = v.p[1];
    const hurt = [], hit = [];
    for (let k = 0; k < a.nHurt; k++) hurt.push(Array.from(a.hurt.subarray(k * 4, k * 4 + 4), (x) => Math.round(x * 100)));
    for (let k = 0; k < a.nHit; k++) hit.push(Array.from(a.hit.subarray(k * 4, k * 4 + 4), (x) => Math.round(x * 100)));
    rows.push({ f, move: a.move, mf: a.moveFrame, ph: a.movePhase, freeze: v.hitstop, stopA: a.hitstopSelf, stopD: d.hitstopSelf,
      stateA: a.state, stateD: d.state, hitstun: d.hitstun, blockstun: d.blockstun, ev, x: Math.round(a.x * 100), dx: Math.round(d.x * 100),
      inv: a.invuln, hurt, hit });
  }
  fillView(m, v);
  return { input, moveId, started, rows, lastAdvantage: v.p[0].lastAdvantage, lastStartup: v.p[0].lastStartup, lastMove: v.p[0].lastMove };
}
function summarize(tr) {
  // frames of the move, from MOVE_START: what the view says each move frame is, and the hit stop it froze for
  const r = tr.rows.slice(tr.started);
  const phases = [];
  let freezeTotal = 0, firstContact = -1, flash = 0;
  for (const row of r) {
    if (row.ev.some((e) => e[0] === 'flash')) flash = row.ev.find((e) => e[0] === 'flash')[1];
    if (firstContact < 0 && row.ev.some((e) => e[0] === 'hit' || e[0] === 'block')) firstContact = row.mf;
    if (row.move !== tr.moveId) break;
    phases.push([row.mf, row.ph, row.freeze, row.stopA]);
  }
  return { phases, firstContact, flash, lastAdvantage: tr.lastAdvantage, lastMove: tr.lastMove };
}
const MOVES = [['5L', 'c5L', 'close'], ['214M', '214M', 'close'], ['236236H', '236236H', 'close'], ['623M', '623M', 'close']];
out.moves = {};
for (const [input, id, lay] of MOVES) {
  const hitT = trace(input, id, false, lay), blkT = trace(input, id, true, lay);
  out.moves[id] = { input, onHit: summarize(hitT), onBlock: summarize(blkT) };
}
// whiff traces with boxes (far apart, so nothing connects): the hit boxes and hurt boxes the view writes per frame
out.boxes = {};
for (const [input, id] of [['5L', 'c5L'], ['623M', '623M'], ['214M', '214M']]) {
  const m = training('meridian', 'meridian', 'center');
  const v = createView();
  const seq = motionFrames(input);
  // close version needs closeWithin: put them close but out of reach of each other for the boxes trace
  const rows = [];
  let started = -1;
  for (let f = 0; f < 90; f++) {
    step(m, f < seq.length ? seq[f] : 0, 0);
    fillView(m, v);
    for (let k = 0; k < m.events.count; k++) if (m.events.data[k * 8] === E.MOVE_START && m.events.data[k * 8 + 2] === 0 && started < 0) started = f;
    const a = v.p[0];
    if (started >= 0 && a.move) {
      const hurt = [], hit = [];
      for (let k = 0; k < a.nHurt; k++) hurt.push(Array.from(a.hurt.subarray(k * 4, k * 4 + 4), (x) => Math.round(x * 100)));
      for (let k = 0; k < a.nHit; k++) hit.push(Array.from(a.hit.subarray(k * 4, k * 4 + 4), (x) => Math.round(x * 100)));
      rows.push({ mf: a.moveFrame, ph: a.movePhase, move: a.move, x: Math.round(a.x * 100), y: Math.round(a.y * 100), inv: a.invuln, hurt, hit });
    }
    if (started >= 0 && !a.move) break;
  }
  out.boxes[input] = rows;
}

// ---- 2. 236+H through the input buffer: entered during a whiffed far 5H's recovery, it waits, then comes out
{
  const free = (() => { const m = training('meridian', 'meridian', 'center'); const v = createView();
    for (let f = 0; f < 80; f++) { step(m, f === 0 ? H : 0, 0); fillView(m, v); if (f > 0 && v.p[0].state !== 'attack') return f; } return -1; })();
  const k = 6;   // the H press lands 6 frames before the first free frame (buffer is rules.input.buffer = 8)
  const ins = []; ins[0] = H;
  ins[free - k - 2] = dir(2); ins[free - k - 1] = dir(3); ins[free - k] = dir(6) | H;
  const m = training('meridian', 'meridian', 'center');
  const v = createView();
  const rows = [];
  for (let f = 0; f < free + 24; f++) {
    step(m, ins[f] || 0, 0);
    fillView(m, v);
    const o = pOff(0);
    let ms = '';
    for (let q = 0; q < m.events.count; q++) if (m.events.data[q * 8] === E.MOVE_START && m.events.data[q * 8 + 2] === 0) ms = ids(m, 0)[m.events.data[q * 8 + 3]];
    rows.push({ f, bits: ins[f] || 0, move: v.p[0].move, ph: v.p[0].movePhase, state: v.p[0].state, bufBtn: m.S[o + P_BUF_BTN] & 7, bufAge: m.S[o + P_BUF_AGE], start: ms });
  }
  // the edges: how early can each kind be entered and still come out (same check as tests/sim/buffer.test.mjs)
  const edge = (early, isSpecial) => {
    const ins2 = []; ins2[0] = H;
    if (isSpecial) { ins2[free - early - 2] = dir(2); ins2[free - early - 1] = dir(3); ins2[free - early] = dir(6) | M; } else ins2[free - early] = M;
    const mm = training('meridian', 'meridian', 'center');
    for (let f = 0; f < free + 12; f++) { step(mm, ins2[f] || 0, 0);
      for (let q = 0; q < mm.events.count; q++) if (mm.events.data[q * 8] === E.MOVE_START && mm.events.data[q * 8 + 2] === 0 && f > 0) return [f, ids(mm, 0)[mm.events.data[q * 8 + 3]]]; }
    return null;
  };
  out.buffer = { free, early: k, rows, buffer: R.buffer, linkWindow: R.linkWindow, pairWindow: R.pairWindow, motionWindow: R.motionWindow,
    edges: { special8: edge(R.buffer, true), special9: edge(R.buffer + 1, true), link5: edge(R.linkWindow, false), link6: edge(R.linkWindow + 1, false) } };
}

// ---- 3. meter after real hits and blocks (Meridian close 5L, 2M, 5H, 214M on a dummy, one at a time)
{
  const res = [];
  for (const [input, guard] of [['5L', false], ['5L', true], ['2M', false], ['5H', false], ['214M', false], ['214M', true]]) {
    const m = training('meridian', 'meridian', 'close');
    setOption(m, 'infiniteMeter', false);
    m.S[pOff(0) + P_METER] = 0; m.S[pOff(1) + P_METER] = 0;
    if (guard) setOption(m, 'dummyGuard', 'all');
    const seq = input === '2M' ? [dir(2) | M] : motionFrames(input);
    let id = '';
    for (let f = 0; f < 70; f++) { step(m, f < seq.length ? seq[f] : 0, 0);
      for (let q = 0; q < m.events.count; q++) if (m.events.data[q * 8] === E.MOVE_START && m.events.data[q * 8 + 2] === 0 && !id) id = ids(m, 0)[m.events.data[q * 8 + 3]]; }
    res.push({ input, id, guard, attacker: m.S[pOff(0) + P_METER], defender: m.S[pOff(1) + P_METER] });
  }
  out.meter = res;
}

// ---- 3b. a meter story, every step played in the sim: hits and blocks build it, an Oath spends 1 bar, the super 4
{
  const m = training('meridian', 'meridian', 'close');
  setOption(m, 'infiniteMeter', false);
  const o0 = pOff(0), o1 = pOff(1);
  m.S[o0 + P_METER] = 0; m.S[o1 + P_METER] = 0;
  const v = createView();
  const steps = [];
  const play = (input, guard, label) => {
    const a0 = m.S[o0 + P_METER], d0 = m.S[o1 + P_METER];
    resetPositions(m, 'close');
    m.S[o0 + P_METER] = a0; m.S[o1 + P_METER] = d0;
    setOption(m, 'dummyGuard', guard ? 'all' : 'none');
    for (let i = 0; i < 4; i++) step(m, 0, 0);
    const seq = input === '2M' ? [dir(2) | M] : input === '236LM' ? [dir(2), dir(3), dir(6) | L | M] : motionFrames(input);
    let id = '', hits = 0, blocks = 0;
    for (let f = 0; f < 200; f++) {
      step(m, f < seq.length ? seq[f] : 0, 0);
      for (let q = 0; q < m.events.count; q++) {
        const t = m.events.data[q * 8], pp = m.events.data[q * 8 + 2];
        if (t === E.MOVE_START && pp === 0 && !id) id = ids(m, 0)[m.events.data[q * 8 + 3]];
        if (t === E.HIT && pp === 0) hits++;
        if (t === E.BLOCK && pp === 0) blocks++;
      }
      fillView(m, v);
      if (f > 20 && v.p[0].state === 'idle' && v.p[1].state === 'idle') break;
    }
    steps.push({ label, input, id, guard, hits, blocks, a: m.S[o0 + P_METER], d: m.S[o1 + P_METER], da: m.S[o0 + P_METER] - a0, dd: m.S[o1 + P_METER] - d0 });
  };
  const combo = () => { play('5L', false, 'hit'); play('2M', false, 'hit'); play('5H', false, 'hit'); play('214M', false, 'hit'); };
  combo(); play('5L', true, 'blocked'); play('214M', true, 'blocked'); combo();
  play('236LM', false, 'oath');
  combo(); combo(); combo(); combo();
  play('236236H', false, 'super');
  out.meterStory = steps;
}

// ---- 4. determinism: the same inputs twice, hashed every frame; save, run ahead, restore, replay
{
  const xorshift = (s) => { let x = s | 0 || 1; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return x >>> 0; }; };
  const N = 600;
  const rnd = xorshift(77);
  const in1 = new Int32Array(N), in2 = new Int32Array(N);
  let b1 = 0, b2 = 0;
  for (let i = 0; i < N; i++) { if (i % 4 === 0) { b1 = rnd() & 2047; b2 = rnd() & 2047; } in1[i] = b1; in2[i] = b2; }
  const stage = compileStage(read('data/stages/tidal_lock.json'), R);
  const mk = () => createMatch({ fighters: [fighter('meridian'), fighter('gravel_saint')], rules: R, stage, seed: 5, mode: 'versus' });
  const runA = mk(), runB = mk();
  const ha = [], hb = [];
  for (let i = 0; i < N; i++) { step(runA, in1[i], in2[i]); step(runB, in1[i], in2[i]); ha.push(hash(runA)); hb.push(hash(runB)); }
  const same = ha.every((h, i) => h === hb[i]);
  // rollback: save at frame 300, play 8 frames with a different P2 input, restore, replay the real inputs
  const m = mk();
  for (let i = 0; i < 300; i++) step(m, in1[i], in2[i]);
  const buf = new Int32Array(snapshotSize(m));
  save(m, buf);
  const wrong = [];
  for (let i = 300; i < 308; i++) { step(m, in1[i], 0); wrong.push(hash(m)); }
  restore(m, buf);
  const back = hash(m);
  const replay = [];
  for (let i = 300; i < 308; i++) { step(m, in1[i], in2[i]); replay.push(hash(m)); }
  const reps = 20000;
  let t0 = performance.now();
  for (let i = 0; i < reps; i++) { save(m, buf); restore(m, buf); }
  const us = (performance.now() - t0) * 1000 / reps;
  t0 = performance.now();
  for (let i = 0; i < 2000; i++) hash(m);
  const hashUs = (performance.now() - t0) * 1000 / 2000;
  t0 = performance.now();
  const m2 = mk();
  for (let i = 0; i < N; i++) step(m2, in1[i], in2[i]);
  const stepUs = (performance.now() - t0) * 1000 / N;
  out.determinism = { frames: N, same, fighters: ['meridian', 'gravel_saint'], stage: 'tidal_lock', seed: 5,
    hashesA: ha.map((h) => h.toString(16).padStart(8, '0')), hashesB: hb.map((h) => h.toString(16).padStart(8, '0')),
    saveAt: 300, saved: ha[299].toString(16).padStart(8, '0'), wrong: wrong.map((h) => h.toString(16).padStart(8, '0')),
    restored: back.toString(16).padStart(8, '0'), replay: replay.map((h) => h.toString(16).padStart(8, '0')),
    replayMatches: replay.every((h, i) => h === ha[300 + i]), ints: snapshotSize(m), bytes: snapshotSize(m) * 4,
    saveRestoreUs: +us.toFixed(2), hashUs: +hashUs.toFixed(1), stepUs: +stepUs.toFixed(1), machine: 'this shared 4-core build machine, Node ' + process.version };
}

out.layout = { G_SIZE: LAY.G_SIZE, P_SIZE: LAY.P_SIZE, E_SIZE: LAY.E_SIZE, N_ENTS: LAY.N_ENTS, O_SIZE: LAY.O_SIZE, N_OBJS: LAY.N_OBJS,
  HIST_LEN: LAY.HIST_LEN, OFF_P0: LAY.OFF_P0, OFF_E: LAY.OFF_E, OFF_O: LAY.OFF_O, OFF_HIST: LAY.OFF_HIST, STATE_SIZE: LAY.STATE_SIZE };
// ---- 5. static counts: triangles per model and stage area, texture memory, the test count
{
  const fighters = [];
  for (const id of readdirSync(join(ROOT, 'assets/fighters'))) {
    const p = join(ROOT, 'assets/fighters', id, 'model.json');
    if (!existsSync(p)) continue;
    const j = read(`assets/fighters/${id}/model.json`);
    fighters.push({ id, near: j.lods[0].triangles, far: j.lods[j.lods.length - 1].triangles, mem: j.memory });
  }
  const stages = [];
  for (const id of readdirSync(join(ROOT, 'assets/stages'))) {
    for (const f of readdirSync(join(ROOT, 'assets/stages', id))) if (f.endsWith('.json')) {
      const j = read(`assets/stages/${id}/${f}`);
      if (j.triangles) stages.push({ stage: id, area: f.replace('.json', ''), triangles: j.triangles });
    }
  }
  out.assets = { fighters, stages };
}
// gpu estimate (static tool, cheap)
try { out.gpucost = JSON.parse(execFileSync('node', [join(ROOT, 'tools/gpucost.mjs'), '--json'], { encoding: 'utf8', maxBuffer: 1 << 24 })); } catch (e) { out.gpucost = { error: String(e).slice(0, 200) }; }

if (process.argv.includes('--perf')) {
  let txt = '';
  try { txt = execFileSync('nice', ['-n', '15', 'node', '--expose-gc', join(ROOT, 'tests/perf/modules.test.mjs')], { encoding: 'utf8', maxBuffer: 1 << 24 }); }
  catch (e) { txt = String(e.stdout || ''); }
  out.perf = { when: out.when, lines: txt.split('\n').filter((l) => /^(ok|FAIL) /.test(l)) };
} else {
  try { out.perf = JSON.parse(readFileSync(join(ROOT, 'tools/readme/fx/measured.json'), 'utf8')).perf; } catch { /* none yet */ }
}
// the CPU levels' measured behaviour: tests/ai/cpu.test.mjs (earliest reaction) and tests/ai/skill.test.mjs (throw techs)
if (process.argv.includes('--ai')) {
  const run = (t) => { try { return execFileSync('nice', ['-n', '15', 'node', join(ROOT, t)], { encoding: 'utf8', maxBuffer: 1 << 24 }); } catch (e) { return String(e.stdout || ''); } };
  const lines = (run('tests/ai/cpu.test.mjs') + run('tests/ai/skill.test.mjs')).split('\n').filter((l) => /^(ok|FAIL) /.test(l));
  const reaction = {};
  for (const l of lines) { const r = /level (\d) \(earliest reaction (\d+) frames, minimum (\d+)\)/.exec(l); if (r) reaction[r[1]] = { earliest: +r[2], minimum: +r[3] }; }
  const tech = /throw techs rise with the level \(([^)]*)\)/.exec(lines.join('\n'));
  const sup = /super reversals rise with the level \(L1 (\d+)%, L3 (\d+)%, L6 (\d+)%\)/.exec(lines.join('\n'));
  out.ai = { when: out.when, reaction, throwTech: tech ? { levels: [1, 3, 5, 6], pct: tech[1].split(' < ').map((x) => parseInt(x, 10)) } : null,
    superReversal: sup ? { levels: [1, 3, 6], pct: [+sup[1], +sup[2], +sup[3]] } : null, lines };
} else {
  try { out.ai = JSON.parse(readFileSync(join(ROOT, 'tools/readme/fx/measured.json'), 'utf8')).ai; } catch { /* none yet */ }
}

writeFileSync(join(ROOT, 'tools/readme/fx/measured.json'), JSON.stringify(out, null, 1));
console.log('wrote tools/readme/fx/measured.json');
for (const [id, mv] of Object.entries(out.moves)) console.log(id, 'started', 'contact', mv.onHit.firstContact, 'adv hit', mv.onHit.lastAdvantage, 'block', mv.onBlock.lastAdvantage, 'flash', mv.onHit.flash, 'frames', mv.onHit.phases.length);
console.log('buffer free', out.buffer.free, JSON.stringify(out.buffer.edges));
console.log('meter', JSON.stringify(out.meter));
console.log('det same', out.determinism.same, 'replay', out.determinism.replayMatches, out.determinism.saveRestoreUs, 'us', out.determinism.ints, 'ints');
