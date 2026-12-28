// The 24 silhouettes. Each draw(F) builds one figure in cm, origin between the feet, facing right.
// Owner: art. Read with docs/art/fighters/<id>.md (silhouette keys) and docs/art/style.md §7.
import { Fig, rig, body, hand, foot, headPts, HL, v, add, sub, mul, lerp, norm, perp, dir, ang, len, rotv, D, S } from './kit.mjs';

let seed = 1;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const beads = (F, c, rx, ry, rot, n, r0, r1, a0 = 0, a1 = 360, sd = 1) => {
  seed = sd;
  for (let i = 0; i < n; i++) {
    const a = (a0 + (a1 - a0) * (i + rnd() * 0.6) / n) * D;
    F.circle(add(c, rotv(v(Math.cos(a) * rx, Math.sin(a) * ry), rot * D)), r0 + (r1 - r0) * rnd());
  }
};
const ribbon = (F, pts, w0, w1) => {
  const L = [], R = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const n = perp(norm(sub(b, a)));
    const w = (w0 + (w1 - w0) * (i / (pts.length - 1))) / 2;
    L.push(add(pts[i], mul(n, w))); R.push(sub(pts[i], mul(n, w)));
  }
  F.fill([...L, ...R.reverse()]);
};
const fwd = (a, b, d) => add(b, mul(norm(sub(b, a)), d)); // point d beyond b along a->b
const scallop = (from, to, n, depth, up = v(0, 1)) => { // points along a hem with n scallops
  const out = [];
  for (let i = 0; i <= n; i++) {
    const p = lerp(from, to, i / n); out.push(S(p.x, p.y));
    if (i < n) { const m = lerp(from, to, (i + 0.5) / n); out.push(add(m, mul(up, depth))); }
  }
  return out;
};
const jag = (from, to, n, depth, sd = 3) => { // jagged hem (glass shards, torn cloth)
  seed = sd; const out = [];
  for (let i = 0; i <= n; i++) {
    const p = lerp(from, to, i / n);
    out.push(S(p.x + (rnd() - 0.5) * 2, p.y - (i % 2 ? depth * (0.5 + rnd()) : 0)));
  }
  return out;
};

export const FIGHTERS = [];
const def = (o) => { o.order = FIGHTERS.length; FIGHTERS.push(o); };

// ───────────────────────── MERIDIAN 182 ─────────────────────────
def({ id: 'meridian', name: 'Meridian', H: 182, draw(F) {
  const H = 182;
  const R = rig({ H, heads: 8, build: { sh: 1.2, ch: 1.05, wa: 0.9, hp: 1.0, arm: 1.12, leg: 1.06, bust: 0.6, neck: 1.05 },
    hip: [0, 0.485], lean: 7, headLean: -6, ankleF: [30, 7], ankleB: [-27, 7], handF: [68, 130], handB: [-4, 94], elbF: -1, elbB: -1 });
  body(F, R, { handF: 'open', handFopt: { rot: 10 }, handB: 'fist', footAngleB: 8 });
  // close crop of coils
  F.fill([HL(R, -0.41, 0.06), HL(R, -0.39, 0.3), HL(R, -0.24, 0.5), HL(R, -0.02, 0.57), HL(R, 0.18, 0.53), HL(R, 0.31, 0.4), HL(R, 0.33, 0.3), HL(R, -0.25, 0.1)]);
  // high neck collar
  F.fill([add(R.neckBase, v(-6.5, -2)), add(R.neckBase, v(-6, 8)), add(R.neckBase, v(5, 9)), add(R.neckBase, v(7, -2))]);
  // short tank, diagonal on the back, valve over the right shoulder, gap below
  const t0 = R.L(-0.165, 0.36), t1 = R.L(-0.115, 0.13);
  F.cap(t0, t1, 15, 15);
  const vt = fwd(t1, t0, 9.5);
  F.cap(t0, vt, 5.5, 5);
  F.circle(fwd(t1, t0, 12), 4.2);
  F.cap(add(vt, v(-6, 0)), add(vt, v(6, 2.5)), 2.8);
    F.cap(R.L(0.0, 0.3), t0, 3.2); // strap
  // harness waist belt + thigh loops
  F.fill([R.L(0.088, 0.075), R.L(0.093, 0.02), R.L(-0.1, 0.02), R.L(-0.095, 0.08)]);
  F.cap(lerp(R.hipF, R.kneeF, 0.3), add(lerp(R.hipF, R.kneeF, 0.3), v(1, -3)), 21);
  // rescue line coil on the right hip with its loose end
  const cc = R.L(-0.098, -0.035);
  F.ring(cc, 8.5, 4.2);
  F.line([add(cc, v(-4, -8)), add(cc, v(-9, -18)), add(cc, v(-5, -28)), add(cc, v(-10, -36))], 2.2, true);
  // bracer on the right forearm
  F.cap(lerp(R.elbB, R.wrB, 0.22), lerp(R.elbB, R.wrB, 0.86), 10.5, 9.5);
  // hanging water: bead ring around the left forearm, droplets off the fingers, a stream of beads over the back
  const fc = lerp(R.elbF, R.wrF, 0.5);
  const fa = ang(sub(R.wrF, R.elbF));
  beads(F, fc, 19, 8.5, -(fa - 90), 16, 1.1, 2.4, 0, 360, 7);
  F.circle(fwd(R.elbF, R.wrF, 26), 1.9); F.circle(add(fwd(R.elbF, R.wrF, 20), v(4, 8)), 1.4); F.circle(add(fwd(R.elbF, R.wrF, 16), v(-2, -9)), 1.6);
  seed = 11;
  for (let i = 0; i < 17; i++) { const t = i / 16; const p = add(R.L(-0.02, 0.36), v(-62 * t + 4 * Math.sin(t * 5), 24 * Math.sin(t * Math.PI) - 36 * t * t)); F.circle(add(p, v(rnd() * 3, rnd() * 3)), 0.9 + 1.6 * Math.sin(t * Math.PI)); }
} });

// ───────────────────────── GRAVEL SAINT 201 ─────────────────────────
def({ id: 'gravel_saint', name: 'Gravel Saint', H: 201, draw(F) {
  const H = 201;
  const R = rig({ H, heads: 7.7, build: { sh: 1.32, ch: 1.28, wa: 1.32, hp: 1.15, arm: 1.4, leg: 1.22, neck: 1.5, hands: 1.35 },
    hip: [0, 0.475], lean: 19, headLean: -14, neckLen: 0.012, ankleF: [33, 8], ankleB: [-28, 8], handF: [50, 66], handB: [16, 60], elbF: 1, elbB: 1 });
  body(F, R, { handF: 'fist', handB: 'fist', footScale: 1.08 });
  // short grey crop and a drooping moustache
  F.fill([HL(R, -0.41, 0.04), HL(R, -0.39, 0.28), HL(R, -0.22, 0.48), HL(R, 0.06, 0.52), HL(R, 0.27, 0.41), HL(R, 0.3, 0.3), HL(R, -0.2, 0.1)]);
  F.fill([HL(R, 0.36, -0.15), HL(R, 0.44, -0.2), HL(R, 0.42, -0.3), HL(R, 0.33, -0.27)]);
  // slate creeping up the jaw and temple on the near side
  F.poly([HL(R, -0.1, -0.34), HL(R, -0.38, -0.2), S(...Object.values(HL(R, -0.62, -0.12))), HL(R, -0.44, 0.02), S(...Object.values(HL(R, -0.58, 0.16))), HL(R, -0.38, 0.18), HL(R, -0.15, -0.1)]);
  // slate sheets cleaving off the back and right shoulder, like shale fins
  // layered slate sheets cleaving off the right shoulder and down the back: flat plates, stacked, square-cut ends
  const fins = [[0.0, 0.29, 4, 34, 15], [-0.04, 0.27, -12, 42, 16], [-0.07, 0.235, -28, 40, 15], [-0.09, 0.185, -44, 34, 14], [-0.1, 0.13, -60, 28, 12], [-0.1, 0.075, -74, 20, 10]];
  for (const [x, y, a, l, w] of fins) {
    const b = R.L(x, y), d = dir(R.lean + a), n = perp(d);
    const tip = add(b, mul(d, l));
    F.poly([add(b, mul(n, w / 2)), add(add(tip, mul(n, w * 0.42)), mul(d, -2)), S(...Object.values(add(tip, mul(n, w * 0.1)))), add(add(tip, mul(d, -l * 0.12)), mul(n, -w * 0.5)), add(b, mul(n, -w / 2))]);
  }
  // slate plates on the forearms (angular, wider than the arm)
  for (const [e, w] of [[R.elbF, R.wrF], [R.elbB, R.wrB]]) {
    const d = norm(sub(w, e)), n = perp(d), l = len(sub(w, e));
    F.poly([add(e, mul(n, 7)), add(add(e, mul(d, l * 0.4)), mul(n, 10.5)), add(add(e, mul(d, l * 0.95)), mul(n, 8)), add(add(e, mul(d, l * 1.05)), mul(n, -7)), add(add(e, mul(d, l * 0.5)), mul(n, -9.5)), add(e, mul(n, -7))]);
  }
  // heavy leather trousers, belt with a big buckle, work boots
  F.fill([R.L(0.1, 0.07), R.L(0.11, -0.01), R.L(-0.11, -0.02), R.L(-0.1, 0.07)]);
  F.cap(add(R.ankleF, v(0, 1)), add(R.ankleF, v(-1, 17)), 15, 15); F.cap(add(R.ankleB, v(0, 1)), add(R.ankleB, v(1, 17)), 15, 15);
} });

// ───────────────────────── THE CURFEW 176 ─────────────────────────
def({ id: 'the_curfew', name: 'The Curfew', H: 176, draw(F) {
  const H = 176;
  const R = rig({ H, heads: 7.8, build: { sh: 1.04, ch: 0.98, wa: 0.95, hp: 1.02, arm: 0.95, leg: 0.95, bust: 0.4 },
    hip: [0, 0.51], lean: 2, headLean: -2, ankleF: [22, 7], ankleB: [-18, 7], handF: [52, 146], handB: [-6, 88], elbF: -1, elbB: -1 });
  body(F, R, { handF: 'fist', handB: 'fist' });
  // hair scraped into a tight low bun; round spectacles
  F.fill([HL(R, -0.4, 0.05), HL(R, -0.38, 0.3), HL(R, -0.2, 0.5), HL(R, 0.08, 0.53), HL(R, 0.28, 0.42), HL(R, 0.15, 0.32), HL(R, -0.3, 0.0)]);
  F.circle(HL(R, -0.47, -0.04), R.hd * 0.17);
  F.ring(HL(R, 0.33, 0.04), R.hd * 0.08, 0.7);
  // tall stand collar, turned up past the jaw at the back
  F.fill([R.L(-0.06, 0.29), R.L(-0.075, 0.4), R.L(-0.04, 0.41), R.L(0.04, 0.392), R.L(0.072, 0.35), R.L(0.072, 0.29)]);
  // long oilskin coat to the shin, belted; the hem kicks back in a deep split vent
  const hemY = 0.17 * H;
  F.fill([R.L(0.112, 0.29), R.L(0.12, 0.2), R.L(0.098, 0.08), R.L(0.106, 0.0), S(0.19 * H, hemY + 2), S(0.04 * H, hemY - 2), S(-0.01 * H, hemY + 14), S(-0.08 * H, hemY - 1), S(-0.24 * H, hemY + 6), R.L(-0.12, 0.0), R.L(-0.09, 0.09), R.L(-0.112, 0.22), R.L(-0.1, 0.29)]);
  F.fill([R.L(0.108, 0.085), R.L(0.11, 0.06), R.L(-0.1, 0.06), R.L(-0.1, 0.087)]); // belt
  F.cap(R.shF, R.elbF, 15, 13); F.cap(R.elbF, lerp(R.elbF, R.wrF, 0.4), 13, 12);
  F.cap(R.shB, R.elbB, 15, 13); F.cap(R.elbB, lerp(R.elbB, R.wrB, 0.35), 13, 12);
  // grapple launcher on the raised forearm (the old shutter drum) and a taut line up out of the frame
  const g0 = lerp(R.elbF, R.wrF, 0.15), g1 = lerp(R.elbF, R.wrF, 0.92);
  F.cap(g0, g1, 15, 13);
  const mz = fwd(g0, g1, 9); F.cap(g1, mz, 5, 4);
  const top = v(mz.x + 30, 236);
  F.line([mz, top], 1.1);
  const hk = top; // three-prong grapple
  F.cap(add(hk, v(-1.5, -6)), add(hk, v(1.5, 3)), 2.2, 1.6);
  for (const s of [-1, 0, 1]) F.line([add(hk, v(0, 2)), add(hk, v(s * 6, 4)), add(hk, v(s * 8, 0)), add(hk, v(s * 6.5, -3))], 1.6, true);
  // bandolier of smoke canisters across the chest
  { const b0 = R.L(0.09, 0.29), b1 = R.L(-0.08, 0.04); F.cap(b0, b1, 4.5); for (let i = 1; i < 5; i++) { const c = lerp(b0, b1, i / 5); F.cap(add(c, v(1.2, -3)), add(c, v(1.2, 4)), 5.2); } }
  // folding shutter shield strapped along the back forearm
  const b0 = lerp(R.elbB, R.wrB, 0.1), b1 = lerp(R.elbB, R.wrB, 0.95);
  F.cap(b0, b1, 15, 14);
  // caltrops on the floor ahead of her and a drift of smoke behind
  for (const x of [58, 70, 79]) F.poly([v(x - 2.6, 0), v(x + 2.6, 0), v(x + 0.8, 1.6), S(x, 5.2), v(x - 0.8, 1.6)]);
  F.groupStart(0.26); seed = 12;
  for (let i = 0; i < 9; i++) F.circle(v(-30 - rnd() * 46, 6 + rnd() * 34), 7 + rnd() * 9);
  F.groupEnd();
  F.cap(add(R.ankleF, v(0, 2)), add(R.ankleF, v(0, 18)), 12, 11); F.cap(add(R.ankleB, v(0, 2)), add(R.ankleB, v(0, 18)), 12, 11);
} });

// ───────────────────────── STACCATO 171 ─────────────────────────
def({ id: 'staccato', name: 'Staccato', H: 171, draw(F) {
  const H = 171;
  const R = rig({ H, heads: 7.8, build: { sh: 0.98, ch: 0.95, wa: 0.86, hp: 0.94, arm: 0.92, leg: 0.94 },
    hip: [0, 0.47], lean: 14, headLean: -10, ankleF: [33, 6], ankleB: [-27, 12], handF: [62, 110], handB: [-22, 134], elbF: -1, elbB: -1 });
  body(F, R, { handF: 'fist', handB: 'fist', footAngleF: 8, footAngleB: 40, footScale: 1.1 });
  // shaved sides, bleached top knot
  F.fill([HL(R, -0.4, 0.08), HL(R, -0.37, 0.32), HL(R, -0.15, 0.5), HL(R, 0.12, 0.5), HL(R, 0.3, 0.38), HL(R, 0.0, 0.3)]);
  F.cap(HL(R, -0.1, 0.45), HL(R, -0.12, 0.68), R.hd * 0.18, R.hd * 0.14);
  F.ellipse(HL(R, -0.13, 0.76), R.hd * 0.2, R.hd * 0.15, -R.headDir);
  // headphones round the neck
  F.ring(add(R.neckBase, v(1, 3)), 7, 2.6);
  F.ellipse(add(R.neckBase, v(9, 1)), 4.2, 5.4, -20); F.ellipse(add(R.neckBase, v(-8, 2)), 4.2, 5.4, 20);
  // cropped copper bomber over a low acrobat's crouch
  F.fill([R.L(-0.06, 0.33), R.L(0.13, 0.3), R.L(0.13, 0.16), R.L(0.105, 0.075), R.L(0.1, 0.05), R.L(-0.11, 0.05), R.L(-0.115, 0.08), R.L(-0.14, 0.2), R.L(-0.125, 0.31)]);
  F.cap(R.shF, R.elbF, 17, 15); F.cap(R.elbF, lerp(R.elbF, R.wrF, 0.8), 15, 11);
  F.cap(R.shB, R.elbB, 17, 15); F.cap(R.elbB, lerp(R.elbB, R.wrB, 0.8), 15, 11);
  for (const [hp, kn, an] of [[R.hipF, R.kneeF, R.ankleF], [R.hipB, R.kneeB, R.ankleB]]) {
    const d = norm(sub(an, kn)), n = perp(d);
    F.fill([add(hp, mul(n, 11)), add(kn, mul(n, 10)), add(add(an, mul(d, 3)), mul(n, 12)), add(add(an, mul(d, 3)), mul(n, -12)), add(kn, mul(n, -10)), add(hp, mul(n, -12))]);
  }
  // two chrome sticks: front one forward and up, back one high and spinning (motion arc)
  const sF0 = add(R.wrF, v(-6, -4)), sF1 = add(R.wrF, v(30, 22));
  F.cap(sF0, sF1, 3, 1.7); F.circle(sF1, 1.7);
  const sB0 = add(R.wrB, v(4, -6)), sB1 = add(R.wrB, v(-10, 36));
  F.cap(sB0, sB1, 3, 1.7); F.circle(sB1, 1.7);
  F.groupStart(0.3); F.line([add(R.wrB, v(-20, 30)), add(R.wrB, v(-6, 46)), add(R.wrB, v(14, 40))], 1.2, true); F.groupEnd(); // spin arc
} });

// ───────────────────────── KILN 165 ─────────────────────────
def({ id: 'kiln', name: 'Kiln', H: 165, lift: 16, draw(F) {
  const H = 165;
  const R = rig({ H, heads: 7.2, build: { sh: 1.08, ch: 1.06, wa: 1.06, hp: 1.12, arm: 1.18, leg: 1.12, bust: 0.8, neck: 1.1, hands: 1.08 },
    hip: [0, 0.5], lean: -2, headLean: 4, ankleF: [10, 4], ankleB: [-12, 8], handF: [60, 138], handB: [-46, 80], elbF: -1, elbB: -1 });
  // radiance behind her: long thin rays (light half)
  F.groupStart(0.22);
  const core = R.L(0.02, 0.3);
  for (let i = 0; i < 14; i++) { const a = (-70 + i * 11) * D; const d = v(Math.sin(a), Math.cos(a)); F.poly([add(core, mul(perp(d), 1.5)), add(core, mul(d, 70 + (i % 3) * 14)), add(core, mul(perp(d), -1.5))]); }
  F.groupEnd();
  // blowpipe slung across the back like a staff, its cooled gather above the front shoulder
  const pA = R.L(-0.17, -0.02), pB = R.L(0.2, 0.47);
  F.cap(pA, pB, 2.8, 2.4); F.ellipse(fwd(pA, pB, 5), 8, 7, -ang(sub(pB, pA)) + 90);
  body(F, R, { handF: 'spread', handB: 'claw', footAngleF: 55, footAngleB: 60 });
  F.fill([HL(R, -0.42, 0.02), HL(R, -0.4, 0.32), HL(R, -0.2, 0.52), HL(R, 0.1, 0.54), HL(R, 0.3, 0.42), HL(R, 0.34, 0.3), HL(R, -0.1, 0.2)]);
  F.poly([HL(R, -0.42, 0.18), S(...Object.values(HL(R, -0.78, 0.06))), HL(R, -0.66, 0.0), HL(R, -0.44, 0.08)]);
  F.poly([HL(R, -0.42, 0.12), S(...Object.values(HL(R, -0.7, -0.22))), HL(R, -0.58, -0.22), HL(R, -0.42, 0.02)]);
  F.ellipse(HL(R, 0.3, 0.42), R.hd * 0.13, R.hd * 0.1, 0);
  F.ellipse(R.elbF, 7, 6, 0); F.ellipse(R.elbB, 7, 6, 0);
  const hem = jag(v(0.17 * H, 0.17 * H), v(-0.18 * H, 0.19 * H), 11, 7, 5);
  F.fill([R.L(0.05, 0.3), R.L(0.115, 0.23), R.L(0.1, 0.1), R.L(0.12, 0.0), ...hem, R.L(-0.12, 0.0), R.L(-0.1, 0.08), R.L(-0.075, 0.2)], 0.6);
  // light in the open front hand; void in the back hand: black glass shards breaking away
  const lh = fwd(R.elbF, R.wrF, 14); F.circle(lh, 7.5);
  seed = 40; const vh = fwd(R.elbB, R.wrB, 10);
  for (let i = 0; i < 7; i++) { const c = add(vh, v(-6 - rnd() * 26, -14 + rnd() * 30)); const r = 2.5 + rnd() * 4; const a = rnd() * 6;
    F.poly([add(c, v(Math.cos(a) * r, Math.sin(a) * r)), add(c, v(Math.cos(a + 2.2) * r * 0.7, Math.sin(a + 2.2) * r * 0.7)), add(c, v(Math.cos(a + 4) * r * 1.2, Math.sin(a + 4) * r * 1.2))]); }
} });

// ───────────────────────── BREAKER NINE 188 ─────────────────────────
def({ id: 'breaker_nine', name: 'Breaker Nine', H: 188, draw(F) {
  const H = 188;
  const R = rig({ H, heads: 8.2, build: { sh: 1.12, ch: 1.02, wa: 0.95, hp: 0.98, arm: 1.05, leg: 1.04, hands: 1.05 },
    hip: [0, 0.5], lean: 0, headLean: 4, ankleF: [32, 7], ankleB: [-28, 7], handF: [58, 160], handB: [-54, 150], elbF: -1, elbB: 1 });
  body(F, R, { handF: 'spread', handB: 'spread', handBopt: { mirror: true } });
  F.fill([HL(R, -0.46, 0.2), HL(R, -0.42, 0.45), HL(R, -0.18, 0.66), HL(R, 0.12, 0.68), HL(R, 0.36, 0.5), HL(R, 0.42, 0.3), HL(R, -0.3, 0.26)]);
  F.fill([HL(R, -0.6, 0.22), HL(R, 0.62, 0.3), HL(R, 0.6, 0.24), HL(R, -0.58, 0.16)]);
  F.line([HL(R, -0.05, 0.7), HL(R, 0.25, 0.62)], 2.2, true);
  // crossarm with an insulator string at each end, swung outward by the field
  const ca0 = add(R.shB, v(-26, 9)), ca1 = add(R.shF, v(24, 9));
  F.cap(ca0, ca1, 5.5, 5.5);
  F.cap(lerp(ca0, ca1, 0.5), add(lerp(ca0, ca1, 0.5), v(0, 7)), 6, 4);
  for (const [e, sx] of [[add(ca0, v(3, 0)), -1], [add(ca1, v(-3, 0)), 1]]) {
    const end = add(e, v(sx * 12, -27)); F.cap(e, end, 2.2);
    for (let i = 0; i < 4; i++) { const c = lerp(e, end, (6 + i * 6.5) / 30); const d = norm(sub(end, e)), n = perp(d);
      F.fill([add(c, add(mul(n, -6.5), mul(d, 2.4))), add(c, add(mul(n, -2.5), mul(d, -1.8))), add(c, add(mul(n, 2.5), mul(d, -1.8))), add(c, add(mul(n, 6.5), mul(d, 2.4))), add(c, add(mul(n, 5), mul(d, 3.4))), add(c, add(mul(n, -5), mul(d, 3.4)))]); }
    F.ring(fwd(e, end, 3), 2.4, 1.4);
  }
  F.fill([R.L(0.12, 0.29), R.L(0.12, 0.12), R.L(0.1, 0.03), R.L(-0.1, 0.03), R.L(-0.11, 0.16), R.L(-0.11, 0.29)]);
  for (const [e, w] of [[R.elbF, R.wrF], [R.elbB, R.wrB]]) { const d = norm(sub(w, e)), n = perp(d); const c0 = lerp(e, w, 0.3);
    F.fill([add(c0, mul(n, 9)), add(w, mul(n, 5)), add(w, mul(n, -5)), add(c0, mul(n, -9))]); }
  F.fill([R.L(0.1, 0.06), R.L(0.105, 0.0), R.L(-0.105, 0.0), R.L(-0.1, 0.065)]);
  F.fill([R.L(-0.11, 0.02), R.L(-0.14, -0.06), R.L(-0.09, -0.08), R.L(-0.06, 0.0)]);
  F.fill([R.L(0.11, 0.02), R.L(0.13, -0.05), R.L(0.08, -0.07), R.L(0.06, 0.0)]);
  for (const an of [R.ankleF, R.ankleB]) { F.cap(an, add(an, v(0, 22)), 11, 10); F.poly([add(an, v(-1.5, 22)), add(an, v(1.5, 22)), add(an, v(2, -7)), S(an.x + 0.5, an.y - 10)]); }
  // the field: scrap metal held in the air between his hands — a manhole cover, rail spikes, bolts, a girder stub
  const mh = v(70, 196); F.holes([[...Array(24)].map((_, i) => add(mh, v(Math.cos(i / 24 * 2 * Math.PI) * 17, Math.sin(i / 24 * 2 * Math.PI) * 6))),
    ...[-8, 0, 8].map((dx) => [...Array(8)].map((_, i) => add(mh, v(dx + Math.cos(i / 8 * 2 * Math.PI) * 2, Math.sin(i / 8 * 2 * Math.PI) * 1.2))))]);
  for (const [x, y, a] of [[96, 150, 30], [-82, 168, -40], [24, 222, 80], [-30, 214, -70], [104, 118, 10]]) {
    const d = dir(a); F.cap(v(x, y), add(v(x, y), mul(d, 18)), 1.8, 1.4); F.cap(add(v(x, y), mul(perp(d), -3.5)), add(v(x, y), mul(perp(d), 3.5)), 2.2); }
  for (const [x, y] of [[88, 174], [-72, 190], [46, 210], [-64, 128], [-6, 232]]) F.poly([...Array(6)].map((_, i) => add(v(x, y), v(Math.cos(i * Math.PI / 3) * 2.6, Math.sin(i * Math.PI / 3) * 2.6))));
  F.poly([v(-22, 190), v(18, 202), v(18, 199), v(-22, 187)]); F.poly([v(-24, 196), v(-20, 184), v(-18, 185), v(-22, 197)]); F.poly([v(16, 207), v(20, 195), v(22, 196), v(18, 208)]);
} });

// ───────────────────────── UNDERSTORY 174 ─────────────────────────
def({ id: 'understory', name: 'Understory', H: 174, draw(F) {
  const H = 174;
  const R = rig({ H, heads: 7.6, build: { sh: 0.98, ch: 0.96, wa: 0.95, hp: 1.0, arm: 1.0, leg: 1.0, bust: 0.4 },
    hip: [-6, 0.34], lean: 32, headLean: -30, ankleF: [34, 7], ankleB: [-40, 9], kneeB: 1, handF: [62, 8], handB: [-18, 52], elbF: 1, elbB: -1 });
  body(F, R, { handF: 'spread', handB: 'fist', footAngleB: 55 });
  // floppy bush hat
  F.fill([HL(R, -0.62, 0.14), HL(R, -0.4, 0.3), HL(R, -0.32, 0.55), HL(R, 0.05, 0.62), HL(R, 0.3, 0.45), HL(R, 0.66, 0.3), HL(R, 0.6, 0.2), HL(R, 0.2, 0.28), HL(R, -0.3, 0.12)]);
  // shaggy moss cloak over the back, ragged hem dragging to the floor
  const top = R.L(-0.02, 0.33), sF = R.L(0.12, 0.27);
  const hem = jag(v(R.L(0.1, 0).x + 14, 18), v(-0.36 * H, 3), 16, 9, 9);
  F.fill([top, sF, R.L(0.14, 0.15), ...hem, R.L(-0.2, 0.06), R.L(-0.17, 0.22), R.L(-0.1, 0.33)], 0.7);
  // bracket fungi: flat half-moon shelves stepping down the spine, level with the floor
  for (const [x, y, w, t] of [[-0.1, 0.33, 15, 4], [-0.14, 0.26, 19, 4.6], [-0.165, 0.19, 16, 4], [-0.18, 0.12, 20, 4.8], [-0.185, 0.055, 13, 3.6]]) {
    const b = R.L(x, y);
    const pts = []; for (let a = 90; a <= 270; a += 15) pts.push(add(b, v(Math.cos(a * D) * w, Math.sin(a * D) * t * (a < 180 ? 1 : 0.55))));
    pts.push(add(b, v(6, -t * 0.4))); pts.push(add(b, v(6, t * 0.6)));
    F.fill(pts);
  }
  // spores lifting off the planted hand
  beads(F, add(R.wrF, v(10, 18)), 12, 9, 0, 7, 0.8, 1.6, 0, 180, 13);
  // vines answering her: thick tapered stems rising out of the floor and curling, with a few leaves
  const vine = (pts, w, leaves) => { ribbon(F, pts, w, 0.8); for (const [i, s] of leaves) { const a = pts[i], b = pts[i + 1], d = norm(sub(b, a)), n = mul(perp(d), s);
    F.fill([a, add(a, add(mul(d, 4), mul(n, 7))), add(a, add(mul(d, 11), mul(n, 6))), add(a, mul(d, 6))]); } };
  vine([v(84, 0), v(88, 22), v(82, 44), v(90, 64), v(104, 74), v(110, 66), v(104, 60)], 7, [[1, 1], [3, -1]]);
  vine([v(104, 0), v(112, 18), v(122, 34), v(120, 52), v(110, 58)], 5.5, [[1, -1], [2, 1]]);
  vine([v(66, 0), v(62, 14), v(70, 30), v(66, 40)], 4, [[1, 1]]);
  // charm pollen drifting forward
  F.groupStart(0.3); seed = 5; for (let i = 0; i < 10; i++) F.circle(v(96 + rnd() * 50, 70 + rnd() * 60), 3 + rnd() * 5); F.groupEnd();
} });

// ───────────────────────── PAPER TIGER 168 ─────────────────────────
def({ id: 'paper_tiger', name: 'Paper Tiger', H: 168, draw(F) {
  const H = 168;
  const R = rig({ H, heads: 7.8, build: { sh: 0.96, ch: 0.92, wa: 0.86, hp: 0.98, arm: 0.9, leg: 1.0, bust: 0.4 },
    hip: [0, 0.515], lean: 6, headLean: 8, ankleF: [22, 6], ankleB: [-14, 6], handF: [48, 128], handB: [-4, 84], elbF: -1, elbB: -1 });
  body(F, R, { handF: 'fist', handB: 'fist', footAngleF: 6 });
  // sharp black bob with a straight fringe
  F.poly([HL(R, -0.44, -0.32), HL(R, -0.46, 0.2), HL(R, -0.3, 0.46), HL(R, -0.02, 0.56), HL(R, 0.24, 0.48), HL(R, 0.36, 0.3), HL(R, 0.38, 0.14), HL(R, 0.28, 0.14), HL(R, 0.1, 0.2), HL(R, -0.12, -0.05), S(...Object.values(HL(R, -0.1, -0.34)))]);
  // origami jacket: pleated peak shoulders, sharp lapel line
  F.poly([R.L(-0.03, 0.33), S(...Object.values(R.L(0.08, 0.35))), R.L(0.132, 0.3), R.L(0.12, 0.2), R.L(0.09, 0.09), R.L(0.1, 0.02), R.L(0.05, -0.02), R.L(-0.06, -0.03), R.L(-0.11, 0.05), R.L(-0.1, 0.2), S(...Object.values(R.L(-0.12, 0.33)))]);
  // coat-tails folded like paper: an accordion fan of pleats flaring behind the hips
  const fo = R.L(-0.08, 0.03);
  const fan = [fo];
  for (let i = 0; i <= 9; i++) { const a = (200 + i * 8) * D, r = i % 2 ? 26 : 36; fan.push(S(fo.x + Math.cos(a) * r * 0.95, fo.y + Math.sin(a) * r)); }
  fan.push(R.L(-0.03, -0.06));
  F.poly(fan);
  F.cap(R.shF, R.elbF, 12, 10); F.cap(R.shB, R.elbB, 12, 10);
  // wide trousers with a sharp crease, cropped hem cut on the angle
  for (const [hp, kn, an] of [[R.hipF, R.kneeF, R.ankleF], [R.hipB, R.kneeB, R.ankleB]]) {
    F.poly([add(hp, v(9, 0)), add(kn, v(9, 0)), S(an.x + 11, an.y + 8), S(an.x - 9, an.y + 4), add(kn, v(-9, 0)), add(hp, v(-10, 0))]);
  }
  // open handcuff dangling from the back wrist on a short chain
  const c0 = fwd(R.elbB, R.wrB, 1);
  F.ring(c0, 3.6, 1.6);
  F.line([add(c0, v(0, -3.6)), add(c0, v(1, -8)), add(c0, v(0.5, -12))], 1.2);
  F.fill([add(c0, v(-3.5, -13)), add(c0, v(3.5, -13)), add(c0, v(4, -18)), add(c0, v(0, -21)), add(c0, v(-3, -18)), add(c0, v(-1.5, -14.5)), add(c0, v(1.5, -15)), add(c0, v(1.8, -17)), add(c0, v(-1, -17.2))]);
  // gag weapon: a pleated paper accordion springing out of her fist, ending in a big folded paper fist
  { const a0 = fwd(R.elbF, R.wrF, 4), d = v(0.97, 0.24), n = perp(d), L = 50, k = 8, P = (u, w) => add(a0, add(mul(d, u), mul(n, w)));
    for (let i = 0; i < k; i++) { const u0 = (i / k) * L, u1 = u0 + L / k - 1.4, t = i % 2 ? 1 : -1; // concertina folds with gaps between
      F.poly([P(u0 + t * 1.5, 7), P(u1 + t * 1.5, 7), P(u1 - t * 1.5, -7), P(u0 - t * 1.5, -7)]); }
    F.cap(P(-2, 0), P(L, 0), 1.6); // spine
    const e = P(L + 10, 0); // a folded-paper boxing glove
    F.fill([P(L, 6), P(L + 4, 11), P(L + 16, 12), P(L + 22, 4), P(L + 21, -8), P(L + 12, -12), P(L + 2, -9), P(L, -6)]);
    F.fill([P(L + 4, 10), P(L + 8, 15), P(L + 14, 13), P(L + 10, 9)]); }
  for (const [x, y, s] of [[26, 186, 1], [8, 172, 0.7]]) F.poly([v(x, y), S(x + 7 * s, y + 4 * s), v(x + 11 * s, y - 2 * s), S(x + 4 * s, y - 6 * s)]); // paper cranes / decoy folds
  // laughing gas: a low drifting cloud of fine paper dust
  F.groupStart(0.24); seed = 21; for (let i = 0; i < 11; i++) F.circle(v(-50 + rnd() * 120, 4 + rnd() * 26), 6 + rnd() * 8); F.groupEnd();
} });

// ───────────────────────── NINEFOLD 185 ─────────────────────────
function ninefoldBody(F, R) {
  body(F, R, { handF: 'open', handFopt: { rot: -80 }, handB: 'fist' });
  // dastar: tall, smooth, peaked above the forehead, covers the ears
  F.fill([HL(R, -0.44, -0.04), HL(R, -0.46, 0.3), HL(R, -0.32, 0.6), HL(R, -0.06, 0.74), S(...Object.values(HL(R, 0.18, 0.8))), HL(R, 0.33, 0.6), HL(R, 0.38, 0.38), HL(R, 0.36, 0.22), HL(R, 0.1, 0.12), HL(R, -0.1, -0.1)]);
  // full beard, neat, rounded at the chin
  F.fill([HL(R, 0.05, -0.2), HL(R, 0.37, -0.15), HL(R, 0.42, -0.35), HL(R, 0.34, -0.6), HL(R, 0.12, -0.62), HL(R, -0.08, -0.4)]);
  // tailored jacket to the hip, slim trousers
  F.fill([R.L(0.11, 0.29), R.L(0.1, 0.17), R.L(0.088, 0.07), R.L(0.1, -0.06), R.L(-0.1, -0.06), R.L(-0.09, 0.08), R.L(-0.105, 0.2), R.L(-0.1, 0.29)]);
  // nine watch faces in a row along the top of the outstretched left sleeve
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const p = t < 0.42 ? lerp(R.shF, R.elbF, 0.3 + (t / 0.42) * 0.7) : lerp(R.elbF, R.wrF, ((t - 0.42) / 0.58) * 0.92);
    const seg = t < 0.42 ? sub(R.elbF, R.shF) : sub(R.wrF, R.elbF);
    const n = perp(norm(seg));
    F.circle(add(p, mul(n, 5.4)), 3.3);
    F.cap(add(p, mul(n, 2)), add(p, mul(n, 5)), 1.6);
  }
}
def({ id: 'ninefold', name: 'Ninefold', H: 185, lift: 12, draw(F) {
  const H = 185;
  const spec = { H, heads: 8, build: { sh: 1.0, ch: 0.96, wa: 0.95, hp: 0.95, arm: 0.95, leg: 1.02 }, hip: [0, 0.52], lean: 0, headLean: 4, ankleF: [10, 8], ankleB: [-8, 4], handF: [74, 152], handB: [14, 166], elbF: -1, elbB: 1 };
  // the echo: nine beats behind, a step back, arm still rising
  F.groupStart(0.24);
  ninefoldBody(F, rig(Object.assign({}, spec, { hip: [-34, 0.52], ankleF: [-24, 8], ankleB: [-42, 4], handF: [10, 128], handB: [-20, 166], lean: 3 })));
  F.groupEnd();
  ninefoldBody(F, rig(spec));
  // telekinesis: rubble and a broken girder held in the air in front of him
  seed = 77;
  for (const [x, y, r] of [[98, 190, 9], [118, 160, 6], [104, 128, 7.5], [84, 214, 5], [126, 202, 4.5], [70, 236, 6]]) {
    const pts = []; for (let i = 0; i < 7; i++) { const a = i / 7 * 2 * Math.PI + rnd() * 0.4; pts.push(S(x + Math.cos(a) * r * (0.7 + rnd() * 0.5), y + Math.sin(a) * r * (0.7 + rnd() * 0.5))); } F.poly(pts); }
  F.poly([v(20, 228), v(64, 240), v(64, 234), v(56, 233), v(56, 230), v(64, 231), v(64, 226), v(20, 214), v(20, 220), v(28, 221), v(28, 224), v(20, 223)]);
  F.groupStart(0.3); for (const [x, y] of [[98, 178], [104, 116], [70, 224]]) F.line([v(x - 6, y - 4), v(x, y - 9), v(x + 6, y - 4)], 0.8, true); F.groupEnd();
} });

// ───────────────────────── DRYDOCK 196 ─────────────────────────
def({ id: 'drydock', name: 'Drydock', H: 196, draw(F) {
  const H = 196;
  const cx = 74; // chain line
  const R = rig({ H, heads: 7.8, build: { sh: 1.25, ch: 1.22, wa: 1.25, hp: 1.22, arm: 1.25, leg: 1.2, neck: 1.25, bust: 1.0, hands: 1.15 },
    hip: [0, 0.5], lean: 5, headLean: -4, ankleF: [31, 7], ankleB: [-29, 7], handF: [cx + 6, 106], handB: [-26, 98], elbF: -1, elbB: -1 });
  body(F, R, { handF: 'fist', handB: 'fist', footScale: 1.08 });
  // short crop
  F.fill([HL(R, -0.41, 0.06), HL(R, -0.39, 0.32), HL(R, -0.2, 0.52), HL(R, 0.08, 0.55), HL(R, 0.3, 0.42), HL(R, 0.3, 0.3), HL(R, -0.2, 0.12)]);
  // bib overalls, wide legs
  F.fill([R.L(0.1, 0.24), R.L(0.11, 0.06), R.L(0.12, -0.04), R.L(-0.11, -0.05), R.L(-0.11, 0.06), R.L(-0.1, 0.24)]);
  for (const [hp, kn, an] of [[R.hipF, R.kneeF, R.ankleF], [R.hipB, R.kneeB, R.ankleB]]) F.fill([add(hp, v(12, 0)), add(kn, v(10, 0)), add(an, v(11, 6)), add(an, v(-11, 6)), add(kn, v(-11, 0)), add(hp, v(-13, 0))]);
  // riveted lattice mast worn on the back; a luffing jib angled up over the shoulder (never level: no gallows read);
  // sheave at the tip, chain down to the cargo hook she holds
  const m0 = R.L(-0.15, 0.03), m1 = R.L(-0.13, 0.5);
  const n0 = R.L(-0.09, 0.06), n1 = R.L(-0.09, 0.46);
  F.cap(m0, m1, 6, 5.5); F.cap(n0, n1, 4.2, 4);
  for (let k = 0; k < 5; k++) F.cap(lerp(m0, m1, k / 5), lerp(n0, n1, (k + 1) / 5), 2.2);
  F.cap(R.L(0.0, 0.3), lerp(m0, m1, 0.6), 5); // shoulder yoke strap
  const tip = v(cx + 4, 238);
  const ja = add(m1, v(0, 5)), jb = add(m1, v(4, -7));
  F.cap(ja, tip, 4.2, 3); F.cap(jb, tip, 4.2, 3);
  for (let k = 0; k < 7; k++) { F.cap(lerp(ja, tip, k / 7), lerp(jb, tip, (k + 0.5) / 7), 1.8); F.cap(lerp(jb, tip, (k + 0.5) / 7), lerp(ja, tip, (k + 1) / 7), 1.8); }
  F.cap(add(m1, v(-2, 2)), add(m1, v(-6, 22)), 3.4); F.line([add(m1, v(-6, 22)), lerp(ja, tip, 0.6)], 1.2); // A-frame stay + pendant
  F.ring(add(tip, v(0, -1)), 5.5, 2.8);
  F.line([add(tip, v(5, -2)), v(cx + 9, 112)], 2.4);
  for (let y = 228; y > 112; y -= 5) F.ellipse(v(cx + 9 - (228 - y) * 0.0, y), 1.8, 2.8, 0); // chain links
  F.line([v(cx + 5.5, 98), v(cx + 5.5, 82)], 3);
  F.ring(v(cx + 5.5, 80), 3.2, 2.2);
  F.fill([v(cx + 2, 77), v(cx + 9, 77), v(cx + 10, 60), v(cx + 8, 46), v(cx - 2, 40), v(cx - 12, 44), v(cx - 14, 54), S(cx - 9, 60), v(cx - 7, 52), v(cx - 2, 48), v(cx + 3, 52), v(cx + 4, 60)]);
  // hellfire: flame tongues licking up the chain and wrapping the hook (green harbour fire, never a burning head)
  const flame = (b, h, w, lean = 0) => F.fill([add(b, v(-w, 0)), add(b, v(-w * 0.6, h * 0.45)), S(b.x + lean, b.y + h), add(b, v(w * 0.6, h * 0.45)), add(b, v(w, 0)), add(b, v(0, -w * 0.5))]);
  seed = 9;
  for (let y = 124; y < 226; y += 21) { const sd = Math.round(y / 21) % 2 ? 1 : -1; flame(v(cx + 9 + sd * 3, y), 16 + rnd() * 8, 3.8, sd * 6); }
  for (const [x, y, h, w, l] of [[cx - 14, 48, 26, 5, -8], [cx - 4, 42, 34, 6, 3], [cx + 9, 52, 28, 5, 9], [cx + 4, 72, 20, 4, 5], [cx - 12, 60, 18, 3.6, -7]]) flame(v(x, y), h, w, l);
  F.groupStart(0.3); for (let i = 0; i < 8; i++) F.circle(v(cx - 20 + rnd() * 50, 70 + rnd() * 60), 1 + rnd() * 1.4); F.groupEnd(); // embers
} });

// ───────────────────────── SABLE CHOIR 180 ─────────────────────────
def({ id: 'sable_choir', name: 'Sable Choir', H: 180, draw(F) {
  const H = 180;
  const R = rig({ H, heads: 8, build: { sh: 1.04, ch: 1.08, wa: 0.88, hp: 1.1, arm: 1.04, leg: 1.04, bust: 1.0, neck: 1.0 },
    hip: [0, 0.52], lean: 4, headLean: -16, ankleF: [36, 7], ankleB: [-30, 7], handF: [54, 132], handB: [-40, 176], elbF: -1, elbB: 1 });
  // war spear held level-high, leaf blade forward, a pennant of pipe-reeds under the blade
  const sp0 = v(-70, 92), sp1 = v(132, 150);
  const d = norm(sub(sp1, sp0)), n = perp(d);
  F.cap(sp0, sp1, 2.6, 2.4);
  const bl = sp1; F.fill([add(bl, mul(n, 3)), add(bl, add(mul(d, 10), mul(n, 6))), S(...Object.values(add(bl, mul(d, 34)))), add(bl, add(mul(d, 10), mul(n, -6))), add(bl, mul(n, -3))]);
  F.cap(add(bl, mul(d, -2)), add(bl, mul(d, 2)), 6.5); // collar
  F.fill([add(sp0, mul(d, -2)), add(sp0, add(mul(d, -8), mul(n, 2.4))), add(sp0, add(mul(d, -8), mul(n, -2.4)))]); // butt spike
  body(F, R, { handF: 'fist', handB: 'fist', footAngleF: 4 });
  // shaved head: no hair shape; a gold septum ring
  F.circle(HL(R, 0.45, -0.12), 0.9);
  // two short organ pipes on her back like war horns, mouths up and out
  for (const [dx, h, lean] of [[-0.12, 34, -14], [-0.07, 26, -6]]) { const b0 = R.L(dx, 0.24), d = dir(lean), n = perp(d), t = add(b0, mul(d, h));
    F.poly([add(b0, mul(n, 3)), add(t, mul(n, 3.2)), add(t, mul(n, 4.6)), add(add(t, mul(d, 2)), mul(n, 4.6)), add(add(t, mul(d, 2)), mul(n, -4.6)), add(t, mul(n, -4.6)), add(t, mul(n, -3.2)), add(b0, mul(n, -3))]);
    F.holes([[add(lerp(b0, t, 0.3), mul(n, 1.4)), add(lerp(b0, t, 0.38), mul(n, 1.4)), add(lerp(b0, t, 0.38), mul(n, -1.4)), add(lerp(b0, t, 0.3), mul(n, -1.4))]]); }
  // moulded cuirass with a high back plate, war skirt of long split strips to the knee
  F.fill([R.L(0.115, 0.29), R.L(0.12, 0.2), R.L(0.09, 0.1), R.L(0.1, 0.05), R.L(-0.1, 0.05), R.L(-0.1, 0.12), R.L(-0.12, 0.22), R.L(-0.11, 0.31), R.L(-0.04, 0.33)]);
  // armoured war skirt: overlapping black plates flaring out like a bell to the knee
  const w0 = R.L(0.11, 0.06), w1 = R.L(-0.11, 0.06);
  for (let row = 0; row < 3; row++) { const y0 = 0.27 * H + 34 - row * 14, y1 = y0 - 18, sp = 1 + row * 0.22;
    for (let i = 0; i < 6; i++) { const t0 = i / 6, t1 = (i + 1.06) / 6, x0 = (w0.x + (w1.x - w0.x) * t0) * sp, x1 = (w0.x + (w1.x - w0.x) * t1) * sp;
      F.poly([v(x0 * 0.92, y0 + 2), v(x1 * 0.92, y0 + 2), v(x1, y1), v((x0 + x1) / 2, y1 - 2.5), v(x0, y1)]); } }
  // bracers: heavy cuffs from wrist to mid-forearm, flared at the elbow end; shin greaves
  for (const [e, w] of [[R.elbF, R.wrF], [R.elbB, R.wrB]]) { const dd = norm(sub(w, e)), nn = perp(dd); const c0 = lerp(e, w, 0.35), c1 = lerp(e, w, 0.98);
    F.poly([add(c0, mul(nn, 7.5)), add(c1, mul(nn, 5.4)), add(c1, mul(nn, -5.4)), add(c0, mul(nn, -7.5))]); }
  for (const [kn, an] of [[R.kneeF, R.ankleF], [R.kneeB, R.ankleB]]) { const dd = norm(sub(an, kn)), nn = perp(dd);
    F.poly([add(kn, add(mul(dd, -2), mul(nn, 7))), add(an, mul(nn, 5.5)), add(an, mul(nn, -5.5)), add(kn, add(mul(dd, -4), mul(nn, -6)))]); }
} });

// ───────────────────────── LEDGER 190 ─────────────────────────
def({ id: 'ledger', name: 'Ledger', H: 190, draw(F) {
  const H = 190;
  const R = rig({ H, heads: 8.3, build: { sh: 1.18, ch: 1.1, wa: 0.96, hp: 1.0, arm: 1.1, leg: 1.06, neck: 1.08, legLen: 1.02, hands: 1.05 },
    hip: [0, 0.505], lean: 8, headLean: -6, ankleF: [36, 7], ankleB: [-34, 7], handF: [64, 128], handB: [-46, 104], elbF: -1, elbB: 1 });
  // the Roe vault door as a shield: rounded square, face to us, wound back for the throw;
  // hinge knuckles on one edge, a single dial boss with a spoked wheel (never rings, never a star)
  const c = v(-58, 100), hw = 29, hh = 31, rr = 9;
  const outer = []; for (const [cx, cy, a0] of [[hw - rr, hh - rr, 0], [-hw + rr, hh - rr, 90], [-hw + rr, -hh + rr, 180], [hw - rr, -hh + rr, 270]])
    for (let a = a0; a <= a0 + 90; a += 15) outer.push(add(c, v(cx + Math.cos(a * D) * rr, cy + Math.sin(a * D) * rr)));
  const ring = (r, k = 28) => [...Array(k)].map((_, i) => add(c, v(Math.cos(i / k * 2 * Math.PI) * r, Math.sin(i / k * 2 * Math.PI) * r)));
  const gap = (a) => { const p = []; for (let t = a - 0.62; t <= a + 0.62; t += 0.1) p.push(add(c, v(Math.cos(t) * 17, Math.sin(t) * 17))); for (let t = a + 0.62; t >= a - 0.62; t -= 0.1) p.push(add(c, v(Math.cos(t) * 7.5, Math.sin(t) * 7.5))); return p; };
  F.holes([outer, ...[0.785, 2.356, 3.927, 5.498].map(gap), ...[-1, 1].map((sx) => [-1, 1].map((sy) => [...Array(8)].map((_, i) => add(c, v(sx * 22 + Math.cos(i * Math.PI / 4) * 2, sy * 24 + Math.sin(i * Math.PI / 4) * 2))))).flat()]);
  for (const y of [-18, 18]) F.cap(add(c, v(-hw - 2, y - 5)), add(c, v(-hw - 2, y + 5)), 4.5);
  F.circle(c, 5);
  body(F, R, { handF: 'open', handFopt: { rot: 10 }, handB: 'fist' });
  // silver-templed hair, cut short and swept back; a neat short beard
  F.fill([HL(R, -0.46, -0.1), HL(R, -0.44, 0.27), HL(R, -0.26, 0.5), HL(R, 0.04, 0.56), HL(R, 0.28, 0.44), HL(R, 0.24, 0.34), HL(R, -0.2, 0.2), HL(R, -0.3, -0.1)]);
  F.fill([HL(R, 0.02, -0.22), HL(R, 0.36, -0.2), HL(R, 0.38, -0.4), HL(R, 0.24, -0.56), HL(R, 0.04, -0.5), HL(R, -0.1, -0.3)]);
  // jacket off for the fight: burgundy waistcoat over a shirt, high collar and cravat, sleeves rolled above the elbow
  F.fill([R.L(-0.04, 0.32), R.L(-0.05, 0.36), R.L(0.04, 0.36), R.L(0.06, 0.32)]);
  F.fill([R.L(0.11, 0.29), R.L(0.115, 0.16), R.L(0.1, 0.06), S(...Object.values(R.L(0.06, -0.03))), R.L(0.0, 0.0), R.L(-0.1, 0.0), R.L(-0.1, 0.12), R.L(-0.11, 0.22), R.L(-0.1, 0.3)]);
  for (const [sh, el] of [[R.shF, R.elbF], [R.shB, R.elbB]]) { F.cap(sh, el, 15, 13.5); F.cap(lerp(sh, el, 0.86), lerp(sh, el, 1.04), 15.5, 15.5); }
  // watch chain across the waistcoat
  F.line([R.L(0.1, 0.08), R.L(0.04, 0.06), R.L(-0.02, 0.08)], 0.8, true);
  // striped trousers with a sharp crease, patent shoes
  for (const [hp, kn, an] of [[R.hipF, R.kneeF, R.ankleF], [R.hipB, R.kneeB, R.ankleB]]) { const d = norm(sub(an, kn)), n = perp(d);
    F.fill([add(hp, mul(n, 10.5)), add(kn, mul(n, 9)), add(add(an, mul(d, -2)), mul(n, 8)), add(add(an, mul(d, -2)), mul(n, -8)), add(kn, mul(n, -9)), add(hp, mul(n, -11))]); }
  // contract ink crawling off the offered hand, a pool under his boots
  const h = fwd(R.elbF, R.wrF, 9);
  seed = 3; const pts = []; for (let i = 0; i <= 6; i++) pts.push(add(h, v(2 + Math.sin(i * 1.3 + 3) * 1.8, -30 * i / 6)));
  ribbon(F, pts, 2.2, 1.0); F.ellipse(add(pts[6], v(0, -2.4)), 1.7, 2.8, 0);
  F.fill([v(-46, 1), v(-26, 3.5), v(0, 2.5), v(50, 3.5), v(80, 1.5), v(76, -0.5), v(-44, -0.5)]);
} });

// ───────────────────────── TANGENT 170 ─────────────────────────
def({ id: 'tangent', name: 'Tangent', H: 170, draw(F) {
  const H = 170;
  const R = rig({ H, heads: 7.8, build: { sh: 1.0, ch: 0.94, wa: 0.9, hp: 1.0, arm: 0.95, leg: 1.0, bust: 0.4 },
    hip: [0, 0.515], lean: -2, headLean: -3, ankleF: [27, 6], ankleB: [-10, 6], handF: [74, 152], handB: [-30, 116], elbF: -1, elbB: 1 });
  body(F, R, { handF: 'open', handFopt: { rot: -60 }, handB: 'open', handBopt: { mirror: true, rot: 20 }, footAngleF: 10 });
  // structured hijab: one smooth line from crown to shoulders
  F.fill([HL(R, 0.3, 0.3), HL(R, 0.2, 0.47), HL(R, -0.05, 0.57), HL(R, -0.32, 0.48), HL(R, -0.46, 0.2), HL(R, -0.48, -0.15), R.L(-0.1, 0.29), R.L(0.0, 0.28), R.L(0.08, 0.3), HL(R, 0.22, -0.5), HL(R, 0.3, -0.35), HL(R, 0.33, -0.1), HL(R, 0.34, 0.12)]);
  // faceted white coat: hard angular shoulders, asymmetric hem, knee at the front to ankle at the back
  F.poly([R.L(0.02, 0.31), S(...Object.values(R.L(0.15, 0.3))), R.L(0.13, 0.22), R.L(0.1, 0.1), R.L(0.11, 0.0), S(0.2 * H, 0.31 * H), S(0.04 * H, 0.24 * H), S(-0.08 * H, 0.12 * H), S(-0.24 * H, 0.05 * H), R.L(-0.12, 0.0), R.L(-0.1, 0.12), S(...Object.values(R.L(-0.16, 0.3))), R.L(-0.05, 0.32)]);
  F.cap(R.shF, R.elbF, 13, 11); F.cap(R.shB, R.elbB, 13, 11);
  // the doorway she has drawn in the air: a ruled portal frame, the far side still being drawn
  const p1 = add(fwd(R.elbF, R.wrF, 10), v(6, 4));
  F.line([add(p1, v(0, -96)), add(p1, v(0, 20)), add(p1, v(40, 20)), add(p1, v(40, -40))], 1.6, false, 'butt');
  F.line([add(p1, v(5, 15)), add(p1, v(35, 15))], 0.7, false, 'butt');
  F.groupStart(0.35); F.line([add(p1, v(40, -40)), add(p1, v(40, -96)), add(p1, v(0, -96))], 0.9, false, 'butt'); F.groupEnd();
  // binding bands: three ruled bands wrapping the air off the back hand, square-cut ends
  const bh = fwd(R.elbB, R.wrB, 10);
  for (const [dy, l, a] of [[10, 44, 160], [0, 52, 175], [-10, 40, 190]]) { const d = dir(a), n = perp(d), s = add(bh, v(-4, dy));
    F.poly([add(s, mul(n, 1.4)), add(add(s, mul(d, l)), mul(n, 1.4)), add(add(s, mul(d, l)), mul(n, -1.4)), add(s, mul(n, -1.4))]); }
  // mirror shards and small square spell frames around her
  seed = 31;
  for (const [x, y, r] of [[-62, 172, 7], [-46, 196, 5], [-74, 140, 5.5], [22, 204, 6], [52, 186, 4]]) { const a = rnd() * 6;
    F.poly([v(x + Math.cos(a) * r, y + Math.sin(a) * r), S(x + Math.cos(a + 2.4) * r * 0.5, y + Math.sin(a + 2.4) * r * 0.5), v(x + Math.cos(a + 3.6) * r * 1.3, y + Math.sin(a + 3.6) * r * 1.3)]); }
  for (const [x, y, s, a] of [[-30, 204, 8, 12], [-84, 176, 6, -18]]) { const T = (u, w) => add(v(x, y), rotv(v(u, w), a * D)); F.holes([[T(-s, -s), T(s, -s), T(s, s), T(-s, s)], [T(-s + 1.6, -s + 1.6), T(-s + 1.6, s - 1.6), T(s - 1.6, s - 1.6), T(s - 1.6, -s + 1.6)]]); }
  // the floating set square, behind the shoulder
  const c = R.L(-0.27, 0.46), a1 = -14 * D;
  const T = (x, y) => add(c, rotv(v(x, y), a1));
  F.holes([[T(0, 0), T(44, 0), T(0, 34)], [T(6, 6), T(26, 6), T(6, 21)]]);
} });

// ───────────────────────── CABER 215 ─────────────────────────
def({ id: 'caber', name: 'Caber', H: 215, draw(F) {
  const H = 215;
  const R = rig({ H, heads: 8.3, build: { sh: 1.5, ch: 1.46, wa: 1.36, hp: 1.22, arm: 1.5, leg: 1.32, neck: 1.7, hands: 1.55 },
    hip: [0, 0.47], lean: 14, headLean: -6, neckLen: 0.012, ankleF: [40, 8], ankleB: [-38, 8], handF: [70, 70], handB: [-50, 92], elbF: 1, elbB: -1 });
  body(F, R, { handF: 'fist', handB: 'fist', footScale: 1.1 });
  // bald head jutting forward; big beard braided into one thick rope ending in a ring
  F.fill([HL(R, -0.12, -0.12), HL(R, 0.38, -0.14), HL(R, 0.56, -0.42), HL(R, 0.54, -0.82), HL(R, 0.3, -1.0), HL(R, 0.0, -0.84), HL(R, -0.2, -0.42)]);
  const b0 = HL(R, 0.32, -0.95);
  F.cap(b0, add(b0, v(5, -22)), 8, 5); F.ring(add(b0, v(5, -26)), 3.8, 2.2);
  // traps and back muscle swelling into a hunch over the shoulders
  F.fill([add(R.neckBase, v(-32, -8)), add(R.neckBase, v(-26, 6)), add(R.neckBase, v(-10, 10)), add(R.neckBase, v(6, 2)), add(R.neckBase, v(8, -12))]);
  // oak-stave brace on the back forearm, iron bands
  { const a = R.elbB, b = fwd(R.elbB, R.wrB, 6), w = 21; F.cap(a, b, w, w * 0.92);
    for (const t of [0.2, 0.55, 0.88]) { const c = lerp(a, b, t), d = norm(sub(b, a)), n = perp(d); F.poly([add(add(c, mul(d, -2.2)), mul(n, w / 2 + 2.5)), add(add(c, mul(d, 2.2)), mul(n, w / 2 + 2.5)), add(add(c, mul(d, 2.2)), mul(n, -w / 2 - 2.5)), add(add(c, mul(d, -2.2)), mul(n, -w / 2 - 2.5))]); } }
  // torn tartan sash, fringe at the hip
  F.cap(R.L(0.06, 0.3), R.L(-0.1, -0.02), 16, 16);
  seed = 2; for (let i = 0; i < 6; i++) { const p = R.L(-0.12 + i * 0.012, -0.04); F.line([p, add(p, v(-1 + rnd() * 2, -12 - rnd() * 6))], 1.3); }
  // heavy pleated kilt to the knee, ragged at the hem; hose, boots
  const kh = jag(v(0.2 * H, 0.26 * H), v(-0.2 * H, 0.27 * H), 9, 5, 7);
  F.fill([R.L(0.11, 0.05), ...kh, R.L(-0.11, 0.05)], 0.5);
  F.cap(add(R.ankleF, v(0, 1)), add(R.ankleF, v(0, 20)), 16, 17); F.cap(add(R.ankleB, v(0, 1)), add(R.ankleB, v(0, 20)), 16, 17);
  // the floor cracking under the front fist's last blow
  for (const [x, w, h, a] of [[60, 12, 4, 8], [76, 10, 3.4, -10], [92, 8, 3, 14], [48, 7, 2.6, -6]]) F.poly([v(x - w / 2, 0), v(x + w / 2, 0), v(x + w / 2 - 1, h + a * 0.1), v(x - w / 2 + 2, h)]);
} });

// ───────────────────────── CARILLON (glasswing) 160 ─────────────────────────
def({ id: 'glasswing', name: 'Carillon', H: 160, draw(F) {
  const H = 160;
  const R = rig({ H, heads: 7.5, build: { sh: 0.95, ch: 0.92, wa: 0.88, hp: 0.98, arm: 0.92, leg: 0.95, bust: 0.4, hands: 1.08 },
    hip: [0, 0.55], lean: -8, headLean: -14, ankleF: [22, 30], ankleB: [-12, 6], kneeF: 1, handF: [36, 150], handB: [-40, 118], elbF: -1, elbB: 1 });
  // the thrown line: taut from her fist up to a brass bell stuck high on the wall
  const fist = fwd(R.elbF, R.wrF, 5), bell = v(92, 246);
  F.line([fist, bell], 1.2);
  const bd = norm(sub(fist, bell)), bn = perp(bd);
  F.fill([add(bell, mul(bn, 3.4)), add(add(bell, mul(bd, 7)), mul(bn, 5.6)), add(add(bell, mul(bd, 9)), mul(bn, 7.5)), add(add(bell, mul(bd, 9)), mul(bn, -7.5)), add(add(bell, mul(bd, 7)), mul(bn, -5.6)), add(bell, mul(bn, -3.4))]);
  F.circle(add(bell, mul(bd, 11)), 2);
  body(F, R, { handF: 'fist', handB: 'fist', footAngleB: 10, footAngleF: 30, handBopt: { mirror: true } });
  // short curls (bumpy crown) and goggles on the brow
  seed = 8;
  for (let i = 0; i < 11; i++) { const a = (-40 + i * 21) * D; F.circle(HL(R, -0.04 + Math.sin(a) * -0.38, 0.12 + Math.cos(a) * 0.4), R.hd * (0.12 + rnd() * 0.05)); }
  F.ellipse(HL(R, 0.28, 0.32), R.hd * 0.14, R.hd * 0.11, 0); F.ellipse(HL(R, 0.12, 0.43), R.hd * 0.13, R.hd * 0.1, 0);
  // steeplejack's harness and a short work jacket; resin climbing gloves (bulky cuffs)
  F.fill([R.L(0.11, 0.29), R.L(0.11, 0.16), R.L(0.095, 0.07), R.L(-0.095, 0.07), R.L(-0.105, 0.18), R.L(-0.1, 0.29)]);
  for (const [e, w] of [[R.elbF, R.wrF], [R.elbB, R.wrB]]) F.cap(lerp(e, w, 0.7), w, 9, 10);
  // two line reels on the hips, spokes showing
  for (const [c, r] of [[R.L(0.09, 0.0), 9], [R.L(-0.11, 0.02), 8]]) {
    const hole = (a) => [...Array(6)].map((_, i) => add(c, v(Math.cos(a + (i - 2.5) * 0.17) * r * (i < 3 ? 0.78 : 0.78), Math.sin(a + (i - 2.5) * 0.17) * r * 0.78))).concat([add(c, v(Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3))]);
    F.holes([[...Array(20)].map((_, i) => add(c, v(Math.cos(i / 20 * 2 * Math.PI) * r, Math.sin(i / 20 * 2 * Math.PI) * r))), ...[0.4, 2.5, 4.6].map(hole)]);
  }
  // the second bell, swinging on a loose loop from the back fist, a motion arc behind it
  const bf = fwd(R.elbB, R.wrB, 4), b2 = add(bf, v(-30, -26));
  F.line([bf, add(bf, v(-8, -18)), add(b2, v(6, 4)), b2], 1.1, true);
  F.fill([add(b2, v(-4, 3)), add(b2, v(4, 3)), add(b2, v(6, -6)), add(b2, v(-6, -6))]); F.circle(add(b2, v(0, -8)), 1.8);
  F.groupStart(0.3); F.line([add(b2, v(-6, 14)), add(b2, v(-14, 0)), add(b2, v(-10, -16)), add(b2, v(2, -24))], 1.2, true); F.groupEnd();
} });

// ───────────────────────── VELVET HAMMER 172 ─────────────────────────
def({ id: 'velvet_hammer', name: 'Velvet Hammer', H: 172, draw(F) {
  const H = 172;
  const R = rig({ H, heads: 7.5, build: { sh: 1.1, ch: 1.06, wa: 1.08, hp: 1.06, arm: 1.12, leg: 1.06, neck: 1.25, bust: 0.6, hands: 1.0 },
    hip: [0, 0.49], lean: 6, headLean: 2, neckLen: 0.016, ankleF: [28, 6], ankleB: [-24, 8], handF: [34, 124], handB: [47, 110], elbF: -1, elbB: -1 });
  // the maul: a long ash haft over the front shoulder, the steam-piston head (a long ribbed cylinder) behind her
  const g = fwd(R.elbF, R.wrF, 3), top = add(g, v(-82, 74));
  const d = norm(sub(top, g)), n = perp(d);
  F.cap(add(g, mul(d, -26)), top, 3.4, 3.2); F.circle(add(g, mul(d, -27)), 4.2);
  const hc = top, P = (u, w) => add(hc, add(mul(d, u), mul(n, w)));
  F.cap(P(0, -16), P(0, 18), 21, 21); // the cylinder, rounded
  for (const w of [-13, 1, 15]) F.cap(P(-11.5, w), P(11.5, w), 3.4); // flange rings
  F.cap(P(0, -16), P(0, -34), 4.4, 4.4); F.cap(P(0, -34), P(0, -40), 11, 11); // piston rod and striking face
  F.cap(P(9, 20), P(15, 26), 3); F.circle(P(16, 27), 3.6); // steam valve
  // storm discharge crawling off the head: real branching strokes, not zigzag icons
  F.groupStart(0.55);
  F.line([P(0, 34), P(4, 46), P(-2, 54), P(3, 66), P(0, 76)], 1.1); F.line([P(-2, 54), P(-10, 62), P(-12, 72)], 0.8); F.line([P(3, 66), P(10, 72)], 0.6);
  F.line([P(12, -2), P(22, 2), P(28, -6), P(38, -2)], 0.9); F.line([P(28, -6), P(32, -16)], 0.6);
  F.line([P(-12, 10), P(-22, 16), P(-30, 12), P(-40, 20)], 0.9);
  F.groupEnd();
  body(F, R, { handF: 'fist', handB: 'fist', footAngleB: 22 });
  // silver set curls: a rounded, voluminous crown
  seed = 5;
  for (let i = 0; i < 9; i++) { const a = (-70 + i * 22) * D; F.circle(HL(R, -0.06 + Math.sin(a) * -0.36, 0.16 + Math.cos(a) * 0.38), R.hd * (0.17 + rnd() * 0.04)); }
  F.fill([HL(R, -0.42, 0.0), HL(R, -0.42, 0.4), HL(R, 0.0, 0.62), HL(R, 0.3, 0.44), HL(R, 0.0, 0.2)]);
  // boxer's hand wraps thick at the wrists
  for (const [e, w] of [[R.elbB, R.wrB], [R.elbF, R.wrF]]) F.cap(lerp(e, w, 0.82), w, 8.5, 9);
  F.cap(add(R.neckBase, v(-9, 3)), add(R.neckBase, v(9, 3)), 6); // towel round the neck
  // knee-length velvet robe: thick shawl collar, sleeves to the elbow, sash ends flying
  F.fill([R.L(-0.07, 0.34), R.L(0.04, 0.35), R.L(0.12, 0.29), R.L(0.12, 0.2), R.L(0.1, 0.1), R.L(0.11, 0.0), v(0.17 * H, 0.27 * H), v(0.0, 0.3 * H), v(-0.18 * H, 0.26 * H), R.L(-0.15, 0.0), R.L(-0.13, 0.15), R.L(-0.14, 0.3)]);
  F.cap(R.shF, lerp(R.shF, R.elbF, 0.85), 17, 17); F.cap(R.shB, lerp(R.shB, R.elbB, 0.85), 17, 17);
  F.line([R.L(-0.1, 0.07), R.L(-0.17, -0.04), R.L(-0.22, -0.08)], 3, true);
  F.line([R.L(-0.09, 0.07), R.L(-0.15, -0.08)], 3, true);
} });

// ───────────────────────── TREMOLO 177 ─────────────────────────
def({ id: 'tremolo', name: 'Tremolo', H: 177, lift: 26, draw(F) {
  const H = 177;
  const R = rig({ H, heads: 7.8, build: { sh: 1.0, ch: 0.96, wa: 0.92, hp: 0.96, arm: 1.0, leg: 1.0 },
    hip: [-6, 0.53], lean: 4, headLean: -6, ankleF: [-2, 2], ankleB: [-16, 10], handF: [58, 128], handB: [-8, 92], elbF: -1, elbB: -1 });
  body(F, R, { handF: 'fist', handB: 'fist', footAngleF: -50, footAngleB: -40 });
  // knit cap, ear defenders on top of it
  F.fill([HL(R, -0.42, 0.1), HL(R, -0.4, 0.4), HL(R, -0.2, 0.6), HL(R, 0.08, 0.64), HL(R, 0.3, 0.48), HL(R, 0.36, 0.3), HL(R, 0, 0.25)]);
  F.ellipse(HL(R, -0.08, -0.02), R.hd * 0.21, R.hd * 0.26, 0);
  F.line([HL(R, -0.08, 0.2), HL(R, -0.16, 0.58), HL(R, 0.0, 0.72)], 2.8, true);
  // hi-vis vest bulk + harness gear loops
  F.fill([R.L(0.11, 0.28), R.L(0.112, 0.15), R.L(0.09, 0.02), R.L(-0.095, 0.02), R.L(-0.1, 0.18), R.L(-0.11, 0.28)]);
  for (const t of [-0.08, -0.03, 0.03]) F.ring(R.L(t, -0.025), 3.2, 1.4);
  // the tuning fork thrust ahead, tines up and forward, humming: sound arcs off the tines
  const g = fwd(R.elbF, R.wrF, 3), d = norm(v(0.46, 0.89)), n = perp(d);
  const yk = add(g, mul(d, 66));
  F.cap(add(g, mul(d, -64)), yk, 3.8, 4.2); F.cap(add(g, mul(d, 8)), add(g, mul(d, 18)), 6, 6); // rubber grip
  F.circle(add(g, mul(d, -65)), 4);
  const u = []; for (let a = 180; a <= 360; a += 15) u.push(add(add(yk, mul(d, 8)), add(mul(n, Math.cos(a * D) * 7), mul(d, Math.sin(a * D) * 7))));
  F.line([add(add(yk, mul(d, 56)), mul(n, -7)), ...u, add(add(yk, mul(d, 56)), mul(n, 7))], 3.8, false, 'butt');
  F.groupStart(0.4);
  const tip = add(yk, mul(d, 60));
  for (const r of [8, 14, 20]) { const pts = []; for (let a = -50; a <= 50; a += 10) pts.push(add(tip, add(mul(d, Math.cos(a * D) * r), mul(n, Math.sin(a * D) * r)))); F.line(pts, 1.2, true); }
  F.groupEnd();
  // the air under him shimmering
  F.groupStart(0.22); for (const [y, w] of [[-10, 26], [-20, 18], [-28, 10]]) F.ellipse(v(-8, y), w, 1.6, 0); F.groupEnd();
} });

// ───────────────────────── SVALLA 169 ─────────────────────────
def({ id: 'svalla', name: 'Svalla', H: 169, draw(F) {
  const H = 169;
  const R = rig({ H, heads: 7.5, build: { sh: 1.0, ch: 1.0, wa: 1.0, hp: 1.02, arm: 1.0, leg: 1.0, bust: 0.4 },
    hip: [0, 0.47], lean: 12, headLean: -10, ankleF: [33, 7], ankleB: [-31, 7], handF: [56, 102], handB: [-30, 76], elbF: -1, elbB: -1 });
  body(F, R, { handF: 'open', handB: 'fist', footScale: 1.15 });
  F.fill([HL(R, -0.42, 0.04), HL(R, -0.39, 0.32), HL(R, -0.2, 0.52), HL(R, 0.08, 0.55), HL(R, 0.29, 0.43), HL(R, 0.3, 0.32), HL(R, -0.2, 0.1)]);
  F.ellipse(HL(R, 0.22, 0.42), R.hd * 0.16, R.hd * 0.1, -R.headDir); // glacier goggles
  // thick rope braid swinging out behind, frosted, with a tie and a tuft
  const bp = []; for (let i = 0; i <= 10; i++) { const t = i / 10; bp.push(add(HL(R, -0.42, -0.02), v(-14 * t - 26 * t * t * t, -44 * t + 22 * t * t))); }
  ribbon(F, bp, 7.5, 4.2);
  for (let i = 1; i < 10; i += 1) { const nn = perp(norm(sub(bp[i + 1], bp[i - 1]))); F.circle(add(bp[i], mul(nn, i % 2 ? 2.6 : -2.6)), 2.4 - i * 0.1); }
  const be = bp[10]; F.cap(be, add(be, v(-3, -1)), 4.6); F.poly([add(be, v(-3, 2.5)), S(be.x - 11, be.y + 1), add(be, v(-9, -3)), S(be.x - 10, be.y - 6), add(be, v(-3, -2.5))]);
  // fitted parka under the ice; fur ruff
  F.fill([R.L(-0.03, 0.34), R.L(0.08, 0.34), R.L(0.14, 0.3), R.L(0.14, 0.18), R.L(0.12, 0.06), R.L(0.13, -0.05), R.L(-0.14, -0.05), R.L(-0.15, 0.08), R.L(-0.16, 0.2), R.L(-0.14, 0.32)]);
  seed = 3; for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; F.ellipse(add(add(R.neckBase, v(-2, 3)), v(Math.cos(a) * 10, Math.sin(a) * 6)), 3.2 + rnd(), 2, (a / D)); }
  F.cap(R.shF, R.elbF, 16, 14); F.cap(R.shB, R.elbB, 16, 14); F.cap(R.elbB, lerp(R.elbB, R.wrB, 0.85), 14, 12);
  for (const [hp, kn, an] of [[R.hipF, R.kneeF, R.ankleF], [R.hipB, R.kneeB, R.ankleB]]) { F.cap(hp, kn, 20, 17); F.cap(kn, add(an, v(0, 8)), 17, 14); }
  // ice armour growing over it: crystal pauldron, a crystal gauntlet on the front arm, shin plates, all faceted
  const shard = (b, a, l, w) => { const dd = dir(a), nn = perp(dd); F.poly([add(b, mul(nn, w)), S(...Object.values(add(b, mul(dd, l)))), add(b, mul(nn, -w)), add(b, mul(dd, -w * 0.6))]); };
  for (const [a, l, w] of [[-40, 18, 4.5], [-10, 26, 5], [22, 22, 4.5], [52, 14, 4]]) shard(add(R.shF, v(-2, 4)), a, l, w);
  for (const [a, l, w] of [[-30, 16, 4], [-60, 20, 4.5]]) shard(add(R.shB, v(-2, 4)), a, l, w);
  { const e = R.elbF, w = R.wrF, dd = norm(sub(w, e)), nn = perp(dd);
    F.poly([add(lerp(e, w, 0.05), mul(nn, 9)), S(...Object.values(add(lerp(e, w, 0.4), mul(nn, 13)))), add(lerp(e, w, 1.0), mul(nn, 8)), S(...Object.values(add(fwd(e, w, 10), mul(nn, 2)))), add(lerp(e, w, 1.0), mul(nn, -7)), add(lerp(e, w, 0.1), mul(nn, -8)), S(...Object.values(add(lerp(e, w, -0.1), mul(nn, -4))))]); }
  for (const [kn, an] of [[R.kneeF, R.ankleF], [R.kneeB, R.ankleB]]) { const dd = norm(sub(an, kn)), nn = perp(dd);
    F.poly([add(kn, add(mul(dd, -8), mul(nn, 10))), add(lerp(kn, an, 0.6), mul(nn, 11)), add(an, mul(nn, 9)), add(an, mul(nn, -9)), add(kn, mul(nn, -9))]); }
  // boots with crampon spikes
  for (const an of [R.ankleF, R.ankleB]) for (let i = -2; i <= 4; i++) F.poly([add(an, v(i * 4.4 - 1.5, -6.5)), add(an, v(i * 4.4 + 1.5, -6.5)), S(an.x + i * 4.4, an.y - 11)]);
  // ice axe: shaft, pick and adze
  const a0 = fwd(R.elbB, R.wrB, 4), a1 = add(a0, v(-14, -50));
  F.cap(add(a0, v(4, 12)), a1, 3, 2.6);
  F.poly([add(a0, v(3, 13)), S(a0.x + 22, a0.y + 2), add(a0, v(4, 17)), add(a0, v(-6, 17)), S(a0.x - 14, a0.y + 20), add(a0, v(-6, 13))]);
  // ice spikes breaking out of the floor ahead of the open hand
  for (const [x, h, w, a] of [[70, 30, 6, 10], [84, 44, 7.5, 18], [98, 26, 5.5, 28], [60, 16, 4, -6]]) shard(v(x, 0), a, h, w);
  beads(F, add(R.wrF, v(14, 6)), 10, 6, 0, 6, 0.7, 1.4, -60, 120, 21);
} });

// ───────────────────────── MIRRORJACK 183 ─────────────────────────
def({ id: 'mirrorjack', name: 'Mirrorjack', H: 183, draw(F) {
  const H = 183;
  const R = rig({ H, heads: 8.2, build: { sh: 1.05, ch: 0.98, wa: 0.9, hp: 0.95, arm: 0.95, leg: 1.02 },
    hip: [-3, 0.515], lean: 6, headLean: -2, ankleF: [30, 6], ankleB: [-22, 6], handF: [46, 132], handB: [-14, 100], elbF: -1, elbB: -1 });
  body(F, R, { handF: 'fist', handB: 'fist', footAngleF: -8, skip: ['handF'] });
  // swept quiff
  F.fill([HL(R, -0.44, 0.02), HL(R, -0.42, 0.36), HL(R, -0.22, 0.6), HL(R, 0.14, 0.76), S(...Object.values(HL(R, 0.62, 0.74))), HL(R, 0.36, 0.5), HL(R, 0.3, 0.32), HL(R, -0.2, 0.1)]);
  // open frock coat: cut away from the chest so the front leg shows, back skirt flaring, scalloped scale hem
  const hb0 = v(0.02 * H, 0.24 * H), hb1 = v(-0.22 * H, 0.21 * H);
  F.fill([R.L(-0.06, 0.32), R.L(0.12, 0.3), R.L(0.11, 0.18), R.L(0.09, 0.1), R.L(0.07, 0.03), R.L(0.0, -0.06), S(hb0.x, hb0.y), ...scallop(hb0, hb1, 6, -4.5).slice(1, -1), S(hb1.x, hb1.y), R.L(-0.12, 0.0), R.L(-0.09, 0.1), R.L(-0.115, 0.22), R.L(-0.1, 0.3)], 0.5);
  F.fill([R.L(0.11, 0.08), R.L(0.12, 0.0), S(...Object.values(R.L(0.11, -0.16))), R.L(0.06, -0.06), R.L(0.07, 0.06)]);
  for (const sh of [R.shF, R.shB]) for (let i = 0; i < 3; i++) F.circle(add(sh, v(-4 + i * 4.5, 3 - i * 2.2)), 4.6);
  F.cap(R.shB, R.elbB, 12, 10);
  // stretch strike: the front forearm pulls out long and thin, scales spreading apart along it, fist swelling at the end
  const e = R.elbF, fist = v(150, 150);
  const mid = lerp(e, fist, 0.5);
  const arm = [e, add(lerp(e, fist, 0.25), v(0, 3)), add(mid, v(0, 4)), add(lerp(e, fist, 0.75), v(0, 2)), fist];
  ribbon(F, arm, 9, 5.5);
  for (let i = 1; i < 9; i++) { const p = lerp(e, fist, i / 9); F.circle(add(p, v(0, 3.4 + Math.sin(i / 9 * Math.PI) * 1.2)), 1.6); }
  F.ellipse(add(fist, v(5, 0)), 10, 8.5, 0);
  F.cap(R.shF, R.elbF, 12, 10);
  F.groupStart(0.3); for (const dy of [-8, 0, 8]) F.line([add(e, v(14, dy * 0.6 - 10)), add(e, v(56, dy - 10))], 0.8); F.groupEnd();
  // the whole suit is scale: a fine serrated edge along the sleeves, legs and coat back
  const serr = (a, b, off, r, step) => { const d = norm(sub(b, a)), n = perp(d), L = len(sub(b, a)); for (let t = 0; t <= L; t += step) F.circle(add(add(a, mul(d, t)), mul(n, off)), r); };
  serr(R.shF, R.elbF, -5.5, 1.9, 3.6);
  serr(R.shB, R.elbB, 5.5, 1.9, 3.6); serr(R.elbB, R.wrB, 4.4, 1.7, 3.4);
  serr(R.L(-0.11, 0.28), R.L(-0.11, 0.02), 1.5, 2.1, 3.8);
  serr(R.kneeF, R.ankleF, 3.4, 1.5, 3.4); serr(R.kneeB, R.ankleB, -3.2, 1.5, 3.4);
  F.fill([R.L(-0.05, 0.3), R.L(-0.06, 0.37), R.L(-0.02, 0.38), R.L(0.03, 0.33)]);
} });

// ───────────────────────── TIN PROPHET 222 ─────────────────────────
def({ id: 'tin_prophet', name: 'Tin Prophet', H: 222, lift: 18, draw(F) {
  const H = 222;
  const R = rig({ H, heads: 9.5, build: { sh: 1.2, ch: 1.22, wa: 0.85, hp: 0.95, arm: 0.9, leg: 0.9, neck: 0.7, armLen: 1.08 },
    hip: [0, 0.515], lean: 2, headLean: 6, ankleF: [12, 6], ankleB: [-14, 12], handF: [92, 156], handB: [-40, 96], elbF: -1, elbB: 1 });
  // monstrance sunburst halo: a ring with long and short rays around the head
  const hc = add(R.headC, v(-2, 2));
  F.ring(hc, 20, 2.6);
  for (let i = 0; i < 24; i++) {
    const a = i * 15 * D, l = i % 2 ? 31 : 40, w = i % 2 ? 2.2 : 3.4;
    F.cap(add(hc, v(Math.cos(a) * 21, Math.sin(a) * 21)), add(hc, v(Math.cos(a) * l, Math.sin(a) * l)), w, 0.6);
  }
  // bellows jets on the back: two leather bellows, folds showing, brass nozzles pointing down, a blast under them
  for (const [dx, s] of [[-0.15, 1], [-0.1, 0.85]]) { const t = R.L(dx, 0.3), b = R.L(dx - 0.02, 0.08);
    const fold = []; for (let i = 0; i <= 6; i++) { const p = lerp(t, b, i / 6); fold.push(add(p, v(i % 2 ? -7 * s : -11 * s, 0))); }
    F.poly([add(t, v(4, 0)), ...fold, add(b, v(4, 0))]);
    F.cap(add(b, v(-4, 2)), add(b, v(-2, -12)), 5 * s, 3 * s); }
  F.groupStart(0.25); for (const [x, y, rx, ry] of [[-32, 114, 5, 14], [-28, 94, 4, 10]]) F.ellipse(v(x, y), rx, ry, 0); F.groupEnd();
  body(F, R, { skip: ['legs', 'feet', 'handF', 'handB', 'head', 'torso'] });
  // small faceless bronze head on a thin neck
  F.fill([HL(R, -0.3, -0.3), HL(R, -0.36, 0.1), HL(R, -0.2, 0.42), HL(R, 0.05, 0.5), HL(R, 0.28, 0.32), HL(R, 0.34, 0.0), HL(R, 0.28, -0.32), HL(R, 0.0, -0.46)]);
  F.cap(R.neckBase, HL(R, 0, -0.4), 6, 5);
  // chest cast like a bell, the window a tall pointed lancet (never a round chest light)
  const wc = R.L(0.035, 0.2);
  const lancet = [add(wc, v(-5, -14)), add(wc, v(5, -14)), add(wc, v(5, 6)), add(wc, v(3.6, 12)), S(wc.x, wc.y + 17), add(wc, v(-3.6, 12)), add(wc, v(-5, 6))];
  F.holes([[R.L(-0.03, 0.33), R.L(0.12, 0.31), R.L(0.14, 0.27), R.L(0.11, 0.12), R.L(-0.11, 0.12), R.L(-0.14, 0.27), R.L(-0.12, 0.31)], lancet]);
  F.line([add(wc, v(0, -14)), add(wc, v(0, 12))], 1);
  for (const y of [0.1, 0.075, 0.05]) F.ellipse(R.L(0, y), 14, 3, 0);
  // a folded spare arm module hanging from a hook on the waist rings
  { const hk = R.L(0.1, 0.07); F.line([hk, add(hk, v(3, -4))], 1.4); const m0 = add(hk, v(3, -5)), m1 = add(m0, v(6, -26)), m2 = add(m1, v(-8, 18));
    F.cap(m0, m1, 6, 5); F.cap(m1, m2, 5, 4); F.circle(m1, 4); F.poly([add(m2, v(-4, 3)), add(m2, v(4, 3)), add(m2, v(3, -6)), add(m2, v(-3, -6))]); }
  F.poly([R.L(0.09, 0.04), R.L(0.095, -0.03), R.L(-0.095, -0.03), R.L(-0.09, 0.04)]);
  F.poly([R.L(0.03, 0.0), R.L(0.1, 0.0), S(...Object.values(R.L(0.12, -0.2))), R.L(0.07, -0.23), S(...Object.values(R.L(0.03, -0.2)))]);
  // plated legs: thigh and shin plates, disc knees, plinth feet with small nozzles at the heels
  for (const [hp, kn, an] of [[R.hipF, R.kneeF, R.ankleF], [R.hipB, R.kneeB, R.ankleB]]) {
    F.cap(hp, kn, 14, 11); F.cap(kn, an, 12, 9); F.circle(kn, 8);
    F.poly([add(an, v(-8, -2)), add(an, v(13, -2)), add(an, v(15, -10)), add(an, v(-10, -10))]);
    F.cap(add(an, v(-8, -10)), add(an, v(-10, -16)), 4, 2.6);
  }
  F.groupStart(0.22); for (const an of [R.ankleF, R.ankleB]) F.ellipse(add(an, v(-11, -26)), 4, 11, 0); F.groupEnd();
  // front arm: plated, palm out, a small bell set in the palm striking a note (sound rings, not a beam)
  F.cap(R.shF, R.elbF, 13, 11); F.cap(R.elbF, R.wrF, 11, 10); F.circle(R.elbF, 6);
  const d = norm(sub(R.wrF, R.elbF)), n = perp(d), p0 = fwd(R.elbF, R.wrF, 2);
  F.poly([add(p0, mul(n, 7)), add(add(p0, mul(d, 11)), mul(n, 9)), add(add(p0, mul(d, 13)), mul(n, -9)), add(p0, mul(n, -7))]);
  for (let k = 0; k < 4; k++) { const b = add(add(p0, mul(d, 12)), mul(n, -6 + k * 4)); F.cap(b, add(b, add(mul(n, 1 + k * 0.6), mul(d, 6))), 2.2, 1.6); }
  F.groupStart(0.4); const pc = add(p0, mul(d, 18));
  for (const r of [7, 13, 20]) { const pts = []; for (let a = -60; a <= 60; a += 12) pts.push(add(pc, add(mul(d, Math.cos(a * D) * r), mul(n, Math.sin(a * D) * r)))); F.line(pts, 1.4, true); }
  F.groupEnd();
  // back arm: a swapped-in weapon module on a socket ring, the heavy bell
  F.cap(R.shB, R.elbB, 13, 11); F.cap(R.elbB, R.wrB, 11, 10); F.circle(R.elbB, 6);
  const bw = fwd(R.elbB, R.wrB, 2), bd = norm(sub(R.wrB, R.elbB)), bn = perp(bd);
  F.cap(add(lerp(R.elbB, R.wrB, 0.92), mul(bn, 9)), add(lerp(R.elbB, R.wrB, 0.92), mul(bn, -9)), 3.6);
  F.fill([add(bw, mul(bn, 4)), add(add(bw, mul(bd, 10)), mul(bn, 8)), add(add(bw, mul(bd, 22)), mul(bn, 15)), add(add(bw, mul(bd, 25)), mul(bn, 13)), add(add(bw, mul(bd, 25)), mul(bn, -13)), add(add(bw, mul(bd, 22)), mul(bn, -15)), add(add(bw, mul(bd, 10)), mul(bn, -8)), add(bw, mul(bn, -4))]);
  F.circle(add(bw, mul(bd, 27)), 3.2);
  F.circle(R.shF, 9); F.circle(R.shB, 9);
} });

// ───────────────────────── OSSUARY 186 ─────────────────────────
def({ id: 'ossuary', name: 'Ossuary', H: 186, draw(F) {
  const H = 186;
  const R = rig({ H, heads: 8, build: { sh: 1.16, ch: 1.08, wa: 0.98, hp: 1.0, arm: 1.04, leg: 1.04, neck: 1.1, armLen: 1.12, hands: 1.1 },
    hip: [0, 0.47], lean: 16, headLean: -10, ankleF: [38, 7], ankleB: [-36, 7], handF: [70, 116], handB: [-34, 128], elbF: -1, elbB: 1 });
  // bone blades: one long hooked blade sliding out along the OUTSIDE of each forearm, past the fist, curving forward
  // (never from the knuckles, never three)
  const blade = (e, w, side) => { const d = norm(sub(w, e)), n = mul(perp(d), side), L = len(sub(w, e));
    const P = (u, s) => add(e, add(mul(d, u), mul(n, s)));
    F.fill([P(L * 0.15, 5), P(L * 0.5, 8), P(L + 14, 9.5), P(L + 32, 6), S(...Object.values(P(L + 44, -6))), P(L + 30, 1.5), P(L + 12, 3.5), P(L * 0.5, 3.2), P(L * 0.2, 2.6)]); };
  blade(R.elbB, R.wrB, -1);
  body(F, R, { handF: 'fist', handB: 'fist', footScale: 1.08, skip: [] });
  blade(R.elbF, R.wrF, 1);
  // shaved head (no hair shape at all: the bare skull is the read)
  // brass diving-helmet collar round the neck, no helmet: a broad flat yoke over the shoulders, rim studs
  const nb = R.neckBase;
  F.fill([add(nb, v(-26, -6)), add(nb, v(-22, 4)), add(nb, v(-8, 9)), add(nb, v(10, 8)), add(nb, v(24, 0)), add(nb, v(26, -8)), add(nb, v(14, -14)), add(nb, v(-14, -15))]);
  for (let i = 0; i < 7; i++) { const t = i / 6; F.circle(lerp(add(nb, v(-24, -9)), add(nb, v(24, -10)), t), 1.6); }
  F.cap(add(nb, v(-8, 7)), add(nb, v(9, 7)), 6.5); // neck ring
  // canvas diving suit rolled down to the waist: a thick rolled band, the empty sleeves knotted and hanging
  F.cap(R.L(0.11, 0.07), R.L(-0.11, 0.07), 11, 11);
  F.line([R.L(-0.1, 0.06), R.L(-0.16, -0.06), R.L(-0.15, -0.2)], 7, true);
  F.line([R.L(0.08, 0.05), R.L(0.13, -0.08), R.L(0.12, -0.18)], 6, true);
  // wide patched canvas legs, rolled cuffs, bare feet
  for (const [hp, kn, an] of [[R.hipF, R.kneeF, R.ankleF], [R.hipB, R.kneeB, R.ankleB]]) {
    const d = norm(sub(an, kn)), nn = perp(d);
    F.fill([add(hp, mul(nn, 13)), add(kn, mul(nn, 11)), add(add(an, mul(d, -7)), mul(nn, 10)), add(add(an, mul(d, -7)), mul(nn, -10)), add(kn, mul(nn, -11)), add(hp, mul(nn, -13))]);
    F.cap(add(add(an, mul(d, -8)), mul(nn, 10)), add(add(an, mul(d, -8)), mul(nn, -10)), 4.5);
  }
} });

// ───────────────────────── REDLINE 166 ─────────────────────────
function redlineBody(F, R) {
  body(F, R, { handF: 'open', handFopt: { rot: 20 }, handB: 'fist', footAngleB: 34, footScale: 1.05 });
  F.fill([HL(R, -0.42, 0.06), HL(R, -0.4, 0.33), HL(R, -0.2, 0.52), HL(R, 0.08, 0.56), HL(R, 0.3, 0.42), HL(R, 0.3, 0.32), HL(R, -0.2, 0.1)]);
  F.fill([HL(R, -0.38, 0.32), HL(R, -0.7, 0.42), S(...Object.values(HL(R, -1.05, 0.34))), HL(R, -0.7, 0.2), HL(R, -0.4, 0.14)]);
  // racing leathers: aero hump behind the neck; twin exhaust stacks rising from it
  F.fill([R.L(-0.04, 0.3), R.L(-0.02, 0.38), R.L(-0.08, 0.37), R.L(-0.11, 0.28)]);
  for (const [dx, dy, a, l] of [[-0.07, 0.33, -10, 30], [-0.115, 0.29, -16, 25]]) {
    const b = R.L(dx, dy), d = dir(a), n = perp(d), e = add(b, mul(d, l));
    F.cap(b, e, 6.8, 6.8);
    F.poly([add(e, mul(n, 3.4)), add(add(e, mul(d, 6)), mul(n, 3.4)), add(add(e, mul(d, 1)), mul(n, -3.4)), add(e, mul(n, -3.4))]);
    F.cap(add(lerp(b, e, 0.45), mul(n, 4.4)), add(lerp(b, e, 0.45), mul(n, -4.4)), 2.4);
  }
  F.ellipse(add(R.kneeF, v(5, -1)), 4.5, 7.5, -30); F.ellipse(add(R.kneeB, v(4, -2)), 4, 6.5, -10);
}
def({ id: 'redline', name: 'Redline', H: 166, draw(F) {
  const H = 166;
  const spec = { H, heads: 7.6, build: { sh: 1.0, ch: 0.95, wa: 0.88, hp: 1.0, arm: 0.95, leg: 1.02, bust: 0.4 },
    hip: [-4, 0.43], lean: 32, headLean: -26, ankleF: [32, 8], ankleB: [-34, 8], handF: [56, 74], handB: [-24, 78], elbF: -1, elbB: -1 };
  // afterimages: the last two places she was, a stride apart, fading
  for (const [dx, op, af, ab] of [[-118, 0.12, [-22, 30], [-60, 6]], [-62, 0.22, [-6, 8], [-28, 26]]]) {
    F.groupStart(op);
    redlineBody(F, rig(Object.assign({}, spec, { hip: [dx - 4, 0.43], ankleF: [dx + af[0] + 40, af[1]], ankleB: [dx + ab[0], ab[1]], handF: [dx + 52, 80], handB: [dx - 22, 84] })));
    F.groupEnd();
  }
  // the scorch: a red-hot streak burnt along the floor behind her, and heat shimmer (no lightning anywhere on her)
  F.fill([v(30, 0.4), v(-20, 2.6), v(-90, 2.2), v(-150, 1.2), v(-170, 0.5), v(-150, -0.4), v(30, -0.4)]);
  F.groupStart(0.35); for (const [y, x0, x1] of [[40, -24, -90], [64, -18, -70], [90, -30, -84], [118, -26, -64]]) { const pts = []; for (let x = x0; x >= x1; x -= 6) pts.push(v(x, y + Math.sin(x / 5) * 1.6)); F.line(pts, 0.8, true); } F.groupEnd();
  redlineBody(F, rig(spec));
} });

// ───────────────────────── BRAMBLE & BURR 140 ─────────────────────────
def({ id: 'bramble_and_burr', name: 'Bramble & Burr', H: 140, draw(F) {
  const H = 140;
  const R = rig({ H, heads: 6.4, build: { sh: 0.9, ch: 0.92, wa: 0.98, hp: 0.92, arm: 0.95, leg: 1.0, hands: 1.0 },
    hip: [0, 0.505], lean: -2, headLean: -2, ankleF: [22, 6], ankleB: [-18, 6], handF: [54, 102], handB: [6, 104], elbF: -1, elbB: 1 });
  // small runaway pack: bedroll on top, a quiver of bicycle spokes, the big wrench strapped on
  const pb = R.L(-0.16, 0.08), pt = R.L(-0.15, 0.34);
  F.fill([add(pb, v(-10, 0)), add(pb, v(8, -2)), add(pt, v(9, 0)), add(pt, v(-10, 2))]);
  F.cap(add(pt, v(-18, 6)), add(pt, v(10, 7)), 10, 10);
  { const q0 = add(pb, v(-8, 2)), q1 = add(pt, v(-22, 14)); F.cap(q0, q1, 6.5, 6.5); const qd = norm(sub(q1, q0));
    for (const s of [-2, 0, 2]) F.line([add(q1, v(s, 0)), add(add(q1, mul(qd, 16)), v(s * 2, 0))], 0.8); }
  { const g = add(pb, v(-12, 4)), hc = add(pt, v(-2, 20)), d = norm(sub(hc, g)), n = v(-d.y, d.x);
    const W = (u, w) => add(hc, add(mul(d, u), mul(n, w)));
    F.cap(g, W(-3, 0), 3.2, 3.6);
    F.fill([W(-4, -5.5), W(4, -7.5), W(11, -4.5), S(W(11, -1).x, W(11, -1).y), S(W(4, -1).x, W(4, -1).y), S(W(4, 2.6).x, W(4, 2.6).y), S(W(11, 2.6).x, W(11, 2.6).y), W(10, 6.5), W(-4, 5.5)]); }
  // the bicycle compound bow: a top-tube riser, limbs of bent seat-stays, sprocket cams at both tips,
  // a brake-cable string drawn back to her cheek, a spoke on the string
  const gr = fwd(R.elbF, R.wrF, 3), tipT = add(gr, v(-6, 52)), tipB = add(gr, v(-6, -52));
  F.cap(add(gr, v(0, -12)), add(gr, v(0, 12)), 6, 6);
  F.line([add(gr, v(0, 10)), add(gr, v(4, 30)), tipT], 3.2, true); F.line([add(gr, v(0, -10)), add(gr, v(4, -30)), tipB], 3.2, true);
  const cog = (c, r) => { F.circle(c, r); for (let i = 0; i < 12; i++) { const a = i * 30 * D; F.circle(add(c, v(Math.cos(a) * r, Math.sin(a) * r)), 1.2); } };
  cog(tipT, 5); cog(tipB, 5);
  const nock = fwd(R.elbB, R.wrB, 2);
  F.line([tipT, nock, tipB], 0.8);
  F.line([add(nock, v(-4, 0)), add(gr, v(16, 0))], 1.1); F.poly([add(gr, v(14, 1.8)), add(gr, v(22, 0)), add(gr, v(14, -1.8))]);
  body(F, R, { handF: 'fist', handB: 'fist', footScale: 1.2 });
  // two big hair puffs
  for (const [cx, cy, r] of [[-0.48, 0.3, 0.3], [-0.05, 0.6, 0.27]]) { seed = 31; for (let k = 0; k < 9; k++) { const a = k / 9 * 2 * Math.PI; F.circle(HL(R, cx + Math.cos(a) * r * 0.62, cy + Math.sin(a) * r * 0.62), R.hd * r * 0.5 * (0.8 + rnd() * 0.4)); } F.circle(HL(R, cx, cy), R.hd * r * 0.8); }
  F.fill([HL(R, -0.42, 0.0), HL(R, -0.38, 0.3), HL(R, -0.1, 0.52), HL(R, 0.25, 0.45), HL(R, 0.32, 0.3), HL(R, -0.2, 0.0)]);
  // oversized patchwork raincoat to the knee, patches stepping the hem, long sleeves
  F.fill([R.L(-0.05, 0.33), R.L(0.12, 0.29), R.L(0.13, 0.15), R.L(0.12, 0.0), S(0.2 * H, 0.21 * H), S(0.12 * H, 0.21 * H), S(0.11 * H, 0.18 * H), S(-0.05 * H, 0.18 * H), S(-0.06 * H, 0.2 * H), S(-0.19 * H, 0.2 * H), R.L(-0.14, 0.05), R.L(-0.15, 0.22), R.L(-0.13, 0.31)]);
  F.cap(R.shF, R.elbF, 13, 12); F.cap(R.elbF, lerp(R.elbF, R.wrF, 0.82), 12, 13.5);
  F.cap(R.shB, R.elbB, 13, 12); F.cap(R.elbB, lerp(R.elbB, R.wrB, 0.85), 12, 13.5);
  F.cap(R.ankleF, add(R.ankleF, v(0.5, 22)), 12.5, 13.5); F.cap(R.ankleB, add(R.ankleB, v(-0.5, 22)), 12.5, 13.5);
  // ───── Burr, the hawk of bicycle parts (210 cm span), wings raised in a V, hovering ahead of her bow ─────
  const bc = v(104, 138);
  const o = (x, y) => add(bc, v(x, y));
  for (const [sh, wr, a0, a1, L, op] of [[o(4, 8), o(24, 48), -4, 44, 54, 0.5], [o(-6, 8), o(-34, 46), -86, -34, 60, 1]]) {
    if (op < 1) F.groupStart(op);
    const d = norm(sub(wr, sh)), n = perp(d);
    F.fill([add(sh, mul(n, 8)), add(wr, mul(n, 5)), add(wr, mul(n, -4)), add(lerp(sh, wr, 0.5), mul(n, -12)), add(sh, mul(n, -9))]);
    for (let a = a0; a <= a1; a += 8) { const t = add(wr, mul(dir(a), L * (0.8 + 0.2 * Math.sin((a - a0) / (a1 - a0) * Math.PI)))); F.line([wr, t], 1.4); F.circle(t, 1.8); }
    const arc = []; for (let a = a0 - 4; a <= a1 + 4; a += 5) arc.push(add(wr, mul(dir(a), 13))); F.line(arc, 4, true);
    if (op < 1) F.groupEnd();
  }
  // body: a cracked leather saddle, nose forward; a tail of chain links hanging back and down
  F.fill([o(-26, 2), o(-14, 10), o(8, 12), o(24, 8), o(30, 0), o(18, -10), o(-8, -12), o(-22, -6)]);
  for (let i = 0; i < 7; i++) F.ellipse(o(-30 - i * 4.2, -4 - i * 2.6), 2.6, 1.6, -30);
  // head: a round headlamp eye on a short neck, a brake-lever beak hooked down
  F.cap(o(24, 6), o(34, 12), 9); F.circle(o(38, 12), 9); F.ring(o(41, 13), 4.4, 1.4);
  F.fill([o(44, 16), o(56, 12), o(58, 5), S(bc.x + 55, bc.y - 3), o(51, 6), o(44, 7)]);
  // legs: gear-wheel talons tucked under, the bell on his left leg
  for (const [x, w] of [[6, 2.4], [-4, 2.2]]) { F.line([o(x, -10), o(x + 2, -22)], w); const g = o(x + 4, -26); F.circle(g, 4); for (let k = 0; k < 8; k++) F.circle(add(g, v(Math.cos(k * Math.PI / 4) * 4.8, Math.sin(k * Math.PI / 4) * 4.8)), 1.1); }
  F.circle(o(8, -16), 3.4);
} });

// ───────────────────────── THE REGENT 230 ─────────────────────────
def({ id: 'the_regent', name: 'The Regent', H: 230, draw(F) {
  const H = 230;
  const R = rig({ H, heads: 9, build: { sh: 1.12, ch: 0.98, wa: 0.85, hp: 0.95, arm: 0.95, leg: 1.02, neck: 0.9, armLen: 1.04 },
    hip: [0, 0.53], lean: -3, headLean: -5, ankleF: [12, 6], ankleB: [-10, 6], handF: [64, 166], handB: [-24, 108], elbF: -1, elbB: -1 });
  body(F, R, { handF: 'open', handFopt: { rot: -78 }, handB: 'open', skip: ['legs', 'feet'] });
  // long straight silver hair down the back
  F.fill([HL(R, 0.3, 0.38), HL(R, 0.05, 0.54), HL(R, -0.3, 0.46), HL(R, -0.46, 0.15), HL(R, -0.52, -0.6), R.L(-0.09, 0.18), R.L(-0.03, 0.2), HL(R, -0.2, -0.3), HL(R, -0.15, 0.2), HL(R, 0.2, 0.32)]);
  // squared mantle over the shoulders, wider than the body
  F.poly([R.L(0.04, 0.335), R.L(0.15, 0.31), S(...Object.values(R.L(0.165, 0.25))), R.L(0.12, 0.22), R.L(-0.12, 0.22), S(...Object.values(R.L(-0.17, 0.25))), R.L(-0.15, 0.31), R.L(-0.04, 0.335)]);
  // robe like a night map: floor length, a long train sweeping back
  F.fill([R.L(0.12, 0.25), R.L(0.1, 0.12), R.L(0.08, 0.05), v(0.15 * H, 0.2 * H), v(0.2 * H, 1), v(0.0, 0), v(-0.3 * H, 0.5), v(-0.55 * H, 0), v(-0.53 * H, 3), v(-0.2 * H, 0.18 * H), R.L(-0.11, 0.1), R.L(-0.12, 0.22)], 0.8);
  // wide bell sleeves
  F.fill([R.shF, R.elbF, lerp(R.elbF, R.wrF, 0.7), add(lerp(R.elbF, R.wrF, 0.7), v(-4, -46)), add(R.elbF, v(-14, -54)), add(R.shF, v(-8, -14))], 0.8);
  F.fill([R.shB, R.elbB, lerp(R.elbB, R.wrB, 0.8), add(lerp(R.elbB, R.wrB, 0.8), v(-6, -42)), add(R.elbB, v(-20, -50)), add(R.shB, v(-10, -10))], 0.8);
  // crown of nine small iron moons turning on tilted orbits around the head
  const c = HL(R, -0.02, 0.5);
  const orbits = [[38, 8, 9], [30, 12, -22], [44, 6, 2]];
  const pt = (o, a) => add(c, rotv(v(Math.cos(a * D) * o[0], Math.sin(a * D) * o[1]), o[2] * D));
  for (const o of orbits) { const ps = []; for (let a = 0; a <= 360; a += 12) ps.push(pt(o, a)); F.line(ps, 0.8); }
  const moons = [[0, 20, 4.6], [0, 150, 3.6], [0, 255, 4.0], [1, 60, 3.4], [1, 200, 4.4], [1, 310, 3.0], [2, 100, 3.8], [2, 230, 3.2], [2, 345, 2.8]];
  for (const [i2, a, r] of moons) F.circle(pt(orbits[i2], a), r);
} });
