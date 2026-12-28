// Finds frame-exact player 1 inputs for a 2 vs 2 showcase in the headless sim, for the README clip:
// wait for "fight", walk in, then a list of items, each placed at the earliest frame that makes the combo grow.
// Items: a move id of the fighter on point, A (call the assist), T (tag; after a hit it is a tag cancel);
// A@n / T@n press it exactly n frames after the previous press, unchecked; w@n waits n frames; W walks in again.
// Player 2 presses nothing. Same seed and fighters as the capture URL in tools/readme/README notes.
//   node tools/readme/tagcombo.mjs "2L,c5L,c5M,A,c5H,5HH,214H" [p1,p1b] [p2,p2b] [stage] [seed] > tag.json
// Prints { bits, hits, frames, log }. bits[0] is the first frame after the fight starts. Owner: readme.
import fs from 'node:fs';
const R = new URL('../../', import.meta.url).pathname;
const sim = await import(R + 'src/sim/sim.js');
const V = await import(R + 'src/sim/view.js');
const L = await import(R + 'src/data/load.js');
const B = await import(R + 'src/core/input-bits.js');
const [seq = '2L,c5L,c5M,A,c5H,5HH,214H', t1 = 'meridian,staccato', t2 = 'gravel_saint,kiln', stageId = 'tidal_lock', seedArg = '1'] = process.argv.slice(2);
const j = (p) => JSON.parse(fs.readFileSync(R + p, 'utf8'));
const rules = j('data/rules.json');
const raw = {}, comp = {};
for (const id of [...t1.split(','), ...t2.split(',')]) { raw[id] = j('data/fighters/' + id + '.json'); comp[id] = L.compileFighter(raw[id], rules); }
const cs = L.compileStage(j('data/stages/' + stageId + '.json'), rules);
const teams = [t1.split(','), t2.split(',')];
const items = seq.split(',');
const TAG = B.TAG || 4096, ASSIST = B.ASSIST || 8192;

function pressFrames(inp) {
  const m = inp.match(/^(?:j\.)?([0-9]*)([LMHTXGI]+)$/);
  const dirs = m[1], btn = m[2];
  const dbit = { 1: B.DOWN | B.LEFT, 2: B.DOWN, 3: B.DOWN | B.RIGHT, 4: B.LEFT, 5: 0, 6: B.RIGHT, 7: B.UP | B.LEFT, 8: B.UP, 9: B.UP | B.RIGHT };
  let bb = 0; for (const c of btn) bb |= B.BUTTON_BIT[c];
  const out = [];
  if (dirs.length > 1) for (const d of dirs.slice(0, -1)) { out.push(dbit[d]); out.push(dbit[d]); }
  const last = dirs.length ? dbit[+dirs[dirs.length - 1]] : 0;
  out.push(last | bb, last);
  return out;
}
const view = V.createView();
function make() {
  const m = sim.createMatch({ fighters: teams.map((t) => t.map((id) => comp[id])), rules, stage: cs, seed: +seedArg | 0 || 1, mode: 'tag' });
  for (let i = 0; i < 900; i++) { V.fillView(m, view); if (view.phase === 'fight') break; sim.step(m, 0, 0); }
  return m;
}
function run(bits) {
  const m = make();
  const log = [];
  for (let f = 0; f < bits.length; f++) {
    sim.step(m, bits[f], 0); V.fillView(m, view);
    const t = view.team[0];
    log.push({ id: view.p[0].id, mv: view.p[0].move, c: view.p[0].combo, d: view.p[0].comboDamage, pa: t.partner.present ? t.partner.action : '', h: view.p[1].health, meter: view.p[0].meter, st: view.p[1].state });
  }
  return log;
}
// walk forward from the end of the current inputs until the pushboxes touch (the distance stops shrinking)
function walkIn(bits) {
  const m = make();
  for (const b of bits) sim.step(m, b, 0);
  let best = 1e9, still = 0;
  for (let i = 0; i < 400; i++) {
    V.fillView(m, view);
    const dx = Math.abs(view.p[1].x - view.p[0].x);
    if (dx < best - 1e-4) { best = dx; still = 0; } else if (++still >= 4) break;
    const fwd = view.p[0].facing > 0 ? B.RIGHT : B.LEFT;
    bits.push(fwd); sim.step(m, fwd, 0);
  }
  for (let k = 0; k < 6; k++) bits.push(0);
}
let bits = [];
walkIn(bits);
const marks = [];   // where each W (a new exchange) starts, for the capture's --skip
let hits = 0, point = teams[0][0];
for (const item of items) {
  // "A@6" / "T@0": press it exactly 6 / 0 frames after the previous press, no check (the next items show if it helped)
  if (item === 'W') { marks.push(bits.length); walkIn(bits); hits = 0; continue; }   // a new exchange: walk in again
  const wait = item.match(/^w@(\d+)$/);
  if (wait) { for (let k = 0; k < +wait[1]; k++) bits.push(0); continue; }
  const forced = item.match(/^([AT])@(\d+)$/);
  if (forced) {
    for (let k = 0; k < +forced[2]; k++) bits.push(0);
    bits.push(forced[1] === 'A' ? ASSIST : TAG);
    if (forced[1] === 'T') point = teams[0].find((id) => id !== point);
    continue;
  }
  const it = item;
  const press = it === 'A' ? [ASSIST, 0] : it === 'T' ? [TAG, 0] : pressFrames(raw[point].moves.find((m) => m.id === it).input);
  let ok = false;
  for (let off = 0; off < 60 && !ok; off++) {
    const trial = bits.slice();
    for (let k = 0; k < off; k++) trial.push(0);
    const start = trial.length;
    for (const b of press) trial.push(b);
    for (let k = 0; k < 80; k++) trial.push(0);
    const log = run(trial);
    const after = log.slice(start);
    const came = it === 'A' ? after.some((e) => e.pa === 'assist') : it === 'T' ? after.some((e) => e.id !== point) : after.some((e) => e.mv === it);
    const maxC = Math.max(...after.map((e) => e.c));
    if (came && maxC > hits) {
      hits = maxC; ok = true;
      bits = trial.slice(0, start + press.length);
      if (it === 'T') point = teams[0].find((id) => id !== point);
    }
  }
  if (!ok) { console.error('could not land', it, 'after', hits, 'hits'); break; }
}
for (let k = 0; k < 120; k++) bits.push(0);
const log = run(bits);
const best = log.reduce((a, e) => (e.c > a.c ? e : a), log[0]);
process.stdout.write(JSON.stringify({ seq: items, teams, marks, hits: best.c, damage: best.d, frames: bits.length, bits, log }) + '\n');
console.error('hits', best.c, 'damage', best.d, 'frames', bits.length, 'meter at end', log[log.length - 1].meter);
