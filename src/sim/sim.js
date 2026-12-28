// League of Justice: deterministic fight simulation (contract sections 2-6). Owner: sim.
// Integer only, every byte of state in m.S (layout.js), xorshift32 RNG and input history inside the state,
// no allocation inside step(). Runs in Node 22 and the browser.
//
//   createMatch({ fighters: [a, b], rules, stage, seed, mode })   fighters/stage: compiled or raw JSON
//   step(m, bits1, bits2)       one frame
//   save(m, buf) / restore(m, buf) / snapshotSize(m) / hash(m)
//   setOption(m, key, value)    training: infiniteHealth, infiniteMeter, dummyGuard, counterHitAll, showBoxes, dummy, area
//   resetPositions(m, layout)   'center' | 'close' | 'left' | 'right' | [x1cm, x2cm]
//
// Frame rules (frame advantage = blockstun - (total - hitFrame)):
//   a move of total N runs frames 1..N, its owner acts again on frame N+1; a stun of B lasts B frames after hitstop;
//   during hitstop nobody's timers or move frames advance.

import * as L from './layout.js';
import * as E from './events.js';
import {
  compileRules, compileFighter, compileStage, compileMoveTable, traitMoves,
  MV_SIZE, MV_KIND, MV_FROM, MV_STARTUP, MV_ACTIVE, MV_TOTAL, MV_HIT0, MV_NHIT, MV_CANCEL, MV_CHAIN0,
  MV_NCHAIN, MV_MSEG0, MV_NMSEG, MV_ISEG0, MV_NISEG, MV_ASEG0, MV_NASEG, MV_COST, MV_BTN, MV_PAIR, MV_MOTION,
  MV_DIRS, MV_STR, MV_THROW, MV_THROW_FRAMES, MV_REL_VX, MV_REL_VY, MV_ESCAPE, MV_PROJ, MV_P_SPAWN, MV_P_SPEED,
  MV_P_LIFE, MV_P_HP, MV_P_HIT, MV_P_BOX0, MV_P_NBOX, MV_P_VY, MV_P_GRAV, MV_P_OX, MV_P_OY, MV_LANDREC,
  MV_AIR_FROM, MV_AIR_TO, MV_LAND, MV_BACKTHROW, MV_HOLD, MV_HURT0, MV_NHURT, MV_P_ORIGIN, MV_P_OWNERHIT,
  MV_CONSUME, MV_RESPAWN, MV_COOLDOWN, MV_USES, MV_P_MAX, MV_AIRMOVE, MV_CROSSOVER, MV_EXIT_AIR, MV_EXIT_VX,
  MV_EXIT_VY, MV_AIRLOCK, MV_THROW_DMG_AT, MV_LAST_HIT_AT, MV_CLOSE, MV_CHAIN_ONLY, MV_UNTIL_LAND, MV_REQ_VAR,
  MV_REQ_MIN, MV_REQ_MAX, MV_REQ_SPEND, MV_P_GROUND, MV_P_HITSMAX, MV_P_HITEVERY, MV_P_COUNT, MV_P_SPREAD0, MV_P_BOTH, MV_CARRY,
  MV_SPENDS, MV_VOW, MV_FOLLOW, MV_HAS_LANDING, MV_HAS_HITS, MV_PRIO, MV_P_FAKE, MV_FEINT0, MV_FEINT1, MV_CTR,
  MV_CTR_W0, MV_CTR_W1, MV_CTR_DELAY, MV_CTR_STOP, MV_CTR_HIT,
  HT_SIZE, HT_AT, HT_LEN, HT_BOX0, HT_NBOX, HT_DMG, HT_CHIP, HT_GUARD, HT_HITSTUN, HT_BLOCKSTUN, HT_HITSTOP,
  HT_BLOCKSTOP, HT_PUSH_H, HT_PUSH_B, HT_KNOCK, HT_LVX, HT_LVY, HT_JUGGLE, HT_M_HIT, HT_M_BLOCK, HT_STR, HT_INDEX,
  FROM_STAND, FROM_AIR, FROM_DASH,
} from '../data/load.js';
import { motionMask, dirOf, doubleTap } from './motion.js';
import { createEvents, emit } from './emit.js';
import { traitFor } from './traits/index.js';

const {
  G_FRAME, G_PHASE, G_PHASE_T, G_ROUND, G_TIMER, G_WINS0, G_WINS1, G_RNG, G_FREEZE, G_FREEZE_KIND, G_SUPER_BY,
  G_HIST, G_MODE, G_OPT_INF_HEALTH, G_OPT_INF_METER, G_OPT_DUMMY_GUARD, G_OPT_COUNTER_ALL, G_OPT_SHOW_BOXES,
  G_OPT_DUMMY, G_VOW_STAGE, G_VOW_T, G_VOW_BY, G_VOW_STAKE0, G_VOW_STAKE1, G_VOW_LOCK0, G_VOW_LOCK1, G_VOW_WINNER,
  G_VOW_CHOICE, G_VOW_AMOUNT, G_VOW_USED, G_AREA, G_HALFW, G_CRACKS, G_BROKEN, G_TRANS_T, G_TRANS_BY, G_TRANS_TO,
  G_TRANS_KIND, G_TRANS_SIDE, G_ROUND_WINNER, G_MATCH_WINNER, G_FIRST_ATTACK, G_DEALT0, G_DEALT1, G_SLOW_ACC, G_KO_BY,
  G_ROUND_FLAGS, G_FIGHT_T, G_NEXT_AREA, G_PENDING_BREAK,
  P_X, P_Y, P_VX, P_VY, P_FACING, P_STATE, P_STATE_T, P_HEALTH, P_HEALTH_MAX, P_RED, P_RED_T, P_METER, P_MOVE,
  P_MOVE_T, P_MOVE_LEN, P_CONTACT, P_HITMASK, P_CANCEL_OK, P_CHAIN0, P_CHAIN1, P_HITSTUN, P_BLOCKSTUN, P_HITSTOP,
  P_AIR, P_GRAV, P_COMBO, P_COMBO_DMG, P_STARTER, P_COMBO_T, P_JUGGLE, P_JUGGLE_HITS, P_COMBO_FLAGS, P_COUNTER_T,
  P_PUNISH_T, P_KNOCK, P_KD_T, P_WAKE_OPT, P_PUSH_TOTAL, P_PUSH_K, P_PUSH_N, P_INVULN, P_THROW_IMMUNE, P_ARMOR,
  P_ARMOR_SEG, P_GUARDING, P_PG_T, P_PG_LOCK, P_PG_WHIFF, P_PG_CROUCH, P_PG_PENDING, P_BUF_BTN, P_BUF_AGE,
  P_BUF_MOT, P_BUF_DIR, P_PREV, P_BITS, P_PRESS, P_CHARGE_B, P_CHARGE_D, P_CHARGE_BK, P_CHARGE_DK, P_LAST_STARTUP,
  P_LAST_ADV, P_ADV_STATE, P_ADV_FREE, P_THROW_T, P_THROW_BY, P_THROW_MOVE, P_THROW_NOESC, P_BREAKS, P_BREAK_CD,
  P_LAND_T, P_LOCK_T, P_SUPER_ONLY, P_SPAWNED, P_IDLE_T, P_SPLAT_T, P_WALK_T, P_DMG_ROUND,
  P_FROM_CANCEL, P_WHIFFED, P_KO, P_LAST_STR, P_JUMP_DIR, P_OBJ, P_PUNISHABLE, P_HELPLESS, P_PUSH_XFER,
  P_AIRLOCK, P_LAND_KIND, P_KD_HARD, P_SUPER_MOVE, P_DASH_T, P_LAST_MOVE, P_MOVE_F0, P_PCXL, P_TRAIT, P_SIZE,
  E_ACTIVE, E_KIND, E_OWNER, E_MOVE, E_X, E_Y, E_VX, E_VY, E_FACING, E_FRAME, E_LIFE, E_HP, E_HITSTOP, E_GRAV,
  E_OBJ, E_HITS, E_COOL, E_HITMAX, E_EVERY, E_PCT, E_MASK, E_FLAGS, E_DATA, E_SIZE, N_ENTS,
  O_STATE, O_T, O_USER, O_USES, N_OBJS, OFF_HIST, HIST_LEN, OFF_E, STATE_SIZE,
  PH_INTRO, PH_FIGHT, PH_SUPER, PH_VOW, PH_KO, PH_ROUND_END, PH_MATCH_END, PH_TRANSITION,
  ST_INTRO, ST_IDLE, ST_WALK_F, ST_WALK_B, ST_CROUCH, ST_GUARD, ST_GUARD_CROUCH, ST_PREJUMP, ST_JUMP, ST_LAND,
  ST_DASH_F, ST_DASH_B, ST_ATTACK, ST_BLOCK, ST_BLOCK_CROUCH, ST_HIT_HIGH, ST_HIT_LOW, ST_HIT_CROUCH, ST_HIT_AIR,
  ST_CRUMPLE, ST_WALL_SPLAT, ST_KNOCKDOWN, ST_WAKEUP, ST_BACK_ROLL, ST_THROWN, ST_THROWING, ST_THROW_TECH,
  ST_BREAKAWAY, ST_PG_WHIFF, ST_KO, ST_WIN, ST_LOSE, ST_VOW,
  KN_NONE, KN_DOWN, KN_HARD, KN_LAUNCH, KN_WALLSPLAT, KN_BOUNCE, KN_SPIN,
  GU_LOW, GU_OVERHEAD, GU_UNBLOCKABLE, GU_THROW, GU_HIGH,
  IV_STRIKE, IV_THROW, IV_PROJECTILE, IV_ALL,
  CF_CHAIN, CF_SPECIAL, CF_SUPER, CF_JUMP, CF_TRAIT, CF_THROW,
  CB_BOUNCED, CB_SPLATTED, CB_SPUN, CB_THROWN, CB_AIRHIT,
  OS_READY, OS_BUSY, OS_COOLDOWN, OS_GONE, NONE, pOff, eOff, oOff,
} = L;
const {
  P_MEMBER, P_PRESENT, P_PT, P_PT_T, P_PT_HIT, P_OUT, P_ASSIST_CD, P_TAG_INV, P_TAG_CD, P_OFF_T, P_GUARD_HOLD, P_TAG_BUF, P_TAG_BUF_T, P_CTR_T, P_FEINTED, P_SIZE_PCT, P_FLY,
  G_TAG, G_TAGKO_T0, ST_TAG_LEAVE, ST_OFF, G_DECREE, G_DECREE_BY, G_DECREE_LAST, G_RULE_FLAGS, G_RULE_KINDS,
  G_RULE_TIMER, G_TIMER_ACC, G_RULE_GRAV, G_RULE_JUMPVY, G_RULE_REFLECT, G_RULE_LIFT, G_RULE_REPEAT, G_RULE_REPEAT_PCT,
  G_RULE_SUPERLOCK, P_REPEAT_MOVE, P_REPEAT_N, P_NO_GUARD,
} = L;
const NOHOOKS = {};
// the opponent point of block p (blocks 2/3 are tag partners of side 0/1)
function opp(p) { return (p & 1) ^ 1; }
const {
  KIND_NORMAL, KIND_COMMAND, KIND_SPECIAL, KIND_OATH, KIND_SUPER, KIND_THROW, KIND_TRAIT, KIND_AIR, KIND_INTERACT,
  FLAG_COUNTER, FLAG_PUNISH, FLAG_LAUNCH, FLAG_WALLSPLAT, FLAG_KNOCKDOWN, FLAG_PROJECTILE, FLAG_SUPER, FLAG_CHIP_KO,
  FLAG_THROW, FLAG_ARMOR, FLAG_KO,
} = E;

// input bits (contract section 3)
const B_L = 1, B_M = 2, B_H = 4, B_X = 16, B_G = 32, B_I = 64, B_UP = 128, B_DOWN = 256, B_LEFT = 512, B_RIGHT = 1024;
const B_TAG = 4096, B_ASSIST = 8192, B_T = 8;
const ATTACKS = 7, BUFFERED = 1 | 2 | 4 | 8 | 16 | 64, SIM_MASK = 2047 | 4096 | 8192;   // + TAG, ASSIST (read only in tag mode)
const BUF_USED = 1 << 12;     // buffer entry already turned into an action (kept only so a 2-frame pair can upgrade it)
const DOWNSET = (1 << 1) | (1 << 2) | (1 << 3), UPSET = (1 << 7) | (1 << 8) | (1 << 9);
const BACKSET = (1 << 1) | (1 << 4) | (1 << 7);
const CTX_GROUND = 0, CTX_AIR = 1, CTX_CANCEL = 2, CTX_DASH = 3;
const CB_RESET = 32;          // land on feet (pushed away by an Unbind)
const CB_HARD = 64;           // the knockdown will be hard
const KO_SETTLE = 50;         // frames after the KO slow motion before the round can end

// ------------------------------------------------------------------------------------------- match
export function createMatch(opts) {
  const o = opts || {};
  const R = compileRules(o.rules);
  const stage = compileStage(o.stage || null, R);
  const fl = o.fighters || [];
  // tag: fighters [[a1, a2], [b1, b2]]; blocks 0/1 = points (a1, b1), 2/3 = partners (a2, b2)
  const tag = Array.isArray(fl[0]) || Array.isArray(fl[1]) || o.mode === 'tag';
  const side = (k) => (Array.isArray(fl[k]) ? fl[k] : [fl[k] || fl[0], fl[k] || fl[0]]);
  const src = tag ? [side(0)[0], side(1)[0], side(0)[1] || side(0)[0], side(1)[1] || side(1)[0]] : [fl[0], fl[1] || fl[0]];
  const F = src.map((f) => compileFighter(f, R));
  const T = F.map((f, b) => (f.copyKinds.length ? copyTable(F, b, R, stage) : (stage.actions.length
    ? compileMoveTable(f.json.moves || [], R, stage.actions, f.trait.vars, traitMoves(f.json.trait)) : f.table)));
  const m = {
    S: new Int32Array(STATE_SIZE), R, F, T, stage,
    mode: tag ? 'tag' : (o.mode === 'training' ? 'training' : 'versus'),
    tag,
    events: createEvents(),
    traits: F.map((f) => traitFor(f.id)),
    comp: F.some((f) => !!f.companion),
    // decrees per round (story): a list indexed by round - 1 of ids, null (none) or 'random'; o.decree: one id
    decrees: Array.isArray(o.decrees) ? o.decrees.slice() : (typeof o.decree === 'string' ? [o.decree] : null),
    tc: F.map(() => null),          // trait constants (per match, not state)
    mem: null,                      // tag: per side and member { F, T, trait, tc, entry, assist }
    forceRecovery: new Int32Array(2),
    frozen: new Int32Array(2),
    prevX: new Int32Array(2),
    cand: new Int32Array(20),
    fx: traitApi,
  };
  for (let p = 0; p < F.length; p++) if (m.traits[p].setup) m.traits[p].setup(m, p, F[p], T[p]);
  const S = m.S;
  const seed = (o.seed | 0) || 1;
  S[G_RNG] = seed;
  S[G_DECREE_BY] = -1;
  S[G_MODE] = m.mode === 'training' ? 1 : 0;
  if (tag) {
    S[G_TAG] = 1;
    m.mem = [0, 1].map((s) => [s, s + 2].map((b) => {
      const entry = tagMove(T[b], F[b].tagEntry, ['dH', 'dM', 'j.H']), sup = groundSuper(T[b]);
      return { F: F[b], T: T[b], trait: m.traits[b], tc: m.tc[b], entry, entryAt: entryAt(T[b], entry),
        entryTravel: entryTravel(T[b], entry), sup, supAt: entryAt(T[b], sup), supTravel: entryTravel(T[b], sup),
        assist: tagMove(T[b], F[b].tagAssist, ['236M', '214M', '22M', '236L']) };
    }));
  }
  S[G_OPT_DUMMY] = 1;
  S[G_MATCH_WINNER] = -2;
  S[G_SUPER_BY] = -1;
  S[G_VOW_WINNER] = -1;
  S[G_KO_BY] = -1;
  S[G_NEXT_AREA] = stage.startArea;
  S[pOff(0) + P_METER] = R.startMeter;
  S[pOff(1) + P_METER] = R.startMeter;
  startRound(m);
  return m;
}

export function snapshotSize(m) { return m.S.length; }
export function save(m, buf) { const b = buf || new Int32Array(m.S.length); b.set(m.S); return b; }
export function restore(m, buf) { m.S.set(buf.length === m.S.length ? buf : buf.subarray(0, m.S.length)); if (m.tag) syncTeams(m); }

// the fighter's first standing super (the duo super hands over into it), or -1
function groundSuper(T) {
  for (let i = 0; i < T.ids.length; i++) {
    const io = i * MV_SIZE;
    if (T.mv[io + MV_KIND] === KIND_SUPER && (T.mv[io + MV_FROM] & FROM_STAND)) return i;
  }
  return -1;
}
// the entry move's first active frame, and how far forward its own motion carries it before then
function entryAt(T, i) { return i < 0 ? 0 : T.mv[i * MV_SIZE + MV_STARTUP]; }
function entryTravel(T, i) {
  if (i < 0) return 0;
  const mv = T.mv, io = i * MV_SIZE, su = mv[io + MV_STARTUP], n = mv[io + MV_NMSEG], s0 = mv[io + MV_MSEG0];
  let d = 0;
  for (let t = 1; t < su; t++) {
    for (let k = 0; k < n; k++) {
      const so = (s0 + k) * 4;
      if (t >= T.segs[so] && t <= T.segs[so + 1]) { d += T.segs[so + 2]; break; }
    }
  }
  return d > 0 ? d : 0;
}
// a fighter that copies (Mirrorjack): its table gets hidden copies '~copy:<member>:<id>' of every enemy move of
// a copied kind (no input, no chains, follow-ups or requirements); T.copy[enemy member][their move index] = own index
function copyTable(F, b, R, stage) {
  const f = F[b], tag = F.length > 2, enemies = tag ? [(b & 1) ^ 1, ((b & 1) ^ 1) + 2] : [b ^ 1];
  const kinds = f.copyKinds, extra = [];
  enemies.forEach((eb, member) => {
    for (const fm of F[eb].json.moves || []) {
      if (!fm || kinds.indexOf(String(fm.kind)) < 0) continue;
      const c = Object.assign({}, fm, { id: '~copy:' + member + ':' + fm.id, input: '', chain: [] });
      delete c.requires; delete c.follow; delete c.counter; delete c.feint; delete c.vow; delete c.group;
      extra.push(c);
    }
  });
  const T = compileMoveTable(f.json.moves || [], R, stage.actions, f.trait.vars, traitMoves(f.json.trait).concat(extra));
  T.copy = enemies.map((eb, member) => {
    const ms = F[eb].json.moves || [], a = new Int32Array(ms.length).fill(-1);
    ms.forEach((fm, k) => { const i = T.idIndex['~copy:' + member + ':' + (fm && fm.id)]; if (i !== undefined) a[k] = i; });
    return a;
  });
  return T;
}
/** traits: p's own index of its hidden copy of the opponent foe's move fm (copyKinds), or -1 */
function traitCopyIndex(m, p, foe, fm) {
  const T = m.T[p];
  if (!T.copy || fm < 0) return -1;
  const a = T.copy[T.copy.length > 1 ? m.S[pOff(foe) + P_MEMBER] & 1 : 0];
  return a && fm < a.length ? a[fm] : -1;
}
function tagMove(T, id, fallbacks) {
  if (id && T.idIndex[id] !== undefined) return T.idIndex[id];
  for (const f of fallbacks) if (T.idIndex[f] !== undefined) return T.idIndex[f];
  return -1;
}

export function hash(m) {
  const S = m.S;
  let h = 0x811c9dc5 | 0;
  for (let i = 0; i < S.length; i++) {
    const v = S[i];
    h = Math.imul(h ^ (v & 255), 16777619);
    h = Math.imul(h ^ ((v >>> 8) & 255), 16777619);
    h = Math.imul(h ^ ((v >>> 16) & 255), 16777619);
    h = Math.imul(h ^ (v >>> 24), 16777619);
  }
  return h >>> 0;
}

function rng(m) {
  const S = m.S;
  let x = S[G_RNG];
  x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
  if (x === 0) x = 1;
  S[G_RNG] = x;
  return x & 0x7fffffff;
}

export function setOption(m, key, value) {
  const S = m.S;
  switch (key) {
    case 'infiniteHealth': S[G_OPT_INF_HEALTH] = value ? 1 : 0; break;
    case 'infiniteMeter': S[G_OPT_INF_METER] = value ? 1 : 0; break;
    case 'dummyGuard': S[G_OPT_DUMMY_GUARD] = value === 'all' ? 1 : value === 'after-first' ? 2 : value === 'random' ? 3
      : (typeof value === 'number' ? value | 0 : 0); break;
    case 'counterHitAll': S[G_OPT_COUNTER_ALL] = value ? 1 : 0; break;
    case 'showBoxes': S[G_OPT_SHOW_BOXES] = value ? 1 : 0; break;
    case 'dummy': S[G_OPT_DUMMY] = value ? 1 : 0; break;
    case 'area': {
      const a = Math.max(0, Math.min(m.stage.areas.length - 1, value | 0));
      S[G_NEXT_AREA] = a;
      setArea(m, a);
      resetPositions(m, 'center');
      break;
    }
    // tests and training: set a trait variable, e.g. setOption(m, 'traitVar', { player: 0, name: 'stance', value: 1 })
    // (Kiln in void stance). Unknown names are ignored. The value is clamped to the fighter's trait.max.
    case 'traitVar': {
      const v = value || {}, p = (v.player | 0) & 3;
      if (p > 1 && !m.tag) break;
      const F = m.F[p], idx = F.trait.vars[v.name];
      if (idx === undefined || idx < 0 || idx > 15) break;
      let x = v.value | 0;
      if (x > F.traitMax[idx]) x = F.traitMax[idx];
      S[pOff(p) + P_TRAIT + idx] = x;
      break;
    }
    default: break;
  }
}

export function resetPositions(m, layout) {
  const S = m.S;
  const area = m.stage.areas[S[G_AREA]];
  let x0 = area.layouts.center[0], x1 = area.layouts.center[1];
  if (Array.isArray(layout)) { x0 = Math.round(layout[0] * 100); x1 = Math.round(layout[1] * 100); }
  else if (layout === 'left') { x0 = area.layouts.left[0]; x1 = area.layouts.left[1]; }
  else if (layout === 'right') { x0 = area.layouts.right[0]; x1 = area.layouts.right[1]; }
  else if (layout === 'close') {
    // pushboxes touching (standing): the closest the two can stand
    const g = pushHalf(m, 0) + pushHalf(m, 1), h = g >> 1;
    x0 = -h; x1 = g - h;
  }
  clearEntities(m);
  if (m.tag) vanishPartners(m);
  for (let p = 0; p < 2; p++) {
    const mem = S[pOff(p) + P_MEMBER];
    resetFighter(m, p, p === 0 ? x0 : x1);
    S[pOff(p) + P_MEMBER] = mem;
    S[pOff(p) + P_STATE] = ST_IDLE;
  }
  S[G_FREEZE] = 0; S[G_FREEZE_KIND] = 0; S[G_SUPER_BY] = -1; S[G_VOW_STAGE] = 0; S[G_TRANS_T] = 0;
  S[G_PENDING_BREAK] = 0; S[G_CRACKS] = 0;
  if (S[G_PHASE] !== PH_MATCH_END || S[G_MODE] === 1) { S[G_PHASE] = PH_FIGHT; S[G_PHASE_T] = 0; }
  faceEachOther(m, true);
}

function setArea(m, a) {
  const S = m.S;
  S[G_AREA] = a;
  S[G_HALFW] = m.stage.areas[a].halfWidth;
  S[G_CRACKS] = 0;
  for (let i = 0; i < N_OBJS; i++) {
    const oo = oOff(i);
    S[oo + O_STATE] = OS_READY; S[oo + O_T] = 0; S[oo + O_USER] = -1; S[oo + O_USES] = 0;
  }
}

function clearEntities(m) {
  m.S.fill(0, OFF_E, OFF_E + E_SIZE * N_ENTS);
}

function resetFighter(m, p, x) {
  const S = m.S, o = pOff(p), F = m.F[p];
  const meter = S[o + P_METER];
  S.fill(0, o, o + P_SIZE);
  S[o + P_SIZE_PCT] = 100;
  S[o + P_X] = x;
  S[o + P_FACING] = (p & 1) === 0 ? 1 : -1;
  S[o + P_HEALTH] = F.health;
  S[o + P_HEALTH_MAX] = F.health;
  S[o + P_METER] = meter;
  S[o + P_MOVE] = -1;
  S[o + P_PG_T] = 999;
  S[o + P_LAST_STARTUP] = NONE;
  S[o + P_LAST_ADV] = NONE;
  S[o + P_LAST_MOVE] = -1;
  S[o + P_ADV_FREE] = 0;
  S[o + P_THROW_BY] = -1;
  S[o + P_THROW_MOVE] = -1;
  S[o + P_STARTER] = 100;
  S[o + P_GRAV] = jumpG(m, p);
  for (let i = 0; i < 16; i++) S[o + P_TRAIT + i] = F.traitStart[i];
  S[o + P_MEMBER] = p >> 1;
  if (p < 2 && m.traits[p].init) m.traits[p].init(m, p);
}

function startRound(m) {
  const S = m.S, R = m.R;
  S[G_ROUND]++;
  setArea(m, S[G_NEXT_AREA]);
  const area = m.stage.areas[S[G_AREA]];
  S[G_TIMER] = R.roundFrames;
  S[G_FIGHT_T] = 0; S[G_FIRST_ATTACK] = 0; S[G_KO_BY] = -1; S[G_ROUND_FLAGS] = 0; S[G_ROUND_WINNER] = -1;
  S[G_FREEZE] = 0; S[G_FREEZE_KIND] = 0; S[G_SUPER_BY] = -1; S[G_VOW_STAGE] = 0; S[G_TRANS_T] = 0;
  S[G_PENDING_BREAK] = 0; S[G_SLOW_ACC] = 0;
  clearEntities(m);
  if (m.tag) {
    // first picks back on point, everyone at full health
    for (let s = 0; s < 2; s++) if (S[pOff(s) + P_MEMBER] !== 0) swapBlocks(m, s);
    S[G_TAGKO_T0] = 0; S[G_TAGKO_T0 + 1] = 0;
    S[G_TIMER] = R.tag.roundFrames;
    for (let b = 2; b < 4; b++) { resetFighter(m, b, 0); S[pOff(b) + P_STATE] = ST_OFF; }
  }
  for (let p = 0; p < 2; p++) {
    if (!R.carryMeter) S[pOff(p) + P_METER] = R.startMeter;
    resetFighter(m, p, area.spawn[p]);
  }
  const training = S[G_MODE] === 1;
  S[G_PHASE] = training ? PH_FIGHT : PH_INTRO;
  for (let p = 0; p < 2; p++) S[pOff(p) + P_STATE] = training ? ST_IDLE : ST_INTRO;
  S[G_PHASE_T] = 0;
  emit(m, E.ROUND_START, -1, S[G_ROUND], S[G_AREA], 0, 0, 0);
  S[G_TIMER_ACC] = 0;
  roundDecree(m);
  for (let p = 0; p < 2; p++) if (m.traits[p].onRoundStart) m.traits[p].onRoundStart(m, p, S[G_ROUND]);
  const final = (S[G_WINS0] === R.winsNeeded - 1 && S[G_WINS1] === R.winsNeeded - 1) || S[G_ROUND] === R.maxRounds;
  if (!training) emit(m, E.ANNOUNCE, -1, final ? E.ANN_FINAL_ROUND : E.ANN_ROUND, S[G_ROUND], 0, 0, 0);
  else emit(m, E.ANNOUNCE, -1, E.ANN_FIGHT, 0, 0, 0, 0);
}

// ---------------------------------------------------------------------------------------- decrees
// the decree for this round: the match option decrees[round - 1] (an id, null for none, 'random'), else random
// from the match seed and never last round's (training: none by default). Only a fighter with F.decrees lays them down.
function roundDecree(m) {
  const S = m.S;
  let b = -1;
  for (let k = 0; k < m.F.length; k++) if (m.F[k].decrees.length) { b = k; break; }
  if (S[G_DECREE] > 0) S[G_DECREE_LAST] = S[G_DECREE];
  if (b < 0) { setDecree(m, -1, -1); return; }
  const D = m.F[b].decrees, list = m.decrees, r = S[G_ROUND];
  let pick = S[G_MODE] === 1 ? null : 'random';   // training: none unless the option asks (or the trait lays one down)
  if (list && list.length) { let k = r - 1; if (k >= list.length) k = list.length - 1; if (k < 0) k = 0; pick = list[k]; }
  let idx = -1;
  if (pick === null) idx = -1;
  else if (pick === 'random' || pick === undefined) idx = randomDecree(m, D.length, S[G_DECREE_LAST] - 1);
  else { for (let k = 0; k < D.length; k++) if (D[k].id === pick) idx = k; if (idx < 0) idx = randomDecree(m, D.length, S[G_DECREE_LAST] - 1); }
  setDecree(m, b, idx);
}
function randomDecree(m, n, not) {
  if (n <= 1) return 0;
  let k = rng(m) % (not >= 0 && not < n ? n - 1 : n);
  if (k < 0) k = 0 - k;
  if (not >= 0 && not < n && k >= not) k++;
  return k;
}
// lay down decree idx of fighter b (-1: none): the rule switches, the TRAIT event (a = idx + 1), the trait var
function setDecree(m, b, idx) {
  const S = m.S;
  S[G_RULE_FLAGS] = 0; S[G_RULE_KINDS] = 0; S[G_RULE_TIMER] = 0; S[G_RULE_GRAV] = 0; S[G_RULE_JUMPVY] = 0;
  S[G_RULE_REFLECT] = 0; S[G_RULE_LIFT] = 0; S[G_RULE_REPEAT] = 0; S[G_RULE_REPEAT_PCT] = 0; S[G_RULE_SUPERLOCK] = 0;
  if (b < 0 || idx < 0 || idx >= m.F[b].decrees.length) { S[G_DECREE] = 0; S[G_DECREE_BY] = b; return; }
  const sw = m.F[b].decrees[idx].sw;
  S[G_DECREE] = idx + 1; S[G_DECREE_BY] = b;
  S[G_RULE_FLAGS] = sw[0]; S[G_RULE_KINDS] = sw[1]; S[G_RULE_TIMER] = sw[2]; S[G_RULE_GRAV] = sw[3]; S[G_RULE_JUMPVY] = sw[4];
  S[G_RULE_REFLECT] = sw[5]; S[G_RULE_LIFT] = sw[6]; S[G_RULE_REPEAT] = sw[7]; S[G_RULE_REPEAT_PCT] = sw[8]; S[G_RULE_SUPERLOCK] = sw[9];
  const vi = (m.F[b].trait.vars || {}).decree;
  if (vi !== undefined && vi >= 0 && vi < 16) S[pOff(b) + P_TRAIT + vi] = idx + 1;
  emit(m, E.TRAIT, b & 1, idx + 1, 0, 0, 0, 0);
}
/** traits: lay down decree idx for p now (-1: a random one, not the current); returns the index */
function traitDecree(m, p, idx) {
  const D = m.F[p].decrees;
  if (!D.length) return -1;
  const k = idx >= 0 && idx < D.length ? idx : randomDecree(m, D.length, m.S[G_DECREE] - 1);
  if (m.S[G_DECREE] > 0) m.S[G_DECREE_LAST] = m.S[G_DECREE];
  setDecree(m, p, k);
  return k;
}

// ------------------------------------------------------------------------------------------- step
export function step(m, b1, b2) {
  const S = m.S, R = m.R;
  m.events.count = 0;
  m.forceRecovery[0] = 0; m.forceRecovery[1] = 0;
  S[G_FRAME]++;
  const hi = (S[G_HIST] + 1) % HIST_LEN;
  S[G_HIST] = hi;
  recordInput(m, 0, b1, hi);
  recordInput(m, 1, b2, hi);
  S[G_PHASE_T]++;
  const ph = S[G_PHASE];

  if (ph === PH_MATCH_END) return;
  if (ph === PH_INTRO) {
    for (let p = 0; p < 2; p++) { const o = pOff(p); S[o + P_STATE] = ST_INTRO; S[o + P_STATE_T]++; }
    if (S[G_PHASE_T] >= R.introFrames) {
      S[G_PHASE] = PH_FIGHT; S[G_PHASE_T] = 0;
      for (let p = 0; p < 2; p++) { const o = pOff(p); S[o + P_STATE] = ST_IDLE; S[o + P_STATE_T] = 0; }
      emit(m, E.ANNOUNCE, -1, E.ANN_FIGHT, 0, 0, 0, 0);
    }
    return;
  }
  if (ph === PH_VOW) { vowStep(m); return; }
  if (ph === PH_TRANSITION) { transitionStep(m); return; }
  if (S[G_FREEZE] > 0) {
    S[G_FREEZE]--;
    for (let p = 0; p < 2; p++) inputState(m, p, true, true);
    if (S[G_FREEZE] === 0) {
      S[G_FREEZE_KIND] = 0;
      if (S[G_PHASE] === PH_SUPER) S[G_PHASE] = PH_FIGHT;
    }
    return;
  }
  if (ph === PH_KO && S[G_PHASE_T] <= R.koSlowFrames) {
    S[G_SLOW_ACC] += R.koSlowPercent;
    if (S[G_SLOW_ACC] < 100) return;
    S[G_SLOW_ACC] -= 100;
  }
  fightFrame(m, ph === PH_FIGHT || ph === PH_SUPER);
  afterFrame(m);
}

function recordInput(m, p, bits, hi) {
  const S = m.S, o = pOff(p);
  let b = bits & SIM_MASK;
  const t0 = m.traits[0], t1 = m.traits[1];
  if (t0.inputFilter) b = t0.inputFilter(m, 0, p, b) & SIM_MASK;
  if (t1.inputFilter) b = t1.inputFilter(m, 1, p, b) & SIM_MASK;
  if ((b & (B_LEFT | B_RIGHT)) === (B_LEFT | B_RIGHT)) b &= ~(B_LEFT | B_RIGHT);
  if ((b & (B_UP | B_DOWN)) === (B_UP | B_DOWN)) b &= ~B_DOWN;
  S[OFF_HIST + p * HIST_LEN + hi] = b;
  S[o + P_PREV] = S[o + P_BITS];
  S[o + P_BITS] = b;
  S[o + P_PRESS] = b & ~S[o + P_PREV];
}

// Input bookkeeping that runs every live frame, frozen or not: charge, Perfect Guard press, buffer.
function inputState(m, p, live, frozen) {
  const S = m.S, R = m.R, o = pOff(p);
  const bits = live ? S[o + P_BITS] : 0;
  const press = live ? S[o + P_PRESS] : 0;
  const facing = S[o + P_FACING];
  const dir = dirOf(bits, facing);
  // charge (held back / held down), with a short grace after release: the forward press may come on any of the
  // chargeGrace frames after the last charged frame
  if (S[o + P_CHARGE_BK] > 0) S[o + P_CHARGE_BK]--;
  if (S[o + P_CHARGE_DK] > 0) S[o + P_CHARGE_DK]--;
  if (BACKSET & (1 << dir)) S[o + P_CHARGE_B]++;
  else { if (S[o + P_CHARGE_B] >= R.chargeFrames) S[o + P_CHARGE_BK] = R.chargeGrace; S[o + P_CHARGE_B] = 0; }
  if (DOWNSET & (1 << dir)) S[o + P_CHARGE_D]++;
  else { if (S[o + P_CHARGE_D] >= R.chargeFrames) S[o + P_CHARGE_DK] = R.chargeGrace; S[o + P_CHARGE_D] = 0; }
  if (S[o + P_CHARGE_B] > 1000) S[o + P_CHARGE_B] = 1000;
  if (S[o + P_CHARGE_D] > 1000) S[o + P_CHARGE_D] = 1000;
  // Perfect Guard attempt: a fresh Guard press while able to guard
  if (S[o + P_PG_T] < 999) S[o + P_PG_T]++;
  if (S[o + P_PG_PENDING] && S[o + P_PG_T] >= R.pgProjWindow) S[o + P_PG_PENDING] = 0;
  if (!frozen && S[o + P_PG_LOCK] > 0) S[o + P_PG_LOCK]--;
  if ((press & B_G) && !(bits & B_X) && S[o + P_PG_LOCK] === 0 && !(S[G_RULE_FLAGS] & 3) && !S[o + P_NO_GUARD] && canGuardState(m, p)) {
    S[o + P_PG_PENDING] = 1;
    S[o + P_PG_T] = 0;
    S[o + P_PG_LOCK] = R.pgLockout;
    S[o + P_PG_WHIFF] = R.pgWhiffRec;
    S[o + P_PG_CROUCH] = (DOWNSET & (1 << dir)) ? 1 : 0;
  }
  // buffer: presses within the pair window merge (and can upgrade a move that just started)
  const btn = press & BUFFERED;
  if (btn) {
    // during an attack only directions entered after it started count (2L 2L is a chain, not 22L)
    let win = R.motionWindow, dwin = R.doubleWindow;
    if (S[o + P_STATE] === ST_ATTACK) {
      const since = S[G_FRAME] - S[o + P_MOVE_F0];
      if (since < win) win = since;
      if (since < dwin) dwin = since;
    }
    const mot = motionMask(S, p, facing, win, dwin,
      (S[o + P_CHARGE_B] >= R.chargeFrames || S[o + P_CHARGE_BK] > 0) ? 1 : 0,
      (S[o + P_CHARGE_D] >= R.chargeFrames || S[o + P_CHARGE_DK] > 0) ? 1 : 0);
    // a second button within the pair window joins the first (Oath pairs; the pair upgrade of a move just
    // started) - but not once that move has made contact: during its hit stop the buffer does not age, and
    // c5L, M must stay a chain into M, not an L+M pair
    const bb = S[o + P_BUF_BTN];
    if (bb && S[o + P_BUF_AGE] <= R.pairWindow &&
      (!(bb & BUF_USED) || (S[o + P_CONTACT] === 0 && S[G_FRAME] - S[o + P_MOVE_F0] <= R.pairWindow + 1))) {
      S[o + P_BUF_BTN] = (S[o + P_BUF_BTN] | btn) & ~BUF_USED; S[o + P_BUF_MOT] |= mot;
    } else {
      S[o + P_BUF_BTN] = btn; S[o + P_BUF_MOT] = mot; S[o + P_BUF_DIR] = dir;
    }
    S[o + P_BUF_AGE] = 0;
  } else if (S[o + P_BUF_BTN] && !frozen) {
    S[o + P_BUF_AGE]++;
    if (S[o + P_BUF_AGE] > R.buffer) { S[o + P_BUF_BTN] = 0; S[o + P_BUF_MOT] = 0; }
  }
}

function canGuardState(m, p) {
  const S = m.S, o = pOff(p);
  if (S[o + P_AIR] || S[o + P_KO]) return false;
  const st = S[o + P_STATE];
  if (st === ST_BLOCK || st === ST_BLOCK_CROUCH) return m.R.pgWhileBlocking;
  return st === ST_IDLE || st === ST_WALK_F || st === ST_WALK_B || st === ST_CROUCH || st === ST_GUARD ||
    st === ST_GUARD_CROUCH || (st === ST_LAND && S[o + P_LAND_KIND] === 0);
}

// ------------------------------------------------------------------------------------------- frame
function fightFrame(m, live) {
  const S = m.S;
  const fr = m.frozen;
  for (let p = 0; p < 2; p++) {
    const o = pOff(p);
    m.prevX[p] = S[o + P_X];
    if (S[o + P_HITSTOP] > 0) { S[o + P_HITSTOP]--; fr[p] = 1; } else fr[p] = 0;
    inputState(m, p, live, fr[p] === 1);
  }
  if (m.tag && live) { tagInput(m, 0, fr[0]); tagInput(m, 1, fr[1]); }
  for (let p = 0; p < 2; p++) if (!fr[p]) think(m, p, live);
  for (let p = 0; p < 2; p++) {
    if (fr[p]) continue;
    const t = m.traits[p];
    if (live && t.update) {
      t.update(m, p);
      if (m.forceRecovery[p]) endHold(m, p);
    }
    physics(m, p);
    pushSlide(m, p);
  }
  resolvePositions(m);
  if (live) {
    const t0 = m.traits[0], t1 = m.traits[1];
    if (t0.afterPositions) t0.afterPositions(m, 0);
    if (t1.afterPositions) t1.afterPositions(m, 1);
  }
  if (m.tag) { partnerFrame(m, 2, live); partnerFrame(m, 3, live); }
  if (m.comp) ensureCompanions(m);
  updateEntities(m, live);
  if (live) combat(m);
  faceEachOther(m, false);
  for (let p = 0; p < 2; p++) postFrame(m, p);
  if (m.tag) tagFrame(m, live);
  if (live) {
    if (S[G_MODE] === 0 && S[G_TIMER] > 0) {
      const tp = S[G_RULE_TIMER];
      if (tp <= 0 || tp === 100) S[G_TIMER]--;
      else {
        S[G_TIMER_ACC] += tp;
        while (S[G_TIMER_ACC] >= 100 && S[G_TIMER] > 0) { S[G_TIMER]--; S[G_TIMER_ACC] -= 100; }
      }
    }
    S[G_FIGHT_T]++;
  }
  updateObjects(m);
  if (S[G_PENDING_BREAK] && !S[pOff(0) + P_HITSTOP] && !S[pOff(1) + P_HITSTOP]) doBreak(m);
}

function afterFrame(m) {
  const S = m.S, R = m.R;
  const ph = S[G_PHASE];
  if (ph === PH_FIGHT || ph === PH_SUPER) {
    const k0 = sideDown(m, 0), k1 = sideDown(m, 1);
    if (k0 || k1) {
      S[G_PHASE] = PH_KO; S[G_PHASE_T] = 0; S[G_SLOW_ACC] = 0;
      S[G_KO_BY] = k0 && k1 ? 2 : (k0 ? 1 : 0);
      S[G_FREEZE] = 0;
      for (let p = 0; p < 2; p++) if (S[pOff(p) + P_SUPER_MOVE]) endSuper(m, p);
    } else if (S[G_MODE] === 0 && S[G_TIMER] <= 0) {
      timeout(m);
    }
  } else if (ph === PH_KO) {
    if (m.tag) vanishPartners(m);
    let settled = S[G_PHASE_T] > R.koSlowFrames + KO_SETTLE;
    for (let p = 0; p < 2; p++) {
      const o = pOff(p);
      if (S[o + P_KO] && (S[o + P_AIR] || S[o + P_STATE] !== ST_KO)) settled = false;
    }
    if (S[G_PHASE_T] > R.koSlowFrames + 240) settled = true;
    if (settled) {
      const k0 = S[pOff(0) + P_KO], k1 = S[pOff(1) + P_KO];
      if (k0 && k1) S[G_ROUND_FLAGS] |= 4;
      roundOver(m, k0 && k1 ? -1 : (k0 ? 1 : 0));
    }
  } else if (ph === PH_ROUND_END) {
    if (S[G_PHASE_T] >= R.roundEndFrames) nextRoundOrMatch(m);
  }
}

function timeout(m) {
  const S = m.S;
  const o0 = pOff(0), o1 = pOff(1);
  // more health (as a share of max) wins: h0/max0 vs h1/max1 (tag: the team's health)
  let h0 = S[o0 + P_HEALTH], m0 = S[o0 + P_HEALTH_MAX], h1 = S[o1 + P_HEALTH], m1 = S[o1 + P_HEALTH_MAX];
  if (m.tag) { h0 += S[pOff(2) + P_HEALTH]; m0 += S[pOff(2) + P_HEALTH_MAX]; h1 += S[pOff(3) + P_HEALTH]; m1 += S[pOff(3) + P_HEALTH_MAX]; }
  const a = h0 * m1, b = h1 * m0;
  const w = a > b ? 0 : (b > a ? 1 : -1);
  emit(m, E.TIMEOUT, -1, w, 0, 0, 0, 0);
  emit(m, E.ANNOUNCE, -1, E.ANN_TIME, 0, 0, 0, 0);
  S[G_ROUND_FLAGS] |= 2;
  roundOver(m, w);
}

function roundOver(m, w) {
  const S = m.S;
  if (m.tag) vanishPartners(m);
  S[G_ROUND_WINNER] = w;
  let perfect = 0;
  if (w >= 0 && S[pOff(w) + P_DMG_ROUND] === 0) { perfect = 1; S[G_ROUND_FLAGS] |= 1; }
  if (w === 0) S[G_WINS0]++; else if (w === 1) S[G_WINS1]++;
  for (let p = 0; p < 2; p++) {
    const o = pOff(p);
    if (S[o + P_KO] || S[o + P_AIR]) continue;
    S[o + P_STATE] = (w === p) ? ST_WIN : (w < 0 ? ST_IDLE : ST_LOSE);
    S[o + P_STATE_T] = 0; S[o + P_MOVE] = -1; S[o + P_VX] = 0;
  }
  S[G_PHASE] = PH_ROUND_END; S[G_PHASE_T] = 0;
  S[G_SUPER_BY] = -1; S[G_FREEZE] = 0;
  emit(m, E.ROUND_END, -1, w, perfect, (S[G_ROUND_FLAGS] & 2) ? 1 : 0, (S[G_ROUND_FLAGS] & 4) ? 1 : 0, 0);
  if (w >= 0) {
    if (perfect) emit(m, E.ANNOUNCE, w, E.ANN_PERFECT, w, 0, 0, 0);
    emit(m, E.ANNOUNCE, w, E.ANN_WINS, w, 0, 0, 0);
  } else emit(m, E.ANNOUNCE, -1, E.ANN_DRAW, 0, 0, 0, 0);
}

// best of 3: first to winsNeeded; a draw round gives nobody the round; after maxRounds: more wins, then more damage
function nextRoundOrMatch(m) {
  const S = m.S, R = m.R;
  if (S[G_MODE] === 1) { S[G_WINS0] = 0; S[G_WINS1] = 0; S[G_ROUND] = 0; startRound(m); return; }
  let winner = -2;
  if (S[G_WINS0] >= R.winsNeeded) winner = 0;
  else if (S[G_WINS1] >= R.winsNeeded) winner = 1;
  else if (S[G_ROUND] >= R.maxRounds) {
    if (S[G_WINS0] !== S[G_WINS1]) winner = S[G_WINS0] > S[G_WINS1] ? 0 : 1;
    else winner = S[G_DEALT0] > S[G_DEALT1] ? 0 : (S[G_DEALT1] > S[G_DEALT0] ? 1 : -1);
  }
  if (winner !== -2) {
    S[G_MATCH_WINNER] = winner;
    S[G_PHASE] = PH_MATCH_END; S[G_PHASE_T] = 0;
    emit(m, E.MATCH_END, -1, winner, S[G_WINS0], S[G_WINS1], 0, 0);
    return;
  }
  startRound(m);
}

// ------------------------------------------------------------------------------------------- think
function think(m, p, live) {
  const S = m.S, R = m.R, o = pOff(p);
  S[o + P_STATE_T]++;
  if (S[o + P_PG_WHIFF] > 0) S[o + P_PG_WHIFF]--;
  if (S[o + P_THROW_IMMUNE] > 0) S[o + P_THROW_IMMUNE]--;
  if (S[o + P_BREAK_CD] > 0) S[o + P_BREAK_CD]--;
  if (S[o + P_LOCK_T] > 0) S[o + P_LOCK_T]--;
  if (S[o + P_COUNTER_T] > 0) S[o + P_COUNTER_T]--;
  if (S[o + P_PUNISH_T] > 0) S[o + P_PUNISH_T]--;
  if (S[o + P_PUNISHABLE] > 0) S[o + P_PUNISHABLE]--;
  if (S[o + P_AIRLOCK] > 0) S[o + P_AIRLOCK]--;
  if (S[o + P_SPLAT_T] > 0) S[o + P_SPLAT_T]--;
  if (S[o + P_KO]) { koThink(m, p); return; }
  // long combos end: past the combo time limit the defender recovers at once
  const longCombo = S[pOff(opp(p)) + P_COMBO_T] >= R.comboTimeLimit;
  const st = S[o + P_STATE];
  switch (st) {
    case ST_INTRO: case ST_WIN: case ST_LOSE: case ST_VOW:
      if (!live) return;
      setState(m, p, ST_IDLE);
      neutral(m, p, live);
      return;
    case ST_IDLE: case ST_WALK_F: case ST_WALK_B: case ST_CROUCH: case ST_GUARD: case ST_GUARD_CROUCH:
    case ST_PG_WHIFF:
      neutral(m, p, live);
      return;
    case ST_PREJUMP:
      if (S[o + P_STATE_T] >= m.F[p].prejump) startJump(m, p);
      return;
    case ST_JUMP:
      if (S[o + P_FLY]) flyControl(m, p);
      if (live && !S[o + P_HELPLESS]) tryBuffered(m, p, CTX_AIR);
      return;
    case ST_LAND:
      if (S[o + P_LAND_T] > 0) S[o + P_LAND_T]--;
      if (S[o + P_LAND_T] <= 0) { toNeutral(m, p); neutral(m, p, live); }
      return;
    case ST_DASH_F: case ST_DASH_B:
      if (S[o + P_DASH_T] > 0) S[o + P_DASH_T]--;
      if (live && st === ST_DASH_F && tryBuffered(m, p, CTX_DASH)) return;
      if (S[o + P_DASH_T] <= 0) { S[o + P_VX] = 0; toNeutral(m, p); neutral(m, p, live); }
      return;
    case ST_ATTACK:
      attackThink(m, p, live);
      return;
    case ST_THROWING:
      throwingThink(m, p);
      return;
    case ST_THROWN:
      thrownThink(m, p, live);
      return;
    case ST_BLOCK: case ST_BLOCK_CROUCH:
      if (S[o + P_BLOCKSTUN] > 0) { S[o + P_BLOCKSTUN]--; return; }
      toNeutral(m, p);
      neutral(m, p, live);
      return;
    case ST_HIT_HIGH: case ST_HIT_LOW: case ST_HIT_CROUCH:
      if (live && tryBreakaway(m, p)) return;
      if (S[o + P_HITSTUN] > 0 && !longCombo) { S[o + P_HITSTUN]--; return; }
      toNeutral(m, p);
      neutral(m, p, live);
      return;
    case ST_HIT_AIR:
      if (live && tryBreakaway(m, p)) return;
      if (S[o + P_HITSTUN] > 0) S[o + P_HITSTUN]--;
      return;
    case ST_CRUMPLE:
      if (live && tryBreakaway(m, p)) return;
      if (S[o + P_HITSTUN] > 0 && !longCombo) { S[o + P_HITSTUN]--; return; }
      knockdown(m, p, 0);
      return;
    case ST_WALL_SPLAT:
      if (live && S[o + P_STATE_T] > 10 && tryBreakaway(m, p)) return;
      if (S[o + P_HITSTUN] > 0) { S[o + P_HITSTUN]--; return; }
      slideFromWall(m, p);
      return;
    case ST_KNOCKDOWN: {
      const elapsed = S[o + P_STATE_T];
      if (live && !S[o + P_KD_HARD] && elapsed <= R.quickWindow && (S[o + P_PRESS] & ATTACKS) &&
        S[o + P_WAKE_OPT] === E.WAKE_NORMAL) {
        S[o + P_WAKE_OPT] = E.WAKE_QUICK;
        const left = R.quickGround - elapsed;
        if (left < S[o + P_KD_T]) S[o + P_KD_T] = left > 0 ? left : 0;
      }
      if (S[o + P_KD_T] > 0) S[o + P_KD_T]--;
      if (S[o + P_KD_T] <= 0) startWake(m, p);
      return;
    }
    case ST_BACK_ROLL:
      if (S[o + P_STATE_T] >= R.backRiseFrames) { S[o + P_VX] = 0; startWake(m, p); }
      return;
    case ST_WAKEUP:
      if (S[o + P_KD_T] > 0) S[o + P_KD_T]--;
      if (S[o + P_KD_T] <= 0) {
        toNeutral(m, p);
        S[o + P_THROW_IMMUNE] = R.throwImmuneWake;
        neutral(m, p, live);
      }
      return;
    case ST_THROW_TECH:
      if (S[o + P_LAND_T] > 0) S[o + P_LAND_T]--;
      if (S[o + P_LAND_T] <= 0) { toNeutral(m, p); neutral(m, p, live); }
      return;
    case ST_BREAKAWAY:
      if (S[o + P_STATE_T] >= R.baTotal) {
        if (S[o + P_AIR]) { setState(m, p, ST_JUMP); S[o + P_HELPLESS] = 0; S[o + P_GRAV] = jumpG(m, p); }
        else { toNeutral(m, p); neutral(m, p, live); }
      }
      return;
    default:
      return;
  }
}

function slideFromWall(m, p) {
  const S = m.S, o = pOff(p);
  setState(m, p, ST_HIT_AIR);
  S[o + P_VY] = 0; S[o + P_VX] = 0;
  if (S[o + P_KNOCK] === KN_NONE) S[o + P_KNOCK] = KN_DOWN;
  if (S[o + P_Y] > 0) S[o + P_AIR] = 1;
  else { S[o + P_AIR] = 0; knockdown(m, p, (S[o + P_COMBO_FLAGS] & CB_HARD) ? 1 : 0); }
}

function koThink(m, p) {
  const S = m.S, o = pOff(p);
  const st = S[o + P_STATE];
  if (st === ST_THROWN || st === ST_KO) return;
  if (st === ST_WALL_SPLAT) {
    if (S[o + P_HITSTUN] > 0) S[o + P_HITSTUN]--;
    else { setState(m, p, ST_HIT_AIR); S[o + P_AIR] = S[o + P_Y] > 0 ? 1 : 0; S[o + P_VY] = 0; S[o + P_VX] = 0; }
    return;
  }
  if (!S[o + P_AIR] && st !== ST_HIT_AIR) {
    if (S[o + P_SUPER_MOVE]) endSuper(m, p);
    setState(m, p, ST_KO);
    S[o + P_VX] = 0; S[o + P_MOVE] = -1;
  }
}

function setState(m, p, st) {
  const S = m.S, o = pOff(p);
  S[o + P_STATE] = st;
  S[o + P_STATE_T] = 0;
  // a clean hit, a throw or a KO ends flight: from there it is a normal juggle or fall
  if (S[o + P_FLY] && (st === ST_HIT_AIR || st === ST_HIT_HIGH || st === ST_HIT_LOW || st === ST_HIT_CROUCH ||
    st === ST_THROWN || st === ST_KO || st === ST_CRUMPLE || st === ST_WALL_SPLAT)) S[o + P_FLY] = 0;
}

// flight: no gravity, the stick moves the fighter 8 ways, it rises to the hover height and stays under the ceiling
function flyControl(m, p) {
  const S = m.S, o = pOff(p), F = m.F[p];
  const b = S[o + P_BITS];
  const sx = (b & B_RIGHT) ? 1 : ((b & B_LEFT) ? -1 : 0);
  S[o + P_VX] = ((sx * F.flySpeed * walkPct(m, p)) / 100) | 0;
  if (S[o + P_Y] < F.flyHover) S[o + P_VY] = F.flyHover - S[o + P_Y] < F.flyUp ? F.flyHover - S[o + P_Y] : F.flyUp;
  else S[o + P_VY] = (b & B_UP) ? F.flyUp : ((b & B_DOWN) ? 0 - F.flySpeed : 0);
  S[o + P_GRAV] = 0; S[o + P_HELPLESS] = 0; S[o + P_AIRLOCK] = 0; S[o + P_LAND_T] = 0;
  const ex = S[pOff(opp(p)) + P_X];
  if (ex !== S[o + P_X]) S[o + P_FACING] = ex > S[o + P_X] ? 1 : -1;
}

/** traits: start (on 1) or end (on 0) flight for p. Ending it gives back normal gravity: p falls and lands. */
function traitFly(m, p, on) {
  const S = m.S, o = pOff(p);
  if (on) {
    S[o + P_FLY] = 1;
    S[o + P_AIR] = 1;
    if (S[o + P_Y] <= 0) S[o + P_Y] = 1;
    S[o + P_GRAV] = 0; S[o + P_HELPLESS] = 0; S[o + P_AIRLOCK] = 0;
    const st = S[o + P_STATE];
    if (st !== ST_ATTACK && st !== ST_BLOCK && st !== ST_BLOCK_CROUCH) { S[o + P_MOVE] = -1; setState(m, p, ST_JUMP); }
    if (S[o + P_VY] < 0) S[o + P_VY] = 0;
  } else if (S[o + P_FLY]) {
    S[o + P_FLY] = 0;
    S[o + P_GRAV] = jumpG(m, p);
  }
  return 1;
}

// The fighter regains control (move over, stun over, landing over, wake-up over).
function toNeutral(m, p) {
  const S = m.S, o = pOff(p);
  const was = S[o + P_STATE];
  const wasStun = was === ST_BLOCK || was === ST_BLOCK_CROUCH || was === ST_HIT_HIGH || was === ST_HIT_LOW ||
    was === ST_HIT_CROUCH || was === ST_THROW_TECH || (was === ST_LAND && S[o + P_LAND_KIND] === 2);
  if (S[o + P_SUPER_MOVE]) endSuper(m, p);
  setState(m, p, ST_IDLE);
  S[o + P_MOVE] = -1;
  S[o + P_HITSTUN] = 0; S[o + P_BLOCKSTUN] = 0;
  S[o + P_HELPLESS] = 0;
  S[o + P_SUPER_ONLY] = 0;
  S[o + P_OBJ] = 0;
  S[o + P_GRAV] = jumpG(m, p);
  S[o + P_KNOCK] = KN_NONE;
  if (wasStun && S[o + P_THROW_IMMUNE] < m.R.throwImmuneStun) S[o + P_THROW_IMMUNE] = m.R.throwImmuneStun;
  endCombo(m, p);
  markFree(m, p);
}

// the combo on d is over
function endCombo(m, d) {
  const S = m.S, od = pOff(d), oa = pOff(opp(d));
  S[od + P_JUGGLE] = 0; S[od + P_JUGGLE_HITS] = 0; S[od + P_COMBO_FLAGS] = 0;
  S[oa + P_COMBO] = 0; S[oa + P_STARTER] = 100; S[oa + P_COMBO_T] = 0;
}

function markFree(m, p) {
  const S = m.S, o = pOff(p);
  if (S[o + P_ADV_FREE] < 0) S[o + P_ADV_FREE] = S[G_FRAME];
}

function endSuper(m, p) {
  const S = m.S, o = pOff(p);
  if (!S[o + P_SUPER_MOVE]) return;
  S[o + P_SUPER_MOVE] = 0;
  if (S[G_SUPER_BY] === p) S[G_SUPER_BY] = -1;
  emit(m, E.SUPER_END, p, S[o + P_MOVE], 0, 0, 0, 0);
}

// is the opponent attacking (before its last hit) or sending a projectile at p, within proximity range?
function opponentThreat(m, p) {
  const S = m.S, o = pOff(p), q = pOff(opp(p)), R = m.R;
  if ((S[G_RULE_FLAGS] & 1) || S[o + P_NO_GUARD]) return false;   // no guard (decree, P_NO_GUARD): no guard stance either
  const dx = S[q + P_X] - S[o + P_X];
  const adx = dx < 0 ? -dx : dx;
  if (S[q + P_STATE] === ST_ATTACK && adx <= R.proximityGuard + 10000) {
    const i = S[q + P_MOVE];
    if (i >= 0) {
      const mv = m.T[opp(p)].mv, mo = i * MV_SIZE;
      if (mv[mo + MV_HAS_HITS] && S[q + P_MOVE_T] <= mv[mo + MV_LAST_HIT_AT]) return true;
    }
  }
  for (let e = 0; e < N_ENTS; e++) {
    const eo = eOff(e);
    if (!S[eo + E_ACTIVE] || S[eo + E_OWNER] === p || S[eo + E_KIND] === 4) continue;   // a companion is no threat
    const ex = S[eo + E_X] - S[o + P_X];
    if ((ex < 0 ? -ex : ex) <= R.proximityGuard + 6000) return true;
  }
  return false;
}

function neutral(m, p, live) {
  const S = m.S, R = m.R, o = pOff(p), F = m.F[p];
  if (!live || p > 1 || (S[G_PHASE] !== PH_FIGHT && S[G_PHASE] !== PH_SUPER)) {
    const st = S[o + P_STATE];
    if (st !== ST_IDLE && st !== ST_WIN && st !== ST_LOSE) setState(m, p, ST_IDLE);
    S[o + P_VX] = 0; S[o + P_GUARDING] = 0;
    return;
  }
  const bits = S[o + P_BITS], facing = S[o + P_FACING];
  const dir = dirOf(bits, facing);
  S[o + P_GUARDING] = 0;
  // stuck after a Perfect Guard attempt (still guards the stance it was pressed in)
  if (S[o + P_PG_WHIFF] > 0) {
    const want = S[o + P_PG_PENDING] ? (S[o + P_PG_CROUCH] ? ST_GUARD_CROUCH : ST_GUARD) : ST_PG_WHIFF;
    if (S[o + P_STATE] !== want) setState(m, p, want);
    S[o + P_VX] = 0;
    S[o + P_GUARDING] = S[o + P_PG_CROUCH] ? 2 : 1;
    if (!S[o + P_PG_PENDING]) S[o + P_PUNISHABLE] = 1;
    return;
  }
  if (S[o + P_STATE] === ST_PG_WHIFF) setState(m, p, ST_IDLE);
  if (S[o + P_LOCK_T] > 0) { S[o + P_VX] = 0; return; }
  if (tryBuffered(m, p, CTX_GROUND)) return;
  const ng = (S[G_RULE_FLAGS] & 1) !== 0 || S[o + P_NO_GUARD] !== 0;   // no guard (decree, P_NO_GUARD): Guard does nothing
  const g = (bits & B_G) !== 0 && !ng;
  const back = (BACKSET & (1 << dir)) !== 0;
  if (UPSET & (1 << dir)) {
    setState(m, p, ST_PREJUMP);
    S[o + P_VX] = 0;
    S[o + P_JUMP_DIR] = dir;
    return;
  }
  // a dash percent of 0 (dashPercent): no dash, the double tap is ignored
  if (dir === 6 && doubleTap(S, p, facing, 1 << 6, 12)) { const dp = dashPct(m, p); if (dp > 0) { startDash(m, p, 1, dp); return; } }
  if (dir === 4 && doubleTap(S, p, facing, 1 << 4, 12)) { const dp = dashPct(m, p); if (dp > 0) { startDash(m, p, -1, dp); return; } }
  let st;
  if (DOWNSET & (1 << dir)) {
    st = (g || (back && opponentThreat(m, p))) ? ST_GUARD_CROUCH : ST_CROUCH;
    if ((g || back) && !ng) S[o + P_GUARDING] = 2;
    S[o + P_VX] = 0;
  } else if (g) {
    st = ST_GUARD; S[o + P_VX] = 0; S[o + P_GUARDING] = 1;
  } else if (dir === 6) {
    st = ST_WALK_F; S[o + P_VX] = (((F.walkF * walkPct(m, p)) / 100) | 0) * facing;
    if (++S[o + P_WALK_T] >= R.walkMeterEvery) { S[o + P_WALK_T] = 0; gainMeter(m, p, R.walkMeterGain); }
  } else if (dir === 4) {
    if (!ng) S[o + P_GUARDING] = 1;
    if (opponentThreat(m, p)) { st = ST_GUARD; S[o + P_VX] = 0; } else { st = ST_WALK_B; S[o + P_VX] = (0 - (((F.walkB * walkPct(m, p)) / 100) | 0)) * facing; }
  } else {
    st = ST_IDLE; S[o + P_VX] = 0;
  }
  if (S[o + P_STATE] !== st) setState(m, p, st);
}

function startJump(m, p) {
  const S = m.S, o = pOff(p), F = m.F[p];
  const dir = dirOf(S[o + P_BITS], S[o + P_FACING]);
  const jd = (UPSET & (1 << dir)) ? dir : S[o + P_JUMP_DIR];
  const fx = jd === 9 ? 1 : (jd === 7 ? -1 : 0);
  setState(m, p, ST_JUMP);
  S[o + P_AIR] = 1;
  S[o + P_VY] = S[G_RULE_JUMPVY] > 0 ? ((F.jumpVy * S[G_RULE_JUMPVY]) / 100) | 0 : F.jumpVy;
  S[o + P_VX] = fx > 0 ? F.jumpF * S[o + P_FACING] : (fx < 0 ? -F.jumpB * S[o + P_FACING] : 0);
  const jp = jumpPct(m, p);
  if (jp !== 100) S[o + P_VX] = ((S[o + P_VX] * jp) / 100) | 0;
  const tg = m.traits[p];
  S[o + P_GRAV] = jumpG(m, p);
  S[o + P_HELPLESS] = 0;
  S[o + P_LAND_T] = 0;
  S[o + P_JUMP_DIR] = jd;
  emit(m, E.JUMP, p, fx, 0, 0, 0, 0);
}

// walk and dash speed percent: both traits may change it (own speed, or slowing the opponent)
function walkPct(m, p) {
  let v = 100;
  const t0 = m.traits[0], t1 = m.traits[1];
  if (t0.walkPercent) v = ((v * t0.walkPercent(m, 0, p)) / 100) | 0;
  if (t1.walkPercent) v = ((v * t1.walkPercent(m, 1, p)) / 100) | 0;
  return v;
}

// a dash's speed (so its distance) percent: each trait's dashPercent(m, self, p), or its walkPercent if it has none
function dashPct(m, p) {
  let v = 100;
  for (let s = 0; s < 2; s++) {
    const t = m.traits[s];
    if (t.dashPercent) v = ((v * t.dashPercent(m, s, p)) / 100) | 0;
    else if (t.walkPercent) v = ((v * t.walkPercent(m, s, p)) / 100) | 0;
  }
  return v;
}

// jump gravity: the fighter's own, its trait's gravityPercent, and a decree's gravity
function jumpG(m, p) {
  const F = m.F[p], tg = p < 2 ? m.traits[p] : NOHOOKS;
  let g = tg.gravityPercent ? ((F.jumpG * tg.gravityPercent(m, p, p)) / 100) | 0 : F.jumpG;
  if (m.S[G_RULE_GRAV] > 0) g = ((g * m.S[G_RULE_GRAV]) / 100) | 0;
  return g;
}
// a jump's horizontal speed percent: both traits may change it (as walkPct)
function jumpPct(m, p) {
  let v = 100;
  const t0 = m.traits[0], t1 = m.traits[1];
  if (t0.jumpPercent) v = ((v * t0.jumpPercent(m, 0, p)) / 100) | 0;
  if (t1.jumpPercent) v = ((v * t1.jumpPercent(m, 1, p)) / 100) | 0;
  return v;
}

function startDash(m, p, d, dp) {
  const S = m.S, o = pOff(p), F = m.F[p];
  setState(m, p, d > 0 ? ST_DASH_F : ST_DASH_B);
  const frames = d > 0 ? F.dashF : F.dashB;
  const dist = d > 0 ? F.dashFDist : F.dashBDist;
  S[o + P_DASH_T] = frames;
  S[o + P_VX] = ((((dist / frames) | 0) * dp) / 100 | 0) * d * S[o + P_FACING];
  emit(m, E.DASH, p, d, 0, 0, 0, 0);
}

function startWake(m, p) {
  const S = m.S, R = m.R, o = pOff(p);
  setState(m, p, ST_WAKEUP);
  S[o + P_KD_T] = S[o + P_KD_HARD] ? R.kdHardWake : R.kdDownWake;
  emit(m, E.WAKEUP, p, S[o + P_WAKE_OPT], 0, 0, 0, 0);
}

function knockdown(m, p, hard) {
  const S = m.S, R = m.R, o = pOff(p);
  const fall = 0 - S[o + P_VY];
  S[o + P_AIR] = 0; S[o + P_Y] = 0; S[o + P_VY] = 0; S[o + P_VX] = 0;
  S[o + P_MOVE] = -1;
  S[o + P_PUSH_TOTAL] = 0; S[o + P_PUSH_K] = 0; S[o + P_PUSH_N] = 0;
  if (S[o + P_COMBO_FLAGS] & CB_HARD) hard = 1;
  S[o + P_KD_HARD] = hard ? 1 : 0;
  S[o + P_WAKE_OPT] = E.WAKE_NORMAL;
  emit(m, E.KNOCKDOWN, p, hard ? 1 : 0, (fall / 100) | 0, 0, 0, 0);
  floorCrackOnLanding(m, p, hard);
  if (S[o + P_KO]) { setState(m, p, ST_KO); return; }
  endCombo(m, p);
  const dir = dirOf(S[o + P_BITS], S[o + P_FACING]);
  if (!hard && (BACKSET & (1 << dir)) && dir !== 1) {
    setState(m, p, ST_BACK_ROLL);
    S[o + P_WAKE_OPT] = E.WAKE_BACK;
    S[o + P_VX] = 0 - ((R.backRiseDist / R.backRiseFrames) | 0) * S[o + P_FACING];
    return;
  }
  setState(m, p, ST_KNOCKDOWN);
  S[o + P_KD_T] = hard ? R.kdHardGround : R.kdDownGround;
  if (DOWNSET & (1 << dir)) { S[o + P_KD_T] += R.delayFrames; S[o + P_WAKE_OPT] = E.WAKE_DELAY; }
}

// ------------------------------------------------------------------------------------------- moves
function tryBuffered(m, p, ctx) {
  const i = resolve(m, p, ctx);
  if (i < 0) return false;
  startMove(m, p, i, ctx === CTX_CANCEL ? 1 : 0);
  return true;
}

// pick the move the buffered press makes in this context, or -1
function resolve(m, p, ctx) {
  const S = m.S, R = m.R, o = pOff(p);
  const btn = S[o + P_BUF_BTN];
  if (!btn || (btn & BUF_USED)) return -1;
  const T = m.T[p], mv = T.mv, order = T.order;
  const age = S[o + P_BUF_AGE], mot = S[o + P_BUF_MOT], dir = S[o + P_BUF_DIR];
  // stage objects: Interact (Interact + Throw is the throw)
  if ((btn & B_I) && !(btn & B_X) && ctx === CTX_GROUND) {
    const a = objectAction(m, p, dir);
    if (a >= 0) return a;
  }
  if (ctx === CTX_CANCEL) {
    const cur = S[o + P_MOVE];
    if (cur < 0) return -1;
    const co = cur * MV_SIZE;
    let cf = mv[co + MV_CANCEL];
    if (S[o + P_SUPER_ONLY]) cf &= CF_SUPER;
    // a ground move that rose (623) still cancels into ground moves: it counts as grounded here
    const air = S[o + P_AIR] && mv[co + MV_AIRMOVE] ? 1 : 0;
    // a motion input wins over a chain (f5L then 236L is the special), a chain wins over a plain-button cancel
    if (cf & (CF_SPECIAL | CF_SUPER | CF_TRAIT | CF_THROW)) {
      const j = cancelInto(m, p, cf, cur, air, btn, mot, dir, 1);
      if (j >= 0) return j;
    }
    if (cf & CF_CHAIN) {
      const c0 = mv[co + MV_CHAIN0], nc = mv[co + MV_NCHAIN];
      let best = -1, bestPrio = -1;
      for (let k = 0; k < nc; k++) {
        const c = T.chains[c0 + k];
        if (R.chainOnce && chainUsed(S, o, c)) continue;
        const cair = (mv[c * MV_SIZE + MV_FROM] & FROM_AIR) !== 0;
        if (cair !== (air === 1)) continue;
        const pr = mv[c * MV_SIZE + MV_PRIO];
        if (pr > bestPrio && matches(mv, c, btn, mot, dir) && conditions(m, p, c)) { best = c; bestPrio = pr; }
      }
      if (best >= 0) return best;
    }
    if (cf & (CF_SPECIAL | CF_SUPER | CF_TRAIT | CF_THROW)) return cancelInto(m, p, cf, cur, air, btn, mot, dir, 0);
    return -1;
  }
  for (let k = 0; k < order.length; k++) {
    const i = order[k];
    const io = i * MV_SIZE;
    if (mv[io + MV_CHAIN_ONLY]) continue;
    const fm = mv[io + MV_FROM], kind = mv[io + MV_KIND];
    if (ctx === CTX_GROUND) { if (!(fm & FROM_STAND)) continue; }
    else if (ctx === CTX_AIR) { if (!(fm & FROM_AIR) || S[o + P_AIRLOCK] > 0) continue; }
    else if (!(fm & FROM_DASH) && !((fm & FROM_STAND) && kind !== KIND_NORMAL && kind !== KIND_COMMAND)) continue;
    if ((kind === KIND_NORMAL || kind === KIND_COMMAND || kind === KIND_AIR) && age > R.linkWindow) continue;
    if (matches(mv, i, btn, mot, dir) && conditions(m, p, i)) return i;
  }
  return -1;
}

// special / super / trait / throw cancels allowed by cf; withMotion 1: only moves with a motion, 0: only without
function cancelInto(m, p, cf, cur, air, btn, mot, dir, withMotion) {
  const mv = m.T[p].mv, order = m.T[p].order;
  for (let k = 0; k < order.length; k++) {
    const i = order[k];
    const io = i * MV_SIZE;
    if ((mv[io + MV_MOTION] !== 0 ? 1 : 0) !== withMotion) continue;
    const kind = mv[io + MV_KIND];
    let ok = false;
    if ((kind === KIND_SPECIAL || kind === KIND_OATH) && (cf & CF_SPECIAL)) ok = true;
    else if (kind === KIND_SUPER && (cf & CF_SUPER)) ok = true;
    else if (kind === KIND_TRAIT && (cf & CF_TRAIT)) ok = true;
    else if (kind === KIND_THROW && (cf & CF_THROW)) ok = true;
    if (!ok || mv[io + MV_CHAIN_ONLY] || i === cur) continue;
    if (air ? !(mv[io + MV_FROM] & FROM_AIR) : !(mv[io + MV_FROM] & FROM_STAND)) continue;
    if (matches(mv, i, btn, mot, dir) && conditions(m, p, i)) return i;
  }
  return -1;
}

function chainUsed(S, o, c) {
  if (c < 32) return (S[o + P_CHAIN0] >>> c) & 1;
  if (c < 64) return (S[o + P_CHAIN1] >>> (c - 32)) & 1;
  return 0;
}

function matches(mv, i, btn, mot, dir) {
  const io = i * MV_SIZE;
  const need = mv[io + MV_BTN];
  if (!need) return false;
  if (mv[io + MV_PAIR]) {
    // Oath versions take any two attack buttons
    const a = btn & ATTACKS;
    if ((a & 1) + ((a >> 1) & 1) + ((a >> 2) & 1) < 2) return false;
    if ((need & ~ATTACKS) & ~btn) return false;
  } else if ((need & btn) !== need) return false;
  const mo = mv[io + MV_MOTION];
  if (mo) return ((mot >>> mo) & 1) === 1;
  return ((mv[io + MV_DIRS] >>> dir) & 1) === 1;
}

function conditions(m, p, i) {
  const S = m.S, o = pOff(p), mv = m.T[p].mv, io = i * MV_SIZE;
  const kd = mv[io + MV_KIND];
  if (S[G_RULE_KINDS] && ((S[G_RULE_KINDS] >>> kd) & 1)) return false;   // decree: these kinds can't start
  if (kd === KIND_SUPER && S[G_RULE_SUPERLOCK] > 0) {
    const b = S[G_DECREE_BY];
    if (b >= 0 && (b & 1) !== (p & 1)) {
      const ob = pOff(b);
      if (S[ob + P_HEALTH] * 100 >= S[G_RULE_SUPERLOCK] * S[ob + P_HEALTH_MAX]) return false;
    }
  }
  const cost = mv[io + MV_COST];
  if (cost > 0 && !S[G_OPT_INF_METER] && S[o + P_METER] < cost) return false;
  const close = mv[io + MV_CLOSE];
  if (close > 0) {
    const dx = S[pOff(opp(p)) + P_X] - S[o + P_X];
    if ((dx < 0 ? -dx : dx) > close) return false;
  }
  const rv = mv[io + MV_REQ_VAR];
  if (rv >= 0 && (S[o + P_TRAIT + rv] < mv[io + MV_REQ_MIN] || S[o + P_TRAIT + rv] > mv[io + MV_REQ_MAX])) return false;
  const tr = p < 2 ? m.traits[p] : NOHOOKS;
  if (tr.canStart && !tr.canStart(m, p, i)) return false;
  // one projectile at a time per fighter (data `max`); supers are exempt, so a special's projectile can be super cancelled
  if (mv[io + MV_PROJ] && mv[io + MV_KIND] !== KIND_INTERACT && mv[io + MV_KIND] !== KIND_SUPER &&
    countProjectiles(m, p) >= mv[io + MV_P_MAX]) return false;
  return true;
}

function countProjectiles(m, p) {
  const S = m.S;
  let n = 0;
  for (let e = 0; e < N_ENTS; e++) {
    const eo = eOff(e);
    if (S[eo + E_ACTIVE] && S[eo + E_OWNER] === p && S[eo + E_KIND] === 1 && !(S[eo + E_FLAGS] & 20)) n++;
  }
  return n;
}

function startMove(m, p, i, isCancel) {
  const S = m.S, R = m.R, o = pOff(p), mv = m.T[p].mv, io = i * MV_SIZE;
  if (S[o + P_SUPER_MOVE]) endSuper(m, p);
  const kind = mv[io + MV_KIND];
  setState(m, p, ST_ATTACK);
  S[o + P_MOVE] = i;
  S[o + P_MOVE_T] = 1;
  S[o + P_MOVE_F0] = S[G_FRAME];
  S[o + P_PCXL] = 0;
  S[o + P_MOVE_LEN] = mv[io + MV_TOTAL];
  S[o + P_CONTACT] = 0;
  S[o + P_HITMASK] = 0;
  S[o + P_CANCEL_OK] = 0;
  S[o + P_SPAWNED] = 0;
  S[o + P_WHIFFED] = 0;
  S[o + P_ARMOR] = 0;
  S[o + P_ARMOR_SEG] = 0;
  S[o + P_FROM_CANCEL] = isCancel;
  S[o + P_HELPLESS] = 0;
  S[o + P_GUARDING] = 0;
  S[o + P_PG_WHIFF] = 0;
  S[o + P_PG_PENDING] = 0;
  S[o + P_CTR_T] = 0;
  S[o + P_FEINTED] = 0;
  if (!isCancel) { S[o + P_CHAIN0] = 0; S[o + P_CHAIN1] = 0; S[o + P_SUPER_ONLY] = 0; }
  if (i < 32) S[o + P_CHAIN0] |= 1 << i; else if (i < 64) S[o + P_CHAIN1] |= 1 << (i - 32);
  S[o + P_BUF_BTN] |= BUF_USED;
  const cost = mv[io + MV_COST];
  if (cost > 0 && !S[G_OPT_INF_METER]) S[o + P_METER] -= cost;
  const rv = mv[io + MV_REQ_VAR];
  if (rv >= 0 && mv[io + MV_REQ_SPEND]) S[o + P_TRAIT + rv] -= mv[io + MV_REQ_SPEND];
  if (!S[o + P_AIR]) S[o + P_VX] = 0;
  else if (S[o + P_FLY]) S[o + P_VY] = 0;
  S[o + P_LAST_STARTUP] = mv[io + MV_STARTUP];
  S[o + P_LAST_MOVE] = i;
  if (S[o + P_REPEAT_MOVE] === i + 1) { if (S[o + P_REPEAT_N] < 1000) S[o + P_REPEAT_N]++; }
  else { S[o + P_REPEAT_MOVE] = i + 1; S[o + P_REPEAT_N] = 1; }
  if (kind === KIND_SPECIAL || kind === KIND_OATH) gainMeter(m, p, R.whiffSpecialMeter);
  if (kind === KIND_INTERACT) startObjectAction(m, p, i);
  emit(m, E.MOVE_START, p, i, mv[io + MV_STR], kind, isCancel, cost > 0 ? 1 : 0);
  if (kind === KIND_SUPER) {
    S[o + P_SUPER_MOVE] = 1;
    S[G_SUPER_BY] = p;
    S[G_FREEZE] = R.superFlash;
    S[G_FREEZE_KIND] = 1;
    S[G_PHASE] = PH_SUPER;
    emit(m, E.SUPER_FLASH, p, i, R.superFlash, 0, 0, 0);
  }
  const t = p < 2 ? m.traits[p] : NOHOOKS;
  if (t.onMoveStart) t.onMoveStart(m, p, i);
  const tf = p < 2 ? m.traits[opp(p)] : NOHOOKS;
  if (tf.onOpponentMoveStart) tf.onOpponentMoveStart(m, opp(p), p, i);
}

// a held move (or one whose resource ran out) skips to its recovery
function endHold(m, p) {
  const S = m.S, o = pOff(p);
  if (S[o + P_STATE] !== ST_ATTACK) return;
  const mv = m.T[p].mv, io = S[o + P_MOVE] * MV_SIZE;
  const endActive = mv[io + MV_STARTUP] + mv[io + MV_ACTIVE];
  if (S[o + P_MOVE_T] <= endActive) S[o + P_MOVE_T] = endActive;
}

function attackThink(m, p, live) {
  const S = m.S, R = m.R, o = pOff(p);
  const i = S[o + P_MOVE];
  const mv = m.T[p].mv, io = i * MV_SIZE;
  let t = ++S[o + P_MOVE_T];
  const st = mv[io + MV_STARTUP], ac = mv[io + MV_ACTIVE];
  // counter stance: the answer comes `delay` frames after the catch
  if (S[o + P_CTR_T] > 0 && --S[o + P_CTR_T] === 0) { startMove(m, p, mv[io + MV_CTR_HIT], 1); return; }
  // feint: T on the feint frames stops the move (no hits, no projectile) with a short recovery
  if (live && mv[io + MV_FEINT0] > 0 && t >= mv[io + MV_FEINT0] && t <= mv[io + MV_FEINT1] && (S[o + P_PRESS] & B_T)) {
    const rest = m.F[p].feintRecovery;
    S[o + P_MOVE_LEN] = t + rest;
    S[o + P_HITMASK] = -1; S[o + P_SPAWNED] = 1; S[o + P_WHIFFED] = 1;
    S[o + P_CONTACT] = 0; S[o + P_ARMOR] = 0;
    if (!S[o + P_AIR]) S[o + P_VX] = 0;
    S[o + P_PRESS] &= ~B_T;
    S[o + P_BUF_BTN] |= BUF_USED;
    S[o + P_FEINTED] = 1;
    emit(m, E.FEINT, p, i, t, 0, 0, 0);
    return;
  }
  // pair upgrade: the second button of a pair arrives a frame or two after the first started a move
  if (live && t <= R.pairWindow + 1 && !S[o + P_FROM_CANCEL] && !mv[io + MV_PAIR] && S[o + P_BUF_AGE] === 0 &&
    !(S[o + P_BUF_BTN] & BUF_USED) && mv[io + MV_KIND] !== KIND_SUPER) {
    // the first move's meter cost and trait-var spend are given back while the upgrade is judged (the pair's
    // own requirements see the resources as they were before the first press), and taken again if it fails
    const cost = !S[G_OPT_INF_METER] ? mv[io + MV_COST] : 0, rv = mv[io + MV_REQ_VAR], sp = rv >= 0 ? mv[io + MV_REQ_SPEND] : 0;
    S[o + P_METER] += cost; if (sp) S[o + P_TRAIT + rv] += sp;
    const j = resolve(m, p, S[o + P_AIR] ? CTX_AIR : CTX_GROUND);
    if (j >= 0 && j !== i && mv[j * MV_SIZE + MV_PAIR]) {
      startMove(m, p, j, 0);
      return;
    }
    S[o + P_METER] -= cost; if (sp) S[o + P_TRAIT + rv] -= sp;
  }
  // hold moves: active frames continue only while the button is held
  if (mv[io + MV_HOLD] && t > st && t <= st + ac && !(S[o + P_BITS] & mv[io + MV_BTN])) {
    t = st + ac + 1; S[o + P_MOVE_T] = t;
  }
  // "until land": stay on the last active frame while airborne
  if (mv[io + MV_UNTIL_LAND] && t > st + ac && S[o + P_AIR]) { t = st + ac; S[o + P_MOVE_T] = t; }
  loadArmor(m, p, i, t);
  // cancels (from contact until a little after the active frames)
  const c = S[o + P_CONTACT];
  if (S[o + P_PCXL] > 0) S[o + P_PCXL]--;
  if (live && cancelOpen(m, p)) {
    S[o + P_CANCEL_OK] = 1;
    if (tryBuffered(m, p, CTX_CANCEL)) return;
    if ((mv[io + MV_CANCEL] & CF_JUMP) && c !== 3 && !S[o + P_AIR] && (UPSET & (1 << dirOf(S[o + P_BITS], S[o + P_FACING])))) {
      S[o + P_MOVE] = -1;
      setState(m, p, ST_PREJUMP);
      S[o + P_JUMP_DIR] = dirOf(S[o + P_BITS], S[o + P_FACING]);
      return;
    }
  } else S[o + P_CANCEL_OK] = 0;
  if (mv[io + MV_PROJ] && !S[o + P_SPAWNED] && t >= mv[io + MV_P_SPAWN]) { S[o + P_SPAWNED] = 1; spawnProjectiles(m, p, i); }
  if (!S[o + P_WHIFFED] && mv[io + MV_NHIT] > 0 && t === mv[io + MV_LAST_HIT_AT] + 1 && !c) {
    S[o + P_WHIFFED] = 1;
    emit(m, E.WHIFF, p, i, mv[io + MV_STR], 0, 0, 0);
  }
  if (t > S[o + P_MOVE_LEN]) endMove(m, p, live);
}

// can the current move be cancelled right now (also true during hit stop, when a cancel can be entered)
function cancelOpen(m, p) {
  const S = m.S, o = pOff(p);
  if (S[o + P_STATE] !== ST_ATTACK) return false;
  const c = S[o + P_CONTACT];
  if (!c || (c === 3 && !S[o + P_SUPER_ONLY])) return false;
  const i = S[o + P_MOVE];
  const mv = m.T[p].mv, io = i * MV_SIZE;
  if (S[o + P_PCXL] > 0) return true;
  return S[o + P_MOVE_T] <= mv[io + MV_STARTUP] + mv[io + MV_ACTIVE] + m.R.cancelGrace + 1;
}

function whiffCheck(m, p) {
  const S = m.S, o = pOff(p);
  const i = S[o + P_MOVE];
  if (i < 0 || S[o + P_WHIFFED] || S[o + P_CONTACT]) return;
  const mv = m.T[p].mv, io = i * MV_SIZE;
  if (mv[io + MV_NHIT] <= 0) return;
  S[o + P_WHIFFED] = 1;
  emit(m, E.WHIFF, p, i, mv[io + MV_STR], 0, 0, 0);
}

function endMove(m, p, live) {
  const S = m.S, o = pOff(p), F = m.F[p];
  const i = S[o + P_MOVE];
  const mv = m.T[p].mv, io = i * MV_SIZE;
  whiffCheck(m, p);
  if (S[o + P_SUPER_MOVE]) endSuper(m, p);
  if (mv[io + MV_EXIT_AIR]) {
    // springboard: thrown into a normal jump
    S[o + P_MOVE] = -1;
    setState(m, p, ST_JUMP);
    S[o + P_AIR] = 1;
    if (S[o + P_Y] <= 0) S[o + P_Y] = 1;
    S[o + P_VX] = mv[io + MV_EXIT_VX] * S[o + P_FACING];
    S[o + P_VY] = mv[io + MV_EXIT_VY];
    S[o + P_GRAV] = jumpG(m, p);
    S[o + P_AIRLOCK] = mv[io + MV_AIRLOCK];
    S[o + P_OBJ] = 0;
    S[o + P_HELPLESS] = 0;
    return;
  }
  if (S[o + P_AIR]) {
    // one air action per jump; the move's landing recovery waits for the ground (in flight: fly on)
    S[o + P_LAND_T] = S[o + P_FLY] ? 0 : mv[io + MV_LANDREC];
    S[o + P_MOVE] = -1;
    setState(m, p, ST_JUMP);
    S[o + P_HELPLESS] = S[o + P_FLY] ? 0 : 1;
    S[o + P_GRAV] = S[o + P_FLY] ? 0 : jumpG(m, p);
    S[o + P_OBJ] = 0;
    return;
  }
  toNeutral(m, p);
  neutral(m, p, live);
}

function loadArmor(m, p, i, t) {
  const S = m.S, o = pOff(p), T = m.T[p], mv = T.mv, io = i * MV_SIZE;
  const n = mv[io + MV_NASEG], s0 = mv[io + MV_ASEG0];
  for (let k = 0; k < n; k++) {
    const so = (s0 + k) * 4;
    if (t >= T.segs[so] && t <= T.segs[so + 1]) {
      if (S[o + P_ARMOR_SEG] !== k + 1) { S[o + P_ARMOR_SEG] = k + 1; S[o + P_ARMOR] = T.segs[so + 2]; }
      return;
    }
  }
  S[o + P_ARMOR] = 0;
}

// ------------------------------------------------------------------------------------------- throws
function thrownThink(m, p, live) {
  const S = m.S, o = pOff(p);
  const a = S[o + P_THROW_BY];
  if (a < 0) { toNeutral(m, p); return; }
  S[o + P_THROW_T]++;
  const oa = pOff(a);
  const mv = m.T[a].mv, io = S[oa + P_THROW_MOVE] * MV_SIZE;
  const esc = S[o + P_THROW_NOESC] ? 0 : mv[io + MV_ESCAPE];
  // a fresh Throw press (made after the grab, hitstop included) within the window escapes
  if (live && esc > 0 && S[o + P_THROW_T] <= esc && (S[o + P_BUF_BTN] & B_X) && !(S[o + P_BUF_BTN] & BUF_USED)) {
    S[o + P_BUF_BTN] |= BUF_USED;
    throwEscape(m, a, p);
  }
}

function throwingThink(m, a) {
  const S = m.S, R = m.R, oa = pOff(a), d = opp(a), od = pOff(d);
  const T = m.T[a], mv = T.mv, i = S[oa + P_THROW_MOVE], io = i * MV_SIZE;
  const t = ++S[oa + P_THROW_T];
  S[oa + P_MOVE_T]++;
  if (S[od + P_STATE] !== ST_THROWN) { toNeutral(m, a); return; }
  if (mv[io + MV_CARRY] && t < (mv[io + MV_THROW_DMG_AT] >> 1)) S[oa + P_X] += 600 * S[oa + P_FACING];
  holdVictim(m, a);
  if (t === mv[io + MV_THROW_DMG_AT]) {
    const h = mv[io + MV_HIT0];
    let dmg = mv[io + MV_NHIT] > 0 ? T.hits[h * HT_SIZE + HT_DMG] : 1000;
    let bonus = 0;
    if (mv[io + MV_SPENDS] && m.traits[a].throwBonus) bonus = m.traits[a].throwBonus(m, a, i);
    dmg = (dmg * (100 + bonus) / 100) | 0;
    dmg = scaleDamage(m, a, dmg, KIND_THROW, 2, 0, 0);
    S[od + P_COMBO_FLAGS] |= CB_THROWN;
    dealDamage(m, a, d, dmg);
    S[oa + P_COMBO]++;
    S[oa + P_COMBO_DMG] += dmg;
    if (S[oa + P_STARTER] > R.throwScaledStart) S[oa + P_STARTER] = R.throwScaledStart;
    const str = mv[io + MV_NHIT] > 0 ? T.hits[h * HT_SIZE + HT_STR] : 2;
    S[oa + P_HITSTOP] = R.hitstopThrow; S[od + P_HITSTOP] = R.hitstopThrow;
    emit(m, E.HIT, a, dmg, str, FLAG_THROW | FLAG_KNOCKDOWN | (S[od + P_KO] ? FLAG_KO : 0), (S[od + P_X] / 100) | 0, 100, 0);
    addCracks(m, d, str);
    if (S[od + P_KO]) koEvent(m, d, a, 0);
  }
  if (t >= mv[io + MV_THROW_FRAMES]) {
    // release: velocities in the thrower's facing; back throws put the victim behind first
    const h = mv[io + MV_HIT0];
    const knock = mv[io + MV_NHIT] > 0 ? T.hits[h * HT_SIZE + HT_KNOCK] : KN_DOWN;
    const f = S[oa + P_FACING];
    if (mv[io + MV_BACKTHROW]) S[od + P_X] = S[oa + P_X] - f * (pushHalf(m, a) + pushHalf(m, d));
    setState(m, d, ST_HIT_AIR);
    S[od + P_AIR] = 1;
    S[od + P_Y] = 100;
    S[od + P_VX] = mv[io + MV_REL_VX] * f;
    S[od + P_VY] = mv[io + MV_REL_VY] > 0 ? mv[io + MV_REL_VY] : R.fallVy;
    S[od + P_GRAV] = R.hitGravity;
    S[od + P_HITSTUN] = 20;
    S[od + P_KNOCK] = (knock === KN_HARD || knock === KN_BOUNCE) ? knock : KN_DOWN;
    if (knock === KN_HARD) S[od + P_COMBO_FLAGS] |= CB_HARD;
    if (knock === KN_WALLSPLAT) S[od + P_SPLAT_T] = R.splatWindow;
    S[od + P_THROW_BY] = -1;
    const keepCombo = S[oa + P_COMBO], keepDmg = S[oa + P_COMBO_DMG], keepStart = S[oa + P_STARTER];
    S[oa + P_STATE] = ST_ATTACK;
    toNeutral(m, a);
    // the thrower may juggle off the release: the combo continues
    S[oa + P_COMBO] = keepCombo; S[oa + P_COMBO_DMG] = keepDmg; S[oa + P_STARTER] = keepStart;
  }
}

function holdVictim(m, a) {
  const S = m.S, oa = pOff(a), od = pOff(opp(a));
  S[od + P_X] = S[oa + P_X] + S[oa + P_FACING] * (pushHalf(m, a) + pushHalf(m, opp(a)));
  S[od + P_Y] = 0; S[od + P_VX] = 0; S[od + P_VY] = 0; S[od + P_AIR] = 0;
}

function throwEscape(m, a, d) {
  const S = m.S, R = m.R, oa = pOff(a), od = pOff(d);
  emit(m, E.THROW_ESCAPE, d, a, 0, 0, 0, 0);
  for (let p = 0; p < 2; p++) {
    const o = pOff(p);
    setState(m, p, ST_THROW_TECH);
    S[o + P_LAND_T] = R.throwEscapeRec;
    S[o + P_MOVE] = -1;
    S[o + P_HITSTOP] = R.throwEscapeStop;
    S[o + P_THROW_BY] = -1;
    S[o + P_AIR] = 0; S[o + P_Y] = 0; S[o + P_VY] = 0; S[o + P_VX] = 0;
  }
  const half = R.throwEscapePush >> 1;
  const dir = S[od + P_X] >= S[oa + P_X] ? 1 : -1;
  startPush(m, d, half * dir, 0);
  startPush(m, a, -half * dir, 0);
  gainMeter(m, d, R.throwEscapeMeter);
}

function throwConnect(m, a, d, i) {
  const S = m.S, R = m.R, oa = pOff(a), od = pOff(d);
  const mv = m.T[a].mv, io = i * MV_SIZE;
  let esc = mv[io + MV_ESCAPE];
  if (isPunishable(m, d) && R.punishNoEscape) esc = 0;
  emit(m, E.THROW, a, i, esc, 0, 0, 0);
  setState(m, a, ST_THROWING);
  S[oa + P_THROW_T] = 0;
  S[oa + P_THROW_MOVE] = i;
  S[oa + P_CONTACT] = 1;
  S[oa + P_VX] = 0;
  if (S[od + P_SUPER_MOVE]) endSuper(m, d);
  setState(m, d, ST_THROWN);
  S[od + P_MOVE] = -1;
  S[od + P_THROW_BY] = a;
  S[od + P_THROW_T] = 0;
  S[od + P_THROW_NOESC] = esc === 0 ? 1 : 0;
  S[od + P_HITSTUN] = 0; S[od + P_BLOCKSTUN] = 0;
  S[od + P_PG_WHIFF] = 0; S[od + P_PG_PENDING] = 0;
  S[oa + P_HITSTOP] = R.hitstopThrow; S[od + P_HITSTOP] = R.hitstopThrow;
  S[od + P_IDLE_T] = 0;
  holdVictim(m, a);
  S[G_FIRST_ATTACK] = 1;
  // a Throw pressed up to 2 frames before the grab also escapes; anything older is spent
  if (esc > 0 && (S[od + P_BUF_BTN] & B_X) && !(S[od + P_BUF_BTN] & BUF_USED) && S[od + P_BUF_AGE] <= 2) {
    S[od + P_BUF_BTN] |= BUF_USED;
    throwEscape(m, a, d);
    return;
  }
  S[od + P_BUF_BTN] |= BUF_USED;
}

// ------------------------------------------------------------------------------------------- physics
function physics(m, p) {
  const S = m.S, R = m.R, o = pOff(p);
  const st = S[o + P_STATE];
  if (st === ST_THROWN || st === ST_WALL_SPLAT || st === ST_VOW) return;
  let seg = false;
  if (st === ST_ATTACK) {
    const i = S[o + P_MOVE], T = m.T[p], mv = T.mv, io = i * MV_SIZE;
    const t = S[o + P_MOVE_T];
    const n = S[o + P_FEINTED] ? 0 : mv[io + MV_NMSEG], s0 = mv[io + MV_MSEG0];
    let ended = false;
    for (let k = 0; k < n; k++) {
      const so = (s0 + k) * 4;
      if (t >= T.segs[so] && t <= T.segs[so + 1]) {
        S[o + P_VX] = T.segs[so + 2] * S[o + P_FACING];
        S[o + P_VY] = T.segs[so + 3];
        seg = true;
        break;
      }
      if (t === T.segs[so + 1] + 1) ended = true;
    }
    if (!seg && !S[o + P_AIR]) { S[o + P_VX] = 0; S[o + P_VY] = 0; }
    else if (!seg && ended && S[o + P_VY] > 0) S[o + P_VY] = 0;
  } else if (!S[o + P_AIR] && st !== ST_WALK_F && st !== ST_WALK_B && st !== ST_DASH_F && st !== ST_DASH_B &&
    st !== ST_BACK_ROLL) {
    S[o + P_VX] = 0;
  }
  if (S[o + P_AIR] && !seg) {
    S[o + P_VY] -= S[o + P_GRAV];
    if (S[o + P_VY] < -R.maxFall) S[o + P_VY] = -R.maxFall;
  }
  S[o + P_X] += S[o + P_VX];
  S[o + P_Y] += S[o + P_VY];
  if (S[o + P_FLY]) {
    const F = m.F[p];
    if (S[o + P_Y] > F.flyCeiling) { S[o + P_Y] = F.flyCeiling; if (S[o + P_VY] > 0) S[o + P_VY] = 0; }
    else if (S[o + P_Y] < F.flyHover && S[o + P_VY] < 0) { S[o + P_Y] = F.flyHover; S[o + P_VY] = 0; }
  }
  if (S[o + P_Y] > 0) {
    S[o + P_AIR] = 1;
  } else if (S[o + P_AIR] || S[o + P_Y] < 0) {
    S[o + P_Y] = 0;
    if (S[o + P_VY] <= 0) { S[o + P_AIR] = 0; land(m, p); }
  }
}

function land(m, p) {
  const S = m.S, R = m.R, o = pOff(p);
  const fall = 0 - S[o + P_VY];
  const st = S[o + P_STATE];
  S[o + P_VY] = 0;
  if (S[o + P_KO] && st !== ST_HIT_AIR) { S[o + P_VX] = 0; setState(m, p, ST_KO); return; }
  switch (st) {
    case ST_JUMP:
      S[o + P_VX] = 0;
      setState(m, p, ST_LAND);
      S[o + P_LAND_T] = S[o + P_HELPLESS] ? (S[o + P_LAND_T] > 0 ? S[o + P_LAND_T] : R.landRecAttack) : R.landRecEmpty;
      S[o + P_LAND_KIND] = S[o + P_HELPLESS] ? 1 : 0;
      S[o + P_HELPLESS] = 0;
      emit(m, E.LAND, p, (fall / 100) | 0, 0, 0, 0, 0);
      break;
    case ST_ATTACK: {
      const i = S[o + P_MOVE], mv = m.T[p].mv, io = i * MV_SIZE;
      // a ground move that went airborne (rising attacks) lands and plays out the rest of its frames
      const groundMove = !mv[io + MV_AIRMOVE] && !mv[io + MV_UNTIL_LAND] && mv[io + MV_AIR_TO] === 0;
      if (groundMove && S[o + P_MOVE_T] < S[o + P_MOVE_LEN]) { S[o + P_VX] = 0; break; }
      if (mv[io + MV_AIRMOVE] || mv[io + MV_UNTIL_LAND] || mv[io + MV_HAS_LANDING] || mv[io + MV_AIR_TO] > 0) {
        whiffCheck(m, p);
        if (S[o + P_SUPER_MOVE]) endSuper(m, p);
        S[o + P_VX] = 0;
        const rec = mv[io + MV_AIR_TO] > 0 ? mv[io + MV_LAND] : mv[io + MV_LANDREC];
        S[o + P_MOVE] = -1;
        setState(m, p, ST_LAND);
        S[o + P_LAND_T] = rec;
        S[o + P_LAND_KIND] = 1;
        S[o + P_OBJ] = 0;
        emit(m, E.LAND, p, (fall / 100) | 0, 1, 0, 0, 0);
        if (rec <= 0) toNeutral(m, p);
      }
      break;
    }
    case ST_HIT_AIR: {
      if (S[o + P_KNOCK] === KN_BOUNCE && !(S[o + P_COMBO_FLAGS] & CB_BOUNCED)) {
        S[o + P_COMBO_FLAGS] |= CB_BOUNCED;
        S[o + P_VY] = R.bounceVy;
        const away = S[o + P_X] >= S[pOff(opp(p)) + P_X] ? 1 : -1;
        S[o + P_VX] = away * (R.bounceVx < 0 ? 0 - R.bounceVx : R.bounceVx);
        S[o + P_JUGGLE] += R.bounceJuggle;
        S[o + P_KNOCK] = KN_DOWN;
        S[o + P_AIR] = 1;
        S[o + P_Y] = 1;
        emit(m, E.GROUND_BOUNCE, p, (fall / 100) | 0, S[o + P_LAST_STR], 0, 0, 0);
        floorCrackOnLanding(m, p, 2);
        break;
      }
      if (S[o + P_COMBO_FLAGS] & CB_RESET) {
        // knocked away by an Unbind: lands on its feet and sits out the rest of its stun
        S[o + P_COMBO_FLAGS] &= ~CB_RESET;
        S[o + P_VX] = 0;
        if (S[o + P_HITSTUN] > 0) {
          setState(m, p, ST_LAND); S[o + P_LAND_T] = S[o + P_HITSTUN]; S[o + P_LAND_KIND] = 2; S[o + P_HITSTUN] = 0;
        } else toNeutral(m, p);
        break;
      }
      knockdown(m, p, S[o + P_KNOCK] === KN_HARD ? 1 : 0);
      break;
    }
    default:
      S[o + P_VX] = 0;
      break;
  }
}

function pushHalf(m, p) {
  const P = m.F[p].push, sz = m.S[pOff(p) + P_SIZE_PCT];
  const h = (P[2] - P[0]) >> 1;
  return sz > 0 && sz !== 100 ? ((h * sz) / 100) | 0 : h;
}
// a body size percent (P_SIZE_PCT, 0 = 100) applied to a box offset
function sized(v, sz) { return sz > 0 && sz !== 100 ? ((v * sz) / 100) | 0 : v; }
// world box c[k..k+3] of a fighter at px, py scaled around its feet
function sizeBox(c, k, px, py, sz) {
  if (sz <= 0 || sz === 100) return;
  c[k] = px + (((c[k] - px) * sz / 100) | 0); c[k + 2] = px + (((c[k + 2] - px) * sz / 100) | 0);
  c[k + 1] = py + (((c[k + 1] - py) * sz / 100) | 0); c[k + 3] = py + (((c[k + 3] - py) * sz / 100) | 0);
}

function startPush(m, p, total, xfer) {
  const S = m.S, o = pOff(p);
  S[o + P_PUSH_TOTAL] = total;
  S[o + P_PUSH_K] = 0;
  S[o + P_PUSH_N] = m.R.pushFrames;
  S[o + P_PUSH_XFER] = xfer;
}

// pushback slide: total distance over N frames, biggest steps first; what a wall stops goes to the attacker
function pushSlide(m, p) {
  const S = m.S, o = pOff(p);
  const n = S[o + P_PUSH_N];
  if (n <= 0) return;
  const k = S[o + P_PUSH_K];
  const tot = S[o + P_PUSH_TOTAL];
  const nn = n * n;
  const a = n - k, b = n - k - 1;
  const d = (((tot * (nn - b * b)) / nn) | 0) - (((tot * (nn - a * a)) / nn) | 0);
  S[o + P_PUSH_K] = k + 1;
  if (k + 1 >= n) S[o + P_PUSH_N] = 0;
  const hw = S[G_HALFW] - pushHalf(m, p);
  const x0 = S[o + P_X];
  let x1 = x0 + d;
  if (x1 > hw) x1 = hw; else if (x1 < -hw) x1 = -hw;
  S[o + P_X] = x1;
  const left = d - (x1 - x0);
  if (left !== 0 && S[o + P_PUSH_XFER]) {
    const q = pOff(opp(p));
    if (!S[q + P_AIR]) S[q + P_X] -= (left * m.R.wallTransfer / 100) | 0;
  }
}

// pushbox overlap between the two fighters (0 if none, or if one passes through); side in m.cand[16]
function pushOverlap(m) {
  const S = m.S, o0 = pOff(0), o1 = pOff(1);
  if (pushOff(m, 0) || pushOff(m, 1)) return 0;
  const P0 = m.F[0].push, P1 = m.F[1].push, z0 = S[o0 + P_SIZE_PCT], z1 = S[o1 + P_SIZE_PCT];
  const s0 = pushStance(m, 0), s1 = pushStance(m, 1);
  const l0 = S[G_RULE_LIFT] > 0 && S[G_DECREE_BY] === 0 ? S[G_RULE_LIFT] : 0, l1 = S[G_RULE_LIFT] > 0 && S[G_DECREE_BY] === 1 ? S[G_RULE_LIFT] : 0;
  const y00 = S[o0 + P_Y] + l0 + sized(P0[s0 + 1], z0), y01 = S[o0 + P_Y] + l0 + sized(P0[s0 + 3], z0);
  const y10 = S[o1 + P_Y] + l1 + sized(P1[s1 + 1], z1), y11 = S[o1 + P_Y] + l1 + sized(P1[s1 + 3], z1);
  if (!(y00 < y11 && y10 < y01)) return 0;
  const need = sized((P0[s0 + 2] - P0[s0]) >> 1, z0) + sized((P1[s1 + 2] - P1[s1]) >> 1, z1);
  const dx = S[o1 + P_X] - S[o0 + P_X];
  const adx = dx < 0 ? 0 - dx : dx;
  if (adx >= need) return 0;
  let side = dx > 0 ? 1 : (dx < 0 ? -1 : 0);
  if (side === 0) side = (m.prevX[1] - m.prevX[0]) > 0 ? 1 : ((m.prevX[1] - m.prevX[0]) < 0 ? -1 : S[o0 + P_FACING]);
  m.cand[16] = side;
  return need - adx;
}

function resolvePositions(m) {
  const S = m.S, R = m.R;
  const o0 = pOff(0), o1 = pOff(1);
  let over = pushOverlap(m);
  if (over > 0) {
    const side = m.cand[16];
    // grounded vs grounded (or air vs air): split; an airborne fighter coming down beside the other moves alone
    let a0 = over >> 1, a1 = over - a0;
    if (S[o0 + P_AIR] && !S[o1 + P_AIR]) { a0 = over; a1 = 0; }
    else if (S[o1 + P_AIR] && !S[o0 + P_AIR]) { a0 = 0; a1 = over; }
    S[o0 + P_X] -= side * a0;
    S[o1 + P_X] += side * a1;
  }
  for (let p = 0; p < 2; p++) {
    const o = pOff(p);
    const hw = S[G_HALFW] - pushHalf(m, p);
    if (S[o + P_X] > hw) { wallContact(m, p, 1); S[o + P_X] = hw; }
    else if (S[o + P_X] < -hw) { wallContact(m, p, -1); S[o + P_X] = -hw; }
  }
  // still overlapping after the wall: the one away from the wall gives way
  over = pushOverlap(m);
  if (over > 0) {
    const side = m.cand[16];
    const hw0 = S[G_HALFW] - pushHalf(m, 0);
    const p0wall = S[o0 + P_X] >= hw0 || S[o0 + P_X] <= -hw0;
    if (p0wall) S[o1 + P_X] += side * over; else S[o0 + P_X] -= side * over;
  }
  // camera limit: the one who moved away is held back
  const dx = S[o1 + P_X] - S[o0 + P_X];
  const dist = dx < 0 ? 0 - dx : dx;
  if (dist > R.maxDist) {
    const excess = dist - R.maxDist;
    const sgn = dx > 0 ? 1 : -1;
    let a0 = (m.prevX[0] - S[o0 + P_X]) * sgn, a1 = (S[o1 + P_X] - m.prevX[1]) * sgn;
    if (a0 < 0) a0 = 0;
    if (a1 < 0) a1 = 0;
    let c0, c1;
    if (a0 + a1 > 0) { c0 = ((excess * a0) / (a0 + a1)) | 0; c1 = excess - c0; } else { c0 = excess >> 1; c1 = excess - c0; }
    S[o0 + P_X] += sgn * c0;
    S[o1 + P_X] -= sgn * c1;
  }
}

function pushOff(m, p) {
  const S = m.S, o = pOff(p);
  const st = S[o + P_STATE];
  if (st === ST_THROWN || st === ST_THROWING) return true;
  if (st === ST_ATTACK) {
    const mv = m.T[p].mv, io = S[o + P_MOVE] * MV_SIZE, t = S[o + P_MOVE_T];
    if (mv[io + MV_CROSSOVER] && t >= mv[io + MV_AIR_FROM] && t <= mv[io + MV_AIR_TO]) return true;
  }
  return false;
}

function pushStance(m, p) {
  const S = m.S, o = pOff(p);
  if (S[o + P_AIR]) return 8;
  const st = S[o + P_STATE];
  if (isCrouching(m, p) || st === ST_KNOCKDOWN || st === ST_KO) return 4;
  return 0;
}

// a juggled fighter meets a wall: splat once per combo if fast enough (or inside a splat window).
// traitWall (traitApi.splat): a trait's wall (Curfew's cordon) splats on the same rules but never cracks or breaks.
function wallContact(m, p, side, traitWall) {
  const S = m.S, R = m.R, o = pOff(p);
  if (S[o + P_STATE] !== ST_HIT_AIR) return 0;
  const area = m.stage.areas[S[G_AREA]];
  if (!traitWall && (side < 0 ? !area.splatL : !area.splatR)) return 0;
  const vx = S[o + P_VX] * side;
  if (!(S[o + P_COMBO_FLAGS] & CB_SPLATTED) && (S[o + P_SPLAT_T] > 0 || vx >= R.splatSpeed)) {
    S[o + P_COMBO_FLAGS] |= CB_SPLATTED;
    setState(m, p, ST_WALL_SPLAT);
    S[o + P_HITSTUN] = R.splatFrames;
    S[o + P_VX] = 0; S[o + P_VY] = 0;
    S[o + P_SPLAT_T] = 0;
    S[o + P_JUGGLE] += R.splatJuggle;
    const a = opp(p), oa = pOff(a);
    S[o + P_HITSTOP] = R.hitstopSplat;
    if (S[oa + P_HITSTOP] < R.hitstopSplat) S[oa + P_HITSTOP] = R.hitstopSplat;
    emit(m, E.WALL_SPLAT, p, side, S[o + P_LAST_STR], 0, traitWall ? (S[o + P_X] / 100) | 0 : (side * S[G_HALFW] / 100) | 0, (S[o + P_Y] / 100) | 0);
    if (R.splatDamage > 0) {
      const dmg = scaleDamage(m, a, R.splatDamage, KIND_SPECIAL, 2, 0, 0);
      dealDamage(m, a, p, dmg);
      S[oa + P_COMBO]++; S[oa + P_COMBO_DMG] += dmg;
      if (S[o + P_KO]) koEvent(m, p, a, 0);
    }
    if (!traitWall) wallCrack(m, p);
    return 1;
  } else if (S[o + P_COMBO_FLAGS] & CB_SPLATTED) {
    S[o + P_COMBO_FLAGS] |= CB_HARD;
  }
  return 0;
}

/** traits: projectile e now belongs to p's side: flies back (speed pct %), fresh life and hit count. 1 if done. */
function traitReflect(m, e, p, pct) {
  const S = m.S;
  if (e < 0 || e >= N_ENTS) return 0;
  const eo = eOff(e);
  if (!S[eo + E_ACTIVE] || S[eo + E_KIND] !== 1) return 0;
  const mv = m.T[S[eo + E_DATA]].mv, io = S[eo + E_MOVE] * MV_SIZE;
  S[eo + E_OWNER] = p;
  S[eo + E_VX] = 0 - (((S[eo + E_VX] * (pct > 0 ? pct : 100)) / 100) | 0);
  S[eo + E_FACING] = 0 - S[eo + E_FACING];
  S[eo + E_HITS] = 0; S[eo + E_COOL] = 0; S[eo + E_MASK] = 0; S[eo + E_HITSTOP] = 0; S[eo + E_FRAME] = 0;
  S[eo + E_LIFE] = mv[io + MV_P_LIFE] > 0 ? mv[io + MV_P_LIFE] : 60;
  S[eo + E_FLAGS] |= 16;
  emit(m, E.PROJECTILE_HIT, p, e, 8, opp(p), (S[eo + E_X] / 100) | 0, (S[eo + E_Y] / 100) | 0);
  return 1;
}

/** traits: fighter d hit a trait wall on its `side` (-1 left of it, 1 right): wall splat rules, no crack or break. 1 if it splatted. */
function traitSplat(m, d, side) { return wallContact(m, d, side < 0 ? -1 : 1, 1); }

function faceEachOther(m, force) {
  const S = m.S;
  const dx = S[pOff(1) + P_X] - S[pOff(0) + P_X];
  if (dx === 0) return;
  for (let p = 0; p < 2; p++) {
    const o = pOff(p);
    const st = S[o + P_STATE];
    const want = (p === 0) === (dx > 0) ? 1 : -1;
    if (S[o + P_FACING] === want) continue;
    if (force || (!S[o + P_AIR] && (st === ST_IDLE || st === ST_WALK_F || st === ST_WALK_B || st === ST_CROUCH ||
      st === ST_GUARD || st === ST_GUARD_CROUCH || st === ST_LAND || st === ST_WAKEUP || st === ST_INTRO ||
      st === ST_PREJUMP || st === ST_THROW_TECH || st === ST_PG_WHIFF))) {
      S[o + P_FACING] = want;
      if (st === ST_WALK_F) setState(m, p, ST_WALK_B); else if (st === ST_WALK_B) setState(m, p, ST_WALK_F);
    }
  }
}

function postFrame(m, p) {
  const S = m.S, R = m.R, o = pOff(p);
  // red (recoverable) health returns after a quiet spell
  S[o + P_RED_T]++;
  if (S[o + P_TAG_INV] > 0) S[o + P_TAG_INV]--;
  if (S[o + P_TAG_CD] > 0) S[o + P_TAG_CD]--;
  if (S[o + P_RED] > 0 && S[o + P_RED_T] >= R.redRegenDelay && !S[o + P_KO] && !m.tag) {
    let g = R.redRegen;
    if (g > S[o + P_RED]) g = S[o + P_RED];
    S[o + P_RED] -= g; S[o + P_HEALTH] += g;
    if (S[o + P_HEALTH] > S[o + P_HEALTH_MAX]) S[o + P_HEALTH] = S[o + P_HEALTH_MAX];
  }
  S[o + P_IDLE_T]++;
  if (S[o + P_IDLE_T] > 100000) S[o + P_IDLE_T] = 100000;
  if (S[pOff(opp(p)) + P_COMBO] > 0) S[pOff(opp(p)) + P_COMBO_T]++;
  if (S[G_OPT_INF_METER]) S[o + P_METER] = R.meterMax;
  if (S[G_OPT_INF_HEALTH] && S[o + P_IDLE_T] >= R.trainingRecover && isFreeState(S[o + P_STATE]) &&
    S[o + P_HEALTH] < S[o + P_HEALTH_MAX]) {
    S[o + P_HEALTH] = S[o + P_HEALTH_MAX]; S[o + P_RED] = 0;
  }
  S[o + P_INVULN] = invulnOf(m, p);
  // frame advantage once both are free after a hit or block
  if (S[o + P_ADV_STATE] === 1) {
    const q = pOff(opp(p));
    if (S[o + P_ADV_FREE] >= 0 && S[q + P_ADV_FREE] >= 0) {
      S[o + P_LAST_ADV] = S[q + P_ADV_FREE] - S[o + P_ADV_FREE];
      S[o + P_ADV_STATE] = 0;
    }
  }
}

function isFreeState(st) {
  return st === ST_IDLE || st === ST_WALK_F || st === ST_WALK_B || st === ST_CROUCH || st === ST_GUARD || st === ST_GUARD_CROUCH;
}

function isCrouching(m, p) {
  const S = m.S, o = pOff(p);
  const st = S[o + P_STATE];
  if (st === ST_CROUCH || st === ST_GUARD_CROUCH || st === ST_BLOCK_CROUCH || st === ST_HIT_CROUCH) return true;
  if (st === ST_PG_WHIFF && S[o + P_PG_CROUCH]) return true;
  if (st === ST_ATTACK && !S[o + P_AIR]) {
    const mv = m.T[p].mv, io = S[o + P_MOVE] * MV_SIZE;
    return mv[io + MV_MOTION] === 0 && mv[io + MV_KIND] !== KIND_INTERACT && (mv[io + MV_DIRS] & ~DOWNSET) === 0;
  }
  return false;
}

function invulnOf(m, p) {
  const S = m.S, R = m.R, o = pOff(p);
  const st = S[o + P_STATE];
  let iv = 0;
  if (st === ST_KNOCKDOWN || st === ST_WAKEUP || st === ST_BACK_ROLL || st === ST_KO || st === ST_INTRO ||
    st === ST_WIN || st === ST_LOSE || st === ST_THROWN || st === ST_VOW ||
    (st === ST_BREAKAWAY && S[o + P_STATE_T] < R.baInvuln)) iv |= IV_ALL;
  if (st === ST_PREJUMP && R.prejumpThrowInvuln) iv |= IV_THROW;
  if (S[o + P_THROW_IMMUNE] > 0) iv |= IV_THROW;
  if (st === ST_DASH_B && S[o + P_STATE_T] <= m.F[p].dashBInv) iv |= IV_STRIKE | IV_THROW;
  if (st === ST_ATTACK) {
    const T = m.T[p], mv = T.mv, io = S[o + P_MOVE] * MV_SIZE, t = S[o + P_MOVE_T];
    const n = mv[io + MV_NISEG], s0 = mv[io + MV_ISEG0];
    for (let k = 0; k < n; k++) {
      const so = (s0 + k) * 4;
      if (t >= T.segs[so] && t <= T.segs[so + 1]) iv |= T.segs[so + 2];
    }
    if (mv[io + MV_AIR_TO] > 0 && t >= mv[io + MV_AIR_FROM] && t <= mv[io + MV_AIR_TO]) iv |= IV_THROW;
  }
  if (S[o + P_AIR]) iv |= IV_THROW;
  if (S[o + P_TAG_INV] > 0) iv |= IV_ALL;
  return iv;
}

function isPunishable(m, d) {
  const S = m.S, o = pOff(d);
  const st = S[o + P_STATE];
  if (S[o + P_PUNISHABLE] > 0 || st === ST_PG_WHIFF) return true;
  if (st === ST_LAND && S[o + P_LAND_KIND] === 1) return true;
  if (st === ST_ATTACK) {
    const mv = m.T[d].mv, io = S[o + P_MOVE] * MV_SIZE;
    return S[o + P_MOVE_T] > mv[io + MV_STARTUP] + mv[io + MV_ACTIVE];
  }
  return false;
}

function isCounterable(m, d) {
  const S = m.S, o = pOff(d);
  if (S[o + P_STATE] !== ST_ATTACK) return false;
  const mv = m.T[d].mv, io = S[o + P_MOVE] * MV_SIZE;
  return S[o + P_MOVE_T] <= mv[io + MV_STARTUP] + mv[io + MV_ACTIVE];
}

// ------------------------------------------------------------------------------------------- hit tests
// world box of a fighter-relative box B[bo..bo+3] = x0,y0,x1,y1 (facing right) into out[k..k+3]
function worldBox(px, py, f, B, bo, out, k) {
  if (f > 0) { out[k] = px + B[bo]; out[k + 2] = px + B[bo + 2]; }
  else { out[k] = px - B[bo + 2]; out[k + 2] = px - B[bo]; }
  out[k + 1] = py + B[bo + 1]; out[k + 3] = py + B[bo + 3];
}

// does any box of hit h (p's table) touch d's hurtboxes? contact point lands in m.cand[12..13]
function hitTouches(m, p, h, d) {
  const S = m.S, o = pOff(p), T = m.T[p], H = T.hits, ho = h * HT_SIZE;
  const c = m.cand;
  const nb = H[ho + HT_NBOX], b0 = H[ho + HT_BOX0];
  for (let k = 0; k < nb; k++) {
    worldBox(S[o + P_X], S[o + P_Y], S[o + P_FACING], T.boxes, (b0 + k) * 4, c, 0);
    if (hurtOverlap(m, d, c, 0)) return true;
  }
  return false;
}

// box c[k..k+3] against d's hurtboxes this frame (c[4..7] scratch); contact point into c[12], c[13]
function hurtOverlap(m, d, c, k) {
  const S = m.S, o = pOff(d), F = m.F[d];
  const st = S[o + P_STATE];
  let B;
  if (S[o + P_AIR] || st === ST_WALL_SPLAT) B = F.hurtAir;
  else if (isCrouching(m, d) || st === ST_KNOCKDOWN || st === ST_KO) B = F.hurtCrouch;
  else B = F.hurtStand;
  const n = B.length >> 2;
  const px = S[o + P_X], f = S[o + P_FACING], sz = S[o + P_SIZE_PCT];
  const py = S[o + P_Y] + (S[G_RULE_LIFT] > 0 && d === S[G_DECREE_BY] ? S[G_RULE_LIFT] : 0);   // decree: lifted
  for (let j = 0; j < n; j++) {
    worldBox(px, py, f, B, j * 4, c, 4);
    sizeBox(c, 4, px, py, sz);
    if (c[k] < c[6] && c[4] < c[k + 2] && c[k + 1] < c[7] && c[5] < c[k + 3]) { contact(c, k); return true; }
  }
  if (st === ST_ATTACK) {
    const T = m.T[d], mv = T.mv, io = S[o + P_MOVE] * MV_SIZE, t = S[o + P_MOVE_T];
    const h0 = mv[io + MV_HURT0], nh = mv[io + MV_NHURT];
    for (let j = 0; j < nh; j++) {
      const ho = (h0 + j) * 6;
      if (t < T.hurts[ho] || t > T.hurts[ho + 1]) continue;
      if (f > 0) { c[4] = px + T.hurts[ho + 2]; c[6] = px + T.hurts[ho + 4]; }
      else { c[4] = px - T.hurts[ho + 4]; c[6] = px - T.hurts[ho + 2]; }
      c[5] = py + T.hurts[ho + 3]; c[7] = py + T.hurts[ho + 5];
      sizeBox(c, 4, px, py, sz);
      if (c[k] < c[6] && c[4] < c[k + 2] && c[k + 1] < c[7] && c[5] < c[k + 3]) { contact(c, k); return true; }
    }
  }
  return false;
}

function contact(c, k) {
  const x0 = c[k] > c[4] ? c[k] : c[4], x1 = c[k + 2] < c[6] ? c[k + 2] : c[6];
  const y0 = c[k + 1] > c[5] ? c[k + 1] : c[5], y1 = c[k + 3] < c[7] ? c[k + 3] : c[7];
  c[12] = (x0 + x1) >> 1; c[13] = (y0 + y1) >> 1;
}

// tb: the block whose move table holds hit h (an entity's E_DATA; defaults to a)
function strikeable(m, a, d, h, isProj, tb) {
  const S = m.S, R = m.R, od = pOff(d);
  if (S[od + P_KO] && !S[od + P_AIR] && S[od + P_STATE] === ST_KO) return false;
  const iv = invulnOf(m, d);
  if (isProj ? (iv & (IV_PROJECTILE | IV_STRIKE)) !== 0 : (iv & IV_STRIKE) !== 0) return false;
  const H = m.T[tb === undefined ? a : tb].hits, ho = h * HT_SIZE;
  if (H[ho + HT_GUARD] === GU_HIGH && R.highWhiffsOnCrouch && isCrouching(m, d)) return false;
  const st = S[od + P_STATE];
  // juggle limit: past it, a falling fighter can't be hit again
  if ((S[od + P_AIR] && st === ST_HIT_AIR) || st === ST_WALL_SPLAT) {
    if (S[od + P_JUGGLE] + H[ho + HT_JUGGLE] > R.juggleLimit) return false;
  }
  return true;
}

function throwable(m, d) {
  const S = m.S, od = pOff(d);
  if ((S[G_RULE_FLAGS] & 4) && d === S[G_DECREE_BY]) return false;   // decree: he can't be thrown
  const st = S[od + P_STATE];
  if (S[od + P_KO] || S[od + P_AIR]) return false;
  if (st === ST_HIT_HIGH || st === ST_HIT_LOW || st === ST_HIT_CROUCH || st === ST_HIT_AIR || st === ST_CRUMPLE ||
    st === ST_WALL_SPLAT || st === ST_BLOCK || st === ST_BLOCK_CROUCH || st === ST_THROWN || st === ST_THROWING ||
    st === ST_KNOCKDOWN || st === ST_WAKEUP || st === ST_BACK_ROLL || st === ST_BREAKAWAY) return false;
  return (invulnOf(m, d) & IV_THROW) === 0;
}

function combat(m) {
  const S = m.S, R = m.R, c = m.cand;
  // candidates: c[8+a] = hit index (strike), -2-hit (throw) or -1; contact at c[10+a], c[14+a]
  for (let a = 0; a < 2; a++) {
    c[8 + a] = -1;
    const oa = pOff(a), d = opp(a);
    if (m.frozen[a] || S[oa + P_STATE] !== ST_ATTACK) continue;
    const i = S[oa + P_MOVE];
    const T = m.T[a], mv = T.mv, io = i * MV_SIZE, H = T.hits;
    const t = S[oa + P_MOVE_T];
    const n = mv[io + MV_NHIT], h0 = mv[io + MV_HIT0];
    for (let k = 0; k < n; k++) {
      const h = h0 + k, ho = h * HT_SIZE;
      if (t < H[ho + HT_AT] || t >= H[ho + HT_AT] + H[ho + HT_LEN]) continue;
      if ((S[oa + P_HITMASK] >>> H[ho + HT_INDEX]) & 1) continue;
      if (mv[io + MV_FOLLOW] && k > 0 && S[oa + P_CONTACT] !== 1) continue;
      const isThrow = H[ho + HT_GUARD] === GU_THROW || mv[io + MV_THROW] === 1;
      if (!isThrow && H[ho + HT_STR] >= R.projStrikeStr) strikeProjectiles(m, a, h);
      if (!hitTouches(m, a, h, d)) continue;
      if (isThrow) { if (!throwable(m, d)) continue; c[8 + a] = -2 - h; }
      else { if (!strikeable(m, a, d, h, false)) continue; c[8 + a] = h; }
      c[10 + a] = c[12]; c[14 + a] = c[13];
      break;
    }
  }
  const h0 = c[8], h1 = c[9];
  const t0 = h0 <= -2, t1 = h1 <= -2;
  if (t0 && t1) {
    // throw against throw: both break
    S[pOff(0) + P_THROW_MOVE] = S[pOff(0) + P_MOVE]; S[pOff(1) + P_THROW_MOVE] = S[pOff(1) + P_MOVE];
    throwEscape(m, 0, 1);
  } else {
    // strikes beat throws on the same frame; two strikes trade
    const s0 = h0 >= 0, s1 = h1 >= 0;
    if (s0) applyStrike(m, 0, 1, h0, -1, c[10], c[14]);
    if (s1) applyStrike(m, 1, 0, h1, -1, c[11], c[15]);
    if (t0 && !s1) {
      S[pOff(0) + P_HITMASK] |= 1 << m.T[0].hits[(-2 - h0) * HT_SIZE + HT_INDEX];
      throwConnect(m, 0, 1, S[pOff(0) + P_MOVE]);
    }
    if (t1 && !s0) {
      S[pOff(1) + P_HITMASK] |= 1 << m.T[1].hits[(-2 - h1) * HT_SIZE + HT_INDEX];
      throwConnect(m, 1, 0, S[pOff(1) + P_MOVE]);
    }
  }
  if (m.tag) partnerCombat(m);
  projectileHits(m);
  if (m.comp) companionCombat(m);
}

// ---------------------------------------------------------------------------------------- companions
// a fighter with a companion (F.companion) always has one on screen while on point: spawned at its hover spot
function ensureCompanions(m) {
  const S = m.S;
  for (let p = 0; p < 2; p++) {
    const C = m.F[p].companion;
    if (!C || companionOf(m, p) >= 0) continue;
    let e = -1;
    for (let s = 0; s < N_ENTS; s++) if (!S[eOff(s) + E_ACTIVE]) { e = s; break; }
    if (e < 0) return;
    const eo = eOff(e), o = pOff(p), f = S[o + P_FACING] || 1;
    S.fill(0, eo, eo + E_SIZE);
    S[eo + E_ACTIVE] = 1; S[eo + E_KIND] = 4; S[eo + E_OWNER] = p; S[eo + E_DATA] = p;
    S[eo + E_X] = S[o + P_X] + f * C.hoverX; S[eo + E_Y] = S[o + P_Y] + C.hoverY; S[eo + E_FACING] = f;
    S[eo + E_HP] = C.hp; S[eo + E_LIFE] = 1;
  }
}
// p's companion entity (down or not), or -1
function companionOf(m, p) {
  const S = m.S;
  for (let e = 0; e < N_ENTS; e++) {
    const eo = eOff(e);
    if (S[eo + E_ACTIVE] && S[eo + E_KIND] === 4 && S[eo + E_OWNER] === p) return e;
  }
  return -1;
}
// one frame of a companion: rides its projectile, falls when down, else follows its owner's hover spot
function companionStep(m, e) {
  const S = m.S, eo = eOff(e), p = S[eo + E_OWNER];
  if (p > 1 && !S[pOff(p) + P_PRESENT]) { S[eo + E_ACTIVE] = 0; return; }   // tagged out: gone with her
  const C = m.F[p].companion, o = pOff(p);
  if (!C) { S[eo + E_ACTIVE] = 0; return; }
  if (S[eo + E_FLAGS] & 32) {
    S[eo + E_VY] -= 60; S[eo + E_Y] += S[eo + E_VY];
    if (S[eo + E_Y] < 0) { S[eo + E_Y] = 0; S[eo + E_VY] = 0; }
    return;
  }
  const r = S[eo + E_MOVE] - 1;
  if (r >= 0) {
    const ro = eOff(r);
    if (S[ro + E_ACTIVE] && S[ro + E_KIND] === 1) { S[eo + E_X] = S[ro + E_X]; S[eo + E_Y] = S[ro + E_Y]; S[eo + E_FACING] = S[ro + E_FACING]; return; }
    S[eo + E_MOVE] = 0;
  }
  const f = S[o + P_FACING] || 1;
  S[eo + E_FACING] = f;
  S[eo + E_X] = approach(S[eo + E_X], S[o + P_X] + f * C.hoverX, C);
  S[eo + E_Y] = approach(S[eo + E_Y], S[o + P_Y] + C.hoverY, C);
}
function approach(v, t, C) {
  const d = t - v, ad = d < 0 ? 0 - d : d;
  let st = (ad / C.returnFrames) | 0;
  if (st < C.follow) st = C.follow;
  if (st >= ad) return t;
  return d > 0 ? v + st : v - st;
}
function companionHurt(m, e, a, dmg, stop) {
  const S = m.S, eo = eOff(e), p = S[eo + E_OWNER];
  S[eo + E_HP] -= dmg;
  S[eo + E_HITSTOP] = stop; S[eo + E_COOL] = stop + 10;
  if (S[eo + E_HP] <= 0) { S[eo + E_HP] = 0; S[eo + E_FLAGS] |= 32; S[eo + E_MOVE] = 0; S[eo + E_VY] = 0; }
  emit(m, E.COMPANION_HIT, p, e, dmg, S[eo + E_HP], a & 1, 0);
  const t = p < 2 ? m.traits[p] : NOHOOKS;
  if (t.onCompanionHit) t.onCompanionHit(m, p, e, dmg, a & 1);
}
// strikes of the enemy fighters and their projectiles hit a companion that is up (never blocks)
function companionCombat(m) {
  const S = m.S, c = m.cand;
  for (let e = 0; e < N_ENTS; e++) {
    const eo = eOff(e);
    if (!S[eo + E_ACTIVE] || S[eo + E_KIND] !== 4 || (S[eo + E_FLAGS] & 32) || S[eo + E_COOL] > 0 || S[eo + E_MOVE] > 0) continue;
    const side = S[eo + E_OWNER] & 1, C = m.F[S[eo + E_OWNER]].companion;
    if (!C) continue;
    const ex = S[eo + E_X], ey = S[eo + E_Y];
    c[0] = ex + C.hurt[0]; c[1] = ey + C.hurt[1]; c[2] = ex + C.hurt[2]; c[3] = ey + C.hurt[3];
    let done = false;
    for (let a = side ^ 1; a < 4 && !done; a += 2) {
      const oa = pOff(a);
      if (a > 1 && (!m.tag || !S[oa + P_PRESENT])) continue;
      if (S[oa + P_STATE] !== ST_ATTACK || S[oa + P_HITSTOP] > 0) continue;
      const T = m.T[a], mv = T.mv, io = S[oa + P_MOVE] * MV_SIZE, t = S[oa + P_MOVE_T], H = T.hits;
      if (mv[io + MV_KIND] === KIND_THROW) continue;
      const n = mv[io + MV_NHIT], hb = mv[io + MV_HIT0];
      for (let k = 0; k < n && !done; k++) {
        const ho = (hb + k) * HT_SIZE;
        if (t < H[ho + HT_AT] || t >= H[ho + HT_AT] + H[ho + HT_LEN]) continue;
        const nb = H[ho + HT_NBOX], b0 = H[ho + HT_BOX0];
        for (let j = 0; j < nb; j++) {
          worldBox(S[oa + P_X], S[oa + P_Y], S[oa + P_FACING], T.boxes, (b0 + j) * 4, c, 4);
          if (c[0] < c[6] && c[4] < c[2] && c[1] < c[7] && c[5] < c[3]) { companionHurt(m, e, a, H[ho + HT_DMG], H[ho + HT_HITSTOP]); done = true; break; }
        }
      }
    }
    for (let f = 0; f < N_ENTS && !done; f++) {
      const fo = eOff(f);
      if (!S[fo + E_ACTIVE] || S[fo + E_KIND] !== 1 || (S[fo + E_OWNER] & 1) === side || S[fo + E_HITSTOP] > 0 || S[fo + E_COOL] > 0) continue;
      const T = m.T[S[fo + E_DATA]], mv = T.mv, io = S[fo + E_MOVE] * MV_SIZE, h = mv[io + MV_P_HIT];
      if (h < 0) continue;
      const nb = mv[io + MV_P_NBOX];
      for (let k = 0; k < nb; k++) {
        entBox(m, f, k, c, 4);
        if (!(c[0] < c[6] && c[4] < c[2] && c[1] < c[7] && c[5] < c[3])) continue;
        if (mv[io + MV_P_FAKE] === 1) { S[fo + E_ACTIVE] = 0; done = true; break; }
        companionHurt(m, e, S[fo + E_OWNER], T.hits[h * HT_SIZE + HT_DMG], T.hits[h * HT_SIZE + HT_HITSTOP]);
        S[fo + E_HITS]++;
        if (S[fo + E_HITS] >= S[fo + E_HITMAX]) S[fo + E_ACTIVE] = 0;
        else S[fo + E_COOL] = S[fo + E_EVERY] > 0 ? S[fo + E_EVERY] : 8;
        done = true;
        break;
      }
    }
  }
}

// tag: assists strike the enemy point; points strike the enemy partner on screen (leaving or assisting)
function partnerCombat(m) {
  const S = m.S, c = m.cand;
  for (let a = 0; a < 4; a++) {
    const oa = pOff(a);
    if (S[oa + P_STATE] !== ST_ATTACK || S[oa + P_HITSTOP] > 0) continue;
    if (a > 1 && !S[oa + P_PRESENT]) continue;
    if (a < 2 && m.frozen[a]) continue;
    const d = a > 1 ? opp(a) : opp(a) + 2, od = pOff(d);
    if (d > 1 && (!S[od + P_PRESENT] || S[od + P_STATE] === ST_OFF)) continue;
    const i = S[oa + P_MOVE];
    if (i < 0) continue;
    const T = m.T[a], mv = T.mv, io = i * MV_SIZE, H = T.hits;
    const t = S[oa + P_MOVE_T];
    const n = mv[io + MV_NHIT], h0 = mv[io + MV_HIT0];
    for (let k = 0; k < n; k++) {
      const h = h0 + k, ho = h * HT_SIZE;
      if (t < H[ho + HT_AT] || t >= H[ho + HT_AT] + H[ho + HT_LEN]) continue;
      if ((S[oa + P_HITMASK] >>> H[ho + HT_INDEX]) & 1) continue;
      if (H[ho + HT_GUARD] === GU_THROW || mv[io + MV_THROW] === 1) continue;
      if (mv[io + MV_FOLLOW] && k > 0 && S[oa + P_CONTACT] !== 1) continue;
      if (!hitTouches(m, a, h, d) || !strikeable(m, a, d, h, false)) continue;
      applyStrike(m, a, d, h, -1, c[12], c[13]);
      break;
    }
  }
}

// ------------------------------------------------------------------------------------------- tag (2v2)
// Blocks 0/1 hold the point fighters, 2/3 the partners of side 0/1. A tag swaps a side's two blocks
// (the per-player fields below stay with the side's slot) together with the match's F/T/traits/tc refs.
const SLOT_KEEP = [P_METER, P_COMBO, P_COMBO_DMG, P_STARTER, P_COMBO_T, P_COUNTER_T, P_PUNISH_T, P_BUF_BTN, P_BUF_AGE,
  P_BUF_MOT, P_BUF_DIR, P_PREV, P_BITS, P_PRESS, P_CHARGE_B, P_CHARGE_D, P_CHARGE_BK, P_CHARGE_DK, P_LAST_STARTUP,
  P_LAST_ADV, P_ADV_STATE, P_ADV_FREE, P_BREAKS, P_BREAK_CD, P_DMG_ROUND, P_TAG_CD, P_GUARD_HOLD, P_TAG_BUF, P_TAG_BUF_T];
const SLOT_KEEP_N = SLOT_KEEP.length;

function swapBlocks(m, s) {
  const S = m.S, a = pOff(s), b = pOff(s + 2);
  for (let k = 0; k < P_SIZE; k++) { const v = S[a + k]; S[a + k] = S[b + k]; S[b + k] = v; }
  for (let j = 0; j < SLOT_KEEP_N; j++) {
    const f = SLOT_KEEP[j], v = S[a + f]; S[a + f] = S[b + f]; S[b + f] = v;
  }
  S[a + P_LAST_MOVE] = -1;
  if (S[G_DECREE_BY] === s) S[G_DECREE_BY] = s + 2; else if (S[G_DECREE_BY] === s + 2) S[G_DECREE_BY] = s;
  let t;
  t = m.F[s]; m.F[s] = m.F[s + 2]; m.F[s + 2] = t;
  t = m.T[s]; m.T[s] = m.T[s + 2]; m.T[s + 2] = t;
  t = m.traits[s]; m.traits[s] = m.traits[s + 2]; m.traits[s + 2] = t;
  t = m.tc[s]; m.tc[s] = m.tc[s + 2]; m.tc[s + 2] = t;
  // projectiles and ghosts keep pointing at the fighter that made them
  for (let e = 0; e < N_ENTS; e++) {
    const eo = eOff(e);
    if (!S[eo + E_ACTIVE]) continue;
    if (S[eo + E_OWNER] === s) S[eo + E_OWNER] = s + 2; else if (S[eo + E_OWNER] === s + 2) S[eo + E_OWNER] = s;
    if (S[eo + E_DATA] === s) S[eo + E_DATA] = s + 2; else if (S[eo + E_DATA] === s + 2) S[eo + E_DATA] = s;
  }
  for (let i = 0; i < N_OBJS; i++) {
    const oo = oOff(i);
    if (S[oo + O_USER] === s) S[oo + O_USER] = s + 2; else if (S[oo + O_USER] === s + 2) S[oo + O_USER] = s;
  }
}

// after restore: the match's per-block refs follow P_MEMBER in the state
function syncTeams(m) {
  const S = m.S;
  for (let b = 0; b < 4; b++) {
    const k = m.mem[b & 1][S[pOff(b) + P_MEMBER] & 1];
    m.F[b] = k.F; m.T[b] = k.T; m.traits[b] = k.trait; m.tc[b] = k.tc;
  }
}

function memberOf(m, b) { return m.mem[b & 1][m.S[pOff(b) + P_MEMBER] & 1]; }

function partnerCanEnter(m, s) {
  const S = m.S, q = pOff((s & 1) + 2);
  return S[q + P_OUT] === 0 && S[q + P_HEALTH] > 0;
}

// a side has lost the round: its point is down and nobody is left to come in
function sideDown(m, s) {
  const S = m.S;
  if (!S[pOff(s) + P_KO]) return false;
  if (!m.tag) return true;
  return !partnerCanEnter(m, s) && S[G_TAGKO_T0 + s] === 0;
}

function vanishPartners(m) {
  const S = m.S;
  for (let b = 2; b < 4; b++) {
    const o = pOff(b);
    if (!S[o + P_PRESENT]) continue;
    S[o + P_PRESENT] = 0; S[o + P_PT] = 0; S[o + P_MOVE] = -1; S[o + P_STATE] = ST_OFF; S[o + P_STATE_T] = 0;
    S[o + P_AIR] = 0; S[o + P_Y] = 0; S[o + P_VX] = 0; S[o + P_VY] = 0; S[o + P_HITSTOP] = 0; S[o + P_OFF_T] = 0;
  }
}

function clampToStage(m, b) {
  const S = m.S, o = pOff(b), w = S[G_HALFW] - pushHalf(m, b);
  if (S[o + P_X] > w) S[o + P_X] = w; else if (S[o + P_X] < -w) S[o + P_X] = -w;
}

// clear a block's fight state so it can come on screen fresh (health, red, trait vars stay)
function freshBody(m, b) {
  const S = m.S, o = pOff(b);
  S[o + P_VX] = 0; S[o + P_VY] = 0; S[o + P_Y] = 0; S[o + P_AIR] = 0; S[o + P_MOVE] = -1; S[o + P_MOVE_T] = 0;
  S[o + P_HITSTUN] = 0; S[o + P_BLOCKSTUN] = 0; S[o + P_HITSTOP] = 0; S[o + P_KNOCK] = 0; S[o + P_KD_T] = 0;
  S[o + P_JUGGLE] = 0; S[o + P_JUGGLE_HITS] = 0; S[o + P_COMBO_FLAGS] = 0; S[o + P_PUSH_TOTAL] = 0; S[o + P_PUSH_K] = 0;
  S[o + P_PUSH_N] = 0; S[o + P_HELPLESS] = 0; S[o + P_LAND_T] = 0; S[o + P_SUPER_MOVE] = 0; S[o + P_CONTACT] = 0;
  S[o + P_HITMASK] = 0; S[o + P_PG_PENDING] = 0; S[o + P_PG_WHIFF] = 0; S[o + P_LOCK_T] = 0; S[o + P_SUPER_ONLY] = 0;
  S[o + P_PT] = 0; S[o + P_PT_T] = 0; S[o + P_PT_HIT] = 0; S[o + P_GRAV] = jumpG(m, b); S[o + P_GUARDING] = 0;
  S[o + P_THROW_T] = 0; S[o + P_THROW_BY] = -1; S[o + P_SPLAT_T] = 0; S[o + P_PUNISHABLE] = 0; S[o + P_ARMOR] = 0;
}

// TAG / ASSIST presses of side s (point block s)
function tagInput(m, s, frozen) {
  const S = m.S, R = m.R, o = pOff(s);
  // TAG / ASSIST presses are buffered like attack buttons (so a tag pressed during hit stop comes out):
  // usable on the press frame and the next R.buffer frames that are not frozen
  const pr = S[o + P_PRESS] & (B_TAG | B_ASSIST);
  if (pr) { S[o + P_TAG_BUF] = pr; S[o + P_TAG_BUF_T] = R.buffer + 1; }
  if (frozen || S[o + P_TAG_BUF_T] <= 0) return;
  tagTry(m, s);
  if (S[o + P_TAG_BUF_T] > 0) S[o + P_TAG_BUF_T]--;
}
function tagTry(m, s) {
  const S = m.S, R = m.R, o = pOff(s), q = pOff(s + 2);
  const press = S[o + P_TAG_BUF];
  if (S[G_PHASE] !== PH_FIGHT || S[G_FREEZE] > 0 || S[o + P_KO] || S[G_TAGKO_T0 + s] > 0) return;
  if (!partnerCanEnter(m, s) || S[q + P_PRESENT]) return;
  const st = S[o + P_STATE];
  if (press & B_TAG) {
    // duo super: TAG during your super once it has hit hands over into the partner's super (2 more bars)
    if (S[o + P_SUPER_MOVE] && st === ST_ATTACK) {
      const d = pOff(opp(s)), dst = S[d + P_STATE];
      if (S[o + P_CONTACT] !== 1 || memberOf(m, s + 2).sup < 0 || S[d + P_KO]) return;
      if (dst !== ST_HIT_HIGH && dst !== ST_HIT_LOW && dst !== ST_HIT_CROUCH && dst !== ST_HIT_AIR && dst !== ST_CRUMPLE &&
        dst !== ST_WALL_SPLAT) return;
      if (S[o + P_METER] < R.tag.duoSuperCost && !S[G_OPT_INF_METER]) return;
      S[o + P_TAG_BUF_T] = 0;
      tagSwap(m, s, 2, 0, 1);
      return;
    }
    if (S[o + P_TAG_CD] > 0) return;
    let paid = 0;
    if (isFreeState(st) || st === ST_DASH_F || st === ST_DASH_B) paid = 0;
    else if (st === ST_ATTACK && cancelOpen(m, s) && (S[o + P_CONTACT] === 1 || S[o + P_CONTACT] === 2)) {
      // a button pressed before TAG (c5M hits, H then TAG in its hit stop) comes out first, and the tag
      // waits in the buffer for that move's own hit
      const bb = S[o + P_BUF_BTN];
      if (bb && !(bb & BUF_USED) && S[o + P_BUF_AGE] >= R.buffer + 1 - S[o + P_TAG_BUF_T] && resolve(m, s, CTX_CANCEL) >= 0) {
        S[o + P_TAG_BUF_T] = R.buffer + 1;
        return;
      }
      if (S[o + P_METER] < R.tag.cancelCost && !S[G_OPT_INF_METER]) return;
      paid = 1;
    } else return;
    if (paid && !S[G_OPT_INF_METER]) S[o + P_METER] -= R.tag.cancelCost;
    S[o + P_TAG_BUF_T] = 0;
    tagSwap(m, s, paid, 0, paid && S[o + P_CONTACT] === 1 ? 1 : 0);
    return;
  }
  // assist: from neutral, while attacking, moving or in the air; not while stunned
  if (S[q + P_ASSIST_CD] > 0) return;
  if (!(isFreeState(st) || st === ST_ATTACK || st === ST_JUMP || st === ST_PREJUMP || st === ST_DASH_F ||
    st === ST_DASH_B || st === ST_LAND)) return;
  const ai = memberOf(m, s + 2).assist;
  if (ai < 0) return;
  S[o + P_TAG_BUF_T] = 0;
  startAssist(m, s, ai);
}

// the partner of side s swaps in: the outgoing fighter runs off (hittable), the new one dashes in
function tagSwap(m, s, paid, forced, onHit) {
  const S = m.S, R = m.R;
  const xOut = S[pOff(s) + P_X], fOut = S[pOff(s) + P_FACING] || ((s & 1) ? -1 : 1);
  const outMember = S[pOff(s) + P_MEMBER];
  if (S[pOff(s) + P_SUPER_MOVE]) endSuper(m, s);
  swapBlocks(m, s);
  const o = pOff(s), q = pOff(s + 2);
  // outgoing (now the partner block)
  if (forced) {
    S[q + P_PRESENT] = 0; S[q + P_STATE] = ST_OFF; S[q + P_PT] = 0; S[q + P_OFF_T] = 0;
  } else {
    S[q + P_PRESENT] = 1; S[q + P_PT] = 1; S[q + P_PT_T] = 0; S[q + P_PT_HIT] = 0;
    S[q + P_MOVE] = -1; S[q + P_HITMASK] = 0;
    if (!S[q + P_AIR] && !isStunned(S[q + P_STATE])) startLeave(m, s + 2);
  }
  emit(m, E.TAG_OUT, s, outMember, paid, forced, 0, 0);
  // incoming (now the point)
  freshBody(m, s);
  S[o + P_KO] = 0; S[o + P_OUT] = 0; S[o + P_PRESENT] = 0;
  // presses made before the tag belong to the fighter who left
  S[o + P_BUF_BTN] = 0; S[o + P_BUF_MOT] = 0; S[o + P_BUF_AGE] = 0;
  const mem = memberOf(m, s), d = opp(s), od = pOff(d), ex = S[od + P_X];
  const duo = paid === 2, ei = duo ? mem.sup : mem.entry;
  if (paid && ei >= 0) {
    // a tag cancel: the partner streaks in already in range and its entry attack starts at once, so it
    // combos from a hit (the defender's hit stun lasts at least until it is active) and resets from a block.
    // A duo super (paid 2) is the same with the partner's super in place of the entry attack.
    const f = ex >= xOut ? 1 : -1;
    S[o + P_X] = ex - f * (pushHalf(m, s) + pushHalf(m, d) + (duo ? mem.supTravel : mem.entryTravel));
    clampToStage(m, s);
    S[o + P_FACING] = ex >= S[o + P_X] ? 1 : -1;
    S[o + P_PT] = 0;
    S[o + P_TAG_INV] = R.tag.enterFrames;
    S[o + P_TAG_CD] = R.tag.tagCooldown;
    S[o + P_OFF_T] = 0;
    emit(m, E.TAG_IN, s, S[o + P_MEMBER], ei, paid, forced, 0);
    if (duo && !S[G_OPT_INF_METER]) S[o + P_METER] += m.T[s].mv[ei * MV_SIZE + MV_COST] - R.tag.duoSuperCost;   // startMove charges the super's own cost
    startMove(m, s, ei, 0);
    const dst = S[od + P_STATE];
    if (onHit && !S[od + P_AIR] && (dst === ST_HIT_HIGH || dst === ST_HIT_LOW || dst === ST_HIT_CROUCH)) {
      const need = (duo ? mem.supAt : mem.entryAt) + R.tag.cancelStunPad;
      if (S[od + P_HITSTUN] < need) S[od + P_HITSTUN] = need;
    }
    return;
  }
  S[o + P_X] = xOut - fOut * R.tag.entryFrom;
  clampToStage(m, s);
  S[o + P_FACING] = ex >= S[o + P_X] ? 1 : -1;
  setState(m, s, ST_DASH_F);
  S[o + P_DASH_T] = R.tag.enterFrames;
  S[o + P_VX] = R.tag.enterSpeed * S[o + P_FACING];
  S[o + P_PT] = 3;   // entering: the entry attack comes out on arrival unless the player acts first
  S[o + P_TAG_INV] = forced ? R.tag.koEnterInvuln : R.tag.enterFrames;
  S[o + P_TAG_CD] = R.tag.tagCooldown;
  S[o + P_OFF_T] = 0;
  emit(m, E.TAG_IN, s, S[o + P_MEMBER], mem.entry, paid, forced, 0);
}

function isStunned(st) {
  return st === ST_HIT_HIGH || st === ST_HIT_LOW || st === ST_HIT_CROUCH || st === ST_HIT_AIR || st === ST_CRUMPLE ||
    st === ST_WALL_SPLAT || st === ST_KNOCKDOWN || st === ST_WAKEUP || st === ST_BLOCK || st === ST_BLOCK_CROUCH ||
    st === ST_THROWN || st === ST_KO;
}

function startAssist(m, s, ai) {
  const S = m.S, R = m.R, o = pOff(s), b = s + 2, q = pOff(b);
  freshBody(m, b);
  const f = S[o + P_FACING] || 1;
  S[q + P_PRESENT] = 1; S[q + P_PT] = 2; S[q + P_PT_T] = 0; S[q + P_PT_HIT] = 0;
  S[q + P_X] = S[o + P_X] - f * R.tag.assistFrom;
  clampToStage(m, b);
  S[q + P_FACING] = f;
  S[q + P_Y] = 0; S[q + P_AIR] = 1;
  setState(m, b, ST_JUMP);
  S[q + P_MOVE] = ai;   // the move to perform on landing (P_MOVE holds it during the jump-in)
  emit(m, E.ASSIST_IN, s, S[q + P_MEMBER], ai, 0, 0, 0);
}

// one frame of a partner on screen
function partnerFrame(m, b, live) {
  const S = m.S, R = m.R, o = pOff(b);
  if (!S[o + P_PRESENT]) return;
  if (S[o + P_HITSTOP] > 0) { S[o + P_HITSTOP]--; return; }
  if (!live) return;
  S[o + P_PT_T]++;
  const st = S[o + P_STATE];
  // knocked out while on screen: fall, lie down, leave
  if (S[o + P_OUT]) {
    think(m, b, live); physics(m, b); clampToStage(m, b);
    if (!S[o + P_AIR] && S[o + P_STATE] === ST_KO && S[o + P_STATE_T] > 30) vanishOne(m, b, 0);
    return;
  }
  if (st === ST_TAG_LEAVE) { leaveStep(m, b); return; }
  // assist jump-in: an arc from the screen edge to just behind the point, then the assist move
  if (S[o + P_PT] === 2 && st === ST_JUMP && S[o + P_PT_T] <= R.tag.assistJumpIn + 1) {
    const n = R.tag.assistJumpIn, k = S[o + P_PT_T];
    const step = ((R.tag.assistFrom - R.tag.assistBehind) / n) | 0;
    S[o + P_X] += step * S[o + P_FACING];
    clampToStage(m, b);
    // height: a parabola peaking at 60 cm halfway
    S[o + P_Y] = ((6000 * 4 * k * (n - k)) / (n * n)) | 0;
    if (S[o + P_Y] < 0) S[o + P_Y] = 0;
    if (k >= n) {
      S[o + P_Y] = 0; S[o + P_AIR] = 0;
      const ai = S[o + P_MOVE];
      S[o + P_MOVE] = -1;
      if (ai >= 0) startMove(m, b, ai, 0); else startLeave(m, b);
    }
    return;
  }
  if (isFreeState(st) || st === ST_LAND && S[o + P_LAND_T] <= 0 || st === ST_JUMP && !S[o + P_AIR]) {
    if (S[o + P_PT] === 2 && S[o + P_PT_HIT]) { vanishOne(m, b, 1); return; }   // a hit assist leaves on the spot
    startLeave(m, b); leaveStep(m, b); return;
  }
  think(m, b, live);
  if (!S[o + P_PRESENT]) return;
  physics(m, b);
  clampToStage(m, b);
}

function startLeave(m, b) {
  const S = m.S, o = pOff(b);
  setState(m, b, ST_TAG_LEAVE);
  S[o + P_MOVE] = -1; S[o + P_PT_T] = 0;
  const ex = S[pOff(opp(b)) + P_X];
  S[o + P_FACING] = S[o + P_X] >= ex ? 1 : -1;   // run away from the enemy
}

function leaveStep(m, b) {
  const S = m.S, R = m.R, o = pOff(b);
  const frames = S[o + P_PT] === 2 ? R.tag.assistLeave : R.tag.leaveFrames;
  S[o + P_STATE_T]++;
  S[o + P_X] += R.tag.leaveSpeed * S[o + P_FACING];
  if (S[o + P_AIR]) {
    S[o + P_VY] -= S[o + P_GRAV];
    S[o + P_Y] += S[o + P_VY];
    if (S[o + P_Y] <= 0) { S[o + P_Y] = 0; S[o + P_VY] = 0; S[o + P_AIR] = 0; }
  }
  const w = S[G_HALFW] - pushHalf(m, b);
  if (S[o + P_X] > w) S[o + P_X] = w; else if (S[o + P_X] < -w) S[o + P_X] = -w;
  if (S[o + P_STATE_T] >= frames) vanishOne(m, b, 0);
}

function vanishOne(m, b, hitAssist) {
  const S = m.S, R = m.R, o = pOff(b);
  const wasAssist = S[o + P_PT] === 2;
  if (wasAssist) {
    S[o + P_ASSIST_CD] = S[o + P_PT_HIT] ? ((R.tag.assistCooldown * R.tag.assistHitCdPct) / 100) | 0 : R.tag.assistCooldown;
    emit(m, E.ASSIST_OUT, b & 1, S[o + P_MEMBER], S[o + P_PT_HIT] || hitAssist ? 1 : 0, 0, 0, 0);
  }
  S[o + P_PRESENT] = 0; S[o + P_PT] = 0; S[o + P_MOVE] = -1; S[o + P_STATE] = ST_OFF; S[o + P_STATE_T] = 0;
  S[o + P_AIR] = 0; S[o + P_Y] = 0; S[o + P_VX] = 0; S[o + P_VY] = 0; S[o + P_OFF_T] = 0;
}

// per frame: entry attacks, partners recovering off screen, KO hand-over
function tagFrame(m, live) {
  const S = m.S, R = m.R;
  for (let s = 0; s < 2; s++) {
    const o = pOff(s), q = pOff(s + 2);
    // the entering fighter's entry attack once it is close, unless the player already did something
    if (S[o + P_PT] === 3) {
      if (S[o + P_STATE] !== ST_DASH_F) S[o + P_PT] = 0;
      else if (live) {
        const dx = S[pOff(opp(s)) + P_X] - S[o + P_X];
        const near = (dx < 0 ? -dx : dx) <= R.tag.entryRange + pushHalf(m, s) + pushHalf(m, opp(s)) + memberOf(m, s).entryTravel;
        if (near || S[o + P_DASH_T] <= 1) {
          S[o + P_PT] = 0;
          const ei = memberOf(m, s).entry;
          if (ei >= 0) startMove(m, s, ei, 0);
        }
      }
    }
    // the partner off screen gets its red health back after a delay; cooldowns run
    if (!S[q + P_PRESENT]) {
      S[q + P_OFF_T]++;
      if (S[q + P_OFF_T] > 100000) S[q + P_OFF_T] = 100000;
      if (!S[q + P_OUT] && S[q + P_RED] > 0 && S[q + P_OFF_T] > R.tag.recoverDelay && live) {
        let g = R.tag.recoverPerFrame;
        if (g > S[q + P_RED]) g = S[q + P_RED];
        S[q + P_RED] -= g; S[q + P_HEALTH] += g;
        if (S[q + P_HEALTH] > S[q + P_HEALTH_MAX]) S[q + P_HEALTH] = S[q + P_HEALTH_MAX];
      }
    }
    if (S[q + P_ASSIST_CD] > 0 && !S[q + P_PRESENT] && live) S[q + P_ASSIST_CD]--;
    if (S[G_OPT_INF_HEALTH] && S[q + P_HEALTH] < S[q + P_HEALTH_MAX] && !S[q + P_PRESENT]) { S[q + P_HEALTH] = S[q + P_HEALTH_MAX]; S[q + P_RED] = 0; }
    // the point went down with a partner left: it comes in after a moment
    if (S[G_TAGKO_T0 + s] > 0 && live) {
      if (--S[G_TAGKO_T0 + s] === 0) {
        if (partnerCanEnter(m, s)) {
          if (S[q + P_PRESENT]) vanishOne(m, s + 2, 0);
          tagSwap(m, s, 0, 1);
        }
      }
    }
  }
}

// ------------------------------------------------------------------------------------------- damage
function scaleDamage(m, a, base, kind, str, counter, punish) {
  const S = m.S, R = m.R, oa = pOff(a & 1);   // combo bookkeeping is the side's
  const idx = S[oa + P_COMBO];
  if (idx === 0) S[oa + P_STARTER] = R.starterPct[str < 0 ? 0 : (str > 4 ? 4 : str)];
  const sc = R.scaling[idx < R.scaling.length ? idx : R.scaling.length - 1];
  // the starter's scaling applies to every hit after the first; a lone hit does its full damage
  let dmg = ((base * sc) / 100) | 0;
  if (idx > 0) dmg = ((dmg * S[oa + P_STARTER]) / 100) | 0;
  if (idx === 0 && counter) dmg = (dmg * R.counterDmg / 100) | 0;
  else if (idx === 0 && punish) dmg = (dmg * R.punishDmg / 100) | 0;
  const mn = ((base * R.minPct[kind]) / 100) | 0;
  if (dmg < mn) dmg = mn;
  return dmg;
}

function dealDamage(m, a, d, dmg) {
  const S = m.S, od = pOff(d);
  if (dmg <= 0) return;
  if (m.tag) {
    const r = S[od + P_RED];
    S[od + P_RED] = r > dmg ? r - dmg : 0;
  }
  let h = S[od + P_HEALTH] - dmg;
  if (S[G_OPT_INF_HEALTH] && h < 1) h = 1;
  if (h <= 0) { h = 0; if (!S[od + P_KO]) S[od + P_KO] = 1; }
  const dealt = S[od + P_HEALTH] - h;
  S[od + P_HEALTH] = h;
  if (h + S[od + P_RED] > S[od + P_HEALTH_MAX]) S[od + P_RED] = S[od + P_HEALTH_MAX] - h;
  if (h === 0) S[od + P_RED] = 0;
  S[pOff(d & 1) + P_DMG_ROUND] += dealt;
  S[(a & 1) === 0 ? G_DEALT0 : G_DEALT1] += dealt;
  if (m.tag && h > 0) {
    let r = ((dealt * m.R.tag.redPercent) / 100) | 0;
    if (h + S[od + P_RED] + r > S[od + P_HEALTH_MAX]) r = S[od + P_HEALTH_MAX] - h - S[od + P_RED];
    if (r > 0) S[od + P_RED] += r;
  }
}

// decree 'owed': part of the damage the decree's owner takes goes back to the attacker, no hit stun, can't KO
function reflectDamage(m, d, a, r) {
  const S = m.S, oa = pOff(a);
  if (r <= 0 || S[oa + P_KO]) return;
  let h = S[oa + P_HEALTH] - r;
  if (h < 1) h = 1;
  const dealt = S[oa + P_HEALTH] - h;
  if (dealt <= 0) return;
  S[oa + P_HEALTH] = h;
  if (h + S[oa + P_RED] > S[oa + P_HEALTH_MAX]) S[oa + P_RED] = S[oa + P_HEALTH_MAX] - h;
  emit(m, E.RULE, d & 1, 1, dealt, a & 1, 0, 0);
}

function addRed(m, d, v) {
  const S = m.S, od = pOff(d);
  if (S[od + P_KO]) return;
  S[od + P_RED] += v;
  if (S[od + P_HEALTH] + S[od + P_RED] > S[od + P_HEALTH_MAX]) S[od + P_RED] = S[od + P_HEALTH_MAX] - S[od + P_HEALTH];
}

function koEvent(m, d, a, chip) {
  const S = m.S, od = pOff(d), oa = pOff(a);
  if (S[od + P_KO] !== 1) return;
  S[od + P_KO] = 2; // event sent
  if (m.tag && (d > 1 || partnerCanEnter(m, d))) {
    // tag: a partner is knocked out, or the point falls with a partner left to come in
    S[od + P_OUT] = 1;
    emit(m, E.PARTNER_KO, d & 1, S[od + P_MEMBER], d > 1 ? 0 : 1, 0, 0, 0);
    if (d < 2) S[G_TAGKO_T0 + d] = m.R.tag.koEnterFrames;
    if (S[od + P_HITSTOP] < m.R.hitstopKo) S[od + P_HITSTOP] = m.R.hitstopKo;
    return;
  }
  const dbl = S[oa + P_KO] ? 1 : 0;
  const perfect = !dbl && S[oa + P_DMG_ROUND] === 0 ? 1 : 0;
  emit(m, E.KO, d, dbl ? -1 : a, perfect, dbl, chip, 0);
  emit(m, E.ANNOUNCE, a, dbl ? E.ANN_DOUBLE_KO : E.ANN_KO, a, 0, 0, 0);
  if (S[od + P_HITSTOP] < m.R.hitstopKo) S[od + P_HITSTOP] = m.R.hitstopKo;
  if (S[oa + P_HITSTOP] < m.R.hitstopKo) S[oa + P_HITSTOP] = m.R.hitstopKo;
}

function gainMeter(m, p, v) {
  const S = m.S, o = pOff(p & 1);   // tag: the team's meter lives in the point slot
  if (p > 1) v = ((v * m.R.tag.assistMeterPct) / 100) | 0;
  if (v <= 0) return;
  if (m.R.noGainOwnSuper && S[o + P_SUPER_MOVE]) return;
  const t0 = m.traits[0], t1 = m.traits[1];
  if (t0.meterPercent) v = ((v * t0.meterPercent(m, 0, p & 1)) / 100) | 0;
  if (t1.meterPercent) v = ((v * t1.meterPercent(m, 1, p & 1)) / 100) | 0;
  if (v <= 0) return;
  S[o + P_METER] += v;
  if (S[o + P_METER] > m.R.meterMax) S[o + P_METER] = m.R.meterMax;
}

function canBlockNow(m, d) {
  const S = m.S, od = pOff(d);
  if ((S[G_RULE_FLAGS] & 1) || S[od + P_NO_GUARD]) return false;   // decree: no guard; a trait's P_NO_GUARD
  if (S[od + P_AIR] && !m.R.airBlock) return false;
  const st = S[od + P_STATE];
  return st === ST_IDLE || st === ST_WALK_F || st === ST_WALK_B || st === ST_CROUCH || st === ST_GUARD ||
    st === ST_GUARD_CROUCH || st === ST_BLOCK || st === ST_BLOCK_CROUCH || st === ST_PG_WHIFF ||
    st === ST_PREJUMP && S[od + P_STATE_T] <= 1 || (st === ST_LAND && S[od + P_LAND_KIND] === 0);
}

// does d hold guard against an attack from x = ax? 0 no, 1 standing, 2 crouching
function guardStance(m, d, ax, af, guard) {
  const S = m.S, od = pOff(d);
  const bits = S[od + P_BITS];
  if (S[od + P_PG_WHIFF] > 0) return S[od + P_PG_CROUCH] ? 2 : 1;
  // training dummy
  if (S[G_MODE] === 1 && d === S[G_OPT_DUMMY] && S[G_OPT_DUMMY_GUARD]) {
    const opt = S[G_OPT_DUMMY_GUARD];
    let on = opt === 1;
    if (opt === 2) on = S[od + P_IDLE_T] < 120;
    if (opt === 3) on = (rng(m) & 1) === 1;
    if (on) return guard === GU_LOW ? 2 : (guard === GU_OVERHEAD ? 1 : (isCrouching(m, d) ? 2 : 1));
  }
  let away;
  const dx = S[od + P_X] - ax;
  if (dx > 0) away = B_RIGHT; else if (dx < 0) away = B_LEFT; else away = af > 0 ? B_RIGHT : B_LEFT;
  if (!(bits & B_G) && !(bits & away)) return 0;
  return (bits & B_DOWN) ? 2 : 1;
}

// apply a strike of hit h (a's table) to d; ent >= 0 when it comes from a projectile
function applyStrike(m, a, d, h, ent, cx, cy) {
  const S = m.S, R = m.R, oa = pOff(a), od = pOff(d);
  const isProj = ent >= 0;
  const body = ent === -1;            // the attacker's own body (not a projectile, ghost or trait trap: ent -2)
  const eo = isProj ? eOff(ent) : 0;
  const own = !isProj || S[eo + E_DATA] === a;   // false for a reflected projectile (move data from its maker)
  if (isProj && own && a < 2 && m.traits[a].projHit) h = m.traits[a].projHit(m, a, d, h, ent);   // trait swaps the hit record
  const T = m.T[isProj ? S[eo + E_DATA] : a], H = T.hits, ho = h * HT_SIZE;
  const i = isProj ? S[eo + E_MOVE] : (body ? S[oa + P_MOVE] : T.hitMove[h]);
  const mv = T.mv, io = i * MV_SIZE;
  const kind = mv[io + MV_KIND];
  const guard = H[ho + HT_GUARD];
  const str = H[ho + HT_STR];
  const ax = isProj ? S[eo + E_X] : (body ? S[oa + P_X] : cx);
  const af = isProj ? S[eo + E_FACING] : S[oa + P_FACING];
  if (body) S[oa + P_HITMASK] |= 1 << H[ho + HT_INDEX];
  const td = d < 2 ? m.traits[d] : NOHOOKS, ta = a < 2 ? m.traits[a] : NOHOOKS;
  if (td.onStruck && td.onStruck(m, d, a, h, ent) === 1) return;
  const oc = pOff(a & 1);              // combo numbers: the attacking side's point slot
  if (d > 1) S[od + P_PT_HIT] = 1;
  const ghost = isProj && S[eo + E_KIND] === 3;
  if (S[od + P_STATE] === ST_ATTACK && counterCatch(m, a, d, ent, body, ghost, guard)) return;
  const idleWas = S[od + P_IDLE_T];
  S[od + P_IDLE_T] = 0;
  S[od + P_RED_T] = 0;
  const flagsBase = (isProj && !ghost ? FLAG_PROJECTILE : 0) | (kind === KIND_SUPER ? FLAG_SUPER : 0);
  // away from the attacker (a projectile or ghost pushes along its facing: it can be past the defender's centre)
  const ddx = S[od + P_X] - ax;
  const pushDir = isProj && S[eo + E_FACING] !== 0 ? S[eo + E_FACING] : (ddx > 0 ? 1 : (ddx < 0 ? -1 : af));
  const exX = (cx / 100) | 0, exY = (cy / 100) | 0;
  // ---- perfect guard (stance must suit the hit)
  if (S[od + P_PG_PENDING] && S[od + P_PG_T] < (isProj ? R.pgProjWindow : R.pgWindow) && canBlockNow(m, d) &&
    guard !== GU_UNBLOCKABLE && !(S[od + P_PG_CROUCH] && guard === GU_OVERHEAD) && !(!S[od + P_PG_CROUCH] && guard === GU_LOW)) {
    S[od + P_PG_PENDING] = 0; S[od + P_PG_WHIFF] = 0; S[od + P_PG_LOCK] = 0;
    setState(m, d, S[od + P_PG_CROUCH] ? ST_BLOCK_CROUCH : ST_BLOCK);
    S[od + P_BLOCKSTUN] = 0;
    S[od + P_HITSTOP] = R.hitstopPG;
    gainMeter(m, d, R.pgMeter);
    if (isProj) {
      S[eo + E_ACTIVE] = 0;
      emit(m, E.PROJECTILE_HIT, a, ent, 5, d, exX, exY);
    } else if (body) {
      S[oa + P_HITSTOP] = R.hitstopPG;
      S[oa + P_CONTACT] = 3;
      S[oa + P_SUPER_ONLY] = 1;
      S[oa + P_LOCK_T] = R.pgLockMin;
      startPush(m, a, (0 - pushDir) * R.pgAttackerPush, 0);
    }
    emit(m, E.PERFECT_GUARD, d, str, isProj ? 1 : 0, a, exX, exY);
    return;
  }
  // ---- block
  if (guard !== GU_UNBLOCKABLE && canBlockNow(m, d)) {
    S[od + P_IDLE_T] = idleWas;
    const gs = guardStance(m, d, ax, af, guard);
    S[od + P_IDLE_T] = 0;
    if (gs && !(gs === 2 && guard === GU_OVERHEAD) && !(gs === 1 && guard === GU_LOW)) {
      let chip = H[ho + HT_CHIP];
      if (ghost || (isProj && (S[eo + E_FLAGS] & 4))) chip = ((chip * S[eo + E_PCT]) / 100) | 0;
      if (a > 1) chip = ((chip * R.tag.assistDamagePct) / 100) | 0;
      if (ta.chipOut) chip = ta.chipOut(m, a, d, chip, H[ho + HT_DMG]);
      if (own && S[G_RULE_REPEAT] > 0 && S[oa + P_REPEAT_N] >= S[G_RULE_REPEAT] && S[oa + P_REPEAT_MOVE] === i + 1) chip = ((chip * S[G_RULE_REPEAT_PCT]) / 100) | 0;
      let chipKo = 0;
      if (chip > 0) {
        if (S[od + P_HEALTH] - chip <= 0 && !(kind === KIND_OATH || kind === KIND_SUPER)) chip = S[od + P_HEALTH] - 1;
        if (chip > 0) {
          dealDamage(m, a, d, chip);
          addRed(m, d, (chip * R.redFromChip / 100) | 0);
          if (S[od + P_KO]) chipKo = 1;
        } else chip = 0;
      }
      setState(m, d, gs === 2 ? ST_BLOCK_CROUCH : ST_BLOCK);
      S[od + P_MOVE] = -1;
      S[od + P_GUARDING] = gs;
      S[od + P_PG_WHIFF] = 0;
      const bs = H[ho + HT_BLOCKSTUN];
      S[od + P_BLOCKSTUN] = bs < R.blockstunMin ? R.blockstunMin : bs;
      const stop = H[ho + HT_BLOCKSTOP];
      S[od + P_HITSTOP] = stop;
      if (body) S[oa + P_HITSTOP] = stop; else if (isProj) S[eo + E_HITSTOP] = stop;
      startPush(m, d, pushDir * H[ho + HT_PUSH_B], body ? 1 : 0);
      const bm = (H[ho + HT_M_BLOCK] * R.blockMeterPct / 100) | 0;   // rules.meter.blockGainPercent
      gainMeter(m, a, bm);
      gainMeter(m, d, (bm * R.defenderMeterPct / 100) | 0);
      if (body && S[oa + P_CONTACT] === 0) S[oa + P_CONTACT] = 2;
      else if (isProj && !ghost && own) projContact(m, a, i, 2, stop);
      advStart(m, a, !body || a > 1 || d > 1);
      if (td.onBlocked) td.onBlocked(m, d, a, h, ent);
      if (ta.onBlockHit) ta.onBlockHit(m, a, d, h, ent);
      const area = m.stage.areas[S[G_AREA]];
      if (area.brk && area.brk.countBlocked) addCracks(m, d, str);
      emit(m, E.BLOCK, a, chip, str, flagsBase | (chipKo ? FLAG_CHIP_KO : 0), exX, exY);
      if (chipKo) koEvent(m, d, a, 1);
      return;
    }
  }
  // ---- armour (supers and unblockables go through). Outside a move the trait is asked with move -1 (Svalla's Rime)
  if (guard !== GU_UNBLOCKABLE && kind !== KIND_SUPER && (S[od + P_STATE] === ST_ATTACK || td.extraArmor)) {
    const atk = S[od + P_STATE] === ST_ATTACK;
    let viaTrait = 0;
    let have = atk && S[od + P_ARMOR] > 0;
    if (!have && td.extraArmor && td.extraArmor(m, d, atk ? S[od + P_MOVE] : -1, atk ? S[od + P_MOVE_T] : 0) > 0) {
      have = true; viaTrait = 1;
    }
    if (have) {
      if (!viaTrait) S[od + P_ARMOR]--;
      let dmg = scaleDamage(m, a, H[ho + HT_DMG], kind, str, 0, 0);
      if (ghost || (isProj && (S[eo + E_FLAGS] & 4))) dmg = ((dmg * S[eo + E_PCT]) / 100) | 0;
      if (ta.damageOut) dmg = ta.damageOut(m, a, d, dmg, isProj);
      if (td.damageIn) dmg = td.damageIn(m, d, a, dmg);
      if (own && S[G_RULE_REPEAT] > 0 && S[oa + P_REPEAT_N] >= S[G_RULE_REPEAT] && S[oa + P_REPEAT_MOVE] === i + 1) dmg = ((dmg * S[G_RULE_REPEAT_PCT]) / 100) | 0;
      dealDamage(m, a, d, dmg);
      if (S[G_RULE_REFLECT] > 0 && d === S[G_DECREE_BY]) reflectDamage(m, d, a, ((dmg * S[G_RULE_REFLECT]) / 100) | 0);
      addRed(m, d, (dmg * R.armorToRed / 100) | 0);
      const stop = H[ho + HT_HITSTOP];
      S[od + P_HITSTOP] = stop;
      if (body) { S[oa + P_HITSTOP] = stop; if (S[oa + P_CONTACT] === 0) S[oa + P_CONTACT] = 4; }
      else if (isProj) { S[eo + E_HITSTOP] = stop; if (!ghost && own) projContact(m, a, i, 4, stop); }
      if (td.onArmor) td.onArmor(m, d, viaTrait);
      emit(m, E.HIT, a, dmg, str, flagsBase | FLAG_ARMOR | (S[od + P_KO] ? FLAG_KO : 0), exX, exY);
      if (S[od + P_KO]) koEvent(m, d, a, 0);
      return;
    }
  }
  // ---- clean hit
  let counter = 0, punish = 0;
  if (S[oc + P_COMBO] === 0) {
    if (isCounterable(m, d) || (S[G_MODE] === 1 && S[G_OPT_COUNTER_ALL] && d === S[G_OPT_DUMMY])) counter = 1;
    else if (isPunishable(m, d)) punish = 1;
  }
  let dmg = scaleDamage(m, a, H[ho + HT_DMG], kind, str, counter, punish);
  if (ghost || (isProj && (S[eo + E_FLAGS] & 4))) dmg = ((dmg * S[eo + E_PCT]) / 100) | 0;
  if (a > 1) dmg = ((dmg * R.tag.assistDamagePct) / 100) | 0;
  if (ta.damageOut) dmg = ta.damageOut(m, a, d, dmg, isProj);
  if (td.damageIn) dmg = td.damageIn(m, d, a, dmg);
  if (own && S[G_RULE_REPEAT] > 0 && S[oa + P_REPEAT_N] >= S[G_RULE_REPEAT] && S[oa + P_REPEAT_MOVE] === i + 1) dmg = ((dmg * S[G_RULE_REPEAT_PCT]) / 100) | 0;
  if (S[od + P_SUPER_MOVE]) endSuper(m, d);
  const wasAir = S[od + P_AIR] === 1 || S[od + P_STATE] === ST_WALL_SPLAT;
  const wasHitAir = S[od + P_STATE] === ST_HIT_AIR || S[od + P_STATE] === ST_WALL_SPLAT;
  const crouch = isCrouching(m, d);
  S[od + P_MOVE] = -1;
  S[od + P_PG_WHIFF] = 0; S[od + P_PG_PENDING] = 0;
  S[od + P_LAST_STR] = str;
  if (R.redCleanBurns) S[od + P_RED] = 0;
  dealDamage(m, a, d, dmg);
  if (S[G_RULE_REFLECT] > 0 && d === S[G_DECREE_BY]) reflectDamage(m, d, a, ((dmg * S[G_RULE_REFLECT]) / 100) | 0);
  let stun = H[ho + HT_HITSTUN];
  if (counter) stun += R.counterStun[str];
  else if (punish) stun += R.punishStun;
  const ct = S[oc + P_COMBO_T];
  if (ct > R.comboDecayAfter) stun -= (((ct - R.comboDecayAfter) / R.comboDecayEvery) | 0) * R.comboDecayMinus;
  if (stun < 1) stun = 1;
  let stop = H[ho + HT_HITSTOP] + (counter ? R.hitstopCounter : (punish ? R.hitstopPunish : 0));
  if (stop > R.hitstopMax) stop = R.hitstopMax;
  let knock = H[ho + HT_KNOCK];
  // a heavy grounded counter hit with no knock spins them (ground attacks only)
  if (counter && str === 2 && knock === KN_NONE && !wasAir && R.counterHeavySpin && kind !== KIND_AIR &&
    !(body ? S[oa + P_AIR] : 0)) knock = KN_SPIN;
  if (knock === KN_SPIN && (S[od + P_COMBO_FLAGS] & CB_SPUN)) knock = KN_DOWN;
  let flags = flagsBase | (counter ? FLAG_COUNTER : 0) | (punish ? FLAG_PUNISH : 0);
  S[oc + P_COMBO]++;
  S[oc + P_COMBO_DMG] = (S[oc + P_COMBO] === 1 ? 0 : S[oc + P_COMBO_DMG]) + dmg;
  if (counter) { S[oc + P_COUNTER_T] = 60; emit(m, E.ANNOUNCE, a, E.ANN_COUNTER, 0, 0, 0, 0); }
  if (punish) { S[oc + P_PUNISH_T] = 60; emit(m, E.ANNOUNCE, a, E.ANN_PUNISH, 0, 0, 0, 0); }
  if (!S[G_FIRST_ATTACK]) { S[G_FIRST_ATTACK] = 1; emit(m, E.ANNOUNCE, a, E.ANN_FIRST_ATTACK, 0, 0, 0, 0); }
  const hm = (H[ho + HT_M_HIT] * R.hitMeterPct / 100) | 0;   // rules.meter.hitGainPercent
  let mg = hm;
  if (counter) mg += (mg * R.counterMeter / 100) | 0; else if (punish) mg += (mg * R.punishMeter / 100) | 0;
  gainMeter(m, a, mg);
  gainMeter(m, d, (hm * R.defenderMeterPct / 100) | 0);
  // launch x in data: in the attacker's frame like every x in move data: positive = away from the attacker, negative = pulled toward
  const lvx = H[ho + HT_LVX], lvy = H[ho + HT_LVY];
  if (wasAir || knock === KN_LAUNCH || knock === KN_WALLSPLAT || knock === KN_DOWN || knock === KN_HARD || knock === KN_BOUNCE) {
    const jh = S[od + P_JUGGLE_HITS];
    let lpct = 100 - R.launchDecay * jh;
    if (lpct < R.minLaunch) lpct = R.minLaunch;
    let gpct = 100 + R.jugGravPct * jh;
    if (gpct > R.jugGravMax) gpct = R.jugGravMax;
    if (wasHitAir) { S[od + P_JUGGLE] += H[ho + HT_JUGGLE]; S[od + P_JUGGLE_HITS]++; S[od + P_COMBO_FLAGS] |= CB_AIRHIT; }
    else if (knock === KN_LAUNCH || wasAir) {
      S[od + P_JUGGLE] = R.launcherStarts > H[ho + HT_JUGGLE] ? R.launcherStarts : H[ho + HT_JUGGLE];
      S[od + P_JUGGLE_HITS] = 1;
    }
    let vx = lvx, vy = lvy;
    if (vx === 0 && vy === 0) {
      if (wasAir) { vx = R.airDefaultLaunchX; vy = R.airDefaultLaunchY; }
      else { vx = R.airDefaultLaunchX; vy = R.fallVy; }
    }
    if (knock === KN_DOWN || knock === KN_HARD) { if (vy < R.fallVy) vy = R.fallVy; flags |= FLAG_KNOCKDOWN; }
    if (knock === KN_LAUNCH) flags |= FLAG_LAUNCH;
    if (knock === KN_BOUNCE) {
      if (S[od + P_COMBO_FLAGS] & CB_BOUNCED) { knock = KN_HARD; if (vy < R.fallVy) vy = R.fallVy; }
      else flags |= FLAG_KNOCKDOWN;
    }
    if (vy > 0) vy = (vy * lpct / 100) | 0;
    setState(m, d, ST_HIT_AIR);
    S[od + P_AIR] = 1;
    if (S[od + P_Y] <= 0) S[od + P_Y] = 1;
    S[od + P_VX] = vx * pushDir;
    S[od + P_VY] = vy;
    S[od + P_GRAV] = ((R.hitGravity * gpct) / 100) | 0;
    S[od + P_HITSTUN] = stun < R.airHitstunMin ? R.airHitstunMin : stun;
    S[od + P_KNOCK] = (knock === KN_HARD || knock === KN_BOUNCE) ? knock : KN_DOWN;
    if (knock === KN_HARD) S[od + P_COMBO_FLAGS] |= CB_HARD;
    if (knock === KN_WALLSPLAT) {
      if (S[od + P_COMBO_FLAGS] & CB_SPLATTED) S[od + P_COMBO_FLAGS] |= CB_HARD;
      else { S[od + P_SPLAT_T] = R.splatWindow; flags |= FLAG_WALLSPLAT; }
    }
    S[od + P_PUSH_N] = 0;
  } else if (knock === KN_SPIN) {
    S[od + P_COMBO_FLAGS] |= CB_SPUN;
    setState(m, d, ST_CRUMPLE);
    S[od + P_HITSTUN] = R.spinHitstun;
    S[od + P_VX] = 0;
    startPush(m, d, pushDir * H[ho + HT_PUSH_H], body ? 1 : 0);
  } else {
    setState(m, d, crouch ? ST_HIT_CROUCH : (guard === GU_LOW ? ST_HIT_LOW : ST_HIT_HIGH));
    S[od + P_HITSTUN] = stun;
    S[od + P_VX] = 0;
    let push = H[ho + HT_PUSH_H];
    const idx = S[oc + P_COMBO] - 1;
    if (idx >= 3) {
      let pct = 100 + R.comboPushGrowth * (idx - 2);
      if (pct > R.maxComboPush) pct = R.maxComboPush;
      push = (push * pct / 100) | 0;
    }
    startPush(m, d, pushDir * push, body ? 1 : 0);
  }
  S[od + P_HITSTOP] = stop;
  if (body) {
    S[oa + P_HITSTOP] = stop;
    if (S[oa + P_CONTACT] !== 1) S[oa + P_CONTACT] = 1;
  } else if (isProj) { S[eo + E_HITSTOP] = stop; if (!ghost && own) projContact(m, a, i, 1, stop); }
  if (S[od + P_KO]) flags |= FLAG_KO;
  advStart(m, a, !body || a > 1 || d > 1);
  emit(m, E.HIT, a, dmg, str, flags, exX, exY);
  if (ta.onHit) ta.onHit(m, a, d, h, ent);
  addCracks(m, d, str);
  checkBreak(m, d, knock, kind === KIND_SUPER && body && H[ho + HT_INDEX] === mv[io + MV_NHIT] - 1);
  if (mv[io + MV_VOW] && body && !S[G_VOW_USED] && S[G_FIGHT_T] >= R.vowAfter && !S[od + P_KO]) startVow(m, a);
  if (S[od + P_KO]) koEvent(m, d, a, 0);
}

// the move that threw a projectile can cancel (into what its list allows) for a moment after the projectile connects
function projContact(m, a, i, kind, stop) {
  const S = m.S, oa = pOff(a);
  if (S[oa + P_STATE] !== ST_ATTACK || S[oa + P_MOVE] !== i) return;
  if (S[oa + P_CONTACT] === 0 || kind === 1) S[oa + P_CONTACT] = kind;
  S[oa + P_PCXL] = stop + m.R.cancelGrace + 2;
}

function advStart(m, a, isProj) {
  if (isProj) return;
  const S = m.S, oa = pOff(a), od = pOff(opp(a));
  S[oa + P_ADV_STATE] = 1;
  S[oa + P_ADV_FREE] = -1;
  S[od + P_ADV_FREE] = -1;
  S[od + P_ADV_STATE] = 0;
}

// ------------------------------------------------------------------------------------------- Unbind (breakaway)
function tryBreakaway(m, p) {
  const S = m.S, R = m.R, o = pOff(p), q = pOff(opp(p));
  const need = R.baButtons;
  if ((S[o + P_BITS] & need) !== need || !(S[o + P_PRESS] & need)) return false;
  if (!S[G_OPT_INF_METER] && S[o + P_METER] < R.baCost) return false;
  if (S[q + P_COMBO] < R.baMinHits) return false;
  if (S[o + P_BREAKS] >= R.baMax || S[o + P_BREAK_CD] > 0) return false;
  if (S[G_PHASE] !== PH_FIGHT) return false;
  if (!S[G_OPT_INF_METER]) S[o + P_METER] -= R.baCost;
  S[o + P_BREAKS]++;
  S[o + P_BREAK_CD] = R.baCooldown;
  setState(m, p, ST_BREAKAWAY);
  S[o + P_HITSTUN] = 0; S[o + P_MOVE] = -1;
  S[o + P_VX] = 0; S[o + P_VY] = 0;
  S[o + P_GRAV] = jumpG(m, p);
  S[o + P_PUSH_N] = 0;
  endCombo(m, p);
  const a = opp(p);
  if (S[q + P_SUPER_MOVE]) endSuper(m, a);
  const away = S[q + P_X] >= S[o + P_X] ? 1 : -1;
  setState(m, a, ST_HIT_AIR);
  S[q + P_MOVE] = -1;
  S[q + P_AIR] = 1; if (S[q + P_Y] <= 0) S[q + P_Y] = 1;
  S[q + P_VX] = (R.baLaunchX < 0 ? 0 - R.baLaunchX : R.baLaunchX) * away;
  S[q + P_VY] = R.baLaunchY;
  S[q + P_GRAV] = R.hitGravity;
  S[q + P_HITSTUN] = R.baStun;
  S[q + P_KNOCK] = KN_NONE;
  S[q + P_COMBO_FLAGS] |= CB_RESET;
  S[q + P_JUGGLE] = R.juggleLimit + 1;   // can't be juggled
  S[q + P_PUSH_N] = 0;
  S[G_FREEZE] = R.baFreeze; S[G_FREEZE_KIND] = 2;
  emit(m, E.BREAKAWAY, p, R.baCost, 0, 0, 0, 0);
  return true;
}

// ------------------------------------------------------------------------------------------- projectiles
function spawnProjectiles(m, p, i) {
  const S = m.S, o = pOff(p);
  spawnProjectilesAt(m, p, i, S[o + P_X], S[o + P_Y], S[o + P_FACING], -1);
}

// p's move i projectiles from (x, y) facing f; pct >= 0: a ghost's copy (damage pct %, not counted against p's limit)
function spawnProjectilesAt(m, p, i, x, y, f, pct) {
  const S = m.S, o = pOff(p), T = m.T[p], mv = T.mv, io = i * MV_SIZE;
  const count = mv[io + MV_P_COUNT] > 0 ? mv[io + MV_P_COUNT] : 1;
  const dirs = mv[io + MV_P_BOTH] ? 2 : 1;
  const fromObj = pct < 0 && mv[io + MV_P_ORIGIN] === 1 && S[o + P_OBJ] > 0;
  // origin companion: from the companion's live spot (no offset), and it rides the shot
  const ce = pct < 0 && mv[io + MV_P_ORIGIN] === 2 && p < 2 ? companionOf(m, p) : -1;
  const fromComp = ce >= 0 && !(S[eOff(ce) + E_FLAGS] & 32);
  for (let dd = 0; dd < dirs; dd++) {
    const fd = dd === 0 ? f : 0 - f;
    for (let k = 0; k < count; k++) {
      let e = -1;
      for (let s = 0; s < N_ENTS; s++) if (!S[eOff(s) + E_ACTIVE]) { e = s; break; }
      if (e < 0) return;
      const eo = eOff(e);
      S.fill(0, eo, eo + E_SIZE);
      S[eo + E_ACTIVE] = 1;
      S[eo + E_KIND] = mv[io + MV_KIND] === KIND_INTERACT ? 2 : 1;
      S[eo + E_OWNER] = p;
      S[eo + E_DATA] = p;
      S[eo + E_MOVE] = i;
      const ox = fromObj ? m.stage.areas[S[G_AREA]].objects[S[o + P_OBJ] - 1].x : x;
      S[eo + E_X] = ox + fd * mv[io + MV_P_OX];
      S[eo + E_Y] = (fromObj ? 0 : y) + mv[io + MV_P_OY];
      if (fromComp) {
        const co = eOff(ce);
        S[eo + E_X] = S[co + E_X]; S[eo + E_Y] = S[co + E_Y];
        if (dd === 0 && k === 0) S[co + E_MOVE] = e + 1;
      }
      if (pct >= 0) { S[eo + E_PCT] = pct; S[eo + E_FLAGS] |= 4; }
      S[eo + E_VX] = fd * mv[io + MV_P_SPEED];
      S[eo + E_VY] = count > 1 ? T.spreads[mv[io + MV_P_SPREAD0] + k] : mv[io + MV_P_VY];
      S[eo + E_FACING] = fd;
      S[eo + E_LIFE] = mv[io + MV_P_LIFE];
      S[eo + E_HP] = mv[io + MV_P_HP] > 0 ? mv[io + MV_P_HP] : 1;
      S[eo + E_GRAV] = mv[io + MV_P_GRAV];
      S[eo + E_HITMAX] = mv[io + MV_P_HITSMAX];
      S[eo + E_EVERY] = mv[io + MV_P_HITEVERY];
      S[eo + E_OBJ] = pct < 0 ? S[o + P_OBJ] : 0;
      if (p < 2 && m.traits[p].onProjectile) m.traits[p].onProjectile(m, p, e);
      emit(m, E.PROJECTILE_SPAWN, p, e, i, 0, (S[eo + E_X] / 100) | 0, (S[eo + E_Y] / 100) | 0);
    }
  }
}

function updateEntities(m, live) {
  const S = m.S;
  for (let e = 0; e < N_ENTS; e++) {
    const eo = eOff(e);
    if (!S[eo + E_ACTIVE]) continue;
    if (S[eo + E_HITSTOP] > 0) { S[eo + E_HITSTOP]--; continue; }
    if (!live) continue;
    S[eo + E_FRAME]++;
    if (S[eo + E_COOL] > 0) S[eo + E_COOL]--;
    if (S[eo + E_KIND] === 3) { ghostStep(m, e); continue; }
    if (S[eo + E_KIND] === 4) { companionStep(m, e); continue; }
    S[eo + E_X] += S[eo + E_VX];
    S[eo + E_Y] += S[eo + E_VY];
    S[eo + E_VY] -= S[eo + E_GRAV];
    const mv = m.T[S[eo + E_DATA]].mv, io = S[eo + E_MOVE] * MV_SIZE;
    if (mv[io + MV_P_GROUND] || S[eo + E_Y] < 0) S[eo + E_Y] = mv[io + MV_P_GROUND] ? 0 : S[eo + E_Y];
    if (--S[eo + E_LIFE] <= 0 || (S[eo + E_GRAV] > 0 && S[eo + E_Y] < 0) ||
      S[eo + E_X] > S[G_HALFW] + 30000 || S[eo + E_X] < -S[G_HALFW] - 30000) {
      S[eo + E_ACTIVE] = 0;
    }
  }
}

// a ghost plays its move's motion (from its own spot and facing) and spawns its projectiles (damage E_PCT %)
function ghostStep(m, e) {
  const S = m.S, eo = eOff(e), owner = S[eo + E_OWNER];
  const T = m.T[S[eo + E_DATA]], mv = T.mv, i = S[eo + E_MOVE], io = i * MV_SIZE, t = S[eo + E_FRAME];
  const n = mv[io + MV_NMSEG], s0 = mv[io + MV_MSEG0];
  for (let k = 0; k < n; k++) {
    const so = (s0 + k) * 4;
    if (t >= T.segs[so] && t <= T.segs[so + 1]) {
      S[eo + E_X] += T.segs[so + 2] * S[eo + E_FACING];
      S[eo + E_Y] += T.segs[so + 3];
      if (S[eo + E_Y] < 0) S[eo + E_Y] = 0;
      const w = S[G_HALFW];
      if (S[eo + E_X] > w) S[eo + E_X] = w; else if (S[eo + E_X] < -w) S[eo + E_X] = -w;
      break;
    }
  }
  if (mv[io + MV_PROJ] && !(S[eo + E_FLAGS] & 8) && t >= mv[io + MV_P_SPAWN]) {
    S[eo + E_FLAGS] |= 8;
    spawnProjectilesAt(m, owner, i, S[eo + E_X], S[eo + E_Y], S[eo + E_FACING], S[eo + E_PCT]);
  }
  if (--S[eo + E_LIFE] <= 0) S[eo + E_ACTIVE] = 0;
}

function entBox(m, e, k, c, k0) {
  const S = m.S, eo = eOff(e);
  const T = m.T[S[eo + E_DATA]], mv = T.mv, io = S[eo + E_MOVE] * MV_SIZE;
  worldBox(S[eo + E_X], S[eo + E_Y], S[eo + E_FACING], T.boxes, (mv[io + MV_P_BOX0] + k) * 4, c, k0);
}

function projectileHits(m) {
  const S = m.S, R = m.R, c = m.cand;
  // projectile against projectile
  for (let e = 0; e < N_ENTS; e++) {
    const eo = eOff(e);
    if (!S[eo + E_ACTIVE] || S[eo + E_KIND] !== 1 || S[eo + E_HITSTOP] > 0) continue;
    for (let f = e + 1; f < N_ENTS; f++) {
      const fo = eOff(f);
      if (!S[fo + E_ACTIVE] || S[fo + E_KIND] !== 1 || (S[fo + E_OWNER] & 1) === (S[eo + E_OWNER] & 1) || S[fo + E_HITSTOP] > 0) continue;
      const ne = m.T[S[eo + E_DATA]].mv[S[eo + E_MOVE] * MV_SIZE + MV_P_NBOX];
      const nf = m.T[S[fo + E_DATA]].mv[S[fo + E_MOVE] * MV_SIZE + MV_P_NBOX];
      let hit = false;
      for (let a = 0; a < ne && !hit; a++) {
        entBox(m, e, a, c, 0);
        for (let b = 0; b < nf; b++) {
          entBox(m, f, b, c, 4);
          if (c[0] < c[6] && c[4] < c[2] && c[1] < c[7] && c[5] < c[3]) { contact(c, 0); hit = true; break; }
        }
      }
      if (!hit) continue;
      const fe = m.T[S[eo + E_DATA]].mv[S[eo + E_MOVE] * MV_SIZE + MV_P_FAKE], ff = m.T[S[fo + E_DATA]].mv[S[fo + E_MOVE] * MV_SIZE + MV_P_FAKE];
      if (fe || ff) {
        // a fake meets a projectile: the fake vanishes, the other flies on
        if (fe) { S[eo + E_ACTIVE] = 0; emit(m, E.PROJECTILE_HIT, S[eo + E_OWNER], e, 6, -1, (c[12] / 100) | 0, (c[13] / 100) | 0); }
        if (ff) { S[fo + E_ACTIVE] = 0; emit(m, E.PROJECTILE_HIT, S[fo + E_OWNER], f, 6, -1, (c[12] / 100) | 0, (c[13] / 100) | 0); }
        if (!S[eo + E_ACTIVE]) break;
        continue;
      }
      S[eo + E_HP] -= R.projClashHp; S[fo + E_HP] -= R.projClashHp;
      S[eo + E_HITSTOP] = R.projClashStop; S[fo + E_HITSTOP] = R.projClashStop;
      emit(m, E.PROJECTILE_HIT, S[eo + E_OWNER], e, 3, f, (c[12] / 100) | 0, (c[13] / 100) | 0);
      if (S[eo + E_HP] <= 0) S[eo + E_ACTIVE] = 0;
      if (S[fo + E_HP] <= 0) S[fo + E_ACTIVE] = 0;
      if (!S[eo + E_ACTIVE]) break;
    }
  }
  // projectile against fighters
  for (let e = 0; e < N_ENTS; e++) {
    const eo = eOff(e);
    if (!S[eo + E_ACTIVE] || S[eo + E_HITSTOP] > 0 || S[eo + E_COOL] > 0) continue;
    const owner = S[eo + E_OWNER];
    if (S[eo + E_KIND] === 3) { ghostHits(m, e); continue; }
    if (S[eo + E_KIND] === 4) continue;
    const T = m.T[S[eo + E_DATA]], mv = T.mv, io = S[eo + E_MOVE] * MV_SIZE;
    const h = mv[io + MV_P_HIT];
    if (h < 0) continue;
    const fake = mv[io + MV_P_FAKE] === 1;
    for (let pp = 0; pp < 3; pp++) {
      const d = pp === 0 ? opp(owner) : (pp === 1 ? owner : opp(owner) + 2);
      if (pp === 1 && !mv[io + MV_P_OWNERHIT]) continue;
      if (pp === 2 && (!m.tag || !S[pOff(d) + P_PRESENT])) continue;
      const nb = mv[io + MV_P_NBOX];
      let touched = false;
      for (let k = 0; k < nb; k++) { entBox(m, e, k, c, 0); if (hurtOverlap(m, d, c, 0)) { touched = true; break; } }
      if (!touched) continue;
      if (fake) {
        S[eo + E_ACTIVE] = 0;
        emit(m, E.PROJECTILE_HIT, owner, e, 6, d & 1, (c[12] / 100) | 0, (c[13] / 100) | 0);
        break;
      }
      if (!strikeable(m, owner, d, h, true, S[eo + E_DATA])) continue;
      const cx = c[12], cy = c[13];
      applyStrike(m, owner, d, h, e, cx, cy);
      if (S[eo + E_OWNER] !== owner) break;   // reflected by the defender's trait (onStruck): it flies on, theirs now
      if (S[eo + E_ACTIVE]) {
        const sd = S[pOff(d) + P_STATE];
        const blocked = sd === ST_BLOCK || sd === ST_BLOCK_CROUCH;
        emit(m, E.PROJECTILE_HIT, owner, e, blocked ? 2 : 1, d, (cx / 100) | 0, (cy / 100) | 0);
        S[eo + E_HITS]++;
        if (S[eo + E_HITS] >= S[eo + E_HITMAX]) S[eo + E_ACTIVE] = 0;
        else S[eo + E_COOL] = S[eo + E_EVERY] > 0 ? S[eo + E_EVERY] : 8;
      }
      break;
    }
  }
}

// counter stance (move.counter): a hit touching d on the window frames is caught; the answer follows `delay` frames later
function counterCatch(m, a, d, ent, body, ghost, guard) {
  const S = m.S, od = pOff(d);
  const di = S[od + P_MOVE];
  if (di < 0) return false;
  const mv = m.T[d].mv, io = di * MV_SIZE, cf = mv[io + MV_CTR];
  if (S[od + P_CTR_T] > 0) return true;               // caught already: later hits are absorbed until the answer
  if (!(cf & 1) || S[od + P_FEINTED]) return false;
  const t = S[od + P_MOVE_T];
  if (t < mv[io + MV_CTR_W0] || t > mv[io + MV_CTR_W1]) return false;
  if (!body && ((cf & 2) || ghost)) return false;    // strikesOnly: projectiles and trait hits go through
  if (guard === GU_LOW && ((cf & 4) || m.F[d].ctrNotLows)) return false;   // notLows: lows beat the stance
  const stop = mv[io + MV_CTR_STOP];
  S[od + P_CTR_T] = mv[io + MV_CTR_DELAY];
  if (S[od + P_MOVE_LEN] < t + S[od + P_CTR_T] + 1) S[od + P_MOVE_LEN] = t + S[od + P_CTR_T] + 1;
  if (S[od + P_HITSTOP] < stop) S[od + P_HITSTOP] = stop;
  const oa = pOff(a);
  if (body) {
    if (S[oa + P_HITSTOP] < stop) S[oa + P_HITSTOP] = stop;
    if (S[oa + P_CONTACT] === 0) S[oa + P_CONTACT] = 4;
  } else if (ent >= 0) {
    S[eOff(ent) + E_ACTIVE] = 0;
    emit(m, E.PROJECTILE_HIT, a, ent, 7, d, (S[eOff(ent) + E_X] / 100) | 0, (S[eOff(ent) + E_Y] / 100) | 0);
  }
  emit(m, E.COUNTER, d, a & 1, di, body ? 0 : 1, 0, 0);
  return true;
}

// a ghost (kind 3) plays its move's strike hits from where it was placed
function ghostHits(m, e) {
  const S = m.S, c = m.cand, eo = eOff(e);
  const owner = S[eo + E_OWNER], d = opp(owner);
  const T = m.T[S[eo + E_DATA]], mv = T.mv, H = T.hits, io = S[eo + E_MOVE] * MV_SIZE, t = S[eo + E_FRAME];
  const n = mv[io + MV_NHIT], h0 = mv[io + MV_HIT0];
  for (let k = 0; k < n; k++) {
    const h = h0 + k, ho = h * HT_SIZE;
    if (t < H[ho + HT_AT] || t >= H[ho + HT_AT] + H[ho + HT_LEN]) continue;
    if ((S[eo + E_MASK] >>> H[ho + HT_INDEX]) & 1) continue;
    if (H[ho + HT_GUARD] === GU_THROW) continue;
    const nb = H[ho + HT_NBOX], b0 = H[ho + HT_BOX0];
    let touched = false;
    for (let j = 0; j < nb && !touched; j++) {
      worldBox(S[eo + E_X], S[eo + E_Y], S[eo + E_FACING], T.boxes, (b0 + j) * 4, c, 0);
      if (hurtOverlap(m, d, c, 0)) touched = true;
    }
    if (!touched || !strikeable(m, owner, d, h, true, S[eo + E_DATA])) continue;
    S[eo + E_MASK] |= 1 << H[ho + HT_INDEX];
    applyStrike(m, owner, d, h, e, c[12], c[13]);
    return;
  }
}

/** traits: a ghost of p's move i at (x, y) facing f, damage pct %; it plays the move's strike hits. Entity or -1. */
function ghost(m, p, i, x, y, f, pct) {
  const S = m.S;
  if (i < 0 || i >= m.T[p].n) return -1;
  for (let e = 0; e < N_ENTS; e++) {
    const eo = eOff(e);
    if (S[eo + E_ACTIVE]) continue;
    for (let k = 0; k < E_SIZE; k++) S[eo + k] = 0;
    S[eo + E_ACTIVE] = 1; S[eo + E_KIND] = 3; S[eo + E_OWNER] = p; S[eo + E_DATA] = p; S[eo + E_MOVE] = i;
    S[eo + E_X] = x; S[eo + E_Y] = y; S[eo + E_FACING] = f < 0 ? -1 : 1;
    S[eo + E_LIFE] = m.T[p].mv[i * MV_SIZE + MV_TOTAL] + 1; S[eo + E_PCT] = pct; S[eo + E_HP] = 1; S[eo + E_HITMAX] = 1;
    return e;
  }
  return -1;
}

// ---- helpers for traits (no allocation). Trait code gets them as traitApi (also m.fx).
function traitTouches(m, d, x0, y0, x1, y1) {
  const c = m.cand;
  c[0] = x0; c[1] = y0; c[2] = x1; c[3] = y1;
  return hurtOverlap(m, d, c, 0);
}
// a trap hit: p's hit record h lands on d (contact cx, cy). Touches nothing on p's body (no hit mask, contact,
// hit stop); full rules for d (guard, Perfect Guard, armour, scaling, juggle limit). 1 hit, 2 blocked, 0 nothing.
function traitHit(m, p, d, h, cx, cy) {
  const S = m.S, od = pOff(d);
  if (S[od + P_KO] || !strikeable(m, p, d, h, true)) return 0;
  const hp = S[od + P_HEALTH], bl = S[od + P_BLOCKSTUN];
  applyStrike(m, p, d, h, -2, cx, cy);
  const st = S[od + P_STATE];
  if (st === ST_BLOCK || st === ST_BLOCK_CROUCH) return 2;
  return S[od + P_HEALTH] !== hp || S[od + P_HITSTUN] > 0 || S[od + P_BLOCKSTUN] !== bl || S[od + P_AIR] ? 1 : 0;
}
function traitHitIndex(m, p, name) {
  const T = m.T[p], i = T.idIndex['~hit:' + name];
  return i === undefined ? -1 : T.mv[i * MV_SIZE + MV_HIT0];
}
function traitStartMove(m, p, i, isCancel) { startMove(m, p, i, isCancel ? 1 : 0); }
export const traitApi = { touches: traitTouches, hit: traitHit, hitIndex: traitHitIndex, ghost, startMove: traitStartMove, splat: traitSplat, reflect: traitReflect, fly: traitFly,
  copyIndex: traitCopyIndex, companion: companionOf, decree: traitDecree };

// strong strikes destroy enemy projectiles they touch
function strikeProjectiles(m, a, h) {
  const S = m.S, oa = pOff(a), T = m.T[a], H = T.hits, ho = h * HT_SIZE, c = m.cand;
  const nb = H[ho + HT_NBOX], b0 = H[ho + HT_BOX0];
  for (let e = 0; e < N_ENTS; e++) {
    const eo = eOff(e);
    if (!S[eo + E_ACTIVE] || (S[eo + E_OWNER] & 1) === (a & 1) || S[eo + E_KIND] !== 1) continue;
    const ne = m.T[S[eo + E_DATA]].mv[S[eo + E_MOVE] * MV_SIZE + MV_P_NBOX];
    let hit = false;
    for (let k = 0; k < nb && !hit; k++) {
      worldBox(S[oa + P_X], S[oa + P_Y], S[oa + P_FACING], T.boxes, (b0 + k) * 4, c, 0);
      for (let j = 0; j < ne; j++) {
        entBox(m, e, j, c, 4);
        if (c[0] < c[6] && c[4] < c[2] && c[1] < c[7] && c[5] < c[3]) { contact(c, 0); hit = true; break; }
      }
    }
    if (hit) {
      S[eo + E_ACTIVE] = 0;
      emit(m, E.PROJECTILE_HIT, S[eo + E_OWNER], e, 4, a, (c[12] / 100) | 0, (c[13] / 100) | 0);
    }
  }
}

// ------------------------------------------------------------------------------------------- stage
function objectAction(m, p, dir) {
  const S = m.S, o = pOff(p), area = m.stage.areas[S[G_AREA]];
  if (S[o + P_AIR]) return -1;
  const x = S[o + P_X];
  let best = -1, bestScore = 0x7fffffff;
  for (let k = 0; k < area.objects.length; k++) {
    const ob = area.objects[k];
    if (S[oOff(k) + O_STATE] !== OS_READY) continue;
    const dx = ob.x - x;
    const adx = dx < 0 ? 0 - dx : dx;
    if (adx > ob.reach) continue;
    if (ob.users === 1 && m.F[p].mass < m.R.heavyMass) continue;
    if (ob.users === 2 && m.F[p].mass >= m.R.heavyMass) continue;
    const score = adx * 2 + (dx * S[o + P_FACING] >= 0 ? 0 : 1);
    if (score < bestScore) { bestScore = score; best = k; }
  }
  if (best < 0) return -1;
  const ob = area.objects[best];
  const act = (BACKSET & (1 << dir)) && ob.actB >= 0 ? ob.actB : ob.actN;
  if (act < 0) return -1;
  m.cand[17] = best;
  return m.T[p].nFighter + act;
}

function startObjectAction(m, p, i) {
  const S = m.S, o = pOff(p), mv = m.T[p].mv, io = i * MV_SIZE;
  const k = m.cand[17];
  S[o + P_OBJ] = k + 1;
  const oo = oOff(k);
  S[oo + O_USER] = p;
  S[oo + O_USES]++;
  if (mv[io + MV_CONSUME]) { S[oo + O_STATE] = OS_GONE; S[oo + O_T] = mv[io + MV_RESPAWN] > 0 ? mv[io + MV_RESPAWN] : 0x3fffffff; }
  else if (mv[io + MV_COOLDOWN] > 0) { S[oo + O_STATE] = OS_COOLDOWN; S[oo + O_T] = mv[io + MV_COOLDOWN]; }
  else { S[oo + O_STATE] = OS_BUSY; S[oo + O_T] = mv[io + MV_TOTAL]; }
  if (mv[io + MV_USES] > 0 && S[oo + O_USES] >= mv[io + MV_USES]) { S[oo + O_STATE] = OS_GONE; S[oo + O_T] = 0x3fffffff; }
  emit(m, E.INTERACT, p, k, m.stage.areas[S[G_AREA]].objects[k].kindIndex, i, 0, 0);
}

function updateObjects(m) {
  const S = m.S;
  for (let k = 0; k < N_OBJS; k++) {
    const oo = oOff(k);
    if (S[oo + O_STATE] === OS_READY) continue;
    if (S[oo + O_T] > 0 && S[oo + O_T] < 0x3fffffff) S[oo + O_T]--;
    if (S[oo + O_T] === 0) { S[oo + O_STATE] = OS_READY; S[oo + O_USER] = -1; }
  }
}

function inZone(m, d) {
  const S = m.S, b = m.stage.areas[S[G_AREA]].brk;
  if (!b || ((S[G_BROKEN] >> S[G_AREA]) & 1)) return false;
  const x = S[pOff(d) + P_X];
  if (b.part === 2) return x >= b.zone0 && x <= b.zone1;
  const side = x >= 0 ? 1 : -1;
  if (b.side !== 0 && b.side !== side) return false;
  const dist = S[G_HALFW] - (x < 0 ? 0 - x : x);
  return dist >= b.zone0 && dist <= b.zone1;
}

function addCracks(m, d, str) {
  const S = m.S, b = m.stage.areas[S[G_AREA]].brk;
  if (!b || !inZone(m, d)) return;
  S[G_CRACKS] += b.points[str];
  if (S[G_CRACKS] > b.hp) S[G_CRACKS] = b.hp;
}

function checkBreak(m, d, knock, superLast) {
  const S = m.S, b = m.stage.areas[S[G_AREA]].brk;
  if (!b || S[G_PENDING_BREAK] || !inZone(m, d)) return;
  if ((S[G_CRACKS] >= b.hp && b.breakOn[knock]) || (superLast && b.superBreaks)) S[G_PENDING_BREAK] = 1 + d;
}

function wallCrack(m, d) {
  const S = m.S, b = m.stage.areas[S[G_AREA]].brk;
  if (!b || b.part !== 1 || S[G_PENDING_BREAK] || !inZone(m, d)) return;
  if (S[G_CRACKS] >= b.hp && b.breakOn[KN_WALLSPLAT]) S[G_PENDING_BREAK] = 1 + d;
}

function floorCrackOnLanding(m, d, hard) {
  const S = m.S, b = m.stage.areas[S[G_AREA]].brk;
  if (!b || b.part !== 2 || S[G_PENDING_BREAK] || !inZone(m, d)) return;
  const kn = hard === 2 ? KN_BOUNCE : (hard ? KN_HARD : KN_DOWN);
  if (S[G_CRACKS] >= b.hp && b.breakOn[kn]) S[G_PENDING_BREAK] = 1 + d;
}

function doBreak(m) {
  const S = m.S;
  const d = S[G_PENDING_BREAK] - 1, a = opp(d);
  S[G_PENDING_BREAK] = 0;
  const from = S[G_AREA], b = m.stage.areas[from].brk;
  if (!b || ((S[G_BROKEN] >> from) & 1)) return;
  S[G_BROKEN] |= 1 << from;
  const od = pOff(d), oa = pOff(a);
  emit(m, b.part === 2 ? E.FLOOR_BREAK : E.WALL_BREAK, a, from, b.to, S[od + P_X] >= 0 ? 1 : -1,
    (S[od + P_X] / 100) | 0, (S[od + P_Y] / 100) | 0);
  emit(m, E.ANNOUNCE, a, E.ANN_BREAK, b.part, 0, 0, 0);
  S[G_NEXT_AREA] = b.to;
  if (S[od + P_KO] || S[oa + P_KO]) return; // the KO stands; the next round starts in the new area
  S[G_TRANS_T] = b.frames;
  S[G_TRANS_BY] = a;
  S[G_TRANS_TO] = b.to;
  S[G_TRANS_KIND] = b.part;
  S[G_TRANS_SIDE] = S[oa + P_X] <= S[od + P_X] ? 1 : -1; // +1: attacker on the left
  S[G_PHASE] = PH_TRANSITION; S[G_PHASE_T] = 0;
  for (let p = 0; p < 2; p++) if (S[pOff(p) + P_SUPER_MOVE]) endSuper(m, p);
}

function transitionStep(m) {
  const S = m.S, R = m.R;
  if (--S[G_TRANS_T] > 0) return;
  const a = S[G_TRANS_BY], d = opp(a), oa = pOff(a), od = pOff(d);
  const from = S[G_AREA];
  const b = m.stage.areas[from].brk;
  setArea(m, S[G_TRANS_TO]);
  clearEntities(m);
  const sgn = S[G_TRANS_SIDE];
  // the fall counts as the next hit of the combo
  let dmg = b ? b.damage : R.transDamageDefault;
  if (R.transScaled) dmg = scaleDamage(m, a, dmg, KIND_SPECIAL, 3, 0, 0);
  if (dmg > R.transDamageMax) dmg = R.transDamageMax;
  if (b && !b.canKO && dmg >= S[od + P_HEALTH]) dmg = S[od + P_HEALTH] - 1;
  dealDamage(m, a, d, dmg);
  S[oa + P_COMBO_DMG] += dmg;
  gainMeter(m, a, b ? b.meterA : 100);
  gainMeter(m, d, b ? b.meterD : 150);
  endCombo(m, d);
  for (let p = 0; p < 2; p++) {
    const o = pOff(p);
    S[o + P_Y] = 0; S[o + P_VX] = 0; S[o + P_VY] = 0; S[o + P_AIR] = 0;
    S[o + P_MOVE] = -1; S[o + P_HITSTOP] = 0; S[o + P_PUSH_N] = 0;
    S[o + P_HITSTUN] = 0; S[o + P_BLOCKSTUN] = 0; S[o + P_SUPER_MOVE] = 0;
  }
  S[oa + P_X] = sgn * (b ? b.arriveA : -22000);
  S[od + P_X] = sgn * (b ? b.arriveD : 13000);
  setState(m, a, ST_IDLE);
  markFree(m, a);
  if (S[od + P_KO]) setState(m, d, ST_KO);
  else {
    setState(m, d, ST_KNOCKDOWN);
    S[od + P_KD_T] = b ? b.arriveWake : 30;
    S[od + P_KD_HARD] = 1;
    S[od + P_WAKE_OPT] = E.WAKE_NORMAL;
  }
  S[G_SUPER_BY] = -1;
  faceEachOther(m, true);
  S[G_PHASE] = PH_FIGHT; S[G_PHASE_T] = 0;
  emit(m, E.STAGE_TRANSITION, a, S[G_AREA], from, S[G_TRANS_KIND], 0, 0);
  if (S[od + P_KO]) { koEvent(m, d, a, 0); afterFrame(m); }
}

// ------------------------------------------------------------------------------------------- Vow
function startVow(m, a) {
  const S = m.S, R = m.R;
  S[G_VOW_USED] = 1;
  S[G_VOW_STAGE] = 1; S[G_VOW_T] = R.vowStart;
  S[G_VOW_BY] = a;
  S[G_VOW_STAKE0] = 0; S[G_VOW_STAKE1] = 0; S[G_VOW_LOCK0] = 0; S[G_VOW_LOCK1] = 0;
  S[G_VOW_WINNER] = -1; S[G_VOW_CHOICE] = 0; S[G_VOW_AMOUNT] = 0;
  S[G_PHASE] = PH_VOW; S[G_PHASE_T] = 0;
  clearEntities(m);
  for (let p = 0; p < 2; p++) {
    const o = pOff(p);
    if (S[o + P_SUPER_MOVE]) endSuper(m, p);
    S[o + P_HITSTOP] = 0;
  }
  emit(m, E.VOW_START, a, R.vowStake, 0, 0, 0, 0);
  emit(m, E.ANNOUNCE, a, E.ANN_VOW, 0, 0, 0, 0);
}

// stages: 1 start, 2 stake (L/M/H = 1/2/3 bars, hidden, last press counts), 3 reveal, 4 choose (winner: L mend, H strike), 5 resolve
function vowStep(m) {
  const S = m.S, R = m.R;
  for (let p = 0; p < 2; p++) {
    const o = pOff(p);
    if (S[o + P_STATE] !== ST_VOW) { setState(m, p, ST_VOW); S[o + P_MOVE] = -1; S[o + P_VX] = 0; S[o + P_VY] = 0; }
    S[o + P_STATE_T]++;
  }
  const stage = S[G_VOW_STAGE];
  if (stage === 2) {
    for (let p = 0; p < 2; p++) {
      const pr = S[pOff(p) + P_PRESS];
      let s = 0;
      if (pr & B_H) s = 3; else if (pr & B_M) s = 2; else if (pr & B_L) s = 1;
      if (s > 0) {
        const bars = (S[pOff(p) + P_METER] / R.bar) | 0;
        if (s > bars) s = bars;
        S[G_VOW_STAKE0 + p] = s;
        S[G_VOW_LOCK0 + p] = 1;
      }
    }
  } else if (stage === 4) {
    const w = S[G_VOW_WINNER];
    if (w >= 0) {
      const pr = S[pOff(w) + P_PRESS];
      if (pr & B_L) S[G_VOW_CHOICE] = 1; else if (pr & B_H) S[G_VOW_CHOICE] = 2;
    }
  }
  if (--S[G_VOW_T] > 0) return;
  if (stage === 1) { S[G_VOW_STAGE] = 2; S[G_VOW_T] = R.vowStake; return; }
  if (stage === 2) {
    const s0 = S[G_VOW_STAKE0], s1 = S[G_VOW_STAKE1];
    const w = s0 > s1 ? 0 : (s1 > s0 ? 1 : (R.vowTieInitiator ? S[G_VOW_BY] : -1));
    S[G_VOW_WINNER] = w;
    const o0 = pOff(0), o1 = pOff(1);
    S[o0 + P_METER] -= s0 * R.bar; S[o1 + P_METER] -= s1 * R.bar;
    if (S[o0 + P_METER] < 0) S[o0 + P_METER] = 0;
    if (S[o1 + P_METER] < 0) S[o1 + P_METER] = 0;
    let amt = R.vowBase + R.vowPerBar * (s0 + s1);
    if (amt > R.vowMax) amt = R.vowMax;
    S[G_VOW_AMOUNT] = amt;
    S[G_VOW_STAGE] = 3; S[G_VOW_T] = R.vowReveal;
    return;
  }
  if (stage === 3) { S[G_VOW_STAGE] = 4; S[G_VOW_T] = R.vowChoose; return; }
  if (stage === 4) {
    const w = S[G_VOW_WINNER];
    let choice = S[G_VOW_CHOICE];
    const amt = S[G_VOW_AMOUNT];
    if (w >= 0) {
      const ow = pOff(w), ol = pOff(1 - w);
      if (choice === 0) {
        // no choice made: mend if behind, strike if ahead
        const x = S[ow + P_HEALTH] * S[ol + P_HEALTH_MAX], y = S[ol + P_HEALTH] * S[ow + P_HEALTH_MAX];
        choice = x < y ? 1 : 2;
      }
      if (choice === 1) {
        S[ow + P_HEALTH] += amt;
        if (S[ow + P_HEALTH] > S[ow + P_HEALTH_MAX]) S[ow + P_HEALTH] = S[ow + P_HEALTH_MAX];
        if (R.vowMendClears) S[ow + P_RED] = 0;
        else addRed(m, w, 0);
      } else {
        let dmg = amt;
        if (!R.vowStrikeKo && dmg >= S[ol + P_HEALTH]) dmg = S[ol + P_HEALTH] - 1;
        dealDamage(m, w, 1 - w, dmg);
      }
    }
    S[G_VOW_CHOICE] = w >= 0 ? choice : 0;
    emit(m, E.VOW_RESULT, w, w, S[G_VOW_STAKE0], S[G_VOW_STAKE1], w >= 0 ? choice : 0, w >= 0 ? amt : 0);
    S[G_VOW_STAGE] = 5; S[G_VOW_T] = R.vowResolve;
    return;
  }
  if (stage === 5) {
    S[G_VOW_STAGE] = 0;
    const o0 = pOff(0), o1 = pOff(1);
    const mid = (S[o0 + P_X] + S[o1 + P_X]) >> 1;
    const half = R.vowResetDist >> 1;
    const left = S[o0 + P_X] <= S[o1 + P_X] ? 0 : 1;
    let lx = mid - half, rx = mid + half;
    const hw = S[G_HALFW] - 4000;
    if (lx < -hw) { rx += -hw - lx; lx = -hw; }
    if (rx > hw) { lx -= rx - hw; rx = hw; }
    S[pOff(left) + P_X] = lx; S[pOff(1 - left) + P_X] = rx;
    for (let p = 0; p < 2; p++) {
      const o = pOff(p);
      S[o + P_Y] = 0; S[o + P_AIR] = 0; S[o + P_VX] = 0; S[o + P_VY] = 0;
      setState(m, p, ST_IDLE);
      endCombo(m, p);
      markFree(m, p);
    }
    faceEachOther(m, true);
    S[G_PHASE] = PH_FIGHT; S[G_PHASE_T] = 0;
  }
}

// ------------------------------------------------------------------------------------------- helpers for tools/tests
export function moveIndex(m, p, id) {
  const i = m.T[p].idIndex[id];
  return i === undefined ? -1 : i;
}
export const internals = { invulnOf, isCrouching, resolve, isPunishable, cancelOpen };
