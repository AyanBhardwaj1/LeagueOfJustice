// League of Justice: computer opponents (owner: ai). Contract section 7.
//
//   const cpu = createCpu({ level: 1..6, player: 0|1, seed, fighter, opponent, rules, mode });
//   tag mode (contract 11): mode: 'tag', team: [point, partner], opponents: [point, partner]
//   (or fighters: [[a1, a2], [b1, b2]]). The CPU follows whoever is on point (view.p[i].id).
//   bits = cpu.think(view, events);   // once per sim step, allocates nothing
//   cpu.reset();                      // round start / rematch
//
// What the CPU may know, like a human at the screen:
//   - the opponent, and everything that happens between the fighters, only through the view as it was
//     `delay` frames ago (level 1 about 30, level 6 about 13, with jitter). It never reads the other
//     player's input bits (view.p[other].inputs is never touched).
//   - its own position, facing, meter and current move from the current view (a player knows what they
//     pressed); its own hits, blocks and hitstun also only through the delayed picture.
//   - the frame data of both fighters (fighter JSON), like an experienced player.
// It produces real inputs over frames: motions (236, 623, 41236, 236236, charge), button pairs, dashes, jumps.
// Deterministic for a given seed (own integer rng, no Math.random). Integer arithmetic only inside think(),
// so no number is ever boxed: positions in cm, speeds in 1/100 cm per frame, chances in parts of 4096.

import { bitsOfDir, L, M, H, X, G, TAG, ASSIST } from '../core/input-bits.js';
import { STATE_NAMES } from '../sim/layout.js';
import {
  buildKnowledge, MAX_HITS, MAX_SEQ, TRAV_F, K_NORMAL, K_COMMAND, K_SPECIAL, K_SUPER, K_THROW, K_VOW,
  GD_HIGH, GD_LOW, GD_OVERHEAD, GD_UNBLOCKABLE, GD_THROW, startsAt,
  MO_SEQ, MO_CHARGE_B, MO_CHARGE_D, TG_REVERSAL, CC_SUPER,
} from './know.js';
import { buildRoutes, MAXLEN, LK_CHAIN, LK_CANCEL, LK_LINK } from './routes.js';
import { levelInts } from './levels.js';
import { archetypeOf, styleFor } from './styles.js';

// ---- state codes from the sim's interned names ----
const ST = new Map();
for (let i = 0; i < STATE_NAMES.length; i++) ST.set(STATE_NAMES[i], i);
const sc = (n) => (ST.has(n) ? ST.get(n) : -99);
const S_IDLE = sc('idle'), S_WALKF = sc('walkF'), S_WALKB = sc('walkB'), S_CROUCH = sc('crouch'),
  S_GUARD = sc('guard'), S_GUARDC = sc('guardCrouch'), S_PREJUMP = sc('prejump'),
  S_LAND = sc('land'), S_DASHF = sc('dashF'), S_DASHB = sc('dashB'),
  S_BLOCK = sc('block'), S_BLOCKC = sc('blockCrouch'), S_HITHIGH = sc('hitHigh'), S_HITLOW = sc('hitLow'),
  S_HITCROUCH = sc('hitCrouch'), S_HITAIR = sc('hitAir'), S_CRUMPLE = sc('crumple'), S_SPLAT = sc('wallSplat'),
  S_KD = sc('knockdown'), S_WAKE = sc('wakeup'), S_ROLL = sc('backRoll'), S_THROWN = sc('thrown'),
  S_THROWING = sc('throwing'), S_TECH = sc('throwTech'), S_BREAK = sc('breakaway'), S_PGWHIFF = sc('pgWhiff');
const PH = new Map([['intro', 0], ['fight', 1], ['super', 2], ['vow', 3], ['ko', 4], ['roundEnd', 5], ['matchEnd', 6], ['transition', 7]]);
const PH_FIGHT = 1, PH_SUPER = 2, PH_VOW = 3, PH_TRANSITION = 7;
const MOVE_PHASE = new Map([['startup', 1], ['active', 2], ['recovery', 3]]);

// ---- perception ring (Int32Array: cm, 1/100 cm per frame, frames) ----
const RING = 64; // power of two, longer than the longest delay
const NF = 34;
const MOVE_CACHE = 256;   // sim move indices cached per fighter
const F_X = 0, F_Y = 1, F_VX = 2, F_VY = 3, F_FACE = 4, F_HP = 5, F_METER = 6, F_MOVE = 7, F_MFRAME = 8,
  F_MPHASE = 9, F_HSTUN = 10, F_BSTUN = 11, F_CROUCH = 12, F_AIR = 13, F_GUARD = 14, F_KD = 15, F_COMBO = 16,
  F_INV = 17, F_STATE = 18, F_MLEN = 19, F_HSTOP = 20, F_NEAR = 21, F_PROJ = 22, F_PROJX = 23, F_PROJVX = 24,
  F_PROJY = 25, F_CDMG = 26, F_HPMAX = 27, F_PHASE = 28, F_TIMER = 29, F_HALFW = 30, F_VALID = 31,
  F_HTOP = 32,   // top of the hurt boxes above the feet, cm (0: no boxes in the view)
  F_NOGUARD = 33;   // this fighter cannot block or guard just now (a trait's P_NO_GUARD, a decree): view noGuard

const ACT_IDLE = 0, ACT_TAPE = 1, ACT_COMBO = 2;
const P_PREDICT_LEVEL = 4;   // from this level on, punishes come from frame data, not from seeing the recovery
const IN_FOOTSIE = 0, IN_APPROACH = 1, IN_RETREAT = 2, IN_TURTLE = 3, IN_ZONE = 4, IN_JUMPIN = 5,
  IN_DASHIN = 6, IN_THROW = 7, IN_POKE = 8, IN_LOWSTART = 9;
const INTENT_NAMES = ['footsies', 'approach', 'retreat', 'turtle', 'zoning', 'jump in', 'dash in', 'throw', 'poke', 'low', 'random special'];
const OK_MEATY = 0, OK_THROW = 1, OK_BAIT = 2, OK_BACKOFF = 3, OK_LOW = 4, OK_OVERHEAD = 5, OK_GRAB = 6;
const WK_REVERSAL = 1, WK_BACKDASH = 2, WK_TECH = 3, WK_JUMP = 4, WK_MASH = 5;
const PR_THROW = 0, PR_JAB = 1, PR_LOW = 2, PR_OVERHEAD = 3, PR_BLOCK = 4, PR_BACK = 5, PR_POKE = 6, PR_GRAB = 7;

// habit counters (Int32Array)
const HB_JUMPS = 0, HB_NEUTRAL_T = 1, HB_BLOCK_HI = 2, HB_BLOCK_LO = 3, HB_WAKE_BLOCK = 4, HB_WAKE_REV = 5,
  HB_WAKE_BACK = 6, HB_WAKE_JUMP = 7, HB_WAKE_THROW = 8, HB_WAKE_ATTACK = 9, HB_OKI_MEATY = 10, HB_OKI_THROW = 11,
  HB_OKI_WAIT = 12, HB_THROWS = 13, HB_CLOSE_T = 14, HB_POKES = 15, HB_FOOTSIE_T = 16, HB_USE_LOW = 17,
  HB_USE_OH = 18, HB_TECHS = 19, HB_THROWN = 20, HB_VOW_STAKE = 21, HB_VOW_N = 22, HB_AA = 23, HB_MYJUMPS = 24,
  HB_N = 32;
export const HABIT_NAMES = ['jumps', 'neutralFrames', 'blockStand', 'blockCrouch', 'wakeBlock', 'wakeReversal', 'wakeBackdash',
  'wakeJump', 'wakeThrow', 'wakeAttack', 'okiMeaty', 'okiThrow', 'okiWait', 'throws', 'closeFrames', 'pokes', 'footsieFrames',
  'usedLow', 'usedOverhead', 'techedMyThrow', 'myThrowsStarted', 'vowStakeSum', 'vows', 'antiAirsOnMyJumps', 'myJumps'];

const FALLBACK_FIGHTER = {
  id: 'generic', name: 'Generic', health: 10000,
  walk: { forward: 4, back: 3.2 }, dash: { forward: [18, 110], back: [22, 90, 6] },
  jump: { prejump: 4, height: 150, frames: 42, forward: 4.6, back: 4 },
  moves: [
    { id: '5L', kind: 'normal', input: '5L', from: ['stand'], startup: 4, active: 3, recovery: 9, cancel: ['chain', 'special'], chain: ['5M'],
      hits: [{ at: 5, len: 3, box: [[20, 120, 50, 20]], damage: 300, guard: 'mid', hitstun: 13, blockstun: 9, push: [12, 14], strength: 0 }] },
    { id: '2L', kind: 'normal', input: '2L', from: ['crouch', 'stand'], startup: 5, active: 3, recovery: 9, cancel: ['chain', 'special'], chain: ['2M'],
      hits: [{ at: 6, len: 3, box: [[20, 10, 55, 20]], damage: 250, guard: 'low', hitstun: 12, blockstun: 8, push: [12, 14], strength: 0 }] },
    { id: '5M', kind: 'normal', input: '5M', from: ['stand'], startup: 7, active: 3, recovery: 15, cancel: ['special'],
      hits: [{ at: 8, len: 3, box: [[25, 100, 70, 25]], damage: 550, guard: 'mid', hitstun: 17, blockstun: 13, push: [16, 18], strength: 1 }] },
    { id: '2M', kind: 'normal', input: '2M', from: ['crouch', 'stand'], startup: 8, active: 3, recovery: 15, cancel: ['special'],
      hits: [{ at: 9, len: 3, box: [[25, 5, 85, 25]], damage: 500, guard: 'low', hitstun: 16, blockstun: 12, push: [16, 18], strength: 1 }] },
    { id: '5H', kind: 'normal', input: '5H', from: ['stand'], startup: 11, active: 4, recovery: 20,
      hits: [{ at: 12, len: 4, box: [[25, 90, 95, 35]], damage: 850, guard: 'mid', hitstun: 21, blockstun: 16, push: [20, 22], strength: 2 }] },
    { id: 'j.H', kind: 'air', input: 'j.H', from: ['air'], startup: 8, active: 6, recovery: 6,
      hits: [{ at: 9, len: 6, box: [[10, -20, 60, 50]], damage: 800, guard: 'overhead', hitstun: 18, blockstun: 14, push: [10, 12], strength: 2 }] },
    { id: 'X', kind: 'throw', input: 'X', from: ['stand'], startup: 5, active: 2, recovery: 20,
      hits: [{ at: 6, len: 2, box: [[20, 50, 50, 80]], damage: 1200, guard: 'throw', strength: 2 }], throw: { frames: 30, escape: 7 } },
  ],
};

// Pure helpers live at module level, not inside createCpu: every CPU instance then calls the very same
// function objects, so V8 sees one call target per site and inlines them even with two CPUs in a match.
function clampi(v, a, b) { return v < a ? a : v > b ? b : v; }
function iabs(v) { return v >= 0 ? v : 0 - v; }
function idiv(n, d) {   // floor(n / d) for 0 <= n < 2^30, d > 0, with shifts only
  if (n < d) return 0;
  let q = 0, bit = 1, dd = d;
  while (dd <= (n >> 1)) { dd <<= 1; bit <<= 1; }
  while (bit > 0) { if (n >= dd) { n -= dd; q |= bit; } dd >>= 1; bit >>= 1; }
  return q;
}
// view metres -> whole cm, metres per frame -> 1/100 cm per frame (rounded, never -0)
function cm(m) { return m >= 0 ? (m * 100 + 0.5) | 0 : 0 - ((0.5 - m * 100) | 0); }
function cv(m) { return m >= 0 ? (m * 10000 + 0.5) | 0 : 0 - ((0.5 - m * 10000) | 0); }

// The only code that touches the view's doubles. Kept small, module-level (one closure, monomorphic) and
// free of calls, so V8 optimises it within a few hundred frames and it stays optimised: every double stays
// unboxed inside and only whole numbers leave. Code that runs unoptimised (after a deopt elsewhere) then
// still allocates nothing, because the rest of the CPU only ever sees small integers.
// Position, velocity and the near hurt edge (cm) of one fighter into the snapshot at b. Math.round (and
// abs) instead of sign branches: every path runs every frame, so no rarely taken branch can deoptimise it.
function snapBody(q, snap, b, face, bodyFront) {
  const xc = Math.round(q.x * 100) | 0;
  snap[b + F_X] = xc;
  snap[b + F_Y] = Math.round(q.y * 100) | 0;
  snap[b + F_VX] = Math.round(q.vx * 10000) | 0;
  snap[b + F_VY] = Math.round(q.vy * 10000) | 0;
  let edge = xc + face * bodyFront;
  const nh = q.nHurt | 0;
  const hurt = q.hurt;
  snap[b + F_HTOP] = 0;
  if (nh > 0 && hurt) {
    // the box edge furthest toward the facing side: max of x * face over both edges of every box
    let e = -1000, top = -1000;
    for (let k = 0; k < nh; k++) {
      const x0 = hurt[k * 4] * face, x1 = hurt[k * 4 + 2] * face;
      e = Math.max(e, x0, x1);
      top = Math.max(top, hurt[k * 4 + 3]);
    }
    edge = (Math.round(e * 100) | 0) * face;
    snap[b + F_HTOP] = Math.round((top - q.y) * 100) | 0;   // a crouch, a low-profile move: what a high attack can hit
  }
  snap[b + F_NEAR] = edge;
}
// Fighter p's projectile (for the opponent: the one closest to meXc) into the snapshot at b.
function snapProj(ents, p, nearest, meXc, snap, b) {
  snap[b + F_PROJ] = 0;
  let best = 1000000;
  const n = ents.length;
  for (let k = 0; k < n; k++) {
    const en = ents[k];
    if (!en || !en.active || en.owner !== p) continue;
    if (en.kind !== 1 && en.kind !== 'projectile') continue;
    const ex = Math.round(en.x * 100) | 0;
    const dx = nearest * Math.abs(ex - meXc);
    if (dx < best) {
      best = dx;
      snap[b + F_PROJ] = 1; snap[b + F_PROJX] = ex;
      snap[b + F_PROJVX] = Math.round(+en.vx * 10000) | 0;
      snap[b + F_PROJY] = Math.round(+en.y * 100) | 0;
    }
  }
}
function halfWidthCm(st) {
  if (!st) return 600;
  const hw = st.halfWidth;
  return typeof hw === 'number' && hw > 0 ? Math.round(hw * 100) | 0 : 600;
}

// creation time only: a team list from a fighter, a list, or nothing
function teamList(x) { return Array.isArray(x) ? x.filter((f) => f && typeof f === 'object' && !Array.isArray(f)) : x && typeof x === 'object' ? [x] : []; }
function withFirst(list, f) {
  if (!f || typeof f !== 'object' || Array.isArray(f)) return list;
  const rest = list.filter((g) => g !== f && !(g.id && g.id === f.id));
  return [f].concat(rest);
}

export function createCpu(opts) {
  const o = opts || {};
  const level = clampi((o.level | 0) || 3, 1, 6);
  const P = levelInts(level);
  const me = (o.player | 0) === 1 ? 1 : 0;
  const op = 1 - me;
  const rules = o.rules || null;
  const tagMode = o.mode === 'tag';
  // my fighters and theirs: one each in versus, a team of two in tag (point first)
  const fs = Array.isArray(o.fighters) ? o.fighters : null;
  let myList = withFirst(teamList(o.team || (fs && Array.isArray(fs[me]) ? fs[me] : null)), o.fighter || (fs && !Array.isArray(fs[me]) ? fs[me] : null));
  if (!myList.length) myList = [FALLBACK_FIGHTER];
  let opList = withFirst(teamList(o.opponents || (fs && Array.isArray(fs[op]) ? fs[op] : null)), o.opponent || (fs && !Array.isArray(fs[op]) ? fs[op] : null));
  if (!opList.length) opList = [myList[0]];
  const myKs = myList.map((f) => buildKnowledge(f, rules)), opKs = opList.map((f) => buildKnowledge(f, rules));
  const myRTs = myKs.map((k) => buildRoutes(k, rules));
  const myStyles = myList.map((f, i) => styleFor(archetypeOf(f, myKs[i])));
  const myIds = myList.map((f) => (typeof f.id === 'string' ? f.id : '')), opIds = opList.map((f) => (typeof f.id === 'string' ? f.id : ''));
  const nMine = myKs.length, nTheirs = opKs.length;
  const myJumpH = Int32Array.from(myKs, (k) => Math.round(k.jumpH || 150)), myJumpT = Int32Array.from(myKs, (k) => Math.round(k.jumpFrames || 42));
  let myIdx = 0, opIdx = 0;
  let K = myKs[0], OK = opKs[0], RT = myRTs[0], SY = myStyles[0];

  // rule numbers (defaults = data/rules.json v1)
  const RR = rules || {};
  const kdR = RR.knockdown || {};
  const softGround = (kdR.down && kdR.down.groundFrames) || 36, softWake = (kdR.down && kdR.down.wakeFrames) || 16;
  const quickWindow = kdR.quickWindow || 12;
  const throwImmuneWake = kdR.throwImmuneAfterWake || 4;
  const breakCost = (RR.breakaway && RR.breakaway.cost) || 2000;
  const breakMinHits = (RR.breakaway && RR.breakaway.minComboHits) || 2;
  const vowAfter = (RR.vow && RR.vow.availableAfterFrames) || 600;
  const linkWindow = (RR.input && RR.input.linkWindow) || 5;
  const chargeFrames = (RR.input && RR.input.chargeFrames) || 40;
  const pgWindow = (RR.perfectGuard && RR.perfectGuard.window) || 4;
  const superCost = (RR.meter && RR.meter.superCost) || 4000;
  const cancelGrace = (RR.cancel && RR.cancel.cancelGrace) || 2;
  const motionStep = level <= 2 ? 2 : 1;
  let jumpReach = 0, oppPokeR = 0, myPokeR = 0, myThrowR = 0, oppThrowR = 0, fastReach = 70, jumpH = 150, jumpT = 42;
  function derive() {   // numbers that follow the fighters on point
    jumpReach = K.jumpDist | 0; jumpH = myJumpH[myIdx]; jumpT = myJumpT[myIdx];
    oppPokeR = OK.maxPokeReach | 0; myPokeR = K.maxPokeReach | 0;
    myThrowR = K.throwRangeCm | 0; oppThrowR = OK.throwRangeCm | 0;
    fastReach = K.fastest >= 0 ? K.reach[K.fastest] : 70;
  }
  derive();
  // tag rules (contract 11)
  const TR = RR.tag || {};
  const tagCancelCost = TR.tagCancelCost || 1000, tagCooldownF = TR.tagCooldown || 90, duoCost = TR.duoSuperCost || 2000;

  // ---- integer helpers ----
  // Inside think() every intermediate value stays a small integer (|v| < 2^30, never -0, never a fraction):
  // V8 keeps those untagged even in code it has not optimised, so nothing is ever boxed. Hence no
  // division (long division by shifts), no unary minus on a value that can be 0, and an rng whose
  // state never leaves 30 bits.
  // a * b / c, truncated toward zero like (a * b / c) | 0; |a * b| must stay below 2^30
  function md(a, b, c) {
    if (c <= 0) return 0;
    const n = a * b;
    return n >= 0 ? idiv(n, c) : 0 - idiv(0 - n, c);
  }
  function mix(base, adapted) { return (base * (4096 - P.adapt) + adapted * P.adapt) >> 12; }

  // ---- deterministic rng: subtractive lagged Fibonacci (lags 24, 55) mod 2^30, Knuth's ran3 family ----
  const rs = new Int32Array(55);
  let rI = 0, rJ = 31;
  function seedRng(s) {   // runs once at creation, outside rounds: free to use any arithmetic
    let x = ((s | 0) ^ 0x5bd1e995 ^ Math.imul(me + 1, 0x27d4eb2d)) | 0;
    for (let k = 0; k < 55; k++) {
      x = Math.imul(x ^ (x >>> 15), 0x2c1b3c6d); x ^= x >>> 12; x = Math.imul(x, 0x297a2d39); x ^= x >>> 15;
      x = (x + 0x6d2b79f5) | 0;
      rs[k] = x & 0x3fffffff;
    }
    rI = 0; rJ = 31;
    for (let k = 0; k < 220; k++) next30();
  }
  function next30() {
    if (++rI === 55) rI = 0;
    if (++rJ === 55) rJ = 0;
    const v = (rs[rI] - rs[rJ]) & 0x3fffffff;
    rs[rI] = v;
    return v;
  }

  seedRng(o.seed === undefined ? 1 : o.seed);
  function ch(p4096) { return (next30() >> 18) < p4096; }   // top 12 bits: 0..4095
  function rint(a, b) { return b <= a ? a : a + (next30() % (b - a + 1)); }
  const W = new Int32Array(16);
  function pickW(n) {
    let tot = 0;
    for (let k = 0; k < n; k++) if (W[k] > 0) tot += W[k];
    if (tot <= 0) return 0;
    let x = rint(0, tot - 1);
    for (let k = 0; k < n; k++) { const w = W[k] > 0 ? W[k] : 0; if (x < w) return k; x -= w; }
    return n - 1;
  }

  // ---- memory, all preallocated ----
  const snap = new Int32Array(RING * 2 * NF);
  const HB = new Int32Array(HB_N);
  let halfWNow = 0, areaNow = -1;
  const mvCacheK = new Int32Array(2 * MOVE_CACHE);
  const mvCacheId = new Array(2 * MOVE_CACHE).fill('');   // strings only (the view's own ids)
  const tapeDir = new Int8Array(40), tapeBtn = new Int16Array(40), tapeLen = new Int8Array(40);
  let tapeN = 0, tapePos = 0, tapeT = 0;

  let tick = 0, firstTick = 1, pTick = -1, lastPTick = -1, lag = 0, delayNow = P.delay, delayReroll = 0, lastHabit = -1;
  let lastOut = 0, act = ACT_IDLE, roundCheck = 1;
  let intent = IN_FOOTSIE, intentUntil = 0, intentArg = 5, intentStep = 0, footTarget = 150;
  let preStance = 1, preStanceUntil = 0;
  let oppInst = 0, prevOm = -1, prevOf = 0, oppJumpInst = 0, comboSeen = 0;
  let thr = 0, thrGuard = 1, thrT = 0, thrHit = 0, thrKey = -1, thrStance = 1, thrMiss = 0, thrMash = 0, pgAt = -1, thrJump = 0, thrArmor = -1,
    thrNg = 0, thrNgMove = -1;
  let punInst = -1, punAdv = 0, aaInst = -1, aaGo = 0, aaErr = 0, aaMove = -1, pokeInst = -1;
  let cR = -1, cStep = 0, cPressed = 0, cWait = 0, cContact = -1, cFirstContact = -1, cMotion = 0, cJit = 0,
    cPressTick = 0, cLinkLead = 2, cPrevMove = -1, cExtra = -1;
  let kdTick = -1, wkAct = 0, wkRise = 0, wkPressed = 0, wkSeenWake = -1, wkEnd = -1, wkMove = -1;
  let okiInst = -1, okiPlan = OK_MEATY, okiEnd = -1, okiStart = -1, okiDone = 0, okiMove = -1, okiWait = 0;
  let prInst = -1, prChoice = PR_BLOCK, prTick = 0, prMove = -1, prWait = 0;
  let lastMyMove = -1, lastMyMoveEnd = -1, lastMyContact = 0, myMovePrev = -1, myContactNow = 0;
  let bstunPrev = 0, techAt = -1, blockedOm = -1, blockEnd = -100;
  let grdNext = 0, grdOn = 0, grdJump = -1, grdJumpOn = 0, closeSeen = 0;
  let duoInst = -1, thrownAt = -1, thrownTech = 0, myComboN = 0, tagNext = 0, lastTagTick = -10000, asNext = 0, asComboInst = -1, tagComboInst = -1, asApproachInst = -1, asProjInst = -1, asOkiInst = -1;
  let jinMove = -1, jinPressed = 0;
  let bkInst = -1, bkGo = 0, bkAt = 3, breakUsed = 0;
  let vowUsed = 0, vowEnter = -1, vowStake = 0, vowPressAt = -1, vowInit = 0, lastVowTick = -1000, fightTicks = 0, vowChoice = 0, vowSeenResult = 0;
  let wwStart = -1, wwDone = 1, owStart = -1, owDone = 1;
  let chargeB = 0, chargeD = 0, phasePrev = -1;
  let dbgIntent = 'footsies', dbgLast = 'idle', dbgPun = '', dbgPunW = 0, dbgPunG = 0;

  // ---- ring access ----
  function cur(f) { return snap[((tick & (RING - 1)) * 2 + me) * NF + f]; }
  function po(f) { return snap[((pTick & (RING - 1)) * 2 + op) * NF + f]; }   // opponent, as seen
  function pm(f) { return snap[((pTick & (RING - 1)) * 2 + me) * NF + f]; }   // myself, as seen
  function at(t, p, f) { return snap[((t & (RING - 1)) * 2 + p) * NF + f]; }
  function moveIndexOf(KK, id) {
    if (!id) return -1;
    const v = KK.index.get(id);
    return v === undefined ? -1 : v;
  }

  // Copy what is on screen this frame into the ring. Reads the contract's view fields only, never
  // view.p[i].inputs. Facts about the opponent are read back only through the delayed picture.
  // The view's metres are doubles: each is rounded to whole cm right here, in expressions and never passed
  // to a function, so optimised code keeps them unboxed (a call with a double argument boxes it).
  function record(view) {
    const ph = PH.get(view.phase);
    const st = view.stage, area = st ? st.area | 0 : 0;
    if (halfWNow === 0 || area !== areaNow) { halfWNow = halfWidthCm(st); areaNow = area; }   // changes only between areas
    const halfW = halfWNow;
    const ents = view.ents;
    const timer = view.timer | 0;
    const row = (tick & (RING - 1)) * 2;
    for (let p = 0; p < 2; p++) {
      const q = view.p[p];
      snapBody(q, snap, (row + p) * NF, q.facing < 0 ? -1 : 1, (p === me ? K : OK).bodyFront);
    }
    const meXc = snap[(row + me) * NF + F_X];
    for (let p = 0; p < 2; p++) {
      const q = view.p[p];
      const b = (row + p) * NF;
      const KK = p === me ? K : OK;
      snap[b + F_FACE] = q.facing < 0 ? -1 : 1;
      snap[b + F_HP] = q.health | 0; snap[b + F_HPMAX] = (q.healthMax | 0) || KK.health;
      snap[b + F_METER] = q.meter | 0;
      snap[b + F_MOVE] = moveOf(p, KK, q);
      snap[b + F_MFRAME] = q.moveFrame | 0;
      const mp = MOVE_PHASE.get(q.movePhase);
      snap[b + F_MPHASE] = mp === undefined ? 0 : mp;
      snap[b + F_MLEN] = q.moveLength | 0;
      snap[b + F_HSTUN] = q.hitstun | 0; snap[b + F_BSTUN] = q.blockstun | 0;
      snap[b + F_HSTOP] = q.hitstopSelf | 0;
      snap[b + F_CROUCH] = q.crouching ? 1 : 0; snap[b + F_AIR] = q.airborne ? 1 : 0;
      snap[b + F_GUARD] = q.guarding | 0; snap[b + F_NOGUARD] = q.noGuard ? 1 : 0;
      // frames left on the ground when the view says (wakeIn), else just down or not
      const wi = q.wakeIn | 0;
      snap[b + F_KD] = wi > 0 ? wi : (q.knockdown ? 1 : 0);
      snap[b + F_COMBO] = q.combo | 0; snap[b + F_CDMG] = q.comboDamage | 0;
      snap[b + F_INV] = q.invuln | 0;
      const sv = ST.get(q.state);
      snap[b + F_STATE] = sv === undefined ? -1 : sv;
      if (ents) snapProj(ents, p, p === me ? 0 : 1, meXc, snap, b); else snap[b + F_PROJ] = 0;
      snap[b + F_PHASE] = ph === undefined ? -1 : ph; snap[b + F_TIMER] = timer; snap[b + F_HALFW] = halfW;
      snap[b + F_VALID] = 1;
    }
  }
  // My move index for the view's move id. The view's moveIndex (the sim's table) is cached per fighter so
  // the string lookup runs once per move; the id is checked so a stale or missing index is never trusted.
  function moveOf(p, KK, q) {
    const id = q.move;
    if (!id) return -1;
    const mi = q.moveIndex | 0;
    const co = p * MOVE_CACHE;
    if (mi >= 0 && mi < MOVE_CACHE && mvCacheId[co + mi] === id) return mvCacheK[co + mi];
    const v = moveIndexOf(KK, id);
    if (mi >= 0 && mi < MOVE_CACHE) { mvCacheId[co + mi] = id; mvCacheK[co + mi] = v; }
    return v;
  }

  // ---- perception: the picture from `lag` frames ago ----
  function perceive() {
    if (tick >= delayReroll) {
      delayNow = P.delay + rint(P.jitterLo, P.jitterHi);
      delayReroll = tick + rint(18, 40);
    }
    let t = tick - delayNow;
    if (t < lastPTick) t = lastPTick;
    if (t < firstTick) { pTick = -1; lag = 0; return; }
    pTick = t; lastPTick = t; lag = tick - t;
  }

  // ---- input tape ----
  function tapeClear() { tapeN = 0; tapePos = 0; tapeT = 0; }
  function tapePush(dir, btn, len) {
    if (tapeN >= 40) return;
    tapeDir[tapeN] = dir; tapeBtn[tapeN] = btn; tapeLen[tapeN] = len < 1 ? 1 : len; tapeN++;
  }
  function tapeStep(face) {
    if (tapePos >= tapeN) return -1;
    const b = bitsOfDir(tapeDir[tapePos], face) | tapeBtn[tapePos];
    tapeT++;
    if (tapeT >= tapeLen[tapePos]) { tapePos++; tapeT = 0; }
    return b;
  }
  // move i (own): motion directions, then the press held 2 frames
  function tapeMove(i) {
    const btn = K.buttons[i];
    if (lastOut & btn) tapePush(K.motion[i] === MO_SEQ ? K.seq[i * MAX_SEQ] : K.dir[i], 0, 1); // release first: a fresh press
    if (K.motion[i] === MO_SEQ) {
      const n = K.seqLen[i];
      for (let k = 0; k < n - 1; k++) { const d = K.seq[i * MAX_SEQ + k]; tapePush(d, 0, d === 5 ? motionStep + 1 : motionStep); }
    }
    tapePush(K.dir[i], btn, 2);
  }
  function canUse(i) {
    if (i < 0) return false;
    if (K.cost[i] > cur(F_METER)) return false;
    if (K.motion[i] === MO_CHARGE_B && chargeB < chargeFrames) return false;
    if (K.motion[i] === MO_CHARGE_D && chargeD < chargeFrames) return false;
    if (K.kind[i] === K_VOW && !vowReady()) return false;
    return true;
  }
  function canStart(i) { return canUse(i) && startsAt(K, i, feetDist()); }
  function doMove(i, why) {
    tapeClear(); tapeMove(i); act = ACT_TAPE; dbgLast = why;
    return tapeStep(cur(F_FACE));
  }
  function doDash(fwd) {
    tapeClear();
    const d = fwd ? 6 : 4;
    tapePush(d, 0, 2); tapePush(5, 0, 2); tapePush(d, 0, 2);
    act = ACT_TAPE; dbgLast = fwd ? 'dash in' : 'back dash';
    return tapeStep(cur(F_FACE));
  }
  function doJump(dir, airMove) {
    tapeClear();
    tapePush(dir, 0, K.jumpPre + 2);
    act = ACT_TAPE; jinMove = airMove; jinPressed = 0; dbgLast = 'jump';
    HB[HB_MYJUMPS]++;
    return tapeStep(cur(F_FACE));
  }
  function vowReady() { return vowUsed === 0 && fightTicks > vowAfter + 30 && K.vow >= 0; }

  // Frames in (pTick, tick] in which the fight stood still (hit stop on me, a super or Vow freeze): a move's frame
  // counter does not run in them, so what was seen `lag` frames ago is fewer frames along than `lag`.
  function frozenSince() {
    let n = 0;
    for (let t = pTick + 1; t <= tick; t++) if (at(t, me, F_HSTOP) > 0 || at(t, me, F_PHASE) !== PH_FIGHT) n++;
    return n;
  }

  // ---- geometry (cm, integers) ----
  function feetDist() { return iabs(cur(F_X) - po(F_X)); }
  function gapToOpp() { return iabs(cur(F_X) - po(F_NEAR)); }   // what my attacks must reach
  function gapToMe() { return iabs(po(F_X) - cur(F_NEAR)); }    // what their attacks must reach
  function cornered() { const x = cur(F_X); return (x >= 0 ? x : 0 - x) > cur(F_HALFW) - 70 && (x > 0) === (po(F_X) < x); }

  // ---- threat: an attack seen coming ----
  function threatEval() {
    thr = 0;
    if (pTick < 0) return 0;
    const om = po(F_MOVE), ph = po(F_MPHASE);
    if (om >= 0 && (ph === 1 || ph === 2) && OK.nHits[om] > 0 && OK.kind[om] !== K_THROW && (OK.guardMask[om] & (1 << GD_THROW)) === 0) {
      const fNow = po(F_MFRAME) + lag - frozenSince();
      let h = -1;
      for (let k = 0; k < OK.nHits[om]; k++) {
        const q = om * MAX_HITS + k;
        if (OK.hitAt[q] + OK.hitLen[q] - 1 >= fNow - 1) { h = k; break; }
      }
      if (h >= 0) {
        const q = om * MAX_HITS + h;
        if (OK.proj[om]) {
          thr = 2; thrGuard = OK.hitGuard[q]; thrHit = h;
          thrT = OK.hitAt[q] - fNow + md(gapToMe(), 100, OK.projSpeed100[om] > 0 ? OK.projSpeed100[om] : 100);
        } else if (OK.hitReach[q] + 30 >= gapToMe()) {
          thr = 1; thrGuard = OK.hitGuard[q]; thrT = OK.hitAt[q] - fNow; thrHit = h;
        }
      }
    } else if (om < 0 && (ph === 1 || ph === 2) && gapToMe() < 110) {
      thr = 1; thrGuard = 1; thrT = 0; thrHit = 0;
    }
    if (thr === 0 && po(F_PROJ) !== 0) {
      const px = po(F_PROJX), pvx = po(F_PROJVX);
      if ((cur(F_X) - px > 0) === (pvx > 0) && pvx !== 0) {
        const sp = pvx > 0 ? pvx : 0 - pvx;
        const t = md(iabs(cur(F_NEAR) - px) - 30, 100, sp) - lag;
        if (t < 36) { thr = 3; thrGuard = 1; thrT = t; thrHit = 0; }
      }
    }
    if (thr !== 0) {
      const key = thr === 3 ? (0x40000 | (oppInst & 0xffff)) : (((oppInst & 0xffff) << 3) | thrHit);
      if (key !== thrKey) { thrKey = key; decideStance(); }
    }
    return thr;
  }
  function guardNeed(g) { return g === GD_LOW ? 2 : g === GD_OVERHEAD ? 1 : g === GD_UNBLOCKABLE ? -1 : 0; }
  function decideStance() {
    const need = guardNeed(thrGuard);
    thrMiss = ch(P.missBlock) ? 1 : 0;
    thrMash = thrMiss === 0 && ch(P.mashOnThreat) ? 1 : 0;
    thrJump = 0;
    if (need === 0) thrStance = thrGuard === GD_HIGH ? 2 : (cur(F_CROUCH) !== 0 ? 2 : preStance);
    else if (need > 0) thrStance = thrT >= 0 ? (ch(P.blockReact) ? need : 3 - need) : preStance;
    else thrStance = preStance;
    pgAt = -1;
    // perfect guard: only on hits seen early enough to time, more often on projectiles
    if (P.pg > 0 && thrT >= 3) {
      const p = thr >= 2 ? (P.pg * 3) >> 1 : P.pg;
      if (ch(p)) pgAt = tick + thrT - rint(0, pgWindow - 1) + rint(0 - P.pgErr, P.pgErr);
    }
    // jump over a fireball in flight, only when the jump arc clears it (neutral jump: height at arrival)
    const d = feetDist();
    if (thr === 3 && d > 160 && ch(P.antiAir >> 2)) {
      const t = thrT - (K.jumpPre | 0);
      if (t >= 6 && t <= jumpT - 6 && md(4 * jumpH * t, jumpT - t, jumpT * jumpT) > po(F_PROJY) + 70) thrJump = 1;
    }
    // an armoured move through the attack (heavies and grapplers more): their remaining hits fit in the armour
    thrArmor = -1;
    if (P.armorUse > 0 && thr <= 2 && thrT >= 2) {
      const pa = md(P.armorUse, SY.armor, 100);
      if (ch(pa > 4000 ? 4000 : pa)) thrArmor = pickArmor();
    }
    // no guard (Ossuary's Going under, a decree): blocking does nothing, so get through it, beat it or get away
    thrNg = 0; thrNgMove = -1;
    if (cur(F_NOGUARD) !== 0) {
      thrMiss = 0; thrMash = 0; pgAt = -1;
      if (level >= 2 && ch(P.blockReact)) {
        if (thr === 3) thrJump = 1;
        else {
          if (thrArmor < 0 && P.armorUse > 0) thrArmor = pickArmor();
          if (thrArmor < 0) noGuardPlan();
        }
      }
    }
  }
  // 1: an invincible move timed through their hit, 2: back dash, 3: jump back, 4: hit first
  function noGuardPlan() {
    const gap = gapToOpp();
    for (let k = 0; k < K.reversals.length; k++) {
      const r = K.reversals[k];
      if (!canStart(r) || (K.invType[r] & 1) === 0 || K.reach[r] + 5 < gap) continue;
      if (thrT - armorLag(r) > K.invTo[r] + 12) continue;   // too far off to time
      thrNg = 1; thrNgMove = r; return;
    }
    const f = K.fastest;
    if (f >= 0 && canStart(f) && firstActive(f) + armorLag(f) <= thrT - 1 && K.reach[f] + 5 >= gap) { thrNg = 4; thrNgMove = f; return; }
    thrNg = K.dashBFrames > 0 && (K.dashBInv > 0 || thrT >= 5) ? 2 : 3;
  }
  function armorLag(i) { return (K.motion[i] === MO_SEQ ? (K.seqLen[i] - 1) * motionStep : 0) + 1; }
  function pickArmor() {
    const om = po(F_MOVE);
    if (om < 0 || OK.kind[om] === K_SUPER || (OK.guardMask[om] & ((1 << GD_UNBLOCKABLE) | (1 << GD_THROW))) !== 0) return -1;
    const left = OK.nHits[om] - thrHit;
    const gap = gapToOpp();
    let best = -1;
    for (let i = 0; i < K.n; i++) {
      if (K.armorHits[i] < left || K.armorTo[i] <= 0 || K.nHits[i] <= 0 || !canStart(i)) continue;
      if (K.motion[i] === MO_CHARGE_B || K.motion[i] === MO_CHARGE_D || K.reach[i] + 5 < gap) continue;
      if (thrT - armorLag(i) < K.armorFrom[i]) continue;   // too late to have the armour up in time
      if (best < 0 || K.damage[i] > K.damage[best]) best = i;
    }
    return best;
  }
  // Holding back blocks; with no guard (cur F_NOGUARD) it would only walk back, so it stands or crouches instead.
  function guardBits(stance, face) {
    if (cur(F_NOGUARD) !== 0) return bitsOfDir(stance === 2 ? 2 : 5, face);
    return bitsOfDir(stance === 2 ? 1 : 4, face);
  }
  function respondThreat(face) {
    if (thrMiss !== 0) return -1;
    if (thrJump !== 0 && cur(F_BSTUN) === 0) { thrJump = 0; return doJump(9, pickJumpIn()); }
    if (thrMash !== 0 && K.fastest >= 0 && cur(F_BSTUN) === 0) { thrMash = 0; return doMove(K.fastest, 'mash'); }
    if (thrArmor >= 0 && cur(F_BSTUN) === 0 && cur(F_MOVE) < 0) {
      const f = thrT - armorLag(thrArmor);   // my move frame when their hit lands, if I start now
      if (f < K.armorFrom[thrArmor] || !canStart(thrArmor)) thrArmor = -1;
      else if (f <= K.armorTo[thrArmor] - 1) { const a = thrArmor; thrArmor = -1; return doMove(a, 'armour through'); }
    }
    if (thrNg !== 0 && cur(F_BSTUN) === 0 && cur(F_HSTUN) === 0 && cur(F_MOVE) < 0 && cur(F_AIR) === 0) {
      const k = thrNg, mv = thrNgMove;
      if (k === 1) {
        const f = thrT - armorLag(mv);   // my move frame when their hit lands, if I start now
        if (!canStart(mv)) thrNg = 0;
        else if (f <= K.invTo[mv] - 1) { thrNg = 0; return doMove(mv, 'no guard: reversal'); }
      } else {
        thrNg = 0;
        if (k === 4 && canStart(mv)) return doMove(mv, 'no guard: hit first');
        if (k === 2) return doDash(false);
        if (k === 3) return doJump(7, -1);
      }
    }
    if (thrStance < 1) thrStance = preStance;
    const b = guardBits(thrStance, face);
    if (pgAt >= 0) {
      if (tick === pgAt && (lastOut & G) === 0) { dbgLast = 'perfect guard'; return b | G; }
      if (tick > pgAt) pgAt = -1;
    }
    dbgLast = thrStance === 2 ? 'guard low' : 'guard high';
    return b;
  }

  // ---- route picking ----
  function meterBudget(purpose) {
    const m = cur(F_METER);
    if (!ch(P.meterUse)) return 0;
    let reserve = 0;
    if (level >= 5 && breakUsed === 0 && cur(F_HP) * 100 < cur(F_HPMAX) * 35 && purpose !== 2) reserve = breakCost;
    return m - reserve > 0 ? m - reserve : 0;
  }
  // From level 3 up a player banks meter for the super instead of spending each bar on Oath enders
  // (still spends one now and then, and always when it finishes the round).
  function oathOk() {
    if (level < 3 || K.supers.length === 0 || cur(F_METER) >= superCost) return true;
    return ch(level >= 5 ? 700 : 1100);
  }
  function firstActive(i) { return K.proj[i] !== 0 ? K.projSpawn[i] + 1 : K.firstHit[i]; }
  // window: frames before the target is free again; gap: cm my starter must reach
  function pickRoute(window, gap, purpose) {
    const budget = meterBudget(purpose);
    const useSuper = ch(P.super);
    const oppHp = po(F_HP);
    const spendOath = oathOk();
    const noise = (7 - level) * 220;
    const slack = purpose === 2 && level >= 4 ? -2 : 5;   // a punish wants a little reach to spare: pushback goes on
    const ht = po(F_AIR) === 0 ? po(F_HTOP) : 0;
    const d0 = feetDist() - (purpose === 2 ? punAdv : 0), d = d0 > 0 ? d0 : 0;
    let best = -1, bestS = -1000000000;
    for (let r = 0; r < RT.n; r++) {
      const s = RT.starter[r];
      if (RT.len[r] > P.maxRoute || RT.nLinks[r] > P.maxLinks) continue;
      if (RT.cost[r] > budget) continue;
      if (RT.cost[r] >= superCost && !useSuper) continue;
      if (!spendOath && RT.cost[r] > 0 && RT.cost[r] < superCost && RT.dmg[r] < oppHp) continue;
      if (!canUse(s) || !startsAt(K, s, d)) continue;
      if (firstActive(s) > window) continue;
      if (K.reach[s] + slack < gap || RT.gap[r] + 10 < gap) continue;
      if (K.nHits[s] > 0 && K.reachNear[s] > gap + 40 && K.proj[s] === 0) continue;
      if (purpose === 2 && level >= 3 && ht > 0 && RT.yLo[r] + 8 >= ht) continue;   // passes over a crouch or a slide
      // a full bar is there to be spent: a super costs little score from level 3 up
      let sc = RT.dmg[r] - (RT.cost[r] >= superCost && level >= 3 ? RT.cost[r] >> 4 : (RT.cost[r] * 3) >> 3);
      if (RT.dmg[r] >= oppHp) sc += 4000;
      if (purpose === 1 && RT.endBlock[r] < -6) sc -= 300;
      sc += rint(0, noise) - (noise >> 1);
      if (sc > bestS) { bestS = sc; best = r; }
    }
    return best;
  }
  function routeFrom(i) {
    const budget = meterBudget(1);
    const noise = (7 - level) * 200;
    const spendOath = oathOk(), oppHp = po(F_HP);
    let best = -1, bs = -1000000000;
    for (let r = 0; r < RT.n; r++) {
      if (RT.starter[r] !== i || RT.len[r] > P.maxRoute || RT.nLinks[r] > P.maxLinks || RT.cost[r] > budget) continue;
      if (RT.cost[r] >= superCost && !ch(P.super)) continue;
      if (!spendOath && RT.cost[r] > 0 && RT.cost[r] < superCost && RT.dmg[r] < oppHp) continue;
      const s = RT.dmg[r] + (RT.endBlock[r] >= -4 ? 200 : 0) + rint(0, noise) - (noise >> 1);
      if (s > bs) { bs = s; best = r; }
    }
    return best;
  }
  function startCombo(r, wait, why) {
    myComboN++;
    act = ACT_COMBO; cR = r; cStep = 0; cPressed = 0; cWait = wait > 0 ? wait : 0; cContact = -1; cFirstContact = -1;
    cMotion = 0; cPrevMove = -1; cExtra = -1; tapeClear(); dbgLast = why;
  }
  function comboAbort() { if (act === ACT_COMBO) act = ACT_IDLE; cR = -1; cExtra = -1; tapeClear(); }
  // ---- supers ----
  function fullBar() { return K.supers.length > 0 && cur(F_METER) >= superCost; }
  // a super that cancels from my move p and still combos after its last hit (frame data), or -1
  function superTail(p) {
    if ((K.cancel[p] & CC_SUPER) === 0 || K.nHits[p] <= 0) return -1;
    const stun = K.hitStun[p * MAX_HITS + K.nHits[p] - 1];
    const gap = gapToOpp();
    let best = -1;
    for (let k = 0; k < K.supers.length; k++) {
      const s = K.supers[k];
      if (!canUse(s) || K.motion[s] === MO_CHARGE_B || K.motion[s] === MO_CHARGE_D) continue;
      if (firstActive(s) > stun + 2 || K.reach[s] + 5 < gap) continue;
      if (best < 0 || K.damage[s] > K.damage[best]) best = s;
    }
    return best;
  }
  function superReversal() {   // an invincible super to get up with
    for (let k = 0; k < K.reversals.length; k++) { const r = K.reversals[k]; if (K.kind[r] === K_SUPER && canUse(r)) return r; }
    return -1;
  }
  function superAntiAir() {
    for (let k = 0; k < K.antiAirs.length; k++) { const a = K.antiAirs[k]; if (K.kind[a] === K_SUPER && canStart(a)) return a; }
    return -1;
  }
  function pressNext(m, face) {
    tapeClear();
    if (lastOut & K.buttons[m]) tapePush(K.dir[m], 0, 1);
    tapePush(K.dir[m], K.buttons[m], 2);
    cPressed = 1; cPressTick = tick;
    const b = tapeStep(face);
    return b < 0 ? 0 : b;
  }
  // returns bits, or -1 when the route is over
  function comboThink(face) {
    if (cR < 0) { act = ACT_IDLE; return -1; }
    const base = cR * MAXLEN;
    const rl = RT.len[cR];
    const m = cStep < rl ? RT.mv[base + cStep] : cExtra;   // past the route: the super added on a confirm
    const myMove = cur(F_MOVE);
    if (cPressed === 0) {
      if (cStep === 0) {
        if (cWait > 0) { cWait--; return guardBits(preStance, face); }
        tapeClear(); tapeMove(m); cPressed = 1; cPressTick = tick;
        const b = tapeStep(face);
        return b < 0 ? 0 : b;
      }
      const p = RT.mv[base + cStep - 1];
      const link = cStep < rl ? RT.link[base + cStep] : LK_CANCEL;
      if (myMove !== p && !(link === LK_LINK && myMove < 0 && cPrevMove === p)) { comboAbort(); return -1; }
      const fr = cur(F_MFRAME);
      if (link === LK_CHAIN || link === LK_CANCEL) {
        if (cur(F_HSTOP) > 0 && cContact < 0) {
          cContact = tick;
          if (cFirstContact < 0) cFirstContact = tick;
          cJit = rint(0, P.cancelJitter);
          if (ch(P.comboDrop)) cJit += rint(8, 14);   // dropped: pressed too late
        }
        // start the motion before contact so the press lands in the window
        if (K.motion[m] === MO_SEQ && cMotion === 0 && (fr >= K.firstHit[p] - K.seqLen[m] - 1 || cContact >= 0)) {
          tapeClear();
          for (let k = 0; k < K.seqLen[m] - 1; k++) tapePush(K.seq[m * MAX_SEQ + k], 0, 1);
          cMotion = 1;
        }
        let b = tapeStep(face);
        if (b < 0) b = bitsOfDir(K.motion[m] === MO_SEQ ? K.dir[m] : 5, face);
        if (cContact >= 0 && tick >= cContact + cJit && tapePos >= tapeN) {
          // hit confirm before committing to an unsafe part or a super: the hit (or block) is noticed about a
          // reaction time after the first contact; while the cancel window is still open a good player waits for it
          if ((cStep === RT.confirm[cR] || cStep === rl) && level >= 3) {
            const seen = tick - cFirstContact >= delayNow - 3;
            if (!seen && cur(F_HSTOP) > 0 && fr < K.lastActive[p] + cancelGrace - 1 && tick - cContact < 10) return b;   // hit stop: waiting is free
            if (seen && ch(P.confirm)) {
              if (cur(F_COMBO) === 0) { comboAbort(); dbgLast = 'blocked, stop'; return guardBits(preStance, face); }
            } else if (!ch(P.commitUnsafe)) { comboAbort(); dbgLast = 'no confirm, stop'; return guardBits(preStance, face); }
          }
          return pressNext(m, face);
        }
        if (cContact < 0 && fr > K.lastActive[p] + 2) {
          // whiffed; low levels finish the string anyway
          if (level <= 2 && ch(2048)) { cContact = tick; cJit = 0; } else { comboAbort(); return -1; }
        }
        return b;
      }
      // link: press in the last frames of recovery
      if (cContact < 0 && cur(F_HSTOP) > 0) {
        cContact = tick; if (cFirstContact < 0) cFirstContact = tick;
        cLinkLead = rint(1, linkWindow - 2 > 1 ? linkWindow - 2 : 1);
        if (ch((P.comboDrop * 3) >> 1)) cLinkLead = 0 - rint(3, 8);   // late press: the link drops
      }
      if (cContact < 0) {
        if (myMove < 0 || fr > K.lastActive[p] + 2) { comboAbort(); return -1; }
        return bitsOfDir(5, face);
      }
      let now = false;
      if (myMove === p) { if (cLinkLead > 0 && cur(F_MLEN) - fr <= cLinkLead) now = true; }
      else if (cLinkLead > 0) now = true;
      else { cLinkLead++; now = cLinkLead >= 0; }
      if (now) return pressNext(m, face);
      return bitsOfDir(5, face);
    }
    // pressed: wait for the move to start
    const b = tapeStep(face);
    if (myMove === m && tick > cPressTick) {
      cStep++; cPressed = 0; cContact = -1; cMotion = 0; cPrevMove = m;
      // a full bar: the combo ends in a super once the hit is confirmed (the confirm runs at that step)
      if (cStep === rl && cExtra < 0 && level >= 2 && fullBar()) {
        const sp = superTail(m);
        if (sp >= 0 && ch(P.superConfirm)) { cExtra = sp; return b < 0 ? bitsOfDir(5, face) : b; }
      }
      if (cStep >= rl + (cExtra >= 0 ? 1 : 0)) { act = ACT_IDLE; cR = -1; cExtra = -1; return b < 0 ? guardBits(preStance, face) : b; }
      return b < 0 ? bitsOfDir(5, face) : b;
    }
    if (tick > cPressTick + 14) { comboAbort(); return -1; }
    return b < 0 ? bitsOfDir(5, face) : b;
  }

  // ---- punish: the opponent is stuck in recovery ----
  function punishThink() {
    if (pTick < 0) return -1;
    const om = po(F_MOVE), ph = po(F_MPHASE);
    if (om < 0 || ph < 1) return -1;
    if (punInst === oppInst) return -1;
    const fNow = po(F_MFRAME) + lag - frozenSince();
    // a rising move: hit them once they are down. From frame data (levels 4+) that is known before it is seen.
    if (level >= P_PREDICT_LEVEL && OK.landAt[om] > 0) { if (fNow + 4 < OK.landAt[om]) { dbgPun = 'rising'; return -1; } }
    else if (po(F_AIR) !== 0 && OK.airborneMove[om] === 0) { dbgPun = 'in the air'; return -1; }
    // A player who saw the move start knows its frame data: once every hit that could reach is over, the rest
    // of it is recovery, before that recovery is on screen. Levels 1-3 wait until they see it (phase 2 or 3).
    if (ph === 1 && (level < P_PREDICT_LEVEL || OK.nHits[om] === 0)) { dbgPun = 'seen starting'; return -1; }
    for (let k = 0; k < OK.nHits[om]; k++) {
      const q = om * MAX_HITS + k;
      // a hit still to come: wait, unless it is seen out and cannot reach (a move only seen starting may still travel)
      if (OK.hitAt[q] + OK.hitLen[q] - 1 >= fNow && (ph === 1 || OK.hitReach[q] + 20 >= gapToMe())) { dbgPun = 'hits to come'; return -1; }
    }
    const len = po(F_MLEN) > 0 ? po(F_MLEN) : OK.total[om] + OK.landing[om];
    const rem = len - fNow;
    if (rem <= 1) { dbgPun = 'over'; return -1; }
    let myFree = 0;
    if (cur(F_BSTUN) > 0) myFree = cur(F_BSTUN) + cur(F_HSTOP);
    else if (cur(F_MOVE) >= 0) myFree = cur(F_MLEN) - cur(F_MFRAME);
    const window = rem - myFree;
    if (window < 2) { dbgPun = 'no window'; return -1; }
    punInst = oppInst;
    // a move that travels (a slide, a lunge) has carried them on since the picture was taken: its frame data says how far
    const f0 = po(F_MFRAME), f1 = fNow < TRAV_F ? fNow : TRAV_F - 1;
    punAdv = level >= 4 && f0 < TRAV_F ? OK.travAt[om * TRAV_F + f1] - OK.travAt[om * TRAV_F + f0] : 0;
    const blocked = pm(F_BSTUN) > 0 || cur(F_BSTUN) > 0 || po(F_HSTOP) > 0;
    if (!ch(blocked ? P.punish : P.whiffPunish)) { dbgPun = 'chance'; return -1; }
    const g0 = gapToOpp() - punAdv, gap = g0 > 0 ? g0 : 0;
    // the Vow on a clean punish when the stake game favours us
    if (vowReady() && myFree <= 4 && ch(P.vowUse >> 1) && firstActive(K.vow) <= window && K.reach[K.vow] + 5 >= gap &&
        (cur(F_METER) >= po(F_METER) - 999 || level <= 2)) return doMove(K.vow, 'vow');
    const r = pickRoute(window, gap, 2);
    dbgPunW = window; dbgPunG = gap;
    if (r < 0) { dbgPun = 'no route'; return -1; }
    dbgPun = 'go';
    startCombo(r, myFree - 3, blocked ? 'punish' : 'whiff punish');
    return comboThink(cur(F_FACE));
  }

  // ---- anti-air: will my move meet them where their jump arc goes? (all in 1/100 cm) ----
  function aaWillHit(a, err) {
    const g = OK.grav100, x0 = po(F_X) * 100, y0 = po(F_Y) * 100, vx = po(F_VX), vy = po(F_VY);
    const mx = cur(F_X) * 100, face = cur(F_FACE);
    const hw = OK.airW * 50, ay = OK.airY * 100, ah = OK.airH * 100;
    const t0 = lag - frozenSince() + armorLag(a) - 1;   // the picture's age, plus the motion still to be input
    for (let k = 0; k < K.nHits[a]; k++) {
      const q = a * MAX_HITS + k;
      const lo = K.hitXLo[q] * 100, hi = K.hitReach[q] * 100, ylo = K.hitYLo[q] * 100, yhi = K.hitYHi[q] * 100;
      const hx0 = face > 0 ? mx + lo : mx - hi, hx1 = face > 0 ? mx + hi : mx - lo;
      for (let f = 0; f < K.hitLen[q]; f++) {
        const tau = t0 + K.hitAt[q] - 1 + err + f;
        if (tau < 0) continue;
        const py = y0 + vy * tau - ((g * tau * tau) >> 1);
        if (py <= 200) return false;
        const px = x0 + vx * tau;
        if (px + hw >= hx0 && px - hw <= hx1 && py + ay + ah >= ylo && py + ay <= yhi) return true;
      }
    }
    return false;
  }
  function antiAirThink(face) {
    if (pTick < 0 || po(F_AIR) === 0 || po(F_HSTUN) > 0 || cur(F_AIR) !== 0) return -1;
    if (aaInst !== oppJumpInst) {
      aaInst = oppJumpInst;
      let p = P.antiAir;
      if (P.adapt > 0) { const jr = jumpRate100(); p += (P.adapt * (jr > 300 ? 300 : jr)) >> 13; }
      aaGo = ch(p) ? 1 : 0;
      aaErr = rint(0 - P.aaErr, P.aaErr);
      aaMove = -1;
      for (let k = 0; k < K.antiAirs.length; k++) { const a = K.antiAirs[k]; if (canStart(a)) { aaMove = a; break; } }
      if (fullBar() && ch(P.superRev)) { const sa = superAntiAir(); if (sa >= 0) aaMove = sa; }
      if (aaGo !== 0) HB[HB_AA]++;
    }
    if (aaGo === 0 || aaMove < 0) return -1;
    const dx = po(F_X) - cur(F_X);
    const adx = dx >= 0 ? dx : 0 - dx;
    const ovx = po(F_VX);
    if (adx > 320 || (((ovx > 0 && dx > 0) || (ovx < 0 && dx < 0)) && adx > 60)) return -1;   // not coming at me (no product: -0)
    if (aaWillHit(aaMove, aaErr)) { aaGo = 0; return doMove(aaMove, 'anti-air'); }
    // coming down on me by now (the arc seen `lag` frames ago, carried on) with no anti-air timing left, or the
    // attack already out: block it standing
    const vyNow = po(F_VY) - OK.grav100 * lag;
    if (adx < 170 && (vyNow < 0 || po(F_MOVE) >= 0)) { dbgLast = 'guard jump-in'; return guardBits(1, face); }
    dbgLast = 'wait to anti-air';
    return bitsOfDir(5, face);   // do not walk under it
  }

  // ---- own jump: air attack timing ----
  function pickJumpIn() {
    for (let k = 0; k < K.jumpIns.length; k++) if (canUse(K.jumpIns[k])) return K.jumpIns[k];
    return K.airNormals.length ? K.airNormals[0] : -1;
  }
  function airThink(face) {
    if (jinMove < 0 || jinPressed !== 0 || pTick < 0) return 0;
    const a = jinMove;
    const vy = cur(F_VY), y = cur(F_Y) * 100, x = cur(F_X) * 100, vx = cur(F_VX), g = K.grav100;
    const ox = (po(F_X) + md(po(F_VX), lag, 100)) * 100;
    const oh = (po(F_CROUCH) !== 0 ? OK.crouchH : OK.bodyH) * 100, ow = OK.bodyW * 50;
    for (let k = 0; k < K.nHits[a]; k++) {
      const q = a * MAX_HITS + k;
      const tau = K.hitAt[q] - 1;
      const py = y + vy * tau - ((g * tau * tau) >> 1);
      if (py < 0) continue;
      const px = x + vx * tau;
      const lo = K.hitXLo[q] * 100, hi = K.hitReach[q] * 100;
      const hx0 = face > 0 ? px + lo : px - hi, hx1 = face > 0 ? px + hi : px - lo;
      const hy0 = py + K.hitYLo[q] * 100, hy1 = py + K.hitYHi[q] * 100;
      if (hx1 >= ox - ow && hx0 <= ox + ow && hy0 <= oh && hy1 >= 0 && vy < 200) {
        jinPressed = 1;
        tapeClear(); tapePush(K.dir[a], K.buttons[a], 2); act = ACT_TAPE; dbgLast = 'jump attack';
        return tapeStep(face);
      }
    }
    return 0;
  }

  // ---- own knockdown and wake-up ----
  function wakeThink(st, face) {
    if (act !== ACT_IDLE) { act = ACT_IDLE; tapeClear(); cR = -1; }
    if (kdTick < 0) {
      kdTick = tick; wkPressed = 0; wkSeenWake = -1; wkEnd = -1;
      // how to get up: normal, quick, back roll, delayed
      W[0] = 2600; W[1] = level >= 4 ? 700 : 500; W[2] = level >= 4 ? 450 : 300; W[3] = level >= 5 ? 300 : 120;
      wkRise = pickW(4);
      // what to do when up
      let wb = 4096 - P.wakeReversal - P.wakeMash - P.wakeTech - P.wakeBackdash, wr = P.wakeReversal, wm = P.wakeMash,
        wt = P.wakeTech, wd = P.wakeBackdash, wj = 160;
      if (P.adapt > 0) {
        const n = HB[HB_OKI_MEATY] + HB[HB_OKI_THROW] + HB[HB_OKI_WAIT] + 3;
        const pT = md(HB[HB_OKI_THROW] + 1, 4096, n), pS = md(HB[HB_OKI_MEATY] + 1, 4096, n), pW = md(HB[HB_OKI_WAIT] + 1, 4096, n);
        wt = mix(wt, (pT * 13) >> 4); wj = mix(wj, pT >> 2);
        wb = mix(wb, ((pS * 13) >> 4) + pW);
        wr = mix(wr, K.reversals.length ? (pS * 3) >> 3 : 0);
        wd = mix(wd, pS >> 3);
      }
      let rev = -1;
      for (let k = 0; k < K.reversals.length; k++) if (canUse(K.reversals[k])) { rev = K.reversals[k]; break; }
      // a full bar: an invincible super to get up with, more often the higher the level
      if (fullBar() && P.superRev > 0) { const sr = superReversal(); if (sr >= 0 && ch(P.superRev)) { rev = sr; wr += P.superRev >> 1; } }
      if (rev < 0) { wb += wr; wr = 0; }
      if (K.dashBFrames <= 0) { wb += wd; wd = 0; }
      if (cur(F_NOGUARD) !== 0 && level >= 2) { wd += wb >> 1; wr += rev >= 0 ? wb >> 2 : 0; wj += wb >> 3; wb >>= 3; }
      W[0] = wb; W[1] = wr; W[2] = wd; W[3] = wt; W[4] = wj; W[5] = wm;
      wkAct = pickW(6);   // 0 block, then WK_*: reversal, backdash, tech, jump, mash
      wkMove = rev;
    }
    const t = tick - kdTick;
    if (st === S_KD) {
      if (wkRise === 1 && t >= 2 && t <= (quickWindow - 2 < 4 ? quickWindow - 2 : 4)) return (t & 1) !== 0 ? L : 0;   // quick rise
      if (wkRise === 2 && t <= 4) return bitsOfDir(4, face);                                                     // back roll
      if (wkRise === 3 && t <= 4) return bitsOfDir(2, face);                                                     // stay down longer
      return 0;
    }
    if (st === S_ROLL) return 0;
    if (wkSeenWake < 0) { wkSeenWake = tick; wkEnd = tick + (cur(F_KD) > 1 ? cur(F_KD) : softWake); }
    const left = wkEnd - tick;
    dbgLast = 'wake-up';
    if (wkAct === WK_REVERSAL) {
      const rv = wkMove;
      // a super only when they are there to be hit
      if (rv >= 0 && wkPressed === 0 && left <= 3 + K.seqLen[rv] && (K.kind[rv] !== K_SUPER || gapToOpp() <= K.reach[rv] + 25)) {
        wkPressed = 1; return doMove(rv, K.kind[rv] === K_SUPER ? 'super reversal' : 'reversal');
      }
      return guardBits(preStance, face);
    }
    if (wkAct === WK_MASH) return left <= 6 && (tick & 3) === 0 ? L : 0;
    if (wkAct === WK_TECH) return left <= 2 && left >= 1 ? (bitsOfDir(4, face) | X) : guardBits(preStance, face);
    if (wkAct === WK_BACKDASH) { if (left <= 4 && wkPressed === 0) { wkPressed = 1; return doDash(false); } return guardBits(preStance, face); }
    if (wkAct === WK_JUMP) return left <= 3 ? bitsOfDir(7, face) : guardBits(preStance, face);
    return guardBits(preStance, face);
  }

  // ---- in hitstun: Breakaway ----
  function hitstunThink(face) {
    if (act !== ACT_IDLE) { act = ACT_IDLE; tapeClear(); cR = -1; }
    if (pTick < 0) return guardBits(preStance, face);
    const combo = po(F_COMBO);   // hits the opponent has landed in this combo, as seen
    if (combo >= breakMinHits && breakUsed === 0 && cur(F_METER) >= breakCost) {
      if (bkInst !== comboSeen) {
        bkInst = comboSeen;
        let p = P.breakaway;
        if (level >= 4 && cur(F_HP) * 10 > cur(F_HPMAX) * 6 && po(F_CDMG) < 1500 && cur(F_METER) < 4000) p = (p * 3) >> 3;
        bkGo = ch(p) ? 1 : 0;
        bkAt = rint(breakMinHits, breakMinHits + (level >= 5 ? 1 : 3));
      }
      if (bkGo !== 0 && combo >= bkAt && (lastOut & (G | X)) === 0) { bkGo = 0; breakUsed = 1; dbgLast = 'breakaway'; return G | X; }
    }
    return guardBits(preStance, face);
  }

  // ---- offense after a knockdown ----
  function okiThink(face) {
    if (pTick < 0) return -1;
    const ost = po(F_STATE);
    const down = ost === S_KD || ost === S_WAKE || ost === S_ROLL;
    if (!down) { if (okiInst >= 0 && tick > okiEnd + 30) okiInst = -1; if (okiInst < 0 || okiDone !== 0) return -1; }
    if (down && okiInst < 0) {
      okiInst = tick; okiDone = 0; okiStart = -1;
      okiEnd = pTick + (po(F_KD) > 1 ? po(F_KD) : softGround) + (ost === S_WAKE ? 0 : softWake);
      let wM = 1200, wT = 800, wB = 250, wO = K.overheads.length ? 400 : 0, wL = K.lows.length ? 600 : 0, wK = 250, wG = K.cmdGrabs.length ? 500 : 0;
      wT = md(wT, SY.throw, 100); wG = md(wG, SY.grab, 100);
      if (P.adapt > 0) {
        const n = HB[HB_WAKE_BLOCK] + HB[HB_WAKE_REV] + HB[HB_WAKE_BACK] + HB[HB_WAKE_JUMP] + HB[HB_WAKE_THROW] + HB[HB_WAKE_ATTACK] + 3;
        const pRev = md(HB[HB_WAKE_REV] * 2 + 1, 2048, n), pBlk = md(HB[HB_WAKE_BLOCK] + 1, 4096, n),
          pTech = md(HB[HB_WAKE_THROW] * 2 + 1, 2048, n), pBack = md(HB[HB_WAKE_BACK] * 3 + 1, 1365, n),
          pAtk = md(HB[HB_WAKE_ATTACK] * 2 + 1, 2048, n), pJump = md(HB[HB_WAKE_JUMP] * 3 + 1, 1365, n);
        const lowR = blockLowRate();
        wB = mix(wB, ((pRev * 4 + pAtk * 2) * 1000) >> 12);          // they reverse or mash: block and punish
        wT = mix(wT, (pBlk * 2200) >> 12);                           // they block: throw
        wG = mix(wG, K.cmdGrabs.length ? (pBlk * 2000) >> 12 : 0);   // or command grab
        wM = mix(wM, ((pBlk * 12 + pTech * 20 + pJump * 10) * 100) >> 12); // they tech or jump: meaty strike
        wL = mix(wL, K.lows.length ? md(4096 - lowR, pBlk * 2, 4096) >> 1 : 0);
        wO = mix(wO, K.overheads.length ? md(lowR, pBlk * 2, 4096) >> 1 : 0);
        wK = mix(wK, (pBack * 2000) >> 12);                          // they back-dash: hang back
      }
      const sk = P.okiSkill + 800;
      wM = (wM * sk) >> 12; wT = (wT * sk) >> 12; wG = (wG * sk) >> 12;
      W[0] = wM; W[1] = wT; W[2] = wB; W[3] = wK; W[4] = wL; W[5] = wO; W[6] = wG;
      okiPlan = pickW(7);   // order matches OK_*
      okiMove = okiPlan === OK_LOW ? pickFrom(K.lows) : okiPlan === OK_OVERHEAD ? pickFrom(K.overheads)
        : okiPlan === OK_MEATY ? pickMeaty() : okiPlan === OK_GRAB ? pickFrom(K.cmdGrabs) : -1;
      if (okiMove < 0 && (okiPlan === OK_LOW || okiPlan === OK_OVERHEAD || okiPlan === OK_MEATY || okiPlan === OK_GRAB)) {
        okiPlan = OK_MEATY; okiMove = K.fastest;
      }
      okiWait = rint(0, (4096 - P.okiSkill) >> 9);
    }
    // the get-up animation is seen: the wake time is now known exactly
    if (ost === S_WAKE && pTick - 1 >= firstTick && at(pTick - 1, op, F_STATE) !== S_WAKE) okiEnd = pTick + softWake;
    if (okiDone !== 0) return -1;
    const err = (4096 - P.okiSkill) >> 9;
    const gap = gapToOpp();
    dbgLast = 'oki';
    if (okiPlan === OK_THROW) {
      if (K.throwF < 0) { okiDone = 1; return -1; }
      if (gap > myThrowR - 12) return bitsOfDir(6, face);
      if (tick >= okiEnd + throwImmuneWake + 1 + okiWait) { okiDone = 1; return doMove(K.throwF, 'oki throw'); }
      return bitsOfDir(5, face);
    }
    if (okiPlan === OK_BAIT) {
      if (tick > okiEnd + 24) { okiDone = 1; return -1; }
      if (gap > 70) return bitsOfDir(6, face);
      return guardBits(preStance, face);
    }
    if (okiPlan === OK_BACKOFF) {
      if (tick > okiEnd + 18) { okiDone = 1; return -1; }
      if (gap < oppPokeR + 20) return bitsOfDir(4, face);
      return bitsOfDir(5, face);
    }
    const mv = okiMove;
    if (mv < 0) { okiDone = 1; return -1; }
    const want = K.reach[mv] - 15;
    if (gap > want) return bitsOfDir(6, face);
    if (okiStart < 0) {
      okiStart = okiEnd + 1 - (firstActive(mv) - 1) + rint(0 - err, err) + (K.active[mv] > 2 ? 1 : 0);
      if (okiPlan === OK_GRAB) okiStart = okiEnd + throwImmuneWake + 1 + rint(0, err) - (K.firstHit[mv] - 1);
    }
    if (tick >= okiStart) {
      okiDone = 1;
      if (!startsAt(K, mv, feetDist())) return -1;
      const r = okiPlan === OK_GRAB ? -1 : routeFrom(mv);
      if (r >= 0) { startCombo(r, 0, 'meaty'); return comboThink(face); }
      return doMove(mv, okiPlan === OK_GRAB ? 'oki grab' : 'meaty');
    }
    return bitsOfDir(gap < want - 30 ? 4 : 5, face);
  }
  function pickFrom(list) {
    let best = -1;
    const d = feetDist();
    for (let k = 0; k < list.length; k++) {
      const i = list[k];
      if (canUse(i) && startsAt(K, i, d) && (best < 0 || K.firstHit[i] < K.firstHit[best])) best = i;
    }
    return best;
  }
  function pickMeaty() {
    let best = -1, bs = -1000000;
    for (let k = 0; k < K.pokes.length; k++) {
      const i = K.pokes[k];
      if (!canUse(i) || K.closeWithin[i] !== 0) continue;
      const s = K.active[i] * 30 + K.onBlock[i] * 20 + (K.damage[i] >> 4) - K.firstHit[i] * 3;
      if (s > bs) { bs = s; best = i; }
    }
    return best;
  }
  function pickArmorPoke(gap) {
    let best = -1, bs = -1000000;
    const d = feetDist();
    for (let i = 0; i < K.n; i++) {
      const k = K.kind[i];
      if (K.armorTo[i] <= 0 || K.nHits[i] <= 0 || K.cost[i] > 0 || K.proj[i] !== 0 || (k !== K_NORMAL && k !== K_COMMAND && k !== K_SPECIAL)) continue;
      if (!canUse(i) || !startsAt(K, i, d) || K.reach[i] + 3 < gap || K.reachNear[i] > gap + 40) continue;
      const s = (K.armorTo[i] - K.armorFrom[i]) * 4 - K.armorFrom[i] * 6 + K.onBlock[i] * 3 + rint(0, 20);
      if (s > bs) { bs = s; best = i; }
    }
    return best;
  }
  function pickPoke(gap) {
    let best = -1, bs = -1000000;
    const d = feetDist();
    for (let k = 0; k < K.pokes.length; k++) {
      const i = K.pokes[k];
      if (!canUse(i) || !startsAt(K, i, d) || K.reach[i] + 3 < gap) continue;
      const s = ((K.reach[i] * 3) >> 3) + K.onBlock[i] * 8 - K.firstHit[i] * 4 + (K.damage[i] >> 6) + rint(0, 30);
      if (s > bs) { bs = s; best = i; }
    }
    return best;
  }

  // ---- habits: everyone records, levels 4-6 use them (adapt) ----
  function jumpRate100() { return HB[HB_NEUTRAL_T] > 120 ? md(HB[HB_JUMPS], 60000, HB[HB_NEUTRAL_T]) : 80; }   // jumps per 10 s, x100
  function blockLowRate() { return md(HB[HB_BLOCK_LO] * 5 + 6, 4096, (HB[HB_BLOCK_LO] + HB[HB_BLOCK_HI]) * 5 + 10); }
  function oppLowUse() { return md(HB[HB_USE_LOW] * 5 + 5, 4096, (HB[HB_USE_LOW] + HB[HB_USE_OH]) * 5 + 8); }
  function techRate() { return md(HB[HB_TECHS] * 2 + 1, 4096, (HB[HB_TECHS] + HB[HB_THROWN]) * 2 + 3); }
  function oppPokeRate() { return HB[HB_FOOTSIE_T] > 60 ? md(HB[HB_POKES], 245760, HB[HB_FOOTSIE_T]) : 2048; } // pokes per s, x4096
  function habitStep(s) {
    if (s <= firstTick) return;
    if (at(s, op, F_PHASE) !== PH_FIGHT) return;
    const st = at(s, op, F_STATE), st0 = at(s - 1, op, F_STATE);
    const air = at(s, op, F_AIR), air0 = at(s - 1, op, F_AIR);
    const dx = at(s, op, F_X) - at(s, me, F_X);
    const d = dx >= 0 ? dx : 0 - dx;
    const free = st === S_IDLE || st === S_WALKF || st === S_WALKB || st === S_CROUCH || st === S_GUARD || st === S_GUARDC;
    if (free && d > 120 && d < 420) HB[HB_NEUTRAL_T]++;
    if (st === S_PREJUMP && st0 !== S_PREJUMP) HB[HB_JUMPS]++;
    if (air !== 0 && air0 === 0 && at(s, op, F_HSTUN) === 0) oppJumpInst++;
    // their guard stance when my attacks are blocked
    if (at(s, op, F_BSTUN) > 0 && at(s - 1, op, F_BSTUN) === 0) { if (at(s, op, F_CROUCH) !== 0) HB[HB_BLOCK_LO]++; else HB[HB_BLOCK_HI]++; }
    // their moves
    const om = at(s, op, F_MOVE), om0 = at(s - 1, op, F_MOVE);
    if (om >= 0 && (om !== om0 || at(s, op, F_MFRAME) < at(s - 1, op, F_MFRAME))) {
      if (OK.kind[om] === K_THROW) HB[HB_THROWS]++;
      if ((OK.guardMask[om] & (1 << GD_LOW)) !== 0) HB[HB_USE_LOW]++;
      if ((OK.guardMask[om] & (1 << GD_OVERHEAD)) !== 0 && OK.airborneMove[om] === 0) HB[HB_USE_OH]++;
      if (d > 140 && d < 360) HB[HB_POKES]++;
    }
    if (free && d > 140 && d < 360) HB[HB_FOOTSIE_T]++;
    if (free && d < 110) HB[HB_CLOSE_T]++;
    // their wake-up choice (first ~18 frames after getting up)
    if (st0 === S_WAKE && st !== S_WAKE) { wwStart = s; wwDone = 0; }
    if (wwDone === 0 && wwStart >= 0) {
      if (om >= 0) {
        if (OK.kind[om] === K_THROW) HB[HB_WAKE_THROW]++;
        else if ((OK.tags[om] & TG_REVERSAL) !== 0 || OK.kind[om] === K_SUPER) HB[HB_WAKE_REV]++;
        else HB[HB_WAKE_ATTACK]++;
        wwDone = 1;
      } else if (st === S_DASHB) { HB[HB_WAKE_BACK]++; wwDone = 1; }
      else if (st === S_PREJUMP || air !== 0) { HB[HB_WAKE_JUMP]++; wwDone = 1; }
      else if (s - wwStart > 18) { HB[HB_WAKE_BLOCK]++; wwDone = 1; }
    }
    // what they do on my wake-up
    const mst = at(s, me, F_STATE), mst0 = at(s - 1, me, F_STATE);
    if (mst0 === S_WAKE && mst !== S_WAKE) { owStart = s; owDone = 0; }
    if (owDone === 0 && owStart >= 0) {
      if (om >= 0 && OK.kind[om] === K_THROW) { HB[HB_OKI_THROW]++; owDone = 1; }
      else if (om >= 0 && OK.nHits[om] > 0 && at(s, op, F_MPHASE) === 2 && s - owStart < 6) { HB[HB_OKI_MEATY]++; owDone = 1; }
      else if (s - owStart > 14) { HB[HB_OKI_WAIT]++; owDone = 1; }
    }
    // my throws: teched or landed
    if (mst === S_THROWING && mst0 !== S_THROWING) HB[HB_THROWN]++;
    if (st === S_TECH && st0 !== S_TECH && mst === S_TECH) HB[HB_TECHS]++;
  }
  function trackOppMoves() {
    if (pTick < 0) return;
    const om = po(F_MOVE), of = po(F_MFRAME);
    if (om !== prevOm || (om >= 0 && of < prevOf)) oppInst++;
    prevOm = om; prevOf = of;
    const cb = po(F_COMBO);
    if (cb === 0) { if ((comboSeen & 1) !== 0) comboSeen++; } else if ((comboSeen & 1) === 0) comboSeen++;
  }

  // ---- guard posture: inside their reach a player mostly holds guard rather than react (reactions are too slow) ----
  function guardThink(face) {
    if (pTick < 0) return -1;
    if (cur(F_NOGUARD) !== 0) { grdOn = 0; return -1; }   // nothing to hold: play on
    const ost = po(F_STATE);
    // a jump coming at me: seen early, so blocked (standing: jump attacks are overheads)
    if (po(F_AIR) !== 0 && po(F_HSTUN) === 0) {
      const dx = po(F_X) - cur(F_X);
      if (iabs(dx) < jumpReach + 60 && (po(F_VX) === 0 || (po(F_VX) > 0) === (dx < 0) || iabs(dx) < 60)) {
        if (grdJump !== oppJumpInst) { grdJump = oppJumpInst; grdJumpOn = ch(P.blockReact) ? 1 : 0; }
        if (grdJumpOn !== 0) { dbgLast = 'guard jump-in'; return guardBits(1, face); }
      }
      return -1;
    }
    if (ost === S_KD || ost === S_WAKE || ost === S_ROLL || po(F_HSTUN) > 0 || po(F_BSTUN) > 0 || po(F_MPHASE) === 3) { grdOn = 0; return -1; }
    if (gapToMe() > oppPokeR + 25) { grdOn = 0; grdNext = 0; return -1; }
    if (tick >= grdNext) {
      grdNext = tick + rint(10, 28);
      let p = md(P.guardHold, SY.turtle, 100);
      if (p > 3900) p = 3900;
      // my blocked move left me ahead: keep the pressure on instead
      if (lastMyMoveEnd >= 0 && tick - lastMyMoveEnd <= 4 && lastMyContact === 2 && K.onBlock[lastMyMove] >= 1) p >>= 2;
      if (P.adapt > 0) { const pk = oppPokeRate(); p = mix(p, (pk > 4096 ? 4096 : pk) >> 1 > p ? (pk > 4096 ? 4096 : pk) >> 1 : p); }
      grdOn = ch(p) ? 1 : 0;
    }
    if (grdOn === 0) return -1;
    dbgLast = 'guard';
    return guardBits(preStance, face);
  }

  // ---- pressure and close range ----
  function pressureThink(face) {
    if (pTick < 0) return -1;
    const gap = gapToOpp();
    const closeR = fastReach + 20 > myThrowR + 25 ? fastReach + 20 : myThrowR + 25;
    if (gap > closeR) { prInst = -1; return -1; }
    const recent = lastMyMoveEnd >= 0 && tick - lastMyMoveEnd <= 4 && lastMyContact === 2;
    const adv = recent ? K.onBlock[lastMyMove] : 0;
    const oppBusy = po(F_BSTUN) > 0 || po(F_HSTUN) > 0;
    if (oppBusy && !recent) return -1;
    if (prInst < 0 || (recent && prInst !== lastMyMoveEnd) || tick > prTick + 40) {
      prInst = recent ? lastMyMoveEnd : tick; prTick = tick;
      let wT = (P.throwChance * 3) >> (oppBusy ? 2 : 0), wJ = 800, wL = K.lows.length ? 900 : 0, wO = K.overheads.length ? 350 : 0,
        wB = 1200 - (P.pressure >> 2), wK = 500 - (P.pressure >> 3), wP = 600, wG = K.cmdGrabs.length ? (P.throwChance * 2) >> (oppBusy ? 2 : 0) : 0;
      wT = md(wT, SY.throw, 100); wG = md(wG, SY.grab, 100);
      if (adv < -3) { wB += 2000; wK += 600; wT >>= 2; wJ >>= 1; wG >>= 2; }
      else if (adv >= 1) { wJ += 500; wT += 300; }
      // just blocked a move that leaves them ahead (frame data): pressing now loses to their next button
      if (level >= 4 && tick - blockEnd <= 3 && blockedOm >= 0 && OK.onBlock[blockedOm] >= 0) {
        wB += 1500 + (P.pressure >> 1); wJ >>= 2; wL >>= 2; wO >>= 2; wP >>= 2; wT >>= 1;
      }
      if (P.adapt > 0) {
        const lowR = blockLowRate(), tr = techRate(), pk = oppPokeRate();
        const pkc = pk > 8192 ? 8192 : pk;
        wL = mix(wL, K.lows.length ? ((4096 - lowR) * 2200) >> 12 : 0);
        wO = mix(wO, K.overheads.length ? (lowR * 1600) >> 12 : 0);
        wT = mix(wT, ((4096 - tr) * 1500) >> 12);
        wG = mix(wG, K.cmdGrabs.length ? ((6144 - lowR) * 600) >> 12 : 0);
        // they press buttons a lot: frame trap and block more
        wJ += (P.adapt * pkc) >> 15; wB += (P.adapt * pkc) >> 16;
      }
      W[0] = wT; W[1] = wJ; W[2] = wL; W[3] = wO; W[4] = wB; W[5] = wK; W[6] = wP; W[7] = wG;
      prChoice = pickW(8);   // order matches PR_*
      prMove = prChoice === PR_LOW ? pickFrom(K.lows) : prChoice === PR_OVERHEAD ? pickFrom(K.overheads)
        : prChoice === PR_JAB ? K.fastest : prChoice === PR_POKE ? pickPoke(gap) : prChoice === PR_GRAB ? pickFrom(K.cmdGrabs) : -1;
      if (prChoice === PR_THROW && K.throwF < 0) prChoice = PR_BLOCK;
      prWait = rint(0, 4);
    }
    dbgLast = 'pressure';
    if (prChoice === PR_THROW || prChoice === PR_GRAB) {
      if (oppBusy) return bitsOfDir(5, face);
      const mv = prChoice === PR_GRAB ? prMove : K.throwF;
      if (mv < 0) { prInst = -1; return -1; }
      const r = prChoice === PR_GRAB ? K.reach[mv] : myThrowR;
      if (gap > r - 10) return bitsOfDir(6, face);
      if (tick < prTick + prWait) return bitsOfDir(5, face);
      prInst = -1;
      return doMove(mv, prChoice === PR_GRAB ? 'command grab' : 'throw');
    }
    if (prChoice === PR_LOW || prChoice === PR_OVERHEAD || prChoice === PR_JAB || prChoice === PR_POKE) {
      if (prMove < 0) { prInst = -1; return -1; }
      if (K.reach[prMove] + 5 < gap) return bitsOfDir(6, face);
      if (tick < prTick + prWait) return guardBits(preStance, face);
      prInst = -1;
      if (!startsAt(K, prMove, feetDist())) return -1;
      const r = routeFrom(prMove);
      if (r >= 0) { startCombo(r, 0, prChoice === PR_LOW ? 'low' : prChoice === PR_OVERHEAD ? 'overhead' : 'button'); return comboThink(face); }
      return doMove(prMove, 'button');
    }
    if (prChoice === PR_BACK) {
      if (tick > prTick + 14) prInst = -1;
      return bitsOfDir(4, face);
    }
    if (tick > prTick + 16) prInst = -1;
    // guarding up close: maybe guess a throw tech
    if (techAt < 0 && ch(P.tech >> 4)) techAt = tick + rint(1, 6);
    if (techAt >= 0 && tick >= techAt) { techAt = -1; if ((lastOut & X) === 0) return bitsOfDir(4, face) | X; }
    return guardBits(preStance, face);
  }

  // ---- neutral: spacing, footsies, approach, zoning ----
  function replan() {
    const d = feetDist(), gap = gapToOpp();
    const far = d > (myPokeR > oppPokeR ? myPokeR : oppPokeR) + 120;
    const close = gap < (myThrowR + 20 > fastReach + 15 ? myThrowR + 20 : fastReach + 15);
    const hasProj = K.projectiles.length > 0;
    const hp100 = md(cur(F_HP), 100, cur(F_HPMAX) || 10000), ohp100 = md(po(F_HP), 100, po(F_HPMAX) || 10000);
    const timer = cur(F_TIMER), lead = hp100 - ohp100;
    let wF = 3000, wA = far ? 3000 : 800, wR = 600, wT = 500, wZ = hasProj ? ((far ? 3000 : 1200) * P.zoning) >> 12 : 0,
      wJ = (P.randomJump * (far ? 4 : 7)) >> 2, wD = (P.dashIn * (far ? 10 : 5)) >> 2, wTh = close ? (P.throwChance * 3) >> 1 : 0,
      wP = close ? 1200 : 700, wL = close && K.lows.length ? 800 : 0, wX = P.randomSpecial << 1;
    if (close) { wF = 1000; wA = 200; }
    if (timer < 20 && lead > 5) { wR += 2000; wT += 1500; wA = (wA * 5) >> 4; wJ = (wJ * 5) >> 4; }
    if (timer < 25 && lead < -5) { wA += 1500; wD += 500; wJ += 300; }
    if (cornered()) { wR = 0; wT >>= 1; wJ += 300; wD += 400; }
    if (P.adapt > 0) {
      // they anti-air well: jump less. They poke a lot: wait outside and whiff punish; if not, walk in.
      const aa = HB[HB_MYJUMPS] > 2 ? md(HB[HB_AA], 4096, HB[HB_MYJUMPS] + 1) : 2048;
      const aac = aa > 4096 ? 4096 : aa;
      wJ = (wJ * (4096 - ((P.adapt * ((aac * 3) >> 2)) >> 12))) >> 12;
      const pr = oppPokeRate();
      const prc = pr > 4096 ? 4096 : pr;
      wF += (P.adapt * prc) >> 11; wA += (P.adapt * (4096 - prc)) >> 13;
    }
    // the hero type's way of playing (styles.js): zoners zone, grapplers close in
    wF = md(wF, SY.footsie, 100); wA = md(wA, SY.approach, 100); wR = md(wR, SY.retreat, 100); wT = md(wT, SY.turtle, 100);
    wZ = md(wZ, SY.zone, 100); wJ = md(wJ, SY.jump, 100); wD = md(wD, SY.dash, 100); wTh = md(wTh, SY.throw, 100);
    wP = md(wP, SY.poke, 100); wL = md(wL, SY.low, 100);
    wX = SY.special > 100 ? md(wX + 60, SY.special, 100) : wX;   // tricksters keep their gags at every level
    // a zoner whose fireball is out holds back behind it; a grappler in throw range goes for it
    if (hasProj && SY.zone > 150 && cur(F_PROJ) !== 0 && !close) { wR += 800; wA >>= 1; }
    if (close && SY.grab > 150) wTh += 600;
    W[0] = wF; W[1] = wA; W[2] = wR; W[3] = wT; W[4] = wZ; W[5] = wJ; W[6] = wD; W[7] = wTh; W[8] = wP; W[9] = wL; W[10] = wX;
    intent = pickW(11);   // order matches IN_*, 10 = random special
    intentUntil = tick + P.replan + rint(0, P.replan);
    intentStep = 0; intentArg = 5;
    footTarget = oppPokeR + 12 + SY.range + rint(0 - P.spacing, P.spacing);
    if (footTarget < 40) footTarget = 40;
    dbgIntent = INTENT_NAMES[intent];
  }
  function neutralThink(face) {
    if (tick >= intentUntil) replan();
    const gap = gapToOpp(), d = feetDist();
    // counter-poke a walk-in (once per approach)
    if (pTick >= 0 && intent !== IN_JUMPIN && intent !== IN_DASHIN && K.pokes.length > 0) {
      const ost = po(F_STATE);
      const poke = K.pokes[0];
      if ((ost === S_WALKF || ost === S_DASHF) && gap <= K.reach[poke] - 4 && gap > K.reach[poke] - 45 && pokeInst !== oppInst) {
        pokeInst = oppInst;
        if (ch(P.pokeReact)) { const p2 = pickPoke(gap); if (p2 >= 0) return doMove(p2, 'counter-poke'); }
      }
    }
    if (intent === IN_FOOTSIE) {
      const g2 = gapToMe();
      if (intentStep <= 0) {
        const r = rint(0, 99), sure = 80 - ((P.walkJitter * 50) >> 12);
        intentStep = rint(4, 12);
        intentArg = g2 > footTarget + 18 ? (r < sure ? 6 : r < 90 ? 5 : 4)
          : g2 < footTarget - 18 ? (r < sure ? 4 : r < 90 ? 5 : 6)
          : (r < 35 ? 6 : r < 70 ? 4 : 5);
        if (intentArg === 4 && cornered()) intentArg = 5;
      }
      intentStep--;
      dbgLast = 'footsies';
      return bitsOfDir(intentArg, face);
    }
    if (intent === IN_APPROACH) {
      dbgLast = 'walk in';
      if (gap < myPokeR - 10) intentUntil = tick;
      return bitsOfDir(6, face);
    }
    if (intent === IN_RETREAT) { dbgLast = 'walk back'; return bitsOfDir(cornered() ? 5 : 4, face); }
    if (intent === IN_TURTLE) {
      if (cur(F_NOGUARD) !== 0) { dbgLast = 'walk back'; return bitsOfDir(cornered() ? 5 : 4, face); }   // no guard to hold: keep out of reach
      dbgLast = 'hold guard'; return bitsOfDir(preStance === 2 ? 1 : 4, face);
    }
    if (intent === IN_ZONE) {
      if (intentStep === 0) {
        intentStep = 1;
        if (cur(F_PROJ) === 0 && d > 200) {
          for (let k = 0; k < K.projectiles.length; k++) {
            const pj = K.projectiles[k];
            if (canUse(pj) && K.cost[pj] === 0) { intentUntil = tick + 30; return doMove(pj, 'projectile'); }
          }
        }
        intentUntil = tick;
      }
      return bitsOfDir(4, face);
    }
    if (intent === IN_JUMPIN) {
      if (d > jumpReach + 50) return bitsOfDir(6, face);
      intentUntil = tick + 60; intent = IN_FOOTSIE; intentStep = 0;
      return doJump(d < 80 ? 8 : 9, pickJumpIn());
    }
    if (intent === IN_DASHIN) {
      if (K.dashFFrames <= 0 || d < 120) { intent = IN_APPROACH; return bitsOfDir(6, face); }
      intent = IN_FOOTSIE; intentStep = 0; intentUntil = tick + K.dashFFrames + 4; prInst = -1;
      return doDash(true);
    }
    if (intent === IN_THROW) {
      if (K.throwF < 0) { intentUntil = tick; return bitsOfDir(5, face); }
      if (gap > myThrowR - 10) return bitsOfDir(6, face);
      intentUntil = tick + 20;
      return doMove(K.throwF, 'throw');
    }
    if (intent === IN_POKE) {
      // heavies and grapplers poke with armour now and then, to walk through the other player's pokes
      if (SY.armor > 100 && P.armorUse > 0 && ch(md(P.armorUse, SY.armor - 100, 200))) {
        const ap = pickArmorPoke(gap);
        if (ap >= 0) { intentUntil = tick + 8; return doMove(ap, 'armour poke'); }
      }
      const p2 = pickPoke(gap);
      if (p2 < 0) return bitsOfDir(gap > myPokeR ? 6 : 5, face);
      intentUntil = tick + 8;
      const r = level >= 3 && gap < K.reach[p2] - 10 ? routeFrom(p2) : -1;
      if (r >= 0) { startCombo(r, 0, 'poke string'); return comboThink(face); }
      return doMove(p2, 'poke');
    }
    if (intent === IN_LOWSTART) {
      const lo = pickFrom(K.lows);
      if (lo < 0) { intentUntil = tick; return bitsOfDir(5, face); }
      if (gap > K.reach[lo] - 5) return bitsOfDir(6, face);
      intentUntil = tick + 10;
      const r = routeFrom(lo);
      if (r >= 0) { startCombo(r, 0, 'low'); return comboThink(face); }
      return doMove(lo, 'low');
    }
    // low levels: a special or a super out of nowhere
    intentUntil = tick + 20; intent = IN_FOOTSIE; intentStep = 0;
    const n = K.specials.length + K.supers.length;
    if (n === 0) return bitsOfDir(5, face);
    const k = rint(0, n - 1);
    const mv = k < K.specials.length ? K.specials[k] : K.supers[k - K.specials.length];
    if (canUse(mv)) return doMove(mv, 'random special');
    return bitsOfDir(5, face);
  }

  // ---- own move running (outside a route) ----
  function moveHoldThink(face) {
    const mv = cur(F_MOVE);
    if (K.onBlock[mv] < -2 || K.kind[mv] === K_THROW) return guardBits(preStance, face);
    return bitsOfDir(5, face);
  }

  // ---- vow: stake and reward ----
  function vowThink(view) {
    const v = view.vow;
    vowUsed = 1;
    if (vowEnter < 0) {
      vowEnter = tick; vowSeenResult = 0;
      vowInit = tick - lastVowTick < 150 ? 1 : 0;
      const mine = md(cur(F_METER), 1, 1000), theirs = pTick >= 0 ? md(po(F_METER), 1, 1000) : 0;   // bars are on screen
      let s;
      if (ch(P.vowSkill)) {
        if (vowInit !== 0) s = mine >= theirs ? theirs : 0;          // a tie goes to me: match their bars
        else if (mine > theirs) s = theirs + 1;                       // outbid what they can afford
        else s = HB[HB_VOW_N] > 0 && HB[HB_VOW_STAKE] * 5 < HB[HB_VOW_N] * 4 && mine >= 1 ? 1 : 0;
      } else s = rint(0, mine);
      vowStake = clampi(s, 0, mine < 3 ? mine : 3);
      vowPressAt = tick + 45 + rint(0, 70);
      vowChoice = 0;
    }
    // learn their stake once the result is shown
    if (vowSeenResult === 0 && v && v.winner !== undefined && v.winner >= 0 && v.stakes) {
      vowSeenResult = 1; HB[HB_VOW_N]++; HB[HB_VOW_STAKE] += v.stakes[op] | 0;
    }
    if (vowStake > 0 && (tick === vowPressAt || tick === vowPressAt + 1)) return vowStake === 1 ? L : vowStake === 2 ? M : H;
    if (v && v.winner === me) {
      if (vowChoice === 0) {
        const hp = md(cur(F_HP), 100, cur(F_HPMAX) || 10000), ohp = pTick >= 0 ? md(po(F_HP), 100, po(F_HPMAX) || 10000) : 100;
        vowChoice = hp < ohp - 10 ? 1 : 2;
        if (level <= 2) vowChoice = ch(2048) ? 1 : 2;
      }
      return vowChoice === 1 ? L : H;
    }
    return 0;
  }

  // ---- main ----
  // ---- tag team (contract 11): follow whoever is on point, tag out when hurt, call assists ----
  function followPoint(view) {
    if (nMine > 1) {
      const id = view.p[me].id;
      if (id !== myIds[myIdx]) {
        for (let k = 0; k < nMine; k++) {
          if (k !== myIdx && myIds[k] === id) { myIdx = k; K = myKs[k]; RT = myRTs[k]; SY = myStyles[k]; pointChanged(me); break; }
        }
      }
    }
    if (nTheirs > 1) {
      const id = view.p[op].id;
      if (id !== opIds[opIdx]) {
        for (let k = 0; k < nTheirs; k++) {
          if (k !== opIdx && opIds[k] === id) { opIdx = k; OK = opKs[k]; pointChanged(op); break; }
        }
      }
    }
  }
  function pointChanged(p) {
    derive();
    const co = p * MOVE_CACHE;
    for (let k = 0; k < MOVE_CACHE; k++) mvCacheId[co + k] = '';
    for (let t = 0; t < RING; t++) snap[(t * 2 + p) * NF + F_MOVE] = -1;   // move numbers of the old fighter mean nothing now
    if (p === me) { act = ACT_IDLE; tapeClear(); cR = -1; myMovePrev = -1; lastMyMove = -1; lastTagTick = tick; }
    intentUntil = 0; prInst = -1; okiInst = -1; punInst = -1; blockedOm = -1; thrArmor = -1; thrKey = -1;
  }
  function partnerMax(id) {
    for (let k = 0; k < nMine; k++) if (k !== myIdx && myIds[k] === id) return myKs[k].health;
    return K.health;
  }
  // TAG to swap in the partner, ASSIST to call it in for one move. Returns the bits to press this frame.
  function teamThink(view, face, out) {
    const tm = view.team;
    if (!tm) return out;
    const mine = tm[me];
    if (!mine) return out;
    const pt = mine.partner;
    if (!pt || (pt.health | 0) <= 0 || pt.out === true || mine.entering === true) return out;
    if ((lastOut & TAG) !== 0 || (lastOut & ASSIST) !== 0) return out;   // one-frame presses
    const tagReady = (mine.tagCooldown | 0) <= 0;
    const st = cur(F_STATE);
    const hpMax = cur(F_HPMAX) || 10000;
    const hpPct = md(cur(F_HP), 100, hpMax);
    const parPct = md(pt.health | 0, 100, (pt.healthMax | 0) || partnerMax(pt.id) || 10000);
    const redPct = md(view.p[me].recover | 0, 100, hpMax);
    const gap = pTick >= 0 ? gapToMe() : 400;
    const oppDown = pTick >= 0 && (po(F_KD) > 0 || po(F_STATE) === S_KD);
    const iAmFree = act !== ACT_COMBO && cur(F_MOVE) < 0 && cur(F_AIR) === 0 && cur(F_HSTUN) === 0 && cur(F_BSTUN) === 0 &&
      st !== S_KD && st !== S_WAKE && st !== S_THROWN;
    // duo super: my super has hit and the bar still holds the duo cost, so the partner follows with theirs
    const mvNow = cur(F_MOVE);
    if (mvNow >= 0 && K.kind[mvNow] === K_SUPER && myContactNow === 1 && cur(F_METER) >= duoCost && duoInst !== myComboN && pt.present !== true) {
      duoInst = myComboN;
      if (ch(P.tagCombo)) { dbgLast = 'duo super'; return TAG; }
    }
    // tag cancel: my hit just landed in a combo and the bar is there; the entry attack carries it on
    if (tagReady && myContactNow === 1 && cur(F_METER) >= tagCancelCost && tagComboInst !== myComboN && view.p[me].cancelable &&
        tick - lastTagTick > tagCooldownF && pt.present !== true) {
      tagComboInst = myComboN;
      const hurt = hpPct < 50 || redPct > 20;
      if (ch(hurt ? P.tagCombo : P.tagCombo >> 2)) { dbgLast = 'tag cancel'; return TAG; }
    }
    // neutral tag out: hurt or carrying a lot of red, and the partner is in better shape
    const low = md(P.tagLow, SY.tagOut, 100);
    const wantOut = (hpPct < low && parPct > hpPct + 15) || (redPct >= P.tagRed && parPct >= 35 && hpPct < 85);
    if (wantOut && tagReady && iAmFree && tick >= tagNext && tick - lastTagTick > tagCooldownF && pt.present !== true) {
      tagNext = tick + rint(16, 40);
      const safe = oppDown || gap > 300;
      if (safe ? ch(P.tagSkill) : ch((4096 - P.tagSkill) >> 2)) { dbgLast = safe ? 'tag out (safe)' : 'tag out'; return TAG; }
    }
    // assists: extend a combo, cover an approach, answer a fireball, cover oki
    if ((pt.assistCooldown | 0) > 0 || pt.present === true || tick < asNext) return out;
    const pa = md(P.assistUse, SY.assist, 100);
    if (myContactNow === 1 && act === ACT_COMBO && asComboInst !== myComboN) {
      asComboInst = myComboN;
      if (ch(md(P.assistCombo, SY.assist, 100))) { asNext = tick + 40; dbgLast = 'assist in combo'; return out | ASSIST; }
    }
    if ((intent === IN_APPROACH || intent === IN_DASHIN || intent === IN_JUMPIN) && gap > 120 && gap < 380 && asApproachInst !== intentUntil) {
      asApproachInst = intentUntil;
      if (ch(pa)) { asNext = tick + 40; dbgLast = 'assist covers approach'; return out | ASSIST; }
    }
    if (pTick >= 0 && po(F_PROJ) !== 0 && gap > 250 && asProjInst !== oppInst) {
      asProjInst = oppInst;
      if (ch(pa >> 1)) { asNext = tick + 40; dbgLast = 'assist vs zoning'; return out | ASSIST; }
    }
    if (oppDown && okiInst >= 0 && asOkiInst !== okiInst) {
      asOkiInst = okiInst;
      if (ch(pa >> 1)) { asNext = tick + 40; dbgLast = 'assist on wake-up'; return out | ASSIST; }
    }
    return out;
  }

  // think() itself stays tiny: the snapshot (the only code that reads doubles) plus one call. The big
  // decision code lives in thinkRest, too large for V8 to inline, so when a rarely taken branch there
  // deoptimises it, record and its leaf functions keep their optimised code and still allocate nothing.
  function think(view, events) {
    tick++;
    record(view);
    return thinkRest(view);
  }
  function thinkRest(view) {
    if (nMine > 1 || nTheirs > 1) followPoint(view);
    const face = cur(F_FACE);
    const phase = cur(F_PHASE);
    if (roundCheck !== 0) {
      roundCheck = 0;
      if ((view.round | 0) <= 1) { HB.fill(0); vowUsed = 0; }
    }
    if (phase !== phasePrev) {
      if (phase === PH_FIGHT && phasePrev !== PH_SUPER && phasePrev !== PH_VOW && phasePrev !== PH_TRANSITION) { fightTicks = 0; breakUsed = 0; }
      if (phase !== PH_VOW) vowEnter = -1;
      phasePrev = phase;
    }
    perceive();
    if (pTick >= 0) {
      let s = lastHabit < 0 ? pTick : lastHabit + 1;
      if (s < pTick - RING + 2) s = pTick - RING + 2;
      for (; s <= pTick; s++) habitStep(s);
      lastHabit = pTick;
    }
    trackOppMoves();
    let out = 0;
    if (phase === PH_VOW) out = vowThink(view);
    else if (phase !== PH_FIGHT) { if (act !== ACT_IDLE) { act = ACT_IDLE; tapeClear(); cR = -1; } }
    else {
      fightTicks++;
      if (tick >= preStanceUntil) {
        let pc = P.crouchBias;
        if (P.adapt > 0) pc = mix(pc, 1024 + ((oppLowUse() * 5) >> 3));
        preStance = ch(pc) ? 2 : 1;
        preStanceUntil = tick + rint(20, 50);
      }
      out = decide(face);
      if (tagMode || view.tag === true) out = teamThink(view, face, out);
    }
    // my own move bookkeeping
    const mv = cur(F_MOVE);
    if (mv !== myMovePrev) {
      if (myMovePrev >= 0) { lastMyMove = myMovePrev; lastMyMoveEnd = tick; lastMyContact = myContactNow; }
      myContactNow = 0; myMovePrev = mv;
      if (mv >= 0 && K.kind[mv] === K_VOW) lastVowTick = tick;
    }
    if (mv >= 0 && cur(F_HSTOP) > 0 && myContactNow === 0) myContactNow = 2;
    if (myContactNow === 2 && pTick >= 0 && po(F_HSTUN) > 0) myContactNow = 1;
    // charge memory from what I pressed (back = away from my facing)
    const x = (out & (1 << 10)) !== 0 ? 1 : (out & (1 << 9)) !== 0 ? -1 : 0;
    chargeB = x !== 0 && x !== face ? chargeB + 1 : 0;
    chargeD = (out & (1 << 8)) !== 0 && (out & (1 << 7)) === 0 ? chargeD + 1 : 0;
    lastOut = out;
    return out;
  }

  function decide(face) {
    const st = cur(F_STATE);
    if (st === S_KD || st === S_WAKE || st === S_ROLL) return wakeThink(st, face);
    kdTick = -1;
    if (cur(F_HSTUN) > 0 || st === S_HITHIGH || st === S_HITLOW || st === S_HITCROUCH || st === S_HITAIR || st === S_CRUMPLE || st === S_SPLAT) return hitstunThink(face);
    if (st === S_THROWN) {
      // grabbed: a player expecting the throw hits Throw as a reflex, faster than a seen-and-decided reaction
      comboAbort();
      if (thrownAt < 0) { thrownAt = tick; thrownTech = ch(P.tech) ? 1 : 0; }
      if (thrownTech !== 0 && tick - thrownAt >= P.techDelay && (lastOut & X) === 0) { thrownTech = 0; dbgLast = 'throw tech'; return X; }
      return 0;
    }
    thrownAt = -1;
    if (st === S_THROWING || st === S_TECH || st === S_BREAK || st === S_PGWHIFF) { comboAbort(); return guardBits(preStance, face); }
    if (act === ACT_COMBO) { const b = comboThink(face); if (b >= 0) return b; }
    if (act === ACT_TAPE) { const b = tapeStep(face); if (b >= 0) return b; act = ACT_IDLE; }
    if (cur(F_AIR) !== 0) return airThink(face);
    jinMove = -1;
    if (cur(F_MOVE) >= 0) {
      const pb = cur(F_MPHASE) === 3 ? punishThink() : -1;
      if (pb >= 0) return pb;
      return moveHoldThink(face);
    }
    if (st === S_DASHF || st === S_DASHB || st === S_LAND || st === S_PREJUMP) return bitsOfDir(5, face);
    if (cur(F_BSTUN) > 0 || st === S_BLOCK || st === S_BLOCKC) {
      bstunPrev = 1;
      if (pTick >= 0 && po(F_MOVE) >= 0) blockedOm = po(F_MOVE);   // what I am blocking, as seen
      if (threatEval() !== 0) { const b = respondThreat(face); if (b >= 0) return b; }
      const pb = punishThink();
      if (pb >= 0) return pb;
      return guardBits(thr !== 0 ? thrStance : preStance, face);
    }
    if (bstunPrev !== 0) {
      bstunPrev = 0; blockEnd = tick;
      // just out of blockstun with them close: guess a throw tech sometimes (only in my own throw range, where
      // the press is a real throw if they did not grab; a whiffed throw is a free punish)
      if (pTick >= 0 && gapToMe() < oppThrowR + 25 && gapToOpp() <= myThrowR - 5) {
        let p = P.tech;
        if (P.adapt > 0) p = mix(p, 1024 + ((4096 - techRate()) >> 1) + (HB[HB_THROWS] > 3 ? 1024 : 0));
        p >>= 1;
        if (ch(p > 1300 ? 1300 : p)) techAt = tick + rint(0, 3);
      }
    }
    if (threatEval() !== 0) { const b = respondThreat(face); if (b >= 0) return b; }
    let b = punishThink(); if (b >= 0) { techAt = -1; return b; }   // a known gap beats a guess
    if (techAt >= 0 && tick >= techAt) { techAt = -1; if ((lastOut & X) === 0) { dbgLast = 'throw tech guess'; return bitsOfDir(4, face) | X; } }
    b = antiAirThink(face); if (b >= 0) return b;
    b = okiThink(face); if (b >= 0) return b;
    b = guardThink(face); if (b >= 0) return b;
    b = pressureThink(face); if (b >= 0) return b;
    return neutralThink(face);
  }

  function reset() {
    tick = 0; firstTick = 1; pTick = -1; lastPTick = -1; lag = 0; delayReroll = 0; lastHabit = -1;
    lastOut = 0; act = ACT_IDLE; tapeClear(); cR = -1; intentUntil = 0; preStanceUntil = 0;
    prevOm = -1; prevOf = 0; thrKey = -1; punInst = -1; aaInst = -1; pokeInst = -1;
    kdTick = -1; okiInst = -1; prInst = -1; lastMyMove = -1; lastMyMoveEnd = -1; myMovePrev = -1; myContactNow = 0;
    bstunPrev = 0; techAt = -1; blockedOm = -1; blockEnd = -100; duoInst = -1; thrownAt = -1; thrownTech = 0; closeSeen = 0; tagNext = 0; lastTagTick = -10000; asNext = 0; asComboInst = -1; tagComboInst = -1;
    asApproachInst = -1; asProjInst = -1; asOkiInst = -1; grdNext = 0; grdOn = 0; grdJump = -1; jinMove = -1; bkInst = -1; vowEnter = -1; phasePrev = -1; fightTicks = 0; breakUsed = 0;
    chargeB = 0; chargeD = 0; wwDone = 1; owDone = 1; roundCheck = 1;
    snap.fill(0); halfWNow = 0; areaNow = -1;
  }
  reset();

  /** Test helper (allocates; never used in a round): the bits this CPU would press for move id over n frames. */
  function debugInputs(id, facing, n) {
    const i = K.index.get(id);
    if (i === undefined) return null;
    const saveLast = lastOut;
    tapeClear(); lastOut = 0; tapeMove(i);
    const out = [];
    for (let k = 0; k < (n || 12); k++) { const b = tapeStep(facing); out.push(b < 0 ? 0 : b); }
    tapeClear(); lastOut = saveLast;
    return out;
  }

  return {
    level, player: me, think, reset, debugInputs,
    /** What the CPU is doing now (constant strings, for the training panel and tools). */
    get doing() { return dbgLast; },
    /** Why the last punish chance was taken or passed (constant strings, for tools). */
    get punishWhy() { return dbgPun; },
    get punishWindow() { return dbgPunW; }, get punishGap() { return dbgPunG; },
    get plan() { return dbgIntent; },
    get reaction() { return lag; },
    get knowledge() { return K; }, get opponentKnowledge() { return OK; }, get routes() { return RT; }, habits: HB,
    get style() { return SY.name; }, mode: tagMode ? 'tag' : 'versus',
  };
}
