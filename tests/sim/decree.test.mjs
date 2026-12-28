// Match rule switches (the Regent's decrees, docs/combat/traits.md §24): the match option decrees, the random pick,
// traitApi.decree, onRoundStart, view.decree, and each rule. Owner: sim.
//   node tests/sim/decree.test.mjs
import { createMatch, step, resetPositions, traitApi } from '../../src/sim/sim.js';
import { createView, fillView } from '../../src/sim/view.js';
import * as E from '../../src/sim/events.js';
import * as Lay from '../../src/sim/layout.js';
import { compileFighter } from '../../src/data/load.js';
import { R, FIGHTERS, STAGES, makeChecker, dirBits, read, L, M, H, G, T, UP } from './_lib.mjs';

const { check, done } = makeChecker();
const view = createView();
const REGENT = compileFighter(read('data/fighters/the_regent.json'), R);
const D = REGENT.decrees, ix = (id) => D.findIndex((d) => d.id === id);
const o0 = Lay.pOff(0), o1 = Lay.pOff(1);
const S_ = (m) => m.S;
check(D.length === 8 && ix('no_guard') === 0 && ix('remember') === 7, 'the Regent compiles 8 decrees', D.map((d) => d.id).join(','));

const rounds = [];
const mk = (opts = {}) => {
  const m = createMatch({ fighters: [REGENT, FIGHTERS.meridian], rules: R, stage: STAGES.greybox, seed: opts.seed || 1, mode: opts.mode || 'versus', decrees: opts.decrees });
  m.traits[0] = { onRoundStart: (mm, p, r) => rounds.push([p, r]) };
  m.traits[1] = { onRoundStart: (mm, p, r) => rounds.push([p, r]) };
  return m;
};
const toFight = (m, log) => { for (let i = 0; i < 600 && m.S[Lay.G_PHASE] !== Lay.PH_FIGHT; i++) { step(m, 0, 0); if (log) for (let k = 0; k < m.events.count; k++) log.push(Array.from(m.events.data.subarray(k * 8, k * 8 + 8))); } };
const evs = (m, n, b0, b1, log) => { for (let i = 0; i < n; i++) { step(m, typeof b0 === 'function' ? b0(i) : b0, typeof b1 === 'function' ? b1(i) : b1); for (let k = 0; k < m.events.count; k++) log.push(Array.from(m.events.data.subarray(k * 8, k * 8 + 8))); } };

// ---- the match option: per round, null = none, rounds past the list use the last entry
{
  rounds.length = 0;
  const m = mk({ decrees: ['no_guard', null, 'short_day'] });
  const log = [];
  toFight(m, log);
  fillView(m, view);
  check(view.decree === 'no_guard' && view.decreeBy === 0 && view.decreeName === 'No guard' && view.decreeLine.length > 0,
    'decrees[0] forces round 1: view.decree, decreeName, decreeLine, decreeBy', `${view.decree} ${view.decreeBy}`);
  // the TRAIT event (a = index + 1) on his side is in the round's events (round start happens in createMatch here)
  check(m.S[Lay.G_DECREE] === 1 && m.S[o0 + Lay.P_TRAIT + REGENT.trait.vars.decree] === 1, "his trait var 'decree' holds index + 1");
  // KO Meridian to get round 2 (none) and round 3 (short_day), round 4 would also be short_day
  const nextRound = () => {
    const r = m.S[Lay.G_ROUND];
    m.S[o1 + Lay.P_HEALTH] = 1;
    m.S[o1 + Lay.P_X] = m.S[o0 + Lay.P_X] + 9000;
    for (let i = 0; i < 1500 && m.S[Lay.G_ROUND] === r; i++) step(m, (i % 20) === 0 ? L : 0, 0);
    toFight(m);
    fillView(m, view);
  };
  nextRound();
  check(rounds.length === 2 && rounds[0][0] === 0 && rounds[0][1] === 2 && rounds[1][1] === 2, 'onRoundStart(m, p, round) runs for both traits at round start', JSON.stringify(rounds));
  check(m.S[Lay.G_ROUND] === 2 && view.decree === '' && view.decreeBy === -1 && m.S[Lay.G_RULE_FLAGS] === 0, 'a null entry: no decree that round', `${m.S[Lay.G_ROUND]} '${view.decree}'`);
}
{
  const m = mk({ decrees: ['short_day'] });
  toFight(m);
  fillView(m, view);
  check(view.decree === 'short_day', "a one-entry list applies to every round (past the end: the last entry)");
  const t0 = m.S[Lay.G_TIMER];
  for (let i = 0; i < 120; i++) step(m, 0, 0);
  check(t0 - m.S[Lay.G_TIMER] === 240, 'short_day: the round timer runs at 200%', `${t0 - m.S[Lay.G_TIMER]}`);
}
// ---- random: seeded (same seed, same pick), and traitApi.decree never repeats the current one
{
  const a = mk({ seed: 7 }), b = mk({ seed: 7 });
  toFight(a); toFight(b);
  check(a.S[Lay.G_DECREE] > 0 && a.S[Lay.G_DECREE] === b.S[Lay.G_DECREE], 'no option: a random decree from the match seed (deterministic)', `${a.S[Lay.G_DECREE]} ${b.S[Lay.G_DECREE]}`);
  let same = 0, seen = new Set();
  for (let k = 0; k < 200; k++) { const cur = a.S[Lay.G_DECREE] - 1, got = traitApi.decree(a, 0, -1); if (got === cur) same++; seen.add(got); }
  check(same === 0 && seen.size === 8, 'traitApi.decree(m, p, -1): a new random one, never the current', `same ${same} seen ${seen.size}`);
  const log = [];
  traitApi.decree(a, 0, ix('owed'));
  check(a.S[Lay.G_DECREE] === ix('owed') + 1 && a.S[Lay.G_RULE_REFLECT] === 20, 'traitApi.decree(m, p, idx) lays that one down now');
  const c = mk({ decrees: null });
  toFight(c);
  check(c.S[Lay.G_DECREE] > 0, 'decrees: null is the same as no key (random)');
  const tr = mk({ mode: 'training' });
  for (let i = 0; i < 5; i++) step(tr, 0, 0);
  check(tr.S[Lay.G_DECREE] === 0, 'training: no decree unless the option (or the trait) lays one down');
  const tr2 = mk({ mode: 'training', decrees: ['owed'] });
  check(tr2.S[Lay.G_DECREE] === ix('owed') + 1, 'training with decrees: the option applies');
  const t = createMatch({ fighters: [FIGHTERS.meridian, FIGHTERS.gravel_saint], rules: R, stage: STAGES.greybox, seed: 1, mode: 'versus', decrees: ['no_guard'] });
  toFight(t);
  check(t.S[Lay.G_DECREE] === 0 && t.S[Lay.G_RULE_FLAGS] === 0, 'without the Regent there are no decrees (the option is ignored)');
}

// training matches with a decree set by traitApi.decree, then the rule checked
const tm = (id, swap) => {
  const m = createMatch({ fighters: swap ? [FIGHTERS.meridian, REGENT] : [REGENT, FIGHTERS.meridian], rules: R, stage: STAGES.greybox, seed: 1, mode: 'training' });
  for (let i = 0; i < 10; i++) step(m, 0, 0);
  traitApi.decree(m, swap ? 1 : 0, ix(id));
  resetPositions(m, 'close');
  for (let i = 0; i < 10; i++) step(m, 0, 0);
  return m;
};
const count = (log, type, p) => log.filter((e) => e[0] === type && (p === undefined || e[2] === p)).length;

// ---- no_guard: holding back does not block; Guard is no Perfect Guard
{
  const m = tm('no_guard'), log = [];
  evs(m, 30, (i) => (i === 0 ? M : 0), dirBits(4, -1), log);
  check(count(log, E.HIT, 0) >= 1 && count(log, E.BLOCK) === 0, 'no_guard: holding back gets hit, no block', `${count(log, E.HIT, 0)} ${count(log, E.BLOCK)}`);
  const n = tm('no_guard'), l2 = [];
  evs(n, 30, (i) => (i === 3 ? M : 0), (i) => (i === 0 ? G : 0), l2);
  check(count(l2, E.PERFECT_GUARD) === 0 && count(l2, E.HIT, 0) >= 1, 'no_guard: no Perfect Guard');
  const ok = tm('remember'), l3 = [];
  evs(ok, 30, (i) => (i === 0 ? M : 0), dirBits(4, -1), l3);
  check(count(l3, E.BLOCK) >= 1, '(control: another decree, holding back blocks)');
}
// ---- heavy_court: jump height 60% of normal (gravity 200%, take-off speed sqrt(60*200)%)
{
  const peak = (id) => {
    const m = id ? tm(id) : tm('remember');
    let top = 0;
    for (let i = 0; i < 90; i++) { step(m, 0, i < 3 ? dirBits(8, -1) : 0); if (m.S[o1 + Lay.P_Y] > top) top = m.S[o1 + Lay.P_Y]; }
    return top;
  };
  const a = peak(null), b = peak('heavy_court'), r = b / a;
  check(a > 0 && r > 0.55 && r < 0.65, 'heavy_court: jump height about 60%', `${a} ${b} ${r.toFixed(3)}`);
}
// ---- plain_speech: specials, oaths and supers can't start; normals can
{
  const m = tm('plain_speech'), log = [];
  const iS = m.T[1].idIndex['236L'], iN = m.T[1].idIndex.c5L;
  const seq = [dirBits(2, -1), dirBits(2, -1), dirBits(3, -1), dirBits(3, -1), dirBits(6, -1) | L];
  evs(m, 30, 0, (i) => seq[i] || 0, log);
  const started = log.filter((e) => e[0] === E.MOVE_START && e[2] === 1).map((e) => e[3]);
  check(!started.includes(iS), 'plain_speech: 236L does not come out', JSON.stringify(started));
  const n = tm('plain_speech'), l2 = [];
  evs(n, 10, 0, (i) => (i === 0 ? L : 0), l2);
  check(l2.some((e) => e[0] === E.MOVE_START && e[2] === 1), 'plain_speech: normals still work');
}
// ---- owed (him): 20% of what he takes goes back, plain damage, can't KO
{
  const m = tm('owed', true), log = [];
  const h0 = m.S[o0 + Lay.P_HEALTH], g0 = m.S[o1 + Lay.P_HEALTH];
  evs(m, 30, (i) => (i === 0 ? M : 0), 0, log);
  const took = g0 - m.S[o1 + Lay.P_HEALTH], back = h0 - m.S[o0 + Lay.P_HEALTH];
  const rule = log.filter((e) => e[0] === E.RULE);
  check(took > 0 && back === ((took * 20) / 100 | 0) && rule.length === 1 && rule[0][2] === 1 && rule[0][4] === back,
    'owed: 20% of the damage he takes goes back to the attacker (RULE event)', `${took} ${back} ${JSON.stringify(rule)}`);
  check(m.S[o0 + Lay.P_STATE] !== Lay.ST_HIT_HIGH && m.S[o0 + Lay.P_STATE] !== Lay.ST_HIT_LOW, 'owed: no hit stun on the attacker');
  const k = tm('owed', true);
  k.S[o0 + Lay.P_HEALTH] = 2;
  evs(k, 30, (i) => (i === 0 ? H : 0), 0, []);
  check(k.S[o0 + Lay.P_HEALTH] === 1 && !k.S[o0 + Lay.P_KO], "owed: can't KO (stops at 1)", `${k.S[o0 + Lay.P_HEALTH]}`);
}
// ---- above_it_all (him): lifted 60 cm (a sweep goes under), not throwable; his own hits unchanged
{
  const m = tm('above_it_all', true), log = [];
  evs(m, 40, (i) => (i === 0 ? dirBits(2, 1) | H : (i < 3 ? dirBits(2, 1) : 0)), 0, log);
  check(count(log, E.HIT, 0) === 0, 'above_it_all: a sweep (2H) goes under him', `${count(log, E.HIT, 0)}`);
  const c = tm('remember', true), l0 = [];
  evs(c, 40, (i) => (i === 0 ? dirBits(2, 1) | H : (i < 3 ? dirBits(2, 1) : 0)), 0, l0);
  check(count(l0, E.HIT, 0) === 1, '(control: the sweep hits him with no lift)');
  const t = tm('above_it_all', true), l2 = [];
  evs(t, 40, (i) => (i === 0 ? L | M : 0), 0, l2);
  check(count(l2, E.THROW, 0) === 0, "above_it_all: he can't be thrown", JSON.stringify(l2.filter((e) => e[0] === E.THROW)));
  fillView(t, view);
  check(view.p[1].lift === 6000 * 0.0001 && view.p[0].lift === 0, 'view.p[].lift: his boxes are lifted in the view', `${view.p[1].lift}`);
  const u = tm('above_it_all', true), l3 = [];
  evs(u, 30, 0, (i) => (i === 0 ? M : 0), l3);
  check(count(l3, E.HIT, 1) >= 1, 'above_it_all: his own hits still land');
}
// ---- remember: the third same move in a row deals 0%; another move resets it
{
  const m = tm('remember', true), log = [];
  const dm = [], gap = m.S[o1 + Lay.P_X] - m.S[o0 + Lay.P_X];
  for (let k = 0; k < 4; k++) {
    m.S[o0 + Lay.P_X] = 0; m.S[o1 + Lay.P_X] = gap;   // (resetPositions would reset the fighters and their count)
    for (let i = 0; i < 20; i++) step(m, 0, 0);
    const g = m.S[o1 + Lay.P_HEALTH];
    evs(m, 40, (i) => (i === 0 ? (k === 3 ? M : L) : 0), 0, log);
    dm.push(g - m.S[o1 + Lay.P_HEALTH]);
  }
  check(dm[0] > 0 && dm[1] > 0 && dm[2] === 0 && dm[3] > 0, 'remember: the 3rd c5L in a row deals 0%, another move deals full', JSON.stringify(dm));
}
// ---- not_yet: the opponent's super is locked until his health is below 50%
{
  const m = tm('not_yet', true), log = [];
  m.S[o0 + Lay.P_METER] = 4000;
  const seq = [dirBits(2, 1), dirBits(3, 1), dirBits(6, 1), dirBits(2, 1), dirBits(3, 1), dirBits(6, 1) | H];
  evs(m, 20, (i) => seq[i] || 0, 0, log);
  const sf = count(log, E.SUPER_FLASH, 0);
  const n = tm('not_yet', true), l2 = [];
  n.S[o0 + Lay.P_METER] = 4000;
  n.S[o1 + Lay.P_HEALTH] = (n.S[o1 + Lay.P_HEALTH_MAX] * 0.4) | 0;
  evs(n, 20, (i) => seq[i] || 0, 0, l2);
  check(sf === 0 && count(l2, E.SUPER_FLASH, 0) === 1, 'not_yet: no super while he is at 50%+; at 40% it comes out', `${sf} ${count(l2, E.SUPER_FLASH, 0)}`);
}
// ---- P_NO_GUARD (a trait writes it, Ossuary's Going under): as no_guard, for that fighter only
{
  const m = tm('remember'), log = [];
  const run = (mm, b1, lg) => { for (let i = 0; i < 30; i++) { mm.S[o1 + Lay.P_NO_GUARD] = 1; step(mm, i === 0 ? M : 0, typeof b1 === 'function' ? b1(i) : b1); for (let k = 0; k < mm.events.count; k++) lg.push(Array.from(mm.events.data.subarray(k * 8, k * 8 + 8))); } };
  run(m, dirBits(4, -1), log);
  check(count(log, E.HIT, 0) >= 1 && count(log, E.BLOCK) === 0, 'P_NO_GUARD: holding back gets hit');
  const n = tm('remember'), l2 = [];
  run(n, (i) => (i === 0 ? G : G), l2);
  check(count(l2, E.HIT, 0) >= 1 && count(l2, E.PERFECT_GUARD) === 0 && count(l2, E.BLOCK) === 0, 'P_NO_GUARD: Guard (held or pressed) does nothing');
  const k = tm('remember');
  k.S[o1 + Lay.P_NO_GUARD] = 1; resetPositions(k, 'close');
  check(k.S[o1 + Lay.P_NO_GUARD] === 0, 'P_NO_GUARD resets with the fighter (default 0)');
}
done();
