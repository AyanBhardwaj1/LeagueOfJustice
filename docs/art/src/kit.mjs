// Silhouette kit for docs/art/lineup.svg. Owner: art.
// Units: centimetres, y up, origin = centre between the feet on the floor. Figures face right (+x).
export const v = (x, y) => ({ x, y });
export const add = (a, b) => v(a.x + b.x, a.y + b.y);
export const sub = (a, b) => v(a.x - b.x, a.y - b.y);
export const mul = (a, s) => v(a.x * s, a.y * s);
export const len = (a) => Math.hypot(a.x, a.y);
export const norm = (a) => { const l = len(a) || 1; return v(a.x / l, a.y / l); };
export const perp = (a) => v(-a.y, a.x); // CCW
export const lerp = (a, b, t) => v(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
export const rotv = (a, rad) => v(a.x * Math.cos(rad) - a.y * Math.sin(rad), a.x * Math.sin(rad) + a.y * Math.cos(rad));
export const D = Math.PI / 180;
// direction from "up", degrees, clockwise toward +x
export const dir = (deg) => v(Math.sin(deg * D), Math.cos(deg * D));
export const ang = (a) => Math.atan2(a.x, a.y) / D; // inverse of dir

const f2 = (n) => (Math.round(n * 100) / 100).toString();

// ---------- path builders ----------
export function smoothPath(pts, closed = true, k = 1) {
  const n = pts.length;
  if (n < 2) return '';
  const P = (i) => closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
  let d = `M${f2(pts[0].x)} ${f2(pts[0].y)}`;
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    let c1 = add(p1, mul(sub(p2, p0), k / 6));
    let c2 = sub(p2, mul(sub(p3, p1), k / 6));
    if (p1.sharp) c1 = p1;
    if (p2.sharp) c2 = p2;
    d += `C${f2(c1.x)} ${f2(c1.y)} ${f2(c2.x)} ${f2(c2.y)} ${f2(p2.x)} ${f2(p2.y)}`;
  }
  return d + (closed ? 'Z' : '');
}
export function polyPath(pts, closed = true) {
  return pts.map((p, i) => `${i ? 'L' : 'M'}${f2(p.x)} ${f2(p.y)}`).join('') + (closed ? 'Z' : '');
}
export const S = (x, y) => ({ x, y, sharp: true }); // sharp corner point

// ---------- figure ----------
export class Fig {
  constructor(id) { this.id = id; this.out = []; this.minX = Infinity; this.maxX = -Infinity; this.maxY = -Infinity; this.op = 1; }
  track(pts) { for (const p of pts) { if (p.x < this.minX) this.minX = p.x; if (p.x > this.maxX) this.maxX = p.x; if (p.y > this.maxY) this.maxY = p.y; } }
  attr() { return this.op < 1 ? ` opacity="${this.op}"` : ''; }
  fill(pts, k = 1) { this.track(pts); this.out.push(`<path d="${smoothPath(pts, true, k)}"${this.attr()}/>`); }
  poly(pts) { this.track(pts); this.out.push(`<path d="${polyPath(pts)}"${this.attr()}/>`); }
  // even-odd shape: outer + holes, each a point list; smooth flags per list
  holes(lists, smooth = false) {
    for (const l of lists) this.track(l);
    const d = lists.map((l) => smooth ? smoothPath(l) : polyPath(l)).join('');
    this.out.push(`<path fill-rule="evenodd" d="${d}"${this.attr()}/>`);
  }
  circle(c, r) { this.track([v(c.x - r, c.y), v(c.x + r, c.y + r)]); this.out.push(`<circle cx="${f2(c.x)}" cy="${f2(c.y)}" r="${f2(r)}"${this.attr()}/>`); }
  ellipse(c, rx, ry, rotDeg = 0) {
    const pts = []; for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; pts.push(add(c, rotv(v(Math.cos(a) * rx, Math.sin(a) * ry), -rotDeg * D))); }
    this.fill(pts);
  }
  line(pts, w, smooth = false, cap = 'round') {
    this.track(pts);
    const d = smooth ? smoothPath(pts, false) : polyPath(pts, false);
    this.out.push(`<path d="${d}" fill="none" stroke="#000" stroke-width="${f2(w)}" stroke-linecap="${cap}" stroke-linejoin="round"${this.attr()}/>`);
  }
  ring(c, r, w) { this.track([v(c.x - r, c.y), v(c.x + r, c.y + r)]); this.out.push(`<circle cx="${f2(c.x)}" cy="${f2(c.y)}" r="${f2(r)}" fill="none" stroke="#000" stroke-width="${f2(w)}"${this.attr()}/>`); }
  // tapered limb a->b with profile [[t, halfFront, halfBack], ...] in cm
  limb(a, b, prof) {
    const a0 = a;
    const d = norm(sub(b, a)), n = perp(d);
    const L = [], Rr = [];
    for (const [t, wl, wr] of prof) { const c = lerp(a, b, t); L.push(add(c, mul(n, wl))); Rr.push(sub(c, mul(n, wr))); }
    const e = prof[prof.length - 1], s = prof[0];
    const re = (e[1] + e[2]) / 2, rs = (s[1] + s[2]) / 2;
    const capB = [45, 90, 135].map((a) => add(b, add(mul(d, Math.sin(a * D) * re), mul(n, Math.cos(a * D) * re))));
    const capA = [45, 90, 135].map((a) => sub(a0, add(mul(d, Math.sin(a * D) * rs), mul(n, Math.cos(a * D) * rs))));
    const pts = [...L, ...capB, ...Rr.reverse(), ...capA];
    this.fill(pts);
  }
  // simple capsule
  cap(a, b, w1, w2 = w1) {
    const L = len(sub(b, a)), e = Math.min(0.5, (Math.max(w1, w2) * 0.25) / (L || 1));
    const W = (t) => (w1 + (w2 - w1) * t) / 2;
    const ts = [0, e, 0.5, 1 - e, 1];
    this.limb(a, b, ts.map((t) => [t, W(t), W(t)]));
  }
  // local shape: pts in a frame at origin o, x axis along dirDeg (from up, clockwise), scale s, optional mirror in y
  local(o, dirDeg, s, pts, mirror = false, smooth = true) {
    const ax = dir(dirDeg), ay = perp(ax);
    const w = pts.map((p) => { const q = add(o, add(mul(ax, p.x * s), mul(ay, (mirror ? -p.y : p.y) * s))); if (p.sharp) q.sharp = true; return q; });
    if (smooth) this.fill(w); else this.poly(w);
    return w;
  }
  groupStart(op) { this.out.push(`<g opacity="${op}">`); }
  groupEnd() { this.out.push('</g>'); }
  svg() { return this.out.join(''); }
}

// ---------- two-bone IK ----------
export function ik(a, t, l1, l2, bend) {
  let d = sub(t, a); let dist = len(d);
  const maxd = (l1 + l2) * 0.998;
  if (dist > maxd) { dist = maxd; t = add(a, mul(norm(d), maxd)); }
  const mind = Math.abs(l1 - l2) + 0.5; if (dist < mind) dist = mind;
  const ca = (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist);
  const an = Math.acos(Math.max(-1, Math.min(1, ca)));
  const j = add(a, mul(rotv(norm(d), bend * an), l1));
  return { j, t };
}

// ---------- rig ----------
// spec: H, heads, build{sh,ch,wa,hp,arm,leg,bust,neck}, hip:[x,yFrac], lean, headLean,
// ankleF:[x,y], ankleB:[x,y], kneeF:+1, kneeB:+1, handF:[x,y], handB:[x,y], elbF:-1, elbB:-1
export function rig(s) {
  const H = s.H, hd = H / (s.heads || 8);
  const b = Object.assign({ sh: 1, ch: 1, wa: 1, hp: 1, arm: 1, leg: 1, bust: 0, neck: 1, legLen: 1, armLen: 1 }, s.build || {});
  const hip = v(s.hip ? s.hip[0] : 0, (s.hip ? s.hip[1] : 0.5) * H);
  const lean = s.lean || 0;
  const u = dir(lean), r = dir(lean + 90);
  const L = (x, y) => add(hip, add(mul(r, x * H), mul(u, y * H)));
  const R = { H, hd, b, hip, u, r, L, lean, s };
  R.neckBase = L(0.0, 0.322);
  R.shF = L(0.085 * b.sh, 0.282); R.shB = L(-0.075 * b.sh, 0.284);
  R.hipF = L(0.04 * b.hp, 0.0); R.hipB = L(-0.04 * b.hp, 0.005);
  const hl = lean + (s.headLean || 0);
  R.headDir = hl;
  R.headC = add(R.neckBase, mul(dir(hl), (s.neckLen ?? 0.024) * H + hd * 0.47));
  R.headTop = add(R.headC, mul(dir(hl), hd * 0.5));
  const th = 0.245 * H * b.legLen, sn = 0.245 * H * b.legLen;
  const aF = v(s.ankleF ? s.ankleF[0] : 0.12 * H, s.ankleF ? s.ankleF[1] : 0.04 * H);
  const aB = v(s.ankleB ? s.ankleB[0] : -0.1 * H, s.ankleB ? s.ankleB[1] : 0.04 * H);
  let k = ik(R.hipF, aF, th, sn, s.kneeF ?? 1); R.kneeF = k.j; R.ankleF = k.t;
  k = ik(R.hipB, aB, th, sn, s.kneeB ?? 1); R.kneeB = k.j; R.ankleB = k.t;
  const ua = 0.172 * H * b.armLen, fa = 0.148 * H * b.armLen;
  const hF = s.handF ? v(s.handF[0], s.handF[1]) : add(R.shF, v(0.12 * H, -0.2 * H));
  const hB = s.handB ? v(s.handB[0], s.handB[1]) : add(R.shB, v(-0.05 * H, -0.3 * H));
  k = ik(R.shF, hF, ua, fa, s.elbF ?? -1); R.elbF = k.j; R.wrF = k.t;
  k = ik(R.shB, hB, ua, fa, s.elbB ?? -1); R.elbB = k.j; R.wrB = k.t;
  return R;
}

const PROF = {
  thigh: [[0, .06, .062], [.14, .062, .06], [.42, .053, .049], [.78, .038, .035], [1, .03, .029]],
  shin: [[0, .027, .028], [.18, .026, .034], [.34, .024, .033], [.68, .018, .02], [1, .015, .016]],
  upper: [[0, .031, .031], [.22, .031, .028], [.55, .025, .025], [1, .019, .019]],
  fore: [[0, .021, .021], [.22, .024, .023], [.6, .019, .018], [1, .0135, .0135]],
};
const scaleProf = (p, H, m) => p.map(([t, a, b]) => [t, a * H * m, b * H * m]);

// head in profile/3-quarter, facing right; units of head height
const HEAD = [[-0.40, 0.06], [-0.37, 0.27], [-0.25, 0.44], [-0.06, 0.51], [0.12, 0.49], [0.27, 0.39], [0.34, 0.22], [0.36, 0.08], [0.345, 0.0], [0.42, -0.12], [0.37, -0.17], [0.385, -0.24], [0.355, -0.3], [0.365, -0.37], [0.29, -0.47], [0.1, -0.45], [-0.04, -0.33], [-0.14, -0.2], [-0.3, -0.1]];
export function headPts(R, opts = {}) {
  const hd = R.hd * (opts.scale || 1.06), c = R.headC;
  const ax = dir(R.headDir + 90), ay = dir(R.headDir);
  let pts = HEAD.map(([x, y]) => v(x * (opts.wide || 1), y));
  if (opts.jaw) pts = pts.map((p) => (p.y < -0.25 ? v(p.x * (1 + opts.jaw * 0.25), p.y * (1 + opts.jaw * 0.05)) : p));
  return pts.map((p) => add(c, add(mul(ax, p.x * hd), mul(ay, p.y * hd))));
}
// point in head-local units (x forward, y up) -> world
export const HL = (R, x, y) => add(R.headC, add(mul(dir(R.headDir + 90), x * R.hd * 1.06), mul(dir(R.headDir), y * R.hd * 1.06)));

const FIST = [[0, .19], [.16, .25], [.42, .26], [.56, .2], [.62, .06], [.6, -.1], [.5, -.2], [.25, -.23], [0, -.18]];
const OPEN = [[0, .17], [.3, .2], [.5, .19], [.78, .13], [1, .05], [1.02, -.01], [.95, -.06], [.7, -.09], [.45, -.16], [.2, -.18], [0, -.15]];
const THUMB_OPEN = [[.12, .1], [.3, .2], [.5, .33], [.56, .3], [.4, .12]];
export function hand(F, R, wrist, elbow, type = 'fist', opt = {}) {
  const hl = 0.106 * R.H * (R.b.hands || 1) * (opt.scale || 1);
  const dd = ang(sub(wrist, elbow)) + (opt.rot || 0);
  const m = !!opt.mirror;
  if (type === 'fist') F.local(wrist, dd, hl, FIST.map(([x, y]) => v(x, y)), m);
  else if (type === 'open') { F.local(wrist, dd, hl, OPEN.map(([x, y]) => v(x, y)), m); F.local(wrist, dd, hl, THUMB_OPEN.map(([x, y]) => v(x, y)), m); }
  else if (type === 'spread') {
    F.local(wrist, dd, hl, [v(0, .17), v(.45, .2), v(.5, -.18), v(0, -.15)], m);
    const fingers = [[.18, -16, .5], [.06, -4, .55], [-.06, 8, .52], [-.15, 20, .42]];
    const ax = dir(dd), ay = perp(ax);
    for (const [yy, a, l] of fingers) {
      const base = add(wrist, add(mul(ax, .45 * hl), mul(ay, (m ? -yy : yy) * hl)));
      const tip = add(base, mul(dir(dd + (m ? -a : a)), l * hl));
      F.cap(base, tip, .085 * hl, .06 * hl);
    }
    const tb = add(wrist, add(mul(ax, .15 * hl), mul(ay, (m ? -.15 : .15) * hl)));
    F.cap(tb, add(tb, mul(dir(dd - (m ? -50 : 50)), .4 * hl)), .1 * hl, .07 * hl);
  } else if (type === 'claw') {
    F.local(wrist, dd, hl, [v(0, .17), v(.42, .2), v(.48, -.18), v(0, -.15)], m);
    const ax = dir(dd), ay = perp(ax);
    for (const [yy, a] of [[.16, -10], [.05, 0], [-.06, 10], [-.15, 20]]) {
      const base = add(wrist, add(mul(ax, .45 * hl), mul(ay, (m ? -yy : yy) * hl)));
      const mid = add(base, mul(dir(dd + (m ? -a : a) - (m ? -40 : 40)), .28 * hl));
      const tip = add(mid, mul(dir(dd + (m ? -a : a) + (m ? -50 : 50)), .22 * hl));
      F.line([base, mid, tip], .08 * hl);
    }
  }
}

const FOOT = [[-0.1, .17], [-0.2, .08], [-0.235, -.08], [-0.2, -.26], [0.5, -.27], [0.72, -.25], [0.78, -.18], [0.7, -.11], [0.38, -.02], [0.14, .13]];
export function foot(F, R, ankle, opt = {}) {
  const fl = 0.152 * R.H * (opt.scale || 1);
  const a = (opt.angle || 0); // + = toe down (tiptoe)
  const back = !!opt.back;
  const pts = (opt.shape || FOOT).map(([x, y]) => v(back ? -x : x, y));
  const out = pts.map((p) => add(ankle, mul(rotv(p, (back ? 1 : -1) * a * D), fl)));
  F.fill(out);
}

// default body
export function body(F, R, o = {}) {
  const { H, b, L } = R;
  const skip = new Set(o.skip || []);
  // legs
  if (!skip.has('legs')) {
    for (const [hp, kn, an] of [[R.hipF, R.kneeF, R.ankleF], [R.hipB, R.kneeB, R.ankleB]]) {
      F.limb(hp, kn, scaleProf(PROF.thigh, H, b.leg));
      F.limb(kn, an, scaleProf(PROF.shin, H, b.leg));
    }
  }
  if (!skip.has('feet')) {
    foot(F, R, R.ankleF, Object.assign({ angle: o.footAngleF || 0, scale: o.footScale || 1 }, o.footF || {}));
    foot(F, R, R.ankleB, Object.assign({ angle: o.footAngleB || 0, back: !!o.backFootBack, scale: o.footScale || 1 }, o.footB || {}));
  }
  // torso
  if (!skip.has('torso')) {
    const sh = b.sh, wa = b.wa, hp = b.hp, ch = b.ch, bu = b.bust;
    const t = [
      [0.04 * b.neck, 0.318], [0.075 * sh, 0.302], [0.112 * sh, 0.285], [0.118 * sh, 0.25], [0.098 * ch + bu * 0.01, 0.215],
      [0.104 * ch + bu * 0.03, 0.185], [0.09 * ch + bu * 0.012, 0.155], [0.078 * wa, 0.1], [0.074 * wa, 0.065], [0.085 * hp, 0.02],
      [0.082 * hp, -0.04], [0.02, -0.06], [-0.075 * hp, -0.05], [-0.098 * hp, -0.01], [-0.088 * hp, 0.04], [-0.07 * wa, 0.085],
      [-0.08 * sh, 0.15], [-0.098 * sh, 0.21], [-0.11 * sh, 0.258], [-0.098 * sh, 0.292], [-0.066 * sh, 0.305], [-0.035 * b.neck, 0.322],
    ];
    F.fill(t.map(([x, y]) => L(x, y)));
    // neck
    const nb = R.neckBase, hc = R.headC;
    const nd = norm(sub(hc, nb)), nn = perp(nd);
    const nw = 0.037 * H * b.neck;
    F.fill([add(nb, mul(nn, -nw)), add(lerp(nb, hc, .55), mul(nn, -nw * .9)), add(lerp(nb, hc, .55), mul(nn, nw * .85)), add(nb, mul(nn, nw * 1.1))]);
  }
  if (!skip.has('head')) F.fill(headPts(R, o.head || {}));
  // arms
  const armM = b.arm;
  if (!skip.has('armB')) { F.limb(R.shB, R.elbB, scaleProf(PROF.upper, H, armM)); F.limb(R.elbB, R.wrB, scaleProf(PROF.fore, H, armM)); }
  if (!skip.has('armF')) { F.limb(R.shF, R.elbF, scaleProf(PROF.upper, H, armM)); F.limb(R.elbF, R.wrF, scaleProf(PROF.fore, H, armM)); }
  if (!skip.has('handB')) hand(F, R, R.wrB, R.elbB, o.handB || 'fist', o.handBopt || {});
  if (!skip.has('handF')) hand(F, R, R.wrF, R.elbF, o.handF || 'fist', o.handFopt || {});
}
