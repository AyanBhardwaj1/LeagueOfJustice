// Finds frame-exact button timings for a combo in training mode (headless sim), for the README clip.
// node tools/readme/combo.mjs meridian gravel_saint "2L,c5L,c5M,c5H,5HH,214H"   Owner: readme.
// Prints JSON: per-frame input bits for player 1 (facing right), and the combo the sim reports.
import fs from 'node:fs';
const R = new URL('../../', import.meta.url).pathname;
const sim = await import(R + 'src/sim/sim.js');
const V = await import(R + 'src/sim/view.js');
const L = await import(R + 'src/data/load.js');
const B = await import(R + 'src/core/input-bits.js');
const [p1 = 'meridian', p2 = 'gravel_saint', seq = '2L,c5L,c5M,c5H,5HH,214H', stageId = 'tidal_lock'] = process.argv.slice(2);
const j = (p) => JSON.parse(fs.readFileSync(R + p, 'utf8'));
const rules = j('data/rules.json');
const fa = j('data/fighters/' + p1 + '.json'), fb = j('data/fighters/' + p2 + '.json');
const st = j('data/stages/' + stageId + '.json');
const ca = L.compileFighter(fa, rules), cb = L.compileFighter(fb, rules), cs = L.compileStage(st, rules);
const moves = seq.split(',');
const byId = Object.fromEntries(fa.moves.map((m) => [m.id, m]));

// bits for one press of a move's input (facing right): [frames of bits]
function pressFrames(inp) {
  const m = inp.match(/^(?:j\.)?([0-9]*)([LMHTXGI]+)$/);
  const dirs = m[1], btn = m[2];
  const dbit = { 1: B.DOWN | B.LEFT, 2: B.DOWN, 3: B.DOWN | B.RIGHT, 4: B.LEFT, 5: 0, 6: B.RIGHT, 7: B.UP | B.LEFT, 8: B.UP, 9: B.UP | B.RIGHT };
  let bb = 0; for (const c of btn) bb |= B.BUTTON_BIT[c];
  const seqDirs = dirs.length > 1 ? dirs.split('').map(Number) : [];
  const out = [];
  for (const d of seqDirs.slice(0, -1)) { out.push(dbit[d]); out.push(dbit[d]); }
  const last = dirs.length ? dbit[+dirs[dirs.length - 1]] : 0;
  out.push(last | bb);
  out.push(last);
  return out;
}

function make() {
  const m = sim.createMatch({ fighters: [ca, cb], rules, stage: cs, seed: 1, mode: 'training' });
  sim.setOption(m, 'dummy', 1); sim.setOption(m, 'infiniteHealth', true); sim.setOption(m, 'showBoxes', true);
  sim.resetPositions(m, 'close');
  return m;
}
const view = V.createView();
function run(bits) {
  const m = make();
  const log = [];
  for (let f = 0; f < bits.length; f++) { sim.step(m, bits[f], 0); V.fillView(m, view); log.push([view.p[0].move, view.p[0].combo, view.p[1].combo]); }
  return log;
}
// greedy: lead-in idle, then for each move find the earliest offset where it comes out and the combo grows
let bits = new Array(40).fill(0);
let hits = 0;
for (const id of moves) {
  const inp = byId[id] ? byId[id].input : id;
  let ok = false;
  for (let off = 0; off < 40 && !ok; off++) {
    const trial = bits.slice();
    for (let k = 0; k < off; k++) trial.push(0);
    const start = trial.length;
    for (const b of pressFrames(inp)) trial.push(b);
    for (let k = 0; k < 70; k++) trial.push(0);
    const log = run(trial);
    const came = log.slice(start).some((e) => e[0] === id);
    const maxCombo = Math.max(...log.map((e) => e[1] + e[2]));
    if (came && maxCombo > hits) {
      hits = maxCombo; ok = true;
      bits = trial.slice(0, start + pressFrames(inp).length);
    }
  }
  if (!ok) { console.error('could not land', id, 'after', hits, 'hits'); break; }
}
for (let k = 0; k < 110; k++) bits.push(0);
const log = run(bits);
process.stdout.write(JSON.stringify({ p1, p2, seq: moves, hits, frames: bits.length, bits, log: log.map((e) => e.join(' ')) }) + '\n');
console.error('hits', hits, 'frames', bits.length);
