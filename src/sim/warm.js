// Warm-up for the loading screen (owner: sim). V8 compiles step() / fillView() from type feedback; until that
// feedback covers the whole game (tags, supers, projectiles, KOs) a first match deopts now and then, and each deopt
// boxes doubles (garbage). Playing a few thousand frames of random input on throwaway matches first, while the
// loading screen is up, gets the sim's optimized code settled before the player fights.
//
//   warmUp({ fighters, rules, stage, frames = 6000, tag = true, seed = 1 }) -> frames played
//     fighters: compiled fighters (2 or more; the first 4 are used for a tag match when tag is true)
//   warmUpSlices(opts, sliceFrames = 600) -> generator: yields after each slice (so the loading screen can paint)
import { createMatch, step, save, restore } from './sim.js';
import { createView, fillView } from './view.js';
import { G_PHASE, PH_MATCH_END } from './layout.js';

function makeMatches(o) {
  const F = o.fighters || [];
  const out = [];
  if (F.length < 1) return out;
  const a = F[0], b = F[1] || F[0];
  out.push(createMatch({ fighters: [a, b], rules: o.rules, stage: o.stage, seed: (o.seed | 0) || 1, mode: 'versus' }));
  if (o.tag !== false) {
    const c = F[2] || a, d = F[3] || b;
    out.push(createMatch({ fighters: [[a, c], [b, d]], rules: o.rules, stage: o.stage, seed: ((o.seed | 0) || 1) + 1, mode: 'tag' }));
  }
  return out;
}

export function* warmUpSlices(o = {}, sliceFrames = 600) {
  const ms = makeMatches(o);
  if (!ms.length) return 0;
  const snaps = ms.map((m) => save(m));
  const v = createView();
  const total = Math.max(0, o.frames === undefined ? 6000 : o.frames | 0);
  let r = ((o.seed | 0) || 1) * 2654435761 | 0, b1 = 0, b2 = 0, done = 0;
  while (done < total) {
    const n = Math.min(sliceFrames, total - done);
    for (let i = 0; i < n; i++) {
      const m = ms[(done + i) & 1 ? ms.length - 1 : 0];
      r ^= r << 13; r ^= r >>> 17; r ^= r << 5;
      if ((r & 7) === 0) b1 = ((r >>> 3) & 2047) | ((r & 0x1f00000) === 0 ? 4096 : 0) | ((r & 0xf000000) === 0 ? 8192 : 0);
      if (((r >>> 14) & 7) === 0) b2 = ((r >>> 17) & 2047) | ((r & 0x3e0) === 0 ? 8192 : 0);
      step(m, b1, b2);
      fillView(m, v);
      if (m.S[G_PHASE] === PH_MATCH_END) restore(m, snaps[ms.indexOf(m)]);
    }
    done += n;
    yield done;
  }
  return done;
}

export function warmUp(o = {}) {
  let n = 0;
  for (const d of warmUpSlices(o, 1 << 30)) n = d;
  return n;
}
