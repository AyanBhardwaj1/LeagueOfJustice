// League of Justice: Svalla's trait "Verglas". Owner: traits (spec: docs/combat/traits.md section 21; numbers:
// data/fighters/svalla.json trait block).
//
// T "Spread ice": on move frame params.iceAt (14) an ice patch is laid flat on the floor, centred rules.iceAhead (90)
//   cm ahead of her, rules.iceWidth (170) cm wide (its centre kept at least 20 cm, and at least half its width, from
//   the walls), for params.iceLife (600) frames. At most rules.maxPatches (2): patch A is
//   always the older, and a third melts A first. Patches are trait state (no entity, no hurtbox).
// On her ice (feet centre over a patch, on the ground): her walk x rules.ownWalkPercent (150) %, dash x
//   rules.ownDashPercent (140) %, rime +params.rimePerFrameOnIce (4) a frame.
// The opponent on her ice: walk x rules.foeWalkPercent (70) %, dash x rules.foeDashPercent (75) %; a knockdown on her
//   ice slides them rules.foeKnockdownSlide (60) cm further away from her (over 10 frames, stopped by the wall).
// Rime 0..max.rime (1000): also +params.rimePerHit (60) per clean hit she lands.
// 2T "Rime armour" (data: requires rime 1000, spends it): the next rules.armourHits (2) hits she takes within
//   params.armourFrames (360), in any state, are armoured (no hit stun, the sim's armour path through extraArmor) and
//   deal rules.armourDamagePercent (50) %. Supers and unblockables go through, as for all armour.
// Timers count in real frames (afterPositions).
//
// Trait vars (view.p[i].trait):
//   0 rime  1 patches (count)  2 armour (plates left)  3 iceA (x cm)  4 iceB (x cm)  5 aLife  6 bLife
//   7 armourT (frames left)  8 iceStamp  9 onIce (bit 0 she is, bit 1 the opponent is)  10 slideT  11 slideDir
//   12 slid (1: this knockdown has slid)  13 armourPending
// TRAIT events (a = code): 1 ice patch (b x cm)  2 a plate breaks (b plates left)  3 rime armour on (b plates)
//   4 a patch melts (b x cm)  5 the armour fades (time)  6 knockdown slide (b direction)
import {
  P_X, P_AIR, P_FACING, P_STATE, P_MOVE_T, P_MOVE_F0, P_TRAIT, G_HALFW, ST_KNOCKDOWN, pOff,
} from '../layout.js';
import { CM, foe, abs, ival, moveId, inMove, wallX, trait } from './_util.js';

const RIME = 0, PATCHES = 1, ARMOUR = 2, IA = 3, IB = 4, AL = 5, BL = 6, ARMOUR_T = 7, ICE_ST = 8, ON = 9;
const SLIDE_T = 10, SLIDE_DIR = 11, SLID = 12, PENDING = 13;
export const VARS = ['rime', 'patches', 'armour', 'iceA', 'iceB', 'aLife', 'bLife', 'armourT', 'iceStamp', 'onIce',
  'slideT', 'slideDir', 'slid', 'armourPending'];
export const EVENTS = ['', 'icePatch', 'plateBreaks', 'rimeArmour', 'patchMelts', 'armourFades', 'slide'];
const SLIDE_FRAMES = 10;

// is x (units) over one of p's patches?
function overIce(m, p, x) {
  const S = m.S, v = pOff(p) + P_TRAIT, hw = m.tc[p].halfW;
  return (S[v + AL] > 0 && abs(x - S[v + IA] * CM) <= hw) || (S[v + BL] > 0 && abs(x - S[v + IB] * CM) <= hw);
}
function grounded(m, q) { return !m.S[pOff(q) + P_AIR]; }
function rime(m, p, n) {
  const S = m.S, v = pOff(p) + P_TRAIT;
  S[v + RIME] += n;
  if (S[v + RIME] > m.tc[p].maxRime) S[v + RIME] = m.tc[p].maxRime;
}

export default {
  setup(m, p, F, T) {
    const tr = F.json.trait || {};
    const pr = tr.params || {}, ru = tr.rules || {}, mx = tr.max || {};
    m.tc[p] = {
      spread: moveId(T, 'T'), plate: moveId(T, '2T'), iceAt: ival(pr, 'iceAt', 14), life: ival(pr, 'iceLife', 600),
      ahead: ival(ru, 'iceAhead', 90) * CM, halfW: (ival(ru, 'iceWidth', 170) * CM) >> 1, maxPatches: ival(ru, 'maxPatches', 2),
      ownWalk: ival(ru, 'ownWalkPercent', 150), ownDash: ival(ru, 'ownDashPercent', 140),
      foeWalk: ival(ru, 'foeWalkPercent', 70), foeDash: ival(ru, 'foeDashPercent', 75),
      slide: ival(ru, 'foeKnockdownSlide', 60) * CM, perFrame: ival(pr, 'rimePerFrameOnIce', 4), perHit: ival(pr, 'rimePerHit', 60),
      plates: ival(ru, 'armourHits', 2), armourFrames: ival(pr, 'armourFrames', 360), armourPct: ival(ru, 'armourDamagePercent', 50),
      maxRime: ival(mx, 'rime', 1000),
    };
  },
  init(m, p) {
    const S = m.S, v = pOff(p) + P_TRAIT;
    for (let k = 0; k < 16; k++) S[v + k] = 0;
  },
  update(m, p) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p];
    if (!inMove(m, p, t.spread) || S[o + P_MOVE_T] !== t.iceAt || S[v + ICE_ST] === S[o + P_MOVE_F0] + 1) return;
    S[v + ICE_ST] = S[o + P_MOVE_F0] + 1;
    const lim = S[G_HALFW] - (t.halfW > 20 * CM ? t.halfW : 20 * CM);
    let x = S[o + P_X] + S[o + P_FACING] * t.ahead;
    if (x > lim) x = lim; else if (x < -lim) x = -lim;
    const xc = (x / CM) | 0;
    const life = t.life + 1;   // counted down from this same frame's afterPositions
    if (S[v + AL] > 0 && S[v + BL] > 0) {
      if (t.maxPatches <= 2) { trait(m, p, 4, S[v + IA], 0, 0, 0); S[v + IA] = S[v + IB]; S[v + AL] = S[v + BL]; }
      S[v + IB] = xc; S[v + BL] = life;
    } else if (S[v + AL] > 0) { S[v + IB] = xc; S[v + BL] = life; }
    else if (S[v + BL] > 0) { S[v + IA] = S[v + IB]; S[v + AL] = S[v + BL]; S[v + IB] = xc; S[v + BL] = life; }
    else { S[v + IA] = xc; S[v + AL] = life; }
    S[v + PATCHES] = (S[v + AL] > 0 ? 1 : 0) + (S[v + BL] > 0 ? 1 : 0);
    trait(m, p, 1, xc, 0, 0, 0);
  },
  afterPositions(m, p) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p];
    S[v + PENDING] = 0;
    // melting: B first, so A (the older) can take B's place
    if (S[v + BL] > 0 && --S[v + BL] === 0) trait(m, p, 4, S[v + IB], 0, 0, 0);
    if (S[v + AL] > 0 && --S[v + AL] === 0) {
      trait(m, p, 4, S[v + IA], 0, 0, 0);
      if (S[v + BL] > 0) { S[v + IA] = S[v + IB]; S[v + AL] = S[v + BL]; S[v + BL] = 0; }
    }
    S[v + PATCHES] = (S[v + AL] > 0 ? 1 : 0) + (S[v + BL] > 0 ? 1 : 0);
    // who stands on the ice
    const q = foe(p), oq = pOff(q);
    const me = grounded(m, p) && overIce(m, p, S[o + P_X]) ? 1 : 0;
    const them = grounded(m, q) && overIce(m, p, S[oq + P_X]) ? 2 : 0;
    S[v + ON] = me | them;
    if (me) rime(m, p, t.perFrame);
    // rime armour time
    if (S[v + ARMOUR_T] > 0 && --S[v + ARMOUR_T] === 0 && S[v + ARMOUR] > 0) { S[v + ARMOUR] = 0; trait(m, p, 5, 0, 0, 0, 0); }
    // a knockdown on her ice slides them further away
    if (S[oq + P_STATE] !== ST_KNOCKDOWN) S[v + SLID] = 0;
    else if (!S[v + SLID]) {
      S[v + SLID] = 1;
      if (them) {
        S[v + SLIDE_T] = SLIDE_FRAMES;
        S[v + SLIDE_DIR] = S[oq + P_X] >= S[o + P_X] ? 1 : -1;
        trait(m, p, 6, S[v + SLIDE_DIR], 0, 0, 0);
      }
    }
    if (S[v + SLIDE_T] > 0) {
      S[v + SLIDE_T]--;
      const w = wallX(m, q);
      let x = S[oq + P_X] + S[v + SLIDE_DIR] * ((t.slide / SLIDE_FRAMES) | 0);
      if (x > w) x = w; else if (x < -w) x = -w;
      S[oq + P_X] = x;
    }
  },
  walkPercent(m, self, p) {
    const S = m.S, t = m.tc[self];
    if (!grounded(m, p) || !overIce(m, self, S[pOff(p) + P_X])) return 100;
    return p === self ? t.ownWalk : (p === foe(self) ? t.foeWalk : 100);
  },
  dashPercent(m, self, p) {
    const S = m.S, t = m.tc[self];
    if (!grounded(m, p) || !overIce(m, self, S[pOff(p) + P_X])) return 100;
    return p === self ? t.ownDash : (p === foe(self) ? t.foeDash : 100);
  },
  onHit(m, a) { rime(m, a, m.tc[a].perHit); },
  onMoveStart(m, p, move) {
    const S = m.S, v = pOff(p) + P_TRAIT, t = m.tc[p];
    if (move !== t.plate) return;
    S[v + ARMOUR] = t.plates;
    S[v + ARMOUR_T] = t.armourFrames + 1;   // counted down from this same frame's afterPositions
    trait(m, p, 3, t.plates, 0, 0, 0);
  },
  // rime armour: any state (the sim asks with move -1 outside her moves)
  extraArmor(m, p) {
    const S = m.S, v = pOff(p) + P_TRAIT;
    if (S[v + ARMOUR] <= 0) return 0;
    S[v + PENDING] = 1;
    return 1;
  },
  damageIn(m, d, _a, dmg) {
    const S = m.S, v = pOff(d) + P_TRAIT;
    if (!S[v + PENDING]) return dmg;
    S[v + PENDING] = 0;
    return ((dmg * m.tc[d].armourPct) / 100) | 0;
  },
  onArmor(m, p, fromTrait) {
    const S = m.S, v = pOff(p) + P_TRAIT;
    if (!fromTrait || S[v + ARMOUR] <= 0) return;
    S[v + ARMOUR]--;
    if (S[v + ARMOUR] === 0) S[v + ARMOUR_T] = 0;
    trait(m, p, 2, S[v + ARMOUR], 0, 0, 0);
  },
};
