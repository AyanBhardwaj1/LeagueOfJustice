// League of Justice: Staccato's trait "Tempo". Owner: traits (numbers: combat, data/fighters/staccato.json trait).
//
// He fights to a beat. A beat falls every params.beatFrames (30) fight frames, every doubleBeatFrames (15) while
// Double time runs. A hit or a blocked hit of his that connects within params.window (3) frames of a beat is on the
// beat: +1 groove (max trait.max.groove, 4), once per beat. Each groove: +rules.damagePercentPerGroove (3) % damage
// and +rules.movePercentPerGroove (5) % walk and dash speed. At rules.pocketGroove (4) groove ("in the pocket") his
// blocked hits add rules.pocketBlockstun (1) frame of blockstun. params.decayFrames (60) without an on-beat contact
// costs 1 groove (the timer restarts).
//   T "Count in": the beat restarts so the next beat falls rules.countInLead (6) frames after the move ends; if he
//     is not hit before its last frame he gains 1 groove.
//   2T "Double time" (data spends 2 groove): for params.doubleFrames (180) the beat comes every 15 frames.
//   Wall jump: in the air, within rules.wallJump.within (40) cm of a wall and moving toward it, press up + away from
//     it (7 or 9): he springs off at rules.wallJump.vx / vy (6, 9) cm per frame, once per jump (perJump), and can
//     act at once.
// The beat clock only runs on fight frames he is not frozen in hit stop (it pauses with the hit).
//
// Trait vars (view.p[i].trait):
//   0 groove 0..4     1 beatT  frames since the last beat   2 doubleT  frames of Double time left
//   3 toBeat frames to the next beat     4 beatNo  beats so far (wraps at 2^20)    5 scored  last beat id scored
//   6 since  frames since an on-beat contact   7 countIn  1 while a count in is pending
//   8 wallUsed  1 once he wall-jumped this jump      9 period  current beat length (frames)
// TRAIT events (a = code): 1 beat (b beatNo, c period)  2 on beat (b groove, c 1 if it rose, d 1 hit / 2 block)
//   3 groove fades (b groove)  4 count in starts  5 count in done (b groove)  6 double time (b frames)
//   7 double time ends  8 wall jump (b wall side -1/1)
import { P_X, P_AIR, P_STATE, P_STATE_T, P_MOVE_T, P_BITS, P_PRESS, P_HELPLESS, P_VX, P_VY, P_BLOCKSTUN, P_TRAIT, ST_JUMP, pOff } from '../layout.js';
import { ival, cmval, moveId, inMove, moveTotal, wallX, trait, B_UP, B_LEFT, B_RIGHT } from './_util.js';

const GROOVE = 0, BEAT_T = 1, DOUBLE_T = 2, TO_BEAT = 3, BEAT_NO = 4, SCORED = 5, SINCE = 6, COUNT_IN = 7,
  WALL_USED = 8, PERIOD = 9;
export const VARS = ['groove', 'beatT', 'doubleT', 'toBeat', 'beatNo', 'scored', 'since', 'countIn', 'wallUsed', 'period'];
export const EVENTS = ['', 'beat', 'onBeat', 'grooveFade', 'countIn', 'countInDone', 'doubleTime', 'doubleTimeEnd', 'wallJump'];

const WRAP = (1 << 20) - 1;

function grooveUp(m, p, t, code, how) {
  const S = m.S, o = pOff(p) + P_TRAIT;
  let rose = 0;
  if (S[o + GROOVE] < t.max) { S[o + GROOVE]++; rose = 1; }
  trait(m, p, code, S[o + GROOVE], rose, how, 0);
}

// an on-beat contact: score it once per beat
function contact(m, p, how) {
  const S = m.S, o = pOff(p) + P_TRAIT, t = m.tc[p];
  let id = -1;
  if (S[o + BEAT_T] <= t.window) id = S[o + BEAT_NO];
  else if (S[o + TO_BEAT] <= t.window) id = (S[o + BEAT_NO] + 1) & WRAP;
  if (id < 0) return;
  S[o + SINCE] = 0;
  if (S[o + SCORED] === id) return;
  S[o + SCORED] = id;
  grooveUp(m, p, t, 2, how);
}

export default {
  setup(m, p, F, T) {
    const tr = F.json.trait || {};
    const pr = tr.params || {}, r = tr.rules || {}, wj = r.wallJump || {};
    m.tc[p] = {
      count: moveId(T, 'T'), double: moveId(T, '2T'),
      beat: Math.max(4, ival(pr, 'beatFrames', 30)), beatFast: Math.max(2, ival(pr, 'doubleBeatFrames', 15)),
      doubleFrames: ival(pr, 'doubleFrames', 180), window: ival(pr, 'window', 3), decay: Math.max(1, ival(pr, 'decayFrames', 60)),
      max: ival(tr.max || {}, 'groove', 4),
      dmgPer: ival(r, 'damagePercentPerGroove', 3), movePer: ival(r, 'movePercentPerGroove', 5),
      pocket: ival(r, 'pocketGroove', 4), pocketStun: ival(r, 'pocketBlockstun', 1), lead: ival(r, 'countInLead', 6),
      wjWithin: cmval(wj, 'within', 40), wjVx: cmval(wj, 'vx', 6), wjVy: cmval(wj, 'vy', 9), wjPer: ival(wj, 'perJump', 1),
    };
  },
  init(m, p) {
    const S = m.S, o = pOff(p) + P_TRAIT, t = m.tc[p];
    S[o + BEAT_T] = 0; S[o + DOUBLE_T] = 0; S[o + TO_BEAT] = t.beat; S[o + BEAT_NO] = 0; S[o + SCORED] = -1;
    S[o + SINCE] = 0; S[o + COUNT_IN] = 0; S[o + WALL_USED] = 0; S[o + PERIOD] = t.beat;
  },
  onMoveStart(m, p, move) {
    const S = m.S, o = pOff(p) + P_TRAIT, t = m.tc[p];
    if (move === t.count && t.count >= 0) {
      // the move's frame 1 is this frame; its last frame is total - 1 frames on; the beat lands `lead` after that
      S[o + TO_BEAT] = moveTotal(m, p, move) + t.lead;
      S[o + COUNT_IN] = 1;
      trait(m, p, 4, 0, 0, 0, 0);
    } else if (move === t.double && t.double >= 0) {
      S[o + DOUBLE_T] = t.doubleFrames + 1;        // this frame's update takes one off
      S[o + PERIOD] = t.beatFast;
      if (S[o + TO_BEAT] > t.beatFast) S[o + TO_BEAT] = t.beatFast;
      trait(m, p, 6, t.doubleFrames, 0, 0, 0);
    }
  },
  update(m, p) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p];
    // the beat clock
    if (S[v + DOUBLE_T] > 0 && --S[v + DOUBLE_T] === 0) { S[v + PERIOD] = t.beat; trait(m, p, 7, 0, 0, 0, 0); }
    S[v + BEAT_T]++;
    if (--S[v + TO_BEAT] <= 0) {
      S[v + BEAT_T] = 0;
      S[v + TO_BEAT] = S[v + PERIOD];
      S[v + BEAT_NO] = (S[v + BEAT_NO] + 1) & WRAP;
      trait(m, p, 1, S[v + BEAT_NO], S[v + PERIOD], 0, 0);
    }
    // groove fades without on-beat contact
    if (++S[v + SINCE] >= t.decay) {
      S[v + SINCE] = 0;
      if (S[v + GROOVE] > 0) { S[v + GROOVE]--; trait(m, p, 3, S[v + GROOVE], 0, 0, 0); }
    }
    // count in: done on its last frame if he was not hit out of it
    if (S[v + COUNT_IN]) {
      if (!inMove(m, p, t.count)) S[v + COUNT_IN] = 0;
      else if (S[o + P_MOVE_T] >= moveTotal(m, p, t.count)) { S[v + COUNT_IN] = 0; S[v + SINCE] = 0; grooveUp(m, p, t, 5, 3); }
    }
    // wall jump
    if (!S[o + P_AIR]) S[v + WALL_USED] = 0;
    else if (S[o + P_STATE] === ST_JUMP && !S[o + P_HELPLESS] && S[o + P_STATE_T] > 0 && S[v + WALL_USED] < t.wjPer) {
      const hw = wallX(m, p), x = S[o + P_X];
      const side = x >= hw - t.wjWithin ? 1 : (x <= t.wjWithin - hw ? -1 : 0);
      if (side !== 0 && S[o + P_VX] * side > 0) {            // near a wall and moving toward it
        const away = side > 0 ? B_LEFT : B_RIGHT, bits = S[o + P_BITS];
        if ((bits & B_UP) && (bits & away) && (S[o + P_PRESS] & (B_UP | away))) {
          S[o + P_VX] = (0 - side) * t.wjVx;
          S[o + P_VY] = t.wjVy;
          S[v + WALL_USED]++;
          trait(m, p, 8, side, 0, 0, 0);
        }
      }
    }
  },
  onHit(m, p, d, h, ent) { contact(m, p, 1); },
  onBlockHit(m, p, d, h, ent) {
    const S = m.S, t = m.tc[p];
    contact(m, p, 2);
    if (S[pOff(p) + P_TRAIT + GROOVE] >= t.pocket && t.pocketStun > 0) S[pOff(d) + P_BLOCKSTUN] += t.pocketStun;
  },
  damageOut(m, p, d, dmg) { return ((dmg * (100 + m.tc[p].dmgPer * m.S[pOff(p) + P_TRAIT + GROOVE])) / 100) | 0; },
  // own walk and dash speed (asked with self === p; another fighter's walk is not his business)
  walkPercent(m, self, p) {
    if (p !== self) return 100;
    return 100 + m.tc[self].movePer * m.S[pOff(self) + P_TRAIT + GROOVE];
  },
};

