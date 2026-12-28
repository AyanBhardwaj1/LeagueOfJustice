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

const findCls = (n, re, out = []) => { if (n.className && re.test(n.className)) out.push(n); for (const c of n.childNodes || []) findCls(c, re, out); return out; };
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
const midCount = texts().includes('2,340');
for (let k = 0; k < 20; k++) { view.frame++; hud.update(view, ring); }
check('hud: combo count and damage (the damage counts up to the total)', texts().includes('5') && texts().includes('2,340') && !midCount);
const comboEl = findCls(hud.el, /^hud-combo p1/)[0];
check('hud: 5 hits heats the counter up a tier', comboEl.className.includes(' t1') && !comboEl.className.includes(' t2'));
for (let k = 6; k <= 10; k++) { view.frame++; view.p[0].combo = k; view.p[0].comboDamage = k * 468; hud.update(view, ring); }
check('hud: 10 hits is the top tier', comboEl.className.includes(' t2'));
view.p[0].combo = 0; view.p[0].comboDamage = 0;
for (let k = 0; k < 100; k++) { view.frame++; hud.update(view, ring); }
check('hud: the combo box fades out after the combo', !comboEl.className.includes('show'));

// counter tag from the event ring
counter.reset();
view.frame++; ring.count = 1; ring.data.set([EV.HIT, view.frame, 0, 300, 2, 1, 0, 0], 0); hud.update(view, ring); ring.count = 0;
const tagCounter = (function find(n) { if (n.className && n.className.startsWith('tag t-counter')) return n; for (const c of n.childNodes || []) { const r = find(c); if (r) return r; } return null; })(hud.el);
check('hud: counter tag shows from a HIT event with the counter flag', tagCounter && tagCounter.className.includes('show'));

// super name card: a MOVE_START of kind super shows the move's name on the attacker's side
view.frame++; view.p[0].move = 'tidecaller'; view.p[0].moveName = 'Tidecaller'; ring.count = 1; ring.data.set([EV.MOVE_START, view.frame, 0, 7, 4, EV.KIND_SUPER, 0, 1], 0); hud.update(view, ring); ring.count = 0;
const superEl = findCls(hud.el, /^hud-super p1/)[0];
check('hud: super name card shows the move and the fighter', superEl.className.includes('show') && findText(superEl).includes('Tidecaller') && findText(superEl).includes('Meridian'));
view.frame++; ring.count = 1; ring.data.set([EV.MOVE_START, view.frame, 1, 3, 2, EV.KIND_SPECIAL, 0, 0], 0); hud.update(view, ring); ring.count = 0;
check('hud: a special move shows no card', !findCls(hud.el, /^hud-super p2/)[0].className.includes('show'));
for (let k = 0; k < 80; k++) { view.frame++; hud.update(view, ring); }
check('hud: the super card leaves after its time', !superEl.className.includes('show'));

// the Regent's decree: view.decree id -> name and line from his file, then a small tag
hud.setDecrees([{ id: 'no_guard', name: 'No guard', line: 'In my court, no one guards.' }]);
view.frame++; view.decree = 'no_guard'; hud.update(view, ring);
const decreeEl = findCls(hud.el, /^hud-decree/)[0];
check('hud: a decree shows its name and line', decreeEl.className.includes('show') && findText(decreeEl).includes('No guard') && findText(decreeEl).some((t) => t.includes('no one guards')));
for (let k = 0; k < 220; k++) { view.frame++; hud.update(view, ring); }
check('hud: then it folds to a tag while it holds', decreeEl.className.includes('pin'));
view.frame++; view.decree = ''; hud.update(view, ring);
check('hud: no decree, no tag', !decreeEl.className.includes('show'));

// banners
const bannerEl = findCls(hud.el, /^hud-banner/)[0], cineEl = findCls(hud.el, /^hud-cine/)[0];
view.frame++; view.phase = 'intro'; view.round = 1; view.wins = [0, 0]; hud.update(view, ring);
check('hud: round call with its own look', texts().includes('Round 1') && texts().includes('First to two') && bannerEl.className.includes('k-round'));
view.frame++; view.phase = 'fight'; hud.update(view, ring);
check('hud: the Fight call', texts().includes('Make your stand') && bannerEl.className.includes('k-go'));
view.frame++; view.phase = 'ko'; view.p[1].health = 0; hud.update(view, ring);
check('hud: KO banner with letterbox bars', texts().includes('Oath broken') && bannerEl.className.includes('k-ko') && cineEl.className.includes('show'));
view.frame++; view.phase = 'roundEnd'; view.roundWinner = 0; view.wins = [1, 0]; hud.update(view, ring);
// (the fake DOM keeps no class from parsed markup, so seals are found by the classes the HUD sets)
const seal0 = findCls(hud.el, /\bwon\b/);
check('hud: round end names who took it, and stamps the new seal', texts().includes('Meridian takes the round') && seal0.length === 1 && seal0[0].className.includes('stamp'));
view.frame++; view.phase = 'intro'; view.round = 2; view.p[1].health = 10000; hud.update(view, ring);
check('hud: round 2 call shows the score, bars go', texts().includes('Round 2') && texts().includes('1 \u2013 0') && !cineEl.className.includes('show'));
view.frame++; view.phase = 'fight'; hud.update(view, ring);
view.frame++; view.phase = 'roundEnd'; view.roundWinner = 1; view.wins = [1, 1]; view.timer = 0; hud.update(view, ring);
check('hud: a time-out goes straight to round end and still calls it', texts().includes("Time's up") && texts().includes('Gravel Saint takes the round'));
view.frame++; view.phase = 'intro'; view.round = 3; view.timer = 90; hud.update(view, ring);
check('hud: final round banner', texts().includes('Final round') && texts().includes('1 \u2013 1'));
view.frame++; view.phase = 'fight'; hud.update(view, ring);
view.frame++; view.phase = 'ko'; view.p[1].health = 0; hud.update(view, ring);
view.frame++; view.phase = 'roundEnd'; view.roundWinner = 0; view.wins = [2, 1]; hud.update(view, ring);
check('hud: the deciding round leaves the round line to the match banner', !texts().includes('Meridian takes the round'));
view.frame++; view.phase = 'matchEnd'; hud.update(view, ring);
check('hud: match banner', texts().includes('Meridian keeps the oath') && bannerEl.className.includes('k-end'));
hud.reset();
view.frame++; view.phase = 'intro'; view.round = 1; view.wins = [0, 0]; view.p[1].health = 10000; view.roundWinner = -1; hud.update(view, ring);
check('hud: reset clears stamps, bars and the card', findCls(hud.el, /\b(won|stamp)\b/).length === 0 && !cineEl.className.includes('show'));
view.wins = [1, 1];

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
    if (t % 173 === 0) { ring.count = 1; ring.data[0] = EV.MOVE_START; ring.data[2] = t & 1; ring.data[5] = EV.KIND_SUPER; }
    // round flow: intro, fight, KO, round end (seal stamp), now and then
    const rt = t % 2400;
    view.phase = rt < 90 ? 'intro' : rt < 2200 ? 'fight' : rt < 2260 ? 'ko' : 'roundEnd';
    view.roundWinner = rt >= 2260 ? (t / 2400 | 0) & 1 : -1;
    view.decree = rt < 90 ? '' : ((t / 2400) | 0) % 3 === 0 ? 'no_guard' : '';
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

// ---------- tag (2 vs 2): the partner block, swaps, and still no allocation
const NAMES = new Map([['meridian', 'Meridian'], ['gravel_saint', 'Gravel Saint']]);
const hudT = createHud(root, { nameOf: (id) => NAMES.get(id) || id, fighterOf: () => null });
const tgv = makeView();
tgv.team = [
  { point: 0, partner: { id: 'gravel_saint', health: 8000, red: 1000, present: false, assistCooldown: 0 } },
  { point: 0, partner: { id: 'meridian', health: 10000, red: 0, present: false, assistCooldown: 300 } }];
hudT.update(tgv, null);
const tgTexts = () => findText(hudT.el);
const mates = findCls(hudT.el, /^hud-mate/);
check('tag: the HUD shows both partners', hudT.el.className.includes('is-tag') && mates.length === 2 && mates.every((m) => m.className.includes('show')) && tgTexts().filter((t) => t === 'Gravel Saint').length >= 2);
const assists = findCls(hudT.el, /^mate-assist/);
check('tag: assist ready only when its cooldown is over', assists[0].className.includes('ready') && !assists[1].className.includes('ready'));
tgv.frame++; tgv.team[0].partner.health = 0; hudT.update(tgv, null);
check('tag: a knocked-out partner shows as out', mates[0].className.includes('out'));
tgv.frame++; tgv.team[0].partner.health = 8000; tgv.team[0].partner.present = true; hudT.update(tgv, null);
check('tag: a partner on screen (assist) is lit', mates[0].className.includes('in'));
// a tag: point and partner swap
tgv.frame++; tgv.p[0] = player('gravel_saint', 'Gravel Saint'); tgv.team[0].partner.id = 'meridian'; tgv.team[0].partner.present = false; hudT.update(tgv, null);
check('tag: after a tag the bars swap names', tgTexts().includes('Meridian') && tgTexts().filter((t) => t === 'Gravel Saint').length >= 2);
tgv.frame++; tgv.phase = 'matchEnd'; tgv.wins = [2, 0]; hudT.update(tgv, null);
check('tag: the winning team keeps the oath together', tgTexts().some((t) => /Gravel Saint and Meridian keep the oath|Meridian and Gravel Saint keep the oath/.test(t)));
tgv.phase = 'fight'; tgv.wins = [0, 0];
const A = tgv.p[0], B = player('meridian', 'Meridian');
function busyTag(n) {
  for (let i = 0; i < n; i++) {
    tgv.frame++;
    const t = tgv.frame;
    tgv.timer = 99 - ((t / 60) | 0) % 100;
    // swap point and partner every 300 frames, as a tag does
    const swapped = ((t / 300) | 0) % 2 === 1;
    tgv.p[0] = swapped ? B : A;
    tgv.team[0].partner.id = swapped ? 'gravel_saint' : 'meridian';
    tgv.team[0].partner.health = 9000 - (t % 3000);
    tgv.team[0].partner.red = t % 700;
    tgv.team[0].partner.present = (t % 400) < 40;
    tgv.team[1].partner.assistCooldown = (t % 500) < 300 ? 300 - (t % 500) : 0;
    tgv.p[1].health = 10000 - ((t * 13) % 10000);
    hudT.update(tgv, null);
  }
}
busyTag(60000); busyTag(60000);
const grewT = heapGrowth(busyTag, 60000);
check('tag: update allocates nothing through tags and assists (heap growth ' + (grewT / 1024).toFixed(1) + ' KB over 60k frames)', grewT < 16 * 1024);
counter.reset();
tgv.frame++; hudT.update(tgv, null); counter.reset(); hudT.update(tgv, null);
check('tag: no DOM writes when nothing changed', counter.writes === 0, 'writes=' + counter.writes);
// the sim always fills view.team; view.tag false (versus) keeps the partner block hidden
const hudV = createHud(root, { nameOf: (id) => NAMES.get(id) || id, fighterOf: () => null });
const vv = makeView();
vv.tag = false;
vv.team = [{ point: 0, partner: { id: '', health: 0, red: 0, present: false, out: false, assistCooldown: 0 } }, { point: 0, partner: { id: '', health: 0, red: 0, present: false, out: false, assistCooldown: 0 } }];
hudV.update(vv, null);
check('tag: versus (view.tag false) shows no partner block', !hudV.el.className.includes('is-tag') && findCls(hudV.el, /^hud-mate/).every((m) => !m.className.includes('show')));
vv.frame++; vv.tag = true; vv.team[0].partner = { id: 'gravel_saint', health: 5000, healthMax: 10000, red: 0, present: false, out: true, assistCooldown: 0 };
vv.team[1].partner = { id: 'meridian', health: 9000, healthMax: 10000, red: 0, present: false, out: false, assistCooldown: 0 };
hudV.update(vv, null);
const mv = findCls(hudV.el, /^hud-mate/), av = findCls(hudV.el, /^mate-assist/);
check('tag: the sim\'s out flag greys the partner and its assist is not ready', hudV.el.className.includes('is-tag') && mv[0].className.includes('out') && !av[0].className.includes('ready') && av[1].className.includes('ready'));

// ---------- tag against the real sim: its view.team drives the partner block, tags swap it
{
  const { readFileSync } = await import('node:fs');
  const { createMatch, step } = await import('../../src/sim/sim.js');
  const { createView, fillView } = await import('../../src/sim/view.js');
  const { compileRules, compileFighter, compileStage } = await import('../../src/data/load.js');
  const { TAG } = await import('../../src/core/input-bits.js');
  const rd = (p) => JSON.parse(readFileSync(new URL('../../' + p, import.meta.url), 'utf8'));
  const R = compileRules(rd('data/rules.json'));
  const F = (id) => compileFighter(rd('data/fighters/' + id + '.json'), R);
  const names = new Map([['meridian', 'Meridian'], ['gravel_saint', 'Gravel Saint'], ['kiln', 'Kiln'], ['staccato', 'Staccato']]);
  const m = createMatch({ fighters: [[F('meridian'), F('kiln')], [F('gravel_saint'), F('staccato')]], rules: R, stage: compileStage(rd('data/stages/greybox.json'), R), seed: 3, mode: 'tag' });
  const sv = createView();
  const hs = createHud(root, { nameOf: (id) => names.get(id) || id, fighterOf: () => null });
  const frame = (b1) => { step(m, b1 | 0, 0); fillView(m, sv); hs.update(sv, m.events); };
  for (let i = 0; i < 600 && sv.phase !== 'fight'; i++) frame(0);
  const mateNames = () => findCls(hs.el, /^mate-name/).map((n) => findText(n).join(''));
  check('tag (sim): view.tag is on and the HUD shows both partners', sv.tag === true && hs.el.className.includes('is-tag') && mateNames().join('|') === 'Kiln|Staccato', mateNames().join('|') + ' tag=' + sv.tag);
  // hold Tag a moment, then let the partner come in
  for (let i = 0; i < 4; i++) frame(TAG);
  let swapped = false;
  for (let i = 0; i < 240 && !swapped; i++) { frame(0); swapped = sv.p[0].id === 'kiln'; }
  check('tag (sim): after a tag the partner block shows the fighter who left', swapped && mateNames()[0] === 'Meridian', 'point ' + sv.p[0].id + ', partner shown ' + mateNames()[0]);
}

// ---------- the Regent's decree against the real sim: view.decree with its name and line, no setDecrees
{
  const { readFileSync } = await import('node:fs');
  const { createMatch, step } = await import('../../src/sim/sim.js');
  const { createView, fillView } = await import('../../src/sim/view.js');
  const { compileRules, compileFighter, compileStage } = await import('../../src/data/load.js');
  const rd = (p) => JSON.parse(readFileSync(new URL('../../' + p, import.meta.url), 'utf8'));
  const R = compileRules(rd('data/rules.json'));
  const F = (id) => compileFighter(rd('data/fighters/' + id + '.json'), R);
  const want = (rd('data/fighters/the_regent.json').trait.params.decrees || []).find((d) => d.id === 'heavy_court') || {};
  const m = createMatch({ fighters: [F('meridian'), F('the_regent')], rules: R, stage: compileStage(rd('data/stages/greybox.json'), R), seed: 5, decrees: ['heavy_court', null] });
  const sv = createView();
  const hs = createHud(root, { nameOf: (id) => id, fighterOf: () => null });
  const frame = () => { step(m, 0, 0); fillView(m, sv); hs.update(sv, m.events); };
  for (let i = 0; i < 600 && sv.phase !== 'fight'; i++) frame();
  const dc = findCls(hs.el, /^hud-decree/)[0];
  const txt = dc ? findText(dc).join(' ') : '';
  check('decree (sim): round 1 shows the decree story picked, with its name and line', sv.decree === 'heavy_court' && dc.className.includes('show') && txt.includes(want.name || '?') && (!want.line || txt.includes(want.line)), 'decree=' + sv.decree + ' cls=' + (dc && dc.className) + ' text=' + txt);
}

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
