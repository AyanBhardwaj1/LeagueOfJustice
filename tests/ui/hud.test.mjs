// League of Justice UI: HUD and training overlay unit tests (Node, fake DOM).
//   - update() writes to the DOM only when something it shows changed
//   - update() allocates nothing once warm (heap does not grow over 60k frames, no GC runs)
//   - values land where they should (timer, combo, meter thresholds, names, banners)
// Owner: ui.

import { installFakeDom, counter } from './fakedom.mjs';
import { PerformanceObserver } from 'node:perf_hooks';

const { root } = installFakeDom();
const { createHud } = await import('../../src/ui/hud.js');
const { createTrainingOverlay } = await import('../../src/ui/training.js');
const EV = await import('../../src/sim/events.js');
const { GROUPED, SIGNED, signedStr, groupedStr, numStr, buildTables } = await import('../../src/ui/tables.js');

let passed = 0, failed = 0;
function check(name, cond, extra = '') {
  if (cond) { passed++; console.log('ok ' + name); }
  else { failed++; console.log('FAIL ' + name + (extra ? ' ' + extra : '')); }
}

function player(id, name) {
  return { id, name, facing: 1, health: 10000, healthMax: 10000, recover: 0, meter: 0, combo: 0, comboDamage: 0,
    counter: 0, punish: 0, lastStartup: 32767, lastAdvantage: 32767, inputs: 0, move: '', moveName: '' };
}
function makeView() {
  return { frame: 0, phase: 'fight', round: 1, timer: 90, wins: [0, 0], vow: { active: false, stakes: [0, 0], winner: -1 },
    p: [player('meridian', 'Meridian'), player('gravel_saint', 'Gravel Saint')] };
}
const ring = { count: 0, data: new Int32Array(8 * 64) };

// ---------- tables
buildTables();
check('tables: grouped damage', GROUPED[2340] === '2,340' && groupedStr(999) === '999' && groupedStr(12000) === '12,000');
check('tables: signed advantage uses a real minus', signedStr(-6) === '\u22126' && signedStr(3) === '+3' && signedStr(0) === '0' && SIGNED.length === 121);
check('tables: numbers clamp', numStr(-5) === '0' && numStr(99) === '99');

// ---------- HUD
const hud = createHud(root, { nameOf: (id) => id });
const view = makeView();
hud.update(view, ring);

counter.reset();
for (let i = 0; i < 50; i++) hud.update(view, ring);     // same frame, same values
check('hud: no DOM writes when nothing changed', counter.writes === 0, 'writes=' + counter.writes);

counter.reset();
view.frame++; hud.update(view, ring);
check('hud: no DOM writes when only the frame advances', counter.writes === 0, 'writes=' + counter.writes);

counter.reset();
view.frame++; view.timer = 89; hud.update(view, ring);
check('hud: timer change is one write', counter.writes === 1, 'writes=' + counter.writes);

function findText(node, out = []) {
  if (node._v !== undefined) out.push(node._v);
  for (const c of node.childNodes || []) findText(c, out);
  return out;
}
const texts = () => findText(hud.el);
check('hud: names come from the view', texts().includes('Meridian') && texts().includes('Gravel Saint'));
check('hud: timer text', texts().includes('89'));

// meter thresholds: 1 bar = Oath move, 2 = Unbind, 4 = Super
view.frame++; view.p[0].meter = 2500; hud.update(view, ring);
const meterRoot = hud.el.childNodes.find((n) => n.className && n.className.includes('hud-meter') && n.className.includes('p1'));
const marks = [];
(function walk(n) { if (n.className && n.className.includes('mk ')) marks.push(n); for (const c of n.childNodes || []) walk(c); })(meterRoot);
const on = (k) => marks.find((m) => m.className.includes('mk' + k)).className.includes('on');
check('hud: 2.5 bars lights Oath move and Unbind, not Super', on(1) && on(2) && !on(4));
view.frame++; view.p[0].meter = 4000; hud.update(view, ring);
check('hud: 4 bars lights Super', on(4) && meterRoot.className.includes('super'));
check('hud: meter labels say Unbind (not Breakaway)', texts().includes('Unbind') && !texts().includes('Breakaway'));

// combo on the attacker's side
for (let k = 1; k <= 5; k++) { view.frame++; view.p[0].combo = k; view.p[0].comboDamage = k * 468; view.p[1].health -= 468; hud.update(view, ring); }
check('hud: combo count and damage', texts().includes('5') && texts().includes('2,340'));

// counter tag from the event ring
counter.reset();
view.frame++; ring.count = 1; ring.data.set([EV.HIT, view.frame, 0, 300, 2, 1, 0, 0], 0); hud.update(view, ring); ring.count = 0;
const tagCounter = (function find(n) { if (n.className && n.className.startsWith('tag t-counter')) return n; for (const c of n.childNodes || []) { const r = find(c); if (r) return r; } return null; })(hud.el);
check('hud: counter tag shows from a HIT event with the counter flag', tagCounter && tagCounter.className.includes('show'));

// banners
view.frame++; view.phase = 'ko'; view.p[1].health = 0; hud.update(view, ring);
check('hud: KO banner', texts().includes('Oath broken'));
view.frame++; view.phase = 'intro'; view.wins = [1, 1]; view.p[1].health = 10000; hud.update(view, ring);
check('hud: final round banner', texts().includes('Final round'));

// ---------- allocation: 60k frames of a busy fight, after warm-up
function busy(n) {
  for (let i = 0; i < n; i++) {
    view.frame++;
    const t = view.frame;
    view.timer = 99 - ((t / 60) | 0) % 100;
    view.phase = (t % 900) < 30 ? 'intro' : 'fight';
    view.p[0].meter = (t * 7) % 4200;
    view.p[1].health = 10000 - ((t * 13) % 10000);
    view.p[1].recover = (t % 300);
    view.p[0].combo = (t % 200) < 80 ? ((t % 200) / 8 | 0) : 0;
    view.p[0].comboDamage = view.p[0].combo * 210;
    view.p[0].counter = (t % 200) === 5 ? 60 : 0;
    view.wins[0] = (t / 1800 | 0) % 2;
    ring.count = 0;
    if (t % 97 === 0) { ring.count = 1; ring.data[0] = EV.PERFECT_GUARD; ring.data[2] = 1; }
    if (t % 131 === 0) { ring.count = 1; ring.data[0] = EV.HIT; ring.data[2] = 0; ring.data[5] = 3; }
    hud.update(view, ring);
  }
}
// The first passes JIT-compile update() (code and feedback live on the heap), so warm up, then take
// the smallest growth of three measured passes. Any per-frame or per-change allocation shows up as
// kilobytes here: the busy loop changes meter and health every frame.
function heapGrowth(run, n) {
  let best = Infinity;
  for (let r = 0; r < 3; r++) {
    if (globalThis.gc) { globalThis.gc(); globalThis.gc(); }
    const b = process.memoryUsage().heapUsed;
    run(n);
    best = Math.min(best, process.memoryUsage().heapUsed - b);
  }
  return best;
}
let gcs = 0;
const obs = new PerformanceObserver((list) => { gcs += list.getEntries().length; });
busy(60000);
busy(60000);
const grew = heapGrowth(busy, 60000);
obs.observe({ entryTypes: ['gc'] });
busy(60000);
await new Promise((r) => setTimeout(r, 30));
obs.disconnect();
check('hud: no allocation in update (heap growth ' + (grew / 1024).toFixed(1) + ' KB over 60k busy frames, ' + gcs + ' GCs)', grew < 16 * 1024 && gcs === 0);

counter.reset();
busy(6000);
check('hud: writes only on change (' + counter.writes + ' writes in 6000 busy frames)', counter.writes < 6000 * 6);

// ---------- training overlay
const tr = createTrainingOverlay(root, { ctx: { settings: { inputDisplay: true, frameData: true } } });
const info = { recording: false, playing: false, recLen: 0, recPos: 0, dummy: 'stand', keys: 'Backspace resets',
  options: { dummyGuard: 'all', infiniteHealth: true, infiniteMeter: false, counterHitAll: false, showBoxes: false } };
const tv = makeView();
tr.update(tv, info);
counter.reset();
for (let i = 0; i < 20; i++) tr.update(tv, info);
check('training: no DOM writes when nothing changed', counter.writes === 0, 'writes=' + counter.writes);
// 2 then 3 then 6+H: three new rows
const seq = [1 << 8, (1 << 8) | (1 << 10), (1 << 10) | (1 << 2)];
for (const bits of seq) for (let k = 0; k < 3; k++) { tv.frame++; tv.p[0].inputs = bits; tr.update(tv, info); }
const rows = [];
(function walk(n) { if (n.className && /^ir d\d/.test(n.className)) rows.push(n); for (const c of n.childNodes || []) walk(c); })(tr.el);
check('training: input display shows 6H on top, then 3, then 2', rows[0].className === 'ir d6 bH' && rows[1].className === 'ir d3' && rows[2].className === 'ir d2', rows.slice(0, 3).map((r) => r.className).join(' | '));
tv.p[0].facing = -1; tv.frame++; tv.p[0].inputs = 1 << 9; tr.update(tv, info);   // holding left while facing left = forward
check('training: directions follow facing (left while facing left is 6)', rows[0].parentNode.firstChild.className === 'ir d6');
tv.frame++; tv.p[0].lastStartup = 9; tv.p[0].lastAdvantage = -4; tv.p[0].move = '5H'; tv.p[0].moveName = 'Heavy palm'; tr.update(tv, info);
const ttexts = findText(tr.el);
check('training: frame data shows startup and signed advantage', ttexts.includes('9') && ttexts.includes('\u22124') && ttexts.includes('Heavy palm'));
function trainBusy(n) {
  for (let i = 0; i < n; i++) {
    tv.frame++;
    tv.p[0].inputs = (i % 64 < 32) ? (1 << 10) : (1 << 8) | 1;
    tv.p[0].lastAdvantage = (i % 300 < 150) ? -4 : 2;
    info.recPos = i % 600;
    info.recording = (i % 1000) < 500;
    tr.update(tv, info);
  }
}
trainBusy(60000);
trainBusy(60000);
const g2 = heapGrowth(trainBusy, 60000);
check('training: overlay update allocates nothing (heap growth ' + (g2 / 1024).toFixed(1) + ' KB over 60k frames)', g2 < 16 * 1024);

console.log(`${passed} passed, ${failed} failed`);
process.exitCode = failed ? 1 : 0;
