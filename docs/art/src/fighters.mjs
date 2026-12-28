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
    hip: [0, 0.51], lean: 0, headLean: -4, ankleF: [20, 7], ankleB: [-16, 7], handF: [64, 130], handB: [-8, 86], elbF: -1, elbB: -1 });
  body(F, R, { handF: 'fist', handB: 'fist' });
  // hair pulled back into a tight low bun; round spectacles catch at the eye
  F.fill([HL(R, -0.4, 0.05), HL(R, -0.38, 0.3), HL(R, -0.2, 0.5), HL(R, 0.08, 0.53), HL(R, 0.28, 0.42), HL(R, 0.15, 0.32), HL(R, -0.3, 0.0)]);
  F.circle(HL(R, -0.47, -0.04), R.hd * 0.17);
  F.ring(HL(R, 0.33, 0.04), R.hd * 0.08, 0.7);
  // stand collar up to the jaw
  F.fill([R.L(-0.06, 0.29), R.L(-0.068, 0.37), R.L(-0.035, 0.396), R.L(0.04, 0.394), R.L(0.072, 0.35), R.L(0.072, 0.29)]);
  // long grey coat to mid-calf, belted, straight and severe, back vent
  const hemY = 0.2 * H;
  F.fill([R.L(0.112, 0.29), R.L(0.12, 0.2), R.L(0.098, 0.08), R.L(0.104, 0.0), S(0.18 * H, hemY + 1), S(0.03 * H, hemY - 1), S(-0.03 * H, hemY + 7), S(-0.175 * H, hemY), R.L(-0.11, 0.0), R.L(-0.088, 0.09), R.L(-0.112, 0.22), R.L(-0.1, 0.29)]);
  F.fill([R.L(0.106, 0.085), R.L(0.108, 0.06), R.L(-0.1, 0.06), R.L(-0.1, 0.087)]); // belt
  F.cap(R.shF, R.elbF, 15, 13); F.cap(R.elbF, lerp(R.elbF, R.wrF, 0.4), 13, 12);
  F.cap(R.shB, R.elbB, 15, 13); F.cap(R.elbB, lerp(R.elbB, R.wrB, 0.35), 13, 12);
  // shutter drums on both forearms
  const dF0 = lerp(R.elbF, R.wrF, 0.1), dF1 = lerp(R.elbF, R.wrF, 0.96);
  F.cap(dF0, dF1, 16, 16);
  F.cap(lerp(R.elbB, R.wrB, 0.12), lerp(R.elbB, R.wrB, 0.95), 16, 16);
  // front shutter unrolled straight down: a slatted steel gate
  const x0 = Math.min(dF0.x, dF1.x) - 2, x1 = Math.max(dF0.x, dF1.x) + 3, top = Math.min(dF0.y, dF1.y) - 2;
  const drop = 96, slat = 6.4;
  for (let y = 0; y < drop; y += slat) F.poly([v(x0, top - y), v(x1, top - y), v(x1, top - y - slat + 1.4), v(x0, top - y - slat + 1.4)]);
  F.poly([v(x0 - 3, top - drop - 1), v(x1 + 3, top - drop - 1), v(x1 + 3, top - drop - 5), v(x0 - 3, top - drop - 5)]);
  F.poly([v(x0 - 2.5, top + 2), v(x0, top + 2), v(x0, top - drop), v(x0 - 2.5, top - drop)]); // guide rails
  F.poly([v(x1, top + 2), v(x1 + 2.5, top + 2), v(x1 + 2.5, top - drop), v(x1, top - drop)]);
  // boots
  F.cap(add(R.ankleF, v(0, 2)), add(R.ankleF, v(0, 18)), 12, 11); F.cap(add(R.ankleB, v(0, 2)), add(R.ankleB, v(0, 18)), 12, 11);
} });

// ───────────────────────── STACCATO 171 ─────────────────────────
def({ id: 'staccato', name: 'Staccato', H: 171, draw(F) {
  const H = 171;
  const R = rig({ H, heads: 7.8, build: { sh: 0.98, ch: 0.95, wa: 0.86, hp: 0.94, arm: 0.92, leg: 0.94 },
    hip: [0, 0.505], lean: 13, headLean: -10, ankleF: [27, 10], ankleB: [-22, 12], handF: [46, 120], handB: [30, 116], elbF: -1, elbB: -1 });
  body(F, R, { handF: 'fist', handB: 'fist', footAngleF: 12, footAngleB: 28, footScale: 1.1 });
  // shaved sides, bleached top knot
  F.fill([HL(R, -0.4, 0.08), HL(R, -0.37, 0.32), HL(R, -0.15, 0.5), HL(R, 0.12, 0.5), HL(R, 0.3, 0.38), HL(R, 0.0, 0.3)]);
  F.cap(HL(R, -0.1, 0.45), HL(R, -0.12, 0.68), R.hd * 0.18, R.hd * 0.14);
  F.ellipse(HL(R, -0.13, 0.76), R.hd * 0.2, R.hd * 0.15, -R.headDir);
  // headphones round the neck: big cups
  F.ring(add(R.neckBase, v(1, 3)), 7, 2.6);
  F.ellipse(add(R.neckBase, v(9, 1)), 4.2, 5.4, -20); F.ellipse(add(R.neckBase, v(-8, 2)), 4.2, 5.4, 20);
  // cropped copper bomber: puffy body, ribbed hem at the waist, big sleeves
  F.fill([R.L(-0.06, 0.33), R.L(0.13, 0.3), R.L(0.13, 0.16), R.L(0.105, 0.075), R.L(0.1, 0.05), R.L(-0.11, 0.05), R.L(-0.115, 0.08), R.L(-0.14, 0.2), R.L(-0.125, 0.31)]);
  F.cap(R.shF, R.elbF, 17, 15); F.cap(R.elbF, lerp(R.elbF, R.wrF, 0.8), 15, 11);
  F.cap(R.shB, R.elbB, 17, 15); F.cap(R.elbB, lerp(R.elbB, R.wrB, 0.8), 15, 11);
  // wide-leg trousers flaring to the ankle
  for (const [hp, kn, an] of [[R.hipF, R.kneeF, R.ankleF], [R.hipB, R.kneeB, R.ankleB]]) {
    const d = norm(sub(an, kn)), n = perp(d);
    F.fill([add(hp, mul(n, 11)), add(kn, mul(n, 10)), add(add(an, mul(d, 3)), mul(n, 12)), add(add(an, mul(d, 3)), mul(n, -12)), add(kn, mul(n, -10)), add(hp, mul(n, -12))]);
  }
  // chrome sticks: forward-low and raised overhead
  F.cap(R.wrF, fwd(R.elbF, R.wrF, 0) , 2);
  const sF0 = add(R.wrF, v(-5, 3)), sF1 = add(R.wrF, v(34, -16));
  F.cap(sF0, sF1, 3, 1.7); F.circle(sF1, 1.7);
  const sB0 = add(R.wrB, v(-4, 6)), sB1 = add(R.wrB, v(36, 10));
  F.cap(sB0, sB1, 3, 1.7); F.circle(sB1, 1.7);
  F.line([add(sF1, v(6, 2)), add(sF1, v(10, 6))], 0.8); F.line([add(sB1, v(6, 3)), add(sB1, v(10, 7))], 0.8);
} });

// ───────────────────────── KILN 165 ─────────────────────────
def({ id: 'kiln', name: 'Kiln', H: 165, draw(F) {
  const H = 165;
  const pA = v(-30, 112), pB = v(118, 80); // blowpipe ends
  const R = rig({ H, heads: 7.2, build: { sh: 1.08, ch: 1.06, wa: 1.06, hp: 1.12, arm: 1.18, leg: 1.12, bust: 0.8, neck: 1.1, hands: 1.08 },
    hip: [0, 0.49], lean: 6, headLean: -6, ankleF: [22, 6], ankleB: [-22, 6], handF: lerp(pA, pB, 0.42) && [lerp(pA, pB, 0.43).x, lerp(pA, pB, 0.43).y], handB: [lerp(pA, pB, 0.18).x, lerp(pA, pB, 0.18).y], elbF: -1, elbB: -1 });
  body(F, R, { handF: 'fist', handB: 'fist', footScale: 1.05 });
  // bandana with knot tails, goggles pushed up
  F.fill([HL(R, -0.42, 0.02), HL(R, -0.4, 0.32), HL(R, -0.2, 0.52), HL(R, 0.1, 0.54), HL(R, 0.3, 0.42), HL(R, 0.34, 0.3), HL(R, -0.1, 0.2)]);
  F.poly([HL(R, -0.42, 0.18), S(...Object.values(HL(R, -0.78, 0.06))), HL(R, -0.66, 0.0), HL(R, -0.44, 0.08)]);
  F.poly([HL(R, -0.42, 0.12), S(...Object.values(HL(R, -0.7, -0.22))), HL(R, -0.58, -0.22), HL(R, -0.42, 0.02)]);
  F.ellipse(HL(R, 0.3, 0.42), R.hd * 0.13, R.hd * 0.1, 0);
  // rolled sleeves bunched at the elbows (forearms bare)
  F.ellipse(R.elbF, 7, 6, 0); F.ellipse(R.elbB, 7, 6, 0);
  // leather heat apron, bib to the shin, hem fused with glass shards
  const hem = jag(v(0.2 * H, 0.17 * H), v(-0.17 * H, 0.18 * H), 11, 7, 5);
  F.fill([R.L(0.05, 0.3), R.L(0.115, 0.23), R.L(0.1, 0.1), R.L(0.12, 0.0), ...hem, R.L(-0.12, 0.0), R.L(-0.1, 0.08), R.L(-0.075, 0.2)], 0.6);
  // blowpipe with a glowing gather of glass on the end
  F.cap(pA, pB, 3.2, 2.6);
  F.ellipse(fwd(pA, pB, 6), 10, 8.5, -ang(sub(pB, pA)) + 90);
  F.fill([add(fwd(pA, pB, 6), v(-4, -6)), add(fwd(pA, pB, 6), v(4, -6)), add(fwd(pA, pB, 4), v(1, -18)), add(fwd(pA, pB, 4), v(-1, -18))]); // drip
  F.circle(add(fwd(pA, pB, 4), v(0, -21)), 1.8);
  F.cap(add(pA, v(-2, 0)), add(pA, v(-8, 1.5)), 4.4); // mouthpiece
} });

// ───────────────────────── BREAKER NINE 188 ─────────────────────────
def({ id: 'breaker_nine', name: 'Breaker Nine', H: 188, draw(F) {
  const H = 188;
  const R = rig({ H, heads: 8.2, build: { sh: 1.12, ch: 1.02, wa: 0.95, hp: 0.98, arm: 1.05, leg: 1.04, hands: 1.05 },
    hip: [0, 0.5], lean: 4, headLean: -2, ankleF: [32, 7], ankleB: [-28, 7], handF: [66, 108], handB: [-56, 104], elbF: -1, elbB: 1 });
  body(F, R, { handF: 'spread', handB: 'spread', handBopt: { mirror: true } });
  // hard hat: dome, full brim, ridge
  F.fill([HL(R, -0.46, 0.2), HL(R, -0.42, 0.45), HL(R, -0.18, 0.66), HL(R, 0.12, 0.68), HL(R, 0.36, 0.5), HL(R, 0.42, 0.3), HL(R, -0.3, 0.26)]);
  F.fill([HL(R, -0.6, 0.22), HL(R, 0.62, 0.3), HL(R, 0.6, 0.24), HL(R, -0.58, 0.16)]);
  F.line([HL(R, -0.05, 0.7), HL(R, 0.25, 0.62)], 2.2, true);
  // the rig's crossarm: a steel bar across the shoulders, wider than he is, an insulator string hanging from each end
  const ca0 = add(R.shB, v(-26, 9)), ca1 = add(R.shF, v(24, 9));
  F.cap(ca0, ca1, 5.5, 5.5);
  F.cap(lerp(ca0, ca1, 0.5), add(lerp(ca0, ca1, 0.5), v(0, 7)), 6, 4); // mast stub behind the neck
  for (const e of [add(ca0, v(3, 0)), add(ca1, v(-3, 0))]) {
    F.cap(e, add(e, v(0, -30)), 2.2);
    for (let i = 0; i < 4; i++) {
      const c = add(e, v(0, -6 - i * 6.5));
      F.fill([add(c, v(-6.5, -2.4)), add(c, v(-2.5, 1.8)), add(c, v(2.5, 1.8)), add(c, v(6.5, -2.4)), add(c, v(5, -3.4)), add(c, v(-5, -3.4))]);
    }
    F.ring(add(e, v(0, -34)), 2.4, 1.4);
  }
  // insulated rig: bulky jacket over the chest
  F.fill([R.L(0.12, 0.29), R.L(0.12, 0.12), R.L(0.1, 0.03), R.L(-0.1, 0.03), R.L(-0.11, 0.16), R.L(-0.11, 0.29)]);
  // lineman's rubber gauntlets: long flared cuffs
  for (const [e, w] of [[R.elbF, R.wrF], [R.elbB, R.wrB]]) {
    const d = norm(sub(w, e)), n = perp(d);
    const c0 = lerp(e, w, 0.3);
    F.fill([add(c0, mul(n, 9)), add(w, mul(n, 5)), add(w, mul(n, -5)), add(c0, mul(n, -9))]);
  }
  // tool belt with pouches
  F.fill([R.L(0.1, 0.06), R.L(0.105, 0.0), R.L(-0.105, 0.0), R.L(-0.1, 0.065)]);
  F.fill([R.L(-0.11, 0.02), R.L(-0.14, -0.06), R.L(-0.09, -0.08), R.L(-0.06, 0.0)]);
  F.fill([R.L(0.11, 0.02), R.L(0.13, -0.05), R.L(0.08, -0.07), R.L(0.06, 0.0)]);
  // climbing gaffs: strap and spike on the inside of each boot
  for (const an of [R.ankleF, R.ankleB]) {
    F.cap(add(an, v(0, 0)), add(an, v(0, 22)), 11, 10);
    F.poly([add(an, v(-1.5, 22)), add(an, v(1.5, 22)), add(an, v(2, -7)), S(an.x + 0.5, an.y - 10)]);
  }
  // charge: taut glowing lines from the fingertips down to small pylon stakes in the floor (no lightning bolts)
  for (const [w, px] of [[R.wrF, 84], [R.wrB, -74]]) {
    const st = v(px, 0);
    F.poly([v(px - 3, 0), v(px + 3, 0), v(px + 1.6, 20), S(px, 26), v(px - 1.6, 20)]);
    F.cap(v(px - 6, 16), v(px + 6, 16), 2); F.circle(v(px, 26), 2);
    const f = add(w, mul(norm(sub(w, px > 0 ? R.elbF : R.elbB)), 12));
    F.line([f, lerp(f, v(px, 26), 0.5), v(px, 26)], 0.9, true);
    F.line([add(f, v(0, -2)), add(lerp(f, v(px, 26), 0.45), v(px > 0 ? 3 : -3, 2)), v(px, 26)], 0.6, true);
  }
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
} });

// ───────────────────────── PAPER TIGER 168 ─────────────────────────
def({ id: 'paper_tiger', name: 'Paper Tiger', H: 168, draw(F) {
  const H = 168;
  const R = rig({ H, heads: 7.8, build: { sh: 0.96, ch: 0.92, wa: 0.86, hp: 0.98, arm: 0.9, leg: 1.0, bust: 0.4 },
    hip: [0, 0.525], lean: -3, headLean: 4, ankleF: [12, 6], ankleB: [-9, 6], handF: [30, 146], handB: [-4, 84], elbF: -1, elbB: -1 });
  body(F, R, { handF: 'open', handFopt: { rot: -30 }, handB: 'fist', footAngleF: 6 });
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
  // folded paper slip between the raised fingers, and two folded doubles drifting
  F.poly([fwd(R.elbF, R.wrF, 9), S(...Object.values(add(fwd(R.elbF, R.wrF, 9), v(9, 6)))), add(fwd(R.elbF, R.wrF, 9), v(11, -1))]);
  for (const [x, y, s] of [[44, 168, 1], [56, 150, 0.7]]) F.poly([v(x, y), S(x + 7 * s, y + 4 * s), v(x + 11 * s, y - 2 * s), S(x + 4 * s, y - 6 * s)]);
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
def({ id: 'ninefold', name: 'Ninefold', H: 185, draw(F) {
  const H = 185;
  const spec = { H, heads: 8, build: { sh: 1.0, ch: 0.96, wa: 0.95, hp: 0.95, arm: 0.95, leg: 1.02 }, hip: [0, 0.52], lean: 0, headLean: -2, ankleF: [17, 6], ankleB: [-12, 6], handF: [74, 152], handB: [-20, 96], elbF: -1, elbB: -1 };
  // the echo: nine beats behind, a step back, arm still rising
  F.groupStart(0.24);
  ninefoldBody(F, rig(Object.assign({}, spec, { hip: [-34, 0.52], ankleF: [-16, 6], ankleB: [-48, 6], handF: [10, 128], lean: 3 })));
  F.groupEnd();
  ninefoldBody(F, rig(spec));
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
} });

// ───────────────────────── SABLE CHOIR 180 ─────────────────────────
def({ id: 'sable_choir', name: 'Sable Choir', H: 180, draw(F) {
  const H = 180;
  const R = rig({ H, heads: 8, build: { sh: 1.0, ch: 1.08, wa: 0.88, hp: 1.1, arm: 1.0, leg: 1.0, bust: 1.0, neck: 1.0 },
    hip: [0, 0.53], lean: -4, headLean: -12, ankleF: [8, 6], ankleB: [-8, 6], handF: [58, 186], handB: [-58, 118], elbF: -1, elbB: 1 });
  body(F, R, { handF: 'open', handFopt: { rot: -10 }, handB: 'open', handBopt: { mirror: true }, skip: ['legs', 'feet'] });
  F.fill([HL(R, -0.41, 0.08), HL(R, -0.38, 0.33), HL(R, -0.2, 0.52), HL(R, 0.05, 0.57), HL(R, 0.26, 0.46), HL(R, 0.33, 0.33), HL(R, -0.2, 0.1)]);
  // organ-pipe collar: a rank of upright pipes rising behind the shoulders, graded, with mouths
  const pb = R.L(-0.03, 0.27);
  const rank = [[-28, 22], [-21, 34], [-14, 46], [-7, 56], [0, 50], [7, 38], [14, 26]];
  for (const [dx, h] of rank) {
    const x = pb.x + dx, y0 = pb.y + 2, y1 = pb.y + h, my = y0 + 6 + h * 0.12;
    F.holes([[v(x, y0 - 4), v(x + 2.4, y0), v(x + 2.4, y1), v(x + 3.0, y1), v(x + 3.0, y1 + 1.6), v(x - 3.0, y1 + 1.6), v(x - 3.0, y1), v(x - 2.4, y1), v(x - 2.4, y0)],
             [v(x - 1.4, my), v(x + 1.4, my), v(x + 1.4, my + 2.2), v(x, my + 3.6), v(x - 1.4, my + 2.2)]]);
  }
  F.poly([v(pb.x - 32, pb.y - 6), v(pb.x + 18, pb.y - 6), v(pb.x + 16, pb.y + 2), v(pb.x - 30, pb.y + 2)]);
  // ribbed bell skirt to the floor, hem scalloped between the ribs
  const w = R.L(0.08, 0.06), wb = R.L(-0.085, 0.06);
  const hem = scallop(v(66, 1), v(-64, 1), 7, 7);
  F.fill([R.L(0.1, 0.2), R.L(0.085, 0.1), w, v(30, 60), ...hem, v(-30, 60), wb, R.L(-0.08, 0.15)], 0.6);
  for (let i = 0; i <= 7; i++) { const t = i / 7; F.line([lerp(w, wb, t), lerp(v(68, 0), v(-66, 0), t)], 1.6); }
} });

// ───────────────────────── LEDGER 190 ─────────────────────────
def({ id: 'ledger', name: 'Ledger', H: 190, draw(F) {
  const H = 190;
  const cane0 = v(-30, 0), cane1 = v(-26, 94);
  const R = rig({ H, heads: 8.3, build: { sh: 0.92, ch: 0.95, wa: 1.08, hp: 0.95, arm: 0.88, leg: 0.94, neck: 0.9, legLen: 1.02 },
    hip: [0, 0.53], lean: 7, headLean: -2, ankleF: [15, 6], ankleB: [-14, 6], handF: [62, 118], handB: [cane1.x, cane1.y + 4], elbF: -1, elbB: -1 });
  body(F, R, { handF: 'open', handFopt: { rot: 8 }, handB: 'fist' });
  // silver hair swept straight back to the collar
  F.fill([HL(R, -0.52, -0.22), HL(R, -0.46, 0.25), HL(R, -0.26, 0.5), HL(R, 0.04, 0.56), HL(R, 0.28, 0.44), HL(R, 0.22, 0.34), HL(R, -0.2, 0.2), HL(R, -0.3, -0.2)]);
  // waistcoat over a slight paunch, tailcoat cut away at the front, two long tails behind
  F.fill([R.L(0.1, 0.28), R.L(0.1, 0.16), R.L(0.1, 0.08), R.L(0.085, 0.0), R.L(-0.02, -0.04), R.L(-0.1, -0.03)]);
  F.poly([R.L(-0.1, 0.29), R.L(-0.1, 0.12), R.L(-0.095, 0.0), S(...Object.values(R.L(-0.15, -0.3))), R.L(-0.11, -0.27), S(...Object.values(R.L(-0.08, -0.3))), R.L(-0.02, -0.02), R.L(0.02, 0.1), R.L(0.04, 0.3)]);
  // cane with a steel pen-nib head
  F.cap(cane0, cane1, 2.6, 2.6);
  F.poly([add(cane1, v(-4, 2)), add(cane1, v(4, 2)), add(cane1, v(5, 9)), S(cane1.x + 0.3, cane1.y + 22), add(cane1, v(-4.4, 9))]);
  // ink: two long wavering threads off the offered fingers, a drop on each; ink crawling up the legs; a pool at the feet
  const h = fwd(R.elbF, R.wrF, 9);
  for (const [dx, l, sd] of [[-1, 46, 3], [4, 28, 7]]) {
    seed = sd; const pts = []; for (let i = 0; i <= 6; i++) pts.push(add(h, v(dx + Math.sin(i * 1.3 + sd) * 1.8, -l * i / 6)));
    ribbon(F, pts, 2.2, 1.0); F.ellipse(add(pts[6], v(0, -2.4)), 1.7, 2.8, 0);
  }
  F.fill([v(-40, 1), v(-24, 3.5), v(0, 2.5), v(46, 3.5), v(78, 1.5), v(74, -0.5), v(-38, -0.5)]);
  for (const [x, h] of [[-6, 9], [10, 6], [24, 11]]) F.fill([v(x - 2.4, 2), v(x + 2.4, 2), v(x + 0.6, h), v(x - 0.4, h + 1.5)]);
} });

// ───────────────────────── TANGENT 170 ─────────────────────────
def({ id: 'tangent', name: 'Tangent', H: 170, draw(F) {
  const H = 170;
  const R = rig({ H, heads: 7.8, build: { sh: 1.0, ch: 0.94, wa: 0.9, hp: 1.0, arm: 0.95, leg: 1.0, bust: 0.4 },
    hip: [0, 0.515], lean: -2, headLean: -3, ankleF: [27, 6], ankleB: [-10, 6], handF: [74, 152], handB: [-12, 92], elbF: -1, elbB: 1 });
  body(F, R, { handF: 'fist', handB: 'fist', footAngleF: 10 });
  // structured hijab: one smooth line from crown to shoulders
  F.fill([HL(R, 0.3, 0.3), HL(R, 0.2, 0.47), HL(R, -0.05, 0.57), HL(R, -0.32, 0.48), HL(R, -0.46, 0.2), HL(R, -0.48, -0.15), R.L(-0.1, 0.29), R.L(0.0, 0.28), R.L(0.08, 0.3), HL(R, 0.22, -0.5), HL(R, 0.3, -0.35), HL(R, 0.33, -0.1), HL(R, 0.34, 0.12)]);
  // faceted white coat: hard angular shoulders, asymmetric hem, knee at the front to calf at the back
  F.poly([R.L(0.02, 0.31), S(...Object.values(R.L(0.15, 0.3))), R.L(0.13, 0.22), R.L(0.1, 0.1), R.L(0.11, 0.0), S(0.2 * H, 0.31 * H), S(0.04 * H, 0.27 * H), S(-0.08 * H, 0.17 * H), S(-0.2 * H, 0.15 * H), R.L(-0.12, 0.0), R.L(-0.1, 0.12), S(...Object.values(R.L(-0.16, 0.3))), R.L(-0.05, 0.32)]);
  F.cap(R.shF, R.elbF, 13, 11); F.cap(R.shB, R.elbB, 13, 11);
  // drawing pen in the raised hand, the line she draws
  const p0 = fwd(R.elbF, R.wrF, 4); const p1 = add(p0, v(10, 10));
  F.cap(p0, p1, 1.8, 1.0);
  // the doorway she is drawing in the air: a thin frame, one side still unfinished
  F.line([add(p1, v(0, -62)), add(p1, v(0, 0)), add(p1, v(34, 0)), add(p1, v(34, -86))], 1.3, false, 'butt');
  F.line([add(p1, v(4, -4)), add(p1, v(30, -4))], 0.6, false, 'butt');
  // the floating set square: right triangle with a triangular hole, behind the shoulder
  const c = R.L(-0.27, 0.42), a1 = -14 * D;
  const T = (x, y) => add(c, rotv(v(x, y), a1));
  F.holes([[T(0, 0), T(50, 0), T(0, 38)], [T(7, 6.5), T(30, 6.5), T(7, 23.5)]]);
} });

// ───────────────────────── CABER 215 ─────────────────────────
def({ id: 'caber', name: 'Caber', H: 215, draw(F) {
  const H = 215;
  const R = rig({ H, heads: 8.3, build: { sh: 1.34, ch: 1.36, wa: 1.36, hp: 1.22, arm: 1.38, leg: 1.3, neck: 1.55, hands: 1.25 },
    hip: [0, 0.5], lean: 2, headLean: -4, neckLen: 0.012, ankleF: [33, 8], ankleB: [-32, 8], handF: [44, 98], handB: [-56, 204], elbF: -1, elbB: 1 });
  body(F, R, { handF: 'fist', handB: 'fist', footScale: 1.05 });
  // bald head; big beard braided into one thick rope ending in a ring
  F.fill([HL(R, -0.12, -0.12), HL(R, 0.38, -0.14), HL(R, 0.56, -0.42), HL(R, 0.54, -0.82), HL(R, 0.3, -1.0), HL(R, 0.0, -0.84), HL(R, -0.2, -0.42)]);
  const b0 = HL(R, 0.32, -0.95);
  F.cap(b0, add(b0, v(3, -26)), 8, 5); F.ring(add(b0, v(3, -30)), 3.8, 2.2);
  // wooden brace on the raised right arm: oak staves with iron bands, past the fist
  for (const [a, b, w] of [[R.shB, R.elbB, 20], [R.elbB, fwd(R.elbB, R.wrB, 8), 18]]) {
    F.cap(a, b, w, w * 0.92);
    for (const t of [0.2, 0.55, 0.88]) { const c = lerp(a, b, t), d = norm(sub(b, a)), n = perp(d); F.poly([add(add(c, mul(d, -2.2)), mul(n, w / 2 + 2.5)), add(add(c, mul(d, 2.2)), mul(n, w / 2 + 2.5)), add(add(c, mul(d, 2.2)), mul(n, -w / 2 - 2.5)), add(add(c, mul(d, -2.2)), mul(n, -w / 2 - 2.5))]); }
  }
  F.circle(R.elbB, 11.5);
  // tartan sash across the chest, fringe at the hip
  F.cap(R.L(0.06, 0.3), R.L(-0.1, -0.02), 15, 15);
  seed = 2; for (let i = 0; i < 6; i++) { const p = R.L(-0.12 + i * 0.012, -0.04); F.line([p, add(p, v(-1 + rnd() * 2, -12 - rnd() * 6))], 1.3); }
  // heavy pleated kilt to the knee, hose, boots
  F.poly([R.L(0.11, 0.05), R.L(-0.11, 0.05), S(-0.17 * H, 0.27 * H), S(0.18 * H, 0.27 * H)]);
  F.cap(add(R.ankleF, v(0, 1)), add(R.ankleF, v(0, 20)), 15, 16); F.cap(add(R.ankleB, v(0, 1)), add(R.ankleB, v(0, 20)), 15, 16);
} });

// ───────────────────────── GLASSWING 160 ─────────────────────────
def({ id: 'glasswing', name: 'Glasswing', H: 160, draw(F) {
  const H = 160;
  const R = rig({ H, heads: 7.5, build: { sh: 0.95, ch: 0.92, wa: 0.88, hp: 0.98, arm: 0.9, leg: 0.95, bust: 0.4 },
    hip: [0, 0.56], lean: 12, headLean: -10, ankleF: [24, 36], ankleB: [-10, 10], kneeF: 1, handF: [52, 128], handB: [-46, 104], elbF: -1, elbB: 1 });
  // the wings first: leaded glass panes fanned behind her
  const m = R.L(-0.08, 0.26);
  const pane = (a, l, w, sd) => {
    const d = dir(a), n = perp(d);
    const P = (t, s) => add(m, add(mul(d, t * l), mul(n, s * w)));
    const outer = [P(0.06, 0.25), P(0.3, 0.5), P(0.85, 0.45), P(1, 0.1), P(0.95, -0.4), P(0.3, -0.42), P(0.06, -0.2)];
    const cells = [];
    const cut = [0.3, 0.52, 0.74, 0.92];
    for (let i = 0; i < cut.length - 1; i++) {
      const t0 = cut[i] + 0.025, t1 = cut[i + 1] - 0.025;
      cells.push([P(t0, 0.36), P(t1, 0.36), P(t1, 0.03), P(t0, 0.03)]);
      cells.push([P(t0, -0.03), P(t1, -0.03), P(t1, -0.32), P(t0, -0.32)]);
    }
    F.holes([outer, ...cells]);
  };
  pane(-34, 96, 24, 1); pane(-58, 84, 22, 2); pane(-96, 62, 18, 3); pane(-118, 50, 16, 4);
  F.circle(m, 5);
  body(F, R, { handF: 'open', handFopt: { rot: 5 }, handB: 'open', handBopt: { mirror: true }, footAngleB: 40, footAngleF: 30 });
  // short curls (bumpy crown) and goggles on the brow
  seed = 8;
  for (let i = 0; i < 11; i++) { const a = (-40 + i * 21) * D; F.circle(HL(R, -0.04 + Math.sin(a) * -0.38, 0.12 + Math.cos(a) * 0.4), R.hd * (0.12 + rnd() * 0.05)); }
  F.ellipse(HL(R, 0.28, 0.32), R.hd * 0.14, R.hd * 0.11, 0); F.ellipse(HL(R, 0.12, 0.43), R.hd * 0.13, R.hd * 0.1, 0);
  // flight suit: harness spine, slim legs
  F.cap(R.L(-0.02, 0.3), R.L(-0.06, 0.05), 6, 5);
} });

// ───────────────────────── VELVET HAMMER 172 ─────────────────────────
def({ id: 'velvet_hammer', name: 'Velvet Hammer', H: 172, draw(F) {
  const H = 172;
  const R = rig({ H, heads: 7.5, build: { sh: 1.1, ch: 1.06, wa: 1.08, hp: 1.06, arm: 1.12, leg: 1.06, neck: 1.25, bust: 0.6, hands: 1.0 },
    hip: [0, 0.49], lean: 8, headLean: 8, neckLen: 0.016, ankleF: [24, 6], ankleB: [-20, 8], handF: [40, 142], handB: [22, 136], elbF: -1, elbB: -1 });
  body(F, R, { handF: 'fist', handB: 'fist', footAngleB: 22, skip: ['handF', 'handB'] });
  // silver set curls: a rounded, voluminous crown
  seed = 5;
  for (let i = 0; i < 9; i++) { const a = (-70 + i * 22) * D; F.circle(HL(R, -0.06 + Math.sin(a) * -0.36, 0.16 + Math.cos(a) * 0.38), R.hd * (0.17 + rnd() * 0.04)); }
  F.fill([HL(R, -0.42, 0.0), HL(R, -0.42, 0.4), HL(R, 0.0, 0.62), HL(R, 0.3, 0.44), HL(R, 0.0, 0.2)]);
  // piston gloves: oversized gloves, twin pistons along the back of each forearm
  for (const [e, w] of [[R.elbB, R.wrB], [R.elbF, R.wrF]]) {
    const d = norm(sub(w, e)), n = perp(d);
    F.ellipse(fwd(e, w, 6), 10.5, 9.5, -ang(d) + 90);
    F.cap(add(lerp(e, w, 0.05), mul(n, -5.5)), add(lerp(e, w, 0.92), mul(n, -5.5)), 3.4, 3.4);
    F.cap(add(lerp(e, w, 0.15), mul(n, -9)), add(lerp(e, w, 0.8), mul(n, -9)), 2.6, 2.6);
    F.cap(lerp(e, w, 0.75), lerp(e, w, 1.0), 11, 12); // cuff
    F.circle(add(e, mul(n, -6)), 4.2);
  }
  // knee-length velvet robe: thick shawl collar, sleeves to the elbow, sash ends
  F.fill([R.L(-0.07, 0.34), R.L(0.04, 0.35), R.L(0.12, 0.29), R.L(0.12, 0.2), R.L(0.1, 0.1), R.L(0.11, 0.0), v(0.17 * H, 0.27 * H), v(0.0, 0.3 * H), v(-0.18 * H, 0.26 * H), R.L(-0.15, 0.0), R.L(-0.13, 0.15), R.L(-0.14, 0.3)]);
  F.cap(R.shF, lerp(R.shF, R.elbF, 0.85), 17, 17); F.cap(R.shB, lerp(R.shB, R.elbB, 0.85), 17, 17);
  F.line([R.L(-0.1, 0.07), R.L(-0.15, -0.06), R.L(-0.14, -0.14)], 3, true);
  F.line([R.L(-0.09, 0.07), R.L(-0.12, -0.1)], 3, true);
} });

// ───────────────────────── TREMOLO 177 ─────────────────────────
def({ id: 'tremolo', name: 'Tremolo', H: 177, draw(F) {
  const H = 177;
  const sx = 42;
  const R = rig({ H, heads: 7.8, build: { sh: 1.02, ch: 0.98, wa: 0.98, hp: 1.0, arm: 1.0, leg: 1.0 },
    hip: [-2, 0.515], lean: -3, headLean: 2, ankleF: [16, 7], ankleB: [-18, 7], handF: [sx - 2, 118], handB: [-14, 82], elbF: -1, elbB: -1 });
  body(F, R, { handF: 'fist', handB: 'fist', footScale: 1.08 });
  // knit cap, ear defenders on top of it
  F.fill([HL(R, -0.42, 0.1), HL(R, -0.4, 0.4), HL(R, -0.2, 0.6), HL(R, 0.08, 0.64), HL(R, 0.3, 0.48), HL(R, 0.36, 0.3), HL(R, 0, 0.25)]);
  F.ellipse(HL(R, -0.08, -0.02), R.hd * 0.21, R.hd * 0.26, 0);
  F.line([HL(R, -0.08, 0.2), HL(R, -0.16, 0.58), HL(R, 0.0, 0.72)], 2.8, true);
  // hi-vis vest bulk + harness gear loops
  F.fill([R.L(0.11, 0.28), R.L(0.112, 0.15), R.L(0.09, 0.02), R.L(-0.095, 0.02), R.L(-0.1, 0.18), R.L(-0.11, 0.28)]);
  for (const t of [-0.08, -0.03, 0.03]) F.ring(R.L(t, -0.025), 3.2, 1.4);
  F.ellipse(add(R.kneeF, v(3, 0)), 6.5, 8, 0); F.ellipse(add(R.kneeB, v(3, 0)), 6.5, 8, 0);
  // tuning-fork staff: handle, a round U yoke, two long parallel tines (no middle prong)
  const base = v(sx + 1, 2), yoke = v(sx, 142);
  F.cap(base, yoke, 4.2, 4.6);
  F.circle(add(yoke, v(0, -3)), 5.2);
  const u = []; for (let a = 180; a <= 360; a += 15) u.push(v(sx + Math.cos(a * D) * 8, 152 + Math.sin(a * D) * 8));
  F.line([v(sx - 8, 210), ...u, v(sx + 8, 210)], 4.2, false, 'butt');
  F.circle(v(sx, 92), 3.4);
  // sounding hammer in the back hand
  const hb = fwd(R.elbB, R.wrB, 6), hd = add(hb, v(4, -34));
  F.cap(hb, hd, 2.6, 2.6); F.cap(add(hd, v(-6, 0)), add(hd, v(8, -1)), 4.6, 3.4);
} });

// ───────────────────────── SVALLA 169 ─────────────────────────
def({ id: 'svalla', name: 'Svalla', H: 169, draw(F) {
  const H = 169;
  const R = rig({ H, heads: 7.5, build: { sh: 1.0, ch: 1.0, wa: 1.0, hp: 1.02, arm: 1.0, leg: 1.0, bust: 0.4 },
    hip: [0, 0.47], lean: 12, headLean: -10, ankleF: [33, 7], ankleB: [-31, 7], handF: [52, 92], handB: [-30, 76], elbF: -1, elbB: -1 });
  body(F, R, { handF: 'open', handB: 'fist', footScale: 1.15 });
  F.fill([HL(R, -0.42, 0.04), HL(R, -0.39, 0.32), HL(R, -0.2, 0.52), HL(R, 0.08, 0.55), HL(R, 0.29, 0.43), HL(R, 0.3, 0.32), HL(R, -0.2, 0.1)]);
  F.ellipse(HL(R, 0.22, 0.42), R.hd * 0.16, R.hd * 0.1, -R.headDir); // glacier goggles
  // thick rope braid swinging out behind, frosted, with a tie and a tuft
  const bp = []; for (let i = 0; i <= 10; i++) { const t = i / 10; bp.push(add(HL(R, -0.42, -0.02), v(-14 * t - 26 * t * t * t, -44 * t + 22 * t * t))); }
  ribbon(F, bp, 7.5, 4.2);
  for (let i = 1; i < 10; i += 1) { const n = perp(norm(sub(bp[i + 1], bp[i - 1]))); F.circle(add(bp[i], mul(n, i % 2 ? 2.6 : -2.6)), 2.4 - i * 0.1); }
  const be = bp[10]; F.cap(be, add(be, v(-3, -1)), 4.6); F.poly([add(be, v(-3, 2.5)), S(be.x - 11, be.y + 1), add(be, v(-9, -3)), S(be.x - 10, be.y - 6), add(be, v(-3, -2.5))]);
  // puffy quilted parka: scalloped outline, fur ruff, hood down
  const qp = [R.L(-0.03, 0.34), R.L(0.08, 0.34), R.L(0.15, 0.3), R.L(0.16, 0.2), R.L(0.15, 0.1), R.L(0.14, -0.04), R.L(-0.15, -0.05), R.L(-0.17, 0.08), R.L(-0.18, 0.2), R.L(-0.15, 0.32)];
  F.fill(qp);
  for (let i = 0; i < qp.length - 1; i++) { if (i === 5) continue; F.circle(lerp(qp[i], qp[i + 1], 0.5), 4.2); }
  seed = 3; for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; F.ellipse(add(add(R.neckBase, v(-2, 3)), v(Math.cos(a) * 10, Math.sin(a) * 6)), 3.2 + rnd(), 2, (a / D)); }
  F.ellipse(R.L(-0.14, 0.33), 11, 6, 25); // hood
  F.cap(R.shF, R.elbF, 18, 16); F.cap(R.elbF, lerp(R.elbF, R.wrF, 0.85), 16, 14);
  F.cap(R.shB, R.elbB, 18, 16); F.cap(R.elbB, lerp(R.elbB, R.wrB, 0.85), 16, 14);
  for (const [hp, kn, an] of [[R.hipF, R.kneeF, R.ankleF], [R.hipB, R.kneeB, R.ankleB]]) { F.cap(hp, kn, 22, 19); F.cap(kn, add(an, v(0, 8)), 19, 16); }
  // boots with crampon spikes
  for (const an of [R.ankleF, R.ankleB]) for (let i = -2; i <= 4; i++) F.poly([add(an, v(i * 4.4 - 1.5, -6.5)), add(an, v(i * 4.4 + 1.5, -6.5)), S(an.x + i * 4.4, an.y - 11)]);
  // ice axe: shaft, pick and adze
  const a0 = fwd(R.elbB, R.wrB, 4), a1 = add(a0, v(-14, -50));
  F.cap(add(a0, v(4, 12)), a1, 3, 2.6);
  F.poly([add(a0, v(3, 13)), S(a0.x + 22, a0.y + 2), add(a0, v(4, 17)), add(a0, v(-6, 17)), S(a0.x - 14, a0.y + 20), add(a0, v(-6, 13))]);
  // frost lifting off the open hand
  beads(F, add(R.wrF, v(14, 6)), 10, 6, 0, 6, 0.7, 1.4, -60, 120, 21);
} });

// ───────────────────────── MIRRORJACK 183 ─────────────────────────
def({ id: 'mirrorjack', name: 'Mirrorjack', H: 183, draw(F) {
  const H = 183;
  const R = rig({ H, heads: 8.2, build: { sh: 1.05, ch: 0.98, wa: 0.9, hp: 0.95, arm: 0.95, leg: 1.02 },
    hip: [-3, 0.525], lean: -4, headLean: 6, ankleF: [22, 6], ankleB: [-11, 6], handF: [40, 128], handB: [-12, 96], elbF: -1, elbB: -1 });
  body(F, R, { handF: 'open', handFopt: { rot: -55 }, handB: 'fist', footAngleF: -8 });
  // swept quiff
  F.fill([HL(R, -0.44, 0.02), HL(R, -0.42, 0.36), HL(R, -0.22, 0.6), HL(R, 0.14, 0.76), S(...Object.values(HL(R, 0.62, 0.74))), HL(R, 0.36, 0.5), HL(R, 0.3, 0.32), HL(R, -0.2, 0.1)]);
  // long coat of steel scales: scale epaulettes, flared skirt with a scalloped hem
  // open frock coat: cut away from the chest so the front leg shows, back skirt flaring, scalloped scale hem
  const hb0 = v(0.02 * H, 0.24 * H), hb1 = v(-0.22 * H, 0.21 * H);
  F.fill([R.L(-0.06, 0.32), R.L(0.12, 0.3), R.L(0.11, 0.18), R.L(0.09, 0.1), R.L(0.07, 0.03), R.L(0.0, -0.06), S(hb0.x, hb0.y), ...scallop(hb0, hb1, 6, -4.5).slice(1, -1), S(hb1.x, hb1.y), R.L(-0.12, 0.0), R.L(-0.09, 0.1), R.L(-0.115, 0.22), R.L(-0.1, 0.3)], 0.5);
  F.fill([R.L(0.11, 0.08), R.L(0.12, 0.0), S(...Object.values(R.L(0.11, -0.16))), R.L(0.06, -0.06), R.L(0.07, 0.06)]); // front coat point
  for (const sh of [R.shF, R.shB]) for (let i = 0; i < 3; i++) F.circle(add(sh, v(-4 + i * 4.5, 3 - i * 2.2)), 4.6);
  F.cap(R.shF, R.elbF, 12, 10); F.cap(R.shB, R.elbB, 12, 10);
  F.fill([add(R.elbF, v(-6, -3)), add(R.elbF, v(-10, -10)), add(R.elbF, v(-2, -6)), add(R.elbF, v(2, -2))]); // scale fin at the elbow
  F.fill([add(R.elbB, v(-6, 3)), add(R.elbB, v(-11, -4)), add(R.elbB, v(-2, -3)), add(R.elbB, v(1, 3))]);
  // the whole suit is scale: a fine serrated edge along the sleeves, legs and coat back
  const serr = (a, b, off, r, step) => { const d = norm(sub(b, a)), n = perp(d), L = len(sub(b, a)); for (let t = 0; t <= L; t += step) F.circle(add(add(a, mul(d, t)), mul(n, off)), r); };
  serr(R.shF, R.elbF, -5.5, 1.9, 3.6); serr(R.elbF, R.wrF, -4.2, 1.7, 3.4);
  serr(R.shB, R.elbB, 5.5, 1.9, 3.6); serr(R.elbB, R.wrB, 4.4, 1.7, 3.4);
  serr(R.L(-0.11, 0.28), R.L(-0.11, 0.02), 1.5, 2.1, 3.8);
  serr(R.kneeF, R.ankleF, 3.4, 1.5, 3.4); serr(R.kneeB, R.ankleB, -3.2, 1.5, 3.4);
  // upturned collar
  F.fill([R.L(-0.05, 0.3), R.L(-0.06, 0.37), R.L(-0.02, 0.38), R.L(0.03, 0.33)]);
  // a coin in the air above the open palm
  const c = add(fwd(R.elbF, R.wrF, 4), v(2, 22));
  F.ellipse(c, 2.6, 1.5, 20);
  F.line([add(c, v(-1, -4)), add(c, v(-1.5, -10))], 0.6);
} });

// ───────────────────────── TIN PROPHET 222 ─────────────────────────
def({ id: 'tin_prophet', name: 'Tin Prophet', H: 222, draw(F) {
  const H = 222;
  const R = rig({ H, heads: 9.5, build: { sh: 1.15, ch: 1.2, wa: 0.75, hp: 0.9, arm: 0.75, leg: 0.7, neck: 0.7, armLen: 1.12 },
    hip: [0, 0.515], lean: 0, headLean: 12, ankleF: [16, 10], ankleB: [-14, 10], handF: [48, 80], handB: [-48, 100], elbF: -1, elbB: 1 });
  // monstrance sunburst halo: a ring with long and short rays around the head
  const hc = add(R.headC, v(-2, 2));
  F.ring(hc, 20, 2.6);
  for (let i = 0; i < 24; i++) {
    const a = i * 15 * D, l = i % 2 ? 31 : 40, w = i % 2 ? 2.2 : 3.4;
    F.cap(add(hc, v(Math.cos(a) * 21, Math.sin(a) * 21)), add(hc, v(Math.cos(a) * l, Math.sin(a) * l)), w, 0.6);
  }
  body(F, R, { skip: ['legs', 'feet', 'handF', 'handB', 'head', 'torso'] });
  // small faceless bronze head on a thin neck
  F.fill([HL(R, -0.3, -0.3), HL(R, -0.36, 0.1), HL(R, -0.2, 0.42), HL(R, 0.05, 0.5), HL(R, 0.28, 0.32), HL(R, 0.34, 0.0), HL(R, 0.28, -0.32), HL(R, 0.0, -0.46)]);
  F.cap(R.neckBase, HL(R, 0, -0.4), 6, 5);
  // chest cast like a bell: broad flat shoulders, straight sides, the rose window a round boss
  F.poly([R.L(-0.03, 0.33), R.L(0.12, 0.31), R.L(0.13, 0.27), R.L(0.1, 0.12), R.L(-0.1, 0.12), R.L(-0.13, 0.27), R.L(-0.12, 0.31)]);
  F.circle(R.L(0.035, 0.22), 19);
  // segmented waist rings, pelvis plate
  for (const y of [0.1, 0.075, 0.05]) F.ellipse(R.L(0, y), 13, 2.8, 0);
  F.poly([R.L(0.08, 0.04), R.L(0.085, -0.03), R.L(-0.085, -0.03), R.L(-0.08, 0.04)]);
  // front and back tabard plates hanging to the knee
  F.poly([R.L(0.03, 0.0), R.L(0.1, 0.0), S(...Object.values(R.L(0.12, -0.23))), R.L(0.07, -0.26), S(...Object.values(R.L(0.03, -0.23)))]);
  F.poly([R.L(-0.03, 0.0), R.L(-0.1, 0.0), S(...Object.values(R.L(-0.13, -0.21))), R.L(-0.08, -0.24), S(...Object.values(R.L(-0.04, -0.21)))]);
  // spindly jointed legs, disc knees, plinth feet
  for (const [hp, kn, an] of [[R.hipF, R.kneeF, R.ankleF], [R.hipB, R.kneeB, R.ankleB]]) {
    F.cap(hp, kn, 9, 7.5); F.cap(kn, an, 7.5, 6); F.circle(kn, 6.2); F.circle(an, 4.5);
    F.poly([add(an, v(-7, -3)), add(an, v(12, -3)), add(an, v(14, -10)), add(an, v(-9, -10))]);
  }
  // left arm: long, thin, too many finger joints
  const d = norm(sub(R.wrF, R.elbF)), dd = ang(d);
  for (let k = 0; k < 4; k++) {
    let p = add(R.wrF, mul(perp(d), (k - 1.5) * 2.4)), a = dd + (k - 1.5) * 6;
    for (let jx = 0; jx < 3; jx++) { const q = add(p, mul(dir(a), 7.5 - jx)); F.cap(p, q, 1.9, 1.5); F.circle(q, 1.4); p = q; a += 14; }
  }
  F.circle(R.wrF, 3.2);
  // right arm: a heavy bell for a fist
  const bw = fwd(R.elbB, R.wrB, 2), bd = norm(sub(R.wrB, R.elbB)), bn = perp(bd);
  F.fill([add(bw, mul(bn, 4)), add(add(bw, mul(bd, 10)), mul(bn, 8)), add(add(bw, mul(bd, 22)), mul(bn, 15)), add(add(bw, mul(bd, 25)), mul(bn, 13)), add(add(bw, mul(bd, 25)), mul(bn, -13)), add(add(bw, mul(bd, 22)), mul(bn, -15)), add(add(bw, mul(bd, 10)), mul(bn, -8)), add(bw, mul(bn, -4))]);
  F.circle(add(bw, mul(bd, 27)), 3.2);
  F.circle(R.elbB, 4.5); F.circle(R.elbF, 3.6); F.circle(R.shF, 7); F.circle(R.shB, 7);
} });

// ───────────────────────── OSSUARY 163 ─────────────────────────
def({ id: 'ossuary', name: 'Ossuary', H: 163, draw(F) {
  const H = 163;
  const px = 84; // puppet centre
  const R = rig({ H, heads: 7, build: { sh: 0.9, ch: 0.95, wa: 1.0, hp: 1.0, arm: 0.85, leg: 0.95, neck: 0.9, bust: 0.5 },
    hip: [0, 0.48], lean: 20, headLean: 6, ankleF: [12, 6], ankleB: [-12, 6], handF: [50, 176], handB: [-14, 94], elbF: -1, elbB: -1 });
  // veil falling from the crown down her back to mid-thigh
  F.fill([HL(R, -0.1, 0.5), HL(R, -0.52, 0.3), R.L(-0.15, 0.28), R.L(-0.17, 0.1), S(...Object.values(R.L(-0.16, -0.14))), R.L(-0.1, -0.1), S(...Object.values(R.L(-0.06, -0.15))), R.L(-0.05, 0.1), R.L(-0.03, 0.25), HL(R, 0.1, 0.3)], 0.7);
  // long skirt to the floor
  F.poly([R.L(0.09, 0.03), v(0.1 * H, 0), v(-0.11 * H, 0), R.L(-0.1, 0.0)]);
  body(F, R, { handF: 'fist', handB: 'fist' });
  // the stiff arched hood: a curved brim standing over and ahead of her face
  // tall comb under the veil: a fan-shaped crest with a lace-scalloped edge rising off the crown
  const cb = HL(R, -0.1, 0.36);
  const crest = [add(cb, mul(dir(-90), 11))];
  for (let k = 0; k <= 20; k++) { const a = -64 + k * (128 / 20); const r = (k % 2 ? 20.6 : 21.6) * (1 - 0.18 * Math.abs(a) / 64); crest.push(add(cb, mul(dir(a), r))); }
  crest.push(add(cb, mul(dir(90), 11)));
  F.poly(crest);
  // veil front edge framing the face, down to the shoulder
  F.fill([add(cb, mul(dir(R.headDir + 78), 19)), HL(R, 0.34, 0.3), HL(R, 0.12, -0.3), R.L(0.06, 0.3), R.L(-0.04, 0.32), HL(R, -0.3, 0.2)]);
  // marionette control held high: a cross of two bars
  const cw = fwd(R.elbF, R.wrF, 5);
  F.cap(add(cw, v(-3, 0)), add(cw, v(28, -4)), 2.6); F.cap(add(cw, v(14, 9)), add(cw, v(14, -11)), 2.4);
  // reliquary lantern swinging from the low hand: little chapel with a spire and two flames
  const lw = fwd(R.elbB, R.wrB, 4);
  F.line([lw, add(lw, v(1, -10))], 1.2);
  const rq = add(lw, v(1, -11));
  F.poly([add(rq, v(-6.5, 0)), S(rq.x, rq.y + 9), add(rq, v(6.5, 0)), add(rq, v(6.5, -15)), add(rq, v(-6.5, -15))]);
  F.cap(add(rq, v(0, 8)), add(rq, v(0, 14)), 1.4, 0.4);
  for (const dx of [-3.5, 3.5]) F.fill([add(rq, v(dx - 1.2, -15)), add(rq, v(dx + 1.2, -15)), add(rq, v(dx, -20))]);
  // the puppet: a drowned saint of driftwood, hanging limp, feet off the floor, three candles on its head
  const pr = rig({ H: 176, heads: 7.8, build: { sh: 0.9, ch: 0.75, wa: 0.65, hp: 0.75, arm: 0.55, leg: 0.6, neck: 0.6 },
    hip: [px, 0.55], lean: 8, headLean: 40, ankleF: [px + 6, 14], ankleB: [px - 4, 12], handF: [px + 18, 86], handB: [px - 12, 88], elbF: -1, elbB: 1, kneeF: 1, kneeB: 1 });
  body(F, pr, { handF: 'claw', handB: 'claw', handBopt: { mirror: true }, footAngleF: 50, footAngleB: 55, footScale: 0.85, head: { scale: 0.95 }, skip: ['torso'] });
  for (const j of [pr.elbF, pr.elbB, pr.kneeF, pr.kneeB, pr.shF, pr.shB]) F.circle(j, 3.6);
  // ribcage cage for a chest: hoops with gaps
  const cc = pr.L(0, 0.19);
  F.holes([[...Array(16)].map((_, k) => add(cc, v(Math.cos(k / 16 * 2 * Math.PI) * 15, Math.sin(k / 16 * 2 * Math.PI) * 22))), ...[-8, 0, 8].map((dx) => [add(cc, v(dx - 2, -15)), add(cc, v(dx + 2, -15)), add(cc, v(dx + 2, 15)), add(cc, v(dx - 2, 15))])], true);
  F.cap(pr.L(0, 0.05), pr.L(0, -0.05), 8, 6);
  // ragged robe hanging from the hips in strips
  const hem = jag(v(px + 24, 48), v(px - 22, 46), 12, 14, 17);
  F.fill([pr.L(0.08, 0.04), pr.L(0.1, -0.05), ...hem, pr.L(-0.1, -0.05), pr.L(-0.08, 0.04)], 0.6);
  for (const [dx, h] of [[-0.3, 9], [0.0, 13], [0.28, 7]]) { const b = HL(pr, dx, 0.3); F.cap(b, add(b, v(0, h)), 3.4, 3.2); F.fill([add(b, v(-1.4, h + 1.8)), add(b, v(1.4, h + 1.8)), add(b, v(0, h + 7.5))]); }
  // strings from the control to the puppet's head and wrists
  const ctl = [add(cw, v(26, -4)), add(cw, v(14, 9)), add(cw, v(14, -11)), add(cw, v(0, 0))];
  F.line([ctl[0], HL(pr, -0.2, 0.3)], 0.45); F.line([ctl[1], pr.wrF], 0.45); F.line([ctl[2], pr.wrB], 0.45); F.line([ctl[3], pr.kneeF], 0.4);
} });

// ───────────────────────── REDLINE 166 ─────────────────────────
def({ id: 'redline', name: 'Redline', H: 166, draw(F) {
  const H = 166;
  const R = rig({ H, heads: 7.6, build: { sh: 1.0, ch: 0.95, wa: 0.88, hp: 1.0, arm: 0.95, leg: 1.02, bust: 0.4 },
    hip: [-4, 0.43], lean: 32, headLean: -26, ankleF: [32, 8], ankleB: [-34, 8], handF: [56, 74], handB: [-24, 78], elbF: -1, elbB: -1 });
  body(F, R, { handF: 'open', handFopt: { rot: 20 }, handB: 'fist', footAngleB: 34, footScale: 1.05 });
  // short ponytail whipping back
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
  // heat: three soft rising blobs above the stacks
  for (const [x, y, r] of [[-26, 166, 1.8], [-22, 174, 1.3], [-32, 162, 1.2]]) F.circle(v(x + R.L(0, 0).x * 0, y), r);
  // knee sliders and toe sliders
  F.ellipse(add(R.kneeF, v(5, -1)), 4.5, 7.5, -30); F.ellipse(add(R.kneeB, v(4, -2)), 4, 6.5, -10);
} });

// ───────────────────────── BRAMBLE & BURR 140 ─────────────────────────
def({ id: 'bramble_and_burr', name: 'Bramble & Burr', H: 140, draw(F) {
  const H = 140;
  const hx = 74; // hound origin
  const R = rig({ H, heads: 6.4, build: { sh: 0.9, ch: 0.92, wa: 0.98, hp: 0.92, arm: 0.95, leg: 1.0, hands: 1.0 },
    hip: [0, 0.505], lean: 3, headLean: -6, ankleF: [11, 6], ankleB: [-11, 6], handF: [hx - 34, 84], handB: [-12, 66], elbF: -1, elbB: -1 });
  // small runaway pack: bedroll on top, tin mug, pan
  const pb = R.L(-0.16, 0.08), pt = R.L(-0.15, 0.34);
  F.fill([add(pb, v(-10, 0)), add(pb, v(8, -2)), add(pt, v(9, 0)), add(pt, v(-10, 2))]);
  F.cap(add(pt, v(-18, 6)), add(pt, v(10, 7)), 10, 10);
  F.ring(add(pb, v(-13, 12)), 3, 1.4);
  F.line([add(pb, v(-8, 22)), add(pb, v(-17, 30))], 1.6); F.circle(add(pb, v(-21, 33)), 5);
  body(F, R, { handF: 'open', handB: 'fist', footScale: 1.2 });
  // two big hair puffs
  for (const [cx, cy, r] of [[-0.48, 0.3, 0.3], [-0.05, 0.6, 0.27]]) { seed = 31; for (let k = 0; k < 9; k++) { const a = k / 9 * 2 * Math.PI; F.circle(HL(R, cx + Math.cos(a) * r * 0.62, cy + Math.sin(a) * r * 0.62), R.hd * r * 0.5 * (0.8 + rnd() * 0.4)); } F.circle(HL(R, cx, cy), R.hd * r * 0.8); }
  F.fill([HL(R, -0.42, 0.0), HL(R, -0.38, 0.3), HL(R, -0.1, 0.52), HL(R, 0.25, 0.45), HL(R, 0.32, 0.3), HL(R, -0.2, 0.0)]);
  // oversized patchwork raincoat to the knee, patches stepping the hem, long sleeves
  F.fill([R.L(-0.05, 0.33), R.L(0.12, 0.29), R.L(0.13, 0.15), R.L(0.12, 0.0), S(0.2 * H, 0.21 * H), S(0.12 * H, 0.21 * H), S(0.11 * H, 0.18 * H), S(-0.05 * H, 0.18 * H), S(-0.06 * H, 0.2 * H), S(-0.19 * H, 0.2 * H), R.L(-0.14, 0.05), R.L(-0.15, 0.22), R.L(-0.13, 0.31)]);
  F.ellipse(R.L(-0.09, 0.32), 10, 6.5, 20); // hood down
  F.cap(R.shF, R.elbF, 13, 12); F.cap(R.elbF, lerp(R.elbF, R.wrF, 0.82), 12, 13.5);
  F.cap(R.shB, R.elbB, 13, 12); F.cap(R.elbB, lerp(R.elbB, R.wrB, 0.85), 12, 13.5);
  F.cap(R.ankleF, add(R.ankleF, v(0.5, 22)), 12.5, 13.5); F.cap(R.ankleB, add(R.ankleB, v(-0.5, 22)), 12.5, 13.5);
  // ───── Burr, the hound of bicycle parts ─────
  const o = (x, y) => v(hx + x, y);
  const sh = o(26, 80), hp = o(-38, 72), bb = o(-8, 42);
  F.line([sh, hp], 6); F.line([sh, bb, hp], 4.2);
  const wc = o(14, 56); F.ring(wc, 21, 2.8);
  for (let i = 0; i < 12; i++) { const a = i * 30 * D; F.line([wc, add(wc, v(Math.cos(a) * 20, Math.sin(a) * 20))], 0.8); }
  F.circle(wc, 3.6); F.circle(bb, 5.5);
  // front legs: fork blades
  F.line([o(26, 78), o(34, 42), o(36, 6)], 3.8); F.line([o(20, 76), o(22, 42), o(22, 6)], 3.6);
  F.fill([o(31, 0), o(44, 0), o(44, 4), o(32, 6)]); F.fill([o(17, 0), o(30, 0), o(30, 4), o(18, 6)]);
  // hind legs: crank arms with a hock
  F.line([o(-36, 70), o(-30, 42), o(-46, 22), o(-42, 4)], 4.4); F.line([o(-32, 70), o(-20, 42), o(-32, 22), o(-28, 4)], 3.8);
  F.fill([o(-47, 0), o(-34, 0), o(-34, 4), o(-46, 6)]); F.fill([o(-33, 0), o(-20, 0), o(-20, 4), o(-32, 6)]);
  // neck, head: saddle skull, long snout, headlamp nose, drop-handlebar ears pricked back
  F.line([o(24, 80), o(36, 92), o(46, 100)], 7.5);
  F.fill([o(40, 100), o(44, 110), o(54, 113), o(64, 108), o(80, 102), o(88, 99), o(86, 94), o(70, 92), o(56, 90), o(46, 92)]);
  F.fill([o(58, 91), o(78, 92), o(74, 86), o(62, 86)]); // jaw: a brake lever
  F.circle(o(89, 98), 4.2);
  F.line([o(46, 108), o(40, 120), o(53, 112)], 2.8); F.line([o(52, 110), o(50, 122), o(60, 111)], 2.6);
  // tail: chain arc with a sprocket
  F.line([hp, o(-54, 86), o(-62, 102)], 2.4, true);
  const sp = o(-64, 106); F.circle(sp, 4.5);
  for (let i = 0; i < 10; i++) { const a = i * 36 * D; F.circle(add(sp, v(Math.cos(a) * 5.2, Math.sin(a) * 5.2)), 1.1); }
  F.circle(o(34, 70), 3.2); // bell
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
