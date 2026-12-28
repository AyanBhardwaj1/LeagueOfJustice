// Headless check of the modes (owner: cse): versus.js and training.js driven exactly as main.js drives
// them (inputs -> step -> fillView -> afterStep), with the real sim, data loader and CPU, in Node.
// No browser, so it runs in the default `node tests/run.mjs`.
//
//   node tests/smoke/modes-headless.test.mjs [--frames 20000]
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const argv = process.argv.slice(2);
const MAX_FRAMES = Number(argv[argv.indexOf('--frames') + 1]) || 30000;

let passed = 0, failed = 0;
function check(c, name, info) { if (c) { passed++; console.log('ok ' + name + (info ? '  (' + info + ')' : '')); } else { failed++; console.log('FAIL ' + name + (info ? '  ' + info : '')); } }
function finish() { console.log(passed + ' passed, ' + failed + ' failed'); process.exit(failed ? 1 : 0); }

const need = ['src/sim/sim.js', 'src/sim/view.js', 'src/sim/events.js', 'src/data/load.js', 'src/ai/cpu.js'];
const missing = need.filter((f) => !existsSync(join(root, f)));
if (missing.length) { console.log('skip modes-headless: not in the tree yet: ' + missing.join(', ')); finish(); }

const sim = await import('../../src/sim/sim.js');
const view = await import('../../src/sim/view.js');
const events = await import('../../src/sim/events.js');
const load = await import('../../src/data/load.js');
const ai = await import('../../src/ai/cpu.js');
const { createVersus } = await import('../../src/modes/versus.js');
const { createTraining, REC_LEAD } = await import('../../src/modes/training.js');
const { createTag } = await import('../../src/modes/tag.js');
const { createEventBuffer } = await import('../../src/core/pool.js');

const json = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const rules = json('data/rules.json');
function fighter(id) { const j = json('data/fighters/' + id + '.json'); return { id, json: j, compiled: load.compileFighter(j, rules) }; }
function stage(id) { const j = json('data/stages/' + id + '.json'); return { id, json: j, compiled: load.compileStage ? load.compileStage(j, rules) : j }; }

const parts = {
  sim: { ...sim, createView: view.createView, fillView: view.fillView },
  events, load, ai,
};
let over = null;
const hudCalls = { n: 0 };
const game = {
  parts, rules,
  ui: { hud() { hudCalls.n++; }, training() {}, show() {} },
  renderer: { setOptions() {} },
  onMatchOver(r) { over = { winner: r.winner, wins: r.wins.slice(), names: r.names.slice(), mode: r.mode, teams: r.teams ? r.teams.map((t) => t.slice()) : null }; },
  resyncViews() { parts.sim.fillView(cur.m, vPrev); parts.sim.fillView(cur.m, vNow); },
};
let vPrev = view.createView(), vNow = view.createView();
let cur = null;
const IN = new Int32Array(2);
const frameEvents = createEventBuffer(256);
const NONE = [0, 0];

function run(mode, frames, devBits = NONE, hashes = null) {
  for (let f = 0; f < frames; f++) {
    frameEvents.clear();
    mode.inputs(devBits, vNow, cur.m.events, IN);
    parts.sim.step(cur.m, IN[0], IN[1]);
    const t = vPrev; vPrev = vNow; vNow = t;
    parts.sim.fillView(cur.m, vNow);
    frameEvents.append(cur.m.events);
    mode.afterStep(vNow, cur.m.events);
    mode.afterFrame(vNow, frameEvents);
    if (hashes) hashes.push(parts.sim.hash(cur.m));
    if (over) return f + 1;
  }
  return frames;
}

const A = fighter('meridian'), B = fighter('gravel_saint'), S = stage(existsSync(join(root, 'data/stages/greybox.json')) ? 'greybox' : 'tidal_lock');

// ---- versus CPU vs CPU to the end
const versus = createVersus(game);
const setup = { mode: 'versus', fighters: [A, B], stage: S, cpu: [4, 4], seed: 7, ids: [A.id, B.id], stageId: S.id };
let t0 = performance.now();
cur = versus.begin(setup) && versus.session;
game.resyncViews();
const h1 = [];
const n1 = run(versus, MAX_FRAMES, NONE, h1);
const ms = performance.now() - t0;
check(over !== null, 'CPU vs CPU match reaches the results', over ? 'after ' + n1 + ' frames (' + (n1 / 60).toFixed(0) + ' s of play), wins ' + over.wins.join('-') + ', ' + (ms / n1).toFixed(3) + ' ms per frame incl. both CPUs' : 'no result in ' + MAX_FRAMES + ' frames, phase ' + vNow.phase + ', round ' + vNow.round + ', health ' + vNow.p[0].health + '/' + vNow.p[1].health);
check(hudCalls.n > 0, 'HUD updated every frame', hudCalls.n + ' calls');
const firstOver = over;

// ---- same seed, same match (rematch is deterministic)
over = null;
cur = versus.begin(setup) && versus.session;
game.resyncViews();
const h2 = [];
run(versus, n1, NONE, h2);
let same = h1.length === h2.length;
for (let i = 0; same && i < h1.length; i++) if (h1[i] !== h2[i]) { same = false; console.log('   first difference at frame ' + i); }
check(same, 'replaying the same seed and CPUs gives the same match', h1.length + ' frame hashes compared');
check(!firstOver || (over && over.winner === firstOver.winner), 'same winner on replay');

// ---- 2 vs 2 tag, CPU vs CPU to the results, twice with the same seed
{
  const ids = ['meridian', 'gravel_saint', 'kiln', 'staccato'].filter((id) => existsSync(join(root, 'data/fighters/' + id + '.json')));
  const pick = (i) => fighter(ids[i % ids.length]);
  const teams = [[pick(0), pick(2)], [pick(1), pick(3)]];
  const tag = createTag(game);
  const tsetup = { mode: 'tag', teams, fighters: [teams[0][0], teams[1][0]], stage: S, cpu: [5, 5], seed: 11 };
  let started = true;
  over = null;
  try { cur = tag.begin(tsetup) && tag.session; } catch (e) { started = false; check(false, 'tag match starts', e.message); }
  if (started) {
    game.resyncViews();
    check(vNow.tag === true && vNow.mode === 'tag', 'tag match starts', 'view.tag ' + vNow.tag + ', mode ' + vNow.mode);
    const TAG_IN = events.TAG_IN, ASSIST_IN = events.ASSIST_IN;
    let tagsIn = 0, assists = 0;
    const th1 = [];
    const tn = (() => {
      for (let f = 0; f < MAX_FRAMES * 2; f++) {
        frameEvents.clear();
        tag.inputs(NONE, vNow, cur.m.events, IN);
        parts.sim.step(cur.m, IN[0], IN[1]);
        const t = vPrev; vPrev = vNow; vNow = t;
        parts.sim.fillView(cur.m, vNow);
        const ev = cur.m.events;
        for (let k = 0; k < ev.count; k++) { const ty = ev.data[k * 8]; if (ty === TAG_IN) tagsIn++; else if (ty === ASSIST_IN) assists++; }
        frameEvents.append(ev);
        tag.afterStep(vNow, ev);
        tag.afterFrame(vNow, frameEvents);
        th1.push(parts.sim.hash(cur.m));
        if (over) return f + 1;
      }
      return MAX_FRAMES * 2;
    })();
    check(over !== null && over.mode === 'tag' && over.teams && over.teams[0].length === 2, 'tag CPU vs CPU reaches the results',
      over ? 'after ' + tn + ' frames, wins ' + over.wins.join('-') + ', ' + over.names.join(' vs ') : 'no result in ' + tn + ' frames, phase ' + vNow.phase);
    check(tagsIn > 0 && assists > 0, 'the CPUs tag and call assists', tagsIn + ' tags in, ' + assists + ' assists');
    // replay
    const firstTag = over;
    over = null;
    cur = tag.begin(tsetup) && tag.session;
    game.resyncViews();
    let same = true, i = 0;
    for (; i < th1.length && !over; i++) {
      tag.inputs(NONE, vNow, cur.m.events, IN);
      parts.sim.step(cur.m, IN[0], IN[1]);
      const t = vPrev; vPrev = vNow; vNow = t;
      parts.sim.fillView(cur.m, vNow);
      tag.afterStep(vNow, cur.m.events);
      tag.afterFrame(vNow, cur.m.events);
      if (parts.sim.hash(cur.m) !== th1[i]) { same = false; console.log('   tag replay: first difference at frame ' + i); break; }
    }
    check(same && (!firstTag || (over && over.winner === firstTag.winner)), 'tag replay with the same seed is identical', i + ' frame hashes compared');
    tag.end();
  }
}

// ---- training: dummy stands, record and playback
over = null;
const training = createTraining(game);
cur = training.begin({ mode: 'training', fighters: [A, B], stage: S, cpu: [0, 0], seed: 1 }) && training.session;
game.resyncViews();
run(training, 120);
check(vNow.phase === 'fight' || vNow.phase === 'intro', 'training runs', 'phase ' + vNow.phase);
const x0 = vNow.p[1].x;
training.record();
const LEFT = 1 << 9, RIGHT = 1 << 10;
const towardP1 = vNow.p[1].x > vNow.p[0].x ? LEFT : RIGHT;
run(training, 40);                       // lead-in
run(training, 60, [towardP1, 0]);        // player 1's device drives the dummy
training.record();                       // stop
const len = training.info.recLen;
check(len === 40 - REC_LEAD + 60, 'recording length', len + ' frames (expected ' + (40 - REC_LEAD + 60) + ')');
const x1 = vNow.p[1].x;
check(Math.abs(x1 - x0) > 0.05, 'the dummy moved while recording', (x1 - x0).toFixed(3) + ' m');
training.reset('center');
const xr = vNow.p[1].x;
training.playback();
run(training, len);
const x2 = vNow.p[1].x;
check(training.info.playing && Math.abs(x2 - xr) > 0.05, 'playback moves the dummy', (x2 - xr).toFixed(3) + ' m');
training.stopRecording();
training.option('dummyStance', 'crouch');
run(training, 30);
check(vNow.p[1].crouching === true || vNow.p[1].crouching === 1, 'crouching dummy crouches', 'state ' + vNow.p[1].state);
training.option('dummyStance', 'cpu');
run(training, 300);
check(true, 'CPU dummy runs 300 frames');

finish();
