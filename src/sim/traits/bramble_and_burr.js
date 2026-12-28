// League of Justice: Bramble & Burr's trait "Fetch". Owner: traits (spec: docs/combat/traits.md section 23; numbers:
// data/fighters/bramble_and_burr.json trait block). Burr is the sim's companion entity (E_KIND 4: spawned at his
// hover spot, follows her, his own hurtbox and E_HP, rides the shot of a move whose projectile has origin "burr",
// falls when down, E_FLAGS 32). This trait keeps his timers and does the rest:
//
// - T Fetch / 6T Snatch (rules.burrMoves) need burr = 1, burrCool = 0, and Burr home (not on a shot or flying back).
//   When his shot ends he flies back to his hover spot over params.returnFrames (20), in a straight line; then
//   burrCool = params.cooldown (50).
// - His shots deal rules.burrDamagePercentWhenHurt: [[300, 100], [0, 80]] = 100% at 300 hp or more, 80% below.
// - Each hit on him costs burrHp its damage (sim). At 0: burr = 0, he falls and is down for params.downFrames (600);
//   then he is back at full hp (params.burrHp).
// - 4T Burr, here: ends his shot; he is back at the hover spot on the move's frame 4, and burrCool = 0.
// - 2T Mend, on its first active frame: +params.mendHp (250) burrHp, up to the cap; if he is down, he is back at 250.
// - After params.perchEvery (240) idle frames at his spot he perches on her shoulder for 30 frames (render only).
// Timers count in real frames (afterPositions).
//
// Trait vars (view.p[i].trait):
//   0 burr (1 up, 0 down)  1 burrHp  2 burrCool  3 burrDown (frames left)  4 riding (1 while on a shot)
//   5 returnT (frames of the flight back left)  6 fromX  7 fromY (where the flight back or recall starts, units)
//   8 idleT  9 perch (frames left; render)  10 lastHp  11 mendStamp  12 shotPct (Burr's shot striking now)
// TRAIT events (a = code): 1 Burr hit (b damage, c hp left)  2 Burr down  3 Burr mended or back (b hp; c 0 mended,
//   1 mended from down, 2 back after his down time)  4 Burr recalled (b 1 if he was on a shot)  5 perch (render)
import { P_MOVE_T, P_MOVE_F0, P_FACING, P_X, P_Y, P_TRAIT, pOff,
  E_ACTIVE, E_KIND, E_MOVE, E_X, E_Y, E_HP, E_FLAGS, eOff } from '../layout.js';
import { MV_SIZE, MV_STARTUP } from '../../data/load.js';
import { traitApi } from '../sim.js';
import { ival, moveId, inMove, trait } from './_util.js';

const BURR = 0, HP = 1, COOL = 2, DOWN = 3, RIDE = 4, RET = 5, FX = 6, FY = 7, IDLE = 8, PERCH = 9, LAST = 10, MEND_ST = 11, SHOT_PCT = 12;
export const VARS = ['burr', 'burrHp', 'burrCool', 'burrDown', 'riding', 'returnT', 'fromX', 'fromY', 'idleT', 'perch', 'lastHp',
  'mendStamp', 'shotPct'];
export const EVENTS = ['', 'burrHit', 'burrDown', 'burrBack', 'burrRecalled', 'perch'];
const DOWN_FLAG = 32, PERCH_FRAMES = 30, RECALL_FRAMES = 4;

// his hover spot (units) for her facing
function homeX(m, p) { const o = pOff(p); return m.S[o + P_X] + (m.S[o + P_FACING] || 1) * m.F[p].companion.hoverX; }
function homeY(m, p) { return m.S[pOff(p) + P_Y] + m.F[p].companion.hoverY; }
function lerp(a, b, k, n) { return a + (((b - a) * k) / n | 0); }

export default {
  setup(m, p, F, T) {
    const tr = F.json.trait || {}, pr = tr.params || {}, ru = tr.rules || {};
    const burrMove = new Int32Array(T.n);
    for (const id of Array.isArray(ru.burrMoves) ? ru.burrMoves : ['T', '6T']) { const i = moveId(T, id); if (i >= 0) burrMove[i] = 1; }
    // hp thresholds, highest first: [[300, 100], [0, 80]]
    const steps = (Array.isArray(ru.burrDamagePercentWhenHurt) ? ru.burrDamagePercentWhenHurt : [[300, 100], [0, 80]])
      .filter((s) => Array.isArray(s) && s.length >= 2).map((s) => [s[0] | 0, s[1] | 0]).sort((a, b) => b[0] - a[0]);
    m.tc[p] = {
      burrMove, recall: moveId(T, '4T'), mend: moveId(T, '2T'),
      atHp: Int32Array.from(steps.map((s) => s[0])), pct: Int32Array.from(steps.map((s) => s[1])),
      hpMax: ival(pr, 'burrHp', 600), mendHp: ival(pr, 'mendHp', 250), downFrames: ival(pr, 'downFrames', 600),
      cooldown: ival(pr, 'cooldown', 50), returnFrames: Math.max(1, ival(pr, 'returnFrames', 20)),
      perchEvery: ival(pr, 'perchEvery', 240),
    };
  },
  init(m, p) {
    const S = m.S, v = pOff(p) + P_TRAIT;
    for (let k = RIDE; k < 16; k++) S[v + k] = 0;
    S[v + LAST] = S[v + HP];
  },
  // Fetch and Snatch need Burr up, home and rested
  canStart(m, p, i) {
    const t = m.tc[p];
    if (i < 0 || i >= t.burrMove.length || !t.burrMove[i]) return true;
    const S = m.S, v = pOff(p) + P_TRAIT, e = traitApi.companion(m, p);
    return S[v + BURR] > 0 && S[v + COOL] === 0 && !S[v + RIDE] && !S[v + RET] && e >= 0 && !(S[eOff(e) + E_FLAGS] & DOWN_FLAG);
  },
  onMoveStart(m, p, move) {
    const S = m.S, v = pOff(p) + P_TRAIT, t = m.tc[p];
    if (move !== t.recall || move < 0) return;
    const e = traitApi.companion(m, p);
    if (e < 0) return;
    const eo = eOff(e), r = S[eo + E_MOVE] - 1, was = S[v + RIDE] ? 1 : 0;
    if (r >= 0 && S[eOff(r) + E_ACTIVE] && S[eOff(r) + E_KIND] === 1) S[eOff(r) + E_ACTIVE] = 0;   // the shot ends
    S[eo + E_MOVE] = 0;
    S[v + RIDE] = 0; S[v + RET] = 0; S[v + COOL] = 0; S[v + IDLE] = 0; S[v + PERCH] = 0;
    S[v + FX] = S[eo + E_X]; S[v + FY] = S[eo + E_Y];
    trait(m, p, 4, was, 0, 0, 0);
  },
  update(m, p) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p];
    if (!inMove(m, p, t.mend) || S[o + P_MOVE_T] !== m.T[p].mv[t.mend * MV_SIZE + MV_STARTUP] + 1 || S[v + MEND_ST] === S[o + P_MOVE_F0] + 1) return;
    S[v + MEND_ST] = S[o + P_MOVE_F0] + 1;
    const e = traitApi.companion(m, p);
    if (e < 0) return;
    const eo = eOff(e);
    if (S[eo + E_FLAGS] & DOWN_FLAG) {
      S[eo + E_FLAGS] &= ~DOWN_FLAG; S[eo + E_HP] = t.mendHp > t.hpMax ? t.hpMax : t.mendHp;
      S[v + BURR] = 1; S[v + DOWN] = 0;
      S[v + HP] = S[eo + E_HP]; S[v + LAST] = S[eo + E_HP];
      trait(m, p, 3, S[eo + E_HP], 1, 0, 0);
    } else {
      let hp = S[eo + E_HP] + t.mendHp;
      if (hp > t.hpMax) hp = t.hpMax;
      S[eo + E_HP] = hp; S[v + HP] = hp; S[v + LAST] = hp;
      trait(m, p, 3, hp, 0, 0, 0);
    }
  },
  onCompanionHit(m, p, e, dmg) {
    const S = m.S, v = pOff(p) + P_TRAIT, t = m.tc[p], eo = eOff(e);
    S[v + HP] = S[eo + E_HP]; S[v + LAST] = S[eo + E_HP]; S[v + IDLE] = 0; S[v + PERCH] = 0;
    trait(m, p, 1, dmg, S[eo + E_HP], 0, 0);
    if (S[eo + E_FLAGS] & DOWN_FLAG) {
      S[v + BURR] = 0; S[v + DOWN] = t.downFrames; S[v + RIDE] = 0; S[v + RET] = 0; S[v + COOL] = 0;
      trait(m, p, 2, 0, 0, 0, 0);
    }
  },
  // one of Burr's shots about to strike: his hp sets the damage percent (the hit record is unchanged)
  projHit(m, a, _d, h, ent) {
    const S = m.S, v = pOff(a) + P_TRAIT, t = m.tc[a];
    S[v + SHOT_PCT] = 0;
    if (ent < 0) return h;
    const i = S[eOff(ent) + E_MOVE];
    if (i < 0 || i >= t.burrMove.length || !t.burrMove[i]) return h;
    const e = traitApi.companion(m, a), hp = e >= 0 ? S[eOff(e) + E_HP] : S[v + HP];
    let pct = 100;
    for (let k = 0; k < t.atHp.length; k++) if (hp >= t.atHp[k]) { pct = t.pct[k]; break; }
    S[v + SHOT_PCT] = pct;
    return h;
  },
  damageOut(m, a, _d, dmg, isProj) {
    const S = m.S, v = pOff(a) + P_TRAIT;
    if (!isProj || !S[v + SHOT_PCT]) return dmg;
    const pct = S[v + SHOT_PCT];
    S[v + SHOT_PCT] = 0;
    return pct !== 100 ? ((dmg * pct) / 100) | 0 : dmg;
  },
  afterPositions(m, p) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p];
    const e = traitApi.companion(m, p);
    if (e < 0) return;   // spawned by the sim after this, on the round's first frame
    const eo = eOff(e);
    if (S[v + COOL] > 0) S[v + COOL]--;
    // hp: an outside change of the var (training) goes to Burr; otherwise the var follows him
    if (S[v + HP] !== S[v + LAST]) S[eo + E_HP] = S[v + HP] < 0 ? 0 : (S[v + HP] > t.hpMax ? t.hpMax : S[v + HP]);
    S[v + HP] = S[eo + E_HP]; S[v + LAST] = S[eo + E_HP];
    // down: back at full hp when his time is up
    if (S[eo + E_FLAGS] & DOWN_FLAG) {
      S[v + BURR] = 0;
      if (S[v + DOWN] > 0 && --S[v + DOWN] === 0) {
        S[eo + E_FLAGS] &= ~DOWN_FLAG; S[eo + E_HP] = t.hpMax; S[v + HP] = t.hpMax; S[v + LAST] = t.hpMax; S[v + BURR] = 1;
        trait(m, p, 3, t.hpMax, 2, 0, 0);
      }
      return;
    }
    S[v + BURR] = 1;
    // on a shot; when it ends he flies back in a straight line
    const r = S[eo + E_MOVE] - 1;
    if (r >= 0 && S[eOff(r) + E_ACTIVE] && S[eOff(r) + E_KIND] === 1) { S[v + RIDE] = 1; S[v + IDLE] = 0; S[v + PERCH] = 0; return; }
    if (S[v + RIDE]) {
      S[v + RIDE] = 0; S[eo + E_MOVE] = 0;
      S[v + RET] = t.returnFrames; S[v + FX] = S[eo + E_X]; S[v + FY] = S[eo + E_Y];
    }
    if (S[v + RET] > 0) {
      const k = t.returnFrames - S[v + RET] + 1;
      S[eo + E_X] = lerp(S[v + FX], homeX(m, p), k, t.returnFrames); S[eo + E_Y] = lerp(S[v + FY], homeY(m, p), k, t.returnFrames);
      if (--S[v + RET] === 0) S[v + COOL] = t.cooldown;
      return;
    }
    // 4T: home on the move's frame 4
    if (inMove(m, p, t.recall) && S[o + P_MOVE_T] <= RECALL_FRAMES) {
      const k = S[o + P_MOVE_T] < 1 ? 1 : S[o + P_MOVE_T];
      S[eo + E_X] = lerp(S[v + FX], homeX(m, p), k, RECALL_FRAMES); S[eo + E_Y] = lerp(S[v + FY], homeY(m, p), k, RECALL_FRAMES);
      return;
    }
    // idle at his spot: a perch every so often (render)
    if (S[v + PERCH] > 0) { S[v + PERCH]--; return; }
    if (++S[v + IDLE] >= t.perchEvery) { S[v + IDLE] = 0; S[v + PERCH] = PERCH_FRAMES; trait(m, p, 5, 0, 0, 0, 0); }
  },
};
