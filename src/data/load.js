// League of Justice: data loader. Owner: sim.
// Turns fighter / stage / rules JSON into compact integer tables once, outside the round.
// No I/O: takes parsed JSON. Runs in Node and the browser.
//
//   compileRules(json)                 -> R   (integers, defaults filled in; R.json = source)
//   compileFighter(json, rules)        -> compiled fighter (keeps .json = the source)
//   compileStage(json, rules)          -> compiled stage (keeps .json)
//   compileMoveTable(moves, rules, ex, traitVars) -> move table (used by the two above and by createMatch)

import {
  KIND_NORMAL, KIND_COMMAND, KIND_SPECIAL, KIND_OATH, KIND_SUPER, KIND_THROW, KIND_TRAIT, KIND_VOW, KIND_AIR, KIND_INTERACT,
} from '../sim/events.js';
import {
  KN_NONE, KN_DOWN, KN_HARD, KN_LAUNCH, KN_WALLSPLAT, KN_BOUNCE, KN_SPIN,
  GU_HIGH, GU_MID, GU_LOW, GU_OVERHEAD, GU_UNBLOCKABLE, GU_THROW,
  IV_STRIKE, IV_THROW, IV_PROJECTILE, IV_ALL,
  CF_CHAIN, CF_SPECIAL, CF_SUPER, CF_JUMP, CF_TRAIT, CF_DASH, CF_THROW, CF_INTERACT,
} from '../sim/layout.js';

const CM = 100; // units per cm
const cm = (v) => Math.round((+v || 0) * CM);
const int = (v, d) => (v === undefined || v === null || v === '' || isNaN(+v)) ? d : Math.round(+v);
const num = (v, d) => (v === undefined || v === null || isNaN(+v)) ? d : +v;

// ---------------------------------------------------------------- rules
export function compileRules(json) {
  if (json && json.compiledRules) return json;
  const j = json || {};
  const r = j.round || {}, hs = j.hitstop || {}, pb = j.pushback || {}, dm = j.damage || {}, ch = j.counterHit || {};
  const pu = j.punish || {}, ju = j.juggle || {}, gr = j.gravity || {}, kd = j.knockdown || {}, th = j.throw || {};
  const pg = j.perfectGuard || {}, pgr = pg.rewards || {}, pgw = pg.whiff || {}, ba = j.breakaway || {}, me = j.meter || {};
  const ca = j.cancel || {}, inp = j.input || {}, mv = j.movement || {}, wa = j.wall || {}, wb = wa.break || {};
  const fl = j.floor || {}, bo = j.bounce || {}, sp = j.spin || {}, ar = j.armor || {}, pr = j.projectile || {};
  const vo = j.vow || {}, si = j.stageInteract || {}, tr = j.training || {}, he = j.health || {}, rec = he.recoverable || {};
  const gu = j.guard || {}, su = j.super || {}, tn = j.transition || {};
  const minP = dm.minimumPercent || {};
  const arr = (a, n, d) => { const out = new Int32Array(n); for (let i = 0; i < n; i++) out[i] = int(a && a[i], d[i] !== undefined ? d[i] : d[d.length - 1]); return out; };
  const scaling = dm.comboScaling || [100, 100, 80, 70, 60, 50, 45, 40, 35, 30, 25, 20];
  return {
    compiledRules: true,
    json: j,
    roundFrames: int(r.frames, int(r.seconds, 90) * 60),
    winsNeeded: int(r.winsNeeded, 2),
    maxRounds: int(r.maxRounds, 5),
    introFrames: int(r.introFrames, 90),
    fightCallFrames: int(r.fightCallFrames, 30),
    koSlowFrames: int(r.koSlowFrames, 60),
    koSlowPercent: int(r.koSlowPercent, 35),
    roundEndFrames: int(r.roundEndFrames, 150),
    carryMeter: r.carryMeter !== false,
    startMeter: int(r.startMeter, 0),
    resetDistance: cm(num((r.resetPositions || {}).distance, 240)),
    healthDefault: int(he.default, 10000),
    redFromChip: int(rec.fromChip, 100),
    redFromArmor: int(rec.fromArmor, 100),
    redRegenDelay: int(rec.regenDelay, 120),
    redRegen: int(rec.regenPerFrame, 4),
    redCleanBurns: rec.cleanHitBurns !== false,
    highWhiffsOnCrouch: gu.highWhiffsOnCrouch !== false,
    airBlock: gu.airBlock === true,
    jumpAttackGuard: guardCode(gu.jumpAttackDefault || 'overhead'),
    proximityGuard: cm(num(gu.proximityGuardCm, 220)),
    blockstunMin: int(gu.blockstunMin, 6),
    hitByStrength: arr(hs.hitByStrength, 5, [5, 7, 10, 11, 14]),
    blockByStrength: arr(hs.blockByStrength, 5, [4, 6, 8, 9, 10]),
    hitstopCounter: int(hs.counterBonus, 2),
    hitstopPunish: int(hs.punishBonus, 1),
    hitstopMax: int(hs.max, 14),
    hitstopKo: int(hs.koFrames, 24),
    hitstopPG: int(hs.perfectGuard, 12),
    hitstopThrow: int(hs.throwConnect, 6),
    hitstopSplat: int(hs.wallSplat, 10),
    hitstopWallBreak: int(hs.wallBreak, 14),
    pushFrames: Math.max(1, int(pb.pushFrames, 8)),
    wallTransfer: int(pb.wallTransfer, 100),
    airHitPush: int(pb.airHitPushPercent, 50),
    comboPushGrowth: int(pb.comboPushGrowth, 8),
    maxComboPush: int(pb.maxComboPushPercent, 200),
    scaling: arr(scaling, scaling.length, scaling),
    // indexed by KIND_*: normal command special oath super throw trait vow air interact
    minPct: new Int32Array([int(minP.normal, 10), int(minP.command, 10), int(minP.special, 15), int(minP.oath, 20),
      int(minP.super, 40), int(minP.throw, 100), int(minP.trait, 10), int(minP.vow, 100), int(minP.air, 10), int(minP.interact, 10)]),
    starterPct: arr(dm.starterPercent, 5, [85, 95, 100, 100, 100]),
    superMinTotal: int(dm.superMinTotalPercent, 30),
    throwScaledStart: int(dm.throwStartsScaledCombo, 70),
    counterDmg: int(ch.damagePercent, 120),
    counterStun: arr(ch.hitstunBonusByStrength, 5, [2, 4, 6, 6, 0]),
    counterHeavySpin: (ch.heavyCounterKnock || 'spin') === 'spin',
    spinHitstun: int(ch.spinHitstun, int(sp.frames, 40)),
    counterMeter: int(ch.meterBonusPercent, 50),
    punishDmg: int(pu.damagePercent, 110),
    punishStun: int(pu.hitstunBonus, 2),
    punishMeter: int(pu.meterBonusPercent, 100),
    punishNoEscape: pu.throwNoEscape !== false,
    juggleLimit: int(ju.limit, 6),
    launcherStarts: int(ju.launcherStarts, 1),
    jugGravPct: int(ju.gravityPerHitPercent, 8),
    jugGravMax: int(ju.maxGravityPercent, 180),
    launchDecay: int(ju.launchDecayPerHitPercent, 6),
    minLaunch: int(ju.minLaunchPercent, 55),
    airHitstunMin: int(ju.airHitstunMin, 12),
    fallVy: cm(num(ju.fallVy, 3)),
    airDefaultLaunchX: cm(num((ju.airDefaultLaunch || [])[0], 2)),
    airDefaultLaunchY: cm(num((ju.airDefaultLaunch || [])[1], 3)),
    bounceOnce: ju.groundBounceOncePerCombo !== false,
    splatOnce: ju.wallSplatOncePerCombo !== false,
    comboTimeLimit: int(ju.comboTimeLimit, 300),
    comboDecayAfter: int((ju.comboTimeDecay || {}).afterFrames, 180),
    comboDecayEvery: Math.max(1, int((ju.comboTimeDecay || {}).everyFrames, 30)),
    comboDecayMinus: int((ju.comboTimeDecay || {}).hitstunMinus, 1),
    hitGravity: cm(num(gr.hitGravity, 0.55)),
    maxFall: cm(num(gr.maxFall, 14)),
    kdDownGround: int((kd.down || {}).groundFrames, 36),
    kdDownWake: int((kd.down || {}).wakeFrames, 16),
    kdHardGround: int((kd.hard || {}).groundFrames, 54),
    kdHardWake: int((kd.hard || {}).wakeFrames, 18),
    throwImmuneWake: int(kd.throwImmuneAfterWake, 4),
    throwImmuneStun: int(kd.throwImmuneAfterStun, 4),
    quickWindow: int(kd.quickWindow, 12),
    quickGround: int(kd.quickGroundFrames, 14),
    backRiseFrames: int((kd.backRise || {}).frames, 30),
    backRiseDist: cm(num((kd.backRise || {}).distance, 90)),
    delayFrames: int(kd.delayFrames, 14),
    throwEscape: int(th.escapeWindow, 7),
    throwEscapePush: cm(num(th.escapePush, 80)),
    throwEscapeRec: int(th.escapeRecovery, 20),
    throwEscapeStop: int(th.escapeHitstop, 8),
    pgWindow: int(pg.window, 4),
    pgProjWindow: int(pg.projectileWindow, 6),
    pgWhileBlocking: pg.whileBlocking !== false,
    pgAttackerPush: cm(num(pgr.attackerPushCm, 40)),
    pgLockMin: int(pgr.attackerLockMin, 10),
    pgMeter: int(pgr.defenderMeter, int(me.perfectGuardGain, 80)),
    pgWhiffRec: int(pgw.recovery, 18),
    pgLockout: int(pgw.lockout, 30),
    baCost: int(ba.cost, int(me.breakawayCost, 2000)),
    baMinHits: int(ba.minComboHits, 2),
    baInvuln: int(ba.invulnFrames, 26),
    baTotal: int(ba.totalFrames, 26),
    baPush: cm(num(ba.attackerPushCm, 180)),
    baLaunchX: cm(num((ba.attackerLaunch || [])[0], -7)),
    baLaunchY: cm(num((ba.attackerLaunch || [])[1], 7)),
    baStun: int(ba.attackerStunFrames, 34),
    baCooldown: int(ba.cooldownFrames, 600),
    baMax: int(ba.maxPerRound, 1),
    baFreeze: int(ba.freezeFrames, 8),
    baButtons: buttonsOf(ba.input || 'GX'),
    meterMax: int(me.max, 4000),
    bar: int(me.bar, 1000),
    oathCost: int(me.oathCost, 1000),
    superCost: int(me.superCost, 4000),
    defenderMeterPct: int(me.defenderPercent, 50),
    hitMeterPct: int(me.hitGainPercent, 100),
    blockMeterPct: int(me.blockGainPercent, 100),
    whiffSpecialMeter: int(me.whiffSpecial, 10),
    walkMeterEvery: Math.max(1, int(me.walkForwardEvery, 8)),
    walkMeterGain: int(me.walkForwardGain, 1),
    throwEscapeMeter: int(me.throwEscapeGain, 30),
    noGainOwnSuper: me.noGainDuringOwnSuper !== false,
    superFlash: int(su.flashFrames, 40),
    cancelGrace: int(ca.cancelGrace, 2),
    chainOnce: ca.chainOnce !== false,
    specialToSuper: ca.specialToSuper !== false,
    buffer: int(inp.buffer, 8),
    linkWindow: int(inp.linkWindow, 5),
    pairWindow: int(inp.pairWindow, 2),
    motionWindow: int(inp.motionWindow, 15),
    doubleWindow: int(inp.doubleMotionWindow, 24),
    chargeFrames: int(inp.chargeFrames, 40),
    chargeGrace: 8,
    maxDist: cm(num(mv.maxDistance, 520)),
    landRec: int(mv.landingRecovery, 3),
    landRecAttack: int(mv.landingRecoveryAfterAirAttack, 4),
    landRecEmpty: int(mv.jumpLandingRecoveryEmpty, 3),
    prejumpThrowInvuln: mv.prejumpInvulnThrow !== false,
    splatWindow: int(wa.splatWindow, 20),
    splatSpeed: cm(num(wa.splatSpeed, 6)),
    splatFrames: int(wa.splatFrames, 34),
    slideFrames: int(wa.slideFrames, 16),
    splatDamage: int(wa.splatDamage, 200),
    splatJuggle: int(wa.splatJugglePoints, 1),
    wallHp: int(wb.hp, 3),
    wallBonus: int(wb.bonusDamage, 500),
    transitionFrames: int(wb.transitionFrames, 120),
    floorBonus: int(fl.bonusDamage, 500),
    bounceVy: cm(num(bo.bounceVy, 7)),
    bounceVx: cm(num(bo.bounceVx, -1)),
    bounceJuggle: int(bo.bounceJugglePoints, 1),
    spinFrames: int(sp.frames, 40),
    armorToRed: int(ar.damageToRecoverable, 100),
    projClashHp: int(pr.clashLoseHp, 1),
    projStrikeStr: int(pr.strikeDestroysAtStrength, 3),
    projMax: int(pr.maxPerFighter, 1),
    projClashStop: int(pr.hitstopOnClash, 6),
    vowAfter: int(vo.availableAfterFrames, 600),
    vowStart: int(vo.startFrames, 40),
    vowStake: int(vo.stakeFrames, 120),
    vowReveal: int(vo.revealFrames, 60),
    vowChoose: int(vo.chooseFrames, 60),
    vowResolve: int(vo.resolveFrames, 90),
    vowTieInitiator: (vo.tieWinner || 'initiator') === 'initiator',
    vowBase: int(vo.rewardBase, 600),
    vowPerBar: int(vo.rewardPerBarStaked, 400),
    vowMax: int(vo.rewardMax, 3000),
    vowStrikeKo: vo.strikeCanKo === true,
    vowMendClears: vo.mendClearsRecoverable !== false,
    vowResetDist: cm(num(vo.resetDistance, 260)),
    interactReach: cm(num(si.reach, 120)),
    heavyMass: num((j.interact || {}).heavyMass, 1.2),
    trainingRecover: int(tr.dummyRecoverFrames, 30),
    transDamageMax: int(tn.damageMax, 1000),
    transDamageDefault: int(tn.damageDefault, 800),
    transScaled: tn.scaled !== false,
    transCanKo: tn.canKo !== false,
    tag: compileTagRules(j.tag || {}, r),
  };
}

// rules.tag (owner: combat). Defaults until combat writes the block.
function compileTagRules(t, r) {
  return {
    redPercent: int(t.redPercent, 50),
    recoverPerFrame: int(t.recoverPerFrame, 4),
    recoverDelay: int(t.recoverDelayFrames, 60),
    chipIsRed: t.chipIsRed !== false,
    cancelCost: int(t.tagCancelCost, 1000),
    neutralRecovery: int(t.tagNeutralRecovery, 4),
    enterSpeed: cm(num(t.enterSpeed, 14)),
    enterFrames: int(t.enterFrames, 18),
    entryFrom: cm(num(t.entryFrom, 300)),
    entryRange: cm(num(t.entryRange, 20)),     // neutral entry: attacks once its move's own travel brings it this close
    cancelStunPad: int(t.cancelStunPad, 2),   // tag cancel from a hit: the defender's hit stun lasts entry startup + this
    leaveFrames: int(t.leaveFrames, 24),
    leaveSpeed: cm(num(t.leaveSpeed, 8)),
    tagCooldown: int(t.tagCooldown, 90),
    assistCooldown: int(t.assistCooldown, 300),
    assistHitCdPct: int(t.assistHitCooldownPercent, 200),
    assistJumpIn: int(t.assistJumpInFrames, 12),
    assistLeave: int(t.assistLeaveFrames, 18),
    assistDamagePct: int(t.assistDamagePercent, 80),
    assistMeterPct: int(t.assistMeterPercent, 50),
    assistFrom: cm(num(t.assistFrom, 220)),
    assistBehind: cm(num(t.assistBehind, 80)),
    koEnterFrames: int(t.koEnterFrames, 60),
    koEnterInvuln: int(t.koEnterInvuln, 30),
    roundFrames: int(t.roundFrames, int(t.roundSeconds, int(r.seconds, 90)) * 60),
    duoSuperCost: int(t.duoSuperCost, 2000),
  };
}

function guardCode(s) {
  switch (s) {
    case 'high': return GU_HIGH;
    case 'low': return GU_LOW;
    case 'overhead': return GU_OVERHEAD;
    case 'unblockable': return GU_UNBLOCKABLE;
    case 'throw': return GU_THROW;
    default: return GU_MID;
  }
}
function knockCode(s) {
  switch (s) {
    case 'down': return KN_DOWN;
    case 'hard': return KN_HARD;
    case 'launch': return KN_LAUNCH;
    case 'wallsplat': return KN_WALLSPLAT;
    case 'bounce': return KN_BOUNCE;
    case 'spin': return KN_SPIN;
    default: return KN_NONE;
  }
}
export function kindCode(s) {
  switch (s) {
    case 'command': return KIND_COMMAND;
    case 'special': return KIND_SPECIAL;
    case 'oath': return KIND_OATH;
    case 'super': return KIND_SUPER;
    case 'throw': return KIND_THROW;
    case 'trait': return KIND_TRAIT;
    case 'vow': return KIND_VOW;
    case 'air': return KIND_AIR;
    case 'interact': return KIND_INTERACT;
    default: return KIND_NORMAL;
  }
}
function invCode(s) {
  switch (s) { case 'strike': return IV_STRIKE; case 'throw': return IV_THROW; case 'projectile': return IV_PROJECTILE; default: return IV_ALL; }
}
const BTN = { L: 1, M: 2, H: 4, T: 8, X: 16, G: 32, I: 64 };
export function buttonsOf(s) {
  let b = 0;
  for (const c of String(s || '')) if (BTN[c]) b |= BTN[c];
  return b;
}

// ---------------------------------------------------------------- motions
// Motions are sequences of required numpad direction sets (diagonals that may be skipped are left out).
// Bit d of a set = numpad direction d accepted.
const D = (...ds) => ds.reduce((a, d) => a | (1 << d), 0);
export const MOTIONS = [
  null,
  { id: '236', steps: [D(2), D(6)], double: false },
  { id: '214', steps: [D(2), D(4)], double: false },
  { id: '623', steps: [D(6, 3), D(2, 1), D(3)], double: false },
  { id: '421', steps: [D(4, 1), D(2, 3), D(1)], double: false },
  { id: '41236', steps: [D(4), D(2), D(6)], double: false },
  { id: '63214', steps: [D(6), D(2), D(4)], double: false },
  { id: '22', steps: [D(2), D(4, 5, 6, 7, 8, 9), D(2)], double: false },
  { id: '236236', steps: [D(2), D(6), D(2), D(6)], double: true },
  { id: '214214', steps: [D(2), D(4), D(2), D(4)], double: true },
  { id: '[4]6', charge: 1, final: D(6, 9, 3) },
  { id: '[2]8', charge: 2, final: D(7, 8, 9) },
];
export const MOTION_BY_ID = {};
for (let i = 1; i < MOTIONS.length; i++) MOTION_BY_ID[MOTIONS[i].id] = i;
export const N_MOTIONS = MOTIONS.length;
// priority of motions (bigger first)
const MOTION_PRIO = [0, 20, 20, 30, 30, 40, 40, 15, 50, 50, 25, 25];

// direction requirement sets for single digits
const DIRSET = {
  '1': D(1), '2': D(1, 2, 3), '3': D(3), '4': D(4), '5': D(4, 5, 6), '6': D(6), '7': D(7), '8': D(7, 8, 9), '9': D(9),
};
export const ANYDIR = D(1, 2, 3, 4, 5, 6, 7, 8, 9);

export function parseInput(str) {
  let s = String(str || '').trim();
  let air = false;
  if (s.startsWith('j.')) { air = true; s = s.slice(2); }
  let motion = 0, dirs = ANYDIR, digits = '';
  if (s[0] === '[') {
    const close = s.indexOf(']');
    const id = s.slice(0, close + 2);
    motion = MOTION_BY_ID[id] || 0;
    s = s.slice(close + 2);
  } else {
    let k = 0;
    while (k < s.length && s[k] >= '0' && s[k] <= '9') k++;
    digits = s.slice(0, k);
    s = s.slice(k);
    if (digits.length > 1) {
      motion = MOTION_BY_ID[digits] || 0;
      if (!motion) dirs = DIRSET[digits[digits.length - 1]] || ANYDIR;
    } else if (digits.length === 1) {
      dirs = DIRSET[digits];
    }
  }
  if (air && dirs === DIRSET['5']) dirs = ANYDIR;
  const buttons = buttonsOf(s);
  return { air, motion, dirs, buttons, digits };
}

// ---------------------------------------------------------------- move tables
let k = 0;
const f = () => k++;
export const MV_KIND = f(), MV_FROM = f(), MV_STARTUP = f(), MV_ACTIVE = f(), MV_RECOVERY = f(), MV_TOTAL = f(),
  MV_HIT0 = f(), MV_NHIT = f(), MV_CANCEL = f(), MV_CHAIN0 = f(), MV_NCHAIN = f(), MV_MSEG0 = f(), MV_NMSEG = f(),
  MV_ISEG0 = f(), MV_NISEG = f(), MV_ASEG0 = f(), MV_NASEG = f(), MV_COST = f(), MV_BTN = f(), MV_PAIR = f(),
  MV_MOTION = f(), MV_DIRS = f(), MV_STR = f(), MV_THROW = f(), MV_THROW_FRAMES = f(), MV_REL_VX = f(), MV_REL_VY = f(),
  MV_ESCAPE = f(), MV_PROJ = f(), MV_P_SPAWN = f(), MV_P_SPEED = f(), MV_P_LIFE = f(), MV_P_HP = f(), MV_P_HIT = f(),
  MV_P_BOX0 = f(), MV_P_NBOX = f(), MV_P_VY = f(), MV_P_GRAV = f(), MV_P_OX = f(), MV_P_OY = f(), MV_LANDREC = f(),
  MV_AIR_FROM = f(), MV_AIR_TO = f(), MV_LAND = f(), MV_BACKTHROW = f(), MV_HOLD = f(), MV_PRIO = f(), MV_HURT0 = f(),
  MV_NHURT = f(), MV_P_ORIGIN = f(), MV_P_OWNERHIT = f(), MV_CONSUME = f(), MV_RESPAWN = f(), MV_COOLDOWN = f(),
  MV_USES = f(), MV_CANCEL_FROM = f(), MV_ONHIT = f(), MV_ONBLOCK = f(), MV_P_MAX = f(), MV_AIRMOVE = f(),
  MV_CROSSOVER = f(), MV_EXIT_AIR = f(), MV_EXIT_VX = f(), MV_EXIT_VY = f(), MV_AIRLOCK = f(), MV_THROW_DMG_AT = f(),
  MV_LAST_HIT_AT = f(), MV_CLOSE = f(), MV_CHAIN_ONLY = f(), MV_UNTIL_LAND = f(), MV_REQ_VAR = f(), MV_REQ_MIN = f(), MV_REQ_MAX = f(),
  MV_REQ_SPEND = f(), MV_P_GROUND = f(), MV_P_HITSMAX = f(), MV_P_HITEVERY = f(), MV_P_COUNT = f(), MV_P_SPREAD0 = f(),
  MV_P_BOTH = f(), MV_CARRY = f(), MV_SPENDS = f(), MV_VOW = f(), MV_FOLLOW = f(), MV_HAS_LANDING = f(), MV_HAS_HITS = f(),
  // projectile.fake (+ looksLike: move index drawn instead), feint [from, to], counter {window, strikesOnly, delay, recovery, catchStop, hit}
  MV_P_FAKE = f(), MV_P_LOOKS = f(), MV_FEINT0 = f(), MV_FEINT1 = f(), MV_CTR = f(), MV_CTR_W0 = f(), MV_CTR_W1 = f(),
  MV_CTR_DELAY = f(), MV_CTR_STOP = f(), MV_CTR_HIT = f();
export const MV_SIZE = 112;
k = 0;
export const HT_AT = f(), HT_LEN = f(), HT_BOX0 = f(), HT_NBOX = f(), HT_DMG = f(), HT_CHIP = f(), HT_GUARD = f(), HT_HITSTUN = f(),
  HT_BLOCKSTUN = f(), HT_HITSTOP = f(), HT_BLOCKSTOP = f(), HT_PUSH_H = f(), HT_PUSH_B = f(), HT_KNOCK = f(),
  HT_LVX = f(), HT_LVY = f(), HT_JUGGLE = f(), HT_M_HIT = f(), HT_M_BLOCK = f(), HT_STR = f(), HT_INDEX = f();
export const HT_SIZE = 24;
// from mask
export const FROM_STAND = 1, FROM_CROUCH = 2, FROM_AIR = 4, FROM_DASH = 8;
// priority by kind: normal command special oath super throw trait vow air interact
const KIND_PRIO = [10, 30, 60, 80, 90, 50, 40, 70, 20, 35];

function cancelMask(list) {
  let c = 0;
  for (const s of list || []) {
    switch (s) {
      case 'chain': c |= CF_CHAIN; break;
      case 'special': c |= CF_SPECIAL; break;
      case 'super': c |= CF_SUPER; break;
      case 'jump': c |= CF_JUMP; break;
      case 'trait': c |= CF_TRAIT; break;
      case 'dash': c |= CF_DASH; break;
      case 'throw': c |= CF_THROW; break;
      case 'interact': c |= CF_INTERACT; break;
      default: break;
    }
  }
  return c;
}

function defaultStrength(kind, buttons) {
  if (kind === KIND_SUPER) return 4;
  if (kind === KIND_SPECIAL || kind === KIND_OATH) return 3;
  if (buttons & 4) return 2;
  if (buttons & 2) return 1;
  if (buttons & 1) return 0;
  return 1;
}

/**
 * Compile a list of moves into flat tables. `extra` (optional) are stage actions appended after the
 * fighter moves (kind 'interact'), each { id, json }. traitVars maps trait var names to indices.
 */
// hidden: trait moves (never reachable by input; found by id), appended after the stage actions
export function compileMoveTable(moves, rules, extra, traitVars, hidden) {
  const R = compileRules(rules);
  const tv = traitVars || {};
  const list = (moves || []).slice();
  const nFighter = list.length;
  if (extra) for (const e of extra) list.push(Object.assign({}, e.json, { kind: 'interact', input: 'I', from: ['stand'], id: e.id }));
  if (hidden) for (const h of hidden) list.push(Object.assign({ kind: 'trait', input: '', from: ['any'] }, h));
  for (let i = 0; i < nFighter; i++) {
    const m = list[i];
    const ct = m && m.counter;
    if (!ct || typeof ct !== 'object') continue;
    let rec = ct.hit;
    if (typeof rec === 'string') {
      const hm = (hidden || []).find((h) => h && h.id === '~hit:' + rec);
      rec = hm && hm.hits ? hm.hits[0] : null;
    }
    if (!rec || typeof rec !== 'object') continue;
    const at = Math.max(1, int(rec.at, 1)), len = Math.max(1, int(rec.len, 1));
    list.push({ id: '~ctr:' + m.id, name: (m.name || m.id) + ' (answer)', kind: 'trait', input: '', from: ['any'],
      startup: at - 1, active: len, recovery: Math.max(0, int(ct.recovery, 12)), hits: [Object.assign({}, rec, { at, len })] });
  }
  const hitMove = [];
  let curMove = 0;
  const n = list.length;
  const mv = new Int32Array(Math.max(1, n) * MV_SIZE);
  const hits = [], boxes = [], segs = [], chains = [], hurts = [], spreads = [];
  const ids = [], names = [], anims = [];
  const idIndex = {};
  list.forEach((m, i) => { if (m && m.id !== undefined && idIndex[m.id] === undefined) idIndex[m.id] = i; });
  const warnings = [];

  const pushHit = (h, kind, buttons, mStartup, mActive, air, index) => {
    const at = hits.length / HT_SIZE;
    const rec = new Array(HT_SIZE).fill(0);
    const str = Math.min(4, Math.max(0, int(h.strength, defaultStrength(kind, buttons))));
    rec[HT_AT] = int(h.at, mStartup + 1);
    rec[HT_LEN] = Math.max(1, int(h.len, mActive));
    rec[HT_BOX0] = boxes.length / 4;
    const bl = Array.isArray(h.box) ? (Array.isArray(h.box[0]) ? h.box : [h.box]) : [];
    for (const b of bl) { const x = cm(b[0]), y = cm(b[1]); boxes.push(x, y, x + cm(b[2]), y + cm(b[3])); }
    rec[HT_NBOX] = bl.length;
    rec[HT_DMG] = int(h.damage, 0);
    rec[HT_CHIP] = int(h.chip, 0);
    rec[HT_GUARD] = h.guard ? guardCode(h.guard) : (air ? R.jumpAttackGuard : (kind === KIND_THROW ? GU_THROW : GU_MID));
    rec[HT_HITSTUN] = int(h.hitstun, 12);
    rec[HT_BLOCKSTUN] = int(h.blockstun, 8);
    rec[HT_HITSTOP] = Math.min(R.hitstopMax, int(h.hitstop, R.hitByStrength[str]));
    rec[HT_BLOCKSTOP] = Math.min(R.hitstopMax, int(h.blockstop, h.hitstop !== undefined
      ? Math.min(int(h.hitstop, 0), R.blockByStrength[str]) : R.blockByStrength[str]));
    const push = h.push || [10, 14];
    rec[HT_PUSH_H] = cm(push[0]);
    rec[HT_PUSH_B] = cm(push[1] !== undefined ? push[1] : push[0]);
    rec[HT_KNOCK] = knockCode(h.knock);
    const la = h.launch || [0, 0];
    rec[HT_LVX] = cm(la[0]);
    rec[HT_LVY] = cm(la[1]);
    rec[HT_JUGGLE] = int(h.juggle, 1);
    const me = h.meter || [20, 10];
    rec[HT_M_HIT] = int(me[0], 20);
    rec[HT_M_BLOCK] = int(me[1], 10);
    rec[HT_STR] = str;
    rec[HT_INDEX] = index;
    for (const v of rec) hits.push(v);
    hitMove.push(curMove);
    return at;
  };

  for (let i = 0; i < n; i++) {
    const m = list[i] || {};
    const o = i * MV_SIZE;
    curMove = i;
    let kind = kindCode(m.kind);
    const inp = parseInput(m.input || '');
    const from = m.from || (inp.air ? ['air'] : ['stand']);
    let fm = 0;
    for (const s of from) {
      if (s === 'stand') fm |= FROM_STAND;
      else if (s === 'crouch') fm |= FROM_CROUCH;
      else if (s === 'air') fm |= FROM_AIR;
      else if (s === 'dash') fm |= FROM_DASH;
      else if (s === 'any') fm |= FROM_STAND | FROM_CROUCH | FROM_AIR;
    }
    if (inp.air) fm = (fm & ~(FROM_STAND | FROM_CROUCH)) | FROM_AIR;
    if (!fm) fm = FROM_STAND;
    // ground moves: stand and crouch both count as "grounded"; the input direction picks the stance
    if (fm & (FROM_STAND | FROM_CROUCH)) fm |= FROM_STAND | FROM_CROUCH;
    const startup = Math.max(1, int(m.startup, 5));
    const active = Math.max(0, int(m.active, 2));
    const recovery = Math.max(0, int(m.recovery, 10));
    const air = (fm & FROM_AIR) !== 0 && !(fm & (FROM_STAND | FROM_DASH));
    if (kind === KIND_NORMAL && air) kind = KIND_AIR;
    mv[o + MV_KIND] = kind;
    mv[o + MV_FROM] = fm;
    mv[o + MV_STARTUP] = startup;
    mv[o + MV_ACTIVE] = active;
    mv[o + MV_RECOVERY] = recovery;
    mv[o + MV_TOTAL] = Math.max(1, startup + active + recovery);
    mv[o + MV_BTN] = inp.buttons;
    mv[o + MV_PAIR] = ((inp.buttons & 1 ? 1 : 0) + (inp.buttons & 2 ? 1 : 0) + (inp.buttons & 4 ? 1 : 0)) >= 2 ? 1 : 0;
    mv[o + MV_MOTION] = inp.motion;
    mv[o + MV_DIRS] = inp.dirs;
    mv[o + MV_COST] = int(m.cost, kind === KIND_OATH ? R.oathCost : (kind === KIND_SUPER ? R.superCost : 0));
    const th = m.throw || null;
    mv[o + MV_BACKTHROW] = (th && (th.swapSides || inp.digits === '4')) ? 1 : 0;
    mv[o + MV_HOLD] = m.hold ? 1 : 0;
    // hits
    mv[o + MV_HIT0] = hits.length / HT_SIZE;
    const hl = Array.isArray(m.hits) ? m.hits : [];
    let maxStr = -1, lastAt = 0;
    hl.forEach((h, hi) => {
      const at = pushHit(h, kind, inp.buttons, startup, Math.max(1, active), air, hi);
      const s = hits[at * HT_SIZE + HT_STR];
      if (s > maxStr) maxStr = s;
      lastAt = Math.max(lastAt, hits[at * HT_SIZE + HT_AT] + hits[at * HT_SIZE + HT_LEN] - 1);
    });
    mv[o + MV_NHIT] = hl.length;
    mv[o + MV_HAS_HITS] = hl.length > 0 || !!m.projectile ? 1 : 0;
    mv[o + MV_LAST_HIT_AT] = lastAt;
    mv[o + MV_STR] = maxStr < 0 ? (m.projectile && m.projectile.hit ? int(m.projectile.hit.strength, defaultStrength(kind, inp.buttons)) : defaultStrength(kind, inp.buttons)) : maxStr;
    mv[o + MV_CANCEL] = cancelMask(m.cancel);
    mv[o + MV_CHAIN0] = chains.length;
    const cl = Array.isArray(m.chain) ? m.chain : [];
    for (const id of cl) {
      if (idIndex[id] === undefined) { warnings.push(`move ${m.id}: chain target ${id} not found`); continue; }
      chains.push(idIndex[id]);
    }
    mv[o + MV_NCHAIN] = chains.length - mv[o + MV_CHAIN0];
    // segments
    mv[o + MV_MSEG0] = segs.length / 4;
    for (const s of m.motion || []) segs.push(int(s[0], 1), int(s[1], 1), cm(s[2]), cm(s[3]));
    mv[o + MV_NMSEG] = (m.motion || []).length;
    mv[o + MV_ISEG0] = segs.length / 4;
    for (const s of m.invuln || []) segs.push(int(s[0], 1), int(s[1], 1), invCode(s[2]), 0);
    mv[o + MV_NISEG] = (m.invuln || []).length;
    mv[o + MV_ASEG0] = segs.length / 4;
    for (const s of m.armor || []) segs.push(int(s[0], 1), int(s[1], 1), int(s[2], 1), 0);
    mv[o + MV_NASEG] = (m.armor || []).length;
    // extra hurtboxes: hurtExtra [[from, to, x, y, w, h]] (combat) or hurt [[from, to, [x,y,w,h]...]]
    mv[o + MV_HURT0] = hurts.length / 6;
    for (const hh of m.hurtExtra || []) {
      const x = cm(hh[2]), y = cm(hh[3]);
      hurts.push(int(hh[0], 1), int(hh[1], 1), x, y, x + cm(hh[4]), y + cm(hh[5]));
    }
    for (const hh of m.hurt || []) {
      for (let q = 2; q < hh.length; q++) {
        const b = hh[q]; const x = cm(b[0]), y = cm(b[1]);
        hurts.push(int(hh[0], 1), int(hh[1], 1), x, y, x + cm(b[2]), y + cm(b[3]));
      }
    }
    mv[o + MV_NHURT] = hurts.length / 6 - mv[o + MV_HURT0];
    // throws (kind throw, or any move with a "throw" block: command grabs)
    if (kind === KIND_THROW || th) {
      const t = th || {};
      mv[o + MV_THROW] = 1;
      mv[o + MV_THROW_FRAMES] = Math.max(1, int(t.frames, 30));
      const rel = t.release || [4, 6];
      mv[o + MV_REL_VX] = cm(rel[0]);
      mv[o + MV_REL_VY] = cm(rel[1]);
      mv[o + MV_ESCAPE] = int(t.escape, R.throwEscape);
      mv[o + MV_THROW_DMG_AT] = Math.min(mv[o + MV_THROW_FRAMES], int(t.damageAt, mv[o + MV_THROW_FRAMES]));
      mv[o + MV_CARRY] = t.carry ? 1 : 0;
      mv[o + MV_SPENDS] = t.spends ? 1 : 0;
    }
    // projectile
    const p = m.projectile;
    if (p) {
      mv[o + MV_PROJ] = 1;
      mv[o + MV_P_SPAWN] = int(p.spawnAt, startup);
      mv[o + MV_P_SPEED] = cm(p.speed);
      mv[o + MV_P_LIFE] = int(p.life, 90);
      mv[o + MV_P_HP] = int(p.hp, 1);
      mv[o + MV_P_BOX0] = boxes.length / 4;
      const bl = Array.isArray(p.box) ? (Array.isArray(p.box[0]) ? p.box : [p.box]) : [[-20, -20, 40, 40]];
      for (const b of bl) { const x = cm(b[0]), y = cm(b[1]); boxes.push(x, y, x + cm(b[2]), y + cm(b[3])); }
      mv[o + MV_P_NBOX] = bl.length;
      mv[o + MV_P_HIT] = pushHit(p.hit || {}, kind === KIND_SUPER ? KIND_SUPER : KIND_SPECIAL, inp.buttons, 0, 1, false, 0);
      mv[o + MV_P_VY] = cm(p.vy || 0);
      mv[o + MV_P_GRAV] = cm(p.gravity || 0);
      const off = p.offset || [0, 0];
      mv[o + MV_P_OX] = cm(off[0]);
      mv[o + MV_P_OY] = cm(off[1]);
      mv[o + MV_P_ORIGIN] = p.origin === 'object' ? 1 : (p.origin === 'companion' || p.origin === 'burr' ? 2 : 0);
      mv[o + MV_P_OWNERHIT] = p.hitsOwner ? 1 : 0;
      mv[o + MV_P_MAX] = Math.max(int(p.max, R.projMax), int(p.count, 1) * (p.both ? 2 : 1));
      mv[o + MV_P_GROUND] = p.ground ? 1 : 0;
      mv[o + MV_P_HITSMAX] = Math.max(1, int(p.hitsMax, 1));
      mv[o + MV_P_HITEVERY] = Math.max(1, int(p.hitEvery, 8));
      mv[o + MV_P_COUNT] = Math.max(1, int(p.count, 1));
      mv[o + MV_P_SPREAD0] = spreads.length;
      const sp = Array.isArray(p.spread) ? p.spread : [];
      for (let q = 0; q < mv[o + MV_P_COUNT]; q++) spreads.push(cm(sp[q] !== undefined ? sp[q] : (p.vy || 0)));
      mv[o + MV_P_BOTH] = p.both ? 1 : 0;
      mv[o + MV_P_FAKE] = p.fake ? 1 : 0;
      mv[o + MV_P_LOOKS] = p.looksLike && idIndex[p.looksLike] !== undefined ? idIndex[p.looksLike] : i;
    } else mv[o + MV_P_LOOKS] = i;
    if (Array.isArray(m.feint) && m.feint.length >= 2) {
      mv[o + MV_FEINT0] = Math.max(1, int(m.feint[0], 0)); mv[o + MV_FEINT1] = int(m.feint[1], 0);
    }
    if (m.counter && typeof m.counter === 'object') {
      const ct = m.counter, w = Array.isArray(ct.window) ? ct.window : [1, startup];
      const ai = idIndex['~ctr:' + m.id];
      if (ai !== undefined) {
        mv[o + MV_CTR] = 1 | (ct.strikesOnly === false ? 0 : 2) | (ct.notLows ? 4 : 0);
        mv[o + MV_CTR_W0] = Math.max(1, int(w[0], 1)); mv[o + MV_CTR_W1] = int(w[1], startup);
        mv[o + MV_CTR_DELAY] = Math.max(1, int(ct.delay, 4));
        mv[o + MV_CTR_STOP] = Math.max(0, int(ct.catchStop, 6));
        mv[o + MV_CTR_HIT] = ai;
      }
    }
    mv[o + MV_HAS_LANDING] = m.landing !== undefined ? 1 : 0;
    mv[o + MV_LANDREC] = int(m.landing, air ? R.landRecAttack : R.landRec);
    mv[o + MV_UNTIL_LAND] = m.until === 'land' ? 1 : 0;
    if (m.air) { mv[o + MV_AIR_FROM] = int(m.air[0], 0); mv[o + MV_AIR_TO] = int(m.air[1], 0); }
    mv[o + MV_LAND] = int(m.land, 0);
    mv[o + MV_CONSUME] = m.consume ? 1 : 0;
    mv[o + MV_RESPAWN] = int(m.respawn, 0);
    mv[o + MV_COOLDOWN] = int(m.cooldown, 0);
    mv[o + MV_USES] = int(m.uses, 0);
    let cf = 0;
    for (const s of m.cancelFrom || []) cf |= 1 << kindCode(s);
    mv[o + MV_CANCEL_FROM] = cf;
    mv[o + MV_ONHIT] = int(m.onHit, 32767);
    mv[o + MV_ONBLOCK] = int(m.onBlock, 32767);
    mv[o + MV_AIRMOVE] = air ? 1 : 0;
    mv[o + MV_CROSSOVER] = m.crossOver ? 1 : 0;
    mv[o + MV_EXIT_AIR] = m.exit === 'air' ? 1 : 0;
    const ev = m.exitVelocity || [0, 0];
    mv[o + MV_EXIT_VX] = cm(ev[0]);
    mv[o + MV_EXIT_VY] = cm(ev[1]);
    mv[o + MV_AIRLOCK] = int(m.airLock, 0);
    mv[o + MV_CLOSE] = m.closeWithin ? cm(m.closeWithin) : 0;
    mv[o + MV_CHAIN_ONLY] = m.chainOnly ? 1 : 0;
    const rq = m.requires;
    mv[o + MV_REQ_VAR] = rq && tv[rq.var] !== undefined ? int(tv[rq.var], -1) : -1;
    mv[o + MV_REQ_MIN] = rq ? int(rq.min, 0) : 0;
    mv[o + MV_REQ_MAX] = rq && rq.max !== undefined ? int(rq.max, 0x3fffffff) : 0x3fffffff;
    mv[o + MV_REQ_SPEND] = rq ? int(rq.spend, 0) : 0;
    mv[o + MV_VOW] = (m.vow || kind === KIND_VOW) ? 1 : 0;
    mv[o + MV_FOLLOW] = m.followOnHit ? 1 : 0;
    // priority: kind, then motion, then buttons, then specificity of direction, then file order
    let dirCount = 0;
    for (let d = 1; d <= 9; d++) if (inp.dirs & (1 << d)) dirCount++;
    const nbtn = ((inp.buttons & 1) ? 1 : 0) + ((inp.buttons & 2) ? 1 : 0) + ((inp.buttons & 4) ? 1 : 0) + ((inp.buttons & 8) ? 1 : 0) + ((inp.buttons & 16) ? 1 : 0) + ((inp.buttons & 64) ? 1 : 0);
    mv[o + MV_PRIO] = KIND_PRIO[kind] * 10000 + MOTION_PRIO[inp.motion] * 100 + nbtn * 10 + (10 - dirCount) + ((fm & FROM_DASH) ? 5 : 0);
    ids.push(String(m.id !== undefined ? m.id : 'move' + i));
    names.push(String(m.name || m.id || ''));
    anims.push(String(m.anim || m.id || ''));
  }
  const order = [];
  for (let i = 0; i < nFighter; i++) order.push(i);
  order.sort((a, b) => (mv[b * MV_SIZE + MV_PRIO] - mv[a * MV_SIZE + MV_PRIO]) || (a - b));
  return {
    n, nFighter,
    mv, hits: Int32Array.from(hits), hitMove: Int32Array.from(hitMove), boxes: Int32Array.from(boxes), segs: Int32Array.from(segs),
    chains: Int32Array.from(chains), hurts: Int32Array.from(hurts), spreads: Int32Array.from(spreads),
    order: Int32Array.from(order), ids, names, anims, idIndex, warnings,
  };
}

// ---------------------------------------------------------------- fighters
// trait.moves (hidden moves, ids like "~burst") plus each named hit record in trait.hits (or the older
// trait.rules.lineHit / burst) as a one-hit hidden move "~hit:<name>", so traitApi.hitIndex can find it
// match rule switches (the Regent): trait.params.decrees [{id, name, line}] with the rules in trait.rules[id].
// sw: [flags, kinds mask, timer %, gravity %, jump speed %, reflect %, lift, repeat limit, repeat %, super lock %, him]
function compileDecrees(trait) {
  const t = trait || {}, list = (t.params || {}).decrees;
  if (!Array.isArray(list) || !list.length) return [];
  return list.map((d) => {
    const r = (t.rules || {})[d.id] || {}, sw = new Int32Array(11);
    sw[0] = (r.blockDisabled ? 1 : 0) | (r.perfectGuardDisabled ? 2 : 0) | (r.notThrowable ? 4 : 0);
    for (const k of r.disabledKinds || []) sw[1] |= 1 << kindCode(k);
    sw[2] = int(r.timerSpeedPercent, 0);
    const gp = int(r.gravityPercent, 0), jp = int(r.jumpHeightPercent, 0);
    sw[3] = gp;
    // the same jump height ratio jp with gravity gp needs take-off speed sqrt(jp * gp) %
    sw[4] = gp || jp ? Math.round(Math.sqrt((jp || 100) * (gp || 100))) : 0;
    sw[5] = int(r.reflectDamagePercent, 0);
    sw[6] = cm(num(r.liftCm, 0));
    sw[7] = int(r.repeatLimit, 0);
    sw[8] = int(r.repeatDamagePercent, 0);
    sw[9] = int(r.foeSuperLockedUntilRegentHealthBelowPercent, 0);
    sw[10] = r.him ? 1 : 0;
    return { id: String(d.id), name: String(d.name || d.id), line: String(d.line || ''), sw };
  });
}

// a companion entity (Bramble & Burr): trait.companion {hover, hurt, hp, followSpeed, returnFrames}, or the same
// names in trait.params (hp may be params.burrHp). null when the fighter has none.
function compileCompanion(trait) {
  const t = trait || {}, c = t.companion || t.params || {};
  if (!t.companion && !(Array.isArray(c.hover) && Array.isArray(c.hurt))) return null;
  const hv = c.hover || [80, 120], hu = c.hurt || [-25, -15, 50, 30];
  return {
    hoverX: cm(num(hv[0], 80)), hoverY: cm(num(hv[1], 120)),
    hurt: Int32Array.from([cm(hu[0]), cm(hu[1]), cm(hu[0]) + cm(hu[2]), cm(hu[1]) + cm(hu[3])]),
    hp: int(c.hp !== undefined ? c.hp : c.burrHp, 600),
    follow: Math.max(1, cm(num(c.followSpeed, 6))),
    returnFrames: Math.max(1, int(c.returnFrames, 20)),
  };
}

export function traitMoves(trait) {
  const t = trait || {};
  const out = Array.isArray(t.moves) ? t.moves.slice() : [];
  const named = Object.assign({}, t.hits || {});
  const r = t.rules || {};
  for (const k of ['lineHit', 'burst']) if (r[k] && named[k] === undefined && typeof r[k] === 'object') named[k] = r[k];
  for (const name of Object.keys(named)) {
    const h = named[name];
    if (!h || typeof h !== 'object') continue;
    out.push({ id: '~hit:' + name, kind: 'trait', input: '', from: ['any'], startup: 1, active: 1, recovery: 0,
      hits: [Object.assign({ at: 1, len: 1, box: [[-10, 0, 20, 20]] }, h)] });
  }
  return out;
}

function boxList(list, fallback) {
  const l = Array.isArray(list) && list.length ? (Array.isArray(list[0]) ? list : [list]) : fallback;
  const out = new Int32Array(l.length * 4);
  l.forEach((b, i) => { const x = cm(b[0]), y = cm(b[1]); out[i * 4] = x; out[i * 4 + 1] = y; out[i * 4 + 2] = x + cm(b[2]); out[i * 4 + 3] = y + cm(b[3]); });
  return out;
}

export function compileFighter(json, rules) {
  if (json && json.compiled) return json;
  const R = compileRules(rules);
  const j = json || {};
  const body = j.body || {};
  const height = num(body.height, 180);
  const walk = j.walk || {}, dash = j.dash || {}, jump = j.jump || {};
  const hurt = j.hurt || {}, push = j.push || {};
  const df = dash.forward || [18, 110], db = dash.back || [22, 100, 6];
  const jh = num(jump.height, 150), jf = Math.max(8, int(jump.frames, 42));
  const trait = j.trait || {};
  const traitVars = trait.vars || {};
  const table = compileMoveTable(j.moves || [], R, null, traitVars, traitMoves(trait));
  const pushStand = boxList(push.stand, [[-30, 0, 60, height * 0.9]]);
  const pushCrouch = boxList(push.crouch, [[-32, 0, 64, height * 0.55]]);
  const pushAir = boxList(push.air, [[-26, 30, 52, height * 0.6]]);
  const pushAll = new Int32Array(12);
  pushAll.set(pushStand.subarray(0, 4), 0); pushAll.set(pushCrouch.subarray(0, 4), 4); pushAll.set(pushAir.subarray(0, 4), 8);
  const traitStart = new Int32Array(16), traitMax = new Int32Array(16).fill(0x3fffffff);
  for (const name of Object.keys(traitVars)) {
    const idx = int(traitVars[name], -1);
    if (idx < 0 || idx > 15) continue;
    if (trait.start && trait.start[name] !== undefined) traitStart[idx] = int(trait.start[name], 0);
    if (trait.max && trait.max[name] !== undefined) traitMax[idx] = int(trait.max[name], 0);
  }
  const c = {
    compiled: true,
    json: j,
    rules: R,
    id: String(j.id || 'fighter'),
    name: String(j.name || j.id || 'Fighter'),
    health: int(j.health, R.healthDefault),
    height: cm(height),
    mass: num(body.mass, 1),
    walkF: cm(num(walk.forward, 4)),
    walkB: cm(num(walk.back, 3.2)),
    dashF: Math.max(1, int(df[0], 18)), dashFDist: cm(num(df[1], 110)),
    dashB: Math.max(1, int(db[0], 22)), dashBDist: cm(num(db[1], 100)), dashBInv: int(db[2], 0),
    prejump: Math.max(1, int(jump.prejump, 4)),
    jumpFrames: jf,
    tagEntry: String((j.tag || {}).entry || ''),
    tagAssist: String((j.tag || {}).assist || ''),
    jumpVy: Math.round(400 * jh / jf),          // units/frame
    jumpG: Math.max(1, Math.round(800 * jh / (jf * jf))),
    jumpF: cm(num(jump.forward, 4.6)),
    jumpB: cm(num(jump.back, 3.8)),
    hurtStand: boxList(hurt.stand, [[-28, 0, 56, height * 0.55], [-24, height * 0.55, 48, height * 0.45]]),
    hurtCrouch: boxList(hurt.crouch, [[-30, 0, 60, height * 0.58]]),
    hurtAir: boxList(hurt.air, [[-26, 20, 52, height * 0.65]]),
    push: pushAll,
    table,
    moveIds: table.ids,
    moveNames: table.names,
    trait: { name: String(trait.name || ''), desc: String(trait.desc || ''), vars: traitVars, rules: trait.rules || {}, params: trait.params || {} },
    feintRecovery: Math.max(1, int((trait.params || {}).feintRecovery, 6)),
    // move kinds this fighter can copy from its opponents (trait.rules.copyKinds): the match adds hidden copies
    copyKinds: Array.isArray((trait.rules || {}).copyKinds) ? trait.rules.copyKinds.map(String) : [],
    companion: compileCompanion(trait),
    decrees: compileDecrees(trait),
    // flight (traitApi.fly): speeds in cm per frame, heights in cm, from the trait's params
    flySpeed: cm(num((trait.params || {}).flySpeed, 4.5)),
    flyUp: cm(num((trait.params || {}).flyUpSpeed, 4)),
    flyHover: cm(num((trait.params || {}).flyHover, 26)),
    flyCeiling: cm(num((trait.params || {}).flyCeiling, 260)),
    ctrNotLows: !!((trait.rules || {}).deflect && trait.rules.deflect.notLows),
    traitStart, traitMax,
    lines: j.lines || {},
    warnings: table.warnings,
  };
  c.find = (id) => (table.idIndex[id] === undefined ? -1 : table.idIndex[id]);
  return c;
}

// ---------------------------------------------------------------- stages
const DEFAULT_STAGE = {
  schema: 1, id: 'flat', name: 'Training room', startArea: 'room',
  areas: [{ id: 'room', halfWidth: 600, walls: { left: { splat: true }, right: { splat: true } }, spawn: [-120, 120], objects: [], break: null }],
};

export function compileStage(json, rules) {
  if (json && json.compiled) return json;
  const R = compileRules(rules);
  const j = json && json.areas && json.areas.length ? json : DEFAULT_STAGE;
  const areaIndex = {};
  j.areas.forEach((a, i) => { areaIndex[a.id] = i; });
  const actions = []; // stage actions appended to each fighter's move table by createMatch
  const kindIndex = {};
  const areas = j.areas.slice(0, 3).map((a) => {
    const hwCm = num(a.halfWidth, 600);
    const walls = a.walls || {};
    const spawn = a.spawn || [-120, 120];
    const lay = a.layouts || {};
    const L = (v, d) => [cm((v || d)[0]), cm((v || d)[1])];
    const area = {
      id: a.id, name: a.name || a.id,
      halfWidth: cm(hwCm),
      splatL: !walls.left || walls.left.splat !== false,
      splatR: !walls.right || walls.right.splat !== false,
      spawn: [cm(spawn[0]), cm(spawn[1])],
      layouts: {
        center: L(lay.center, spawn),
        left: L(lay.left, [-(hwCm - 40), -(hwCm - 140)]),
        right: L(lay.right, [hwCm - 140, hwCm - 40]),
      },
      pullKind: a.pull ? String(a.pull.kind || '') : '',
      pullStrength: a.pull ? int(a.pull.strength, 0) : 0,
      brk: null,
      objects: [],
    };
    const b = a.break;
    if (b) {
      const tr = b.transition || {};
      const arrive = tr.arrive || {};
      const bo = new Int32Array(8);
      for (const kk of b.breakOn || ['hard', 'bounce']) bo[knockCode(kk)] = 1;
      const zone = b.zone || (b.part === 'floor' ? [-140, 140] : [0, 110]);
      area.brk = {
        id: b.id || 'break',
        part: b.part === 'floor' ? 2 : 1,
        side: b.side === 'left' ? -1 : (b.side === 'right' ? 1 : 0),
        zone0: cm(zone[0]), zone1: cm(zone[1]),
        hp: int(b.hp, R.wallHp),
        points: Int32Array.from([0, 1, 2, 3, 4].map((s) => int((b.points || [0, 0, 1, 1, 2])[s], 0))),
        countBlocked: b.countBlocked === true,
        breakOn: bo,
        superBreaks: b.superBreaks !== false,
        toName: tr.to,
        to: 0,
        frames: Math.max(1, int(tr.frames, R.transitionFrames)),
        damage: Math.min(R.transDamageMax, int(tr.damage, R.transDamageDefault)),
        canKO: tr.canKO !== undefined ? tr.canKO === true : R.transCanKo,
        meterA: int((tr.meter || [])[0], 100),
        meterD: int((tr.meter || [])[1], 150),
        arriveA: cm(num((arrive.attacker || {}).x, -220)),
        arriveD: cm(num((arrive.defender || {}).x, 130)),
        arriveWake: int((arrive.defender || {}).wakeup, 30),
      };
    }
    for (const ob of (a.objects || []).slice(0, 6)) {
      const acts = ob.actions || {};
      if (kindIndex[ob.kind] === undefined) kindIndex[ob.kind] = Object.keys(kindIndex).length;
      const obj = {
        id: ob.id, kind: ob.kind, kindIndex: kindIndex[ob.kind], name: ob.name || ob.kind,
        x: cm(ob.x), reach: cm(num(ob.reach, 120)),
        users: ob.users === 'heavy' ? 1 : (ob.users === 'light' ? 2 : 0),
        actN: -1, actB: -1,
      };
      if (acts.neutral) { obj.actN = actions.length; actions.push({ id: `${ob.id}:neutral`, json: acts.neutral }); }
      if (acts.back) { obj.actB = actions.length; actions.push({ id: `${ob.id}:back`, json: acts.back }); }
      area.objects.push(obj);
    }
    return area;
  });
  for (const a of areas) if (a.brk) a.brk.to = areaIndex[a.brk.toName] !== undefined ? areaIndex[a.brk.toName] : Math.min(areas.length - 1, 1);
  return {
    compiled: true, json: j, id: String(j.id || 'stage'), name: String(j.name || ''),
    startArea: areaIndex[j.startArea] !== undefined ? areaIndex[j.startArea] : 0,
    areas, actions, kindNames: Object.keys(kindIndex),
  };
}
