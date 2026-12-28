// Sim hooks for trait authors (docs/combat/traits.md, slots 13-24): body size (P_SIZE_PCT), jumpPercent,
// onBlocked(m, d, a, h, ent), and the slot 17-24 hooks as they land. Owner: sim.
//   node tests/sim/hooks.test.mjs
import { createMatch, step, resetPositions, traitApi } from '../../src/sim/sim.js';
import { createView, fillView } from '../../src/sim/view.js';
import * as E from '../../src/sim/events.js';
import * as Lay from '../../src/sim/layout.js';
import { compileFighter } from '../../src/data/load.js';
import { R, FIGHTERS, STAGES, makeChecker, dirBits, read, L, M, H, UP, DOWN, RIGHT } from './_lib.mjs';

const { check, done } = makeChecker();
const view = createView();
const mk = (traits) => {
  const m = createMatch({ fighters: [FIGHTERS.meridian, FIGHTERS.gravel_saint], rules: R, stage: STAGES.greybox, seed: 1, mode: 'training' });
  if (traits) for (const p of [0, 1]) if (traits[p]) m.traits[p] = traits[p];
  for (let i = 0; i < 30; i++) step(m, 0, 0);
  return m;
};
const o1 = Lay.pOff(1), o0 = Lay.pOff(0);
const hits = (m, n, b1) => { let c = 0; for (let f = 0; f < n; f++) { step(m, f === 0 ? b1 : 0, 0); for (let k = 0; k < m.events.count; k++) if (m.events.data[k * 8] === E.HIT && m.events.data[k * 8 + 2] === 0) c++; } return c; };

// ---- body size
{
  const m = mk();
  fillView(m, view);
  check(view.p[1].size === 100 && m.S[o1 + Lay.P_SIZE_PCT] === 100, 'size starts at 100%');
  const w0 = view.p[1].hurt[2] - view.p[1].hurt[0], h0 = view.p[1].hurt[3] - view.p[1].hurt[1], pw0 = view.p[1].push[2] - view.p[1].push[0];
  m.S[o1 + Lay.P_SIZE_PCT] = 130;
  fillView(m, view);
  const w1 = view.p[1].hurt[2] - view.p[1].hurt[0], h1 = view.p[1].hurt[3] - view.p[1].hurt[1], pw1 = view.p[1].push[2] - view.p[1].push[0];
  check(view.p[1].size === 130 && Math.abs(w1 / w0 - 1.3) < 0.02 && Math.abs(h1 / h0 - 1.3) < 0.02 && Math.abs(pw1 / pw0 - 1.3) < 0.02,
    'P_SIZE_PCT 130: view hurt and push boxes are 30% bigger, view.p[].size is 130', JSON.stringify({ w0, w1, h0, h1, pw0, pw1 }));
  check(Math.abs(view.p[1].hurt[1] - view.p[1].y) < 0.02, 'boxes grow up from the feet (the floor stays the floor)');
  // standing distance (pushboxes touching) grows with the size
  resetPositions(m, 'close'); m.S[o1 + Lay.P_SIZE_PCT] = 100; for (let i = 0; i < 20; i++) step(m, 0, 0);
  const d0 = m.S[o1 + Lay.P_X] - m.S[o0 + Lay.P_X];
  m.S[o1 + Lay.P_SIZE_PCT] = 150; for (let i = 0; i < 20; i++) step(m, 0, 0);
  const d1 = m.S[o1 + Lay.P_X] - m.S[o0 + Lay.P_X];
  check(d1 > d0, 'a bigger pushbox pushes the two apart', `${d0} -> ${d1}`);
}
// a jab that just misses a 100% body hits a 140% body at the same spacing
{
  const at = (sz, dx) => {
    const m = mk();
    resetPositions(m, [0, dx]);
    m.S[o1 + Lay.P_SIZE_PCT] = sz;
    for (let i = 0; i < 5; i++) step(m, 0, 0);
    return hits(m, 20, L);
  };
  let miss = -1;
  for (let dx = 60; dx < 300; dx += 4) if (!at(100, dx)) { miss = dx; break; }   // layout in cm
  check(miss > 0 && at(140, miss) > 0, `5L whiffs a 100% body at ${miss} cm but hits a 140% body there`, `${miss}`);
}
// ---- jumpPercent: both traits asked, scales the jump's horizontal speed
{
  const slow = { jumpPercent: (m, self, p) => (p !== self ? 70 : 100) };
  const run9 = (traits) => { const m = mk(traits); resetPositions(m, 'center'); for (let i = 0; i < 10; i++) step(m, 0, 0); step(m, dirBits(9, 1), 0); for (let i = 0; i < 6; i++) step(m, dirBits(9, 1), 0); return m.S[o0 + Lay.P_VX]; };
  const v0 = run9(null), v1 = run9([null, slow]);
  check(v0 > 0 && Math.abs(v1 - ((v0 * 70 / 100) | 0)) <= 1, "the opponent's jumpPercent 70 slows a forward jump to 70%", `${v0} -> ${v1}`);
}
// ---- onBlocked(m, d, a, h, ent)
{
  let got = null;
  const m = mk([null, { onBlocked: (mm, d, a, h, ent) => { got = [d, a, h, ent]; } }]);
  resetPositions(m, 'close'); for (let i = 0; i < 5; i++) step(m, 0, 0);
  for (let f = 0; f < 20; f++) step(m, f === 0 ? M : 0, dirBits(4, -1));
  check(got && got[0] === 1 && got[1] === 0 && got[2] >= 0 && got[3] === -1, 'onBlocked gets (m, d, a, h, ent) like onBlockHit', JSON.stringify(got));
}
// ---- flight (traitApi.fly): no gravity, 8-way control between hover and ceiling, air normals, ends on hit
{
  const F = FIGHTERS.meridian, hover = F.flyHover, ceil = F.flyCeiling;
  const m = mk();
  resetPositions(m, 'center'); for (let i = 0; i < 5; i++) step(m, 0, 0);
  traitApi.fly(m, 0, 1);
  const log = [];
  const run = (n, b1, b2 = 0) => { for (let i = 0; i < n; i++) { step(m, b1, b2); for (let k = 0; k < m.events.count; k++) log.push(Array.from(m.events.data.subarray(k * 8, k * 8 + 8))); } };
  run(40, 0);
  fillView(m, view);
  check(view.p[0].flying && view.p[0].state === 'jump' && m.S[o0 + Lay.P_Y] === hover, `fly: rises to the hover height (${hover / 100} cm) and stays there`, `${m.S[o0 + Lay.P_Y]} ${view.p[0].state}`);
  run(200, 0);
  check(!log.some((e) => e[0] === E.LAND && e[2] === 0) && m.S[o0 + Lay.P_AIR] === 1, 'no gravity: it does not land on its own');
  run(120, UP);
  check(m.S[o0 + Lay.P_Y] === ceil, `holding up rises to the ceiling (${ceil / 100} cm) and stops`, `${m.S[o0 + Lay.P_Y]}`);
  const x0 = m.S[o0 + Lay.P_X]; run(10, RIGHT);
  check(m.S[o0 + Lay.P_X] - x0 === 10 * F.flySpeed, 'holding right flies at flySpeed', `${m.S[o0 + Lay.P_X] - x0} vs ${10 * F.flySpeed}`);
  run(200, DOWN);
  check(m.S[o0 + Lay.P_Y] === hover && m.S[o0 + Lay.P_AIR] === 1, 'holding down comes back to the hover height, not the floor', `${m.S[o0 + Lay.P_Y]}`);
  // air normals in flight, one after another
  const starts = () => log.filter((e) => e[0] === E.MOVE_START && e[2] === 0).length;
  const n0 = starts(); run(1, L); run(40, 0); run(1, L); run(40, 0);
  fillView(m, view);
  check(starts() - n0 === 2 && view.p[0].flying && view.p[0].state === 'jump', 'two air normals in one flight, flying on after each', `${starts() - n0} ${view.p[0].state}`);
  // ending flight: it falls and lands
  traitApi.fly(m, 0, 0); log.length = 0; run(120, 0);
  check(log.some((e) => e[0] === E.LAND && e[2] === 0) && !m.S[o0 + Lay.P_FLY], 'traitApi.fly(m, p, 0): normal gravity again, it lands');
}
{
  // a clean hit ends flight (it falls as a juggled fighter); a blocked hit does not
  const m = mk();
  resetPositions(m, 'close'); for (let i = 0; i < 5; i++) step(m, 0, 0);
  traitApi.fly(m, 1, 1);
  for (let i = 0; i < 6; i++) step(m, 0, 0);   // just off the floor, still in range of a standing jab
  let hit = false;
  for (let f = 0; f < 20 && !hit; f++) { step(m, f === 0 ? L : 0, 0); for (let k = 0; k < m.events.count; k++) if (m.events.data[k * 8] === E.HIT) hit = true; }
  check(hit && !m.S[o1 + Lay.P_FLY], 'a clean hit ends flight', `hit ${hit} fly ${m.S[o1 + Lay.P_FLY]}`);
}
// ---- Mirrorjack: onOpponentMoveStart, and running a copied move (hidden copies of the enemy's specials / oaths)
{
  const MJ = compileFighter(read('data/fighters/mirrorjack.json'), R), KI = compileFighter(read('data/fighters/kiln.json'), R);
  const seen = [];
  const spy = { onOpponentMoveStart: (mm, p, foe, i) => seen.push([p, foe, i]) };
  const m = createMatch({ fighters: [MJ, FIGHTERS.meridian], rules: R, stage: STAGES.greybox, seed: 1, mode: 'training' });
  m.traits[0] = spy;
  resetPositions(m, [-150, 150]);
  for (let i = 0; i < 10; i++) step(m, 0, 0);
  const T1 = m.T[1], i236 = T1.idIndex['236L'], i5L = T1.idIndex['5L'] !== undefined ? T1.idIndex['5L'] : T1.idIndex['c5L'];
  const seq = [dirBits(2, -1), dirBits(2, -1), dirBits(3, -1), dirBits(3, -1), dirBits(6, -1) | L];
  for (let f = 0; f < 40; f++) step(m, 0, f < seq.length ? seq[f] : 0);
  check(seen.some((e) => e[0] === 0 && e[1] === 1 && e[2] === i236), "onOpponentMoveStart(m, p, foe, move) sees the opponent's 236L", JSON.stringify(seen));
  const ci = traitApi.copyIndex(m, 0, 1, i236);
  check(ci >= 0 && m.T[0].ids[ci] === '~copy:0:236L' && traitApi.copyIndex(m, 0, 1, i5L) === -1,
    'copyIndex: the copier has a hidden copy of each enemy special / oath (not of normals)', `${ci} ${m.T[0].ids[ci]}`);
  for (let i = 0; i < 60; i++) step(m, 0, 0);
  const log = [];
  traitApi.startMove(m, 0, ci);
  for (let f = 0; f < 80; f++) { step(m, 0, 0); for (let k = 0; k < m.events.count; k++) log.push(Array.from(m.events.data.subarray(k * 8, k * 8 + 8))); }
  check(log.some((e) => e[0] === E.PROJECTILE_SPAWN && e[2] === 0) && log.some((e) => e[0] === E.HIT && e[2] === 0),
    "the copied 236L runs on the copier's body: its projectile flies from him and hits", JSON.stringify(log.filter((e) => e[2] === 0).map((e) => E.EVENT_NAMES[e[0]])));
  // tag: one copy map per enemy member, followed through tags
  const t = createMatch({ fighters: [[MJ, FIGHTERS.gravel_saint], [FIGHTERS.meridian, KI]], rules: R, stage: STAGES.greybox, seed: 1, mode: 'tag' });
  const k236 = t.T[3].idIndex['236L'];
  check(t.T[0].ids[traitApi.copyIndex(t, 0, 3, k236)] === '~copy:1:236L' && t.T[0].ids[traitApi.copyIndex(t, 0, 1, i236)] === '~copy:0:236L',
    'tag: copies of both enemy fighters, looked up by the enemy member');
}
// ---- companion entity (Bramble & Burr): follows her, own hurtbox and hp, origin 'burr' shots ride from its spot
{
  const BB = compileFighter(read('data/fighters/bramble_and_burr.json'), R);
  const C = BB.companion;
  check(C && C.hp === 600 && C.hoverX === 10400 && C.hoverY === 13800, 'bramble_and_burr compiles a companion (hover, hurt, hp)', JSON.stringify(C && { hp: C.hp, hx: C.hoverX, hy: C.hoverY }));
  const m = createMatch({ fighters: [BB, FIGHTERS.meridian], rules: R, stage: STAGES.greybox, seed: 1, mode: 'training' });
  const got = [];
  m.traits[0] = { onCompanionHit: (mm, p, e, dmg, by) => got.push([p, e, dmg, by]) };
  resetPositions(m, 'center');
  for (let i = 0; i < 30; i++) step(m, 0, 0);
  const ce = traitApi.companion(m, 0), co = Lay.eOff(ce);
  check(ce >= 0 && m.S[co + Lay.E_KIND] === 4 && m.S[co + Lay.E_X] === m.S[o0 + Lay.P_X] + C.hoverX && m.S[co + Lay.E_Y] === C.hoverY,
    'the companion hovers at its spot by her', `${ce} ${m.S[co + Lay.E_X] - m.S[o0 + Lay.P_X]} ${m.S[co + Lay.E_Y]}`);
  for (let i = 0; i < 40; i++) step(m, dirBits(6, 1), 0);
  for (let i = 0; i < 40; i++) step(m, 0, 0);
  check(m.S[co + Lay.E_X] === m.S[o0 + Lay.P_X] + C.hoverX, 'it follows her when she walks', `${m.S[co + Lay.E_X] - m.S[o0 + Lay.P_X]}`);
  fillView(m, view);
  const ev = view.ents[ce];
  check(ev.active && ev.kind === 4 && ev.move === 'companion' && ev.hp === 600 && !ev.down, 'view.ents[]: kind 4, move "companion", hp, down');
  // T: the origin "burr" shot spawns from the companion's live spot and the companion rides it
  const log = [];
  const iT = m.T[0].idIndex.T;
  traitApi.startMove(m, 0, iT);
  let spawnAt = null, rode = false;
  for (let f = 0; f < 40; f++) {
    const cx = m.S[co + Lay.E_X], cy = m.S[co + Lay.E_Y];
    step(m, 0, 0);
    for (let k = 0; k < m.events.count; k++) { const e = Array.from(m.events.data.subarray(k * 8, k * 8 + 8)); log.push(e); if (e[0] === E.PROJECTILE_SPAWN && e[2] === 0 && !spawnAt) spawnAt = [e[6] * 100, e[7] * 100, cx, cy]; }
    if (m.S[co + Lay.E_MOVE] > 0) rode = true;
  }
  check(spawnAt && Math.abs(spawnAt[0] - spawnAt[2]) <= 100 && Math.abs(spawnAt[1] - spawnAt[3]) <= 100 && rode,
    "T's shot (origin burr) spawns from the companion's spot and the companion rides it", JSON.stringify({ spawnAt, rode }));
  for (let i = 0; i < 60; i++) step(m, 0, 0);
  check(m.S[co + Lay.E_MOVE] === 0 && m.S[co + Lay.E_X] === m.S[o0 + Lay.P_X] + C.hoverX, 'after the shot it flies back to its spot');
  // the opponent's strikes hit it: hp goes down, onCompanionHit, COMPANION_HIT; at 0 it is down and falls
  m.S[co + Lay.E_HP] = 100;
  m.S[o1 + Lay.P_X] = m.S[co + Lay.E_X] + 6000;   // 4H (high box, 140-210 cm) reaches its spot
  for (let i = 0; i < 4; i++) step(m, 0, 0);
  const hits = [];
  for (let f = 0; f < 120 && !(m.S[co + Lay.E_FLAGS] & 32); f++) {
    step(m, 0, (f % 30) === 0 ? dirBits(4, -1) | H : 0);
    for (let k = 0; k < m.events.count; k++) if (m.events.data[k * 8] === E.COMPANION_HIT) hits.push(Array.from(m.events.data.subarray(k * 8, k * 8 + 8)));
  }
  for (let i = 0; i < 60; i++) step(m, 0, 0);
  check(hits.length >= 1 && got.length === hits.length && (m.S[co + Lay.E_FLAGS] & 32) && m.S[co + Lay.E_HP] === 0 && m.S[co + Lay.E_Y] === 0,
    "the opponent's strikes hit the companion (COMPANION_HIT, onCompanionHit); at 0 hp it is down on the floor", JSON.stringify({ hits, got, hp: m.S[co + Lay.E_HP], y: m.S[co + Lay.E_Y] }));
}
// ---- dashPercent(m, self, p): a dash's speed and distance; a trait with only walkPercent scales dashes by that; 0: no dash
{
  const dashGo = (traits, log) => {
    const m = mk(traits);
    resetPositions(m, [-200, 300]);
    for (let i = 0; i < 5; i++) step(m, 0, 0);
    const x0 = m.S[o0 + Lay.P_X];
    const seq = [dirBits(6, 1), 0, dirBits(6, 1)];
    for (let i = 0; i < 40; i++) { step(m, seq[i] || 0, 0); if (log) for (let k = 0; k < m.events.count; k++) log.push(m.events.data[k * 8]); }
    return m.S[o0 + Lay.P_X] - x0;
  };
  const base = dashGo(null), dp = dashGo([{ dashPercent: (m, self, p) => (p === 0 ? 150 : 100) }]);
  const wp = dashGo([{ walkPercent: (m, self, p) => (p === 0 ? 50 : 100) }]);
  const both = dashGo([{ walkPercent: () => 50, dashPercent: () => 100 }]);
  const foe = dashGo([null, { dashPercent: (m, self, p) => (p !== self ? 50 : 100) }]);
  const r = (v) => (v / base).toFixed(2);
  check(base > 0 && Math.abs(dp / base - 1.5) < 0.04 && Math.abs(wp / base - 0.5) < 0.04 && Math.abs(both / base - 1) < 0.04 && Math.abs(foe / base - 0.5) < 0.04,   // (the first tap walks a frame)
    "dashPercent scales the dash (both traits asked); without it walkPercent does; with it walkPercent doesn't", `${base} x${r(dp)} x${r(wp)} x${r(both)} x${r(foe)}`);
  const log = [];
  dashGo([{ dashPercent: () => 0 }], log);
  check(!log.includes(E.DASH), 'dashPercent 0: the dash input is ignored (no DASH)');
}
// ---- extraArmor outside a move: asked with (m, d, -1, 0) when d is not attacking (Svalla's Rime); not supers/unblockables
{
  const asked = [];
  const arm = { extraArmor: (m, d, mv, t) => { asked.push([mv, t]); return mv < 0 ? 1 : 0; }, damageIn: (m, d, a, dmg) => (dmg / 2) | 0 };
  const m = mk([null, arm]);
  resetPositions(m, 'close');
  for (let i = 0; i < 5; i++) step(m, 0, 0);
  const h0 = m.S[o1 + Lay.P_HEALTH], log = [];
  for (let f = 0; f < 30; f++) { step(m, f === 0 ? M : 0, 0); for (let k = 0; k < m.events.count; k++) log.push(Array.from(m.events.data.subarray(k * 8, k * 8 + 8))); }
  const hit = log.find((e) => e[0] === E.HIT && e[2] === 0);
  check(hit && (hit[5] & E.FLAG_ARMOR) && asked.some((a) => a[0] === -1 && a[1] === 0) && m.S[o1 + Lay.P_STATE] !== Lay.ST_HIT_HIGH && h0 - m.S[o1 + Lay.P_HEALTH] === hit[3],
    'extraArmor(m, d, -1, 0) armours a hit taken in neutral: no stun, damageIn applies', JSON.stringify({ hit, asked: asked.slice(0, 2), lost: h0 - m.S[o1 + Lay.P_HEALTH] }));
  const n = mk([null, arm]);
  resetPositions(n, 'close');
  for (let i = 0; i < 5; i++) step(n, 0, 0);
  const l2 = [];
  for (let f = 0; f < 30; f++) { step(n, f === 0 ? M : 0, dirBits(4, -1)); for (let k = 0; k < n.events.count; k++) l2.push(n.events.data[k * 8]); }
  check(l2.includes(E.BLOCK) && !l2.includes(E.HIT), 'a blocked hit is blocked (armour is asked only after the block checks)');
}
done();
