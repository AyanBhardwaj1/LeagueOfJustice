// League of Justice: how hot the match is right now, 0..1, from the readable view (pure, Node).
// The music grows with this: round, how low the lowest health is, both being low, the clock
// running out, match point, supers and Vows. No allocation.

export function intensityFromView(view) {
  if (!view || !view.p) return 0.2;
  const phase = view.phase;
  if (phase === 'super' || phase === 'vow') return 1;
  const a = view.p[0], b = view.p[1];
  const ha = a.healthMax > 0 ? a.health / a.healthMax : 1;
  const hb = b.healthMax > 0 ? b.health / b.healthMax : 1;
  const lo = ha < hb ? ha : hb, hi = ha < hb ? hb : ha;
  const round = view.round | 0;
  let v = round <= 1 ? 0.22 : round === 2 ? 0.34 : 0.46;
  const w = view.wins;
  if (w && (w[0] === 1 || w[1] === 1)) v += 0.06;            // someone is one round away
  if (w && w[0] === 1 && w[1] === 1) v += 0.06;              // deciding round
  v += (1 - lo) * 0.32;                                      // somebody is hurting
  v += (1 - hi) * 0.12;                                      // both are hurting
  const t = view.timer | 0;
  if (t > 0 && t < 20) v += (20 - t) / 20 * 0.14;            // clock running out
  if (a.combo > 2 || b.combo > 2) v += 0.05;                 // a combo is running
  if (a.meter >= 4000 || b.meter >= 4000) v += 0.05;         // a super is ready
  if (phase === 'intro') v = Math.min(v, 0.3);
  if (phase === 'ko' || phase === 'roundEnd' || phase === 'matchEnd') v = Math.min(v, 0.25);
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
