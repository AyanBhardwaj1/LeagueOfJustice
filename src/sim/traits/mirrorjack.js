// League of Justice: Mirrorjack's trait "Understudy". Owner: traits (spec: docs/combat/traits.md section 22; numbers:
// data/fighters/mirrorjack.json trait block). The sim gives him hidden copies of every enemy move of a kind in
// rules.copyKinds (special, oath), named '~copy:<member>:<id>' (T.copy[member][their move] = his index).
//
// T "Mirror": an opponent's move of a copied kind that starts on T's frames params.watchFrom..watchTo (4-24) is
//   copied: copied = that move + 1 (its index in the opponent's table), copies = params.copyUses (2).
// 22x.c "Encore" (data: requires copies >= 1, spends 1; the stance twin of 22x Palmed card): as it starts, the copied
//   move's group plays in its place, in the version of the button pressed (L / M / H, the Oath on 22LM.c; with no
//   such version, the nearest: the next weaker first, an Oath falls back to H). It runs on his body, from his spot.
//   Its hits and shots deal rules.encoreDamagePercent (80) %, an Oath rules.encoreOathDamagePercent (120) %; while
//   disguised a special deals rules.disguiseEncorePercent (100) % (an Oath keeps its 120). With no copy to play (its
//   member gone) the stand-in data plays as written.
// 2T "Quick change": on its first active frame disguise = params.disguiseFrames (300). Render draws the opponent's look;
//   the only mechanical change is the Encore percent.
// 41236 "The mark" (rules.liftMoves): on the throw's damage frame he takes rules.liftStealMeter (500) meter from the
//   opponent (or all they have) and adds it to his own.
// Timers count in real frames (afterPositions).
//
// Trait vars (view.p[i].trait):
//   0 copies  1 copied (opponent move index + 1)  2 disguise (frames left)  3 copiedMember (enemy member)
//   4 disguiseStamp  5 markStamp  6 copyShots (entity bits: shots from a copied special)  7 shotKind (the copy shot
//   striking now: 1 special, 2 Oath)  8 encoreMove (the opponent's move index + 1 his last Encore played)
//   9 copyOathShots (entity bits: shots from a copied Oath)
// TRAIT events (a = code): 1 copied ("Ooh, I'll have that."; b the copied move's index in the opponent's table)
//   2 Encore (b the index of the version played, in the opponent's table)  3 disguise on  4 disguise ends
//   5 meter stolen (b amount)
import {
  P_STATE, P_MOVE, P_MOVE_T, P_MOVE_F0, P_METER, P_MEMBER, P_THROW_MOVE, P_THROW_T, P_TRAIT, ST_ATTACK, ST_THROWING,
  pOff,
} from '../layout.js';
import { MV_SIZE, MV_KIND, MV_STARTUP, MV_THROW_DMG_AT } from '../../data/load.js';
import { KIND_SPECIAL, KIND_OATH } from '../events.js';
import { traitApi } from '../sim.js';
import { foe, ival, moveId, inMove, trait } from './_util.js';

const COPIES = 0, COPIED = 1, DISGUISE = 2, MEMBER = 3, DIS_ST = 4, MARK_ST = 5, SHOTS = 6, SHOT_K = 7, ENCORE = 8, OATH_SHOTS = 9;
export const VARS = ['copies', 'copied', 'disguise', 'copiedMember', 'disguiseStamp', 'markStamp', 'copyShots', 'shotKind', 'encoreMove',
  'copyOathShots'];
export const EVENTS = ['', 'copied', 'encore', 'disguise', 'disguiseEnds', 'meterStolen'];
const KIND_BY_NAME = { special: KIND_SPECIAL, oath: KIND_OATH };
const SLOT = { L: 0, M: 1, H: 2, oath: 3 };

// the encore percent for the copy of kind k
function encorePct(m, p, k) {
  const t = m.tc[p];
  if (k === KIND_OATH) return t.oathPct;
  return m.S[pOff(p) + P_TRAIT + DISGUISE] > 0 ? t.disguisePct : t.pct;
}

export default {
  setup(m, p, F, T) {
    const tr = F.json.trait || {};
    const pr = tr.params || {}, ru = tr.rules || {};
    const kinds = new Int32Array(16);
    for (const k of Array.isArray(ru.copyKinds) ? ru.copyKinds : ['special', 'oath']) if (KIND_BY_NAME[k] !== undefined) kinds[KIND_BY_NAME[k]] = 1;
    const encore = new Int32Array(T.n).fill(-1);   // Encore move -> wanted version slot
    const em = Array.isArray(ru.encoreMoves) ? ru.encoreMoves : ['22L.c', '22M.c', '22H.c', '22LM.c'];
    em.forEach((id, k) => { const i = moveId(T, id); if (i >= 0) encore[i] = k < 3 ? k : 3; });
    const lift = new Int32Array(T.n);
    for (const id of Array.isArray(ru.liftMoves) ? ru.liftMoves : []) { const i = moveId(T, id); if (i >= 0) lift[i] = 1; }
    // per enemy member: each of their moves' group (interned) and version slot, and which of his moves are copies
    const isCopy = new Int32Array(T.n);
    const grp = [], slot = [];
    const tag = m.F.length > 2, base = (p & 1) ^ 1;
    const copies = T.copy || [];
    for (let k = 0; k < copies.length; k++) {
      const eb = tag ? base + 2 * k : p ^ 1;
      const ms = (m.F[eb] && m.F[eb].json && m.F[eb].json.moves) || [];
      const names = [], g = new Int32Array(ms.length).fill(-1), s = new Int32Array(ms.length).fill(-1);
      for (let j = 0; j < ms.length; j++) {
        const mv = ms[j];
        if (!mv || copies[k][j] < 0) continue;
        isCopy[copies[k][j]] = 1;
        const gn = mv.group ? String(mv.group) : '#' + mv.id;
        let gi = names.indexOf(gn);
        if (gi < 0) { gi = names.length; names.push(gn); }
        g[j] = gi;
        s[j] = SLOT[mv.version] !== undefined ? SLOT[mv.version] : (mv.kind === 'oath' ? 3 : 0);
      }
      grp.push(g); slot.push(s);
    }
    m.tc[p] = {
      mirror: moveId(T, 'T'), change: moveId(T, '2T'), kinds, encore, lift, isCopy, grp, slot,
      watchFrom: ival(pr, 'watchFrom', 4), watchTo: ival(pr, 'watchTo', 24), uses: ival(pr, 'copyUses', 2),
      disguiseFrames: ival(pr, 'disguiseFrames', 300), pct: ival(ru, 'encoreDamagePercent', 80),
      oathPct: ival(ru, 'encoreOathDamagePercent', 120), disguisePct: ival(ru, 'disguiseEncorePercent', 100),
      steal: ival(ru, 'liftStealMeter', 500),
    };
  },
  init(m, p) {
    const S = m.S, v = pOff(p) + P_TRAIT;
    for (let k = 0; k < 16; k++) S[v + k] = 0;
  },
  // T watches: a copied kind started on its frames 4-24
  onOpponentMoveStart(m, p, q, move) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p];
    if (!inMove(m, p, t.mirror) || move < 0 || move >= m.T[q].nFighter) return;
    const f = S[o + P_MOVE_T];
    if (f < t.watchFrom || f > t.watchTo || !t.kinds[m.T[q].mv[move * MV_SIZE + MV_KIND]]) return;
    const mem = t.grp.length > 1 ? S[pOff(q) + P_MEMBER] & 1 : 0;
    if (!t.grp[mem] || t.grp[mem][move] < 0) return;
    S[v + COPIED] = move + 1; S[v + MEMBER] = mem; S[v + COPIES] = t.uses;
    trait(m, p, 1, move, mem, 0, 0);
  },
  onMoveStart(m, p, move) {
    const S = m.S, v = pOff(p) + P_TRAIT, t = m.tc[p];
    const want = move >= 0 && move < t.encore.length ? t.encore[move] : -1;
    if (want < 0 || !S[v + COPIED]) return;
    const mem = S[v + MEMBER], g = t.grp[mem], sl = t.slot[mem], fm = S[v + COPIED] - 1;
    if (!g || fm >= g.length || g[fm] < 0) return;
    // the version of the button pressed, else the nearest (ties: the weaker)
    let best = -1, bestD = 99;
    for (let j = 0; j < g.length; j++) {
      if (g[j] !== g[fm]) continue;
      const dd = sl[j] === want ? 0 : (sl[j] < want ? (want - sl[j]) * 2 - 1 : (sl[j] - want) * 2);
      if (dd < bestD) { bestD = dd; best = j; }
    }
    if (best < 0) return;
    const cp = m.T[p].copy;
    const idx = cp && cp[mem] && best < cp[mem].length ? cp[mem][best] : -1;
    if (idx < 0) return;
    S[v + ENCORE] = best + 1;
    trait(m, p, 2, best, mem, 0, 0);
    traitApi.startMove(m, p, idx, 1);
  },
  onProjectile(m, p, e) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p];
    const i = S[o + P_STATE] === ST_ATTACK ? S[o + P_MOVE] : -1;
    const oath = i >= 0 && i < t.isCopy.length && t.isCopy[i] && m.T[p].mv[i * MV_SIZE + MV_KIND] === KIND_OATH;
    if (i >= 0 && i < t.isCopy.length && t.isCopy[i] && !oath) S[v + SHOTS] |= 1 << e; else S[v + SHOTS] &= ~(1 << e);
    if (oath) S[v + OATH_SHOTS] |= 1 << e; else S[v + OATH_SHOTS] &= ~(1 << e);
  },
  // an own shot about to strike: note the copy percent for damageOut (the hit record is unchanged)
  projHit(m, a, _d, h, ent) {
    const S = m.S, v = pOff(a) + P_TRAIT;
    S[v + SHOT_K] = ent < 0 ? 0 : ((S[v + SHOTS] >>> ent) & 1 ? 1 : ((S[v + OATH_SHOTS] >>> ent) & 1 ? 2 : 0));
    return h;
  },
  damageOut(m, a, _d, dmg, isProj) {
    const S = m.S, o = pOff(a), v = o + P_TRAIT, t = m.tc[a];
    let k = -1;
    if (isProj) { if (S[v + SHOT_K]) k = S[v + SHOT_K] === 2 ? KIND_OATH : KIND_SPECIAL; S[v + SHOT_K] = 0; }
    else if (S[o + P_STATE] === ST_ATTACK && t.isCopy[S[o + P_MOVE]]) k = m.T[a].mv[S[o + P_MOVE] * MV_SIZE + MV_KIND];
    if (k < 0) return dmg;
    const pct = encorePct(m, a, k);
    return pct !== 100 ? ((dmg * pct) / 100) | 0 : dmg;
  },
  update(m, p) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p];
    if (inMove(m, p, t.change) && S[o + P_MOVE_T] === m.T[p].mv[t.change * MV_SIZE + MV_STARTUP] + 1 &&
      S[v + DIS_ST] !== S[o + P_MOVE_F0] + 1) {
      S[v + DIS_ST] = S[o + P_MOVE_F0] + 1;
      S[v + DISGUISE] = t.disguiseFrames + 1;   // counted down from this same frame's afterPositions
      trait(m, p, 3, t.disguiseFrames, 0, 0, 0);
    }
  },
  afterPositions(m, p) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p];
    if (S[v + DISGUISE] > 0 && --S[v + DISGUISE] === 0) trait(m, p, 4, 0, 0, 0, 0);
    // The mark: the meter goes on the throw's damage frame
    if (S[o + P_STATE] === ST_THROWING) {
      const i = S[o + P_THROW_MOVE];
      if (i >= 0 && i < t.lift.length && t.lift[i] && S[o + P_THROW_T] >= m.T[p].mv[i * MV_SIZE + MV_THROW_DMG_AT] &&
        S[v + MARK_ST] !== S[o + P_MOVE_F0] + 1) {
        S[v + MARK_ST] = S[o + P_MOVE_F0] + 1;
        const oq = pOff(foe(p));
        let n = t.steal;
        if (n > S[oq + P_METER]) n = S[oq + P_METER];
        S[oq + P_METER] -= n;
        S[o + P_METER] += n;
        if (S[o + P_METER] > m.R.meterMax) S[o + P_METER] = m.R.meterMax;
        trait(m, p, 5, n, 0, 0, 0);
      }
    }
  },
};
