// League of Justice: event ring writer shared by the sim and trait modules. Owner: sim.
import { EVENT_STRIDE, EVENT_MAX } from './events.js';
import { G_FRAME } from './layout.js';

export function createEvents() {
  return { count: 0, data: new Int32Array(EVENT_STRIDE * EVENT_MAX), dropped: 0 };
}

// tag partners (blocks 2/3) report as their side; their own moves, jumps and landings are not reported
const PARTNER_QUIET = (1 << 5) | (1 << 4) | (1 << 24) | (1 << 25) | (1 << 26) | (1 << 18) | (1 << 19) | (1 << 27);
export function emit(m, type, player, a, b, c, d, e) {
  const ev = m.events;
  if (player > 1) {
    if (type < 31 && ((PARTNER_QUIET >>> type) & 1)) return;
    player -= 2;
  }
  if (ev.count >= EVENT_MAX) { ev.dropped++; return; }
  const o = ev.count * EVENT_STRIDE;
  const D = ev.data;
  D[o] = type; D[o + 1] = m.S[G_FRAME]; D[o + 2] = player;
  D[o + 3] = a | 0; D[o + 4] = b | 0; D[o + 5] = c | 0; D[o + 6] = d | 0; D[o + 7] = e | 0;
  ev.count++;
}
