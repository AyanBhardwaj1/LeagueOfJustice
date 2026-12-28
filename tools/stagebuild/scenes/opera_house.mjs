// Opera house, on fire (Vesperine, opening night of "The Ninth Lantern"): the stage, and the trap room under it.
// Follows docs/stages/opera_house.md and _art.md. Metres, area-local. Owner: stages2.
// The camera sits in the stalls: the stage lip and the footlights run along the bottom of the frame, the burning
// backdrop fills the back, and the wings and stacked flats frame the corners. Nothing stands in front of the fighters.
import { Mesh, hex, mix, scale, vary, hash3, fbm, rng, rot, norm, cross, mulv } from '../geom.mjs';

// ---------------------------------------------------------------- palette (art brief §3)
const OAK = hex('#7a5a3c'), OAK_D = hex('#5a3e28'), OAK_W = hex('#9a7a58'), CHAR = hex('#1e1410'), SOOT = hex('#2e2420');
const BLACKPAINT = hex('#262022'), VELOUR = hex('#2e2628'), VELVET = hex('#8e1824'), VELVET_D = hex('#4e0c14');
const GOLD = hex('#c49a4a'), GOLD_D = hex('#7a5a26'), BRASS = hex('#a8823a'), IRON = hex('#4a4644'), IRON_D = hex('#2e2c2c');
const PLASTER = hex('#aaa294'), CANVAS = hex('#9a8c70'), BATTEN = hex('#7e5e3e'), ROPE = hex('#9a8a62'), SACK = hex('#8a7856');
const SKYP = hex('#30407a'), SKYP_H = hex('#46406e'), CITYP = hex('#20243e'), CITYP_L = hex('#3a3e66'), STARP = hex('#d8c890');
const LANTERNP = hex('#c8a050'), MOONP = hex('#c8c0a0'), BRICK = hex('#6a3c30'), STONE = hex('#6e6052'), CONCRETE = hex('#5c544c');
const FIRE_Y = hex('#ffb040'), FIRE_O = hex('#ff6a18'), FIRE_R = hex('#c02808'), EMBER = hex('#ff4a10'), GLOWD = hex('#5a1806');
const WARM = hex('#ffc070'), EXITB = hex('#4ab0ff'), REDLAMP = hex('#ff2a1a'), STRAND = hex('#b88aff'), GLASS = hex('#c8d4dc');
const L = (h, k) => scale(hex(h), k);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const soot = (base, k = 0.4, seed = 0) => (p) => {
  const n = fbm(p[0] * 0.8 + seed, p[1] * 0.9, p[2] * 0.8 - seed, 3);
  return mix(typeof base === 'function' ? base(p) : base, SOOT, clamp01((n - 0.45) * 2.2) * k);
};

// ---------------------------------------------------------------- shared helpers
/** Local frame: P(l) = base + R l, V(l) = R l. */
function frame(base, R) {
  return { P: (l) => { const r = mulv(R, l); return [base[0] + r[0], base[1] + r[1], base[2] + r[2]]; }, V: (l) => mulv(R, l), R };
}
/** Ellipsoid (radii r) at c, optional rotation. Outward normals, counter-clockwise from outside. */
function blob(m, c, r, o = {}) {
  const seg = o.seg || 10, rings = o.rings || 7, R = o.rot;
  const base = m.vertexCount;
  for (let j = 0; j <= rings; j++) {
    const el = -Math.PI / 2 + (Math.PI * j) / rings;
    for (let i = 0; i <= seg; i++) {
      const az = (2 * Math.PI * i) / seg;
      const d = [Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)];
      let p = [d[0] * r[0], d[1] * r[1], d[2] * r[2]];
      let n = norm([d[0] / r[0], d[1] / r[1], d[2] / r[2]]);
      if (R) { p = mulv(R, p); n = mulv(R, n); }
      p = [p[0] + c[0], p[1] + c[1], p[2] + c[2]];
      const col = typeof o.color === 'function' ? o.color(p, n) : o.color;
      m.vert(p, n, col, o.mat || 0, o.seed || 0, typeof o.sway === 'function' ? o.sway(p) : o.sway || 0);
    }
  }
  for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) {
    const a = base + j * (seg + 1) + i, b = a + seg + 1;
    m.tri(a, b, a + 1); m.tri(a + 1, b, b + 1);
  }
}
/** A flame tongue in the x-y plane facing +z (emissive), base at (x, y), width w, height h; sway grows to the tip. */
function flame(m, x, y, z, w, h, o = {}) {
  const lean = o.lean || 0, k = o.k || 1, seed = o.seed || 0, sw = o.sway === undefined ? 255 : o.sway;
  const pts = [[x - w / 2, y, 0, FIRE_Y], [x + w / 2, y, 0, FIRE_Y], [x + w * 0.3 + lean * 0.35 * h, y + h * 0.42, 0.45, FIRE_O],
    [x + lean * h, y + h, 1, FIRE_R], [x - w * 0.28 + lean * 0.4 * h, y + h * 0.5, 0.5, FIRE_O]];
  const n = [0, 0, 1];
  const c = m.vert([x + lean * 0.1 * h, y + h * 0.16, z], n, scale(FIRE_Y, k), 5, seed, Math.round(sw * 0.15));
  const ids = pts.map(([px, py, t, col]) => m.vert([px, py, z], n, scale(col, k * (t > 0.9 ? 0.8 : 1)), 5, seed, Math.round(sw * t)));
  for (let i = 0; i < 5; i++) m.tri(c, ids[i], ids[(i + 1) % 5]);
}
/** A drape with vertical folds facing +z (dir 1) or -z (dir -1): columns along x, few rows. bottom(x) may be ragged (burnt). */
function drape(m, x0, x1, y0, y1, z, o = {}) {
  const dir = o.dir || 1, amp = o.amp || 0.07, per = o.per || 0.42, nx = Math.max(2, Math.round((x1 - x0) / (o.dx || 0.07))), ny = o.ny || 4;
  const bottom = o.bottom || (() => y0), top = o.top || (() => y1);
  const color = o.color || VELOUR;
  const base = m.vertexCount;
  const ph = o.phase || 0;
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const x = x0 + ((x1 - x0) * i) / nx;
    const yb = bottom(x), yt = top(x), y = yb + ((yt - yb) * j) / ny;
    const a = ((x - x0) / per) * Math.PI * 2 + ph;
    const g = 0.6 + 0.4 * (y - y0) / Math.max(0.1, y1 - y0); // folds gather toward the top
    const d = amp * Math.sin(a) * (o.gather ? g : 1);
    const dd = (amp * Math.cos(a) * (Math.PI * 2) / per) * (o.gather ? g : 1);
    const p = [x, y, z + dir * d];
    const n = norm([-dir * dd * dir, 0, dir]);
    const shade = 0.72 + 0.28 * Math.sin(a);
    const c = typeof color === 'function' ? color(p, shade, y - yb) : scale(color, shade);
    m.vert(p, [n[0], n[1], n[2]], c, o.mat || 0, o.seed || 0, typeof o.sway === 'function' ? o.sway(p) : o.sway || 0);
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const a = base + j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
    if (dir > 0) { m.tri(a, b, d); m.tri(a, d, c); } else { m.tri(a, d, b); m.tri(a, c, d); }
  }
}
/** Flat paint quad on a plane: corner o, edges u, v (normal u x v). */
function paint(m, o, u, v, color, opt = {}) { m.quad(o, u, v, { color, sub: opt.sub || 9, mat: opt.mat || 0, seed: opt.seed || 0 }); }
/** A filled disc (fan) facing n at c. */
function disc(m, c, r, n, color, o = {}) {
  const seg = o.seg || 18, w = norm(n), t = Math.abs(w[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u = norm(cross(t, w)), v = cross(w, u);
  const ci = m.vert(c, w, color, o.mat || 0, o.seed || 0, 0);
  const ring = [];
  for (let i = 0; i < seg; i++) {
    const a = (o.arc && o.arc < 1 ? i / (seg - 1) : i / seg) * Math.PI * 2 * (o.arc || 1) + (o.a0 || 0);
    ring.push(m.vert([c[0] + (u[0] * Math.cos(a) + v[0] * Math.sin(a)) * r, c[1] + (u[1] * Math.cos(a) + v[1] * Math.sin(a)) * r, c[2] + (u[2] * Math.cos(a) + v[2] * Math.sin(a)) * r], w, color, o.mat || 0, o.seed || 0, 0));
  }
  const n2 = o.arc && o.arc < 1 ? seg - 1 : seg;
  for (let i = 0; i < n2; i++) m.tri(ci, ring[i], ring[(i + 1) % seg]);
}
/** Glass drop (octahedron) at c, radius r. */
function drop(m, c, r, color, seed) {
  const v = [[r * 0.6, 0, 0], [-r * 0.6, 0, 0], [0, r * 1.4, 0], [0, -r, 0], [0, 0, r * 0.6], [0, 0, -r * 0.6]];
  const faces = [[2, 4, 0], [2, 0, 5], [2, 5, 1], [2, 1, 4], [3, 0, 4], [3, 5, 0], [3, 1, 5], [3, 4, 1]];
  for (const f of faces) {
    const p = f.map((i) => [c[0] + v[i][0], c[1] + v[i][1], c[2] + v[i][2]]);
    const n = norm(cross([p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]], [p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]]));
    const ids = p.map((q) => m.vert(q, n, color, 7, seed, 0));
    m.tri(ids[0], ids[1], ids[2]);
  }
}
function rope(m, a, b, r, color, sway = 0, mat = 0) {
  m.cyl(a, [b[0] - a[0], b[1] - a[1], b[2] - a[2]], r, { seg: 5, color, mat, caps: false, sub: 0.8, sway: sway ? (p) => Math.round(clamp01((a[1] - p[1]) / Math.max(0.1, a[1] - b[1])) * sway) : 0 });
}

// stencil font (painted strokes): flat quads along each stroke
const GLYPH = {
  A: [[[0, 0], [0.3, 1], [0.6, 0]], [[0.12, 0.4], [0.48, 0.4]]],
  P: [[[0, 0], [0, 1], [0.45, 1], [0.6, 0.85], [0.6, 0.65], [0.45, 0.5], [0, 0.5]]],
  E: [[[0.6, 1], [0, 1], [0, 0], [0.6, 0]], [[0, 0.5], [0.45, 0.5]]],
  F: [[[0.6, 1], [0, 1], [0, 0]], [[0, 0.5], [0.45, 0.5]]],
  R: [[[0, 0], [0, 1], [0.45, 1], [0.6, 0.85], [0.6, 0.65], [0.45, 0.5], [0, 0.5]], [[0.3, 0.5], [0.6, 0]]],
  L: [[[0, 1], [0, 0], [0.55, 0]]],
  Y: [[[0, 1], [0.3, 0.55], [0.6, 1]], [[0.3, 0.55], [0.3, 0]]],
  O: [[[0.15, 0], [0.45, 0], [0.6, 0.15], [0.6, 0.85], [0.45, 1], [0.15, 1], [0, 0.85], [0, 0.15], [0.15, 0]]],
  S: [[[0.6, 0.85], [0.45, 1], [0.15, 1], [0, 0.85], [0, 0.65], [0.15, 0.5], [0.45, 0.5], [0.6, 0.35], [0.6, 0.15], [0.45, 0], [0.15, 0], [0, 0.15]]],
  T: [[[0, 1], [0.6, 1]], [[0.3, 1], [0.3, 0]]],
  D: [[[0, 0], [0, 1], [0.35, 1], [0.6, 0.75], [0.6, 0.25], [0.35, 0], [0, 0]]],
  C: [[[0.6, 0.85], [0.45, 1], [0.15, 1], [0, 0.85], [0, 0.15], [0.15, 0], [0.45, 0], [0.6, 0.15]]],
  U: [[[0, 1], [0, 0.15], [0.15, 0], [0.45, 0], [0.6, 0.15], [0.6, 1]]],
  N: [[[0, 0], [0, 1], [0.6, 0], [0.6, 1]]],
  G: [[[0.6, 0.85], [0.45, 1], [0.15, 1], [0, 0.85], [0, 0.15], [0.15, 0], [0.45, 0], [0.6, 0.15], [0.6, 0.45], [0.35, 0.45]]],
  I: [[[0.1, 0], [0.1, 1]]],
  V: [[[0, 1], [0.3, 0], [0.6, 1]]],
  W: [[[0, 1], [0.15, 0], [0.3, 0.6], [0.45, 0], [0.6, 1]]],
  K: [[[0, 0], [0, 1]], [[0.6, 1], [0, 0.45]], [[0.2, 0.6], [0.6, 0]]],
  H: [[[0, 0], [0, 1]], [[0.6, 0], [0.6, 1]], [[0, 0.5], [0.6, 0.5]]],
  M: [[[0, 0], [0, 1], [0.3, 0.45], [0.6, 1], [0.6, 0]]],
};
const ADV = (c) => (c === ' ' ? 0.45 : c === 'I' ? 0.35 : 0.8);
const textWidth = (t) => { let w = 0; for (const c of t) w += ADV(c); return w - 0.2; };
/** Painted text on a plane: start o (baseline left), right r and up u unit vectors, normal = r x u. */
function paintText(m, text, o, r, u, h, color, opt = {}) {
  const n = norm(cross(r, u)), w = opt.w || h * 0.11, off = opt.off || 0.004;
  let x = 0;
  for (const c of text) {
    for (const st of GLYPH[c] || []) {
      for (let i = 0; i + 1 < st.length; i++) {
        const a = [x + st[i][0] * h, st[i][1] * h], b = [x + st[i + 1][0] * h, st[i + 1][1] * h];
        const A = [o[0] + r[0] * a[0] + u[0] * a[1] + n[0] * off, o[1] + r[1] * a[0] + u[1] * a[1] + n[1] * off, o[2] + r[2] * a[0] + u[2] * a[1] + n[2] * off];
        const d = [r[0] * (b[0] - a[0]) + u[0] * (b[1] - a[1]), r[1] * (b[0] - a[0]) + u[1] * (b[1] - a[1]), r[2] * (b[0] - a[0]) + u[2] * (b[1] - a[1])];
        const ld = Math.hypot(...d) || 1, e = [d[0] / ld, d[1] / ld, d[2] / ld];
        const sv = norm(cross(n, e)), vv = [sv[0] * w, sv[1] * w, sv[2] * w];
        const ext = [e[0] * w * 0.5, e[1] * w * 0.5, e[2] * w * 0.5];
        m.quad([A[0] - vv[0] / 2 - ext[0], A[1] - vv[1] / 2 - ext[1], A[2] - vv[2] / 2 - ext[2]], [d[0] + ext[0] * 2, d[1] + ext[1] * 2, d[2] + ext[2] * 2], vv, { color, sub: 9, mat: opt.mat || 0, seed: opt.seed || 0 });
      }
    }
    x += ADV(c) * h;
  }
}

/** A person, simple and readable at 8 m: stands at (x, 0, z) facing yaw (0 = toward +z). o: { coat, legs, skin, gown, helmet, arms:[[shoulder->hand]] } */
function figure(m, x, z, yaw, o = {}) {
  const F = frame([x, 0, z], rot(yaw, 0, 0));
  const coat = o.coat || hex('#2a2a30'), legs = o.legs || hex('#1e1e22'), skin = o.skin || hex('#8a5a40');
  if (o.gown) {
    m.cyl(F.P([0, 0.02, 0]), F.V([0, 0.95, 0]), 0.36, { rad1: 0.17, seg: 12, color: o.gown, sub: 0.5, caps: false });
    m.cyl(F.P([0, 0.97, 0]), F.V([0, 0.5, 0]), 0.16, { rad1: 0.19, seg: 10, color: o.gown, sub: 0.5 });
  } else {
    for (const s of [-1, 1]) m.cyl(F.P([s * 0.1, 0.05, 0]), F.V([0, 0.85, 0]), 0.075, { rad1: 0.085, seg: 7, color: legs, sub: 0.5 });
    for (const s of [-1, 1]) m.box(F.P([s * 0.1, 0.05, 0.05]), [0.06, 0.05, 0.12], { rot: F.R, color: hex('#141414'), sub: 0.3 });
    m.cyl(F.P([0, 0.85, 0]), F.V([0, 0.62, 0]), 0.19, { rad1: 0.21, seg: 10, color: coat, sub: 0.5 });
    if (o.strip) m.cyl(F.P([0, 1.0, 0]), F.V([0, 0.06, 0]), 0.2, { seg: 10, color: o.strip, sub: 0.5, caps: false });
  }
  m.cyl(F.P([0, 1.47, 0]), F.V([0, 0.08, 0]), 0.05, { seg: 6, color: skin });
  blob(m, F.P([0, 1.63, 0.01]), [0.095, 0.115, 0.105], { color: skin, seg: 8, rings: 6 });
  if (o.helmet) blob(m, F.P([0, 1.69, 0]), [0.13, 0.07, 0.14], { color: o.helmet, seg: 8, rings: 4 });
  if (o.hair) blob(m, F.P([0, 1.7, -0.03]), [0.11, 0.09, 0.11], { color: o.hair, seg: 8, rings: 5 });
  for (const [a, b] of o.arms || [[[-0.22, 1.4, 0], [-0.26, 0.95, 0.05]], [[0.22, 1.4, 0], [0.26, 0.95, 0.05]]]) {
    const A = F.P(a), B = F.P(b);
    m.cyl(A, [B[0] - A[0], B[1] - A[1], B[2] - A[2]], 0.05, { seg: 6, color: o.gown || coat, caps: false, sub: 0.6 });
    blob(m, B, [0.045, 0.05, 0.045], { color: skin, seg: 6, rings: 4 });
  }
  return F;
}

// ================================================================ area 1: the stage
function stageArea() {
  const m = new Mesh();
  const HW = 6.2, FRONT = 1.6, BZ = -5.5;
  const HOLE = { x0: -1.5, x1: 1.5, z0: -1.2, z1: 1.2 };

  // ======== the stage boards: oak planks running up and downstage, worn pale where they fight, sooty toward the fire
  const PL = 0.15, X0 = -1.5 - PL * 64, NPL = 64 * 2 + 20 + 1;
  const boardColor = (k, seg) => (p) => {
    const g = fbm(p[0] * 2.5 + k * 0.37, 0.5 + seg, p[2] * 0.42, 2);
    let c = scale(mix(OAK, OAK_D, g), 0.8 + 0.36 * hash3(k, seg, 3));
    const wear = Math.exp(-Math.pow(p[0] / 5.2, 2)) * Math.exp(-Math.pow((p[2] + 0.1) / 1.4, 2)) * 0.32;
    c = mix(c, OAK_W, wear);
    const s = clamp01((fbm(p[0] * 0.35 + 2, 3.3, p[2] * 0.45, 3) - 0.52) * 2.6) * 0.5 + clamp01((-p[2] - 3.4) * 0.3);
    c = mix(c, CHAR, Math.min(0.75, s));
    const wing = smooth(6.3, 6.9, Math.abs(p[0]));
    return mix(c, BLACKPAINT, wing * 0.75);
  };
  for (let k = 0; k < NPL; k++) {
    const x0 = X0 + k * PL;
    if (x0 > 11.2) break;
    const inHole = x0 >= HOLE.x0 - 1e-6 && x0 + PL <= HOLE.x1 + 1e-6;
    // butt joints: boards 1.6-3.4 m long, staggered per plank
    const cuts = [FRONT];
    let z = FRONT - (0.4 + 2.6 * hash3(k, 1, 7));
    while (z > BZ - 0.3) { cuts.push(z); z -= 1.6 + 1.8 * hash3(k, Math.round(z * 10), 9); }
    cuts.push(BZ - 0.3);
    if (inHole) { cuts.push(HOLE.z1, HOLE.z0); cuts.sort((a, b) => b - a); }
    for (let i = 0; i + 1 < cuts.length; i++) {
      const za = cuts[i], zb = cuts[i + 1];
      if (za - zb < 0.02) continue;
      const mid = (za + zb) / 2;
      const brk = inHole && mid < HOLE.z1 && mid > HOLE.z0;
      m.range(brk ? 'boards_break' : 'boards', brk ? { show: 'intact', casts: false } : { casts: false });
      m.quad([x0, 0, za], [PL, 0, 0], [0, 0, zb - za], { color: boardColor(k, i), sub: 0.45 });
    }
  }
  // spike marks (coloured tape) and glow tape on the boards
  m.range('boards', { casts: false });
  for (const [x, z, c, glow] of [[-2.6, -0.2, hex('#d8d0c0'), 0], [2.6, -0.2, hex('#d8d0c0'), 0], [-4.4, 0.6, hex('#c83a2a'), 0], [4.4, 0.6, hex('#c83a2a'), 0],
    [-6.0, 1.2, hex('#4a7a40'), 1], [6.0, 1.2, hex('#4a7a40'), 1], [-3.0, -2.4, hex('#d8b030'), 0], [3.4, -2.0, hex('#3a6ad0'), 0]]) {
    paint(m, [x - 0.12, 0.003, z + 0.025], [0.24, 0, 0], [0, 0, -0.05], scale(c, glow ? 0.22 : 1), { mat: glow ? 5 : 0, seed: 30 });
    paint(m, [x - 0.025, 0.003, z + 0.12], [0.05, 0, 0], [0, 0, -0.24], scale(c, glow ? 0.22 : 1), { mat: glow ? 5 : 0, seed: 31 });
  }
  // the stage lip: brass nosing, black-painted front, the dark orchestra pit below
  m.range('stage');
  m.box([0, -0.02, FRONT + 0.02], [12, 0.025, 0.025], { color: BRASS, mat: 4, sub: 1.5, skip: ['ny'] });
  m.quad([-12, -1.5, FRONT + 0.045], [24, 0, 0], [0, 1.455, 0], { color: vary(BLACKPAINT, 0.2, 1, 2), sub: 1.5 });
  m.quad([-12, -2.4, 4.6], [24, 0, 0], [0, 0, -(4.6 - FRONT - 0.05)], { color: scale(BLACKPAINT, 0.6), sub: 3 });
  m.box([0, -0.4, 4.5], [12, 0.4, 0.04], { color: VELVET_D, sub: 2 });
  // the footlights: a brass trough along the edge, bulbs peeking over its lip
  m.box([0, 0.04, FRONT - 0.1], [9.2, 0.04, 0.09], { color: scale(BRASS, 0.7), mat: 4, sub: 1.5, skip: ['ny'] });
  m.box([0, 0.075, FRONT - 0.02], [9.2, 0.035, 0.012], { color: BRASS, mat: 4, sub: 1.5, skip: ['ny'] });
  for (let i = 0; i < 41; i++) {
    const x = -9.0 + i * 0.45;
    blob(m, [x, 0.115, FRONT - 0.12], [0.032, 0.03, 0.032], { color: scale(WARM, 0.55), mat: 5, seed: 40 + (i % 9) * 23, seg: 6, rings: 4 });
    m.box([x, 0.09, FRONT - 0.2], [0.05, 0.05, 0.012], { rot: rot(0, -0.5, 0), color: scale(BRASS, 0.55), mat: 4, sub: 0.2 });
  }

  // ======== the walls: stacks of scenery flats leaning against the wing rails (their backs to us)
  m.range('wings');
  const flatBack = (m2, s, z0, z1, dx, lean, h, label, seed) => {
    const R = rot(0, 0, -s * lean), D = (z1 - z0) / 2, zc = (z0 + z1) / 2;
    const F = frame([s * (HW + dx), 0, zc], R);
    // the canvas face toward the stage centre, then the timber frame proud of it
    const cv = soot(vary(scale(CANVAS, 0.72), 0.14, 1.3, seed), 0.7, seed);
    m2.box(F.P([s * 0.02, h / 2, 0]), [0.02, h / 2, D], { rot: R, color: cv, sub: 0.6 });
    const bat = soot(BATTEN, 0.4, seed + 1);
    for (const zz of [-D + 0.04, D - 0.04]) m2.box(F.P([-s * 0.012, h / 2, zz]), [0.014, h / 2, 0.04], { rot: R, color: bat, sub: 0.9 });
    for (const yy of [0.05, h * 0.36, h * 0.68, h - 0.05]) m2.box(F.P([-s * 0.012, yy, 0]), [0.014, 0.035, D - 0.08], { rot: R, color: bat, sub: 0.9 });
    const dl = Math.hypot(2 * D - 0.2, h * 0.32), ang = Math.atan2(h * 0.32, 2 * D - 0.2);
    m2.box(F.P([-s * 0.012, h * 0.52, 0]), [0.012, 0.03, dl / 2], { rot: mulM(R, rot(0, s > 0 ? -ang : ang, 0)), color: bat, sub: 0.9 });
    if (label) {
      const rr = [0, 0, s], uu = F.V([0, 1, 0]);
      const w = textWidth(label) * 0.22;
      const o = F.P([-s * 0.003, 1.2, -s * w / 2]);
      paintText(m2, label, o, rr, uu, 0.22, hex('#2a201a'), { off: 0.003 });
    }
  };
  const mulM = (A, B) => { const r = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r.push(A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j]); return r; };
  for (const s of [-1, 1]) {
    flatBack(m, s, -2.1, -0.5, 0.0, 0.05, 5.0, s < 0 ? 'GARDEN' : 'PALACE', 3 + s);
    flatBack(m, s, -0.75, 0.75, 0.05, 0.045, 5.4, s < 0 ? 'ACT II' : 'ACT III', 5 + s);
    flatBack(m, s, 0.55, 2.0, 0.1, 0.055, 4.8, '', 7 + s);
    // the wing rail the flats lean on, and its floor plate
    m.box([s * (HW + 0.5), 5.2, -0.1], [0.06, 0.06, 2.2], { color: IRON_D, mat: 4, sub: 1 });
    m.box([s * (HW + 0.25), 0.03, -0.05], [0.16, 0.03, 2.1], { color: IRON_D, mat: 4, sub: 1, skip: ['ny'] });
    // black velour legs masking the wings, two deep, catching firelight on their folds
    drape(m, s < 0 ? -10.6 : 6.55, s < 0 ? -6.55 : 10.6, 0, 8.5, -2.25, { amp: 0.08, per: 0.45, phase: s, color: VELOUR, ny: 3 });
    drape(m, s < 0 ? -10.6 : 6.95, s < 0 ? -6.95 : 10.6, 0, 8.5, -4.25, { amp: 0.08, per: 0.5, phase: 2 * s, color: VELOUR, ny: 3 });
    // pipes for the legs
    m.box([s * 8.6, 8.55, -2.25], [2.1, 0.03, 0.03], { color: IRON_D, mat: 4, sub: 1 });
    m.box([s * 8.8, 8.55, -4.25], [1.9, 0.03, 0.03], { color: IRON_D, mat: 4, sub: 1 });
  }
  // stage right wing: a lighting boom, and a stagehand fighting the fire with a hose
  {
    const x = 7.15, z = -3.2;
    m.cyl([x, 0, z], [0, 5.4, 0], 0.03, { seg: 6, color: IRON_D, mat: 4 });
    m.cyl([x, 0, z], [0, 0.02, 0], 0.25, { seg: 10, color: IRON_D, mat: 4 });
    for (const y of [1.3, 2.4, 3.5, 4.6]) {
      m.cyl([x - 0.05, y, z + 0.02], [-0.32, -0.08, 0.06], 0.09, { seg: 8, color: hex('#262626'), mat: 4 });
      m.box([x - 0.4, y - 0.1, z + 0.08], [0.012, 0.11, 0.1], { color: hex('#202020'), mat: 4, sub: 0.3 });
    }
    figure(m, 8.25, -3.35, -2.2, { coat: hex('#3a3430'), legs: hex('#242222'), skin: hex('#9a6a4a'), helmet: hex('#b8a040'), strip: hex('#b8b8a8'),
      arms: [[[-0.2, 1.38, 0], [-0.12, 1.15, 0.38]], [[0.2, 1.38, 0], [0.05, 1.28, 0.42]]] });
    // the hose: from a reel on the floor up to the nozzle in the stagehand's hands, aimed at the fire upstage
    m.cyl([9.3, 0.4, -3.6], [0, 0, 0.3], 0.4, { seg: 14, color: hex('#8a2a1a'), sub: 0.5 });
    let prev = [9.3, 0.2, -3.2];
    for (const p of [[8.9, 0.03, -3.0], [8.5, 0.03, -2.95], [8.2, 0.6, -3.05], [7.95, 1.18, -3.15], [7.7, 1.36, -3.45]]) {
      m.cyl(prev, [p[0] - prev[0], p[1] - prev[1], p[2] - prev[2]], 0.035, { seg: 6, color: hex('#b8a888'), caps: false, sub: 2 });
      prev = p;
    }
    m.cyl(prev, [-0.18, 0.08, -0.22], 0.03, { rad1: 0.018, seg: 6, color: BRASS, mat: 4 });
  }
  // stage left wing: a scenery flat burning between the legs, and a hanging WAY OUT sign
  m.range('wings');
  {
    const R = rot(0.25, 0, 0.06), F = frame([-8.6, 0, -4.8], R);
    m.box(F.P([0, 2.0, 0]), [0.7, 2.0, 0.025], { rot: R, color: (p) => mix(CANVAS, CHAR, clamp01((p[1] - 1.2) / 1.6)), sub: 0.4 });
    for (const xx of [-0.66, 0.66]) m.box(F.P([xx, 2.0, 0.03]), [0.035, 2.0, 0.015], { rot: R, color: scale(BATTEN, 0.6), sub: 1 });
  }
  for (const s of [-1, 1]) {
    const x = s * 8.1, z = -3.2, y = 2.85;
    m.box([x, y, z], [0.42, 0.13, 0.03], { color: hex('#101418'), sub: 0.5 });
    paintText(m, 'WAY OUT', [x - textWidth('WAY OUT') * 0.11 / 2, y - 0.055, z + 0.031], [1, 0, 0], [0, 1, 0], 0.11, scale(EXITB, 0.5), { mat: 5, w: 0.016, seed: 60, off: 0.001 });
    rope(m, [x - 0.3, y + 0.13, z], [x - 0.3, 8.4, z], 0.006, IRON_D, 0, 4);
    rope(m, [x + 0.3, y + 0.13, z], [x + 0.3, 8.4, z], 0.006, IRON_D, 0, 4);
  }

  // ======== the set for The Ninth Lantern: a ground row balustrade, two gas-lamp props, the fallen chandelier, the laid-down crown
  m.range('set');
  {
    const z = -4.85, stoneP = vary(hex('#7a7088'), 0.14, 0.8, 5);
    for (const [x0, x1] of [[-10.5, -0.9], [0.9, 10.5]]) {
      m.box([(x0 + x1) / 2, 0.06, z], [(x1 - x0) / 2, 0.06, 0.02], { color: stoneP, sub: 0.8, skip: ['nz'] });
      m.box([(x0 + x1) / 2, 0.69, z], [(x1 - x0) / 2, 0.07, 0.02], { color: stoneP, sub: 0.8, skip: ['nz'] });
      for (let x = x0 + 0.18; x < x1 - 0.1; x += 0.3) {
        // a vase-shaped baluster cut from plywood: a fan of quads
        const prof = [[0.12, 0.035], [0.22, 0.06], [0.38, 0.065], [0.52, 0.04], [0.62, 0.03]];
        let py = 0.12, pw = 0.03;
        for (const [yy, ww] of prof) {
          if (yy - py > 1e-4) m.quad([x - pw, py, z + 0.021], [2 * pw, 0, 0], [0, yy - py, 0], { color: stoneP, sub: 9 });
          py = yy; pw = ww;
        }
        m.quad([x - pw, py, z + 0.021], [2 * pw, 0, 0], [0, 0.63 - py, 0], { color: stoneP, sub: 9 });
      }
      m.box([(x0 + x1) / 2, 0.38, z - 0.12], [(x1 - x0) / 2, 0.36, 0.015], { rot: rot(0, 0.3, 0), color: scale(BATTEN, 0.5), sub: 2, skip: ['pz'] });
    }
    // the steps up to the painted city between the two halves: two treads
    for (let i = 0; i < 3; i++) m.box([0, 0.08 + i * 0.16, z - 0.15 - i * 0.28], [0.9, 0.08 + i * 0.08 * 0, 0.14], { color: vary(hex('#6a6070'), 0.1, 2, 9 + i), sub: 0.6 });
  }
  // gas-lamp props at the back, still lit
  for (const s of [-1, 1]) {
    const x = s * 4.2, z = -4.45;
    m.cyl([x, 0, z], [0, 0.12, 0], 0.16, { rad1: 0.12, seg: 10, color: IRON_D, mat: 4 });
    m.cyl([x, 0.12, z], [0, 2.55, 0], 0.045, { rad1: 0.03, seg: 8, color: IRON_D, mat: 4, sub: 0.6 });
    m.box([x, 2.7, z], [0.13, 0.025, 0.13], { color: IRON_D, mat: 4, sub: 0.3 });
    m.box([x, 2.9, z], [0.11, 0.17, 0.11], { color: scale(WARM, 0.32), mat: 5, sub: 0.3, seed: 70 + s });
    m.cyl([x, 3.07, z], [0, 0.14, 0], 0.16, { rad1: 0.02, seg: 8, color: IRON_D, mat: 4 });
    m.box([x + s * 0.28, 2.55, z], [0.28, 0.018, 0.018], { color: IRON_D, mat: 4, sub: 0.6 });
  }
  // the fallen chandelier, crystals scattered across the boards
  {
    const cx = -3.4, cz = -3.15;
    const br = soot(BRASS, 0.5, 11);
    m.torus([cx, 0.32, cz], norm([0.3, 0.94, 0.15]), 1.0, 0.05, { seg: 30, side: 5, color: br, mat: 4 });
    m.torus([cx + 0.1, 0.8, cz - 0.05], norm([0.25, 0.96, 0.1]), 0.6, 0.04, { seg: 22, side: 5, color: br, mat: 4 });
    m.cyl([cx - 0.1, 0.05, cz], [0.28, 1.4, 0.1], 0.07, { rad1: 0.04, seg: 8, color: br, mat: 4, sub: 0.4 });
    blob(m, [cx + 0.08, 0.95, cz + 0.02], [0.14, 0.18, 0.14], { color: br, mat: 4, seg: 8, rings: 5 });
    const r = rng(77);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2, rr = 0.95;
      const p0 = [cx + 0.05 + Math.cos(a) * 0.12, 0.78, cz + Math.sin(a) * 0.12];
      const p1 = [cx + Math.cos(a) * rr * 0.6, 0.62 + 0.25 * Math.cos(a) * 0.3, cz + Math.sin(a) * rr * 0.6];
      const p2 = [cx + Math.cos(a) * rr, 0.32 + Math.cos(a) * 0.3, cz + Math.sin(a) * rr * 0.97];
      m.cyl(p0, [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], 0.018, { seg: 5, color: br, mat: 4, caps: false, sub: 9 });
      m.cyl(p1, [p2[0] - p1[0], p2[1] - p1[1] + 0.12, p2[2] - p1[2]], 0.018, { seg: 5, color: br, mat: 4, caps: false, sub: 9 });
      if (r() < 0.6) m.cyl([p2[0], p2[1] + 0.1, p2[2]], [0, 0.12, 0], 0.014, { seg: 5, color: hex('#d8d0c0') });
    }
    for (let i = 0; i < 56; i++) {
      const a = r() * Math.PI * 2, d = i < 22 ? 0.95 + r() * 0.1 : 0.3 + Math.pow(r(), 0.7) * 2.1;
      const y = i < 22 ? 0.25 + Math.cos(a) * 0.3 - 0.06 : 0.025;
      drop(m, [cx + Math.cos(a) * d, Math.max(0.025, y), cz + Math.sin(a) * d * 0.8], 0.025 + r() * 0.015, GLASS, (i * 37) & 255);
    }
    // its chain, snapped, still hanging from the flies
    for (let y = 1.05; y < 9.5; y += 0.16) m.cyl([cx + 0.13, y, cz], [0, 0.13, 0], 0.012, { seg: 4, color: IRON, mat: 4, caps: false, sub: 9, sway: Math.round(clamp01((9.5 - y) / 8.5) * 70) });
  }
  // the crown Odalie laid down, and her plywood spear
  {
    const c = [1.2, 0.05, -2.6];
    m.torus(c, [0.12, 0.99, 0.05], 0.13, 0.025, { seg: 14, side: 5, color: GOLD, mat: 4 });
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      m.cyl([c[0] + Math.cos(a) * 0.13, c[1], c[2] + Math.sin(a) * 0.13], [0, 0.11, 0], 0.022, { rad1: 0.004, seg: 4, color: GOLD, mat: 4 });
    }
    m.cyl([1.9, 0.03, -1.9], [1.9, 0.01, -0.9], 0.02, { seg: 6, color: hex('#8a6a40'), sub: 9 });
    m.cyl([3.8, 0.04, -2.8], [0.22, 0, -0.1], 0.05, { rad1: 0.004, seg: 6, color: hex('#a8a8b0'), mat: 4 });
  }
  // a fallen lighting batten across the right of the stage, its drape still burning
  {
    const a = [2.5, 0.1, -3.4], b = [5.8, 0.42, -4.3];
    m.cyl(a, [b[0] - a[0], b[1] - a[1], b[2] - a[2]], 0.03, { seg: 6, color: IRON_D, mat: 4, sub: 9 });
    for (let i = 0; i < 4; i++) {
      const t = 0.15 + i * 0.24, p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + 0.12, a[2] + (b[2] - a[2]) * t];
      const d = norm([Math.sin(i * 2.1), 0.3 + 0.4 * Math.cos(i), Math.cos(i * 1.7)]);
      m.cyl(p, [d[0] * 0.3, d[1] * 0.3, d[2] * 0.3], 0.09, { seg: 8, color: hex('#2a2a2a'), mat: 4 });
      if (i === 2) disc(m, [p[0] + d[0] * 0.305, p[1] + d[1] * 0.305, p[2] + d[2] * 0.305], 0.075, d, scale(WARM, 0.4), { mat: 5, seed: 90, seg: 10 });
    }
    m.quad([3.0, 0.02, -3.45], [2.6, 0.08, -0.75], [0, 0, -0.5], { color: (p) => mix(VELOUR, CHAR, fbm(p[0] * 2, 0, p[2] * 2, 2)), sub: 0.3 });
  }
  // plinths for the founders' busts
  for (const s of [-1, 1]) {
    const x = s * 2.6, z = -0.75, mar = vary(hex('#8a8272'), 0.1, 3, s);
    m.box([x, 0.06, z], [0.25, 0.06, 0.25], { color: mar, sub: 0.3, skip: ['ny'] });
    m.box([x, 0.55, z], [0.18, 0.43, 0.18], { color: mar, sub: 0.3, skip: ['ny'] });
    m.box([x, 1.01, z], [0.24, 0.04, 0.24], { color: mar, sub: 0.3 });
    for (const dx of [-0.11, -0.04, 0.04, 0.11]) m.box([x + dx, 0.55, z + 0.183], [0.012, 0.36, 0.004], { color: scale(mar, 0.7), sub: 0.4 });
    // a brass name plate (invented founders)
    m.box([x, 0.85, z + 0.183], [0.1, 0.03, 0.004], { color: BRASS, mat: 4, sub: 0.2 });
  }

  // ======== objects
  for (const s of [-1, 1]) {
    const id = s < 0 ? 'fly_line_l' : 'fly_line_r', x = s * 5.2, z = -0.45;
    m.range(`obj:${id}`, { object: id, pivot: [x, 6.5, z] });
    rope(m, [x, 9.6, z], [x, 1.66, z], 0.018, ROPE, 230);
    rope(m, [x + s * 0.1, 9.6, z - 0.02], [x + s * 0.55, 0.32, z - 0.08], 0.015, ROPE, 120);
    m.box([x + s * 0.55, 0.3, z - 0.08], [0.09, 0.025, 0.03], { color: IRON_D, mat: 4, sub: 0.2, sway: 0 });
    m.box([x + s * 0.55, 0.12, z - 0.08], [0.05, 0.12, 0.05], { color: IRON_D, mat: 4, sub: 0.2 });
    m.torus([x, 1.68, z], [0, 0, 1], 0.045, 0.01, { seg: 10, side: 4, color: IRON, mat: 4, sway: 238 });
    blob(m, [x, 1.36, z], [0.17, 0.27, 0.15], { color: soot(SACK, 0.4, 3 + s), seg: 10, rings: 7, sway: 245 });
    m.cyl([x, 1.58, z], [0, 0.07, 0], 0.07, { rad1: 0.03, seg: 8, color: scale(SACK, 0.8), sway: 240 });
    paintText(m, 'SAND', [x - 0.13, 1.3, z + 0.152], [1, 0, 0], [0, 1, 0], 0.08, hex('#3a2a1a'), { off: 0.002 });
  }
  for (const s of [-1, 1]) {
    const id = s < 0 ? 'founder_bust_l' : 'founder_bust_r', x = s * 2.6, z = -0.75;
    m.range(`obj:${id}`, { object: id, pivot: [x, 1.3, z] });
    const pl = soot(PLASTER, 0.45, 13 + s);
    blob(m, [x, 1.18, z], [0.27, 0.14, 0.15], { color: pl, seg: 12, rings: 6 });
    m.box([x, 1.07, z], [0.2, 0.025, 0.12], { color: pl, sub: 0.2 });
    m.cyl([x, 1.26, z], [0, 0.13, 0], 0.065, { seg: 8, color: pl });
    blob(m, [x, 1.5, z + 0.01], [0.105, 0.135, 0.12], { color: pl, seg: 10, rings: 8 });
    blob(m, [x, 1.48, z + 0.12], [0.02, 0.035, 0.025], { color: pl, seg: 6, rings: 4 });
    if (s < 0) {
      blob(m, [x, 1.4, z + 0.06], [0.085, 0.07, 0.07], { color: pl, seg: 8, rings: 5 });
      m.box([x, 1.25, z + 0.05], [0.13, 0.04, 0.1], { color: pl, sub: 0.2 });
    } else {
      blob(m, [x, 1.6, z - 0.07], [0.07, 0.065, 0.06], { color: pl, seg: 8, rings: 5 });
      m.torus([x, 1.28, z + 0.03], [0, 1, 0.25], 0.09, 0.012, { seg: 12, side: 4, color: pl });
    }
  }
  {
    const x = 0, z = -1.05;
    m.range('obj:stage_lift', { object: 'stage_lift', pivot: [x, 0.3, z] });
    m.box([x, 0.015, z], [0.22, 0.015, 0.16], { color: IRON_D, mat: 4, sub: 0.2 });
    m.cyl([x - 0.03, 0.3, z], [0.06, 0, 0], 0.26, { seg: 14, color: IRON, mat: 4, caps: true });
    m.box([x, 0.15, z], [0.05, 0.14, 0.06], { color: IRON_D, mat: 4, sub: 0.2 });
    m.cyl([x, 0.3, z], [0.17, 0.75, 0.1], 0.025, { seg: 6, color: IRON, mat: 4 });
    m.cyl([x + 0.16, 1.0, z + 0.095], [0.035, 0.16, 0.02], 0.035, { seg: 8, color: hex('#b82a1a') });
    m.box([x, 0.12, z + 0.065], [0.08, 0.03, 0.004], { color: BRASS, mat: 4, sub: 0.2 });
  }
  // the lift trap outline in the boards (inside the break zone)
  m.range('boards_break', { show: 'intact', casts: false });
  for (const [o, u, v] of [[[-0.62, 0.004, -0.45], [1.24, 0, 0], [0, 0, -0.025]], [[-0.62, 0.004, 0.62], [1.24, 0, 0], [0, 0, -0.025]],
    [[-0.62, 0.004, 0.62], [0.025, 0, 0], [0, 0, -1.07]], [[0.595, 0.004, 0.62], [0.025, 0, 0], [0, 0, -1.07]]]) paint(m, o, u, v, hex('#1a120c'));
  // the break: plank chunks (the zone x -1.5..1.5, z -1.2..1.2), four cracks
  for (let k = 0; k < 10; k++) {
    const x = -1.35 + k * 0.3, z = (k & 1 ? -0.45 : 0.45);
    m.piece([x, -0.02, z], [0.075, 0.022, 0.55 + (k % 3) * 0.1], scale(OAK, 0.7), 1 + (k % 4), 0, 100 + k);
  }
  for (let k = 0; k < 4; k++) m.piece([-0.9 + k * 0.6, -0.15, 0.0], [0.6, 0.06, 0.04], scale(OAK_D, 0.6), 2 + (k % 3), 0, 120 + k);

  // ======== the backdrop: a painted night city under nine lanterns, burning from the top edge down
  m.range('backdrop', { casts: false });
  const burnY = (x) => 3.45 + 0.5 * (fbm(x * 0.3 + 4.1, 1.7, 2.2, 3) - 0.5) * 2 + 0.2 * (fbm(x * 1.5, 5.5, 1.1, 2) - 0.5) * 2 + 0.03 * Math.abs(x);
  {
    const rows = [0, 0.7, 1.4, 2.0, 2.5, 2.9, 3.2, 3.5, 3.8, 4.1, 4.4, 4.8, 5.2];
    const sky = (x, y) => {
      const b = burnY(x);
      let c = mix(SKYP_H, SKYP, smooth(0.4, 2.6, y));
      c = scale(c, 0.9 + 0.2 * fbm(x * 0.6, y * 0.8, 3, 2));
      c = mix(c, scale(hex('#5a3010'), 0.6), smooth(b - 0.7, b - 0.15, y) * 0.8);
      return mix(c, CHAR, smooth(b - 0.3, b - 0.02, y));
    };
    for (let x = -12; x < 12 - 1e-6; x += 0.2) {
      const xl = x, xr = x + 0.2, bl = burnY(xl), br = burnY(xr);
      for (let j = 0; j + 1 < rows.length; j++) {
        const ya = rows[j], yb = rows[j + 1];
        if (ya >= Math.max(bl, br)) break;
        const tl = Math.max(ya, Math.min(yb, bl)), tr = Math.max(ya, Math.min(yb, br));
        const n = [0, 0, 1];
        const a = m.vert([xl, ya, BZ], n, sky(xl, ya), 0), b = m.vert([xr, ya, BZ], n, sky(xr, ya), 0);
        const c = m.vert([xr, tr, BZ], n, sky(xr, tr), 0), d = m.vert([xl, tl, BZ], n, sky(xl, tl), 0);
        m.tri(a, b, c); m.tri(a, c, d);
      }
    }
    // the canvas batten at the bottom, and the burning edge: a glowing rim along the ragged line
    m.box([0, 0.04, BZ + 0.03], [12, 0.04, 0.03], { color: scale(BATTEN, 0.5), sub: 2 });
    m.range('fire', { casts: false });
    for (let x = -12; x < 12 - 1e-6; x += 0.1) {
      const b0 = burnY(x), b1 = burnY(x + 0.1), k = 0.55 + 0.45 * fbm(x * 2.3, 1, 1, 2);
      const n = [0, 0, 1], seed = (Math.round(x * 10) * 13) & 255;
      const a = m.vert([x, b0 - 0.05, BZ + 0.006], n, scale(EMBER, 0.28 * k), 5, seed), bb = m.vert([x + 0.1, b1 - 0.05, BZ + 0.006], n, scale(EMBER, 0.28 * k), 5, seed);
      const c = m.vert([x + 0.1, b1 + 0.012, BZ + 0.006], n, scale(FIRE_Y, 0.5 * k), 5, seed), d = m.vert([x, b0 + 0.012, BZ + 0.006], n, scale(FIRE_Y, 0.5 * k), 5, seed);
      m.tri(a, bb, c); m.tri(a, c, d);
    }
    // little flames licking along the burning edge (short: the fire stays above 2.8 m)
    for (let x = -11.6; x < 11.6; x += 0.34 + 0.3 * hash3(Math.round(x * 10), 2, 2)) {
      const h = 0.18 + 0.5 * hash3(Math.round(x * 10), 3, 3);
      flame(m, x, burnY(x) - 0.03, BZ + 0.012, 0.16 + 0.12 * hash3(Math.round(x * 10), 4, 4), h, { k: 0.45, seed: (Math.round(x * 10) * 7) & 255, lean: 0.15 * (hash3(Math.round(x * 10), 5, 5) - 0.5) });
    }
  }
  // the painting itself, on the canvas: the city's towers and domes, painted windows lit by pinholes, nine lanterns, a moon
  m.range('backdrop', { casts: false });
  {
    const z = BZ + 0.005, r = rng(2027);
    const n = [0, 0, 1];
    const silhouette = (x0, x1, h, kind) => {
      const col = scale(CITYP, 0.7 + 0.25 * r());
      paint(m, [x0, 0.0, z], [x1 - x0, 0, 0], [0, h, 0], col);
      paint(m, [x1 - 0.04, 0.0, z + 0.0005], [0.04, 0, 0], [0, h, 0], CITYP_L);
      if (kind === 'dome') { disc(m, [(x0 + x1) / 2, h, z], (x1 - x0) / 2, n, col, { arc: 0.5, seg: 14 }); m.quad([(x0 + x1) / 2 - 0.02, h + (x1 - x0) / 2, z], [0.04, 0, 0], [0, 0.35, 0], { color: col, sub: 9 }); }
      if (kind === 'spire') {
        const a = m.vert([x0 + 0.05, h, z], n, col, 0), b = m.vert([x1 - 0.05, h, z], n, col, 0), c = m.vert([(x0 + x1) / 2, h + 0.7 + r() * 0.4, z], n, col, 0);
        m.tri(a, b, c);
      }
      if (kind === 'step') paint(m, [x0 + (x1 - x0) * 0.25, h, z], [(x1 - x0) * 0.5, 0, 0], [0, 0.3, 0], col);
      for (let wy = 0.35; wy < h - 0.15; wy += 0.22) for (let wx = x0 + 0.08; wx < x1 - 0.1; wx += 0.16) {
        if (r() > (wy > 1.5 ? 0.12 : 0.06)) continue;
        m.quad([wx, wy, z + 0.001], [0.05, 0, 0], [0, 0.08, 0], { color: scale(LANTERNP, 0.16), mat: 2, sub: 9, seed: (r() * 255) | 0 });
      }
    };
    let x = -12;
    while (x < 12) {
      const w = 0.45 + r() * 0.9, h = 0.9 + r() * 1.25;
      const kind = r() < 0.15 ? 'dome' : r() < 0.2 ? 'spire' : r() < 0.3 ? 'step' : '';
      silhouette(x, Math.min(12, x + w), Math.min(h, 2.05), kind);
      x += w;
    }
    // the Grand's own painted dome, centre left, with the thread of violet light caught among the stars
    silhouette(-1.6, 0.2, 1.65, '');
    disc(m, [-0.7, 1.65, z + 0.002], 0.82, n, scale(CITYP, 1.1), { arc: 0.5, seg: 20 });
    m.quad([-0.73, 2.47, z + 0.002], [0.06, 0, 0], [0, 0.32, 0], { color: CITYP, sub: 9 });
    // painted stars (pinholes) and nine lanterns in an arc over the city
    for (let i = 0; i < 160; i++) {
      const sx = -11.8 + r() * 23.6, sy = 2.1 + r() * 1.6;
      if (sy > burnY(sx) - 0.25) continue;
      const s = 0.025 + r() * 0.02;
      m.quad([sx, sy, z + 0.001], [s, 0, 0], [0, s, 0], { color: scale(STARP, 0.4), mat: 2, sub: 9, seed: (r() * 255) | 0 });
    }
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * (0.12 + 0.76 * (i / 8)), lx = Math.cos(a) * -7.5, ly = 2.25 + Math.sin(a) * 0.9;
      if (ly > burnY(lx) - 0.2) continue;
      paint(m, [lx - 0.07, ly - 0.1, z + 0.001], [0.14, 0, 0], [0, 0.2, 0], scale(LANTERNP, 1.1));
      paint(m, [lx - 0.05, ly - 0.07, z + 0.0015], [0.1, 0, 0], [0, 0.13, 0], scale(hex('#f0c868'), 0.9));
      m.quad([lx - 0.004, ly + 0.1, z + 0.001], [0.008, 0, 0], [0, 0.12, 0], { color: CITYP_L, sub: 9 });
    }
    disc(m, [4.6, 2.85, z + 0.001], 0.3, n, scale(MOONP, 0.95), { seg: 18 });
    disc(m, [4.7, 2.9, z + 0.0015], 0.26, n, scale(SKYP, 1.05), { seg: 18 });
  }

  // ======== behind the backdrop: the fire has the fly tower (flames, smoke, the brick back wall in firelight)
  m.range('fire', { casts: false });
  {
    const r = rng(404);
    // flames in clusters: where the fire has taken hold (fbm along x), tall; elsewhere sparse and low
    const heat = (x) => clamp01((fbm(x * 0.22 + 7.3, 2.1, 0.4, 3) - 0.35) * 2.6);
    for (const [z, k, y0, y1, step] of [[-7.6, 0.2, 2.6, 4.0, 0.5], [-6.4, 0.32, 2.9, 3.8, 0.4]]) {
      for (let x = -12; x < 12; x += step * (0.7 + 0.6 * r())) {
        const hx = heat(x);
        if (r() > 0.25 + 0.75 * hx) continue;
        const h = 0.6 + hx * (1.0 + r() * 1.6), w = 0.4 + r() * 0.5 + hx * 0.3;
        flame(m, x, y0 + r() * (y1 - y0), z, w, h, { k: k * (0.6 + 0.6 * hx) * (0.8 + 0.4 * r()), seed: (r() * 255) | 0, lean: 0.25 * (r() - 0.5) });
      }
    }
    // the glow of the fire on the smoke: patchy, hottest low over the fire clusters, dying to dark smoke up high
    m.quad([-14, 3.0, -8.45], [28, 0, 0], [0, 8, 0], { color: (p) => {
      const n = clamp01((fbm(p[0] * 0.3, p[1] * 0.35, 1, 3) - 0.38) * 2.2), up = clamp01(1 - (p[1] - 4.5) / 4.5);
      return scale(GLOWD, (0.06 + 0.55 * n * (0.4 + 0.6 * heat(p[0]))) * up);
    }, mat: 5, sub: 0.8, seed: 140 });
    // smoke banks rolling under the fly gallery: dark, lit orange from below by the bake
    for (let i = 0; i < 16; i++) {
      const x = -12 + i * 1.6 + r() * 0.8, y = 5.4 + r() * 2.8, z = -7.0 + r() * 0.5;
      blob(m, [x, y, z], [1.0 + r() * 0.9, 0.55 + r() * 0.5, 0.35], { color: scale(hex('#3a2a22'), 0.7 + 0.5 * r()), seg: 9, rings: 5 });
    }
    // a burning border behind the backdrop, burning in patches
    for (let x = -11; x < 11; x += 0.7) { if (r() < 0.2 + heat(x) * 0.6) flame(m, x + r() * 0.4, 6.3, -6.0, 0.28, 0.6 + r() * 0.9, { k: 0.35, seed: (r() * 255) | 0, lean: 0.3 * (r() - 0.5) }); }
    m.box([0, 6.3, -6.05], [11, 0.03, 0.03], { color: IRON_D, mat: 4, sub: 2 });
    // the strand: a thread of violet light caught high in the fly tower
    let prev = [-5.5, 8.6, -6.9];
    for (let i = 1; i <= 12; i++) {
      const p = [-5.5 + i * 0.9, 8.6 + Math.sin(i * 1.3) * 0.45 - (i > 6 ? (i - 6) * 0.25 : 0), -6.9 + Math.cos(i * 0.9) * 0.3];
      m.cyl(prev, [p[0] - prev[0], p[1] - prev[1], p[2] - prev[2]], 0.025, { seg: 5, color: scale(STRAND, 0.45), mat: 5, caps: false, sub: 9, seed: 150 });
      prev = p;
    }
  }
  m.range('house', { casts: false });
  m.quad([-14, 0, -8.6], [28, 0, 0], [0, 16, 0], { color: (p) => scale(mix(BRICK, SOOT, clamp01((p[1] - 3) / 8) * 0.7), 0.75 + 0.4 * fbm(p[0] * 0.9, p[1] * 0.9, 3, 3)), sub: 0.6 });
  m.quad([-14, -0.02, -5.5], [28, 0, 0], [0, 0, -3.1], { color: scale(BLACKPAINT, 0.8), sub: 2 });
  for (const s of [-1, 1]) m.quad(s < 0 ? [-14, 0, 2.6] : [14, 0, -8.6], [0, 0, s < 0 ? -11.2 : 11.2], [0, 16, 0], { color: scale(BRICK, 0.6), sub: 2 });
  // wings floor beyond the boards
  m.quad([-14, -0.005, FRONT], [2.8, 0, 0], [0, 0, BZ - FRONT], { color: BLACKPAINT, sub: 2 });
  m.quad([11.2, -0.005, FRONT], [2.8, 0, 0], [0, 0, BZ - FRONT], { color: BLACKPAINT, sub: 2 });

  // ======== the proscenium (gold), the house curtain (burnt), the iron fire curtain stuck halfway
  m.range('proscenium', { casts: false });
  for (const s of [-1, 1]) {
    const x = s * 7.9, g = (p) => { const f = Math.abs(((p[0] * 10 + 100) % 1) - 0.5) < 0.12; return scale(mix(GOLD, GOLD_D, fbm(p[0] * 3, p[1] * 2, 1, 2) * 0.6), f ? 0.7 : 1); };
    m.box([x, 3.8, 2.75], [0.7, 3.8, 0.2], { color: g, mat: 4, sub: 0.3, skip: ['nz'] });
    m.box([x, 0.25, 2.72], [0.8, 0.25, 0.25], { color: GOLD_D, mat: 4, sub: 0.4 });
    m.box([x, 6.2, 2.72], [0.8, 0.15, 0.25], { color: GOLD, mat: 4, sub: 0.4 });
    m.box([x - s * 0.72, 3.4, 2.75], [0.04, 3.4, 0.2], { color: GOLD_D, mat: 4, sub: 0.6 });
  }
  m.box([0, 7.2, 2.75], [8.6, 0.8, 0.2], { color: (p) => mix(GOLD, GOLD_D, fbm(p[0] * 1.5, p[1] * 3, 2, 2)), mat: 4, sub: 0.4, skip: ['nz'] });
  m.torus([0, 7.2, 2.97], [0, 0, 1], 0.5, 0.06, { seg: 24, side: 5, color: GOLD, mat: 4 });
  disc(m, [0, 7.2, 2.96], 0.46, [0, 0, 1], VELVET_D, { seg: 20 });
  for (let i = 0; i < 9; i++) { const a = Math.PI * (0.1 + 0.8 * i / 8); blob(m, [Math.cos(a) * 0.3, 7.15 + Math.sin(a) * 0.3, 2.99], [0.035, 0.045, 0.02], { color: GOLD, mat: 4, seg: 6, rings: 4 }); }
  // the house curtain: red velvet legs gathered to the sides, the inner one burnt ragged from the floor up
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -7.55 : 6.35, x1 = s < 0 ? -6.35 : 7.55;
    const inner = s < 0 ? x1 : x0;
    const bottom = (x) => 0.02 + Math.max(0, (1 - Math.abs(x - inner) / 0.75)) * (s < 0 ? 1.4 : 0.6) * (0.7 + 0.6 * fbm(x * 3, 2, 2, 2));
    drape(m, x0, x1, 0, 6.5, 2.3, { amp: 0.1, per: 0.32, phase: s, gather: true, ny: 6, bottom,
      color: (p, sh, dy) => mix(scale(mix(VELVET, VELVET_D, 1 - sh), 1), CHAR, clamp01(1 - dy / 0.45) * 0.9) });
    // the smouldering edge
    for (let x = x0; x < x1 - 0.05; x += 0.05) {
      const b0 = bottom(x), b1 = bottom(x + 0.05);
      if (b0 < 0.05 && b1 < 0.05) continue;
      const n = [0, 0, 1], seed = (Math.round(x * 20) * 11) & 255;
      const a = m.vert([x, b0 - 0.01, 2.42], n, scale(EMBER, 0.3), 5, seed), b = m.vert([x + 0.05, b1 - 0.01, 2.42], n, scale(EMBER, 0.3), 5, seed);
      const c = m.vert([x + 0.05, b1 + 0.03, 2.42], n, scale(FIRE_O, 0.35), 5, seed), d = m.vert([x, b0 + 0.03, 2.42], n, scale(FIRE_O, 0.35), 5, seed);
      m.tri(a, b, c); m.tri(a, c, d);
    }
    // the tie-back cord and tassel
    m.torus([s * 6.9, 1.6, 2.45], [0, 1, 0.1], 0.5, 0.02, { seg: 14, side: 4, color: GOLD, mat: 4 });
  }
  // the valance with its swags
  drape(m, -7.6, 7.6, 5.75, 6.6, 2.45, { amp: 0.06, per: 0.5, ny: 3, bottom: (x) => 5.75 + 0.18 * Math.abs(Math.sin(x * 1.1)), color: (p, sh) => mix(VELVET, VELVET_D, 1 - sh) });
  m.box([0, 5.78, 2.55], [7.6, 0.03, 0.03], { color: GOLD, mat: 4, sub: 1 });
  m.range('life:fire_curtain', { casts: false, pivot: [0, 5.0, 2.62] });
  m.quad([-7.6, 5.0, 2.62], [15.2, 0, 0], [0, 4.6, 0], { color: (p) => { const r0 = ((p[1] - 5) % 0.9) < 0.04 || ((p[0] + 20) % 1.9) < 0.04; return scale(soot(IRON, 0.6, 9)(p), r0 ? 0.6 : 1); }, mat: 4, sub: 0.6 });
  m.box([0, 5.04, 2.66], [7.6, 0.05, 0.05], { color: IRON_D, mat: 4, sub: 1 });
  m.range('proscenium', { casts: false });
  // a few battens and borders over the stage, lit from below by the fire (seen when the camera rises)
  for (const [z, y] of [[-1.0, 6.4], [-3.0, 6.9]]) {
    drape(m, -10.5, 10.5, y, y + 1.6, z, { amp: 0.05, per: 0.6, ny: 2, dx: 0.25, color: VELOUR, bottom: (x) => y + 0.25 * fbm(x * 0.8, z, 1, 2) });
    m.box([0, y - 0.25, z + 0.3], [9, 0.03, 0.03], { color: IRON_D, mat: 4, sub: 1 });
    for (let x = -8; x <= 8; x += 1.6) m.cyl([x, y - 0.25, z + 0.3], [0.05, -0.28, 0.22], 0.1, { seg: 8, color: hex('#222222'), mat: 4 });
  }

  // ======== life: a last chorus member runs past behind the ground row with a costume rack (path along x)
  m.range('life:chorus_run', { casts: false, pivot: [0, 0, -5.2] });
  figure(m, -0.4, -5.2, Math.PI / 2, { gown: hex('#6a3a7a'), skin: hex('#c89070'), hair: hex('#3a2418'),
    arms: [[[-0.2, 1.38, 0], [-0.25, 1.05, 0.35]], [[0.2, 1.38, 0], [0.22, 1.05, 0.38]]] });
  {
    const x = 0.55, z = -5.2;
    for (const dx of [-0.45, 0.45]) { m.cyl([x + dx, 0.06, z], [0, 1.55, 0], 0.015, { seg: 5, color: IRON, mat: 4 }); m.cyl([x + dx, 0.05, z], [0, 0, 0.02], 0.05, { seg: 8, color: IRON_D }); }
    m.cyl([x - 0.5, 1.6, z], [1.0, 0, 0], 0.015, { seg: 5, color: IRON, mat: 4 });
    const cols = [hex('#a82a3a'), hex('#d8c070'), hex('#2a4a8a'), hex('#e8e0d0'), hex('#3a7a4a'), hex('#8a2a7a')];
    for (let i = 0; i < 6; i++) m.box([x - 0.38 + i * 0.15, 1.08, z], [0.055, 0.5, 0.2], { rot: rot(0.2 * Math.sin(i * 2), 0, 0), color: cols[i], sub: 0.5 });
  }

  // ======== the hole (broken): charred plank ends round a ragged opening, the joists below, embers along the edge
  m.range('hole', { show: 'broken' });
  {
    const r = rng(9);
    const edge = [];
    for (let k = 64; k < 84; k++) edge.push(X0 + k * PL);
    for (const x of edge) {
      for (const [zEdge, dir] of [[HOLE.z1, 1], [HOLE.z0, -1]]) {
        const jag = 0.05 + r() * 0.25;
        m.quad([x, 0.002, dir > 0 ? zEdge + jag : zEdge - jag * 0.1], [PL, 0, 0], [0, 0, -jag * 0.9], { color: scale(CHAR, 0.8 + r() * 0.4), sub: 9 });
        m.box([x + PL / 2, -0.11, zEdge - dir * 0.02], [PL / 2 - 0.005, 0.11, 0.02], { color: CHAR, sub: 0.3 });
        m.quad(dir > 0 ? [x + PL, -0.005, zEdge - 0.04] : [x, -0.005, zEdge + 0.04], [dir > 0 ? -PL : PL, 0, 0], [0, 0.03, 0], { color: scale(EMBER, 0.25 + r() * 0.2), mat: 5, sub: 9, seed: (r() * 255) | 0 });
        if (r() < 0.4) m.box([x + PL / 2, -0.25, zEdge - dir * (0.2 + r() * 0.3)], [PL / 2 - 0.01, 0.02, 0.25], { rot: rot(0, dir * (0.6 + r() * 0.5), 0), color: scale(OAK_D, 0.5), sub: 0.3 });
      }
    }
    for (const s of [-1, 1]) {
      m.box([s * (HOLE.x1 + 0.0), -0.11, 0], [0.02, 0.11, 1.2], { color: CHAR, sub: 0.5 });
      m.quad([s * HOLE.x1, 0.002, s < 0 ? HOLE.z0 : HOLE.z1], [s * (0.08 + 0.15 * r()), 0, 0], [0, 0, s < 0 ? 2.4 : -2.4], { color: scale(CHAR, 0.9), sub: 9 });
    }
    for (const z of [-0.6, 0.6]) m.box([0, -0.32, z], [1.55, 0.1, 0.05], { color: scale(OAK_D, 0.4), sub: 0.6 });
  }

  const lights = [
    // the fire behind the backdrop and in the flies
    ...[-8, -3, 2, 7].map((x, i) => ({ kind: 'point', pos: [x, 5.2, -6.9], color: L('#ff6a2a', 1), range: 15, power: 22 + i * 2 })),
    ...[-5, 0, 5].map((x) => ({ kind: 'point', pos: [x, 9.5, -3.6], color: L('#ff7a30', 1), range: 16, power: 16 })),
    // the burning flat in the stage-left wing, the fallen batten's drape, the burnt curtain
    { kind: 'point', pos: [-8.4, 2.6, -4.5], color: L('#ff7a30', 1), range: 9, power: 7 },
    { kind: 'point', pos: [4.2, 0.5, -3.9], color: L('#ff7a30', 1), range: 4, power: 1.2 },
    // the footlights: a warm low wash along the front of the boards
    ...[-8, -6, -4, -2, 0, 2, 4, 6, 8].map((x) => ({ kind: 'point', pos: [x, 0.25, FRONT - 0.2], color: WARM, range: 2.6, power: 0.55, noShadow: true })),
    // gas lamps, the exit signs, the lit lantern on the batten
    ...[-1, 1].map((s) => ({ kind: 'point', pos: [s * 4.2, 2.9, -4.3], color: WARM, range: 3.5, power: 0.9 })),
    ...[-1, 1].map((s) => ({ kind: 'point', pos: [s * 8.1, 2.85, -3.0], color: EXITB, range: 2.5, power: 0.5 })),
  ];
  // bake-only: the dark auditorium and the proscenium wall, so the boards are not lit by an open sky from the front
  m.range('bake_house', { bakeOnly: true });
  const HOUSE = scale(VELVET_D, 0.35);
  m.quad([14, -2.4, 14], [-28, 0, 0], [0, 14, 0], { color: HOUSE, sub: 4 });
  m.quad([-14, 11.5, 2.9], [28, 0, 0], [0, 0, 11.1], { color: HOUSE, sub: 4 });
  m.quad([-14, -2.4, 14], [0, 0, -11.4], [0, 14, 0], { color: HOUSE, sub: 4 });
  m.quad([14, -2.4, 2.6], [0, 0, 11.4], [0, 14, 0], { color: HOUSE, sub: 4 });
  m.quad([14, 8, 2.95], [-28, 0, 0], [0, 8, 0], { color: scale(GOLD_D, 0.4), sub: 4 });
  m.quad([14, 0, 2.95], [-5.4, 0, 0], [0, 8, 0], { color: scale(GOLD_D, 0.4), sub: 4 });
  m.quad([-8.6, 0, 2.95], [-5.4, 0, 0], [0, 8, 0], { color: scale(GOLD_D, 0.4), sub: 4 });
  return {
    area: 'stage', mesh: m,
    env: { sky: L('#5a2410', 0.5), ground: L('#140a06', 0.1), samples: 28, maxDist: 18, bounce: 1, emissive: 1.4, lights },
    moon: { dir: [0.15, 0.3, 0.94], size: 0.0, color: '#000000' },
    lights: [
      { kind: 'point', pos: [0, 5.2, -6.9], hex: '#ff6a2a', use: 'halo' },
      { kind: 'point', pos: [-8.4, 2.6, -4.6], hex: '#ff7a30', use: 'halo' },
      { kind: 'point', pos: [-4.2, 2.9, -4.4], hex: '#ffc070', use: 'halo' },
      { kind: 'point', pos: [4.2, 2.9, -4.4], hex: '#ffc070', use: 'halo' },
    ],
    life: [
      { id: 'backdrop_burn', emitter: 'lights', pos: [0, 3.5, BZ], params: { range: 'fire', flicker: 0.12 } },
      { id: 'flats_flare', emitter: 'jets', pos: [-8.6, 3.0, -4.8], params: { flame: true, every: [6, 14] } },
      { id: 'embers', emitter: 'motes', pos: [0, 5.5, -1], params: { count: 40, embers: true, spanX: 9 } },
      { id: 'stagehand_hose', emitter: 'spray', pos: [7.52, 1.44, -3.67], params: { dir: [-0.6, 0.45, -0.66], water: true } },
      { id: 'chorus_run', emitter: 'path', pos: [0, 0, -5.2], params: { range: 'life:chorus_run', axis: [1, 0, 0], from: -14, to: 14, seconds: 4, period: 0 } },
      { id: 'fire_curtain', emitter: 'drop', pos: [0, 5.0, 2.62], params: { range: 'life:fire_curtain', on: 'hit_heavy', dy: -0.1, max: 0.6 } },
      { id: 'chandelier_jingle', emitter: 'motes', pos: [-3.4, 0.4, -3.15], params: { glints: true, count: 12 } },
      { id: 'curtain_sway', emitter: 'flags', pos: [0, 3.2, 2.3], params: { ranges: ['proscenium'] } },
      { id: 'smoke_roll', emitter: 'motes', pos: [0, 6.2, -2], params: { smoke: true, count: 16, spanX: 10 } },
      { id: 'footlight_pop', emitter: 'lights', pos: [0, 0.12, FRONT - 0.12], params: { pop: true, spacing: 0.45, from: -9 } },
      { id: 'seam_glow', emitter: 'debris', pos: [0, 0, 0], params: { pieces: 'breakPieces', crack: true, glow: '#ff4a10' } },
      { id: 'strand', emitter: 'strand', pos: [0, 8.6, -6.9], params: { color: '#b88aff' } },
      { id: 'fire_bell', emitter: 'lights', pos: [-7.9, 4.0, 2.6], params: {} },
      { id: 'boards_fall', emitter: 'debris', pos: [0, 0, 0], params: { pieces: 'breakPieces', sparks: true } },
    ],
  };
}

// ================================================================ area 2: the trap room under the stage
function trapRoom() {
  const m = new Mesh();
  const HW = 5.2, CY = 4.0, BACK = -7.2;
  const HOLES = [
    { x0: -1.5, x1: 1.5, z0: -1.2, z1: 1.2, fire: false },
    { x0: -4.3, x1: -2.6, z0: -5.7, z1: -4.4, fire: true },
    { x0: 2.0, x1: 3.7, z0: -6.5, z1: -5.3, fire: true },
    { x0: 6.1, x1: 7.2, z0: -3.6, z1: -2.7, fire: true },
    { x0: -8.2, x1: -6.9, z0: -6.4, z1: -5.6, fire: true },
  ];
  const holeAt = (x, z, pad = 0) => HOLES.find((h) => x > h.x0 - pad && x < h.x1 + pad && z > h.z0 - pad && z < h.z1 + pad);

  // ======== floor: old concrete with sawdust, oil and scorch; wet under the broken sprinkler
  m.range('floor', { casts: false });
  const conc = (p) => {
    const n = fbm(p[0] * 0.5 + 1, 0.3, p[2] * 0.5, 3), n2 = fbm(p[0] * 2.4, 2, p[2] * 2.4, 2);
    let c = scale(mix(CONCRETE, scale(CONCRETE, 0.62), n2), 0.85 + 0.3 * n);
    // sawdust drifts (pale) and oil (dark), slab joints every 2 m
    const dust = clamp01((fbm(p[0] * 1.3 + 9, 4, p[2] * 1.3, 3) - 0.58) * 4);
    c = mix(c, hex('#a8906a'), dust * 0.45);
    if (fbm(p[0] * 0.8 + 5, 1, p[2] * 0.8, 2) > 0.62) c = mix(c, hex('#241e1a'), 0.55);
    const jx = Math.abs(((p[0] + 41) % 2.0) - 1.0), jz = Math.abs(((p[2] + 41) % 2.0) - 1.0);
    if (jx > 0.97 || jz > 0.97) c = scale(c, 0.6);
    return c;
  };
  m.quad([-10, 0, 3.5], [20, 0, 0], [0, 0, -6.5], { color: conc, sub: 0.35, maxSeg: 96 });
  m.quad([-10, 0, -3.0], [20, 0, 0], [0, 0, -1.6], { color: (p) => scale(conc(p), 0.75), mat: 6, sub: 0.35, maxSeg: 96 });
  m.quad([-10, 0, -4.6], [20, 0, 0], [0, 0, BACK + 4.6], { color: conc, sub: 0.5 });
  // the grave trap's well: a dark gap round the platform
  paint(m, [-0.5, 0.002, 0.5], [1.0, 0, 0], [0, 0, -1.0], hex('#0e0a08'));
  {
    const hz = (p) => (Math.floor((p[0] + p[2] + 20) / 0.12) & 1 ? hex('#c8a020') : hex('#1a1a1a'));
    paint(m, [-0.62, 0.003, 0.62], [1.24, 0, 0], [0, 0, -0.1], hz, { sub: 0.06 });
    paint(m, [-0.62, 0.003, -0.52], [1.24, 0, 0], [0, 0, -0.1], hz, { sub: 0.06 });
    paint(m, [-0.62, 0.003, 0.52], [0.1, 0, 0], [0, 0, -1.04], hz, { sub: 0.06 });
    paint(m, [0.52, 0.003, 0.52], [0.1, 0, 0], [0, 0, -1.04], hz, { sub: 0.06 });
  }

  // ======== ceiling: the underside of the stage boards and their joists, burnt through in places
  m.range('ceiling', { casts: false });
  {
    const PL = 0.15, r = rng(33);
    for (let x = -10.05; x < 10; x += PL) {
      const cuts = [3.6];
      for (let z = 3.6 - (0.5 + 2.5 * hash3(Math.round(x * 20), 1, 1)); z > BACK; z -= 2 + 1.5 * hash3(Math.round(x * 20), Math.round(z), 2)) cuts.push(z);
      cuts.push(BACK);
      for (let i = 0; i + 1 < cuts.length; i++) {
        let za = cuts[i], zb = cuts[i + 1];
        // cut round the holes with ragged ends
        const segs = [], embers = [];
        let cur = za;
        for (const h of HOLES) {
          if (x + PL <= h.x0 || x >= h.x1) continue;
          const j0 = h.z1 + 0.15 * hash3(Math.round(x * 20), 7, h.x0), j1 = h.z0 - 0.15 * hash3(Math.round(x * 20), 8, h.x0);
          if (j0 < cur && j1 > zb) { segs.push([cur, j0, h]); embers.push([j0, -1, h], [j1, 1, h]); cur = j1; }
        }
        segs.push([cur, zb, null]);
        for (const [a, b] of segs) {
          if (a - b < 0.03) continue;
          const tone = 0.75 + 0.4 * hash3(Math.round(x * 20), i, 5);
          m.quad([x, CY, b], [PL, 0, 0], [0, 0, a - b], { color: (p) => { const nh = HOLES.some((h) => h.fire && Math.abs(p[0] - (h.x0 + h.x1) / 2) < (h.x1 - h.x0) / 2 + 0.9 && Math.abs(p[2] - (h.z0 + h.z1) / 2) < (h.z1 - h.z0) / 2 + 0.9); return mix(scale(OAK_D, tone * 0.8), CHAR, nh ? 0.75 : 0.25 * fbm(p[0], 1, p[2], 2)); }, sub: 1.2 });
        }
        for (const [ze, d, h] of embers) {
          // the glowing end grain at the hole's edges
          m.quad(d > 0 ? [x, CY - 0.06, ze] : [x + PL, CY - 0.06, ze], [d > 0 ? PL : -PL, 0, 0], [0, 0.06, 0], { color: scale(EMBER, h.fire ? 0.35 + 0.2 * r() : 0.12), mat: 5, sub: 9, seed: (r() * 255) | 0 });
        }
        void za;
      }
    }
    // joists along x, every 0.6 m, broken at the holes
    for (let z = 3.3; z > BACK; z -= 0.6) {
      let x0 = -10;
      for (const h of HOLES.filter((h) => z > h.z0 - 0.05 && z < h.z1 + 0.05).sort((a, b) => a.x0 - b.x0)) {
        if (h.x0 > x0) m.box([(x0 + h.x0) / 2, CY - 0.13, z], [(h.x0 - x0) / 2, 0.13, 0.045], { color: (p) => mix(scale(OAK_D, 0.8), CHAR, clamp01(1 - Math.min(Math.abs(p[0] - h.x0), Math.abs(p[0] - h.x1)) / 0.8) * 0.8), sub: 0.8 });
        x0 = h.x1;
      }
      m.box([(x0 + 10) / 2, CY - 0.13, z], [(10 - x0) / 2, 0.13, 0.045], { color: scale(OAK_D, 0.8), sub: 0.8 });
    }
    // the fire seen through the burnt holes: a hot underside of flame just inside the boards
    m.range('fire', { casts: false });
    for (const h of HOLES) {
      if (!h.fire) continue;
      m.quad([h.x0 - 0.1, CY + 0.12, h.z0 - 0.1], [h.x1 - h.x0 + 0.2, 0, 0], [0, 0, h.z1 - h.z0 + 0.2], { color: (p) => mix(scale(FIRE_O, 0.55), scale(FIRE_Y, 0.7), fbm(p[0] * 2.5, 1, p[2] * 2.5, 2)), mat: 5, sub: 0.15, seed: (h.x0 * 31) & 255 });
      for (let k = 0; k < 4; k++) {
        const x = h.x0 + (k + 0.5) * (h.x1 - h.x0) / 4;
        flame(m, x, CY - 0.32, h.z1 + 0.06 - 0.02 * k, 0.22, 0.4, { k: 0.5, seed: (k * 50 + h.x0 * 9) & 255 });
      }
    }
    // the revolve's circular track overhead
    m.range('ceiling', { casts: false });
    m.torus([0, CY - 0.32, -4.3], [0, 1, 0], 2.8, 0.05, { seg: 48, side: 4, color: IRON, mat: 4 });
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; m.cyl([Math.cos(a) * 2.8, CY - 0.5, -4.3 + Math.sin(a) * 2.8], [0, 0.18, 0], 0.07, { seg: 8, color: IRON_D, mat: 4 }); }
  }

  // ======== framing: the main girder and posts behind the fight, the timber partitions (the walls), cross bracing
  m.range('framing');
  const timber = (seed) => soot(vary(hex('#6a4a30'), 0.15, 1.5, seed), 0.35, seed);
  m.box([0, 3.6, -1.15], [10, 0.14, 0.12], { color: timber(1), sub: 0.6 });
  for (const x of [-4.4, -2.2, 2.2, 4.4]) m.box([x, 1.73, -1.15], [0.1, 1.73, 0.1], { color: timber(x), sub: 0.5, skip: ['ny'] });
  for (const s of [-1, 1]) {
    // the partition: vertical boards facing the fight, posts and an X brace in front of them
    for (let z = -2.1; z < 2.7; z += 0.2) {
      const t = 0.75 + 0.4 * hash3(Math.round(z * 10), s, 3);
      if (s > 0) m.quad([HW, 0, z], [0, 0, 0.2], [0, 3.86, 0], { color: (p) => scale(timber(9)(p), t), sub: 0.8 });
      else m.quad([-HW, 0, z + 0.2], [0, 0, -0.2], [0, 3.86, 0], { color: (p) => scale(timber(9)(p), t), sub: 0.8 });
    }
    for (const z of [-2.0, -0.2, 1.6]) m.box([s * (HW + 0.06), 1.93, z], [0.08, 1.93, 0.1], { color: timber(z * 3 + s), sub: 0.5, skip: ['ny'] });
    const brace = (za, zb) => { const len = Math.hypot(zb - za, 3.4), ang = Math.atan2(3.4, zb - za); m.box([s * (HW - 0.012), 1.93, (za + zb) / 2], [0.035, 0.07, len / 2], { rot: rot(0, ang, 0), color: timber(za), sub: 0.6 }); };
    brace(-2.0, -0.2); brace(-0.2, -2.0);
    m.box([s * (HW - 0.1), 3.83, 0.3], [0.12, 0.12, 2.4], { color: timber(5 + s), sub: 0.6 });
    // a cable tray and a red emergency lamp on each partition
    m.box([s * (HW - 0.2), 3.2, 0.3], [0.06, 0.03, 2.3], { color: IRON_D, mat: 4, sub: 1 });
    m.box([s * (HW - 0.1), 2.95, 0.9], [0.05, 0.06, 0.06], { color: scale(REDLAMP, 0.5), mat: 5, sub: 0.2, seed: 70 + s });
  }
  // the room beyond the partitions: stone side walls, the back wall with a door and a WAY OUT sign
  m.range('back', { casts: false });
  m.grid([-10, 0, BACK], [20, 0, 0], [0, CY, 0], { sub: 0.25, disp: (p) => 0.04 * fbm(p[0] * 1.6, p[1] * 1.6, 1, 3), color: (p, n, d) => scale(soot(STONE, 0.5, 2)(p), 0.75 + d * 6) });
  for (const s of [-1, 1]) m.quad(s < 0 ? [-10, 0, 3.5] : [10, 0, BACK], [0, 0, s < 0 ? BACK - 3.5 : 3.5 - BACK], [0, CY, 0], { color: soot(STONE, 0.4, s), sub: 1 });
  {
    const x = -3.6, z = BACK + 0.06;
    m.box([x, 1.05, z], [0.5, 1.05, 0.03], { color: vary(hex('#2a4234'), 0.1, 2, 4), sub: 0.4 });
    m.box([x, 2.14, z + 0.02], [0.6, 0.05, 0.05], { color: timber(2), sub: 0.4 });
    for (const dx of [-0.55, 0.55]) m.box([x + dx, 1.07, z + 0.02], [0.05, 1.07, 0.05], { color: timber(3), sub: 0.4 });
    m.cyl([x + 0.38, 1.0, z + 0.04], [0, 0, 0.05], 0.03, { seg: 8, color: BRASS, mat: 4 });
    m.box([x, 2.42, z + 0.04], [0.42, 0.13, 0.03], { color: hex('#101418'), sub: 0.5 });
    paintText(m, 'WAY OUT', [x - textWidth('WAY OUT') * 0.11 / 2, 2.365, z + 0.071], [1, 0, 0], [0, 1, 0], 0.11, scale(EXITB, 0.5), { mat: 5, w: 0.016, seed: 61, off: 0.001 });
    // a fuse board and conduit on the back wall
    m.box([4.6, 1.7, z + 0.04], [0.4, 0.5, 0.06], { color: hex('#4a4a44'), mat: 4, sub: 0.3 });
    for (const dx of [-0.25, -0.08, 0.08, 0.25]) m.cyl([4.6 + dx, 2.2, z + 0.06], [0, 1.75, 0], 0.025, { seg: 5, color: IRON, mat: 4, caps: false });
    m.box([4.6, 1.75, z + 0.105], [0.04, 0.08, 0.01], { color: scale(REDLAMP, 0.4), mat: 5, sub: 0.2, seed: 80 });
  }
  // the sprinkler main along the back, painted red, broken over the middle
  m.range('machinery');
  for (const [x0, x1] of [[-10, 1.2], [1.55, 10]]) m.cyl([x0, 3.42, -3.7], [x1 - x0, 0, 0], 0.05, { seg: 8, color: hex('#8a2a20'), mat: 4, caps: false, sub: 2 });
  m.cyl([1.2, 3.42, -3.7], [0.12, -0.1, 0.05], 0.05, { seg: 8, color: hex('#8a2a20'), mat: 4 });
  for (let x = -8.75; x < 10; x += 2.5) m.cyl([x, 3.37, -3.7], [0, -0.1, 0], 0.025, { rad1: 0.04, seg: 6, color: BRASS, mat: 4 });
  for (const x of [-7.5, -2.5, 3.0, 8.0]) m.box([x, 3.7, -3.7], [0.02, 0.28, 0.02], { color: IRON_D, mat: 4, sub: 1 });

  // ======== machinery: the revolve's drum winch at the back, its great gear, a smaller winch at stage left
  {
    const z = -5.1, y = 1.05, ir = soot(IRON, 0.4, 4);
    m.cyl([-1.6, y, z], [3.2, 0, 0], 0.72, { seg: 22, color: (p) => scale(ir(p), 0.7 + 0.3 * (Math.floor((p[0] + 4) / 0.05) & 1)), mat: 4, sub: 0.1, caps: false });
    for (const x of [-1.68, 1.6]) m.cyl([x, y, z], [0.08, 0, 0], 0.92, { seg: 24, color: IRON_D, mat: 4 });
    m.cyl([-2.3, y, z], [4.6, 0, 0], 0.08, { seg: 10, color: hex('#6a6a6a'), mat: 4 });
    for (const s of [-1, 1]) {
      const x = s * 2.05;
      m.box([x, y / 2 + 0.05, z - 0.45], [0.1, y / 2 + 0.05, 0.08], { rot: rot(0, 0, 0), color: timber(s), sub: 0.4 });
      m.box([x, y / 2 + 0.05, z + 0.45], [0.1, y / 2 + 0.05, 0.08], { color: timber(s + 4), sub: 0.4 });
      m.box([x, 0.06, z], [0.18, 0.06, 0.75], { color: timber(s + 2), sub: 0.4 });
      m.box([x, y + 0.08, z], [0.14, 0.12, 0.6], { color: IRON_D, mat: 4, sub: 0.4 });
    }
    // the gear at the right end: rim, spokes, teeth, and the pinion it meshes with
    const gx = 2.32, R = 1.15;
    m.torus([gx, y, z], [1, 0, 0], R - 0.06, 0.06, { seg: 36, side: 5, color: IRON_D, mat: 4 });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; m.box([gx, y + Math.sin(a) * R * 0.5, z + Math.cos(a) * R * 0.5], [0.04, 0.04, R * 0.5], { rot: rot(0, -a, 0), color: IRON_D, mat: 4, sub: 0.6 }); }
    for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; m.box([gx, y + Math.sin(a) * R, z + Math.cos(a) * R], [0.05, 0.05, 0.035], { rot: rot(0, -a, 0), color: IRON, mat: 4, sub: 0.2 }); }
    m.cyl([gx - 0.05, y, z], [0.1, 0, 0], 0.16, { seg: 12, color: BRASS, mat: 4 });
    m.cyl([gx - 0.05, y + R + 0.32, z - 0.2], [0.1, 0, 0], 0.3, { seg: 14, color: IRON, mat: 4 });
    // the cables off the drum, up to the revolve's pulleys
    for (const dz of [-0.35, 0.35]) rope(m, [0.4 + dz, y + 0.7, z + dz * 0.2], [0.4 + dz * 3, CY - 0.3, -4.3 + dz], 0.015, hex('#7a7a7a'), 0, 4);
    // the hand crank
    m.box([-2.5, 1.05, z], [0.03, 0.4, 0.03], { rot: rot(0, 0, 0.6), color: IRON, mat: 4, sub: 0.3 });
    // a smaller winch at stage left
    m.cyl([-7.6, 0.75, -4.2], [1.4, 0, 0], 0.4, { seg: 16, color: ir, mat: 4 });
    for (const x of [-7.65, -6.2]) m.cyl([x, 0.75, -4.2], [0.05, 0, 0], 0.55, { seg: 18, color: IRON_D, mat: 4 });
    m.box([-6.9, 0.3, -4.2], [0.9, 0.3, 0.35], { color: timber(8), sub: 0.4 });
  }
  // ======== dressing: stored scenery and cable coils in the corners, a fallen plank still smouldering
  m.range('dressing');
  {
    const r = rng(5150);
    // painted marble columns lying on their sides, stage left
    for (let i = 0; i < 3; i++) m.cyl([-9.6, 0.32 + (i === 2 ? 0.55 : 0), -2.6 - i * 0.62 + (i === 2 ? 0.31 : 0)], [3.0, 0, 0], 0.3, { seg: 14, color: (p) => mix(hex('#b8b0a0'), hex('#7a7468'), fbm(p[0] * 2, p[1] * 6, p[2] * 6, 2)), sub: 0.5 });
    // a prop throne
    {
      const x = -7.2, z = -6.3;
      m.box([x, 0.25, z], [0.4, 0.25, 0.35], { color: GOLD_D, mat: 4, sub: 0.3 });
      m.box([x, 0.55, z], [0.36, 0.05, 0.32], { color: VELVET, sub: 0.3 });
      m.box([x, 1.2, z - 0.33], [0.4, 0.75, 0.05], { color: GOLD_D, mat: 4, sub: 0.3 });
      m.box([x, 1.2, z - 0.28], [0.32, 0.6, 0.01], { color: VELVET, sub: 0.3 });
    }
    // cable coils and crates, stage right
    for (const [x, z, n] of [[6.8, -2.6, 5], [7.6, -3.4, 4], [6.2, -4.6, 3]]) for (let k = 0; k < n; k++) m.torus([x, 0.05 + k * 0.07, z], [0, 1, 0], 0.35 - k * 0.01, 0.035, { seg: 18, side: 4, color: k & 1 ? hex('#2a2a2a') : hex('#5a4a2a') });
    for (const [x, z, w, h, d, t] of [[8.6, -5.6, 0.55, 0.45, 0.45, 'PROPS'], [8.5, -5.6, 0.45, 0.35, 0.4, ''], [7.3, -6.4, 0.6, 0.5, 0.5, 'ACT II']]) {
      const y = t === '' ? 1.25 : h;
      m.box([x, y, z], [w, h, d], { color: vary(hex('#8a6a44'), 0.15, 2, x), sub: 0.4 });
      if (t) paintText(m, t, [x - textWidth(t) * 0.12 / 2, y - 0.06, z + d + 0.002], [1, 0, 0], [0, 1, 0], 0.12, hex('#2a1a10'), { off: 0.002 });
    }
    // a rolled backdrop along the back right
    m.cyl([3.4, 0.22, -6.6], [6.4, 0, 0], 0.22, { seg: 12, color: (p) => mix(CANVAS, scale(SKYP, 1.2), (Math.atan2(p[1] - 0.22, p[2] + 6.6) + Math.PI) % 0.8 < 0.2 ? 1 : 0), sub: 0.6 });
    // burnt planks fallen from above, one still glowing
    for (let i = 0; i < 6; i++) {
      const x = -4.2 + r() * 8.4, z = -2.6 - r() * 2.8;
      if (Math.abs(x) < 2.6 && z > -4.4) continue;
      m.box([x, 0.03, z], [0.075, 0.025, 0.6 + r() * 0.5], { rot: rot(r() * 3, 0, 0), color: scale(CHAR, 1.4), sub: 0.4 });
    }
    m.box([-3.4, 0.03, -4.9], [0.075, 0.025, 0.7], { rot: rot(0.7, 0, 0), color: scale(EMBER, 0.15), mat: 5, sub: 0.3, seed: 99 });
  }

  // ======== objects
  for (const s of [-1, 1]) {
    const id = s < 0 ? 'stored_flat_l' : 'stored_flat_r', x = s * 4.4;
    m.range(`obj:${id}`, { object: id, pivot: [x, 0, -0.55] });
    const R = rot(0, -0.175, 0), F = frame([x, 0, -0.55], R);
    const W = 0.6, H = 3.1;
    m.box(F.P([0, H / 2, -0.02]), [W, H / 2, 0.02], { rot: R, color: scale(CANVAS, 0.8), sub: 0.6 });
    for (const xx of [-W + 0.035, W - 0.035]) m.box(F.P([xx, H / 2, 0.012]), [0.035, H / 2, 0.014], { rot: R, color: timber(xx * 9 + s), sub: 0.9 });
    for (const yy of [0.04, H - 0.04]) m.box(F.P([0, yy, 0.012]), [W, 0.035, 0.014], { rot: R, color: timber(yy + s), sub: 0.9 });
    // the painted face: a garden urn with ivy (left), a gothic window with drapes (right)
    const q = (lx, ly, w, h, c, off = 0.003) => m.quad(F.P([lx, ly, off]), F.V([w, 0, 0]), F.V([0, h, 0]), { color: c, sub: 9 });
    q(-W + 0.07, 0.07, 2 * W - 0.14, H - 0.14, s < 0 ? hex('#3a5a4a') : hex('#4a3a5a'));
    if (s < 0) {
      q(-0.3, 0.3, 0.6, 0.12, hex('#a89a88'), 0.005); q(-0.12, 0.42, 0.24, 0.5, hex('#a89a88'), 0.005); q(-0.36, 0.92, 0.72, 0.42, hex('#b8aa98'), 0.005); q(-0.42, 1.34, 0.84, 0.08, hex('#c8baa8'), 0.005);
      for (let i = 0; i < 18; i++) { const a = i * 0.7; q(-0.4 + 0.8 * hash3(i, 1, 1), 1.42 + i * 0.07, 0.12, 0.07, hex(i & 1 ? '#3a7a3a' : '#2a5a2a'), 0.007); void a; }
    } else {
      q(-0.35, 0.6, 0.7, 1.7, hex('#2a2440'), 0.005);
      for (const dx of [-0.12, 0.12]) q(dx - 0.015, 0.6, 0.03, 1.7, hex('#8a7a60'), 0.007);
      q(-0.35, 1.25, 0.7, 0.03, hex('#8a7a60'), 0.007);
      q(-0.5, 0.4, 0.2, 2.1, hex('#7a2030'), 0.006); q(0.3, 0.4, 0.2, 2.1, hex('#7a2030'), 0.006);
      q(-0.55, 2.5, 1.1, 0.2, hex('#9a2a3a'), 0.006);
    }
    // a stencil on its frame
    paintText(m, s < 0 ? 'GARDEN' : 'PALACE', F.P([-0.3, 0.1, 0.03]), F.V([1, 0, 0]), F.V([0, 1, 0]), 0.09, hex('#d8d0c0'), { off: 0.001 });
  }
  for (const s of [-1, 1]) {
    const id = s < 0 ? 'fire_bucket_l' : 'fire_bucket_r', x = s * 2.2, z = -0.92;
    m.range(`obj:${id}`, { object: id, pivot: [x, 1.1, z] });
    m.cyl([x, 0.95, z], [0, 0.3, 0], 0.115, { rad1: 0.15, seg: 14, color: hex('#c02a1a'), caps: false });
    disc(m, [x, 0.95, z], 0.115, [0, -1, 0], hex('#8a1a10'), { seg: 14 });
    disc(m, [x, 1.2, z], 0.14, [0, 1, 0], hex('#b09a6a'), { seg: 14 });
    m.torus([x, 1.26, z], [0, 0, 1], 0.15, 0.007, { seg: 14, side: 4, color: IRON, mat: 4 });
    paintText(m, 'FIRE', [x - textWidth('FIRE') * 0.07 / 2, 1.05, z + 0.137], [1, 0, 0], [0, 1, 0], 0.07, hex('#e8e0d0'), { off: 0.004, w: 0.011 });
  }
  // the hooks on the posts
  m.range('framing');
  for (const s of [-1, 1]) for (const x of [s * 2.2]) m.cyl([x, 1.42, -1.04], [0, 0, 0.1], 0.012, { seg: 5, color: IRON, mat: 4 });
  // red emergency lamps on the posts and the back
  for (const [x, y, z] of [[-2.2, 2.75, -1.03], [2.2, 2.75, -1.03], [1.4, 3.1, BACK + 0.1]]) {
    m.box([x, y, z + 0.06], [0.06, 0.08, 0.05], { color: scale(REDLAMP, 0.55), mat: 5, sub: 0.2, seed: (x * 13) & 255 });
    m.box([x, y + 0.1, z + 0.04], [0.08, 0.02, 0.06], { color: IRON_D, mat: 4, sub: 0.2 });
    for (const dx of [-0.05, 0.05]) m.box([x + dx, y, z + 0.115], [0.005, 0.085, 0.005], { color: IRON_D, mat: 4, sub: 0.2 });
  }
  {
    m.range('obj:grave_trap', { object: 'grave_trap', pivot: [0, 0, 0] });
    for (let i = 0; i < 6; i++) m.box([-0.375 + i * 0.15, 0.012, 0], [0.07, 0.012, 0.45], { color: vary(OAK, 0.12, 3, i), sub: 0.3 });
    m.box([0, 0.026, 0.44], [0.45, 0.004, 0.012], { color: IRON, mat: 4, sub: 0.3 });
    m.box([0, 0.026, -0.44], [0.45, 0.004, 0.012], { color: IRON, mat: 4, sub: 0.3 });
    // the pull: a rope from a pulley on the left guide, with a wooden toggle
    rope(m, [-0.52, 3.6, -0.5], [-0.52, 1.05, -0.48], 0.012, ROPE, 60);
    m.cyl([-0.52, 0.95, -0.48], [0, 0.12, 0], 0.02, { seg: 6, color: timber(7) });
    m.box([0.52, 2.4, -0.56], [0.08, 0.18, 0.06], { color: IRON_D, mat: 4, sub: 0.3 });
  }
  m.range('framing');
  for (const dx of [-0.52, 0.52]) {
    m.box([dx, 1.88, -0.6], [0.05, 1.88, 0.05], { color: timber(dx * 5), sub: 0.6, skip: ['ny'] });
    m.box([dx, 1.88, -0.545], [0.012, 1.88, 0.008], { color: IRON, mat: 4, sub: 0.9 });
  }
  m.cyl([-0.52, 3.6, -0.55], [0, 0, 0.05], 0.06, { seg: 10, color: IRON, mat: 4 });

  // bake-only: close the room toward the camera so the boards above do not leak sky from the front
  m.range('bake_enclosure', { bakeOnly: true });
  m.quad([10, 0, 3.5], [-20, 0, 0], [0, CY, 0], { color: scale(STONE, 0.5), sub: 4 });

  const lights = [
    ...HOLES.filter((h) => h.fire).map((h) => ({ kind: 'spot', pos: [(h.x0 + h.x1) / 2, CY + 0.3, (h.z0 + h.z1) / 2], axis: [0, -1, 0.15], color: L('#ff7a30', 1), range: 9, power: 22, cosIn: 0.85, cosOut: 0.5 })),
    { kind: 'spot', pos: [0, CY + 0.8, 0.2], axis: [0, -1, 0], color: L('#ffa050', 1), range: 9, power: 20, cosIn: 0.9, cosOut: 0.6 },
    ...[[-2.2, 2.75, -0.9], [2.2, 2.75, -0.9], [1.4, 3.1, BACK + 0.25]].map((p) => ({ kind: 'point', pos: p, color: REDLAMP, range: 3.5, power: 0.6 })),
    ...[-1, 1].map((s) => ({ kind: 'point', pos: [s * (HW - 0.25), 2.95, 0.9], color: REDLAMP, range: 3, power: 0.45 })),
    { kind: 'point', pos: [-3.6, 2.42, BACK + 0.35], color: EXITB, range: 3, power: 0.7 },
  ];
  return {
    area: 'trap_room', mesh: m,
    env: { sky: L('#ff6a20', 0.3), ground: L('#0a0604', 0.1), samples: 28, maxDist: 16, bounce: 1, emissive: 1.4, lights },
    moon: { dir: [0.15, 0.3, 0.94], size: 0.0, color: '#000000' },
    lights: [
      { kind: 'point', pos: [-3.45, CY, -5.05], hex: '#ff7a30', use: 'halo' },
      { kind: 'point', pos: [2.85, CY, -5.9], hex: '#ff7a30', use: 'halo' },
      { kind: 'point', pos: [-2.2, 2.75, -0.95], hex: '#ff2a1a', use: 'halo' },
      { kind: 'point', pos: [2.2, 2.75, -0.95], hex: '#ff2a1a', use: 'halo' },
    ],
    life: [
      { id: 'fire_shafts', emitter: 'shafts', pos: [0, CY, -5], params: { at: HOLES.filter((h) => h.fire).map((h) => [(h.x0 + h.x1) / 2, (h.z0 + h.z1) / 2]), color: '#ff7a30' } },
      { id: 'embers_fall', emitter: 'motes', pos: [0, CY - 0.2, -3], params: { count: 30, embers: true, fall: true, spanX: 8 } },
      { id: 'sprinkler', emitter: 'drips', pos: [1.35, 3.4, -3.7], params: { count: 40, spanX: 0.8, curtain: true } },
      { id: 'winch_turn', emitter: 'lights', pos: [0, 1.05, -5.1], params: {} },
      { id: 'plank_fall', emitter: 'debris', pos: [-3.45, CY, -5.05], params: { every: [8, 16], plank: true, size: [0.075, 0.025, 0.6] } },
      { id: 'emergency_lamps', emitter: 'lights', pos: [0, 2.75, -1.0], params: { pulse: 0.15 } },
      { id: 'boards_groan', emitter: 'motes', pos: [0, CY, -1], params: { dust: true, count: 20, spanX: 6 } },
      { id: 'fire_bell', emitter: 'lights', pos: [1.4, 3.1, BACK + 0.1], params: {} },
    ],
  };
}

export function build() { return [stageArea(), trapRoom()]; }
