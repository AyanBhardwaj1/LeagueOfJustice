// League of Justice: controller rumble from sim events (pure mixing, no DOM, no allocation). Owner: input.
//
// mixRumble(ring, pend, scale) reads one event ring ({ count, data: Int32Array }, contract section 6) and
// writes, per player, the strongest rumble this batch asks for into pend (Float64Array(6)):
//   pend[p * 3 + 0] strong motor 0..1, pend[p * 3 + 1] weak motor 0..1, pend[p * 3 + 2] duration ms.
// Only fight feedback rumbles: hits by strength, blocks, perfect guards, wall splats, ground bounces,
// super flashes, KOs, wall and floor breaks. Everything is scaled by `scale` (the player's intensity, 0..1).

import {
  HIT, BLOCK, PERFECT_GUARD, KO, WALL_SPLAT, WALL_BREAK, FLOOR_BREAK, GROUND_BOUNCE, SUPER_FLASH,
  EVENT_STRIDE, EV_TYPE, EV_PLAYER, EV_A, EV_B, EV_C, FLAG_COUNTER, FLAG_LAUNCH, FLAG_WALLSPLAT, FLAG_PUNISH,
} from '../sim/events.js';

// By hit strength 0 light, 1 medium, 2 heavy, 3 special, 4 super. Heavy must be felt, light barely.
const HIT_STRONG = new Float64Array([0.12, 0.32, 0.58, 0.72, 1.0]);
const HIT_WEAK = new Float64Array([0.42, 0.58, 0.80, 0.86, 1.0]);
const HIT_MS = new Float64Array([60, 90, 130, 160, 260]);
const BLOCK_STRONG = new Float64Array([0.0, 0.05, 0.14, 0.2, 0.3]);
const BLOCK_WEAK = new Float64Array([0.24, 0.3, 0.4, 0.45, 0.55]);
const BLOCK_MS = new Float64Array([45, 60, 80, 90, 120]);
const ATTACKER_SHARE = 0.35;    // the hitter feels a little of the impact

function clampStrength(s) { s |= 0; return s < 0 ? 0 : (s > 4 ? 4 : s); }

function add(pend, p, strong, weak, ms, scale) {
  if (p !== 0 && p !== 1) return;
  const o = p * 3;
  strong *= scale; weak *= scale;
  if (strong > 1) strong = 1;
  if (weak > 1) weak = 1;
  if (strong > pend[o]) pend[o] = strong;
  if (weak > pend[o + 1]) pend[o + 1] = weak;
  if (ms > pend[o + 2]) pend[o + 2] = ms;
}

/** Clear the per-player pending rumble. */
export function clearRumble(pend) { for (let i = 0; i < 6; i++) pend[i] = 0; }

/** Mix one event ring into pend. Returns 1 if anything wants to rumble, else 0. Allocates nothing. */
export function mixRumble(ring, pend, scale) {
  if (!ring || !(scale > 0)) return 0;
  const n = ring.count | 0, d = ring.data;
  if (n <= 0 || !d) return 0;
  let any = 0;
  for (let k = 0; k < n; k++) {
    const o = k * EVENT_STRIDE;
    const type = d[o + EV_TYPE], p = d[o + EV_PLAYER];
    switch (type) {
      case HIT: {
        const s = clampStrength(d[o + EV_B]), f = d[o + EV_C];
        let boost = 0, extra = 0;
        if (f & FLAG_COUNTER) { boost += 0.15; extra += 30; }
        if (f & FLAG_PUNISH) { boost += 0.05; extra += 10; }
        if (f & (FLAG_LAUNCH | FLAG_WALLSPLAT)) { boost += 0.1; extra += 20; }
        const ds = HIT_STRONG[s] + boost, dw = HIT_WEAK[s] + boost, ms = HIT_MS[s] + extra;
        add(pend, 1 - p, ds, dw, ms, scale);
        add(pend, p, ds * ATTACKER_SHARE, dw * ATTACKER_SHARE, ms * 0.7, scale);
        any = 1;
        break;
      }
      case BLOCK: {
        const s = clampStrength(d[o + EV_B]);
        add(pend, 1 - p, BLOCK_STRONG[s], BLOCK_WEAK[s], BLOCK_MS[s], scale);
        add(pend, p, 0, BLOCK_WEAK[s] * 0.5, 40, scale);
        any = 1;
        break;
      }
      case PERFECT_GUARD:            // player = defender: a crisp tick, weak motor only
        add(pend, p, 0, 0.7, 50, scale);
        any = 1;
        break;
      case WALL_SPLAT:               // player = defender
        add(pend, p, 0.5, 0.6, 120, scale);
        add(pend, 1 - p, 0.2, 0.3, 80, scale);
        any = 1;
        break;
      case GROUND_BOUNCE:            // player = defender
        add(pend, p, 0.35, 0.5, 90, scale);
        any = 1;
        break;
      case SUPER_FLASH:              // player = super user
        add(pend, p, 0.5, 0.7, 300, scale);
        add(pend, 1 - p, 0.25, 0.3, 200, scale);
        any = 1;
        break;
      case KO: {                     // player = knocked out, a = winner (-1 double KO)
        const w = d[o + EV_A];
        add(pend, p, 1, 1, 600, scale);
        if (w === 0 || w === 1) add(pend, w, 0.6, 0.7, 400, scale);
        else add(pend, 1 - p, 1, 1, 600, scale);
        any = 1;
        break;
      }
      case WALL_BREAK:
      case FLOOR_BREAK:
        add(pend, 0, 0.9, 0.8, 450, scale);
        add(pend, 1, 0.9, 0.8, 450, scale);
        any = 1;
        break;
      default:
        break;
    }
  }
  return any;
}

/** What a gamepad can do: 'dual-rumble' (Chrome, Edge, Safari), 'pulse' (Firefox hapticActuators), or 'none'. */
export function rumbleKindOf(gp) {
  if (!gp) return 'none';
  try {
    const va = gp.vibrationActuator;
    if (va && typeof va.playEffect === 'function') {
      const fx = va.effects;
      if (fx && typeof fx.indexOf === 'function' && fx.length && fx.indexOf('dual-rumble') < 0) return 'none';
      return 'dual-rumble';
    }
    const ha = gp.hapticActuators;
    if (ha && ha.length && ha[0] && typeof ha[0].pulse === 'function') return 'pulse';
  } catch (_) { /* a refused or odd actuator: no rumble */ }
  return 'none';
}
