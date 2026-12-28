// League of Justice: how hot the match is right now, 0..1, from the readable view (pure, Node).
// The music grows with this: round, how low the lowest health is, both being low, the clock
// running out, match point, supers and Vows. No allocation.
//
// intensityQ(view) gives it in thousandths (0..1000), worked out in small integers only: it runs
// once every 8 frames, too seldom for V8 to optimize it, and unoptimized code boxes (allocates)
// every fractional number it makes. intensityFromView(view) gives the 0..1 value.

const HM = new Int32Array(2), RECIP = new Int32Array(2); // healthMax seen, and 2^24 / healthMax

// health as a share of max, in 1024ths (no fractional intermediate: one division per new max)
function share(k, health, max) {
  if (max <= 0) return 1024;
  if (HM[k] !== max) { HM[k] = max; RECIP[k] = Math.floor(16777216 / max); }
  const h = health < 0 ? 0 : health > max ? max : health | 0;
  return (h * RECIP[k]) >> 14;
}

export function intensityQ(view) {
  if (!view || !view.p) return 200;
  const phase = view.phase;
  if (phase === 'super' || phase === 'vow') return 1000;
  const a = view.p[0], b = view.p[1];
  const ha = share(0, a.health | 0, a.healthMax | 0), hb = share(1, b.health | 0, b.healthMax | 0);
  const lo = ha < hb ? ha : hb, hi = ha < hb ? hb : ha;
  const round = view.round | 0;
  let v = round <= 1 ? 220 : round === 2 ? 340 : 460;
  const w = view.wins;
  if (w && (w[0] === 1 || w[1] === 1)) v += 60;               // someone is one round away
  if (w && w[0] === 1 && w[1] === 1) v += 60;                 // deciding round
  v += ((1024 - lo) * 320) >> 10;                             // somebody is hurting
  v += ((1024 - hi) * 120) >> 10;                             // both are hurting
  const t = view.timer | 0;
  if (t > 0 && t < 20) v += (20 - t) * 7;                     // clock running out
  if (a.combo > 2 || b.combo > 2) v += 50;                    // a combo is running
  if (a.meter >= 4000 || b.meter >= 4000) v += 50;            // a super is ready
  if (phase === 'intro' && v > 300) v = 300;
  if ((phase === 'ko' || phase === 'roundEnd' || phase === 'matchEnd') && v > 250) v = 250;
  return v < 0 ? 0 : v > 1000 ? 1000 : v;
}

export function intensityFromView(view) { return intensityQ(view) / 1000; }
