// League of Justice: the readable picture of one sim frame (contract section 5). Owner: sim.
// createView() once, fillView(m, view) after each step. fillView allocates nothing: numbers, booleans and
// interned constant strings (state names, move ids from the compiled tables) only. Distances in metres.
import * as L from './layout.js';
import { KIND_NAMES } from './events.js';
import {
  MV_SIZE, MV_KIND, MV_STARTUP, MV_ACTIVE, MV_TOTAL, MV_HIT0, MV_NHIT, MV_HURT0, MV_NHURT, MV_P_BOX0, MV_P_NBOX,
  MV_P_FAKE, MV_P_LOOKS,
  HT_SIZE, HT_AT, HT_LEN, HT_BOX0, HT_NBOX,
} from '../data/load.js';
import { internals } from './sim.js';

const {
  G_FRAME, G_PHASE, G_ROUND, G_TIMER, G_WINS0, G_WINS1, G_FREEZE, G_FREEZE_KIND, G_SUPER_BY, G_MODE,
  G_OPT_SHOW_BOXES, G_OPT_DUMMY, G_VOW_STAGE, G_VOW_T, G_VOW_BY, G_VOW_STAKE0, G_VOW_LOCK0, G_VOW_WINNER,
  G_VOW_CHOICE, G_VOW_AMOUNT, G_VOW_USED, G_AREA, G_HALFW, G_CRACKS, G_BROKEN, G_TRANS_T, G_TRANS_KIND, G_NEXT_AREA,
  G_ROUND_WINNER, G_MATCH_WINNER, G_FIGHT_T, G_HIST,
  P_X, P_Y, P_VX, P_VY, P_FACING, P_STATE, P_STATE_T, P_HEALTH, P_HEALTH_MAX, P_RED, P_METER, P_MOVE, P_MOVE_T,
  P_MOVE_LEN, P_HITSTUN, P_BLOCKSTUN, P_HITSTOP, P_AIR, P_COMBO, P_COMBO_DMG, P_JUGGLE, P_COUNTER_T, P_PUNISH_T,
  P_INVULN, P_ARMOR, P_GUARDING, P_LAST_STARTUP, P_LAST_ADV, P_LAST_MOVE, P_BITS, P_KO, P_WAKE_OPT, P_THROW_IMMUNE,
  P_SUPER_MOVE, P_BREAKS, P_TRAIT, P_SIZE_PCT, P_FLY, P_KD_T, P_CANCEL_OK, P_CONTACT,
  P_MEMBER, P_PRESENT, P_PT, P_OUT, P_ASSIST_CD, P_TAG_CD, G_TAG, G_TAGKO_T0, P_FEINTED, P_CTR_T,
  E_ACTIVE, E_KIND, E_OWNER, E_DATA, E_MOVE, E_HP, E_FLAGS, E_X, E_Y, E_VX, E_VY, E_FACING, E_FRAME, E_LIFE, N_ENTS,
  O_STATE, O_T, O_USER, N_OBJS,
  PHASE_NAMES, STATE_NAMES, OBJ_STATE_NAMES,
  ST_ATTACK, ST_THROWING, ST_KNOCKDOWN, ST_WAKEUP, ST_BACK_ROLL, ST_KO, ST_WALL_SPLAT,
  pOff, eOff, oOff,
} = L;

const U = 1 / 10000;               // units -> metres
const VOW_STAGES = ['', 'start', 'stake', 'reveal', 'choose', 'resolve'];
const VOW_CHOICES = ['', 'mend', 'strike'];
const MOVE_PHASES = ['', 'startup', 'active', 'recovery'];
const BREAK_PARTS = ['', 'wall', 'floor'];

function partnerView() {
  return { id: '', name: '', member: 1, health: 0, healthMax: 0, red: 0, present: false, out: false, x: 0, y: 0, lift: 0, noGuard: false,
    facing: 1, state: 'off', move: '', moveFrame: 0, action: '', assistCooldown: 0 };
}

function playerView() {
  return {
    id: '', name: '', x: 0, y: 0, vx: 0, vy: 0, facing: 1,
    health: 0, healthMax: 0, recover: 0, meter: 0, meterBars: 0,
    state: 'idle', stateFrame: 0,
    move: '', moveName: '', moveIndex: -1, moveKind: '', moveFrame: 0, movePhase: '', moveLength: 0,
    cancelable: false,
    hitstun: 0, blockstun: 0, hitstopSelf: 0,
    crouching: false, airborne: false, guarding: 0, knockdown: false, ko: false, wakeOption: 0, wakeIn: 0,
    size: 100, flying: false, combo: 0, comboDamage: 0, juggle: 0, counter: 0, punish: 0, invuln: 0, throwInvuln: 0, armor: 0, superMove: false,
    feinted: false, counterCaught: false,
    unbinds: 0,
    lastStartup: 32767, lastAdvantage: 32767, lastMove: '', lastMoveName: '',
    inputs: 0,
    hurt: new Float32Array(4 * 16), nHurt: 0,
    hit: new Float32Array(4 * 8), nHit: 0,
    push: new Float32Array(4),
    trait: new Int32Array(16),
  };
}

export function createView() {
  const objects = [];
  for (let i = 0; i < N_OBJS; i++) objects.push({ active: false, id: '', kind: '', kindIndex: -1, state: 'ready', x: 0, timer: 0, user: -1 });
  const ents = [];
  for (let i = 0; i < N_ENTS; i++) {
    ents.push({ active: false, kind: 0, owner: -1, move: '', fake: false, hp: 0, down: false, riding: false, x: 0, y: 0, vx: 0, vy: 0, facing: 1, frame: 0, life: 0,
      hit: new Float32Array(4 * 4), nHit: 0 });
  }
  return {
    frame: 0, phase: 'intro', round: 1, timer: 90, timerFrames: 5400, wins: [0, 0], hitstop: 0, freezeKind: 0, superBy: -1,
    mode: 'versus', fightFrames: 0, roundWinner: -1, matchWinner: -2, showBoxes: false, dummy: 1, histIndex: 0,
    vow: { active: false, used: false, stage: '', timer: 0, by: -1, stakes: [0, 0], locked: [false, false], winner: -1,
      choice: '', amount: 0 },
    stage: { id: '', name: '', area: 0, areaId: '', areaName: '', nextArea: 0, halfWidth: 6, wallBroken: false,
      floorBroken: false, breakPart: '', cracks: 0, crackMax: 0, armed: false, broken: false, transition: 0,
      transitionKind: '', objects },
    p: [playerView(), playerView()],
    // tag (2v2): team[side].point = member index on point; partner = the other one (present while on screen)
    tag: false,
    team: [{ point: 0, pointRed: 0, tagCooldown: 0, entering: false, koEnterIn: 0, partner: partnerView() },
      { point: 0, pointRed: 0, tagCooldown: 0, entering: false, koEnterIn: 0, partner: partnerView() }],
    ents,
    // match rule (the Regent's decree): id '' when none, its name and line, the side that laid it down
    decree: '', decreeName: '', decreeLine: '', decreeBy: -1, decreeIndex: 0,
  };
}

function box(out, k, px, py, f, B, bo) {
  if (f > 0) { out[k] = (px + B[bo]) * U; out[k + 2] = (px + B[bo + 2]) * U; }
  else { out[k] = (px - B[bo + 2]) * U; out[k + 2] = (px - B[bo]) * U; }
  out[k + 1] = (py + B[bo + 1]) * U; out[k + 3] = (py + B[bo + 3]) * U;
}

export function fillView(m, v) {
  const S = m.S;
  v.frame = S[G_FRAME];
  v.phase = PHASE_NAMES[S[G_PHASE]];
  v.round = S[G_ROUND];
  v.timerFrames = S[G_TIMER];
  v.timer = ((S[G_TIMER] + 59) / 60) | 0;
  v.wins[0] = S[G_WINS0]; v.wins[1] = S[G_WINS1];
  {
    const di = S[L.G_DECREE], db = S[L.G_DECREE_BY];
    const D = di > 0 && db >= 0 ? m.F[db].decrees[di - 1] : null;
    v.decreeIndex = di; v.decreeBy = D ? db & 1 : -1;
    v.decree = D ? D.id : ''; v.decreeName = D ? D.name : ''; v.decreeLine = D ? D.line : '';
  }
  v.hitstop = S[G_FREEZE];
  v.freezeKind = S[G_FREEZE_KIND];
  v.superBy = S[G_SUPER_BY];
  v.mode = S[G_MODE] === 1 ? 'training' : 'versus';
  v.fightFrames = S[G_FIGHT_T];
  v.roundWinner = S[G_ROUND_WINNER];
  v.matchWinner = S[G_MATCH_WINNER];
  v.showBoxes = S[G_OPT_SHOW_BOXES] === 1;
  v.dummy = S[G_OPT_DUMMY];
  v.histIndex = S[G_HIST];
  // vow
  const vs = S[G_VOW_STAGE], vw = v.vow;
  vw.active = vs > 0;
  vw.used = S[G_VOW_USED] === 1;
  vw.stage = VOW_STAGES[vs];
  vw.timer = S[G_VOW_T];
  vw.by = vs > 0 ? S[G_VOW_BY] : -1;
  const revealed = vs >= 3;
  for (let p = 0; p < 2; p++) {
    vw.stakes[p] = revealed ? S[G_VOW_STAKE0 + p] : -1;
    vw.locked[p] = S[G_VOW_LOCK0 + p] === 1;
  }
  vw.winner = revealed ? S[G_VOW_WINNER] : -1;
  vw.choice = vs >= 5 ? VOW_CHOICES[S[G_VOW_CHOICE]] : '';
  vw.amount = revealed ? S[G_VOW_AMOUNT] : 0;
  // stage
  const st = v.stage, stage = m.stage, ai = S[G_AREA], area = stage.areas[ai];
  st.id = stage.id; st.name = stage.name;
  st.area = ai; st.areaId = area.id; st.areaName = area.name; st.nextArea = S[G_NEXT_AREA];
  st.halfWidth = S[G_HALFW] * U;
  let wb = false, fb = false;
  for (let a = 0; a < stage.areas.length; a++) {
    if (!((S[G_BROKEN] >> a) & 1) || !stage.areas[a].brk) continue;
    if (stage.areas[a].brk.part === 2) fb = true; else wb = true;
  }
  st.wallBroken = wb; st.floorBroken = fb;
  const b = area.brk;
  st.breakPart = b ? BREAK_PARTS[b.part] : '';
  st.cracks = S[G_CRACKS];
  st.crackMax = b ? b.hp : 0;
  st.broken = ((S[G_BROKEN] >> ai) & 1) === 1;
  st.armed = !!b && !st.broken && S[G_CRACKS] >= b.hp;
  st.transition = S[G_TRANS_T];
  st.transitionKind = S[G_TRANS_T] > 0 ? BREAK_PARTS[S[G_TRANS_KIND]] : '';
  for (let i = 0; i < N_OBJS; i++) {
    const ov = st.objects[i], ob = area.objects[i];
    if (!ob) { ov.active = false; ov.id = ''; ov.kind = ''; ov.kindIndex = -1; ov.state = 'gone'; ov.x = 0; ov.timer = 0; ov.user = -1; continue; }
    const oo = oOff(i);
    ov.active = true; ov.id = ob.id; ov.kind = ob.kind; ov.kindIndex = ob.kindIndex;
    ov.state = OBJ_STATE_NAMES[S[oo + O_STATE]];
    ov.x = ob.x * U;
    ov.timer = S[oo + O_T] >= 0x3fffffff ? -1 : S[oo + O_T];
    ov.user = S[oo + O_USER];
  }
  for (let p = 0; p < 2; p++) fillPlayer(m, p, v.p[p]);
  v.tag = S[G_TAG] === 1;
  if (v.tag) v.mode = 'tag';
  for (let s = 0; s < 2; s++) {
    const tv = v.team[s], pv = tv.partner, o = pOff(s), q = pOff(s + 2);
    tv.point = S[o + P_MEMBER];
    tv.pointRed = S[o + P_RED];
    tv.tagCooldown = S[o + P_TAG_CD];
    tv.entering = S[o + P_PT] === 3;
    tv.koEnterIn = S[G_TAGKO_T0 + s];
    if (!v.tag) { pv.present = false; pv.id = ''; continue; }
    const F = m.F[s + 2], T = m.T[s + 2];
    pv.id = F.id; pv.name = F.name; pv.member = S[q + P_MEMBER];
    pv.health = S[q + P_HEALTH]; pv.healthMax = S[q + P_HEALTH_MAX]; pv.red = S[q + P_RED];
    pv.present = S[q + P_PRESENT] === 1; pv.out = S[q + P_OUT] === 1;
    pv.x = S[q + P_X] * U; pv.y = S[q + P_Y] * U; pv.facing = S[q + P_FACING];
    pv.state = STATE_NAMES[S[q + P_STATE]];
    const qi = S[q + P_MOVE];
    const inMove = S[q + P_STATE] === ST_ATTACK && qi >= 0;
    pv.move = inMove ? T.ids[qi] : ''; pv.moveFrame = inMove ? S[q + P_MOVE_T] : 0;
    pv.action = !pv.present ? '' : (S[q + P_PT] === 2 ? 'assist' : 'leaving');
    pv.assistCooldown = S[q + P_ASSIST_CD];
  }
  // entities
  for (let e = 0; e < N_ENTS; e++) {
    const ev = v.ents[e], eo = eOff(e);
    ev.active = S[eo + E_ACTIVE] === 1;
    if (!ev.active) { ev.nHit = 0; continue; }
    const owner = S[eo + E_OWNER], T = m.T[S[eo + E_DATA]], i = S[eo + E_MOVE];
    ev.kind = S[eo + E_KIND]; ev.owner = owner & 1;
    ev.hp = S[eo + E_HP];
    if (ev.kind === 4) {
      // companion (Burr): hp, down, riding its projectile
      ev.move = 'companion'; ev.fake = false; ev.down = (S[eo + E_FLAGS] & 32) !== 0; ev.riding = i > 0;
      ev.x = S[eo + E_X] * U; ev.y = S[eo + E_Y] * U; ev.vx = 0; ev.vy = 0;
      ev.facing = S[eo + E_FACING]; ev.frame = S[eo + E_FRAME]; ev.life = 0; ev.nHit = 0;
      continue;
    }
    ev.down = false; ev.riding = false;
    // a fake projectile is drawn (and heard) as its looksLike move's projectile; ev.fake is for training displays
    ev.fake = ev.kind === 1 && T.mv[i * MV_SIZE + MV_P_FAKE] === 1;
    ev.move = T.ids[ev.kind === 1 ? T.mv[i * MV_SIZE + MV_P_LOOKS] : i];
    ev.x = S[eo + E_X] * U; ev.y = S[eo + E_Y] * U; ev.vx = S[eo + E_VX] * U; ev.vy = S[eo + E_VY] * U;
    ev.facing = S[eo + E_FACING]; ev.frame = S[eo + E_FRAME]; ev.life = S[eo + E_LIFE];
    const mo = i * MV_SIZE;
    if (ev.kind === 3) {
      // ghost: the move's strike boxes active on its frame
      let nb = 0;
      const n = T.mv[mo + MV_NHIT], hb = T.mv[mo + MV_HIT0], HT = T.hits, t = ev.frame;
      for (let k = 0; k < n; k++) {
        const ho = (hb + k) * HT_SIZE;
        if (t < HT[ho + HT_AT] || t >= HT[ho + HT_AT] + HT[ho + HT_LEN]) continue;
        const c = HT[ho + HT_NBOX], b0 = HT[ho + HT_BOX0];
        for (let j = 0; j < c && nb < 4; j++) box(ev.hit, (nb++) * 4, S[eo + E_X], S[eo + E_Y], ev.facing, T.boxes, (b0 + j) * 4);
      }
      ev.nHit = nb;
      continue;
    }
    const nb = Math.min(4, T.mv[mo + MV_P_NBOX]), b0 = T.mv[mo + MV_P_BOX0];
    for (let k = 0; k < nb; k++) box(ev.hit, k * 4, S[eo + E_X], S[eo + E_Y], ev.facing, T.boxes, (b0 + k) * 4);
    ev.nHit = nb;
  }
  return v;
}

function fillPlayer(m, p, pv) {
  const S = m.S, o = pOff(p), F = m.F[p], T = m.T[p], mv = T.mv;
  pv.id = F.id; pv.name = F.name;
  const px = S[o + P_X], py = S[o + P_Y], f = S[o + P_FACING];
  pv.x = px * U; pv.y = py * U; pv.vx = S[o + P_VX] * U; pv.vy = S[o + P_VY] * U; pv.facing = f;
  pv.health = S[o + P_HEALTH]; pv.healthMax = S[o + P_HEALTH_MAX]; pv.recover = S[o + P_RED];
  pv.meter = S[o + P_METER]; pv.meterBars = (S[o + P_METER] / m.R.bar) | 0;
  const state = S[o + P_STATE];
  pv.state = STATE_NAMES[state]; pv.stateFrame = S[o + P_STATE_T];
  const i = S[o + P_MOVE];
  if ((state === ST_ATTACK || state === ST_THROWING) && i >= 0) {
    const io = i * MV_SIZE, t = S[o + P_MOVE_T], su = mv[io + MV_STARTUP], ac = mv[io + MV_ACTIVE];
    pv.move = T.ids[i]; pv.moveName = T.names[i]; pv.moveIndex = i; pv.moveKind = KIND_NAMES[mv[io + MV_KIND]];
    pv.moveFrame = t;
    pv.movePhase = state === ST_THROWING ? MOVE_PHASES[2] : MOVE_PHASES[t <= su ? 1 : (t <= su + ac ? 2 : 3)];
    pv.moveLength = S[o + P_MOVE_LEN] > 0 ? S[o + P_MOVE_LEN] : mv[io + MV_TOTAL];
  } else {
    pv.move = ''; pv.moveName = ''; pv.moveIndex = -1; pv.moveKind = ''; pv.moveFrame = 0; pv.movePhase = ''; pv.moveLength = 0;
  }
  pv.cancelable = internals.cancelOpen(m, p);
  pv.feinted = S[o + P_FEINTED] === 1 && S[o + P_STATE] === ST_ATTACK;
  pv.counterCaught = S[o + P_CTR_T] > 0;
  pv.hitstun = S[o + P_HITSTUN]; pv.blockstun = S[o + P_BLOCKSTUN]; pv.hitstopSelf = S[o + P_HITSTOP];
  const crouch = internals.isCrouching(m, p);
  pv.crouching = crouch;
  pv.airborne = S[o + P_AIR] === 1;
  pv.guarding = S[o + P_GUARDING];
  pv.knockdown = state === ST_KNOCKDOWN || state === ST_WAKEUP || state === ST_BACK_ROLL;
  pv.wakeIn = state === ST_KNOCKDOWN ? S[o + P_KD_T] : 0;
  pv.ko = S[o + P_KO] !== 0;
  pv.wakeOption = S[o + P_WAKE_OPT];
  // combo numbers live on the attacker; juggle points on the one being juggled
  pv.combo = S[o + P_COMBO]; pv.comboDamage = S[o + P_COMBO_DMG]; pv.juggle = S[o + P_JUGGLE];
  pv.counter = S[o + P_COUNTER_T]; pv.punish = S[o + P_PUNISH_T];
  pv.invuln = S[o + P_INVULN]; pv.throwInvuln = S[o + P_THROW_IMMUNE]; pv.armor = S[o + P_ARMOR];
  pv.superMove = S[o + P_SUPER_MOVE] === 1;
  pv.unbinds = S[o + P_BREAKS];
  pv.lastStartup = S[o + P_LAST_STARTUP]; pv.lastAdvantage = S[o + P_LAST_ADV];
  const lm = S[o + P_LAST_MOVE];
  pv.lastMove = lm >= 0 ? T.ids[lm] : ''; pv.lastMoveName = lm >= 0 ? T.names[lm] : '';
  pv.inputs = S[o + P_BITS];
  for (let k = 0; k < 16; k++) pv.trait[k] = S[o + P_TRAIT + k];
  // boxes (world metres): hurt, active hits, push
  const B = (S[o + P_AIR] || state === ST_WALL_SPLAT) ? F.hurtAir
    : ((crouch || state === ST_KNOCKDOWN || state === ST_KO) ? F.hurtCrouch : F.hurtStand);
  let nh = 0;
  const nbase = Math.min(16, B.length >> 2);
  for (let k = 0; k < nbase; k++) box(pv.hurt, (nh++) * 4, px, py, f, B, k * 4);
  let nhit = 0;
  if (state === ST_ATTACK && i >= 0) {
    const io = i * MV_SIZE, t = S[o + P_MOVE_T];
    const h0 = mv[io + MV_HURT0], nx = mv[io + MV_NHURT];
    for (let j = 0; j < nx && nh < 16; j++) {
      const ho = (h0 + j) * 6;
      if (t < T.hurts[ho] || t > T.hurts[ho + 1]) continue;
      const k = (nh++) * 4, H = T.hurts;
      if (f > 0) { pv.hurt[k] = (px + H[ho + 2]) * U; pv.hurt[k + 2] = (px + H[ho + 4]) * U; }
      else { pv.hurt[k] = (px - H[ho + 4]) * U; pv.hurt[k + 2] = (px - H[ho + 2]) * U; }
      pv.hurt[k + 1] = (py + H[ho + 3]) * U; pv.hurt[k + 3] = (py + H[ho + 5]) * U;
    }
    const n = mv[io + MV_NHIT], hb = mv[io + MV_HIT0], HT = T.hits;
    for (let k = 0; k < n; k++) {
      const ho = (hb + k) * HT_SIZE;
      if (t < HT[ho + HT_AT] || t >= HT[ho + HT_AT] + HT[ho + HT_LEN]) continue;
      const nb = HT[ho + HT_NBOX], b0 = HT[ho + HT_BOX0];
      for (let j = 0; j < nb && nhit < 8; j++) box(pv.hit, (nhit++) * 4, px, py, f, T.boxes, (b0 + j) * 4);
    }
  }
  pv.nHurt = nh; pv.nHit = nhit;
  const P = F.push, so = S[o + P_AIR] ? 8 : ((crouch || state === ST_KNOCKDOWN || state === ST_KO) ? 4 : 0);
  box(pv.push, 0, px, py, f, P, so);
  // body size (P_SIZE_PCT): hurt and push boxes scale around the feet; hit boxes do not
  const sz = S[o + P_SIZE_PCT];
  pv.size = sz > 0 ? sz : 100;
  pv.flying = S[o + P_FLY] > 0;
  // can't block or guard now (a trait's P_NO_GUARD, or the decree no_guard)
  pv.noGuard = S[o + L.P_NO_GUARD] !== 0 || (S[L.G_RULE_FLAGS] & 1) !== 0;
  if (sz > 0 && sz !== 100) {
    const cx = px * U, cy = py * U, s = sz / 100;
    for (let k = 0; k < nh * 4; k += 2) { pv.hurt[k] = cx + (pv.hurt[k] - cx) * s; pv.hurt[k + 1] = cy + (pv.hurt[k + 1] - cy) * s; }
    for (let k = 0; k < 4; k += 2) { pv.push[k] = cx + (pv.push[k] - cx) * s; pv.push[k + 1] = cy + (pv.push[k + 1] - cy) * s; }
  }
  // decree 'above it all': the owner's hurt and push boxes lifted (hit boxes not)
  const lift = S[L.G_RULE_LIFT] > 0 && S[L.G_DECREE_BY] === p ? S[L.G_RULE_LIFT] * U : 0;
  pv.lift = lift;
  if (lift) {
    for (let k = 1; k < nh * 4; k += 2) pv.hurt[k] += lift;
    pv.push[1] += lift; pv.push[3] += lift;
  }
}
