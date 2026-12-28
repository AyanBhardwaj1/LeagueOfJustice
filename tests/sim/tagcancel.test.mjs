// Tag cancels (CONTRACT section 11, rules.tag._advantage): TAG during the hit stop of a normal that hit,
// for 1 bar, brings the partner in already in range with its entry attack, and that attack combos -
// for every fighter as the partner, after L, M and H starters, midscreen and with the defender in the corner.
// From a block it is a reset (the entry is blocked, not whiffed). A button pressed before TAG comes out
// first (c5M, H, TAG in its hit stop: c5H, then the tag on c5H's hit). Duo super: TAG during your super once it
// has hit hands over into the partner's super for rules.tag.duoSuperCost (2 bars). Owner: sim.
//   node tests/sim/tagcancel.test.mjs
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createMatch, step, resetPositions } from '../../src/sim/sim.js';
import { createView, fillView } from '../../src/sim/view.js';
import * as E from '../../src/sim/events.js';
import * as Lay from '../../src/sim/layout.js';
import { compileFighter } from '../../src/data/load.js';
import { R, ROOT, read, STAGES, makeChecker, dirBits, L, M, H } from './_lib.mjs';

const TAG = 1 << 12;
const { check, done } = makeChecker();
const ids = readdirSync(join(ROOT, 'data/fighters')).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort();
const F = Object.fromEntries(ids.map((id) => [id, compileFighter(read(`data/fighters/${id}.json`), R)]));
const stage = STAGES.tidal_lock || STAGES.greybox;
const view = createView();
const NAMES = { [L]: 'L', [M]: 'M', [H]: 'H' };

// meridian on point with `partner`, against gravel_saint (+ staccato); returns the event log from the TAG on
function setup(partner, corner) {
  const m = createMatch({ fighters: [[F.meridian, F[partner]], [F.gravel_saint, F.staccato]], rules: R, stage, seed: 1, mode: 'tag' });
  for (let i = 0; i < 900; i++) { fillView(m, view); if (view.phase === 'fight') break; step(m, 0, 0); }
  resetPositions(m, corner ? 'right' : 'close');
  for (let i = 0; i < 200 && corner; i++) {   // walk in until the defender is pinned against the right wall
    fillView(m, view);
    if (Math.abs(view.p[1].x - view.p[0].x) < 0.62) break;
    step(m, dirBits(6, view.p[0].facing), 0);
  }
  for (let i = 0; i < 10; i++) step(m, 0, 0);
  m.S[Lay.pOff(0) + Lay.P_METER] = 4000;
  return m;
}
function cancel(partner, starter, corner, block) {
  const m = setup(partner, corner);
  const back = block ? dirBits(4, -1) : 0;   // the defender faces left: back is right
  let hitF = -1, tagF = -1, entry = null, combo = 0, blocked = false, whiff = false;
  for (let f = 0; f < 120; f++) {
    const b1 = f === 0 ? starter : (hitF >= 0 && f === hitF + 1 ? TAG : 0);
    step(m, b1, back);
    for (let k = 0; k < m.events.count; k++) {
      const e = m.events.data.subarray(k * 8, k * 8 + 8);
      if (hitF < 0 && (e[0] === E.HIT || e[0] === E.BLOCK) && e[2] === 0) hitF = f;
      if (e[0] === E.TAG_IN && e[2] === 0) tagF = f;
      if (tagF >= 0 && !entry && e[0] === E.HIT && e[2] === 0) { fillView(m, view); entry = f - tagF; combo = view.p[0].combo; }
      if (tagF >= 0 && e[0] === E.BLOCK && e[2] === 0) blocked = true;
      if (tagF >= 0 && e[0] === E.WHIFF && e[2] === 0) whiff = true;
    }
    if (entry !== null || (tagF >= 0 && f > tagF + 40)) break;
  }
  fillView(m, view);
  return { tagged: tagF >= 0, entry, combo, blocked, whiff, id: view.p[0].id, dx: +(view.p[1].x - view.p[0].x).toFixed(2), wall: view.p[1].x };
}

for (const corner of [false, true]) {
  const where = corner ? 'corner' : 'midscreen';
  const bad = [];
  let n = 0;
  for (const id of ids) {
    if (id === 'meridian') continue;
    for (const st of [L, M, H]) {
      const r = cancel(id, st, corner, false);
      n++;
      if (!r.tagged || r.entry === null || r.combo < 2 || r.id !== id) bad.push(`${id} after ${NAMES[st]}: ${JSON.stringify(r)}`);
    }
  }
  check(bad.length === 0, `${where}: a tag cancel from a hit combos into the entry attack (${n} partner x starter pairs)`, bad.slice(0, 4).join('; '));
  const blk = [];
  for (const id of ids) {
    if (id === 'meridian') continue;
    const r = cancel(id, M, corner, true);
    if (!r.tagged || r.entry !== null || !r.blocked) blk.push(`${id}: ${JSON.stringify(r)}`);
  }
  check(blk.length === 0, `${where}: from a block the tag cancel is a reset (the entry attack is blocked, not whiffed)`, blk.slice(0, 4).join('; '));
}
// corner check: the defender really was against the wall
{
  const r = cancel('kiln', M, true, false);
  check(r.wall > 5, 'corner case: the defender is pinned near the right wall', JSON.stringify(r));
}
// order: c5M hits, H then TAG in its hit stop: c5H comes out first, the tag happens on c5H's hit
{
  const m = setup('kiln', false);
  const log = [];
  let hitF = -1;
  for (let f = 0; f < 120; f++) {
    const b1 = f === 0 ? M : (hitF >= 0 && f === hitF + 1 ? H : (hitF >= 0 && f === hitF + 3 ? TAG : 0));
    step(m, b1, 0);
    for (let k = 0; k < m.events.count; k++) {
      const e = Array.from(m.events.data.subarray(k * 8, k * 8 + 8));
      log.push([f, ...e]);
      if (hitF < 0 && e[0] === E.HIT && e[2] === 0) hitF = f;
    }
  }
  const hits = log.filter((e) => e[1] === E.HIT && e[3] === 0), tin = log.find((e) => e[1] === E.TAG_IN && e[3] === 0);
  const starts = log.filter((e) => e[1] === E.MOVE_START && e[3] === 0).map((e) => [e[0], e[4]]);
  check(hits.length >= 3 && tin && tin[0] > hits[1][0] && tin[0] < hits[2][0],
    'c5M, H and TAG in its hit stop: c5H hits, then the tag, then the entry attack hits', JSON.stringify({ hits: hits.map((h) => h[0]), tin: tin && tin[0], starts }));
}
// duo super: Meridian's 236236H hits, TAG: Kiln comes in with its own super, which hits, for 2 bars
function duo(meterAfterFlash, far, partner = 'kiln', corner = false) {
  const m = setup(partner, corner);
  if (far) resetPositions(m, 'center');
  m.S[Lay.pOff(0) + Lay.P_METER] = 4000;
  const seq = [];
  for (const d of [2, 3, 6, 2, 3, 6]) seq.push(dirBits(d, 1), dirBits(d, 1));
  seq.push(dirBits(6, 1) | H);
  const log = [];
  let flash = -1, hit = -1, tagAt = -1, spent = 0;
  for (let f = 0; f < 200; f++) {
    let b = f < seq.length ? seq[f] : 0;
    if (flash >= 0 && f === flash + 1) m.S[Lay.pOff(0) + Lay.P_METER] = meterAfterFlash;
    if (tagAt < 0 && ((hit >= 0 && f === hit + 1) || (far && flash >= 0 && f === flash + 30))) { b = TAG; tagAt = f; }
    const before = m.S[Lay.pOff(0) + Lay.P_METER];
    step(m, b, 0);
    for (let k = 0; k < m.events.count; k++) {
      const e = Array.from(m.events.data.subarray(k * 8, k * 8 + 8));
      log.push([f, ...e]);
      if (e[0] === E.SUPER_FLASH && e[2] === 0 && flash < 0) flash = f;
      if (e[0] === E.HIT && e[2] === 0 && hit < 0 && flash >= 0) hit = f;
      if (e[0] === E.TAG_IN && e[2] === 0) spent = before - m.S[Lay.pOff(0) + Lay.P_METER];
    }
  }
  fillView(m, view);
  const tin = log.find((e) => e[1] === E.TAG_IN && e[3] === 0);
  const flashes = log.filter((e) => e[1] === E.SUPER_FLASH && e[3] === 0).map((e) => e[0]);
  const after = tin ? log.filter((e) => e[1] === E.HIT && e[3] === 0 && e[0] > tin[0]) : [];
  return { tin: tin ? { f: tin[0], paid: tin[6] } : null, flashes, hitsAfter: after.length, spent, combo: view.p[0].combo, id: view.p[0].id };
}
{
  const a = duo(2000, false);
  check(a.tin && a.tin.paid === 2 && a.id === 'kiln' && a.flashes.length === 2 && a.flashes[1] >= a.tin.f && a.hitsAfter >= 1,
    'duo super: TAG after the super hits brings the partner in with its own super (second flash), which hits', JSON.stringify(a));
  check(a.spent === R.tag.duoSuperCost, `the duo super costs ${R.tag.duoSuperCost}`, JSON.stringify(a));
  check(a.combo >= 3, 'the duo super keeps the combo going', JSON.stringify(a));
  if (R.tag.duoSuperCost > 0) {
    const poor = duo(R.tag.duoSuperCost - 1, false);
    check(!poor.tin && poor.id === 'meridian', `no duo super with less than ${R.tag.duoSuperCost} meter`, JSON.stringify(poor));
  }
  const broke = duo(0, false);
  check(R.tag.duoSuperCost > 0 ? !broke.tin : (broke.tin && broke.tin.paid === 2),
    R.tag.duoSuperCost > 0 ? 'no duo super with an empty meter' : 'duoSuperCost 0: the duo super needs no meter after the super', JSON.stringify(broke));
  const miss = duo(4000, true);
  check(!miss.tin, 'no duo super from a super that has not hit', JSON.stringify(miss));
  for (const corner of [false, true]) {
    const bad = [];
    for (const id of ids) {
      if (id === 'meridian') continue;
      const r = duo(2000, false, id, corner);
      if (!r.tin || r.id !== id || r.hitsAfter < 1) bad.push(`${id}: ${JSON.stringify(r)}`);
    }
    check(bad.length === 0, `duo super into every partner's super connects (${corner ? 'corner' : 'midscreen'})`, bad.join('; '));
  }
}
done();
