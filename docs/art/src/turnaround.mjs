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

// ───────── sheet ─────────
function wrap(t, n) { const w = t.split(' '), out = []; let l = ''; for (const x of w) { if ((l + ' ' + x).trim().length > n) { out.push(l.trim()); l = x; } else l += ' ' + x; } if (l.trim()) out.push(l.trim()); return out; }
function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
const PAPER = '#f4f1ea';
function sheet(id) {
  const t = TURN[id], SC = 2.4, top = 100, ground = top + 232 * SC, gap = 70;
  const views = ['front', 'side', 'back'].map((k) => { const F = new Fig(id), N = new Fig(id), X = new Fig(id); t[k](F, N, X); return { k, F, N, X }; });
  let x = 90; const parts = [], labels = [];
  for (const { k, F, N, X } of views) {
    const minX = Math.min(F.minX, N.minX, X.minX), maxX = Math.max(F.maxX, N.maxX, X.maxX);
    const ox = x - minX * SC;
    parts.push(`<g transform="translate(${ox.toFixed(1)} ${ground}) scale(${SC} ${-SC})"><g fill="#1d1d22">${F.svg()}</g><g fill="#1d1d22" stroke="${PAPER}" stroke-width="0.7" stroke-linejoin="round">${N.svg()}</g><g fill="#a8a296">${X.svg().replace(/stroke="#000"/g, 'stroke="#a8a296"')}</g></g>`);
    labels.push(`<text x="${(ox + ((minX + maxX) / 2) * SC).toFixed(1)}" y="${ground + 30}" font-size="15" font-weight="700" text-anchor="middle" fill="#1a1a1f" letter-spacing="1">${k.toUpperCase()}</text>`);
    x += (maxX - minX) * SC + gap;
  }
  const gridR = x - gap + 30, W = Math.ceil(gridR + 400), Hh = Math.ceil(ground + 60);
  const grid = []; for (let cm = 0; cm <= 230; cm += 10) { const y = ground - cm * SC; grid.push(`<line x1="40" x2="${gridR}" y1="${y}" y2="${y}" stroke="${cm % 50 ? '#e9e4da' : '#d6cfc1'}" stroke-width="1"/>`); if (cm % 50 === 0) grid.push(`<text x="34" y="${y + 4}" font-size="11" text-anchor="end" fill="#8a857c">${cm}</text>`); }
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
