// Turnaround outlines (front, side, back) for the modelers. Neutral A-pose at true height.
// Units cm, y up, origin between the feet.
//   FRONT: the fighter faces us, so their RIGHT is on our LEFT (negative x).
//   SIDE:  facing right, so we see their RIGHT side (the near arm is their right arm).
//   BACK:  their right is on our right.
// Layers: F = body (solid), N = costume and props on top (solid, with a paper-coloured edge so
// pieces read against the body), X = grey seams, straps, openings and small details.
// Build numbers come from each sheet's JSON (docs/art/fighters/<id>.md), so a turnaround and its sheet agree.
// usage: node docs/art/src/turnaround.mjs [id,id,...]   -> docs/art/turnarounds/<id>.svg
// Owner: art.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Fig, v, add, sub, mul, lerp, norm, perp, D, S } from './kit.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const art = path.resolve(here, '..');

function sheetJSON(id) {
  const s = fs.readFileSync(path.join(art, 'fighters', id + '.md'), 'utf8');
  return JSON.parse(s.match(/```json\n([\s\S]*?)\n```/)[1]);
}
function buildOf(j, extra = {}) {
  const b = j.build || {};
  return Object.assign({ sh: b.shoulders ?? 1, ch: b.chest ?? 1, wa: b.waist ?? 1, hp: b.hips ?? 1, arm: b.arms ?? 1, leg: b.legs ?? 1, neck: b.neck ?? 1, hands: b.hands ?? 1, heads: b.heads ?? 7.8, bust: 0, armR: 1 }, extra);
}

// ───────── small geometry helpers ─────────
const interp = (tbl, y) => { // tbl: [[y, ...vals]] sorted by y descending; returns vals at y
  if (y >= tbl[0][0]) return tbl[0].slice(1);
  for (let i = 1; i < tbl.length; i++) if (y >= tbl[i][0]) { const a = tbl[i - 1], b = tbl[i], t = (a[0] - y) / (a[0] - b[0]); return a.slice(1).map((x, k) => x + (b[k + 1] - x) * t); }
  return tbl[tbl.length - 1].slice(1);
};
const circ = (c, r, n = 28) => [...Array(n)].map((_, i) => v(c.x + Math.cos((i / n) * 2 * Math.PI) * r, c.y + Math.sin((i / n) * 2 * Math.PI) * r));
const ell = (c, rx, ry, n = 28) => [...Array(n)].map((_, i) => v(c.x + Math.cos((i / n) * 2 * Math.PI) * rx, c.y + Math.sin((i / n) * 2 * Math.PI) * ry));
const box = (a, b, w) => { const d = norm(sub(b, a)), n = mul(perp(d), w / 2); return [add(a, n), add(b, n), sub(b, n), sub(a, n)]; };
const ribbon = (pts, w) => { // polygon of a polyline with width w
  const L = [], R = [];
  for (let i = 0; i < pts.length; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; const n = mul(perp(norm(sub(b, a))), w / 2); L.push(add(pts[i], n)); R.push(sub(pts[i], n)); }
  return [...L, ...R.reverse()];
};
const annulus = (F, c, r, w) => F.holes([circ(c, r + w / 2), circ(c, r - w / 2)], true);
const jag = (a, b, n, depth) => { const out = []; for (let i = 1; i < n; i++) { const p = lerp(a, b, i / n); out.push(S(p.x, p.y - (i % 2 ? depth : 0))); } return out; };
const mirror = (pts) => pts.map((p) => (p.sharp ? S(-p.x, p.y) : v(-p.x, p.y)));
let _s = 1; const seed = (n) => { _s = n; }; const rnd = () => { _s = (_s * 16807) % 2147483647; return _s / 2147483647; };

// ───────── FRONT / BACK mannequin ─────────
export function frontRig(b, H, o = {}) {
  const hh = H / b.heads, R = { H, hh, b, view: 'front' };
  R.headC = v(0, H - hh * 0.5); R.hw = hh * 0.37; R.chin = H - hh;
  R.nw = 0.031 * H * b.neck; R.neckY = H - hh * 1.22;
  R.yS = H - hh * 1.5; R.sw = 0.118 * H * b.sh; R.cw = 0.088 * H * b.ch; R.chestY = R.yS - hh * 0.55;
  R.wa = 0.07 * H * b.wa; R.yW = 0.615 * H; R.hp = 0.093 * H * b.hp; R.yH = 0.52 * H; R.yC = 0.47 * H;
  R.kneeY = 0.285 * H; R.ankY = 0.045 * H;
  const st = o.stance || 1;
  for (const sd of [-1, 1]) {
    const k = sd < 0 ? 'R' : 'L'; // keys are FRONT-view sides: R = our left (−x)
    R['hip' + k] = v(sd * R.hp * 0.5, R.yC + 0.03 * H);
    R['knee' + k] = v(sd * R.hp * 0.46 * st, R.kneeY);
    R['ankle' + k] = v(sd * R.hp * 0.44 * st, R.ankY);
    const sh = v(sd * (R.sw - 0.028 * H * b.arm), R.yS), a = (o.armSpread || 11) * D;
    const el = add(sh, v(sd * Math.sin(a) * 0.186 * H, -Math.cos(a) * 0.186 * H)), a2 = a + 4 * D;
    R['sh' + k] = sh; R['elb' + k] = el; R['wr' + k] = add(el, v(sd * Math.sin(a2) * 0.146 * H, -Math.cos(a2) * 0.146 * H));
  }
  const kOut = R.kneeL.x + 0.03 * H * b.leg, aOut = R.ankleL.x + 0.018 * H * b.leg;
  R.tbl = [[R.chin, R.nw], [R.neckY, R.nw], [R.yS + 0.018 * H, R.sw - 0.03 * H], [R.yS - 0.012 * H, R.sw], [R.yS - 0.075 * H, R.cw], [R.chestY, R.cw * 0.98], [R.yW, R.wa], [R.yH, R.hp], [R.yC, R.hp * 0.97], [R.kneeY, kOut], [R.ankY, aOut], [0, aOut + 0.006 * H]];
  R.hwAt = (y) => interp(R.tbl, y)[0];
  R.inTbl = [[R.yC, 0], [R.kneeY, R.kneeL.x - 0.03 * H * b.leg], [R.ankY, R.ankleL.x - 0.018 * H * b.leg]];
  R.innerAt = (y) => interp(R.inTbl, y)[0];
  R.armW = (k) => b.arm * (k === 'R' ? b.armR : 1);
  return R;
}
// point along an arm: t 0 shoulder, 1 elbow, 2 wrist, >2 into the hand
export function armPt(R, k, t) {
  const sh = R['sh' + k], el = R['elb' + k], wr = R['wr' + k];
  if (t <= 1) return lerp(sh, el, t);
  if (t <= 2) return lerp(el, wr, t - 1);
  return add(wr, mul(norm(sub(wr, el)), (t - 2) * 0.085 * R.H * R.b.hands));
}
// sleeve / limb cover from t0 to t1 with widths w0 -> w1 (split at the elbow)
export function sleeve(F, R, k, t0, t1, w0, w1) {
  const W = (t) => w0 + ((w1 - w0) * (t - t0)) / (t1 - t0 || 1);
  const cuts = [t0, ...[1, 2].filter((c) => c > t0 && c < t1), t1];
  for (let i = 0; i < cuts.length - 1; i++) F.cap(armPt(R, k, cuts[i]), armPt(R, k, cuts[i + 1]), W(cuts[i]), W(cuts[i + 1]));
}
export function frontBody(F, R) {
  const { H, b } = R;
  for (const k of ['R', 'L']) {
    const hp = R['hip' + k], kn = R['knee' + k], an = R['ankle' + k], lw = b.leg;
    F.cap(hp, kn, 0.1 * H * lw, 0.06 * H * lw); F.cap(kn, lerp(kn, an, 0.35), 0.06 * H * lw, 0.066 * H * lw); F.cap(lerp(kn, an, 0.35), an, 0.066 * H * lw, 0.036 * H * lw);
    const sd = k === 'R' ? -1 : 1; // feet seen from the front: a short rounded block
    F.fill([add(an, v(-0.024 * H, 0.014 * H)), add(an, v(0.024 * H, 0.014 * H)), add(an, v(0.03 * H + sd * 0.004 * H, -0.04 * H)), add(an, v(0.0, -0.045 * H)), add(an, v(-0.03 * H + sd * 0.004 * H, -0.04 * H))], 0.7);
  }
  const T = [v(-R.nw, R.neckY + 1), v(-(R.sw - 0.03 * H), R.yS + 0.018 * H), v(-R.sw, R.yS - 0.012 * H), v(-R.cw, R.yS - 0.075 * H), v(-R.cw * 0.98, R.chestY), v(-R.wa, R.yW), v(-R.hp, R.yH), v(-R.hp * 0.96, R.yC + 0.02 * H), v(0, R.yC)];
  F.fill([...T, ...mirror(T).reverse().slice(1)], 0.6);
  F.cap(v(0, R.neckY - 2), v(0, R.chin + 2), R.nw * 2, R.nw * 1.9);
  F.fill(ell(R.headC, R.hw, R.hh * 0.5)); F.fill(ell(add(R.headC, v(-R.hw, -R.hh * 0.06)), R.hh * 0.05, R.hh * 0.1)); F.fill(ell(add(R.headC, v(R.hw, -R.hh * 0.06)), R.hh * 0.05, R.hh * 0.1));
  for (const k of ['R', 'L']) { const aw = R.armW(k); sleeve(F, R, k, 0, 1, 0.056 * H * aw, 0.042 * H * aw); sleeve(F, R, k, 1, 2, 0.046 * H * aw, 0.03 * H * aw); handF(F, R, k); }
}
export const handF = (F, R, k, grow = 0) => F.cap(armPt(R, k, 2), armPt(R, k, 2.95), 0.04 * R.H * R.b.hands + grow, 0.032 * R.H * R.b.hands + grow);
// a cover that follows one leg (boot shafts, hose, spats) from yTop down to yBot, padded out by pad
export function legWrapF(R, k, yTop, yBot, pad) {
  const { H, b } = R, hp = R['hip' + k], kn = R['knee' + k], an = R['ankle' + k], lw = b.leg;
  const cx = (y) => (y >= kn.y ? lerp(kn, hp, (y - kn.y) / (hp.y - kn.y)).x : lerp(an, kn, (y - an.y) / (kn.y - an.y)).x);
  const hw = (y) => interp([[hp.y, 0.05 * H * lw], [kn.y, 0.03 * H * lw], [kn.y - 0.35 * (kn.y - an.y), 0.033 * H * lw], [an.y, 0.018 * H * lw]], y)[0] + pad;
  const L = [], Rr = []; for (let i = 0; i <= 8; i++) { const y = yTop + ((yBot - yTop) * i) / 8; L.push(v(cx(y) - hw(y), y)); Rr.push(v(cx(y) + hw(y), y)); }
  return [...Rr, ...L.reverse()];
}
const outline = (X, pts, w = 0.6) => X.line([...pts, pts[0]], w);
// garment around the torso (and legs, as one skirt/coat) in front view
export function wrapF(R, o) {
  const n = o.n || 16, right = [];
  if (o.collar) right.push(v(o.collar[0], o.collar[1]));
  for (let i = 0; i <= n; i++) { const t = i / n, y = o.y0 + (o.y1 - o.y0) * t; right.push(v(R.hwAt(y) + (o.padFn ? o.padFn(y) : o.pad) + (o.flare || 0) * t * t, y)); }
  const hem = o.hem ? o.hem(right[right.length - 1]) : [];
  return [...right, ...hem, ...mirror(right).reverse()];
}
// trousers in front view: two legs joined at the crotch
export function trousersF(R, o) {
  const P = (y) => interp([[o.y0, o.pads[0]], [R.yC, o.pads[0]], [R.kneeY, o.pads[1]], [o.hemY, o.pads[2]]], y)[0], n = 14;
  const outer = [...Array(n + 1)].map((_, i) => { const y = o.y0 + ((o.hemY - o.y0) * i) / n; return v(R.hwAt(y) + P(y), y); });
  const inner = [...Array(n + 1)].map((_, i) => { const y = o.hemY + ((R.yC - 1 - o.hemY) * i) / n; return v(Math.max(0.6, R.innerAt(y) - P(y)), y); });
  const right = [...outer, ...inner];
  return [...right, ...mirror(right).reverse()];
}
const shoeF = (F, R, k, w, h) => { const a = R['ankle' + k]; F.fill([v(a.x - w * 0.42, h), v(a.x + w * 0.42, h), v(a.x + w * 0.52, h * 0.35), v(a.x + w * 0.5, 0), v(a.x - w * 0.5, 0), v(a.x - w * 0.52, h * 0.35)], 0.6); };

// ───────── SIDE mannequin (facing right) ─────────
export function sideRig(b, H, o = {}) {
  const R = frontRig(b, H, o); R.view = 'side';
  R.headC = v(0.006 * H, H - R.hh * 0.5);
  R.stbl = [
    [R.neckY, 0.03 * H * b.neck, -0.034 * H * b.neck],
    [R.yS + 0.006 * H, 0.045 * H * b.ch, -0.05 * H * b.sh],
    [R.yS - 0.03 * H, 0.064 * H * b.ch, -0.062 * H * b.sh],
    [R.chestY, (0.07 + 0.016 * b.bust) * H * b.ch, -0.058 * H * b.ch],
    [R.chestY - 0.06 * H, 0.058 * H * b.wa, -0.05 * H * b.wa],
    [R.yW, 0.055 * H * b.wa, -0.045 * H * b.wa],
    [R.yH, 0.058 * H * b.hp, -0.068 * H * b.hp],
    [R.yC, 0.052 * H * b.leg, -0.064 * H * b.hp],
    [0.4 * H, 0.05 * H * b.leg, -0.048 * H * b.leg],
    [R.kneeY + 0.01 * H, 0.036 * H * b.leg, -0.032 * H * b.leg],
    [0.22 * H, 0.032 * H * b.leg, -0.045 * H * b.leg],
    [0.12 * H, 0.024 * H * b.leg, -0.028 * H * b.leg],
    [R.ankY + 0.01 * H, 0.02 * H, -0.022 * H],
  ];
  R.fr = (y) => interp(R.stbl, y)[0]; R.bk = (y) => interp(R.stbl, y)[1];
  R.shN = v(-0.004 * H, R.yS - 0.022 * H); R.elbN = add(R.shN, v(-0.012 * H, -0.186 * H)); R.wrN = add(R.elbN, v(0.022 * H, -0.145 * H));
  R.armW = () => b.arm * b.armR;
  R.hd = (x, y) => add(R.headC, v(x * R.hh, y * R.hh)); // head-local point in head heights
  return R;
}
export function sideBody(F, R, o = {}) {
  const H = R.H, fs = o.footScale || 1;
  const front = R.stbl.map(([y, f]) => v(f, y)), back = R.stbl.map(([y, , bk]) => v(bk, y)).reverse();
  const foot = [v(0.034 * H, R.ankY), v(0.07 * H * fs, 0.027 * H), v(0.118 * H * fs, 0.014 * H), v(0.13 * H * fs, 0.006 * H), v(0.12 * H * fs, 0), S(-0.028 * H, 0), v(-0.036 * H, 0.018 * H)];
  F.fill([...front, ...foot, ...back], 0.6);
  F.cap(v(-0.004 * H, R.neckY - 4), v(0.008 * H, R.chin + 4), R.nw * 2, R.nw * 1.9);
  const h = R.hd, c = R.headC;
  F.fill([h(-0.36, -0.22), h(-0.47, 0.02), h(-0.38, 0.32), h(-0.12, 0.49), h(0.16, 0.48), h(0.36, 0.33), h(0.43, 0.12), h(0.4, 0.03), S(c.x + 0.52 * R.hh, c.y - 0.1 * R.hh), h(0.42, -0.16), h(0.44, -0.22), h(0.41, -0.29), h(0.42, -0.38), h(0.32, -0.49), h(0.1, -0.44), h(-0.06, -0.33)], 0.8);
}
export const handS = (N, R, grow = 0) => { const d = norm(sub(R.wrN, R.elbN)); N.cap(R.wrN, add(R.wrN, mul(d, 0.088 * R.H * R.b.hands)), 0.044 * R.H * R.b.hands + grow, 0.034 * R.H * R.b.hands + grow); };
export const sArm = (R, t) => (t <= 1 ? lerp(R.shN, R.elbN, t) : t <= 2 ? lerp(R.elbN, R.wrN, t - 1) : add(R.wrN, mul(norm(sub(R.wrN, R.elbN)), (t - 2) * 0.088 * R.H * R.b.hands)));
export function sideArm(N, R, o = {}) { // the near (right) arm: widths w0..w2 at shoulder/elbow/wrist up to t = o.to, bare arm after, then the hand
  const H = R.H, aw = R.armW(), w = o.w || [0.056 * H * aw, 0.044 * H * aw, 0.031 * H * aw], to = o.to ?? 2;
  if (to <= 1) { N.cap(R.shN, sArm(R, to), w[0], w[1]); N.cap(sArm(R, to), R.elbN, 0.046 * H * aw, 0.046 * H * aw); N.cap(R.elbN, R.wrN, 0.046 * H * aw, 0.031 * H * aw); }
  else { N.cap(R.shN, R.elbN, w[0], w[1]); N.cap(R.elbN, sArm(R, to), w[1], w[2]); if (to < 2) N.cap(sArm(R, to), R.wrN, 0.046 * H * aw * (1 - (to - 1) * 0.33), 0.031 * H * aw); }
  if (!o.noHand) handS(N, R, o.handGrow || 0);
}
export function wrapS(R, o) {
  const n = o.n || 16, fr = [], bk = [];
  for (let i = 0; i <= n; i++) { const t = i / n, y = o.y0 + (o.y1 - o.y0) * t; const p = o.padFn ? o.padFn(y) : null;
    fr.push(v(R.fr(y) + (p ?? o.padF) + (o.flareF || 0) * t * t, y)); bk.push(v(R.bk(y) - (p ?? o.padB) - (o.flareB || 0) * t * t, y)); }
  const top = o.collar ? [v(o.collar[1], o.collar[2]), v(o.collar[0], o.collar[2])] : [];
  const hem = o.hem ? o.hem(fr[fr.length - 1], bk[bk.length - 1]) : [];
  return [...top, ...fr, ...hem, ...bk.reverse()];
}
const shoeS = (N, R, grow, h, toe = 0) => { const H = R.H; N.fill([v(-0.034 * H - grow, h), v(0.03 * H + grow, h), v(0.075 * H + grow, 0.03 * H + grow * 0.6), v(0.122 * H + toe, 0.018 * H + grow * 0.5), v(0.136 * H + toe, 0.006 * H), v(0.126 * H + toe, -0.002 * H), S(-0.03 * H - grow, -0.002 * H), v(-0.04 * H - grow, 0.02 * H)], 0.6); };

// ───────── the six ─────────
export const TURN = {};
const W3 = (front, side, back) => ({ front, side, back });

// THE CURFEW 176 · coat column, launcher right forearm, shield housing left forearm
TURN.the_curfew = (() => {
  const j = sheetJSON('the_curfew'), H = j.height, b = buildOf(j, { bust: 0.4 });
  const hem = 0.17 * H;
  const coatF = (N, R) => N.fill(wrapF(R, { y0: R.yS + 0.012 * H, y1: hem, pad: 2.2, flare: 6, collar: [R.nw + 2.8, R.chin + 0.5] }), 0.5);
  const sleevesF = (N, R) => { for (const k of ['R', 'L']) sleeve(N, R, k, 0, 2, 0.066 * H, 0.052 * H); };
  const launcher = (N, X, R, k) => { const a = armPt(R, k, 1.0), c = armPt(R, k, 2.0); N.poly(box(a, c, 14)); N.poly(box(lerp(a, c, 0.92), add(c, mul(norm(sub(c, a)), 4)), 6)); X.ring(lerp(a, c, 0.45), 4, 0.7); X.circle(lerp(a, c, 0.45), 1.2); };
  const shield = (N, X, R, k) => { const a = armPt(R, k, 1.05), c = armPt(R, k, 1.98); N.poly(box(a, c, 15)); for (const t of [0.25, 0.5, 0.75]) X.line(box(lerp(a, c, t), lerp(a, c, t + 0.001), 13).slice(0, 2), 0.6); };
  const boots = (N, R) => { for (const k of ['R', 'L']) { N.fill(legWrapF(R, k, R.ankY + 0.11 * H, R.ankY + 1, 1.6), 0.25); shoeF(N, R, k, 0.07 * H, 0.03 * H); } };
  const bandolier = (N, a, c) => { N.fill(ribbon([a, c], 4.6)); for (let i = 0; i < 4; i++) { const p = lerp(a, c, 0.24 + i * 0.15); N.fill(box(add(p, v(0, -4.5)), add(p, v(0, 4.5)), 5)); } };
  const hairFront = (N, R) => { const c = R.headC, hw = R.hw, hh = R.hh; N.fill([add(c, v(-hw - 0.4, -0.02 * hh)), add(c, v(-hw * 0.92, 0.32 * hh)), add(c, v(0, 0.515 * hh)), add(c, v(hw * 0.92, 0.32 * hh)), add(c, v(hw + 0.4, -0.02 * hh)), add(c, v(hw * 0.78, 0.24 * hh)), add(c, v(0, 0.33 * hh)), add(c, v(-hw * 0.78, 0.24 * hh))]); };
  return { H, name: 'The Curfew',
    notes: ['Oilskin coat #2e3a3f: a straight column to mid-shin, stand collar to the jaw, belt, deep split back vent', 'Grapple launcher (cable drum, 15×15×30) on her RIGHT forearm; shutter-shield housing on her LEFT', 'Smoke bandolier from her right shoulder to her left hip, 4 cans with #ff6a14 caps', 'Iron-grey hair pulled back into a tight low bun; round steel spectacles; turtleneck under the collar'],
    ...W3(
      (F, N, X) => { const R = frontRig(b, H); frontBody(F, R); boots(N, R); coatF(N, R); sleevesF(N, R); launcher(N, X, R, 'R'); shield(N, X, R, 'L'); for (const k of ['R', 'L']) handF(N, R, k, 0.6);
        bandolier(N, v(-R.sw + 5, R.yS - 1), v(R.hp - 1, R.yH + 1)); hairFront(N, R);
        X.ring(add(R.headC, v(-R.hw * 0.42, -R.hh * 0.03)), 1.9, 0.5); X.ring(add(R.headC, v(R.hw * 0.42, -R.hh * 0.03)), 1.9, 0.5); X.line([add(R.headC, v(-R.hw * 0.42 + 1.9, -R.hh * 0.03)), add(R.headC, v(R.hw * 0.42 - 1.9, -R.hh * 0.03))], 0.5);
        X.line([v(-R.hwAt(R.yW - 3) - 2.2, R.yW - 3), v(R.hwAt(R.yW - 3) + 2.2, R.yW - 3)], 3); X.line([v(1, R.chin - 1), v(1, hem + 0.5)], 0.6); X.line([v(-R.nw - 2.8, R.neckY + 1), v(R.nw + 2.8, R.neckY + 1)], 0.5);
        for (const x of [-4, 6]) for (let y = R.chestY + 8; y > R.yW + 2; y -= 8) X.circle(v(x, y), 0.8);
        for (const sd of [-1, 1]) outline(X, [v(sd * 6, R.yH - 2), v(sd * 14, R.yH - 2), v(sd * 14, R.yH - 12), v(sd * 6, R.yH - 12)]); },
      (F, N, X) => { const R = sideRig(b, H); sideBody(F, R); shoeS(N, R, 0.6, 0.11 * H);
        N.fill(wrapS(R, { y0: R.yS + 0.012 * H, y1: hem, padF: 2.2, padB: 2.6, flareF: 4, flareB: 7, collar: [R.fr(R.neckY) + 2.8, R.bk(R.neckY) - 2.6, R.chin + 0.5] }), 0.5);
        N.fill(ribbon([v(R.fr(R.yS - 0.06 * H) + 0.4, R.yS - 0.06 * H), v(0.004 * H, R.yS + 0.012 * H), v(R.bk(R.yS - 0.07 * H) - 0.4, R.yS - 0.07 * H)], 4.6));
        sideArm(N, R, { w: [0.066 * H, 0.058 * H, 0.052 * H], noHand: true }); { const a = sArm(R, 1.0), c = sArm(R, 2.0); N.poly(box(a, c, 15)); N.poly(box(lerp(a, c, 0.92), add(c, mul(norm(sub(c, a)), 4)), 6)); X.ring(lerp(a, c, 0.45), 4, 0.7); } handS(N, R, 0.6);
        const h = R.hd; N.fill([h(-0.46, -0.04), h(-0.4, 0.3), h(-0.14, 0.505), h(0.18, 0.49), h(0.34, 0.36), h(0.14, 0.32), h(-0.2, 0.18), h(-0.34, -0.06)]); N.fill(ell(h(-0.5, -0.22), R.hh * 0.16, R.hh * 0.15));
        X.ring(h(0.37, 0.03), 1.9, 0.5); X.line([h(0.3, 0.05), h(-0.06, 0.05)], 0.5);
        X.line([v(R.fr(R.yW - 3) + 2.2, R.yW - 3), v(R.bk(R.yW - 3) - 2.6, R.yW - 3)], 3); },
      (F, N, X) => { const R = frontRig(b, H); frontBody(F, R); boots(N, R); coatF(N, R); sleevesF(N, R); launcher(N, X, R, 'L'); shield(N, X, R, 'R'); for (const k of ['R', 'L']) handF(N, R, k, 0.6);
        bandolier(N, v(R.sw - 5, R.yS - 1), v(-R.hp + 1, R.yH + 1));
        const c = R.headC; N.fill([add(c, v(-R.hw - 0.4, -0.3 * R.hh)), add(c, v(-R.hw - 0.5, 0.2 * R.hh)), add(c, v(0, 0.515 * R.hh)), add(c, v(R.hw + 0.5, 0.2 * R.hh)), add(c, v(R.hw + 0.4, -0.3 * R.hh)), add(c, v(0, -0.36 * R.hh))]); N.fill(ell(add(c, v(0, -0.3 * R.hh)), R.hh * 0.17, R.hh * 0.14));
        X.poly([v(-2.6, hem - 0.4), v(2.6, hem - 0.4), v(0.4, R.yH - 6), v(-0.4, R.yH - 6)]); X.line([v(-R.hwAt(R.yW - 3) - 2.2, R.yW - 3), v(R.hwAt(R.yW - 3) + 2.2, R.yW - 3)], 3); X.line([v(-R.nw - 2.8, R.neckY + 1), v(R.nw + 2.8, R.neckY + 1)], 0.5); }),
  };
})();

// STACCATO 171 · big top, narrow waist, big bottom; top knot
TURN.staccato = (() => {
  const j = sheetJSON('staccato'), H = j.height, b = buildOf(j);
  const hemY = 6.5;
  const trousers = (N, R) => N.fill(trousersF(R, { y0: R.yW - 1, hemY, pads: [3, 6, 12] }), 0.5);
  const shoes = (N, R) => { for (const k of ['R', 'L']) shoeF(N, R, k, 0.084 * H, 0.06 * H); };
  const bomber = (N, R) => { N.fill(wrapF(R, { y0: R.yS + 0.014 * H, y1: R.yW - 2, pad: 5.5, flare: -3, collar: [R.nw + 2.2, R.neckY + 2.5] }), 0.5);
    N.fill([v(-R.hwAt(R.yW) - 1.8, R.yW + 3), v(R.hwAt(R.yW) + 1.8, R.yW + 3), v(R.hwAt(R.yW) + 1.2, R.yW - 2.5), v(-R.hwAt(R.yW) - 1.2, R.yW - 2.5)], 0.3); };
  const sleeves = (N, R) => { for (const k of ['R', 'L']) { sleeve(N, R, k, 0, 1.82, 0.1 * H, 0.078 * H); sleeve(N, R, k, 1.8, 2.0, 0.046 * H, 0.044 * H); } };
  const knot = (N, c, hh) => { N.cap(add(c, v(0, 0.44 * hh)), add(c, v(0, 0.7 * hh)), 0.2 * hh, 0.16 * hh); N.fill(ell(add(c, v(0, 0.8 * hh)), 0.22 * hh, 0.17 * hh)); };
  const sticks = (N, R, k) => { const d = norm(sub(armPt(R, k, 2), armPt(R, k, 1))), c = armPt(R, k, 2.45); N.cap(add(c, mul(d, -6)), add(c, mul(d, 35)), 2.6, 2.0); };
  return { H, name: 'Staccato',
    notes: ['Cropped copper bomber #b8663a: oversized, puffy sleeves, black ribbed cuffs and waist hem; black tank top under it', 'Wide-leg black cargo trousers flaring at the ankle over chunky white high-tops', 'Bleached top knot on a head shaved to 3 mm; headphones round the neck; tiny brass metronome on a chain', 'Two chrome sticks #d8dde0, 41 cm, dented tips (shown hanging in the hands for the turnaround; in idle they are out and one spins); taped hands; small chrome hoops in the ears'],
    ...W3(
      (F, N, X) => { const R = frontRig(b, H); frontBody(F, R); shoes(N, R); trousers(N, R); bomber(N, R); N.fill([v(-3.6, R.neckY + 1), v(3.6, R.neckY + 1), v(3.2, R.yW - 2.5), v(-3.2, R.yW - 2.5)], 0.2); sleeves(N, R);
        for (const k of ['R', 'L']) { handF(N, R, k, 0.4); sticks(N, R, k); }
        knot(N, R.headC, R.hh); N.fill(ribbon([v(-7.5, R.neckY - 3), v(-7.8, R.neckY + 2), v(0, R.neckY + 5.5), v(7.8, R.neckY + 2), v(7.5, R.neckY - 3)], 2.4)); N.fill(ell(v(-7.6, R.neckY - 3.5), 3.6, 4.6)); N.fill(ell(v(7.6, R.neckY - 3.5), 3.6, 4.6));
        X.line([v(0, R.neckY - 2), v(0, R.chestY - 4)], 0.4); X.poly([v(-1.6, R.chestY - 4), v(1.6, R.chestY - 4), v(0, R.chestY - 0.5)]);
        for (const sd of [-1, 1]) outline(X, [v(sd * (R.hwAt(R.kneeY + 8) + 2.4), R.kneeY + 16), v(sd * (R.hwAt(R.kneeY + 8) - 6), R.kneeY + 16), v(sd * (R.hwAt(R.kneeY + 8) - 6), R.kneeY + 4), v(sd * (R.hwAt(R.kneeY + 8) + 2.8), R.kneeY + 4)]);
        for (const k of ['R', 'L']) for (const t of [2.3, 2.6]) X.line(box(armPt(R, k, t), armPt(R, k, t + 0.001), 6.5).slice(0, 2), 0.5); },
      (F, N, X) => { const R = sideRig(b, H); sideBody(F, R); shoeS(N, R, 1.4, 0.075 * H, 1.5);
        N.fill(wrapS(R, { y0: R.yW - 1, y1: hemY, padF: 3, padB: 3, flareF: 10, flareB: 10 }), 0.5);
        N.fill(wrapS(R, { y0: R.yS + 0.014 * H, y1: R.yW - 2, padF: 5, padB: 6, flareF: -2, flareB: -2.5, collar: [R.fr(R.neckY) + 2.2, R.bk(R.neckY) - 2.2, R.neckY + 2.5] }), 0.5);
        N.fill([v(R.fr(R.yW) + 2, R.yW + 3), v(R.fr(R.yW) + 1.4, R.yW - 2.5), v(R.bk(R.yW) - 1.4, R.yW - 2.5), v(R.bk(R.yW) - 2, R.yW + 3)], 0.3);
        N.fill(ell(v(R.fr(R.neckY) - 1, R.neckY - 4), 3.4, 4.8));
        sideArm(N, R, { w: [0.1 * H, 0.088 * H, 0.078 * H], to: 1.82, noHand: true }); N.cap(sArm(R, 1.8), sArm(R, 2.0), 0.046 * H, 0.044 * H); handS(N, R, 0.4);
        { const d = norm(sub(R.wrN, R.elbN)), c = sArm(R, 2.45); N.cap(add(c, mul(d, -6)), add(c, mul(d, 35)), 2.6, 2.0); }
        const c = R.headC; N.cap(add(c, v(-0.06 * R.hh, 0.44 * R.hh)), add(c, v(-0.12 * R.hh, 0.7 * R.hh)), 0.2 * R.hh, 0.16 * R.hh); N.fill(ell(add(c, v(-0.15 * R.hh, 0.8 * R.hh)), 0.22 * R.hh, 0.17 * R.hh));
        X.fill(ell(R.hd(-0.04, -0.02), 1.4, 2.4)); outline(X, [v(-6, R.kneeY + 16), v(5, R.kneeY + 16), v(5, R.kneeY + 4), v(-6, R.kneeY + 4)]); },
      (F, N, X) => { const R = frontRig(b, H); frontBody(F, R); shoes(N, R); trousers(N, R); bomber(N, R); sleeves(N, R);
        for (const k of ['R', 'L']) { handF(N, R, k, 0.4); sticks(N, R, k); }
        knot(N, R.headC, R.hh); N.fill(ribbon([v(-7.6, R.neckY - 2), v(-6.5, R.neckY + 3.5), v(0, R.neckY + 5), v(6.5, R.neckY + 3.5), v(7.6, R.neckY - 2)], 2.4));
        X.line([v(-R.nw - 2.2, R.neckY + 1.5), v(R.nw + 2.2, R.neckY + 1.5)], 1.4); X.line([v(0, R.neckY - 1), v(0, R.yW + 3)], 0.4); }),
  };
})();

// KILN 165 · short wide body, apron to the shins with a shard hem, blowpipe slung across the back
TURN.kiln = (() => {
  const j = sheetJSON('kiln'), H = j.height, b = buildOf(j, { bust: 0.8 });
  const hemY = 0.15 * H;
  const boots = (N, R) => { for (const k of ['R', 'L']) { N.fill(legWrapF(R, k, R.ankY + 0.075 * H, R.ankY + 1, 2), 0.25); shoeF(N, R, k, 0.078 * H, 0.03 * H); } };
  const shirt = (N, R, y1) => { N.fill(wrapF(R, { y0: R.yS + 0.012 * H, y1, pad: 1.4, collar: [R.nw + 1.6, R.neckY + 1.6] }), 0.5);
    for (const k of ['R', 'L']) { sleeve(N, R, k, 0, 0.8, 0.056 * H * b.arm + 2.4, 0.046 * H * b.arm + 2.4); sleeve(N, R, k, 0.7, 0.86, 0.05 * H * b.arm + 4.2, 0.048 * H * b.arm + 4.2); } };
  const apronF = (N, R) => { const top = R.chestY + 0.035 * H, side = R.hp + 6;
    const right = [v(R.cw * 0.6, top), v(R.cw * 0.74, R.chestY - 0.04 * H), v(R.wa + 1.8, R.yW), v(R.hp + 3, R.yH - 2), v(side, hemY + 4)];
    const hem = jag(v(side, hemY), v(-side, hemY), 14, 5);
    N.fill([...right, S(side, hemY), ...hem, S(-side, hemY), ...mirror(right).reverse()], 0.4); return top; };
  const head = (N, R, back) => { const c = R.headC, hw = R.hw, hh = R.hh;
    { const pts = [], a0 = back ? -118 : -112, a1 = back ? 238 : 112; for (let a = a0, i = 0; a <= a1; a += 10, i++) { const r = i % 2 ? 1 : 0.9; pts.push(v(c.x + Math.sin(a * D) * (hw + 2.6) * r, c.y - (back ? 0.08 * hh : 0) + Math.cos(a * D) * (0.5 * hh + 2.4) * r)); }
      N.fill(back ? pts : [...pts, add(c, v(hw * 0.7, -0.05 * hh)), add(c, v(0, 0.2 * hh)), add(c, v(-hw * 0.7, -0.05 * hh))], 0.9); }
    N.fill([add(c, v(-hw - 1.4, back ? -0.2 * hh : 0.12 * hh)), add(c, v(-hw - 0.8, 0.42 * hh)), add(c, v(0, 0.5 * hh + 2.2)), add(c, v(hw + 0.8, 0.42 * hh)), add(c, v(hw + 1.4, back ? -0.2 * hh : 0.12 * hh)), add(c, v(0, back ? -0.26 * hh : 0.22 * hh))]);
    if (back) { const k = add(c, v(0, -0.05 * hh)); N.fill(circ(k, 2.6, 14)); N.fill([add(k, v(-1, -1)), S(k.x - 7, k.y - 15), add(k, v(-3.2, -15)), add(k, v(0.4, -1.5))]); N.fill([add(k, v(1, -1)), S(k.x + 5, k.y - 17), add(k, v(1.6, -16)), add(k, v(-0.4, -1.5))]); }
    else { N.fill(ell(add(c, v(-hw * 0.42, 0.3 * hh)), 3.3, 2.5)); N.fill(ell(add(c, v(hw * 0.42, 0.3 * hh)), 3.3, 2.5)); } };
  const glove = (N, R, k) => { sleeve(N, R, k, 1.82, 2.0, 0.046 * H * b.arm, 0.044 * H * b.arm); handF(N, R, k, 1.2); };
  // pipe ends (front view): top end above her LEFT shoulder, brass mouthpiece low at her right hip
  const pipeEnds = (R, sd) => [v(-sd * (R.hp + 16), 0.25 * H), v(sd * (R.sw + 13), H + 6)];
  return { H, name: 'Kiln',
    notes: ['Hovers 16 cm in play; drawn standing here', 'Tan leather bib apron #8a5a32 from the chest to the shins; fused glass shards over it like scales; jagged shard hem', 'Charcoal work shirt, sleeves rolled above the elbow; one leather glove (right hand); spats over boots', 'Red bandana over thick black curls, knot and two tails at the back; goggles pushed up on the bandana. Blowpipe 150 cm slung across the back, top end over her LEFT shoulder'],
    ...W3(
      (F, N, X) => { const R = frontRig(b, H); const [p0, p1] = pipeEnds(R, 1); F.cap(p0, p1, 3, 2.6); F.cap(p0, lerp(p0, p1, 0.06), 4.2, 3.6);
        frontBody(F, R); boots(N, R); N.fill(trousersF(R, { y0: R.yH, hemY: 0.07 * H, pads: [1.2, 1.6, 1.6] }), 0.5); shirt(N, R, R.yH); const top = apronF(N, R); glove(N, R, 'R'); head(N, R, false);
        X.line([v(-R.cw * 0.6 + 0.6, top), v(-R.nw - 0.4, R.neckY + 0.5)], 1.4); X.line([v(R.cw * 0.6 - 0.6, top), v(R.nw + 0.4, R.neckY + 0.5)], 1.4);
        seed(5); for (let i = 0; i < 30; i++) { const y = hemY + 6 + rnd() * (top - hemY - 10), x = (rnd() * 2 - 1) * (R.hwAt(y) * 0.85); X.poly([v(x, y), v(x + 3, y + 1.4), v(x + 0.8, y + 4)]); } },
      (F, N, X) => { const R = sideRig(b, H); F.cap(v(R.bk(R.yH) - 1.4, 0.25 * H), v(R.bk(R.yS - 0.03 * H) - 1.6, H + 6), 3, 2.6);
        sideBody(F, R); shoeS(N, R, 1.2, 0.08 * H); N.fill(wrapS(R, { y0: R.yW, y1: 0.07 * H, padF: 1.4, padB: 1.4 }), 0.5);
        N.fill(wrapS(R, { y0: R.yS + 0.012 * H, y1: R.yW - 1, padF: 1.4, padB: 1.4, collar: [R.fr(R.neckY) + 1.6, R.bk(R.neckY) - 1.6, R.neckY + 1.6] }), 0.5);
        { const top = R.chestY + 0.035 * H, f = (y, p) => v(R.fr(y) + p, y), mid = (R.fr(hemY) + R.bk(hemY)) / 2 + 2;
          const fr = [f(top, 0.8), f(R.chestY, 1.6), f(R.chestY - 0.05 * H, 1.8), f(R.yW, 2), f(R.yH, 3), f(0.36 * H, 4.5), f(hemY + 3, 6.5)];
          N.fill([...fr, S(R.fr(hemY) + 6.5, hemY), ...jag(v(R.fr(hemY) + 6.5, hemY), v(mid, hemY), 6, 5), S(mid, hemY), v(mid + 1, R.yH - 6), v(R.bk(R.yH) * 0.25, R.yW - 2), v(R.fr(R.yW) - 5, R.yW + 2), v(R.fr(top) - 2.4, top)], 0.4);
          X.line([v(R.fr(top) - 0.8, top), v(-0.01 * H, R.neckY + 1)], 1.4); X.line([v(R.fr(R.yW) - 5, R.yW + 1), v(R.bk(R.yW) - 1.4, R.yW + 1)], 1.4); }
        N.fill(ribbon([v(R.bk(R.yH + 2) - 0.6, R.yH + 2), v(R.fr(R.chestY - 0.02 * H) + 0.4, R.chestY - 0.02 * H)], 3));
        sideArm(N, R, { to: 2, noHand: true, w: [0.056 * H * b.arm + 2.4, 0.044 * H * b.arm, 0.031 * H * b.arm] }); N.cap(sArm(R, 0.72), sArm(R, 0.88), 0.05 * H * b.arm + 4.2, 0.048 * H * b.arm + 4.2); N.cap(sArm(R, 1.82), sArm(R, 2.0), 0.046 * H * b.arm, 0.044 * H * b.arm); handS(N, R, 1.2);
        const h = R.hd; { const pts = []; for (let a = -175, i = 0; a <= 40; a += 10, i++) { const r = i % 2 ? 1 : 0.9; pts.push(add(R.headC, v(-0.06 * R.hh + Math.sin(a * D) * (0.5 * R.hh + 2.4) * r, -0.04 * R.hh + Math.cos(a * D) * (0.5 * R.hh + 2.4) * r))); } N.fill([...pts, h(0.1, 0.2), h(-0.1, -0.05), h(-0.2, -0.3)], 0.9); }
        N.fill([h(-0.5, -0.18), h(-0.48, 0.28), h(-0.16, 0.52), h(0.2, 0.52), h(0.38, 0.38), h(0.26, 0.3), h(-0.1, 0.2), h(-0.34, -0.12)]);
        { const k = h(-0.5, 0.02); N.fill(circ(k, 2.6, 14)); N.fill([add(k, v(0, -1)), S(k.x - 7, k.y - 15), add(k, v(-3.4, -15)), add(k, v(1, -1.2))]); }
        N.fill(ell(h(0.34, 0.4), 2.4, 2.4)); },
      (F, N, X) => { const R = frontRig(b, H); frontBody(F, R); boots(N, R); N.fill(trousersF(R, { y0: R.yW + 1, hemY: 0.07 * H, pads: [1.2, 1.6, 1.6] }), 0.5); shirt(N, R, R.yW - 2); glove(N, R, 'L');
        for (const sd of [-1, 1]) { const o = R.hp + 6; N.fill([v(sd * (R.hp + 3), R.yH - 2), v(sd * (R.hp - 3), R.yH - 6), v(sd * (R.hp - 5), hemY), ...jag(v(sd * (R.hp - 5), hemY), v(sd * o, hemY), 3, 5), S(sd * o, hemY), v(sd * (o - 0.8), hemY + 4)], 0.4); }
        head(N, R, true); const [p0, p1] = pipeEnds(R, -1); N.cap(p0, p1, 3, 2.6); N.cap(p0, lerp(p0, p1, 0.06), 4.2, 3.6);
        X.line([v(-R.nw - 2, R.neckY - 1), v(0, R.neckY - 4), v(R.nw + 2, R.neckY - 1)], 1.4, true); X.line([v(-R.hwAt(R.yW + 1) - 1.4, R.yW + 1), v(R.hwAt(R.yW + 1) + 1.4, R.yW + 1)], 1.4);
        X.ring(v(-2.2, R.yW + 1), 2, 0.8); X.ring(v(2.2, R.yW + 1), 2, 0.8); X.line([v(-1, R.yW), v(-3, R.yW - 9)], 1.2); X.line([v(1, R.yW), v(3.5, R.yW - 8)], 1.2); }),
  };
})();

// CABER 215 · tallest human; bald, huge braided beard; kilt and fringed sash; oak brace on the right forearm
TURN.caber = (() => {
  const j = sheetJSON('caber'), H = j.height, b = buildOf(j, { armR: 1.08 });
  const kiltHem = 0.285 * H + 3;
  const hose = (N, R) => { for (const k of ['R', 'L']) { N.fill(legWrapF(R, k, R.kneeY - 6, R.ankY + 1, 1.4), 0.3); N.fill(legWrapF(R, k, R.kneeY - 6, R.kneeY - 12, 3), 0.15); shoeF(N, R, k, 0.09 * H, 0.03 * H); } };
  const kilt = (N, R) => N.fill(wrapF(R, { y0: R.yW - 2, y1: kiltHem, pad: 3, flare: 6 }), 0.4);
  const belt = (N, X, R, buckle) => { const y = R.yW - 2.5, w = R.hwAt(y) + 3.6; N.fill([v(-w, y + 4.5), v(w, y + 4.5), v(w, y - 4.5), v(-w, y - 4.5)], 0.2); if (buckle) { N.poly([v(-6, y + 5.5), v(6, y + 5.5), v(6, y - 5.5), v(-6, y - 5.5)]); X.poly([v(-3.6, y + 3), v(3.6, y + 3), v(3.6, y - 3), v(-3.6, y - 3)]); } };
  const sash = (N, X, R, sd) => { // sd = +1: the shoulder end on our right; the hip end and its fringe hang on the other side
    const a = v(sd * (R.sw - 9), R.yS + 3), c = v(-sd * (R.hp - 1), R.yH + 4); N.fill(ribbon([a, lerp(a, c, 0.5), c], 15));
    const t0 = v(-sd * (R.hp + 1), R.yH + 7), t1 = v(-sd * (R.hp + 3.5), R.yH - 22); N.poly(box(t0, t1, 13));
    for (let i = -5; i <= 5; i++) X.line([add(t1, v(i * 1.1, 0.5)), add(t1, v(i * 1.25, -6))], 0.5); };
  const braceAt = (N, X, a, c, fw) => { N.fill(box(a, c, fw + 3)); for (const t of [0.12, 0.5, 0.86]) N.poly(box(lerp(a, c, t - 0.04), lerp(a, c, t + 0.04), fw + 6)); X.line([lerp(a, c, 0.2), lerp(a, c, 0.78)], 0.6); X.ring(lerp(a, c, 0.31), 2.4, 0.5); X.ring(lerp(a, c, 0.68), 2.4, 0.5); };
  const brace = (N, X, R, k) => braceAt(N, X, armPt(R, k, 1.0), armPt(R, k, 2.45), 0.046 * H * b.arm * b.armR);
  const beardF = (N, X, R) => { const c = R.headC, hw = R.hw, hh = R.hh, ch = R.chin;
    const half = [add(c, v(-hw - 0.2, -0.08 * hh)), add(c, v(-hw - 2.6, -0.42 * hh)), v(-hw * 1.32, ch - 9), v(-hw * 0.98, ch - 20), S(-hw * 0.36, ch - 25.5)];
    N.fill([...half, v(0, ch - 26), ...mirror(half).reverse(), add(c, v(hw * 0.62, -0.17 * hh)), add(c, v(hw * 0.25, -0.13 * hh)), add(c, v(0, -0.15 * hh)), add(c, v(-hw * 0.25, -0.13 * hh)), add(c, v(-hw * 0.62, -0.17 * hh))], 0.7);
    N.cap(v(0, ch - 22), v(0, ch - 41), 7, 5); annulus(N, v(0, ch - 45), 3.4, 2);
    for (let y = ch - 25; y > ch - 40; y -= 3.2) X.line([v(-2.6, y + 1), v(2.6, y - 1)], 0.6);
    X.line([add(c, v(-hw * 0.3, -0.26 * hh)), add(c, v(hw * 0.3, -0.26 * hh))], 0.7);
    for (const x of [-0.95, -0.62, 0.62, 0.95]) X.line([add(c, v(x * hw, -0.3 * hh)), v(x * hw * 1.08, ch - 6), v(x * hw * 0.8, ch - 18)], 0.5, true);
    for (const sd of [-1, 1]) { X.line([add(c, v(sd * hw * 0.62, 0.1 * hh)), add(c, v(sd * hw * 0.22, 0.12 * hh))], 1.1); X.fill(ell(add(c, v(sd * hw * 0.42, 0.02 * hh)), 1.3, 0.9)); } };
  return { H, name: 'Caber',
    notes: ['Neutral turnaround; his idle is a forward hunch with the shoulders heaved up (see the sheet)', 'Kilt to the knee: slate tartan #4a5560, brick over-check #8a2e22, flat apron front, deep pleats at the BACK; broad belt, iron buckle', 'Fringed tartan sash from his LEFT shoulder across the bare chest to his right hip; oak-and-iron brace on his RIGHT forearm, elbow to knuckles, 3 iron bands', 'Bald; full beard 25 cm, centre braid to the sternum with an iron ring 7 cm; wool hose to the knee, brogues. Right arm larger'],
    ...W3(
      (F, N, X) => { const R = frontRig(b, H, { stance: 1.12 }); frontBody(F, R); hose(N, R); kilt(N, R); belt(N, X, R, true); sash(N, X, R, 1); brace(N, X, R, 'R'); beardF(N, X, R);
        X.line([v(-R.hwAt(R.yW) * 0.34, R.yW - 7), v(-R.hwAt(kiltHem) * 0.4, kiltHem + 0.5)], 0.7); for (let y = R.yW - 10; y > kiltHem + 3; y -= 3.6) X.line([v(-R.hwAt(y) * 0.36, y), v(-R.hwAt(y) * 0.36 - 1.8, y - 1.2)], 0.4);
        for (const y of [R.yW - 16, R.yW - 34, R.yW - 52]) X.line([v(-R.hwAt(y) - 2, y), v(R.hwAt(y) + 2, y)], 0.4); for (const x of [-18, -4, 10, 24]) X.line([v(x, R.yW - 8), v(x * 1.12, kiltHem + 1)], 0.4); },
      (F, N, X) => { const R = sideRig(b, H, { stance: 1.12 }); sideBody(F, R, { footScale: 1.04 }); shoeS(N, R, 1.2, 0.05 * H);
        N.fill(wrapS(R, { y0: R.kneeY - 6, y1: R.ankY + 1, padF: 1.4, padB: 1.4 }), 0.5); N.fill(wrapS(R, { y0: R.kneeY - 6, y1: R.kneeY - 12, padF: 3, padB: 3, n: 4 }), 0.15);
        N.fill(wrapS(R, { y0: R.yW - 2, y1: kiltHem, padF: 3, padB: 4, flareF: 4, flareB: 10 }), 0.4);
        for (let i = 0; i < 7; i++) { const y0 = R.yW - 8; X.line([v(R.bk(y0) * (0.35 + i * 0.09), y0), v(R.bk(kiltHem) * (0.3 + i * 0.12) - i * 1.1, kiltHem + 1)], 0.6); }
        { const y = R.yW - 2.5; N.fill([v(R.fr(y) + 3.6, y + 4.5), v(R.fr(y) + 3.6, y - 4.5), v(R.bk(y) - 4.4, y - 4.5), v(R.bk(y) - 4.4, y + 4.5)], 0.2); }
        N.fill(ribbon([v(R.fr(R.yW + 0.07 * H) + 0.6, R.yW + 0.07 * H), v(0, R.yW + 0.01 * H), v(R.bk(R.yH + 4) - 0.6, R.yH + 6)], 15));
        { const t0 = v(R.bk(R.yH) * 0.2, R.yH + 6), t1 = v(R.bk(R.yH) * 0.25 - 1, R.yH - 22); N.poly(box(t0, t1, 12)); for (let i = -5; i <= 5; i++) X.line([add(t1, v(i * 1.05, 0.5)), add(t1, v(i * 1.15, -6))], 0.5); }
        const h = R.hd, ch = R.chin, bx = R.fr(ch - 25);
        N.fill([h(0.02, -0.04), h(-0.04, -0.36), v(R.headC.x - 1, ch - 8), v(bx - 6, ch - 24), v(bx + 2.6, ch - 26), v(bx + 3, ch - 14), h(0.52, -0.42), h(0.49, -0.26), h(0.52, -0.18), h(0.3, -0.1)], 0.7);
        N.fill(ribbon([v(bx - 1, ch - 22), v(R.fr(ch - 32) + 2.2, ch - 32), v(R.fr(ch - 41) + 2.4, ch - 41)], 6)); annulus(N, v(R.fr(ch - 45) + 2.6, ch - 45), 3.4, 2);
        X.fill(ell(h(-0.04, -0.02), 1.6, 3)); X.line([h(0.42, 0.12), h(0.24, 0.13)], 1.1);
        for (const k of [0, 1, 2]) X.line([h(0.1 + k * 0.12, -0.3), v(bx - 4 + k * 2.4, ch - 12), v(bx - 3 + k * 2.4, ch - 21)], 0.5, true);
        sideArm(N, R, { noHand: true }); handS(N, R, 0); braceAt(N, X, sArm(R, 1.0), sArm(R, 2.45), 0.046 * H * b.arm * b.armR); },
      (F, N, X) => { const R = frontRig(b, H, { stance: 1.12 }); frontBody(F, R); hose(N, R); kilt(N, R); belt(N, X, R, false); sash(N, X, R, -1); brace(N, X, R, 'L');
        for (let i = -7; i <= 7; i++) X.line([v((i * R.hwAt(R.yW - 6)) / 7.6, R.yW - 7), v((i * (R.hwAt(kiltHem) + 6)) / 7.6, kiltHem + 0.8)], 0.7);
        X.line([v(-R.nw * 0.8, R.neckY + 6), v(-R.nw * 0.2, R.neckY + 3), v(R.nw * 0.2, R.neckY + 3), v(R.nw * 0.8, R.neckY + 6)], 0.5, true); }),
  };
})();

// CARILLON (glasswing) 160 · smallest adult; two spoked reels on the hips; goggles on short curls
TURN.glasswing = (() => {
  const j = sheetJSON('glasswing'), H = j.height, b = buildOf(j, { bust: 0.4 });
  const bootTop = 0.17 * H;
  const legs = (N, R) => { N.fill(trousersF(R, { y0: R.yW + 2.5, hemY: bootTop - 2, pads: [1.4, 1.8, 0.8] }), 0.5);
    for (const k of ['R', 'L']) { N.fill(legWrapF(R, k, bootTop, R.ankY + 1, 1.6), 0.25); shoeF(N, R, k, 0.07 * H, 0.03 * H); } };
  const jacket = (N, R) => { N.fill(wrapF(R, { y0: R.yS + 0.012 * H, y1: R.yW + 3, pad: 2.2, collar: [R.nw + 1.8, R.neckY + 2] }), 0.5);
    for (const k of ['R', 'L']) { sleeve(N, R, k, 0, 1.22, 0.068 * H, 0.056 * H); sleeve(N, R, k, 1.1, 1.3, 0.064 * H, 0.06 * H); } };
  const gloves = (N, R) => { for (const k of ['R', 'L']) { sleeve(N, R, k, 1.45, 2.02, 0.046 * H * b.arm + 3.6, 0.034 * H * b.arm + 1.4); handF(N, R, k, 1.4); } };
  const bell = (N, bl) => N.fill([add(bl, v(-2.4, 0)), add(bl, v(2.4, 0)), add(bl, v(4, -7)), add(bl, v(-4, -7))], 0.5);
  const reelsF = (N, X, R) => { for (const sd of [-1, 1]) { const y = R.yH + 3, c = v(sd * (R.hwAt(y) + 3.8), y);
    N.fill([add(c, v(-3.5, 9)), add(c, v(3.5, 9)), add(c, v(3.5, -9)), add(c, v(-3.5, -9))], 0.45); X.line([add(c, v(0, 8)), add(c, v(0, -8))], 0.6);
    const bl = add(c, v(sd * 0.6, -16)); X.line([add(c, v(sd * 0.6, -8.5)), bl], 0.6); bell(N, bl); } };
  const curls = (N, R, back) => { const c = R.headC, rx = R.hw + 1, ry = R.hh * 0.5 + 1, pts = [];
    const a0 = back ? -100 : -96, a1 = back ? 260 : 96; for (let a = a0, i = 0; a <= a1; a += 12, i++) { const r = i % 2 ? 1 : 0.92; pts.push(v(c.x + Math.sin(a * D) * rx * r, c.y + Math.cos(a * D) * ry * r)); }
    if (back) N.fill(pts, 0.8); else N.fill([...pts, add(c, v(R.hw * 0.72, 0.2 * R.hh)), add(c, v(0, 0.28 * R.hh)), add(c, v(-R.hw * 0.72, 0.2 * R.hh))], 0.8); };
  return { H, name: 'Carillon (glasswing)',
    notes: ['Smallest adult on the roster. Cropped, patched steeplejack jacket #3d6e72, sleeves pushed up; leather work harness with gear loops', 'Two spoked brass reels 18 cm on the belt at the hips (faces point out to the sides); a brass hand bell on each line end', 'Thick resin climbing gloves #3a2a20 cuffed to mid-forearm; high-waisted trousers tight at the ankle; soft boots laced to mid-calf', 'Short tight curls under the goggle strap; goggles on the forehead. No wings, no wrist gadgets, no mask'],
    ...W3(
      (F, N, X) => { const R = frontRig(b, H); frontBody(F, R); legs(N, R); jacket(N, R); gloves(N, R); reelsF(N, X, R); curls(N, R, false);
        N.fill(ell(add(R.headC, v(-R.hw * 0.42, 0.33 * R.hh)), 2.9, 2.2)); N.fill(ell(add(R.headC, v(R.hw * 0.42, 0.33 * R.hh)), 2.9, 2.2));
        for (const sd of [-1, 1]) { X.line([v(sd * (R.nw + 3), R.yS + 1.5), v(sd * (R.wa - 1), R.yW + 3)], 1.6); X.line([v(sd * (R.hwAt(R.yC) + 0.8), R.yC + 3), v(sd * R.hp * 0.55, R.yC - 5), v(sd * 1.4, R.yC - 1)], 1.6, true); }
        X.line([v(-R.hwAt(R.yW + 1) - 2.2, R.yW + 1), v(R.hwAt(R.yW + 1) + 2.2, R.yW + 1)], 2.2); for (const x of [-6, -2, 2, 6]) X.ring(v(x, R.yW - 1.8), 1.2, 0.6);
        outline(X, [v(-9, R.chestY - 3), v(-3.5, R.chestY - 3), v(-3.5, R.chestY - 10), v(-9, R.chestY - 10)]); outline(X, [v(4, R.yW + 12), v(8.5, R.yW + 12), v(8.5, R.yW + 7), v(4, R.yW + 7)]);
        for (const k of ['R', 'L']) for (let y = bootTop - 4; y > 6; y -= 4) X.line([v(R['ankle' + k].x - 2, y), v(R['ankle' + k].x + 2, y - 1.4)], 0.5); },
      (F, N, X) => { const R = sideRig(b, H); sideBody(F, R); shoeS(N, R, 0.8, 0.06 * H);
        N.fill(wrapS(R, { y0: bootTop, y1: R.ankY + 1, padF: 1.4, padB: 1.4 }), 0.5); N.fill(wrapS(R, { y0: R.yW + 2.5, y1: bootTop - 2, padF: 1.4, padB: 1.4 }), 0.5);
        N.fill(wrapS(R, { y0: R.yS + 0.012 * H, y1: R.yW + 3, padF: 2.2, padB: 2.4, collar: [R.fr(R.neckY) + 1.8, R.bk(R.neckY) - 1.8, R.neckY + 2] }), 0.5);
        X.line([v(R.fr(R.yW + 1) + 2.2, R.yW + 1), v(R.bk(R.yW + 1) - 2.4, R.yW + 1)], 2.2); X.line([v(R.fr(R.yC - 3) + 1.4, R.yC - 2), v(R.bk(R.yC - 3) - 1.4, R.yC + 3)], 1.6);
        { const c = v((R.fr(R.yH) + R.bk(R.yH)) / 2 - 1, R.yH + 3), spokes = [0.4, 2.5, 4.6].map((a) => [add(c, v(Math.cos(a - 0.45) * 7.4, Math.sin(a - 0.45) * 7.4)), add(c, v(Math.cos(a + 0.45) * 7.4, Math.sin(a + 0.45) * 7.4)), add(c, v(Math.cos(a) * 2.6, Math.sin(a) * 2.6))]);
          N.holes([circ(c, 9), ...spokes]); X.ring(c, 1.6, 0.6); const bl = add(c, v(3, -16)); X.line([add(c, v(3, -8.5)), bl], 0.6); bell(N, bl); }
        sideArm(N, R, { to: 1.22, w: [0.068 * H, 0.06 * H, 0.056 * H], noHand: true }); N.cap(sArm(R, 1.1), sArm(R, 1.3), 0.064 * H, 0.06 * H); N.cap(sArm(R, 1.45), sArm(R, 2.02), 0.046 * H * b.arm + 3.6, 0.034 * H * b.arm + 1.4); handS(N, R, 1.4);
        const h = R.hd, pts = []; for (let a = -150, i = 0; a <= 60; a += 12, i++) { const r = i % 2 ? 1 : 0.93; pts.push(add(R.headC, v(Math.sin(a * D) * (0.5 * R.hh + 1) * r - 0.02 * R.hh, Math.cos(a * D) * (0.5 * R.hh + 1) * r))); }
        N.fill([...pts, h(0.3, 0.26), h(0.0, 0.2), h(-0.16, 0.02), h(-0.3, -0.24)], 0.8); N.fill(ell(h(0.38, 0.3), 2.3, 2.2)); X.line([h(0.3, 0.3), h(-0.45, 0.22)], 0.8); },
      (F, N, X) => { const R = frontRig(b, H); frontBody(F, R); legs(N, R); jacket(N, R); gloves(N, R); reelsF(N, X, R); curls(N, R, true);
        X.line([add(R.headC, v(-R.hw - 1, 0.24 * R.hh)), add(R.headC, v(0, 0.28 * R.hh)), add(R.headC, v(R.hw + 1, 0.24 * R.hh))], 0.8, true);
        X.line([v(-R.sw + 4, R.yS), v(R.wa - 1, R.yW + 3)], 1.6); X.line([v(R.sw - 4, R.yS), v(-R.wa + 1, R.yW + 3)], 1.6); X.ring(v(0, R.chestY - 3), 2, 0.9);
        X.line([v(-R.hwAt(R.yW + 1) - 2.2, R.yW + 1), v(R.hwAt(R.yW + 1) + 2.2, R.yW + 1)], 2.2); for (const sd of [-1, 1]) X.line([v(sd * (R.hwAt(R.yC) + 0.8), R.yC + 3), v(sd * R.hp * 0.55, R.yC - 7), v(sd * 1.4, R.yC - 2)], 1.6, true); }),
  };
})();

// TREMOLO 177 · hovers; tall tuning fork (two tines) in his right hand; knit cap, ear defenders, bulky hi-vis vest
TURN.tremolo = (() => {
  const j = sheetJSON('tremolo'), H = j.height, b = buildOf(j);
  const forkF = (N, x) => { N.cap(v(x, 1), v(x, 141), 4.2, 4.6); const u = [v(x - 9, 210)]; for (let a = 180; a <= 360; a += 15) u.push(v(x + Math.cos(a * D) * 9, 149 + Math.sin(a * D) * 9)); u.push(v(x + 9, 210)); N.fill(ribbon(u, 4.2)); };
  const legs = (N, R) => { N.fill(trousersF(R, { y0: R.yW, hemY: 0.06 * H, pads: [1.4, 2, 2.4] }), 0.5); for (const k of ['R', 'L']) { N.fill(ell(R['knee' + k], 0.034 * H * b.leg + 1.4, 6)); N.fill(legWrapF(R, k, 0.07 * H, R.ankY + 1, 2), 0.25); shoeF(N, R, k, 0.08 * H, 0.034 * H); } };
  const fleece = (N, R) => { N.fill(wrapF(R, { y0: R.yS + 0.012 * H, y1: R.yW - 4, pad: 1.6, collar: [R.nw + 1.6, R.neckY + 3.2] }), 0.5); for (const k of ['R', 'L']) { sleeve(N, R, k, 0, 1.9, 0.056 * H * b.arm + 2.4, 0.034 * H * b.arm + 2.4); sleeve(N, R, k, 1.86, 2.02, 0.034 * H * b.arm + 3, 0.034 * H * b.arm + 2.6); } };
  const vest = (N, R) => N.fill(wrapF(R, { y0: R.yS + 0.008 * H, y1: R.yW - 7, padFn: (y) => (y > R.yS - 0.03 * H ? -3.5 : 4.2), collar: [R.nw + 3.4, R.neckY] }), 0.5);
  const capF = (N, R, back) => { const c = R.headC, hw = R.hw, hh = R.hh;
    N.fill([add(c, v(-hw - 0.9, back ? -0.18 * hh : 0.1 * hh)), add(c, v(-hw * 0.95, 0.42 * hh)), add(c, v(0, 0.5 * hh + 2)), add(c, v(hw * 0.95, 0.42 * hh)), add(c, v(hw + 0.9, back ? -0.18 * hh : 0.1 * hh)), add(c, v(0, back ? -0.22 * hh : 0.14 * hh))], 0.7);
    N.fill(ribbon([add(c, v(-hw - 1.8, 0.14 * hh)), add(c, v(-hw * 0.82, 0.46 * hh)), add(c, v(0, 0.5 * hh + 2.6)), add(c, v(hw * 0.82, 0.46 * hh)), add(c, v(hw + 1.8, 0.14 * hh))], 2.4));
    for (const sd of [-1, 1]) N.fill(ell(add(c, v(sd * (hw + 1.8), -0.02 * hh)), 0.16 * hh, 0.22 * hh)); };
  const hammer = (N, R, sd) => { const x = sd * (R.hwAt(R.yH) + 2.4); N.cap(v(x, R.yH + 6), v(x + sd * 0.5, R.yH - 26), 2.6, 2.4); N.poly(box(v(x - 5, R.yH + 6.5), v(x + 5, R.yH + 6.5), 3.6)); };
  const bandsF = (X, R) => { for (const y of [R.chestY - 0.02 * H, R.yW - 3]) X.line([v(-R.hwAt(y) - 4.2, y), v(R.hwAt(y) + 4.2, y)], 2.6); };
  return { H, name: 'Tremolo',
    notes: ['Hovers 26 cm in play, toes down; drawn standing here', 'Charcoal knit cap; chunky orange ear defenders #e8641e on a black band worn over the cap', 'Bulky orange hi-vis vest with silver reflective bands, gear loops and a lanyard badge, over a navy fleece #26324a; navy work trousers, black knee pads, steel-toe boots; sounding hammer on the belt', 'Blued-steel tuning fork 210 cm in his RIGHT hand: long handle, rubber grip mid-handle, U yoke, TWO tines (never three); shown see-through in the side view so the profile reads. No cape, no emblem'],
    ...W3(
      (F, N, X) => { const R = frontRig(b, H); frontBody(F, R); legs(N, R); fleece(N, R); vest(N, R); hammer(N, R, 1); capF(N, R, false);
        const c = armPt(R, 'R', 2.45); forkF(N, c.x); handF(N, R, 'R', 0.6); handF(N, R, 'L', 0.6); bandsF(X, R);
        for (const sd of [-1, 1]) X.line([v(sd * R.cw * 0.52, R.yS - 0.5), v(sd * R.cw * 0.5, R.yW - 4)], 2.4);
        for (const x of [-10, -6, 7, 11]) X.ring(v(x, R.yW - 9.5), 1.5, 0.7); X.line([v(-R.nw, R.neckY - 1), v(-4, R.chestY - 6)], 0.5); X.poly([v(-6.5, R.chestY - 6), v(-1.5, R.chestY - 6), v(-1.5, R.chestY - 12), v(-6.5, R.chestY - 12)]); X.line([v(0, R.neckY + 3), v(0, R.yW - 4)], 0.5); },
      (F, N, X) => { const R = sideRig(b, H); sideBody(F, R, { footScale: 1.06 }); shoeS(N, R, 1.2, 0.07 * H, 1);
        N.fill(wrapS(R, { y0: R.yW, y1: 0.07 * H, padF: 1.4, padB: 1.4 }), 0.5); N.fill(ell(v(R.fr(R.kneeY) + 1.6, R.kneeY), 4, 6.5));
        N.fill(wrapS(R, { y0: R.yS + 0.012 * H, y1: R.yW - 4, padF: 1.6, padB: 1.6, collar: [R.fr(R.neckY) + 1.6, R.bk(R.neckY) - 1.6, R.neckY + 3.2] }), 0.5);
        N.fill(wrapS(R, { y0: R.yS + 0.004 * H, y1: R.yW - 7, padF: 4.2, padB: 4.6, collar: [R.fr(R.neckY) + 2.6, R.bk(R.neckY) - 2.8, R.neckY] }), 0.5);
        for (const y of [R.chestY - 0.02 * H, R.yW - 3]) X.line([v(R.fr(y) + 4.2, y), v(R.bk(y) - 4.6, y)], 2.6);
        sideArm(N, R, { w: [0.056 * H * b.arm + 2.4, 0.044 * H * b.arm + 2.4, 0.034 * H * b.arm + 2.4], noHand: true });
        handS(N, R, 0.6); { const c = sArm(R, 2.45); X.op = 0.5; X.cap(v(c.x, 1), v(c.x, 141), 4.2, 4.6); X.cap(v(c.x, 139), v(c.x, 152), 5.6, 5.2); X.cap(v(c.x, 150), v(c.x, 210), 4.4, 4.2); X.op = 1; }
        const h = R.hd; N.fill([h(-0.5, -0.12), h(-0.46, 0.3), h(-0.16, 0.52), h(0.18, 0.52), h(0.4, 0.36), h(0.42, 0.18), h(0.1, 0.16), h(-0.3, 0.0)], 0.7);
        N.fill(ribbon([h(-0.06, 0.16), h(-0.1, 0.4), h(-0.14, 0.58)], 2.6)); N.fill(ell(h(-0.05, -0.02), 0.17 * R.hh, 0.23 * R.hh)); },
      (F, N, X) => { const R = frontRig(b, H); frontBody(F, R); legs(N, R); fleece(N, R); vest(N, R); hammer(N, R, -1); capF(N, R, true);
        const c = armPt(R, 'L', 2.45); forkF(N, c.x); handF(N, R, 'R', 0.6); handF(N, R, 'L', 0.6);
        X.line([v(-R.cw - 1, R.yS - 2), v(R.wa + 2, R.yW - 6)], 2.6); X.line([v(R.cw + 1, R.yS - 2), v(-R.wa - 2, R.yW - 6)], 2.6); X.line([v(-R.hwAt(R.yW - 3) - 4.2, R.yW - 3), v(R.hwAt(R.yW - 3) + 4.2, R.yW - 3)], 2.6); }),
  };
})();

// ───────── batch 2: Ossuary, Redline, Tin Prophet, Velvet Hammer, Ledger, Ninefold ─────────
const rrect = (c, hw, hh, r) => { const pts = []; for (const [cx, cy, a0] of [[hw - r, hh - r, 0], [-(hw - r), hh - r, 90], [-(hw - r), -(hh - r), 180], [hw - r, -(hh - r), 270]]) for (let a = a0; a <= a0 + 90; a += 15) pts.push(v(c.x + cx + Math.cos(a * D) * r, c.y + cy + Math.sin(a * D) * r)); return pts; };
const sdOf = (k) => (k === 'R' ? -1 : 1); // front-view x side of an arm key
const outward = (R, k, t) => { const a = armPt(R, k, t), d = norm(sub(armPt(R, k, t + 0.02), a)); return { a, d, n: mul(perp(d), sdOf(k)) }; };
const across = (R, k, t, w) => { const { a, d } = outward(R, k, t), n = mul(perp(d), w / 2); return [add(a, n), sub(a, n)]; };
// a tapering blade along axis d from base, its tip curling toward nf by `hook` cm
const blade = (base, d, nf, L, hook, w0) => {
  const n = 16, C = [];
  for (let i = 0; i <= n; i++) { const s = i / n; C.push(add(add(base, mul(d, L * s)), mul(nf, hook * s * s * s))); }
  const A = [], B = [];
  for (let i = 0; i < n; i++) { const s = i / n, nn = perp(norm(sub(C[i + 1], C[Math.max(0, i - 1)]))), w = (w0 * Math.pow(1 - s, 0.7) + 0.5) / 2; A.push(add(C[i], mul(nn, w))); B.push(sub(C[i], mul(nn, w))); }
  return [...A, S(C[n].x, C[n].y), ...B.reverse()];
};
// an arc of alternating radii (curls): angle 0 = straight up, clockwise
const bumpyCap = (c, rx, ry, a0, a1, step = 12, inset = 0.92, dx = 0, dy = 0) => { const pts = []; for (let a = a0, i = 0; a <= a1; a += step, i++) { const r = i % 2 ? 1 : inset; pts.push(v(c.x + dx + Math.sin(a * D) * rx * r, c.y + dy + Math.cos(a * D) * ry * r)); } return pts; };

// OSSUARY 186 · bone hooks along the outer forearms, brass corselet yoke, suit rolled to the waist, barefoot
TURN.ossuary = (() => {
  const j = sheetJSON('ossuary'), H = j.height, b = buildOf(j);
  const suitF = (N, R, front) => { N.fill(trousersF(R, { y0: R.yH + 3, hemY: R.ankY + 3, pads: [2.6, 4.2, 4.6] }), 0.5);
    for (const k of ['R', 'L']) N.fill(legWrapF(R, k, R.ankY + 9, R.ankY + 3, 5.6), 0.4);
    const w = R.hwAt(R.yH) + 4; N.fill([v(-w, R.yH + 7), v(w, R.yH + 7), v(w + 1.2, R.yH + 2), v(w, R.yH - 3), v(-w, R.yH - 3), v(-w - 1.2, R.yH + 2)], 0.7);
    if (front) { N.fill(ribbon([v(-1, R.yH - 1), v(-4, R.yH - 18), v(-6.5, R.yH - 35)], 8.5)); N.fill(ribbon([v(3, R.yH - 1), v(6.5, R.yH - 16), v(9.5, R.yH - 31)], 8)); N.fill(ell(v(1.2, R.yH + 1.5), 5.4, 4.6)); } };
  const vestF = (N, X, R) => { N.fill(wrapF(R, { y0: R.yS + 0.006 * H, y1: R.yH + 4, padFn: (y) => (y > R.yS - 0.04 * H ? -4.6 : 0.8), collar: [R.nw + 1, R.neckY + 1] }), 0.5);
    for (const [x, y] of [[-6, R.chestY - 6], [5, R.yW + 6], [-3, R.yW - 4]]) X.ring(v(x, y), 1.3, 0.5); };
  const yokeF = (N, X, R) => { const r = [v(R.nw + 4.5, R.neckY + 1.5), v(R.sw - 4, R.yS + 0.02 * H), v(R.sw + 1.5, R.yS + 0.002 * H), v(R.sw + 1, R.yS - 0.03 * H), v(R.cw * 0.85, R.yS - 0.07 * H), v(R.cw * 0.4, R.yS - 0.086 * H), v(0, R.yS - 0.09 * H)];
    N.fill([...r, ...mirror(r).reverse().slice(1)], 0.5); N.fill([v(-R.nw - 2.6, R.neckY + 6.5), v(R.nw + 2.6, R.neckY + 6.5), v(R.nw + 2.6, R.neckY - 0.5), v(-R.nw - 2.6, R.neckY - 0.5)], 0.3);
    const cy = R.yS + 0.01 * H, rx = R.sw - 1, ry = 0.1 * H; for (let i = 0; i < 7; i++) { const a = (200 + i * (140 / 6)) * D; X.circle(v(Math.cos(a) * rx * 0.88, cy + Math.sin(a) * ry * 0.8), 0.9); }
    for (const y of [R.neckY + 1.5, R.neckY + 3.5]) X.line([v(-R.nw - 2.6, y), v(R.nw + 2.6, y)], 0.45); };
  const bladesF = (N, R) => { for (const k of ['R', 'L']) { const { a, d, n } = outward(R, k, 1.02); N.fill(blade(add(a, mul(n, 0.023 * H * b.arm + 1.4)), d, n, 54, 6, 8.5), 0.6); } };
  const scars = (X, R, back) => { const c = R.headC; X.line([add(c, v(-R.hw * 0.5, (back ? 0.05 : 0.38) * R.hh)), add(c, v(R.hw * 0.2, (back ? 0.3 : 0.47) * R.hh))], 0.5); X.line([add(c, v(R.hw * 0.35, (back ? -0.1 : 0.3) * R.hh)), add(c, v(R.hw * 0.7, (back ? 0.2 : 0.42) * R.hh))], 0.5); };
  return { H, name: 'Ossuary',
    notes: ['Canvas diving suit #5e665a rolled down to the hips in a thick band, the empty arms knotted round his middle and hanging at the front; wide legs with rolled cuffs at the ankle; barefoot', 'Sleeveless dark knit vest #2a2826, holed, tight. Brass helmet corselet #b08a3c bolted round the neck with NO helmet: a broad flat yoke over the shoulders, 12 wing-nut studs round the rim (about half show from each side), a threaded neck ring', 'Bone blades #e4d8c0 along the OUTSIDE of each forearm, from the elbow to well past the fist, curving FORWARD into a hook (clearest in the side view). Never from the knuckles, never three', 'Shaved head, a few days\u2019 shadow, old pale scars across the scalp; long pale scars along the outer forearms where the blades come out'],
    ...W3(
      (F, N, X) => { const R = frontRig(b, H); frontBody(F, R); suitF(N, R, true); vestF(N, X, R); yokeF(N, X, R); bladesF(N, R); scars(X, R, false); },
      (F, N, X) => { const R = sideRig(b, H); sideBody(F, R);
        N.fill(wrapS(R, { y0: R.yH + 3, y1: R.ankY + 3, padF: 2.6, padB: 2.6, flareF: 2, flareB: 2 }), 0.5); N.fill(wrapS(R, { y0: R.ankY + 9, y1: R.ankY + 3, padF: 5.2, padB: 5.2, n: 4 }), 0.4);
        N.fill(ribbon([v(R.fr(R.yH) + 3, R.yH), v(R.fr(R.yH - 16) + 4.5, R.yH - 17), v(R.fr(R.yH - 30) + 5.5, R.yH - 32)], 8));
        N.fill(wrapS(R, { y0: R.yH + 7, y1: R.yH - 3, padF: 4.6, padB: 4.6, n: 4 }), 0.7);
        N.fill(wrapS(R, { y0: R.yS + 0.004 * H, y1: R.yH + 4, padF: 0.8, padB: 0.8, collar: [R.fr(R.neckY) + 1, R.bk(R.neckY) - 1, R.neckY + 1] }), 0.5);
        N.fill([v(R.fr(R.yS - 0.09 * H) + 1.2, R.yS - 0.09 * H), v(R.fr(R.yS - 0.02 * H) + 2, R.yS - 0.02 * H), v(R.fr(R.neckY) + 3.4, R.neckY + 1.5), v(R.bk(R.neckY) - 3.4, R.neckY + 1.5), v(R.bk(R.yS - 0.02 * H) - 2, R.yS - 0.02 * H), v(R.bk(R.yS - 0.09 * H) - 1.2, R.yS - 0.09 * H), v(-0.02 * H, R.yS - 0.035 * H), v(0.02 * H, R.yS - 0.035 * H)], 0.5);
        N.fill([v(R.bk(R.neckY) - 2.6, R.neckY + 6.5), v(R.fr(R.neckY) + 2.6, R.neckY + 6.5), v(R.fr(R.neckY) + 2.6, R.neckY - 0.5), v(R.bk(R.neckY) - 2.6, R.neckY - 0.5)], 0.3);
        for (let i = 0; i < 5; i++) X.circle(v(R.bk(R.yS) * 0.8 + i * ((R.fr(R.yS) * 0.8 - R.bk(R.yS) * 0.8) / 4), R.yS - 0.03 * H - Math.abs(i - 2) * 1.6), 0.9);
        sideArm(N, R, {}); { const d = norm(sub(R.wrN, R.elbN)); N.fill(blade(add(R.elbN, mul(perp(d), -1)), d, perp(d), 50, 20, 8.5), 0.6); }
        const h = R.hd; X.line([h(-0.1, 0.48), h(-0.36, 0.3)], 0.5); X.line([h(0.1, 0.46), h(-0.04, 0.3)], 0.5); },
      (F, N, X) => { const R = frontRig(b, H); frontBody(F, R); suitF(N, R, false); vestF(N, X, R); yokeF(N, X, R); bladesF(N, R); scars(X, R, true); }),
  };
})();

// REDLINE 166 · stacks off an aero hump, high ponytail, racing leathers with white side panels
TURN.redline = (() => {
  const j = sheetJSON('redline'), H = j.height, b = buildOf(j, { bust: 0.5 });
  const bootTop = (R0) => R0.ankY + 0.06 * H;
  const leathersF = (N, X, R) => { N.fill(trousersF(R, { y0: R.yW, hemY: bootTop(R), pads: [1.2, 1.6, 1.8] }), 0.5);
    N.fill(wrapF(R, { y0: R.yS + 0.012 * H, y1: R.yC - 1, pad: 1.2, collar: [R.nw + 1.4, R.neckY + 3] }), 0.5);
    const w0 = 0.056 * H * b.arm + 2.2, w1 = 0.03 * H * b.arm + 2.4;
    for (const k of ['R', 'L']) { sleeve(N, R, k, 0, 2, w0, w1); handF(N, R, k, 0.8); N.fill(legWrapF(R, k, bootTop(R), R.ankY + 1, 1.6), 0.25); shoeF(N, R, k, 0.07 * H, 0.03 * H); }
    // grey = the WHITE livery panels: torso sides, outer arms, outer legs
    for (const sd of [-1, 1]) { const ys = [R.yS - 0.07 * H, R.chestY, R.yW, R.yH, R.yC + 1]; X.fill([...ys.map((y) => v(sd * (R.hwAt(y) + 1.2), y)), ...ys.slice().reverse().map((y) => v(sd * (R.hwAt(y) - 3.6), y))], 0.3);
      const ls = [R.yH - 4, R.kneeY + 8, R.kneeY - 8, bootTop(R) + 1]; X.fill([...ls.map((y) => v(sd * (R.hwAt(y) + 1.4), y)), ...ls.slice().reverse().map((y) => v(sd * (R.hwAt(y) - 2.6), y))], 0.3); }
    for (const k of ['R', 'L']) { const A = [], B = []; for (let t = 0.12; t <= 1.92; t += 0.15) { const { a, n } = outward(R, k, t), w = w0 + ((w1 - w0) * t) / 2; A.push(add(a, mul(n, w / 2))); B.push(add(a, mul(n, w / 2 - 2.6))); } X.fill([...A, ...B.reverse()], 0.3); }
    for (const sd of [-1, 1]) N.fill(ell(v(sd * (R.hwAt(R.kneeY) + 1.9), R.kneeY), 3.2, 5.6));
    X.line([v(-R.hwAt(R.yW - 1) - 1.2, R.yW - 1), v(R.hwAt(R.yW - 1) + 1.2, R.yW - 1)], 2); };
  const helmet = (N, X, R, sd) => { const c = v(sd * (R.hwAt(R.yH) + 12), R.yH - 13); X.line([v(sd * (R.hwAt(R.yW) + 1), R.yW - 1), add(c, v(-sd * 3, 13))], 0.9); N.fill(ell(c, 13, 14)); X.line([add(c, v(-10, 3)), add(c, v(0, 7)), add(c, v(10, 3))], 1.2, true); X.line([add(c, v(-sd * 8, -6)), add(c, v(sd * 6, -10))], 1.4); };
  const stacksF = (F, R) => { for (const sd of [-1, 1]) F.poly([v(sd * 5.2, R.neckY - 2), v(sd * 10.8, R.neckY - 2), v(sd * 10.8, R.neckY + 30), v(sd * 5.2, R.neckY + 33)]); };
  const hairF = (N, R) => { const c = R.headC, hw = R.hw, hh = R.hh; N.fill(ell(add(c, v(0, 0.5 * hh + 2.4)), 5.2, 4.4)); N.fill([add(c, v(-hw - 0.5, -0.02 * hh)), add(c, v(-hw * 0.93, 0.32 * hh)), add(c, v(0, 0.52 * hh)), add(c, v(hw * 0.93, 0.32 * hh)), add(c, v(hw + 0.5, -0.02 * hh)), add(c, v(hw * 0.8, 0.22 * hh)), add(c, v(0, 0.32 * hh)), add(c, v(-hw * 0.8, 0.22 * hh))]); };
  return { H, name: 'Redline',
    notes: ['One-piece race leathers #c41a24 with WHITE panels #f2f2f0 down the torso sides, outer arms and outer legs (shown grey here); perforations; black number 26 on the hip; scuffed grey on the left side', 'Curved black aero hump behind the neck carrying twin short chrome exhaust stacks (30 cm), near vertical, angle-cut mouths, heat-blued ends', 'Long dark curly hair in a HIGH tight ponytail with a red streak at the front; three silver hoops in the left ear; St Christopher medal', 'Black knee-slider pucks on the outer knees; fingerless driving gloves with carbon knuckles; low racing boots with toe sliders; temperature gauge on the left forearm; helmet NEVER worn, hanging from the belt at the left hip'],
    ...W3(
      (F, N, X) => { const R = frontRig(b, H); stacksF(F, R); frontBody(F, R); leathersF(N, X, R); helmet(N, X, R, 1); hairF(N, R);
        { const { a, n } = outward(R, 'L', 1.5); N.fill(circ(add(a, mul(n, 0.4)), 3.6, 16)); X.line([add(a, mul(n, 0.4)), add(add(a, mul(n, 0.4)), v(2, 2))], 0.5); }
        X.line([add(R.headC, v(1.4, 0.3 * R.hh)), add(R.headC, v(0.6, 0.52 * R.hh))], 1.6); for (const k of [0, 1, 2]) X.ring(add(R.headC, v(R.hw + 0.9, (-0.08 - k * 0.07) * R.hh)), 1, 0.4);
        X.ring(v(0, R.chestY + 1), 1.4, 0.5); X.line([v(-R.nw * 0.8, R.neckY), v(0, R.chestY + 2.4), v(R.nw * 0.8, R.neckY)], 0.3); },
      (F, N, X) => { const R = sideRig(b, H); sideBody(F, R); const bt = bootTop(R);
        N.fill(wrapS(R, { y0: R.yW, y1: bt, padF: 1.2, padB: 1.2 }), 0.5); N.fill(wrapS(R, { y0: R.yS + 0.012 * H, y1: R.yC - 1, padF: 1.2, padB: 1.2, collar: [R.fr(R.neckY) + 1.4, R.bk(R.neckY) - 1.4, R.neckY + 3] }), 0.5);
        N.fill(wrapS(R, { y0: bt, y1: R.ankY + 1, padF: 1.6, padB: 1.6, n: 4 }), 0.3); shoeS(N, R, 0.6, 0.05 * H, 0.6);
        { const ys = [R.yS - 0.07 * H, R.chestY, R.yW, R.yH, R.yC, R.kneeY + 8, R.kneeY - 8, bt + 1], m = (y) => (R.fr(y) + R.bk(y)) / 2; X.fill([...ys.map((y) => v(m(y) + 2.6, y)), ...ys.slice().reverse().map((y) => v(m(y) - 2.6, y))], 0.3); }
        N.fill(circ(v((R.fr(R.kneeY) + R.bk(R.kneeY)) / 2, R.kneeY), 5, 18)); X.line([v(R.fr(R.yW - 1) + 1.2, R.yW - 1), v(R.bk(R.yW - 1) - 1.2, R.yW - 1)], 2);
        N.fill([v(R.bk(R.neckY + 2) + 0.5, R.neckY + 3), v(R.bk(R.neckY) - 6, R.neckY), v(R.bk(R.yS - 0.03 * H) - 8.5, R.yS - 0.03 * H), v(R.bk(R.yS - 0.09 * H) - 4.5, R.yS - 0.09 * H), v(R.bk(R.yS - 0.12 * H) + 0.5, R.yS - 0.12 * H)], 0.8);
        const h = R.hd; N.fill([h(-0.46, -0.02), h(-0.4, 0.32), h(-0.14, 0.51), h(0.18, 0.49), h(0.36, 0.34), h(0.16, 0.3), h(-0.16, 0.16), h(-0.34, -0.04)]);
        N.fill(ribbon([h(-0.28, 0.48), h(-0.62, 0.46), h(-0.8, 0.2), v(R.bk(R.neckY) - 11, R.neckY - 4), v(R.bk(R.yS - 0.06 * H) - 10, R.yS - 0.13 * H)], 9));
        { const x = R.bk(R.neckY) - 4.5, y0 = R.neckY - 2; N.poly([v(x - 2.8, y0), v(x + 2.8, y0), S(x + 1.3, y0 + 30), S(x - 4.3, y0 + 33)]); X.line([v(x + 1.3, y0 + 30), v(x - 4.3, y0 + 33)], 0.8); }
        sideArm(N, R, { w: [0.056 * H * b.arm + 2.2, 0.044 * H * b.arm + 2.3, 0.03 * H * b.arm + 2.4], noHand: true }); handS(N, R, 0.8);
        { const A = [], B = []; for (let t = 0.12; t <= 1.92; t += 0.15) { const a = sArm(R, t), n = perp(norm(sub(sArm(R, t + 0.02), a))); A.push(add(a, mul(n, 1.4))); B.push(add(a, mul(n, -1.4))); } X.fill([...A, ...B.reverse()], 0.3); }
        X.line([h(0.3, 0.32), h(-0.2, 0.48)], 1.6); },
      (F, N, X) => { const R = frontRig(b, H); frontBody(F, R); leathersF(N, X, R); helmet(N, X, R, -1);
        N.fill(ell(v(0, R.yS - 0.02 * H), 12, 10.5)); for (const sd of [-1, 1]) N.poly([v(sd * 6.5 - 2.8, R.yS - 0.02 * H), v(sd * 6.5 + 2.8, R.yS - 0.02 * H), v(sd * 6.5 + 2.8, R.neckY + 31), v(sd * 6.5 - 2.8, R.neckY + 34)]);
        const c = R.headC; N.fill([add(c, v(-R.hw - 0.5, -0.3 * R.hh)), add(c, v(-R.hw - 0.6, 0.2 * R.hh)), add(c, v(0, 0.52 * R.hh)), add(c, v(R.hw + 0.6, 0.2 * R.hh)), add(c, v(R.hw + 0.5, -0.3 * R.hh)), add(c, v(0, -0.38 * R.hh))]);
        N.fill(ribbon([add(c, v(0, 0.42 * R.hh)), add(c, v(0.6, 0.0)), v(-0.4, R.neckY - 4), v(0.8, R.yS - 0.13 * H)], 9)); N.fill(ell(add(c, v(0, 0.44 * R.hh)), 3.4, 2.4));
        { const { a, n } = outward(R, 'R', 1.5); N.fill(circ(add(a, mul(n, 0.4)), 3.6, 16)); } }),
  };
})();

// TIN PROPHET 222 · an inverted bronze bell from shoulders to waist, halo, faceless head, lancet window, mismatched arms
TURN.tin_prophet = (() => {
  const j = sheetJSON('tin_prophet'), H = j.height, hh = H / 7.4, hc = v(0, H - hh * 0.5), hrx = hh * 0.36;
  // right half of the bell, top to bottom: domed top, lipped rim at the shoulders, sound bow, waist, rounded crown at the waist rings
  const bellR = [v(0, 188.5), v(14, 188), v(27, 186.3), v(37, 184.8), S(43.5, 183.4), S(44, 180.6), v(39.5, 179.4), v(37.5, 173), v(34.5, 164), v(30.5, 155), v(25.5, 147), v(21, 141.5), v(17, 138.4), v(12, 136.6), v(0, 136)];
  const bellAt = (y) => { for (let i = 7; i < bellR.length - 1; i++) if (y <= bellR[i].y && y >= bellR[i + 1].y) { const a = bellR[i], c = bellR[i + 1]; return a.x + ((c.x - a.x) * (a.y - y)) / (a.y - c.y); } return 12; };
  const bell = (F, k = 1) => { const r = bellR.map((p) => (p.sharp ? S(p.x * k, p.y) : v(p.x * k, p.y))); F.fill([...r, ...mirror(r).reverse()], 0.7); };
  const halo = (F) => { annulus(F, hc, 25, 3.6); for (let i = 0; i < 24; i++) { const a = i * 15 * D, d = v(Math.sin(a), Math.cos(a)), n = perp(d);
    if (i % 2 === 0) F.poly([add(add(hc, mul(d, 26.5)), mul(n, 1.7)), add(hc, mul(d, 45)), add(add(hc, mul(d, 26.5)), mul(n, -1.7))]);
    else { const pts = []; for (let s = 0; s <= 8; s++) { const r = 26.5 + (s / 8) * 15.5; pts.push(add(add(hc, mul(d, r)), mul(n, Math.sin(s * 1.4) * 1.3))); } F.fill(ribbon(pts, 1.8)); } } };
  const rings = (N, k = 1) => { for (let i = 0; i < 7; i++) { const y = 135.5 - i * 4.6, w = (i % 2 ? 11 : 12.4) * k; N.fill([v(-w, y), v(w, y), v(w + 0.8, y - 2.3), v(w, y - 4.8), v(-w, y - 4.8), v(-w - 0.8, y - 2.3)], 0.5); }
    N.fill([v(-17 * k, 103.5), v(17 * k, 103.5), v(15 * k, 94), v(-15 * k, 94)], 0.4); };
  const legsF = (F, N, X, xs, side) => { for (const x of xs) { const xk = x * 1.08; F.cap(v(x, 96), v(xk, 63), 5, 4.6); F.cap(v(xk, 63), v(xk, 12), 4.6, 4.2);
    N.fill(box(v(x, 92), v(x * 1.06, 70), 10), 0.3); N.fill(box(v(xk, 56), v(xk, 17), 9.4), 0.3); N.fill(side ? ell(v(xk, 63), 2.6, 6.2) : circ(v(xk, 63), 6.2, 18));
    N.fill([v(xk - 10.5, 12), v(xk + 10.5, 12), v(xk + 10.5, 0), v(xk - 10.5, 0)], 0.1); for (const sx of [-6.5, 6.5]) X.circle(v(xk + sx, 6), 1); for (const y of [88, 76, 50, 34, 22]) X.circle(v(x * 1.04, y), 0.7); } };
  const bellFist = (N, X, w) => { N.fill(ell(w, 6.5, 3.2)); const r = [v(0, -1.5), v(8, -2.5), v(11.5, -8), v(13, -19), v(15, -31), S(18.5, -39.5), S(17.5, -41.5), v(0, -40.5)].map((p) => (p.sharp ? S(w.x + p.x, w.y + p.y) : v(w.x + p.x, w.y + p.y)));
    N.fill([...r, ...r.slice().reverse().map((p) => (p.sharp ? S(2 * w.x - p.x, p.y) : v(2 * w.x - p.x, p.y)))], 0.7); X.circle(v(w.x, w.y - 38.5), 3); X.line([v(w.x, w.y - 8), v(w.x, w.y - 35)], 0.8); X.line([v(w.x - 15, w.y - 33.5), v(w.x + 15, w.y - 33.5)], 0.6); };
  const blessHand = (N, X, w, sd) => { N.fill([v(w.x - 7, w.y), v(w.x + 7, w.y), v(w.x + 9, w.y - 14), v(w.x - 9, w.y - 14)], 0.4);
    for (let i = 0; i < 4; i++) { const x0 = w.x - 6.3 + i * 4.2, x1 = w.x - 7.5 + i * 5; N.cap(v(x0, w.y - 13), v(x1, w.y - 34), 3.4, 2.8); for (let s = 1; s < 5; s++) { const p = lerp(v(x0, w.y - 13), v(x1, w.y - 34), s / 5); X.line([add(p, v(-1.3, 0)), add(p, v(1.3, 0))], 0.4); } }
    N.cap(v(w.x - sd * 8, w.y - 5), v(w.x - sd * 14, w.y - 15), 3.4, 3); X.circle(v(w.x, w.y - 7), 3); };
  const armF = (N, X, sd, kind) => { const s = v(sd * 39, 178.5), e = v(sd * 44, 137), w = v(sd * 47.5, 104); annulus(N, s, 5.6, 2.6);
    N.cap(s, e, 7.5, 6.5); N.cap(e, w, 6.5, 5.6); N.fill(box(lerp(s, e, 0.18), lerp(s, e, 0.85), 10.5), 0.3); N.fill(box(lerp(e, w, 0.12), lerp(e, w, 0.85), 9.5), 0.3); N.fill(circ(e, 4.6, 16));
    if (kind === 'bell') { annulus(N, v(w.x, w.y + 1), 4.4, 2.2); bellFist(N, X, w); } else blessHand(N, X, w, sd); };
  const spareArms = (N, X) => { for (const sd of [-1, 1]) { N.fill(box(v(sd * 13.5, 126), v(sd * 14.5, 99), 4.8), 0.3); N.fill(box(v(sd * 18, 100), v(sd * 18.5, 121), 4.4), 0.3); X.circle(v(sd * 13.5, 126), 1.1);
    for (const dx of [-1.6, 0, 1.6]) X.line([v(sd * 18.5 + dx, 121), v(sd * 18.5 + dx, 124.5)], 0.6); } };
  const tabard = (N, X, w0, w1) => { const top = 136.5, bot = 38; N.fill([v(-w0, top), v(w0, top), v(w1, bot + 3), ...jag(v(w1, bot), v(-w1, bot), 10, 3), v(-w1, bot + 3)], 0.2); outline(X, [v(-w0 + 2, top - 2.5), v(w0 - 2, top - 2.5), v(w1 - 2, bot + 5), v(-w1 + 2, bot + 5)], 0.6); };
  const handBell = (N, X, x) => { X.line([v(x - 6 * Math.sign(x), 99), v(x, 95)], 0.6); N.fill([v(x - 2.4, 95), v(x + 2.4, 95), v(x + 4.6, 80), v(x - 4.6, 80)], 0.5); };
  const lancet = (X) => { const w = 7, y0 = 143, ys = 165, r = 14, right = [v(w, y0), v(w, ys)]; for (let a = 0; a <= 60; a += 6) right.push(v(w - r + r * Math.cos(a * D), ys + r * Math.sin(a * D)));
    X.op = 0.6; X.fill([...right, ...mirror(right).reverse().slice(1)], 0); X.op = 1; X.line([v(0, y0), v(0, ys + 11)], 0.9); X.line([v(-w, ys - 9), v(w, ys - 9)], 0.5); };
  const bellows = (N, X, x, w) => { N.fill([v(x - w, 178), v(x + w, 178), v(x + w * 0.8, 144), v(x - w * 0.8, 144)], 0.4); for (let y = 173; y > 147; y -= 4.5) X.line([v(x - w * 0.85, y), v(x + w * 0.85, y)], 0.5); N.cap(v(x, 144), v(x, 131), 3.6, 2.4); };
  return { H, name: 'Tin Prophet',
    notes: ['Not a body: the chest is an INVERTED bronze bell #6e4a2a (enamel worn to metal, verdigris), its lipped rim across the shoulders, narrowing to the waist; seven tin waist rings; plated rod legs, disc knees, square stone plinth feet with old iron bolts. Hovers 15-20 cm in play; drawn standing here', 'A tall pointed LANCET window of stained glass (14×34 cm, leaded, one mullion) at the sternum. Never round', 'Smooth faceless tin oval head with a centre seam and a few rivets; monstrance halo behind it, 90 cm across, 24 rays alternating straight and wavy on a ring (edge-on in the side view)', 'Default arms: cast bell fist (40 cm, clapper inside) on a socket ring on the RIGHT; broad open hand with long 5-segment tin fingers and a small bell in the palm on the LEFT. Spare arms folded on hooks on the waist rings; brass hand bell on the hip; crimson tabards #7a2a2a front and back, bell to shins; two leather-and-brass bellows on the back, nozzles down; a bellows vent in each heel'],
    ...W3(
      (F, N, X) => { halo(F); bell(F); F.cap(v(0, 186), v(0, 194), 8, 7.4); legsF(F, N, X, [-9, 9], false); rings(N); spareArms(N, X); tabard(N, X, 8.5, 10.5); handBell(N, X, 24);
        armF(N, X, -1, 'bell'); armF(N, X, 1, 'hand'); N.fill(ell(hc, hrx, hh * 0.5)); X.line([v(0, H - 2), v(0, H - hh + 2)], 0.5); for (const y of [H - 6, hc.y, H - hh + 6]) { X.circle(v(-2, y), 0.6); X.circle(v(2, y), 0.6); }
        lancet(X); X.line([v(-39, 181.5), v(39, 181.5)], 0.5); },
      (F, N, X) => { F.poly(box(v(-14.5, hc.y - 45), v(-14.5, hc.y + 45), 3)); F.fill(ell(v(-14.5, hc.y), 2.6, 27)); bell(F, 0.86); F.cap(v(0, 186), v(0, 194), 8, 7.4); legsF(F, N, X, [0.001], true);
        bellows(N, X, -bellAt(160) * 0.86 - 4, 5); X.circle(v(-7.5, 6), 2.2);
        rings(N, 0.95); N.fill([v(11.8, 136.5), v(14.4, 136.5), v(16.4, 41), v(13.6, 41)], 0.2); N.fill([v(-11.8, 136.5), v(-14.4, 136.5), v(-16.4, 41), v(-13.6, 41)], 0.2);
        N.fill(ell(v(1.5, hc.y), hh * 0.42, hh * 0.5));
        const s = v(0, 178.5), e = v(-2, 137), w = v(2.5, 104); annulus(N, s, 5.6, 2.6); N.cap(s, e, 7.5, 6.5); N.cap(e, w, 6.5, 5.6); N.fill(box(lerp(s, e, 0.18), lerp(s, e, 0.85), 10.5), 0.3); N.fill(box(lerp(e, w, 0.12), lerp(e, w, 0.85), 9.5), 0.3); N.fill(circ(e, 4.6, 16)); annulus(N, v(w.x, w.y + 1), 4.4, 2.2); bellFist(N, X, w); },
      (F, N, X) => { halo(F); bell(F); F.cap(v(0, 186), v(0, 194), 8, 7.4); legsF(F, N, X, [-9, 9], false); rings(N); spareArms(N, X); tabard(N, X, 8.5, 10.5); handBell(N, X, -24);
        for (const sd of [-1, 1]) bellows(N, X, sd * 15, 7.5);
        armF(N, X, 1, 'bell'); armF(N, X, -1, 'hand'); N.fill(ell(hc, hrx, hh * 0.5)); X.line([v(-39, 181.5), v(39, 181.5)], 0.5); }),
  };
})();

// VELVET HAMMER 172 · heavy robe to the knee, silver curl crown, towel, long pile maul
TURN.velvet_hammer = (() => {
  const j = sheetJSON('velvet_hammer'), H = j.height, b = buildOf(j, { bust: 0.6 }), hem = 0.285 * H + 2, O = { armSpread: 21 };
  const bootsF = (N, R) => { for (const k of ['R', 'L']) { N.fill(legWrapF(R, k, R.kneeY + 1, R.kneeY - 6, 1.2), 0.2); N.fill(legWrapF(R, k, 0.2 * H, R.ankY + 1, 1.8), 0.25); N.fill(legWrapF(R, k, 0.2 * H + 3, 0.2 * H - 0.5, 2.8), 0.2); shoeF(N, R, k, 0.075 * H, 0.032 * H); } };
  const robeF = (N, X, R, front) => { N.fill(wrapF(R, { y0: R.yS + 0.012 * H, y1: hem, pad: 3, flare: 5, collar: [R.nw + 3.2, R.neckY + 3.5] }), 0.5);
    if (front) { N.fill([v(-R.nw - 2.6, R.neckY + 2), v(R.nw + 2.6, R.neckY + 2), v(2, R.yW + 2), v(-2, R.yW + 2)], 0.2);
      N.fill(ribbon([v(-R.nw - 2.8, R.neckY + 3), v(-R.cw * 0.42, R.chestY + 2), v(-1.2, R.yW + 1)], 6.5)); N.fill(ribbon([v(R.nw + 2.8, R.neckY + 3), v(R.cw * 0.42, R.chestY + 2), v(1.2, R.yW + 1)], 6.5));
      X.line([v(1.5, R.yW - 2), v(4.5, hem + 0.5)], 0.6);
      for (const sd of [-1, 1]) N.fill(ribbon([v(sd * (R.nw + 1.4), R.neckY + 5), v(sd * (R.nw + 3.4), R.neckY - 2), v(sd * R.cw * 0.34, R.chestY - 4)], 6.6));
      N.fill(ribbon([v(-R.nw - 1.4, R.neckY + 4), v(0, R.neckY + 6.4), v(R.nw + 1.4, R.neckY + 4)], 4)); }
    else { N.fill(ribbon([v(-R.nw - 3, R.neckY + 1), v(0, R.neckY + 5), v(R.nw + 3, R.neckY + 1)], 7.5)); N.fill(ribbon([v(-R.nw - 1.4, R.neckY + 5.5), v(0, R.neckY + 8.5), v(R.nw + 1.4, R.neckY + 5.5)], 4));
      for (const row of [R.chestY + 1, R.chestY - 5]) for (let i = 0; i < 6; i++) X.line([v(-12 + i * 4.4, row), v(-9.6 + i * 4.4, row)], 1.8); }
    const w = R.hwAt(R.yW) + 3.2; N.fill([v(-w, R.yW + 3), v(w, R.yW + 3), v(w, R.yW - 3), v(-w, R.yW - 3)], 0.3);
    if (front) { const kx = R.cw * 0.35; N.fill(ribbon([v(kx, R.yW - 2), v(kx + 2, R.yW - 16), v(kx + 3.5, R.yW - 30)], 5.5)); N.fill(ribbon([v(kx + 1.5, R.yW - 2), v(kx + 6, R.yW - 14), v(kx + 8.5, R.yW - 26)], 5)); N.fill(ell(v(kx, R.yW), 4, 3.6)); } };
  const armsF = (N, X, R) => { for (const k of ['R', 'L']) { sleeve(N, R, k, 0, 1.75, 0.068 * H * b.arm, 0.064 * H * b.arm); sleeve(N, R, k, 1.72, 2.02, 0.034 * H * b.arm + 1.8, 0.03 * H * b.arm + 2); handF(N, R, k, 1.1); for (const t of [2.2, 2.45, 2.7]) X.line(across(R, k, t, 7.5), 0.5); } };
  const hairF = (N, R, back) => { const c = R.headC, hw = R.hw, hh = R.hh;
    if (back) N.fill(bumpyCap(c, hw + 1.4, hh * 0.5 + 1.2, -100, 260, 11, 0.95), 0.8);
    else { N.fill([...bumpyCap(c, hw + 1.4, hh * 0.5 + 1.2, -98, 98, 11), add(c, v(hw * 0.72, 0.2 * hh)), add(c, v(0, 0.27 * hh)), add(c, v(-hw * 0.72, 0.2 * hh))], 0.8); for (const sd of [-1, 1]) N.fill(ell(v(sd * 3.4, R.H + 0.6), 2.6, 1.6)); } };
  const haftF = (N, X, x, y0) => { N.cap(v(x, y0), v(x, 133), 4.4, 4.4); N.fill([v(x - 2.8, 131), v(x + 2.8, 131), v(x + 2.8, 137), v(x - 2.8, 137)], 0.2); for (let y = y0 + 6; y < 128; y += 5) X.line([v(x - 2, y), v(x + 2, y + 2.4)], 0.4); };
  const maulFront = (N, X, x, sd) => { // standing head-down for scale; the cylinder lies across the haft, piston end outward
    N.fill([v(x - 22.5, 2), v(x + 22.5, 2), v(x + 22.5, 23), v(x - 22.5, 23)], 0.25); for (const dx of [-17, -2, 13]) N.fill([v(x + dx - 1.5, 0), v(x + dx + 1.5, 0), v(x + dx + 1.5, 25), v(x + dx - 1.5, 25)], 0.1);
    N.cap(v(x + sd * 22.5, 12.5), v(x + sd * 29, 12.5), 5, 5); N.fill([v(x + sd * 29, 3), v(x + sd * 32.5, 3), v(x + sd * 32.5, 22), v(x + sd * 29, 22)], 0.1);
    N.fill(circ(v(x - sd * 9, 26.5), 3, 14)); N.cap(v(x - sd * 16, 23), v(x - sd * 16, 28), 2.4, 2.4); X.line([v(x - sd * 9, 26.5), v(x - sd * 7.6, 27.9)], 0.5); haftF(N, X, x, 23); };
  return { H, name: 'Velvet Hammer',
    notes: ['Claret velvet ring robe #5c1426 to the knee: satin shawl collar, satin sash tied at the front with hanging ends, VELVET HAMMER stitched in faded gold across the back (grey dashes)', 'White towel round the neck; black vest top in the V; high-waisted black boxing shorts under the robe; high-laced greyed boxing boots, white socks rolled down, knee supports; boxer\u2019s hand wraps', 'Short silver curl set, a little flattened at the back; reading glasses pushed up on her head', 'Pile maul shown standing head-down for scale (in idle it rides over her shoulder, head up behind her, both fists on the haft): oak haft 110 cm in boxing tape, iron butt cap; brass steam-piston head 45 cm long, 21 cm across, 3 flange rings, piston rod and striking face at one end, gauge and valve. Never a short square hammer'],
    ...W3(
      (F, N, X) => { const R = frontRig(b, H, O); frontBody(F, R); bootsF(N, R); robeF(N, X, R, true); armsF(N, X, R); hairF(N, R, false); maulFront(N, X, armPt(R, 'R', 2.45).x, -1); handF(N, R, 'R', 1.1); },
      (F, N, X) => { const R = sideRig(b, H); sideBody(F, R);
        N.fill(wrapS(R, { y0: R.kneeY + 1, y1: R.kneeY - 6, padF: 1.2, padB: 1.2, n: 3 }), 0.2); N.fill(wrapS(R, { y0: 0.2 * H, y1: R.ankY + 1, padF: 1.8, padB: 1.8 }), 0.25); N.fill(wrapS(R, { y0: 0.2 * H + 3, y1: 0.2 * H - 0.5, padF: 2.8, padB: 2.8, n: 3 }), 0.2); shoeS(N, R, 0.8, 0.05 * H);
        N.fill(wrapS(R, { y0: R.yS + 0.012 * H, y1: hem, padF: 3, padB: 3.4, flareF: 4, flareB: 6, collar: [R.fr(R.neckY) + 3.5, R.bk(R.neckY) - 3.5, R.neckY + 4.5] }), 0.5);
        N.fill(ribbon([v(R.bk(R.neckY) - 2, R.neckY + 3), v(R.fr(R.neckY) + 2, R.neckY), v(R.fr(R.chestY + 6) + 2.5, R.chestY + 6), v(R.fr(R.chestY - 6) + 3, R.chestY - 6)], 6));
        N.fill(wrapS(R, { y0: R.yW + 3, y1: R.yW - 3, padF: 3.6, padB: 4, n: 3 }), 0.3); N.fill(ribbon([v(R.fr(R.yW) + 3, R.yW - 2), v(R.fr(R.yW - 14) + 5, R.yW - 16), v(R.fr(R.yW - 28) + 7, R.yW - 30)], 5));
        sideArm(N, R, { w: [0.068 * H * b.arm, 0.066 * H * b.arm, 0.064 * H * b.arm], to: 1.75, noHand: true }); N.cap(sArm(R, 1.72), sArm(R, 2.02), 0.034 * H * b.arm + 1.8, 0.03 * H * b.arm + 2);
        { const x = sArm(R, 2.45).x; N.fill(circ(v(x, 12.5), 12.5, 30)); N.fill(circ(v(x, 12.5), 10.5, 30)); X.ring(v(x, 12.5), 6, 0.6); X.circle(v(x, 12.5), 2.4); haftF(N, X, x, 25); }
        handS(N, R, 1.1); N.fill(bumpyCap(R.headC, R.hh * 0.5 + 1.2, R.hh * 0.5 + 1.2, -150, 60, 11, 0.92, -0.04 * R.hh, 0)); N.fill(ell(R.hd(0.12, 0.52), 3, 1.6)); },
      (F, N, X) => { const R = frontRig(b, H, O); frontBody(F, R); bootsF(N, R); robeF(N, X, R, false); armsF(N, X, R); hairF(N, R, true); maulFront(N, X, armPt(R, 'L', 2.45).x, 1); handF(N, R, 'L', 1.1); }),
  };
})();

// LEDGER 190 · fight dress (jacket off): waistcoat, rolled sleeves, striped trousers; the Roe door shield
TURN.ledger = (() => {
  const j = sheetJSON('ledger'), H = j.height, b = buildOf(j);
  const legs = (N, X, R) => { N.fill(trousersF(R, { y0: R.yW + 1, hemY: R.ankY + 2, pads: [1.2, 1.6, 1.8] }), 0.5); for (const k of ['R', 'L']) shoeF(N, R, k, 0.07 * H, 0.03 * H);
    for (const sd of [-1, 1]) for (const f of [0.25, 0.5, 0.75]) X.line([R.yC - 2, R.kneeY, R.ankY + 3].map((y) => v(sd * (R.innerAt(y) + (R.hwAt(y) - R.innerAt(y)) * f), y)), 0.35); };
  const shirt = (N, R) => { N.fill(wrapF(R, { y0: R.yS + 0.012 * H, y1: R.yW - 1, pad: 1, collar: [R.nw + 1.2, R.neckY + 4.5] }), 0.5); for (const k of ['R', 'L']) { sleeve(N, R, k, 0, 0.88, 0.056 * H * b.arm + 2, 0.046 * H * b.arm + 2); sleeve(N, R, k, 0.76, 0.94, 0.05 * H * b.arm + 4, 0.048 * H * b.arm + 4); } };
  const waistcoat = (N, X, R, front) => { const r = [v(R.nw + 1.6, R.neckY - 0.5), v(R.sw - 0.035 * H, R.yS + 0.005 * H), v(R.hwAt(R.yS - 0.075 * H) + 1, R.yS - 0.075 * H), v(R.hwAt(R.chestY) + 1.2, R.chestY), v(R.hwAt(R.yW) + 1.4, R.yW), v(R.hwAt(R.yW - 0.06 * H) + 1.4, R.yW - 0.06 * H)];
    if (front) { N.fill([v(0, R.chestY - 0.02 * H), ...r, S(2.6, R.yW - 0.09 * H), v(0, R.yW - 0.075 * H), S(-2.6, R.yW - 0.09 * H), ...mirror(r).reverse()], 0.3);
      for (let y = R.chestY - 0.03 * H; y > R.yW - 0.06 * H; y -= 5) X.circle(v(0, y), 0.8); X.line([v(-7, R.yW + 6), v(-2, R.yW + 2.5), v(5, R.yW + 5)], 0.5, true); }
    else N.fill([v(0, R.neckY - 3), ...r, v(0, R.yW - 0.06 * H), ...mirror(r).reverse()], 0.3); };
  const cravat = (N, R) => { N.fill(ell(v(0, R.neckY - 0.5), 3.4, 3)); N.fill([v(-2.4, R.neckY - 2), v(2.4, R.neckY - 2), v(3.2, R.chestY + 3), v(0, R.chestY + 0.5), v(-3.2, R.chestY + 3)], 0.4); };
  const hairFront = (N, X, R) => { const c = R.headC, hw = R.hw, hh = R.hh; N.fill([add(c, v(-hw - 0.7, 0.0)), add(c, v(-hw - 0.3, 0.36 * hh)), add(c, v(0, 0.5 * hh + 1.4)), add(c, v(hw + 0.3, 0.36 * hh)), add(c, v(hw + 0.7, 0.0)), add(c, v(hw * 0.82, 0.22 * hh)), add(c, v(hw * 0.35, 0.33 * hh)), S(c.x, c.y + 0.25 * hh), add(c, v(-hw * 0.35, 0.33 * hh)), add(c, v(-hw * 0.82, 0.22 * hh))], 0.7);
    for (const sd of [-1, 1]) X.line([add(c, v(sd * (hw + 0.1), 0.02 * hh)), add(c, v(sd * hw * 0.86, 0.26 * hh))], 1.2); };
  const beardFront = (N, R) => { const c = R.headC, hw = R.hw, hh = R.hh, half = [add(c, v(-hw - 0.1, -0.12 * hh)), add(c, v(-hw * 0.9, -0.36 * hh)), v(-hw * 0.5, R.chin - 1.2)];
    N.fill([...half, v(0, R.chin - 1.8), ...mirror(half).reverse(), add(c, v(hw * 0.68, -0.2 * hh)), add(c, v(hw * 0.25, -0.14 * hh)), add(c, v(0, -0.16 * hh)), add(c, v(-hw * 0.25, -0.14 * hh)), add(c, v(-hw * 0.68, -0.2 * hh))], 0.7); };
  const hinges = (N, c, sd) => { for (const dy of [-16, 16]) N.cap(v(c.x + sd * 30.2, c.y + dy - 4.5), v(c.x + sd * 30.2, c.y + dy + 4.5), 4, 4); };
  const shieldFront = (N, X, c, sd) => { const p = rrect(c, 29, 31, 9); N.fill(p, 0); for (const q of p) X.circle(lerp(q, c, 3.2 / 29), 0.6); hinges(N, c, sd);
    N.fill(circ(c, 7.6, 24)); X.ring(c, 5.2, 0.8); for (let a = 0; a < 360; a += 90) X.line([add(c, v(Math.cos(a * D) * 1.4, Math.sin(a * D) * 1.4)), add(c, v(Math.cos(a * D) * 5.2, Math.sin(a * D) * 5.2))], 0.8); X.circle(c, 1.2); };
  const shieldBack = (N, X, c, sd) => { N.fill(rrect(c, 29, 31, 9), 0); hinges(N, c, sd);
    X.line([v(c.x - 9, c.y), v(c.x + 9, c.y)], 2.4); X.line([v(c.x - 22, c.y + 20), v(c.x + 22, c.y + 20)], 0.6); X.line([v(c.x - 22, c.y - 20), v(c.x + 22, c.y - 20)], 0.6); X.line([v(c.x, c.y - 26), v(c.x, c.y + 26)], 0.5); };
  return { H, name: 'Ledger',
    notes: ['Fight dress, jacket off: burgundy waistcoat #5e1a24 with a gold watch chain over a white shirt with the sleeves rolled ABOVE the elbow so the ink on the forearms shows; high white collar, dark silk cravat', 'Charcoal striped trousers, black patent shoes. Thick dark grey hair swept straight back to the collar, silver temples, widow\u2019s peak; neat short silver beard; pince-nez on a ribbon', 'The Roe door: rounded-square steel shield 58×62 cm (corner r 9), riveted edge, two hinge knuckles on one side, one brass combination dial with a 4-spoke wheel as the boss; shown face-out beside his LEFT hand, which holds the inner grip (not drawn in the side view: it is on the far side). Never round, never rings, never a star', 'The ink script on his hands, forearms and neck and the ink pool at his feet are fx, not drawn here. The cane is for intros and outros only'],
    ...W3(
      (F, N, X) => { const R = frontRig(b, H); frontBody(F, R); legs(N, X, R); shirt(N, R); waistcoat(N, X, R, true); cravat(N, R); hairFront(N, X, R); beardFront(N, R);
        X.ring(v(-R.cw * 0.5, R.chestY + 2), 1, 0.4); X.ring(v(-R.cw * 0.5 + 2.4, R.chestY + 2), 1, 0.4); X.line([v(-R.nw - 1, R.neckY - 1), v(-R.cw * 0.5, R.chestY + 3)], 0.3);
        shieldFront(N, X, add(armPt(R, 'L', 2.5), v(33, -4)), 1); },
      (F, N, X) => { const R = sideRig(b, H); sideBody(F, R); N.fill(wrapS(R, { y0: R.yW + 1, y1: R.ankY + 2, padF: 1.2, padB: 1.2 }), 0.5); shoeS(N, R, 0.4, 0.04 * H, 0.4);
        for (const f of [0.3, 0.55, 0.8]) X.line([R.yC - 2, R.kneeY, R.ankY + 3].map((y) => v(R.bk(y) + (R.fr(y) - R.bk(y)) * f, y)), 0.35);
        N.fill(wrapS(R, { y0: R.yS + 0.012 * H, y1: R.yW - 1, padF: 1, padB: 1, collar: [R.fr(R.neckY) + 1.2, R.bk(R.neckY) - 1.2, R.neckY + 4.5] }), 0.5);
        N.fill([v(0.012 * H, R.yS + 0.006 * H), v(R.fr(R.chestY - 0.02 * H) + 1.8, R.chestY - 0.02 * H), v(R.fr(R.yW) + 1.9, R.yW), S(R.fr(R.yW - 0.06 * H) + 1.8, R.yW - 0.085 * H), v(R.fr(R.yW - 0.06 * H) - 2, R.yW - 0.06 * H), v(R.bk(R.yW - 0.06 * H) - 1.6, R.yW - 0.06 * H), v(R.bk(R.yS - 0.03 * H) - 1.6, R.yS - 0.03 * H), v(R.bk(R.yS) - 1.2, R.yS + 0.004 * H)], 0.3);
        N.fill(ell(v(R.fr(R.neckY) + 2, R.neckY - 1), 2.4, 3));
        sideArm(N, R, { to: 0.88, w: [0.056 * H * b.arm + 2, 0.048 * H * b.arm + 2, 0] }); N.cap(sArm(R, 0.76), sArm(R, 0.94), 0.05 * H * b.arm + 4, 0.048 * H * b.arm + 4);
        const h = R.hd; N.fill([h(0.34, 0.3), h(0.2, 0.5), h(-0.12, 0.545), h(-0.44, 0.38), h(-0.55, 0.04), v(R.bk(R.neckY) - 2.2, R.neckY + 3), v(R.bk(R.neckY) + 1, R.neckY + 5), h(-0.3, 0.0), h(-0.12, 0.2), h(0.1, 0.3)], 0.7); X.line([h(0.06, 0.15), h(-0.2, 0.26)], 1.2);
        N.fill([h(0.0, -0.1), h(-0.02, -0.32), h(0.12, -0.47), h(0.34, -0.54), h(0.47, -0.41), h(0.46, -0.3), h(0.4, -0.32), h(0.3, -0.42), h(0.12, -0.32), h(0.1, -0.12)], 0.6); },
      (F, N, X) => { const R = frontRig(b, H); frontBody(F, R); legs(N, X, R); shirt(N, R); waistcoat(N, X, R, false); X.line([v(-R.hwAt(R.yW) - 1.4, R.yW + 1), v(R.hwAt(R.yW) + 1.4, R.yW + 1)], 0.8); X.ring(v(0, R.yW + 1), 1.4, 0.6);
        const c = R.headC; N.fill([add(c, v(-R.hw - 0.7, -0.2 * R.hh)), add(c, v(-R.hw - 0.4, 0.3 * R.hh)), add(c, v(0, 0.5 * R.hh + 1.4)), add(c, v(R.hw + 0.4, 0.3 * R.hh)), add(c, v(R.hw + 0.7, -0.2 * R.hh)), v(R.nw + 1, R.neckY + 5), v(-R.nw - 1, R.neckY + 5)], 0.7);
        shieldBack(N, X, add(armPt(R, 'R', 2.5), v(-33, -4)), -1); }),
  };
})();

// NINEFOLD 185 · dastar with a peak, full rounded beard, grey suit, nine watches along the left sleeve
TURN.ninefold = (() => {
  const j = sheetJSON('ninefold'), H = j.height, b = buildOf(j);
  const w0 = 0.06 * H * b.arm + 1.4, w1 = 0.034 * H * b.arm + 2.2;
  const suitF = (N, X, R, front) => { N.fill(trousersF(R, { y0: R.yW + 1, hemY: R.ankY + 2, pads: [1, 1.4, 1.6] }), 0.5); for (const k of ['R', 'L']) shoeF(N, R, k, 0.072 * H, 0.03 * H);
    N.fill(wrapF(R, { y0: R.yS + 0.012 * H, y1: R.yC - 0.012 * H, pad: 2, flare: 1, collar: [R.nw + 2.2, R.neckY + 2.4] }), 0.5); for (const k of ['R', 'L']) sleeve(N, R, k, 0, 1.96, w0, w1);
    const vb = R.chestY - 0.05 * H;
    if (front) { N.fill([v(-R.nw - 1.8, R.neckY + 2), v(R.nw + 1.8, R.neckY + 2), v(0, vb)], 0.2); N.fill([v(-1.7, R.neckY - 1.5), v(1.7, R.neckY - 1.5), v(2.4, vb + 2), v(0, vb - 1.5), v(-2.4, vb + 2)], 0.3); N.fill([v(-2, R.neckY + 1), v(2, R.neckY + 1), v(1.4, R.neckY - 2), v(-1.4, R.neckY - 2)], 0.3);
      for (const sd of [-1, 1]) X.line([v(sd * (R.nw + 2), R.neckY + 2), v(sd * R.cw * 0.5, R.chestY + 2), v(0, vb)], 0.6);
      X.circle(v(0, vb - 1.5), 0.9); X.circle(v(0, R.yW + 2), 0.9); X.line([v(R.cw * 0.35, R.chestY - 1), v(R.cw * 0.78, R.chestY - 1)], 0.5); X.line([v(R.cw * 0.5, R.chestY - 1), v(R.cw * 0.5, R.chestY + 3.5)], 0.7);
      for (const sd of [-1, 1]) X.line([v(sd * 3.5, R.yH - 2), v(sd * 11, R.yH - 2)], 0.5); }
    else X.line([v(0, R.yC - 0.012 * H), v(0, R.yC + 14)], 0.8); };
  const watches = (N, R, k) => { for (let i = 0; i < 9; i++) { const t = 0.1 + i * (1.82 / 8), { a, n } = outward(R, k, t), w = w0 + ((w1 - w0) * t) / 1.96; N.fill(circ(add(a, mul(n, w / 2 - 1.7)), 1.85, 14)); } };
  const dastar = (N, X, R, back) => { const c = R.headC, hw = R.hw, hh = R.hh, H0 = R.H;
    const top = back ? [v(-hw * 0.6, H0 + 3.6), v(0, H0 + 5.6), v(hw * 0.6, H0 + 3.6)] : [v(-hw * 0.6, H0 + 3.6), S(0, H0 + 7.2), v(hw * 0.6, H0 + 3.6)];
    const sideR = [add(c, v(hw + 1.8, 0.42 * hh)), add(c, v(hw + 2.6, 0.2 * hh)), add(c, v(hw + 1.8, -0.1 * hh))];
    const bottom = back ? [v(0, c.y - 0.2 * hh)] : [add(c, v(hw * 0.9, 0.16 * hh)), add(c, v(hw * 0.55, 0.27 * hh)), add(c, v(0, 0.3 * hh)), add(c, v(-hw * 0.55, 0.27 * hh)), add(c, v(-hw * 0.9, 0.16 * hh))];
    N.fill([...top, ...sideR, ...bottom, ...mirror(sideR).reverse()], 0.6);
    for (let i = 0; i < 3; i++) for (const sd of [-1, 1]) X.line([add(c, v(sd * (hw + 1.4 - i * 0.6), (0.02 + i * 0.13) * hh)), v(back ? -sd * hw * 0.5 : sd * 1.2, H0 + 1.8 + i * 1.5)], 0.6);
    if (!back) X.line([add(c, v(-hw * 0.86, 0.2 * hh)), add(c, v(0, 0.265 * hh)), add(c, v(hw * 0.86, 0.2 * hh))], 1.2, true); };
  const beardFront = (N, X, R) => { const c = R.headC, hw = R.hw, hh = R.hh, half = [add(c, v(-hw - 0.1, -0.06 * hh)), add(c, v(-hw - 0.6, -0.32 * hh)), v(-hw * 0.82, R.chin - 2.5), v(-hw * 0.45, R.chin - 5.6)];
    N.fill([...half, v(0, R.chin - 6.6), ...mirror(half).reverse(), add(c, v(hw * 0.55, -0.2 * hh)), add(c, v(hw * 0.2, -0.15 * hh)), add(c, v(0, -0.17 * hh)), add(c, v(-hw * 0.2, -0.15 * hh)), add(c, v(-hw * 0.55, -0.2 * hh))], 0.7);
    for (const x of [-2.5, 0, 2.5]) X.line([v(x, R.chin - 1), v(x * 1.2, R.chin - 5)], 0.4); for (const sd of [-1, 1]) X.ring(add(c, v(sd * hw * 0.42, 0.0)), 2.2, 0.6); X.line([add(c, v(-hw * 0.42 + 2.2, 0)), add(c, v(hw * 0.42 - 2.2, 0))], 0.6); };
  return { H, name: 'Ninefold',
    notes: ['Hovers 5-12 cm in play; drawn standing here. The echo (a pale, half-transparent copy a step behind) is fx, not drawn', 'Charcoal dastar #2f3236, about 15 cm tall, with a defined front peak and layered folds, covering the ears; a lighter patka edge at the forehead. Full neat beard rounded at the chin, moustache joined, grey streaks; round tortoiseshell glasses', 'Tailored grey suit #7d8187: single-breasted, hip-length jacket, slim trousers; white shirt, deep teal tie #1f5c63; black brogues; fountain pen in the breast pocket', 'Nine old watch faces (3.5 cm) in a line along the top of the LEFT sleeve, shoulder to wrist, each showing a different time (on the far arm in the side view)'],
    ...W3(
      (F, N, X) => { const R = frontRig(b, H); frontBody(F, R); suitF(N, X, R, true); watches(N, R, 'L'); for (const k of ['R', 'L']) handF(N, R, k, 0); dastar(N, X, R, false); beardFront(N, X, R); },
      (F, N, X) => { const R = sideRig(b, H); sideBody(F, R); N.fill(wrapS(R, { y0: R.yW + 1, y1: R.ankY + 2, padF: 1, padB: 1 }), 0.5); shoeS(N, R, 0.4, 0.04 * H, 0.4);
        N.fill(wrapS(R, { y0: R.yS + 0.012 * H, y1: R.yC - 0.012 * H, padF: 2, padB: 2.2, flareF: 1, flareB: 1.5, collar: [R.fr(R.neckY) + 2.2, R.bk(R.neckY) - 2.2, R.neckY + 2.4] }), 0.5); N.fill(ell(v(R.fr(R.neckY) + 1.8, R.neckY - 0.5), 1.8, 3));
        sideArm(N, R, { w: [w0, 0.05 * H * b.arm + 1.6, w1] });
        const h = R.hd, c = R.headC, hh = R.hh;
        N.fill([h(0.43, 0.24), h(0.45, 0.4), S(c.x + 0.3 * hh, R.H + 6.8), v(c.x - 0.05 * hh, R.H + 6), v(c.x - 0.38 * hh, R.H + 3.5), h(-0.56, 0.2), h(-0.52, -0.04), h(-0.36, -0.13), h(-0.1, -0.08), h(0.12, 0.02), h(0.3, 0.13)], 0.6);
        for (let i = 0; i < 3; i++) X.line([h(-0.42 + i * 0.12, -0.04 + i * 0.04), h(0.3 - i * 0.02, 0.48 + i * 0.05)], 0.6);
        N.fill([h(0.12, -0.02), h(0.02, -0.3), h(0.14, -0.48), v(c.x + 0.32 * hh, R.chin - 6), v(c.x + 0.5 * hh, R.chin - 4), h(0.5, -0.36), h(0.46, -0.27), h(0.48, -0.2), h(0.4, -0.17), h(0.3, -0.1), h(0.22, 0.0)], 0.7);
        X.ring(h(0.37, 0.04), 2.2, 0.6); X.line([h(0.3, 0.05), h(-0.02, 0.06)], 0.6); },
      (F, N, X) => { const R = frontRig(b, H); frontBody(F, R); suitF(N, X, R, false); watches(N, R, 'R'); for (const k of ['R', 'L']) handF(N, R, k, 0); dastar(N, X, R, true); }),
  };
})();

// ───────── sheet ─────────
function wrap(t, n) { const w = t.split(' '), out = []; let l = ''; for (const x of w) { if ((l + ' ' + x).trim().length > n) { out.push(l.trim()); l = x; } else l += ' ' + x; } if (l.trim()) out.push(l.trim()); return out; }
function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
const PAPER = '#f4f1ea';
function sheet(id) {
  const t = TURN[id], SC = 2.4, top = 100, gap = 70;
  const views = ['front', 'side', 'back'].map((k) => { const F = new Fig(id), N = new Fig(id), X = new Fig(id); t[k](F, N, X); return { k, F, N, X }; });
  const ymax = Math.max(232, ...views.map(({ F, N, X }) => Math.max(F.maxY, N.maxY, X.maxY) + 6)), gTop = Math.max(230, Math.floor((ymax - 2) / 10) * 10), ground = top + ymax * SC; // tall props (halos) grow the sheet upward
  let x = 90; const parts = [], labels = [];
  for (const { k, F, N, X } of views) {
    const minX = Math.min(F.minX, N.minX, X.minX), maxX = Math.max(F.maxX, N.maxX, X.maxX);
    const ox = x - minX * SC;
    parts.push(`<g transform="translate(${ox.toFixed(1)} ${ground}) scale(${SC} ${-SC})"><g fill="#1d1d22">${F.svg()}</g><g fill="#1d1d22" stroke="${PAPER}" stroke-width="0.7" stroke-linejoin="round">${N.svg()}</g><g fill="#a8a296">${X.svg().replace(/stroke="#000"/g, 'stroke="#a8a296"')}</g></g>`);
    labels.push(`<text x="${(ox + ((minX + maxX) / 2) * SC).toFixed(1)}" y="${ground + 30}" font-size="15" font-weight="700" text-anchor="middle" fill="#1a1a1f" letter-spacing="1">${k.toUpperCase()}</text>`);
    x += (maxX - minX) * SC + gap;
  }
  const gridR = x - gap + 30, W = Math.ceil(gridR + 400), Hh = Math.ceil(ground + 60);
  const grid = []; for (let cm = 0; cm <= gTop; cm += 10) { const y = ground - cm * SC; grid.push(`<line x1="40" x2="${gridR}" y1="${y}" y2="${y}" stroke="${cm % 50 ? '#e9e4da' : '#d6cfc1'}" stroke-width="1"/>`); if (cm % 50 === 0) grid.push(`<text x="34" y="${y + 4}" font-size="11" text-anchor="end" fill="#8a857c">${cm}</text>`); }
  const hy = ground - t.H * SC;
  let ny = top + 40; const notes = t.notes.map((n) => { const ls = wrap(n, 46); const s = `<text x="${gridR + 40}" y="${ny}" font-size="13" fill="#33333a">${ls.map((l, j) => `<tspan x="${gridR + 40}" dy="${j ? 17 : 0}">${esc(l)}</tspan>`).join('')}</text>`; ny += ls.length * 17 + 16; return s; }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${Hh}" viewBox="0 0 ${W} ${Hh}" font-family="Helvetica, Arial, sans-serif">
<rect width="${W}" height="${Hh}" fill="${PAPER}"/>${grid.join('')}
<line x1="40" x2="${gridR}" y1="${hy}" y2="${hy}" stroke="#d2402f" stroke-width="1.4" stroke-dasharray="6 4"/><text x="44" y="${hy - 6}" font-size="12" fill="#d2402f">${t.H} cm</text>
<line x1="40" x2="${gridR}" y1="${ground}" y2="${ground}" stroke="#1a1a1f" stroke-width="2"/>
<text x="40" y="38" font-size="24" font-weight="700" fill="#1a1a1f" letter-spacing="1.2">${esc(t.name.toUpperCase())} — TURNAROUND</text>
<text x="40" y="58" font-size="12.5" fill="#55555c">Neutral A-pose, true height, 10 cm grid. Front: their right is on our left. Side: their right side. Back: their right is on our right.</text>
<text x="40" y="75" font-size="12.5" fill="#55555c">Pale edges separate costume and props from the body; grey marks are seams, straps, openings and small details.</text>
${parts.join('')}${labels.join('')}
<text x="${gridR + 40}" y="${top + 12}" font-size="12" font-weight="700" fill="#1a1a1f" letter-spacing="1">READ WITH THE SHEET</text>${notes}
<text x="${gridR + 40}" y="${Hh - 22}" font-size="11" fill="#8a857c">docs/art/fighters/${id}.md · docs/art/src/turnaround.mjs</text>
</svg>`;
}

if (process.argv[1] && process.argv[1].endsWith('turnaround.mjs')) {
  const ids = (process.argv[2] || Object.keys(TURN).join(',')).split(',');
  const dirOut = path.resolve(here, '../turnarounds'); fs.mkdirSync(dirOut, { recursive: true });
  for (const id of ids) { const p = path.join(dirOut, id + '.svg'); fs.writeFileSync(p, sheet(id)); console.log('wrote', p); }
}
