// Neon freight yard (Halogen, two in the morning, light rain): the container row, and the roofs of a
// freight train in the cutting below. Follows docs/stages/neon_freight_yard.md and _art.md. Metres, area-local.
// Owner: stages2. Render's camera far plane is 260 m: everything stays inside 235 m.
import { Mesh, hex, mix, scale, vary, hash3, fbm, rng, rot, norm, cross } from '../geom.mjs';

// ---------------------------------------------------------------- palette (art brief §3)
const CONC = hex('#3c3e42'), CONC_D = hex('#2a2c30'), PUDDLE = hex('#15171b'), JOINT = hex('#121314'), OIL = hex('#1c1a1e');
const RAIL = hex('#6a6c70'), RAILTOP = hex('#a8acb0'), SLEEPER = hex('#2a2420'), BALLAST = hex('#3a3634');
const YEL = hex('#c89a1c'), BLK = hex('#141414'), STEEL = hex('#4a4e54'), DARKSTEEL = hex('#26282c'), RUST = hex('#6a3420');
const C_RUST = hex('#7a3022'), C_TEAL = hex('#24524f'), C_OCHRE = hex('#9a6a24'), C_SLATE = hex('#36485a');
const C_GREEN = hex('#2a4632'), C_CREAM = hex('#8c8a7e'), C_MAROON = hex('#4a2228'), C_ORANGE = hex('#a04a1c'), C_BLUE = hex('#28406e');
const MAGENTA = hex('#ff3fb4'), CYAN = hex('#3fe8ff'), SODIUM = hex('#ffa040'), VIOLET = hex('#a46aff'), RED = hex('#ff3a2a'), WHITE = hex('#f4f0e8');
const BOARD = hex('#101014'), SIL = hex('#0c0d12'), WIN = hex('#ffcf8a'), WIN2 = hex('#9ad8ff'), WINM = hex('#ff8ad0');
const MERC = hex('#d6f0ff'), PLY = hex('#5a4630'), AWNING_R = hex('#8a2a2a'), AWNING_B = hex('#2a4a7a'), STRAND = hex('#d8a0ff');

const L = (h, k) => scale(hex(h), k);
const grime = (base, k = 0.3, seed = 0) => (p) => {
  const n = fbm(p[0] * 0.9 + seed, p[1] * 1.6, p[2] * 0.9 - seed, 3);
  const streak = fbm(p[0] * 7 + seed, p[1] * 0.35, p[2] * 7, 2);
  return scale(mix(base, RUST, Math.max(0, (n - 0.55) * 2.5) * k), 0.78 + 0.3 * streak);
};

// ---------------------------------------------------------------- shared pieces
/** Corrugated face (container side): zigzag ribs. base = bottom-left seen from outside, n = outward normal. */
function ribs(m, base, n, W, H, o = {}) {
  const up = [0, 1, 0], right = norm(cross(up, n));
  const p = o.period || 0.3, d = o.depth || 0.035;
  const k = Math.max(1, Math.round(W / p)), pp = W / k;
  for (let i = 0; i < k; i++) {
    const a = i * pp;
    const b0 = [base[0] + right[0] * a, base[1], base[2] + right[2] * a];
    const b1 = [b0[0] + right[0] * pp / 2 + n[0] * d, base[1], b0[2] + right[2] * pp / 2 + n[2] * d];
    m.quad(b0, [right[0] * pp / 2 + n[0] * d, 0, right[2] * pp / 2 + n[2] * d], [0, H, 0], { ...o, sub: o.sub || 0.65 });
    m.quad(b1, [right[0] * pp / 2 - n[0] * d, 0, right[2] * pp / 2 - n[2] * d], [0, H, 0], { ...o, sub: o.sub || 0.65 });
  }
}

/** A shipping container lying along x. o: { ribFront, ribBack, skip:[faces], doors: -1|1 (end with doors drawn plain-detailed), band } */
function container(m, x0, x1, y0, z0, z1, color, o = {}) {
  const H = o.H || 2.59, W = x1 - x0, D = z1 - z0, seed = o.seed || 0;
  const col = typeof color === 'function' ? color : grime(color, 0.35, seed);
  const frame = scale(typeof color === 'function' ? color([0, 0, 0]) : color, 0.55);
  const skip = o.skip || [];
  const opt = { color: col, sub: o.sub || 0.65 };
  if (!skip.includes('pz')) {
    if (o.ribFront) ribs(m, [x0, y0 + 0.12, z1], [0, 0, 1], W, H - 0.24, opt);
    else m.quad([x0, y0, z1], [W, 0, 0], [0, H, 0], opt);
  }
  if (!skip.includes('nz')) {
    if (o.ribBack) ribs(m, [x1, y0 + 0.12, z0], [0, 0, -1], W, H - 0.24, opt);
    else m.quad([x1, y0, z0], [-W, 0, 0], [0, H, 0], opt);
  }
  if (!skip.includes('py')) m.quad([x0, y0 + H, z1], [W, 0, 0], [0, 0, -D], { color: col, sub: o.topSub || 1.2 });
  if (!skip.includes('nx')) m.quad([x0, y0, z0], [0, 0, D], [0, H, 0], { color: col, sub: 0.65 });
  if (!skip.includes('px')) m.quad([x1, y0, z1], [0, 0, -D], [0, H, 0], { color: col, sub: 0.65 });
  if (o.ribFront && !skip.includes('pz')) {
    // top and bottom rails, corner posts
    m.box([(x0 + x1) / 2, y0 + 0.06, z1 + 0.02], [W / 2, 0.06, 0.025], { color: frame, mat: 4, sub: 1.0, skip: ['ny', 'nz'] });
    m.box([(x0 + x1) / 2, y0 + H - 0.06, z1 + 0.02], [W / 2, 0.06, 0.025], { color: frame, mat: 4, sub: 1.0, skip: ['ny', 'nz'] });
    for (const x of [x0 + 0.08, x1 - 0.08]) m.box([x, y0 + H / 2, z1 + 0.02], [0.08, H / 2, 0.03], { color: frame, mat: 4, sub: 0.65, skip: ['nz'] });
  }
  if (o.band) {
    // painted line livery on the front: a band and a block "logo" (invented, no lettering)
    const [by, bh, bc] = o.band;
    m.quad([x0 + 0.3, y0 + by, z1 + 0.045], [W - 0.6, 0, 0], [0, bh, 0], { color: grime(bc, 0.2, seed + 3), sub: 1.0 });
  }
}

/** Container door end facing nx (outward normal along -x if dir=-1 or +x if dir=+1) at x = xf. */
function doorEnd(m, xf, dir, y0, z0, z1, color, seed) {
  const H = 2.59, D = z1 - z0, n = [dir, 0, 0];
  const col = grime(color, 0.45, seed), frame = scale(color, 0.5);
  // two leaves with vertical ribs
  const half = D / 2;
  for (let k = 0; k < 2; k++) {
    const za = z0 + k * half, zb = za + half;
    const base = dir < 0 ? [xf, y0 + 0.1, za] : [xf, y0 + 0.1, zb];
    ribs(m, base, n, half - 0.02, H - 0.2, { color: col, period: 0.24, depth: 0.025, sub: 0.65 });
    // lock rods: two per leaf, with cam keepers and handles
    for (const f of [0.3, 0.7]) {
      const z = za + half * f;
      m.cyl([xf + dir * 0.05, y0 + 0.1, z], [0, H - 0.2, 0], 0.016, { seg: 6, color: STEEL, mat: 4, caps: false });
      for (const y of [0.18, H - 0.18]) m.box([xf + dir * 0.05, y0 + y, z], [0.03, 0.05, 0.035], { color: DARKSTEEL, mat: 4, sub: 0.2 });
      m.box([xf + dir * 0.075, y0 + 1.25, z + 0.08], [0.015, 0.02, 0.1], { color: STEEL, mat: 4, sub: 0.2 });
    }
    // hinges on the outer edge
    for (const y of [0.4, 1.3, 2.2]) m.box([xf + dir * 0.04, y0 + y, k ? z1 - 0.04 : z0 + 0.04], [0.03, 0.06, 0.03], { color: DARKSTEEL, mat: 4, sub: 0.2 });
  }
  // door frame: header, sill, corner posts
  m.box([xf + dir * 0.02, y0 + H - 0.05, (z0 + z1) / 2], [0.04, 0.05, D / 2], { color: frame, mat: 4, sub: 0.5 });
  m.box([xf + dir * 0.02, y0 + 0.05, (z0 + z1) / 2], [0.04, 0.05, D / 2], { color: frame, mat: 4, sub: 0.5 });
  for (const z of [z0 + 0.05, z1 - 0.05]) m.box([xf + dir * 0.02, y0 + H / 2, z], [0.045, H / 2, 0.05], { color: frame, mat: 4, sub: 0.65 });
}

// ---------------------------------------------------------------- neon lettering (invented names only)
const GLYPH = {
  A: [[[0, 0], [0.3, 1], [0.6, 0]], [[0.12, 0.4], [0.48, 0.4]]],
  M: [[[0, 0], [0, 1], [0.3, 0.45], [0.6, 1], [0.6, 0]]],
  P: [[[0, 0], [0, 1], [0.45, 1], [0.6, 0.85], [0.6, 0.65], [0.45, 0.5], [0, 0.5]]],
  E: [[[0.6, 1], [0, 1], [0, 0], [0.6, 0]], [[0, 0.5], [0.45, 0.5]]],
  R: [[[0, 0], [0, 1], [0.45, 1], [0.6, 0.85], [0.6, 0.65], [0.45, 0.5], [0, 0.5]], [[0.3, 0.5], [0.6, 0]]],
  L: [[[0, 1], [0, 0], [0.55, 0]]],
  Y: [[[0, 1], [0.3, 0.55], [0.6, 1]], [[0.3, 0.55], [0.3, 0]]],
  O: [[[0.15, 0], [0.45, 0], [0.6, 0.15], [0.6, 0.85], [0.45, 1], [0.15, 1], [0, 0.85], [0, 0.15], [0.15, 0]]],
  H: [[[0, 0], [0, 1]], [[0.6, 0], [0.6, 1]], [[0, 0.5], [0.6, 0.5]]],
  S: [[[0.6, 0.85], [0.45, 1], [0.15, 1], [0, 0.85], [0, 0.65], [0.15, 0.5], [0.45, 0.5], [0.6, 0.35], [0.6, 0.15], [0.45, 0], [0.15, 0], [0, 0.15]]],
  T: [[[0, 1], [0.6, 1]], [[0.3, 1], [0.3, 0]]],
  D: [[[0, 0], [0, 1], [0.35, 1], [0.6, 0.75], [0.6, 0.25], [0.35, 0], [0, 0]]],
  C: [[[0.6, 0.85], [0.45, 1], [0.15, 1], [0, 0.85], [0, 0.15], [0.15, 0], [0.45, 0], [0.6, 0.15]]],
  U: [[[0, 1], [0, 0.15], [0.15, 0], [0.45, 0], [0.6, 0.15], [0.6, 1]]],
  N: [[[0, 0], [0, 1], [0.6, 0], [0.6, 1]]],
  K: [[[0, 0], [0, 1]], [[0.6, 1], [0, 0.45]], [[0.2, 0.6], [0.6, 0]]],
  G: [[[0.6, 0.85], [0.45, 1], [0.15, 1], [0, 0.85], [0, 0.15], [0.15, 0], [0.45, 0], [0.6, 0.15], [0.6, 0.45], [0.35, 0.45]]],
  I: [[[0.1, 0], [0.1, 1]]],
  V: [[[0, 1], [0.3, 0], [0.6, 1]]],
  W: [[[0, 1], [0.15, 0], [0.3, 0.6], [0.45, 0], [0.6, 1]]],
  9: [[[0.6, 0.5], [0.15, 0.5], [0, 0.65], [0, 0.85], [0.15, 1], [0.45, 1], [0.6, 0.85], [0.6, 0.15], [0.45, 0], [0.1, 0]]],
  4: [[[0.45, 0], [0.45, 1], [0, 0.35], [0.6, 0.35]]],
};
const ADV = (c) => (c === ' ' ? 0.45 : c === 'I' ? 0.35 : 0.8);
function textWidth(t) { let w = 0; for (const c of t) w += ADV(c); return w - 0.2; }
/** Neon tube text in the x-y plane facing +z. Returns its width in metres. */
function neonText(m, text, x0, y0, z, h, color, o = {}) {
  const r = o.r || h * 0.028, seed0 = o.seed || 0;
  let x = x0, k = 0;
  for (const c of text) {
    for (const stroke of GLYPH[c] || []) {
      for (let i = 0; i + 1 < stroke.length; i++) {
        const a = [x + stroke[i][0] * h, y0 + stroke[i][1] * h, z], b = [x + stroke[i + 1][0] * h, y0 + stroke[i + 1][1] * h, z];
        m.cyl(a, [b[0] - a[0], b[1] - a[1], 0], r, { seg: 5, color, mat: 5, seed: seed0 + k * 3, caps: false, sub: 9 });
      }
    }
    x += ADV(c) * h; k++;
  }
  return x - x0 - 0.2 * h;
}
/** A sign: dark backing board with a steel frame, neon text on it. */
function neonSign(m, text, cx, y0, z, h, color, o = {}) {
  const w = textWidth(text) * h, pad = h * 0.35;
  if (o.board !== false) {
    m.box([cx, y0 + h / 2, z - 0.08], [w / 2 + pad, h / 2 + pad, 0.05], { color: BOARD, sub: 1.5, skip: ['nz'] });
    m.box([cx, y0 - pad - 0.03, z - 0.05], [w / 2 + pad + 0.03, 0.03, 0.08], { color: DARKSTEEL, mat: 4, sub: 1.5 });
    m.box([cx, y0 + h + pad + 0.03, z - 0.05], [w / 2 + pad + 0.03, 0.03, 0.08], { color: DARKSTEEL, mat: 4, sub: 1.5 });
  }
  neonText(m, text, cx - w / 2, y0, z, h, color, o);
  if (o.under) m.cyl([cx - w / 2, y0 - h * 0.18, z], [w, 0, 0], h * 0.03, { seg: 5, color: o.under, mat: 5, seed: 200, caps: false, sub: 9 });
  return w;
}

function wireRope(m, a, b, r = 0.012, sway = 0) {
  m.cyl(a, [b[0] - a[0], b[1] - a[1], b[2] - a[2]], r, { seg: 5, color: DARKSTEEL, mat: 4, caps: false, sub: 0.6, sway: sway ? (p) => Math.round(Math.min(1, (a[1] - p[1]) / Math.max(0.1, a[1] - b[1])) * sway) : 0 });
}
function catenary(m, a, b, sag, r, color, mat = 4, segs = 10) {
  let prev = a;
  for (let i = 1; i <= segs; i++) {
    const t = i / segs, s = 4 * t * (1 - t);
    const p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * s, a[2] + (b[2] - a[2]) * t];
    m.cyl(prev, [p[0] - prev[0], p[1] - prev[1], p[2] - prev[2]], r, { seg: 4, color, mat, caps: false, sub: 99 });
    prev = p;
  }
}

/** Lattice pylon (silhouette), base at (x, y, z), height h. */
function pylon(m, x, y, z, h, color) {
  const w0 = h * 0.14, w1 = h * 0.03;
  const leg = (sx, sz) => m.box([x + sx * (w0 + w1) / 2, y + h * 0.42, z + sz * (w0 + w1) / 2], [0.12, h * 0.42, 0.12], { rot: rot(0, -sz * Math.atan((w0 - w1) / (h * 0.84)), sx * Math.atan((w0 - w1) / (h * 0.84))), color, sub: 99 });
  leg(-1, 1); leg(1, 1); leg(-1, -1); leg(1, -1);
  for (let k = 0; k < 6; k++) {
    const t = k / 6, y1 = y + t * h * 0.84, w = w0 + (w1 - w0) * t, y2 = y + (k + 1) / 6 * h * 0.84, w2 = w0 + (w1 - w0) * (k + 1) / 6;
    m.cyl([x - w, y1, z + w * 0.9], [2 * w2 - 0.1, y2 - y1, 0], 0.05, { seg: 3, color, caps: false, sub: 99 });
    m.cyl([x + w, y1, z + w * 0.9], [-2 * w2 + 0.1, y2 - y1, 0], 0.05, { seg: 3, color, caps: false, sub: 99 });
  }
  m.box([x, y + h * 0.86, z], [h * 0.32, 0.18, 0.18], { color, sub: 99 });
  m.box([x, y + h * 0.7, z], [h * 0.25, 0.15, 0.15], { color, sub: 99 });
  m.cyl([x, y + h * 0.84, z], [0, h * 0.16, 0], 0.12, { rad1: 0.03, seg: 4, color, caps: false, sub: 99 });
  return [[x - h * 0.3, y + h * 0.84, z], [x + h * 0.3, y + h * 0.84, z], [x - h * 0.23, y + h * 0.68, z], [x + h * 0.23, y + h * 0.68, z]];
}

// ---------------------------------------------------------------- area 1: container row
function containerRow() {
  const m = new Mesh();
  const HW = 6.2;

  // ======== wet concrete (wet floor material): puddles, expansion joints, crane rails, the painted kerb
  m.range('floor', { casts: false });
  const concrete = (p) => {
    const n = fbm(p[0] * 0.35 + 3, 0.2, p[2] * 0.55, 3), n2 = fbm(p[0] * 2.2, 1.3, p[2] * 2.2, 2);
    let c = mix(CONC, CONC_D, n2);
    const pud = Math.max(0, Math.min(1, (n - 0.56) * 7));
    c = mix(c, PUDDLE, pud);
    const jx = Math.abs(((p[0] + 40) % 4.0) - 2.0), jz = Math.abs(((p[2] + 40) % 3.5) - 1.75);
    if (jx > 1.94 || jz > 1.7) c = mix(c, JOINT, 0.7);
    const oil = fbm(p[0] * 0.9 + 9, 7, p[2] * 1.1, 2);
    if (oil > 0.66) c = mix(c, OIL, 0.5);
    return c;
  };
  m.quad([-9.5, 0, 2.05], [19, 0, 0], [0, 0, -4.6], { color: concrete, mat: 6, sub: 0.3, maxSeg: 96 });
  for (const [x0, x1] of [[-17, -9.5], [9.5, 17]]) m.quad([x0, 0, 2.05], [x1 - x0, 0, 0], [0, 0, -4.6], { color: concrete, mat: 6, sub: 0.6 });
  m.quad([-17, 0, -2.55], [34, 0, 0], [0, 0, -3.0], { color: concrete, mat: 6, sub: 0.6, maxSeg: 96 });
  m.quad([-17, 0, -7.6], [34, 0, 0], [0, 0, -16], { color: concrete, mat: 6, sub: 1.5 });
  // track bed for the yard line (z -6.6): ballast, sleepers, rails
  m.quad([-40, 0.01, -5.55], [80, 0, 0], [0, 0, -2.05], { color: vary(BALLAST, 0.25, 3, 2), sub: 0.8, maxSeg: 96 });
  for (let x = -40; x < 40; x += 0.65) m.box([x, 0.04, -6.58], [0.11, 0.035, 1.25], { color: vary(SLEEPER, 0.2, 4, x), sub: 2.5, skip: ['ny', 'nx', 'px'] });
  for (const z of [-5.86, -7.3]) m.box([0, 0.12, z], [40, 0.05, 0.035], { color: RAIL, mat: 4, sub: 2.0, skip: ['ny'] });
  // crane rails set flush in the concrete, either side of the fight lane
  for (const z of [-1.62, 1.5]) {
    m.box([0, 0.004, z], [17, 0.006, 0.05], { color: scale(RAILTOP, 0.45), mat: 4, sub: 1.0, skip: ['ny'] });
    m.box([0, 0.002, z], [17, 0.003, 0.12], { color: JOINT, sub: 2.0, skip: ['ny'] });
  }
  // the kerb at the cutting edge: yellow and black chevrons, then the drop
  m.box([0, 0.06, 2.13], [17, 0.06, 0.08], { color: (p) => (Math.floor((p[0] + p[1] * 2 + 40) / 0.5) & 1 ? YEL : BLK), sub: 0.25, maxSeg: 140, skip: ['ny', 'nz'] });
  m.quad([-17, -7, 2.22], [34, 0, 0], [0, 6.95, 0], { color: vary(scale(CONC_D, 0.55), 0.2, 1.3, 7), sub: 1.5 });

  // ======== structure (casts): the end stacks (walls), the back row, the sign pole
  m.range('structure');
  const endColors = [[C_RUST, C_TEAL, C_SLATE, C_OCHRE], [C_TEAL, C_ORANGE, C_GREEN, C_CREAM]];
  for (const s of [-1, 1]) {
    const cs = endColors[s < 0 ? 0 : 1];
    const xi = s * HW, xo = s * (HW + 12.19), lo = Math.min(xi, xo), hi = Math.max(xi, xo);
    // the end container: shell only here (its door end is the intact/broken range)
    container(m, lo, hi, 0, -1.32, 1.12, cs[0], { ribFront: true, skip: [s > 0 ? 'nx' : 'px', 'nz'], seed: 11 * s, band: [1.6, 0.35, scale(cs[0], 1.6)] });
    // second container on top, set back 10 cm
    const x2 = s * (HW + 0.1), lo2 = Math.min(x2, s * (HW + 12.29)), hi2 = Math.max(x2, s * (HW + 12.29));
    container(m, lo2, hi2, 2.59, -1.32, 1.12, cs[1], { ribFront: true, skip: ['nz', 'ny', s > 0 ? 'nx' : 'px'], seed: 13 * s });
    doorEnd(m, x2, -s, 2.59, -1.32, 1.12, cs[1], 7 + s);
    // the stack behind, staggered outward 0.7 m, three high
    const x3 = s * (HW + 0.7), lo3 = Math.min(x3, s * (HW + 12.9)), hi3 = Math.max(x3, s * (HW + 12.9));
    for (let k = 0; k < 3; k++) {
      container(m, lo3, hi3, k * 2.59, -3.9, -1.46, cs[(k + 2) % 4], { ribFront: k < 2, skip: ['nz', 'ny', s > 0 ? 'nx' : 'px'], seed: 17 * s + k });
      doorEnd(m, x3, -s, k * 2.59, -3.9, -1.46, cs[(k + 2) % 4], 20 + k + s);
    }
    // twist-lock cones and lashing bars on the end stack (they read at the wall)
    for (const z of [-1.25, 1.05]) m.box([s * (HW + 0.12), 2.6, z], [0.06, 0.04, 0.06], { color: YEL, mat: 4, sub: 0.2 });
  }
  // back row (z -3.4 .. -5.84), mostly one high, a gap in the middle where the yard line shows
  const backRow = [
    [-16.5, -10.4, C_SLATE, 1], [-10.2, -4.14, C_MAROON, 1], [-4.0, -2.9, null, 0],
    [2.9, 8.96, C_GREEN, 1], [9.1, 15.2, C_RUST, 1],
  ];
  for (const [x0, x1, c, ribbed] of backRow) {
    if (!c) continue;
    container(m, x0, x1, 0, -5.84, -3.4, c, { ribFront: !!ribbed, skip: ['ny', 'nz'], seed: Math.round(x0 * 3) });
  }
  // reefer status lamps on the left back-row container
  for (let k = 0; k < 4; k++) m.box([-15.2 + k * 1.5, 1.9, -3.36], [0.05, 0.05, 0.02], { color: k & 1 ? hex('#7aff6a') : RED, mat: 5, sub: 0.2, seed: 30 + k });
  // the sign pole behind the junction box: a steel pole carrying the yard sign at 2.9 m
  m.cyl([0, 0, -1.55], [0, 3.95, 0], 0.07, { seg: 10, color: grime(STEEL, 0.5, 2), mat: 4 });
  m.box([0, 0.03, -1.55], [0.22, 0.03, 0.22], { color: DARKSTEEL, mat: 4, sub: 0.3 });
  m.box([0, 3.85, -1.55], [0.9, 0.04, 0.06], { color: DARKSTEEL, mat: 4, sub: 0.5 });
  m.cyl([0.0, 3.9, -1.55], [0, 0.6, 0], 0.035, { seg: 6, color: DARKSTEEL, mat: 4 });
  m.box([0.35, 4.45, -1.5], [0.25, 0.08, 0.12], { color: DARKSTEEL, mat: 4, sub: 0.3 });
  m.box([0.35, 4.37, -1.44], [0.2, 0.012, 0.08], { color: MERC, mat: 5, sub: 0.2, seed: 88 });
  // the gantry crane over the row: legs outside the walls, the beam above the frame, trolleys over the hooks
  for (const s of [-1, 1]) {
    for (const z of [-2.1, -0.75]) m.box([s * 9.4, 3.6, z], [0.22, 3.6, 0.22], { color: grime(YEL, 0.55, z * 3 + s), mat: 4, sub: 0.6, skip: ['ny'] });
    m.box([s * 9.4, 3.2, -1.42], [0.14, 0.14, 0.6], { color: grime(YEL, 0.5, s), mat: 4, sub: 0.6 });
    m.box([s * 9.4, 0.25, -1.42], [0.5, 0.25, 0.95], { color: grime(DARKSTEEL, 0.5, s), mat: 4, sub: 0.6, skip: ['ny'] });
    m.box([s * 9.4, 0.8, -0.48], [0.35, 0.25, 0.06], { color: (p) => (Math.floor((p[0] + p[1] + 40) / 0.25) & 1 ? YEL : BLK), sub: 0.12 });
  }
  m.range('gantry', { casts: false });
  m.box([0, 7.45, -1.42], [10, 0.25, 0.42], { color: grime(YEL, 0.5, 9), mat: 4, sub: 0.7 });
  m.box([0, 6.95, -1.42], [10, 0.25, 0.42], { color: grime(YEL, 0.5, 8), mat: 4, sub: 0.7 });
  for (let x = -9.5; x < 9.5; x += 1.0) m.box([x + 0.5, 7.2, -0.98], [0.04, 0.32, 0.03], { rot: rot(0, 0, (Math.round(x) & 1 ? 1 : -1) * 0.9), color: grime(YEL, 0.5, x), mat: 4, sub: 0.7 });
  for (const s of [-1, 1]) {
    m.box([s * 5.2, 6.55, -1.42], [0.55, 0.18, 0.5], { color: grime(DARKSTEEL, 0.5, s), mat: 4, sub: 0.4 });
    m.cyl([s * 5.2 - 0.25, 6.5, -0.9], [0, 0, 0.1], 0.12, { seg: 10, color: DARKSTEEL, mat: 4 });
  }
  // floodlights under the beam (the key's source at the left, a second one baked at the right)
  for (const x of [-3.6, 4.4]) {
    m.box([x, 6.55, -0.8], [0.32, 0.18, 0.2], { rot: rot(0, -0.6, 0), color: DARKSTEEL, mat: 4, sub: 0.3 });
    m.box([x, 6.42, -0.68], [0.27, 0.02, 0.15], { rot: rot(0, -0.6, 0), color: MERC, mat: 5, sub: 0.2, seed: 60 });
  }

  // ======== the end containers' door ends: intact and burst open, per side
  for (const s of [-1, 1]) {
    const cs = endColors[s < 0 ? 0 : 1][0];
    const xf = s * HW;
    m.range(`doors_${s < 0 ? 'l' : 'r'}`, { show: 'intact', side: s });
    doorEnd(m, xf, -s, 0, -1.32, 1.12, cs, 3 + s);
    // debris: two leaves (two pieces each), four lock rods, the header, ribs torn off
    const leafC = grime(cs, 0.4, 3)([xf, 1, 0]);
    for (const [zc, hz] of [[-0.71, 0.6], [0.51, 0.6]]) {
      m.piece([xf - s * 0.03, 0.75, zc], [0.03, 0.62, hz - 0.02], leafC, 3, s, 10 + zc * 10);
      m.piece([xf - s * 0.03, 2.0, zc], [0.03, 0.55, hz - 0.02], leafC, 2, s, 20 + zc * 10);
    }
    for (const z of [-1.0, -0.42, 0.22, 0.8]) m.piece([xf - s * 0.05, 1.3, z], [0.02, 1.2, 0.02], STEEL, 2, s, 30 + z * 10);
    m.piece([xf - s * 0.02, 2.54, -0.1], [0.04, 0.05, 1.2], scale(cs, 0.5), 3, s, 40);
    for (let k = 0; k < 4; k++) m.piece([xf - s * 0.04, 0.4 + k * 0.6, -1.15 + k * 0.7], [0.02, 0.25, 0.12], leafC, 1, s, 50 + k);
  }

  // ======== objects (each its own range)
  for (const s of [-1, 1]) {
    const id = s < 0 ? 'spreader_hook_l' : 'spreader_hook_r', x = s * 5.2, z = -0.4;
    m.range(`obj:${id}`, { object: id, pivot: [x, 6.45, z] });
    for (const dz of [-0.06, 0.06]) wireRope(m, [x - 0.2, 6.4, z + dz], [x - 0.04, 2.75, z + dz], 0.012, 200);
    for (const dz of [-0.06, 0.06]) wireRope(m, [x + 0.2, 6.4, z + dz], [x + 0.04, 2.75, z + dz], 0.012, 200);
    m.box([x, 2.6, z], [0.2, 0.16, 0.09], { color: grime(YEL, 0.6, s), mat: 4, sub: 0.2, sway: 225 });
    m.cyl([x, 2.62, z + 0.1], [0, 0, 0.02], 0.12, { seg: 12, color: DARKSTEEL, mat: 4, sway: 225 });
    m.cyl([x, 2.44, z], [0, -0.14, 0], 0.035, { seg: 8, color: DARKSTEEL, mat: 4, sway: 235 });
    m.torus([x + 0.07, 2.18, z], [0, 0, 1], 0.13, 0.035, { seg: 14, side: 6, color: grime(STEEL, 0.6, s + 2), mat: 4, sway: 250 });
    // the short spreader bar under the hook block, with its yellow ends
    m.box([x, 2.36, z], [0.55, 0.035, 0.05], { color: (p) => (Math.abs(p[0] - x) > 0.4 ? YEL : DARKSTEEL), mat: 4, sub: 0.15, sway: 230 });
  }
  for (const s of [-1, 1]) {
    const id = s < 0 ? 'pallet_jack_l' : 'pallet_jack_r', x = s * 2.5, z = -0.3;
    m.range(`obj:${id}`, { object: id, pivot: [x, 0, z] });
    const f = -s; // forks point toward the wall, handle toward the centre
    for (const dz of [-0.22, 0.22]) m.box([x + f * 0.45, 0.06, z + dz], [0.55, 0.035, 0.08], { color: grime(RED, 0.4, s), mat: 4, sub: 0.3 });
    m.box([x - f * 0.15, 0.16, z], [0.16, 0.12, 0.3], { color: grime(hex('#b8301e'), 0.4, s), mat: 4, sub: 0.2 });
    m.cyl([x - f * 0.18, 0.2, z], [-f * 0.32, 0.9, 0], 0.025, { seg: 6, color: DARKSTEEL, mat: 4 });
    m.box([x - f * 0.5, 1.1, z], [0.03, 0.03, 0.18], { color: BLK, sub: 0.2 });
    for (const dz of [-0.22, 0.22]) m.cyl([x + f * 0.9, 0.035, z + dz - 0.05], [0, 0, 0.1], 0.035, { seg: 8, color: BLK });
    // a pallet of shrink-wrapped boxes on the forks
    m.box([x + f * 0.45, 0.15, z], [0.5, 0.05, 0.38], { color: vary(PLY, 0.2, 5, s), sub: 0.3 });
    for (const [dx, dz, hh] of [[-0.22, -0.17, 0.2], [0.22, -0.17, 0.16], [-0.22, 0.17, 0.18], [0.2, 0.17, 0.12]]) m.box([x + f * (0.45 + dx), 0.2 + hh, z + dz], [0.2, hh, 0.16], { color: vary(hex('#5a4228'), 0.18, 4, dx * 9 + s), sub: 0.25, skip: ['ny'] });
  }
  {
    const x = 0, z = -1.05;
    m.range('obj:junction_box', { object: 'junction_box', pivot: [x, 0.9, z] });
    m.box([x, 0.55, z - 0.3], [0.32, 0.55, 0.2], { color: grime(hex('#3a4a40'), 0.5, 4), mat: 4, sub: 0.25, skip: ['ny'] });
    m.box([x, 1.13, z - 0.3], [0.35, 0.03, 0.23], { color: DARKSTEEL, mat: 4, sub: 0.25 });
    m.box([x - 0.12, 0.62, z - 0.09], [0.12, 0.2, 0.012], { color: YEL, sub: 0.2 });
    m.box([x + 0.16, 0.72, z - 0.07], [0.025, 0.14, 0.03], { color: RED, mat: 4, sub: 0.1 }); // the breaker handle
    m.box([x + 0.16, 0.86, z - 0.07], [0.05, 0.025, 0.04], { color: BLK, sub: 0.1 });
    m.box([x - 0.12, 0.95, z - 0.085], [0.03, 0.02, 0.01], { color: hex('#7aff6a'), mat: 5, sub: 0.1, seed: 150 });
    m.cyl([x, 1.1, z - 0.4], [0, 2.8, -0.08], 0.03, { seg: 6, color: BLK, caps: false }); // conduit up the pole
  }

  // ======== backdrop (far, no cast): the far stacks, crane legs, warehouses, the night market, pylons, city
  m.range('backdrop', { casts: false, far: true });
  {
    const r = rng(2203);
    const cols = [C_RUST, C_TEAL, C_OCHRE, C_SLATE, C_GREEN, C_CREAM, C_MAROON, C_BLUE, C_ORANGE];
    // row B (z -10.5 .. -13): one and two high, gaps
    for (let x = -26; x < 26;) {
      const L40 = r() < 0.6, len = L40 ? 12.19 : 6.06, gap = 0.15 + (r() < 0.25 ? 3 + r() * 3 : 0);
      const hgt = 1; r();
      for (let k = 0; k < hgt; k++) container(m, x, x + len, k * 2.59, -13.0, -10.56, cols[(r() * cols.length) | 0], { ribFront: false, skip: ['ny', 'nz', 'nx', 'px'], sub: 1.3, topSub: 3, seed: (r() * 99) | 0 });
      x += len + gap;
    }
    // far blocks (z -19 .. -24): two to four high, fogged
    for (let x = -40; x < 40;) {
      const len = r() < 0.6 ? 12.19 : 6.06, hgt = 2 + ((r() * 3) | 0);
      for (let k = 0; k < hgt; k++) {
        const c = scale(cols[(r() * cols.length) | 0], 0.6 + 0.5 * r());
        container(m, x, x + len, k * 2.59, -24.0, -21.56, c, { skip: ['ny', 'nz', 'nx', 'px'], sub: 2.0, topSub: 4, seed: (r() * 99) | 0 });
        // rails, corner posts and door seams so the stacks read as containers, not a wall
        const dk = scale(c, 0.45);
        for (const yy of [k * 2.59 + 0.02, k * 2.59 + 2.45]) m.quad([x, yy, -21.55], [len, 0, 0], [0, 0.12, 0], { color: dk, sub: 9 });
        for (const xx of [x, x + len - 0.16]) m.quad([xx, k * 2.59, -21.55], [0.16, 0, 0], [0, 2.59, 0], { color: dk, sub: 9 });
        for (let xx = x + 1.2; xx < x + len - 1; xx += 1.2 + r() * 1.5) m.quad([xx, k * 2.59 + 0.14, -21.552], [0.05, 0, 0], [0, 2.3, 0], { color: scale(c, 0.7), sub: 9 });
      }
      x += len + 0.2 + (r() < 0.2 ? 4 : 0);
    }
  }
  // sodium yard lamps on tall posts between row B and the far blocks, washing the far stacks
  for (const x of [-18, -6, 6, 18]) {
    m.cyl([x, 0, -19.2], [0, 8.2, 0], 0.09, { seg: 6, color: DARKSTEEL, mat: 4, caps: false, sub: 99 });
    m.box([x, 8.25, -19.0], [0.35, 0.1, 0.25], { color: DARKSTEEL, mat: 4, sub: 1 });
    m.box([x, 8.14, -18.95], [0.3, 0.02, 0.2], { color: scale(SODIUM, 0.8), mat: 5, sub: 1, seed: (x * 5) & 255 });
  }
  // a big rail-mounted gantry crane over the far blocks: legs climb out of the frame
  for (const x of [-21, 7]) for (const z of [-18.5, -27]) m.box([x, 9, z], [0.45, 9, 0.45], { color: grime(scale(YEL, 0.8), 0.5, x + z), mat: 4, sub: 1.2, skip: ['ny'] });
  for (const x of [-21, 7]) m.box([x, 5.0, -22.75], [0.3, 0.3, 4.3], { color: grime(scale(YEL, 0.8), 0.5, x), mat: 4, sub: 1.2 });
  m.box([-7, 12.4, -18.5], [14.6, 0.55, 0.5], { color: grime(scale(YEL, 0.8), 0.5, 3), mat: 4, sub: 1.5 });
  // warehouses at the back of the yard with roller doors and a loading canopy
  for (const [x0, x1, h] of [[-48, -18, 9], [14, 46, 11]]) {
    m.box([(x0 + x1) / 2, h / 2, -34], [(x1 - x0) / 2, h / 2, 4], { color: vary(hex('#2a2a30'), 0.15, 0.3, x0), sub: 3, skip: ['ny', 'nz'] });
    for (let x = x0 + 3; x < x1 - 3; x += 6) m.quad([x, 0, -29.98], [3.8, 0, 0], [0, 4.2, 0], { color: (p) => (Math.floor(p[1] / 0.2) & 1 ? hex('#3a3c44') : hex('#30323a')), sub: 0.6 });
    for (let x = x0 + 5; x < x1 - 3; x += 6) m.box([x, 5.2, -29.8], [0.22, 0.1, 0.18], { color: SODIUM, mat: 5, sub: 0.3, seed: (x * 7) & 255 });
  }
  // the night market beyond the fence (z -40 .. -48): awnings, strings of bulbs, steam stacks, the fence
  {
    const r = rng(77);
    for (let x = -14; x <= 12; x += 3.2) {
      const c = r() < 0.5 ? AWNING_R : AWNING_B, z = -42 - r() * 2;
      m.box([x, 1.1, z], [1.4, 1.1, 1.2], { color: scale(hex('#3a3430'), 0.8), sub: 2, skip: ['ny', 'nz'] });
      m.quad([x - 1.6, 2.5, z + 1.6], [3.2, 0, 0], [0, 0.5, -1.6], { color: (p) => (Math.floor((p[0] + 40) / 0.4) & 1 ? c : scale(c, 0.5)), sub: 0.4 });
      m.quad([x - 1.4, 0.8, z + 1.21], [2.8, 0, 0], [0, 1.1, 0], { color: r() < 0.5 ? WIN : WINM, mat: 2, sub: 2, seed: (r() * 255) | 0 });
    }
    for (let x = -15; x < 14; x += 0.6) m.box([x, 3.1 - 0.25 * Math.sin(((x + 15) / 3.2) * Math.PI) ** 2, -40], [0.06, 0.06, 0.06], { color: hash3(x * 10, 1, 1) < 0.7 ? WIN : WINM, mat: 5, sub: 0.2, seed: (x * 31) & 255 });
    catenary(m, [-15, 3.15, -40], [14, 3.15, -40], 0.3, 0.012, BLK, 0, 16);
    // the yard fence (chain link reads as a dark band with posts)
    for (let x = -36; x <= 36; x += 3) m.cyl([x, 0, -37.5], [0, 2.6, 0], 0.04, { seg: 4, color: SIL, caps: false, sub: 9 });
    m.box([0, 2.62, -37.5], [36, 0.02, 0.02], { color: SIL, sub: 9 });
    m.quad([-36, 0.1, -37.5], [72, 0, 0], [0, 2.4, 0], { color: hex('#16161c'), sub: 6 });
  }
  // pylons and the overhead lines that carry Halogen's strand
  const tops = [];
  for (const [x, z, h] of [[-62, -110, 26], [-8, -118, 28], [46, -110, 26], [100, -124, 28]]) tops.push(pylon(m, x, 0, z, h, SIL));
  for (let i = 0; i + 1 < tops.length; i++) for (let k = 0; k < 4; k++) catenary(m, tops[i][k], tops[i + 1][k], 2.2, 0.03, SIL, 0, 10);
  // the city of Halogen: towers with windows, a few rooftop signs, a hill line
  {
    const r = rng(4411);
    for (let x = -220; x < 212;) {
      const w = Math.min(7 + r() * 14, 226 - x), h = 8 + Math.pow(r(), 1.6) * (Math.abs(x) < 70 ? 38 : 22), z = -196 - r() * 24;
      m.box([x + w / 2, h / 2, z], [w / 2, h / 2, 5], { color: scale(SIL, 0.8 + r() * 0.5), sub: 8, skip: ['ny', 'nz'] });
      const nwx = Math.floor(w / 2.4), nwy = Math.floor(h / 3.1);
      for (let i = 0; i < nwx; i++) for (let j = 0; j < nwy; j++) {
        if (r() > 0.25) continue;
        const c = r(), wc = c < 0.65 ? WIN : (c < 0.85 ? WIN2 : WINM);
        m.quad([x + 0.8 + i * 2.4, j * 3.1 + 0.6, z + 5.02], [1.1, 0, 0], [0, 1.4, 0], { color: wc, mat: 2, sub: 3, seed: (r() * 255) | 0 });
      }
      if (r() < 0.12) m.box([x + w / 2, h + 1.2, z + 5.2], [w * 0.35, 0.9, 0.1], { color: [MAGENTA, CYAN, VIOLET, SODIUM][(r() * 4) | 0], mat: 5, sub: 6, seed: (r() * 255) | 0 });
      if (r() < 0.3) m.box([x + w / 2, h + 0.5, z], [0.15, 0.5, 0.15], { color: RED, mat: 5, sub: 1, seed: (r() * 255) | 0 });
      x += w + r() * 4;
    }
  }

  // ======== neon (no cast): the advertising that lights the yard (all names invented)
  m.range('neon', { casts: false });
  // AMPERLY on the far crane beam's leg bracing (z -18.4): magenta with a cyan underline
  {
    const z = -21.3, h = 1.1, y = 4.7, cx = -9.5;
    neonSign(m, 'HALOGEN', cx, y, z, h, SODIUM, { under: MAGENTA, seed: 10 });
  }
  // on the upper end containers' fronts, over the corners: AMPERLY (magenta) left, the Current's bolt and name (cyan) right
  {
    const z = 1.2, h = 0.44, y = 3.12, cx = -(HW + 1.75);
    neonSign(m, 'AMPERLY', cx, y, z, h, MAGENTA, { under: CYAN, seed: 12 });
  }
  {
    const cx = HW + 0.75, cy = 3.4, z = 1.2, R = 0.4;
    m.box([cx + 1.25, cy, z - 0.07], [1.85, 0.55, 0.04], { color: BOARD, sub: 1, skip: ['nz'] });
    m.torus([cx, cy, z], [0, 0, 1], R, 0.024, { seg: 24, side: 5, color: CYAN, mat: 5, seed: 32 });
    const bolt = [[-0.25, 0.85], [0.3, 0.12], [-0.12, 0.08], [0.25, -0.85], [-0.3, -0.12], [0.12, -0.08], [-0.25, 0.85]];
    for (let i = 0; i + 1 < bolt.length; i++) {
      const a = [cx + bolt[i][0] * R, cy + bolt[i][1] * R, z], b = [cx + bolt[i + 1][0] * R, cy + bolt[i + 1][1] * R, z];
      m.cyl(a, [b[0] - a[0], b[1] - a[1], 0], 0.02, { seg: 5, color: WHITE, mat: 5, seed: 33, caps: false, sub: 9 });
    }
    neonText(m, 'CURRENT', cx + 0.6, cy - 0.16, z, 0.33, CYAN, { seed: 34 });
  }
  // far right: LINE 9 (magenta) on the far block
  neonSign(m, 'LINE 9', 9.5, 4.9, -21.3, 1.05, MAGENTA, { under: CYAN, seed: 40 });
  // the night market's blade sign and an arrow over the gate
  {
    const x = -4.5, z = -39.3;
    m.box([x, 5.6, z - 0.12], [0.55, 2.4, 0.08], { color: BOARD, sub: 2 });
    const word = 'MARKET';
    for (let i = 0; i < word.length; i++) neonText(m, word[i], x - 0.21, 7.25 - i * 0.66, z, 0.52, SODIUM, { seed: 60 + i });
    for (let k = 0; k < 3; k++) {
      const y = 3.6 - k * 0.0, x0 = x + 1.4 + k * 0.6;
      m.cyl([x0, y + 0.3, z], [0.3, -0.3, 0], 0.03, { seg: 5, color: MAGENTA, mat: 5, seed: 70 + k, caps: false, sub: 9 });
      m.cyl([x0, y - 0.3, z], [0.3, 0.3, 0], 0.03, { seg: 5, color: MAGENTA, mat: 5, seed: 70 + k, caps: false, sub: 9 });
    }
  }
  // the rooftop sign on the right warehouse
  neonSign(m, 'OHMSTEAD', 30, 6.4, -29.85, 1.6, VIOLET, { seed: 90, under: MAGENTA });
  // vertical tubes on the upper end containers, over the corners
  for (const s of [-1, 1]) {
    const x = s * (HW + 0.04), c = s < 0 ? MAGENTA : CYAN;
    for (const dz of [-0.75, -0.55]) m.cyl([x, 3.1, dz], [0, 1.9, 0], 0.022, { seg: 5, color: c, mat: 5, seed: 140 + s * 3, caps: false, sub: 9 });
    for (let k = 0; k < 3; k++) m.cyl([x, 3.3 + k * 0.6, -0.95], [0, 0.4, 0.6], 0.02, { seg: 5, color: s < 0 ? CYAN : MAGENTA, mat: 5, seed: 150 + k, caps: false, sub: 9 });
  }
  // the yard sign on the pole over the junction box: YARD 4 in cyan (its own range, it dies on heavy hits)
  m.range('life:neon_die', { casts: false, pivot: [0, 3.4, -1.5] });
  neonSign(m, 'YARD 4', 0, 2.74, -1.46, 0.3, CYAN, { seed: 120 });

  // ======== the yard train (life:yard_train): wagons, a tank car, a container flat, the lit cab.
  // render moves it along x while it passes and hides it while parked (life emitter "path").
  m.range('life:yard_train', { casts: false, pivot: [0, 0, -6.58] });
  {
    const z = -6.58, wz = 1.45;
    const bogie = (x) => {
      for (const dx of [-0.9, 0.9]) for (const s of [-1, 1]) m.cyl([x + dx, 0.47, z + s * 0.78], [0, 0, s * 0.08], 0.45, { seg: 10, color: DARKSTEEL, mat: 4 });
      m.box([x, 0.62, z], [1.4, 0.18, 0.85], { color: BLK, sub: 1 });
    };
    let x = -36;
    const kinds = ['box', 'tank', 'flat', 'box', 'hopper', 'loco'];
    const r = rng(909);
    for (const k of kinds) {
      const len = k === 'loco' ? 18 : (k === 'flat' ? 13.5 : 12.5);
      const xc = x + len / 2;
      bogie(x + 2.2); bogie(x + len - 2.2);
      m.box([xc, 1.05, z], [len / 2, 0.15, wz * 0.95], { color: BLK, sub: 1.5 });
      if (k === 'box') {
        container(m, x + 0.1, x + len - 0.1, 1.2, z - wz, z + wz, r() < 0.5 ? scale(C_RUST, 0.8) : scale(C_SLATE, 0.8), { H: 2.9, ribFront: true, skip: ['ny', 'nz'], sub: 1.0, seed: (r() * 99) | 0 });
        m.quad([xc - 1.4, 1.5, z + wz + 0.05], [2.8, 0, 0], [0, 2.3, 0], { color: scale(C_RUST, 0.6), sub: 1 });
      } else if (k === 'tank') {
        m.cyl([x + 0.6, 2.55, z], [len - 1.2, 0, 0], 1.35, { seg: 14, color: grime(hex('#2a2a2e'), 0.4, 5), mat: 4, sub: 1.2 });
        m.box([xc, 4.0, z], [0.5, 0.12, 0.5], { color: DARKSTEEL, mat: 4, sub: 0.5 });
        m.quad([xc - 3, 2.3, z + 1.37], [6, 0, 0], [0, 0.35, 0], { color: hex('#c86a1a'), sub: 1 });
      } else if (k === 'flat') {
        container(m, x + 0.6, x + 12.79, 1.2, z - 1.22, z + 1.22, scale(C_TEAL, 0.85), { ribFront: true, skip: ['ny', 'nz'], sub: 1.0, seed: 5 });
      } else if (k === 'hopper') {
        m.box([xc, 2.6, z], [len / 2 - 0.4, 1.3, wz * 0.95], { color: grime(hex('#4a4440'), 0.5, 8), mat: 4, sub: 1.0, skip: ['ny', 'nz'] });
        for (let i = 0; i < 3; i++) m.box([x + 2.5 + i * 3.8, 1.25, z], [1.2, 0.2, 1.1], { color: DARKSTEEL, mat: 4, sub: 1 });
      } else {
        // the locomotive: long hood, lit cab, headlight
        m.box([xc - 1.5, 2.4, z], [len / 2 - 2, 1.25, wz * 0.85], { color: grime(hex('#2c3a52'), 0.4, 3), mat: 4, sub: 1.0, skip: ['ny', 'nz'] });
        m.box([x + len - 2.2, 2.9, z], [1.6, 1.75, wz * 0.92], { color: grime(hex('#2c3a52'), 0.3, 4), mat: 4, sub: 0.8, skip: ['ny', 'nz'] });
        m.quad([x + len - 3.4, 3.3, z + wz * 0.92 + 0.01], [1.0, 0, 0], [0, 0.9, 0], { color: WIN, mat: 5, sub: 1, seed: 180 });
        m.quad([x + len - 1.9, 3.3, z + wz * 0.92 + 0.01], [1.0, 0, 0], [0, 0.9, 0], { color: WIN, mat: 5, sub: 1, seed: 181 });
        m.box([x + len - 0.55, 3.9, z], [0.05, 0.12, 0.25], { color: WHITE, mat: 5, sub: 0.3, seed: 182 });
        m.quad([x + 1, 1.35, z + wz * 0.85 + 0.01], [len - 2, 0, 0], [0, 0.14, 0], { color: YEL, sub: 2 });
      }
      x += len + 0.9;
    }
  }

  // ======== sky (procedural, the moon placed behind the camera so the rain night has none)
  m.range('sky', { casts: false });
  m.dome(232, { seg: 36, rings: 10 });

  // ======== the burst containers (broken): open doors, the dark inside, the far end open to the cutting
  for (const s of [-1, 1]) {
    const cs = endColors[s < 0 ? 0 : 1][0];
    const xf = s * HW, xe = s * (HW + 12.19), z0 = -1.32, z1 = 1.12;
    m.range(`burst_${s < 0 ? 'l' : 'r'}`, { show: 'broken', side: s });
    const inner = scale(cs, 0.35);
    // inside walls (normals inward), floor, ceiling
    const lo = Math.min(xf, xe), hi = Math.max(xf, xe), Lx = hi - lo;
    ribs(m, [lo, 0.1, z0 + 0.03], [0, 0, 1], Lx, 2.4, { color: vary(inner, 0.2, 1, 3), period: 0.4, sub: 1.0 });
    ribs(m, [hi, 0.1, z1 - 0.03], [0, 0, -1], Lx, 2.4, { color: vary(inner, 0.2, 1, 4), period: 0.4, sub: 1.0 });
    m.quad([lo, 0.14, z1 - 0.03], [Lx, 0, 0], [0, 0, -(z1 - z0 - 0.06)], { color: vary(PLY, 0.25, 2, 5), sub: 0.6 });
    m.quad([lo, 2.5, z0 + 0.03], [Lx, 0, 0], [0, 0, z1 - z0 - 0.06], { color: scale(inner, 0.7), sub: 1.0 });
    // the far end blown open: a ragged frame and the haze of the cutting beyond
    m.quad(s > 0 ? [xe - 0.05, 0.1, z0] : [xe + 0.05, 0.1, z1], [0, 0, s > 0 ? z1 - z0 : -(z1 - z0)], [0, 2.45, 0], { color: hex('#2a1022'), mat: 5, sub: 0.6, seed: 222 });
    // the two door leaves, sprung on their hinges: one swung wide open against the stack, one hanging off a hinge
    const leaf = grime(cs, 0.45, 9);
    const hz = 0.61;
    void hz;
    m.box([xf + s * 0.64, 1.32, z1 + 0.06], [0.6, 1.2, 0.025], { rot: rot(-s * 0.12, 0, 0), color: leaf, sub: 0.5 });
    m.box([xf + s * 0.06, 2.3, z1 - 0.2], [0.03, 0.25, 0.08], { rot: rot(0, 0, s * 0.4), color: DARKSTEEL, mat: 4, sub: 0.3 });
    // torn door frame, bent lock rods on the floor
    m.box([xf, 2.52, -0.1], [0.05, 0.05, 1.25], { rot: rot(0, 0, -s * 0.12), color: scale(cs, 0.5), mat: 4, sub: 0.5 });
    for (let k = 0; k < 3; k++) m.cyl([xf - s * (0.4 + k * 0.5), 0.03, -0.6 + k * 0.5], [-s * 0.7, 0.02, 0.9 - k * 0.4], 0.016, { seg: 5, color: STEEL, mat: 4, caps: false });
  }

  const lights = [
    { kind: 'spot', pos: [4.4, 6.4, -0.68], axis: [-0.25, -1, 0.35], color: scale(MERC, 1), range: 16, power: 30, cosIn: 0.86, cosOut: 0.62 },
    { kind: 'point', pos: [-9.5, 5.3, -20.6], color: SODIUM, range: 12, power: 6 },
    { kind: 'point', pos: [-(HW + 1.75), 3.3, 1.7], color: MAGENTA, range: 5, power: 1.6 },
    { kind: 'point', pos: [HW + 1.6, 3.4, 1.7], color: CYAN, range: 5, power: 1.4 },
    { kind: 'point', pos: [9.5, 5.4, -20.6], color: MAGENTA, range: 12, power: 6 },
    ...[-1, 1].map((s) => ({ kind: 'point', pos: [s * 6.0, 4.1, -0.8], color: s < 0 ? MAGENTA : CYAN, range: 4.5, power: 1.0 })),
    { kind: 'point', pos: [0, 3.25, -1.1], color: CYAN, range: 4.5, power: 1.4 },
    { kind: 'point', pos: [-4.5, 6.0, -38.5], color: SODIUM, range: 9, power: 3 },
    { kind: 'point', pos: [30, 12.6, -29], color: VIOLET, range: 14, power: 6 },
    { kind: 'point', pos: [-2.7, 3.4, -4.4], color: SODIUM, range: 4, power: 0.8 },
    ...[-15, -5, 5, 15].map((x) => ({ kind: 'point', pos: [x, 5.0, -29.5], color: SODIUM, range: 9, power: 2.2, noShadow: true })),
    ...[-18, -6, 6, 18].map((x) => ({ kind: 'spot', pos: [x, 8.0, -18.8], axis: [0, -0.75, -0.66], color: SODIUM, range: 14, power: 14, cosIn: 0.75, cosOut: 0.35, noShadow: true })),
    // neon smears on the wet concrete in front of the fighters (the signs' reflections, baked)
    ...[[-2.2, 0.8, MAGENTA, 0.5], [-1.6, 1.5, MAGENTA, 0.45], [-2.8, 1.8, MAGENTA, 0.35], [2.4, 1.2, CYAN, 0.4], [1.9, 1.8, CYAN, 0.3],
      [0.1, 0.6, CYAN, 0.28], [-0.9, 1.9, SODIUM, 0.22], [5.8, 1.6, VIOLET, 0.25]].map(([x, z, c, p]) => ({ kind: 'point', pos: [x, 0.35, z], color: c, range: 1.6, power: p, noShadow: true })),
    // a cold magenta-violet city glow from behind (the light-polluted cloud)
    { kind: 'dir', dir: [0.2, 0.4, -0.9], color: L('#ff5ac0', 0.07) },
  ];
  return {
    area: 'container_row', mesh: m,
    env: { sky: L('#5a3a5e', 0.3), ground: L('#101418', 0.1), samples: 28, maxDist: 30, bounce: 1, emissive: 1.3, lights },
    moon: { dir: [0.15, 0.3, 0.94], size: 0.6, color: '#e8d8ff' },
    lights: [
      { kind: 'spot', pos: [-3.6, 6.4, -0.68], dir: [0.25, -1, 0.35], hex: '#d6f0ff', use: 'halo+key' },
      { kind: 'spot', pos: [4.4, 6.4, -0.68], dir: [-0.25, -1, 0.35], hex: '#d6f0ff', use: 'halo' },
      { kind: 'point', pos: [-(HW + 1.75), 3.34, 1.2], hex: '#ff3fb4', use: 'halo' },
      { kind: 'point', pos: [HW + 0.75, 3.4, 1.2], hex: '#3fe8ff', use: 'halo' },
      { kind: 'point', pos: [0, 3.25, -1.46], hex: '#3fe8ff', use: 'halo' },
      { kind: 'smear', pos: [-5.0, 0, 0], hex: '#ff3fb4', use: 'smear' },
      { kind: 'smear', pos: [0, 0, 0], hex: '#3fe8ff', use: 'smear' },
      { kind: 'smear', pos: [-7.5, 0, 0], hex: '#ffa040', use: 'smear' },
      { kind: 'smear', pos: [7.0, 0, 0], hex: '#a46aff', use: 'smear' },
    ],
    life: [
      { id: 'yard_train', emitter: 'path', pos: [0, 0, -6.58], params: { range: 'life:yard_train', axis: [1, 0, 0], from: -80, to: 80, seconds: 9, period: 25 } },
      { id: 'neon_flicker', emitter: 'lights', pos: [0, 6, -20], params: { ranges: ['neon', 'life:neon_die'] } },
      { id: 'neon_die', emitter: 'lights', pos: [0, 3.3, -1.46], params: { range: 'life:neon_die', dies: true } },
      { id: 'strand', emitter: 'strand', pos: [-8, 23.5, -118], params: { path: tops.map((t) => t[0]), color: '#d8a0ff', seconds: 6 } },
      { id: 'night_market', emitter: 'motes', pos: [-1, 2.6, -42], params: { count: 10, steam: true, spanX: 14 } },
      { id: 'insulator_spark', emitter: 'jets', pos: [-8, 23.5, -118], params: { at: tops.map((t) => [t[2][0], t[2][1]]), sparks: true } },
      { id: 'rain', emitter: 'drips', pos: [0, 6, 0], params: { count: 60, spanX: 9, rain: true } },
      { id: 'puddle_shiver', emitter: 'motes', pos: [0, 0.01, 0.8], params: { ripples: true, spanX: 8 } },
      { id: 'yard_worker', emitter: 'path', pos: [-1.8, 0, -3.1], params: { to: [-3.3, 0, -3.1], seconds: 2.5 } },
      { id: 'crane_trolley', emitter: 'beacon', pos: [-7, 12.0, -18.5], params: { color: '#ffa040' } },
      { id: 'container_dent', emitter: 'debris', pos: [6.2, 1.3, -0.1], params: { pieces: 'breakPieces', crack: true } },
      { id: 'container_burst', emitter: 'debris', pos: [6.2, 1.3, -0.1], params: { pieces: 'breakPieces' } },
    ],
  };
}

// ---------------------------------------------------------------- area 2: night freight (train roofs)
function nightFreight() {
  const m = new Mesh();
  const HW = 5.4, RZ = 1.45; // roof half depth
  const WAG = hex('#3a2a26'), WAG2 = hex('#2a3440'), ROOF = hex('#4a4a4c');

  // ======== the two roofs and the walkway plate over the coupling (wet steel)
  m.range('roofs');
  const roofCol = (base, seed) => (p) => {
    const n = fbm(p[0] * 1.1 + seed, 0.5, p[2] * 1.4, 3), st = fbm(p[0] * 9 + seed, 2, p[2] * 0.6, 2);
    return scale(mix(base, RUST, Math.max(0, (n - 0.58) * 2.2) * 0.5), 0.8 + 0.3 * st);
  };
  for (const s of [-1, 1]) {
    const xa = s * 0.42, xb = s * (HW + 0.15), lo = Math.min(xa, xb), hi = Math.max(xa, xb);
    // flat centre walkway band, with transverse roof ribs every 0.6 m
    m.quad([lo, 0, 0.95], [hi - lo, 0, 0], [0, 0, -1.9], { color: roofCol(ROOF, s), mat: 6, sub: 0.3 });
    for (let x = lo + 0.3; x < hi - 0.1; x += 0.6) m.box([x, 0.012, 0], [0.025, 0.012, 1.42], { color: roofCol(scale(ROOF, 0.8), s + 2), mat: 4, sub: 0.5, skip: ['ny'] });
    // the curved shoulders down to the eaves (normals tilt outward)
    for (const sz of [-1, 1]) {
      const steps = 4;
      for (let k = 0; k < steps; k++) {
        const a0 = (k / steps) * 0.9, a1 = ((k + 1) / steps) * 0.9;
        const z0 = sz * (0.95 + Math.sin(a0) * 0.55), y0 = -(1 - Math.cos(a0)) * 0.55, z1 = sz * (0.95 + Math.sin(a1) * 0.55), y1 = -(1 - Math.cos(a1)) * 0.55;
        if (sz > 0) m.quad([hi, y0, z0], [lo - hi, 0, 0], [0, y1 - y0, z1 - z0], { color: roofCol(ROOF, s + k), mat: 4, sub: 0.4 });
        else m.quad([lo, y0, z0], [hi - lo, 0, 0], [0, y1 - y0, z1 - z0], { color: roofCol(ROOF, s + k), mat: 4, sub: 0.4 });
      }
    }
  }
  // walkway plate over the coupling gap, checker tread
  m.box([0, 0.02, 0], [0.62, 0.02, 0.6], { color: (p) => ((Math.floor(p[0] / 0.1) + Math.floor(p[2] / 0.1)) & 1 ? hex('#5a5c60') : hex('#46484c')), mat: 4, sub: 0.1 });
  for (const sz of [-1, 1]) m.cyl([-0.62, 0.05, sz * 0.62], [1.24, 0, 0], 0.02, { seg: 5, color: YEL, mat: 4 });
  // the coupling gap: a dark slot with the coupler below
  m.quad([-0.42, -0.9, 1.45], [0.84, 0, 0], [0, 0, -2.9], { color: hex('#050507'), sub: 0.5 });
  m.box([0, -0.75, 0], [0.42, 0.12, 0.15], { color: DARKSTEEL, mat: 4, sub: 0.3 });

  // ======== the wagon sides below the eaves (toward the camera), ends, underframe, bogies
  m.range('wagons');
  for (const s of [-1, 1]) {
    const xa = s * 0.42, xb = s * (HW + 0.15), lo = Math.min(xa, xb), hi = Math.max(xa, xb), c = s < 0 ? WAG : WAG2;
    ribs(m, [lo, -3.35, RZ], [0, 0, 1], hi - lo, 3.15, { color: grime(c, 0.45, s * 3), period: 0.45, depth: 0.03, sub: 0.7 });
    m.box([(lo + hi) / 2, -0.24, RZ + 0.02], [(hi - lo) / 2, 0.05, 0.03], { color: scale(c, 0.6), mat: 4, sub: 0.8, skip: ['ny', 'nz'] });
    // painted wagon number band (abstract) and the yellow hazard corner
    m.quad([lo + 0.6, -1.6, RZ + 0.04], [2.2, 0, 0], [0, 0.32, 0], { color: hex('#c8c0a8'), sub: 0.6 });
    m.quad([s < 0 ? lo + 0.15 : hi - 0.6, -3.2, RZ + 0.04], [0.45, 0, 0], [0, 0.45, 0], { color: (p) => (Math.floor((p[0] + p[1] + 40) / 0.15) & 1 ? YEL : BLK), sub: 0.1 });
    // ladder at the outer end and grab irons
    const xl = s * (HW - 0.3);
    for (const dx of [-0.2, 0.2]) m.cyl([xl + dx, -3.3, RZ + 0.1], [0, 3.1, 0], 0.018, { seg: 5, color: YEL, mat: 4, caps: false });
    for (let y = -3.1; y < -0.3; y += 0.35) m.cyl([xl - 0.2, y, RZ + 0.1], [0.4, 0, 0], 0.014, { seg: 5, color: YEL, mat: 4, caps: false });
    // marker lamp at the coupling end (red)
    m.box([s * 0.55, -0.9, RZ + 0.06], [0.06, 0.06, 0.03], { color: RED, mat: 5, sub: 0.2, seed: 60 + s });
  }
  // the coupling ends facing each other
  for (const s of [-1, 1]) m.quad(s < 0 ? [-0.42, -3.35, RZ] : [0.42, -3.35, -RZ], [0, 0, s < 0 ? -2 * RZ : 2 * RZ], [0, 3.35, 0], { color: grime(hex('#2a2a2e'), 0.5, s), sub: 0.6 });
  // underframe, bogies, the track below, sleepers streaking (part of the scroll strip)
  m.box([0, -3.45, 0.6], [HW + 0.3, 0.1, 0.9], { color: BLK, sub: 1, skip: ['ny'] });
  for (const xc of [-3.2, 3.2]) {
    for (const dx of [-0.9, 0.9]) m.cyl([xc + dx, -3.95, RZ - 0.6], [0, 0, 0.12], 0.45, { seg: 12, color: DARKSTEEL, mat: 4 });
    m.box([xc, -3.85, RZ - 0.55], [1.4, 0.18, 0.06], { color: BLK, sub: 0.5 });
    for (const dx of [-0.6, 0.6]) m.cyl([xc + dx, -3.75, RZ - 0.45], [0, 0.3, 0], 0.08, { seg: 8, color: hex('#6a6860'), mat: 4 });
  }

  // ======== the cars beyond the walls: double-stack container wells, the stack rising above the roofs
  m.range('end_cars');
  for (const s of [-1, 1]) {
    const xi = s * (HW + 0.15), xo = s * (HW + 13.0), lo = Math.min(xi, xo), hi = Math.max(xi, xo);
    const dEnd = s > 0 ? 'nx' : 'px';
    container(m, lo + (s > 0 ? 0.55 : 0), hi - (s < 0 ? 0.55 : 0), -2.0, -1.22, 1.22, s < 0 ? C_OCHRE : C_TEAL, { ribFront: true, skip: ['ny', 'nz', dEnd], seed: 7 + s });
    container(m, lo + (s > 0 ? 0.6 : 0), hi - (s < 0 ? 0.6 : 0), 0.59, -1.22, 1.22, s < 0 ? C_BLUE : C_RUST, { ribFront: true, skip: ['nz', dEnd], seed: 9 + s, band: [1.9, 0.3, C_CREAM] });
    doorEnd(m, s * (HW + 0.7), -s, -2.0, -1.22, 1.22, s < 0 ? C_OCHRE : C_TEAL, 3 + s);
    doorEnd(m, s * (HW + 0.75), -s, 0.59, -1.22, 1.22, s < 0 ? C_BLUE : C_RUST, 5 + s);
    // the well car's end bulkhead (the actual wall face at the roof line) and its handrail
    m.box([s * (HW + 0.3), -1.3, 0], [0.15, 2.0, RZ], { color: grime(DARKSTEEL, 0.5, s), mat: 4, sub: 0.5, skip: ['ny'] });
    m.cyl([s * (HW + 0.2), 0.7, -RZ + 0.1], [0, 0, 2 * RZ - 0.2], 0.025, { seg: 6, color: YEL, mat: 4 });
    for (const z of [-RZ + 0.1, RZ - 0.1]) m.cyl([s * (HW + 0.2), 0, z], [0, 0.7, 0], 0.025, { seg: 6, color: YEL, mat: 4 });
  }

  // ======== objects
  for (const s of [-1, 1]) {
    const id = s < 0 ? 'roof_hatch_l' : 'roof_hatch_r', x = s * 4.6, z = -0.5;
    m.range(`obj:${id}`, { object: id, pivot: [x, 0.05, z] });
    m.box([x, 0.06, z], [0.45, 0.06, 0.4], { color: grime(hex('#5a5a5e'), 0.5, s), mat: 4, sub: 0.2 });
    m.box([x, 0.13, z], [0.38, 0.015, 0.33], { color: grime(hex('#6a6a6e'), 0.5, s + 1), mat: 4, sub: 0.2 });
    m.cyl([x - 0.25, 0.16, z + 0.25], [0.5, 0, 0], 0.02, { seg: 6, color: YEL, mat: 4 });
    for (const dx of [-0.3, 0.3]) m.cyl([x + dx, 0.12, z - 0.38], [0, 0, 0.1], 0.03, { seg: 6, color: DARKSTEEL, mat: 4 });
  }
  for (const s of [-1, 1]) {
    const id = s < 0 ? 'loose_pipe_l' : 'loose_pipe_r', x = s * 2.2, z = -0.75;
    m.range(`obj:${id}`, { object: id, pivot: [x, 0.1, z] });
    for (let k = 0; k < 5; k++) {
      const yy = 0.07 + (k < 3 ? 0 : 0.11), zz = z + (k < 3 ? (k - 1) * 0.12 : (k - 3.5) * 0.12);
      m.cyl([x - 1.1, yy, zz], [2.2, 0, 0], 0.055, { seg: 10, color: grime(hex('#7a7e84'), 0.4, k + s), mat: 4, sub: 0.6 });
    }
    for (const dx of [-0.7, 0.7]) m.torus([x + dx, 0.12, z], [1, 0, 0], 0.2, 0.012, { seg: 12, side: 4, color: YEL });
    for (const dx of [-0.9, 0.9]) m.box([x + dx, 0.03, z], [0.05, 0.03, 0.25], { color: vary(PLY, 0.2, 3, dx), sub: 0.2 });
  }
  {
    const x = 0, z = -0.85;
    m.range('obj:coupling_lever', { object: 'coupling_lever', pivot: [x, 0.1, z] });
    m.box([x, 0.08, z], [0.15, 0.08, 0.12], { color: DARKSTEEL, mat: 4, sub: 0.15 });
    m.cyl([x, 0.1, z], [0.25, 0.8, 0.05], 0.025, { seg: 6, color: RED, mat: 4 });
    m.box([x + 0.27, 0.92, z + 0.05], [0.04, 0.06, 0.04], { color: BLK, sub: 0.1 });
    m.cyl([x - 0.15, 0.12, z], [0.3, 0, 0], 0.04, { seg: 8, color: DARKSTEEL, mat: 4 });
  }

  // ======== the near scenery strip (life:scenery): cutting wall, catenary masts, signals, the next track.
  // render scrolls it right to left (emitter "scroll"); the strip is built for two wrap lengths.
  const WRAP = 96;
  m.range('life:scenery', { casts: false, pivot: [0, 0, -4.5] });
  {
    const YR = -4.25; // rail level below the roofs
    // the next track: ballast, sleepers, rails (long strips)
    m.quad([-24, YR, -2.4], [24 + WRAP + 20, 0, 0], [0, 0, -3.2], { color: vary(BALLAST, 0.25, 1.5, 3), sub: 2.0, maxSeg: 96 });
    for (const z of [-3.3, -4.75]) m.box([WRAP / 2, YR + 0.12, z], [WRAP / 2 + 24, 0.05, 0.035], { color: RAIL, mat: 4, sub: 6, maxSeg: 96 });
    // the cutting's retaining wall (z -8): panels, drains, a cable trough
    for (let x = -24; x < WRAP + 22; x += 4) {
      const k = Math.round(x / 4);
      const c = vary(scale(hex('#5a5a62'), 0.75 + hash3(k, 1, 1) * 0.35), 0.18, 0.8, k);
      m.quad([x + 0.03, YR, -7.6], [3.94, 0, 0], [0, 5.2, 0], { color: c, sub: 1.3 });
      if (hash3(k, 2, 2) < 0.35) m.quad([x + 0.6, YR + 0.9, -7.58], [2.4, 0, 0], [0, 1.6, 0], { color: [hex('#6a2a5a'), hex('#2a5a6a'), hex('#7a5a1a')][(hash3(k, 3, 3) * 3) | 0], sub: 0.8 });
    }
    m.box([WRAP / 2, YR + 5.25, -7.5], [WRAP / 2 + 24, 0.08, 0.25], { color: hex('#2a2a2e'), sub: 6, maxSeg: 96 });
    // bulkhead lamps on the wall every 8 m: sodium pools streaming past
    for (let x = -24; x < WRAP + 24; x += 8) {
      m.box([x, YR + 3.7, -7.5], [0.16, 0.1, 0.08], { color: scale(SODIUM, 0.6), mat: 5, sub: 0.2, seed: (x * 7) & 255 });
      m.box([x, YR + 3.82, -7.48], [0.2, 0.03, 0.1], { color: hex('#2a2a2e'), mat: 4, sub: 0.3 });
    }
    m.box([WRAP / 2, YR + 0.25, -6.9], [WRAP / 2 + 24, 0.2, 0.25], { color: hex('#24242a'), sub: 6, maxSeg: 96 });
    // catenary masts every 24 m: an H mast with a cantilever over our train and the next track
    for (let x = -12; x <= WRAP + 12; x += 24) {
      m.box([x, YR + 4.4, -6.3], [0.16, 4.4, 0.16], { color: grime(hex('#4a4c50'), 0.5, x), mat: 4, sub: 1.0, skip: ['ny'] });
      m.box([x, YR + 8.4, -3.2], [0.06, 0.06, 3.2], { color: hex('#4a4c50'), mat: 4, sub: 1.0 });
      m.cyl([x, YR + 8.4, -0.95], [0, -0.75, 0], 0.03, { seg: 4, color: hex('#8a8c90'), mat: 4, caps: false });
      m.box([x, YR + 7.7, -0.95], [0.04, 0.08, 0.04], { color: hex('#c8b090'), sub: 0.2 });
      // a sodium lamp on every mast, aimed at the wall
      m.box([x + 0.2, YR + 6.0, -6.6], [0.2, 0.08, 0.15], { color: SODIUM, mat: 5, sub: 0.2, seed: (x * 3) & 255 });
      m.box([x + 0.2, YR + 6.1, -6.45], [0.03, 0.03, 0.25], { color: hex('#4a4c50'), mat: 4, sub: 0.3 });
    }
    // the contact wire over our train (above the fighters, behind the fight plane) and the next track
    for (const [z, y] of [[-0.95, YR + 7.6], [-4.0, YR + 7.6]]) m.cyl([-24, y, z], [WRAP + 48, 0, 0], 0.012, { seg: 4, color: hex('#6a6c70'), mat: 4, caps: false, sub: 99 });
    // a signal gantry and two lineside cabinets per wrap
    for (const x of [30, 30 + WRAP]) {
      if (x > WRAP + 24) continue;
      for (const z of [-2.0, -6.6]) m.box([x, YR + 3.2, z], [0.1, 3.2, 0.1], { color: hex('#3a3c40'), mat: 4, sub: 1, skip: ['ny'] });
      m.box([x, YR + 6.3, -4.3], [0.12, 0.25, 2.4], { color: hex('#3a3c40'), mat: 4, sub: 1 });
      for (const [z, c] of [[-3.0, RED], [-5.0, hex('#4aff7a')]]) {
        m.box([x + 0.05, YR + 5.6, z], [0.12, 0.35, 0.2], { color: BLK, sub: 0.3 });
        m.box([x + 0.18, YR + 5.7, z], [0.01, 0.07, 0.07], { color: c, mat: 5, sub: 0.1, seed: (z * 9) & 255 });
      }
    }
    // billboards on posts over the cutting wall (high, behind): invented names, magenta and cyan
    for (const [x, word, c, u] of [[0, 'NIGHT RAIL', MAGENTA, CYAN], [48, 'AMPERLY', CYAN, MAGENTA], [WRAP, 'NIGHT RAIL', MAGENTA, CYAN]]) {
      const h = 0.8, w = textWidth(word) * h, y = YR + 7.15, z = -8.4;
      for (const dx of [-w / 2 + 0.3, w / 2 - 0.3]) m.box([x + dx, YR + 5.2 + 1.0, z - 0.2], [0.08, 1.0, 0.08], { color: hex('#2a2a2e'), mat: 4, sub: 1 });
      neonSign(m, word, x, y, z, h, c, { under: u, seed: (x * 5) & 255 });
    }
    for (const x of [12, 64, 12 + WRAP]) {
      if (x > WRAP + 22) continue;
      m.box([x, YR + 0.6, -6.5], [0.5, 0.6, 0.3], { color: grime(hex('#5a6a5a'), 0.5, x), mat: 4, sub: 0.4 });
    }
  }
  // ======== the far strip (life:skyline): pylons, embankment, the lit city; scrolls slower (parallax)
  const FWRAP = 150;
  m.range('life:skyline', { casts: false, far: true, pivot: [0, 0, -150] });
  {
    const YG = -2.0;
    const r = rng(6161);
    // embankment silhouette and the lit city, periodic with FWRAP
    const blocks = [];
    for (let x = -85; x < -85 + FWRAP;) {
      const w = 8 + r() * 16, h = 10 + Math.pow(r(), 1.5) * 34, z = -140 - r() * 40;
      blocks.push([x, w, h, z, (r() * 1e6) | 0]);
      x += w + 2 + r() * 6;
    }
    for (const rep of [0, FWRAP]) for (const [x0, w, h, z, sd] of blocks) {
      const x = x0 + rep;
      if (x > 235 - w) continue;
      m.box([x + w / 2, YG + h / 2, z], [w / 2, h / 2, 5], { color: scale(SIL, 0.9), sub: 9, skip: ['ny', 'nz'] });
      const rr = rng(sd);
      if (rr() < 0.5) m.box([x + w * 0.5, YG + h + 2.2, z], [w * 0.28, 2.2, 3.5], { color: scale(SIL, 0.8), sub: 9, skip: ['ny', 'nz'] });
      if (rr() < 0.35) m.cyl([x + w * 0.7, YG + h, z], [0, 6, 0], 0.15, { seg: 4, color: SIL, caps: false, sub: 99 });
      for (let i = 0; i < Math.floor(w / 2.6); i++) for (let j = 0; j < Math.floor(h / 3.2); j++) {
        if (rr() > 0.4) continue;
        const c = rr(), wc = c < 0.6 ? WIN : (c < 0.82 ? WIN2 : WINM);
        m.quad([x + 0.8 + i * 2.6, YG + j * 3.2 + 0.6, z + 5.02], [1.2, 0, 0], [0, 1.5, 0], { color: wc, mat: 2, sub: 4, seed: (rr() * 255) | 0 });
      }
      if (rr() < 0.35) m.box([x + w / 2, YG + h + 1.4, z + 5.2], [w * 0.32, 1.0, 0.1], { color: [MAGENTA, CYAN, VIOLET, SODIUM][(rr() * 4) | 0], mat: 5, sub: 6, seed: (rr() * 255) | 0 });
    }
    for (const rep of [0, FWRAP]) for (let x = -85; x < -85 + FWRAP; x += 50) {
      if (x + rep > 225) continue;
      const t = pylon(m, x + rep + 10, YG, -95, 24, SIL);
      void t;
    }
    // an elevated road beyond the cutting: deck, piers, a river of headlights and tail lights (twinkle)
    for (const rep of [0, FWRAP]) {
      const x0 = -85 + rep, x1 = Math.min(x0 + FWRAP, 232);
      m.box([(x0 + x1) / 2, YG + 6.2, -42], [(x1 - x0) / 2, 0.45, 4], { color: hex('#121218'), sub: 10, skip: ['ny', 'nz'] });
      for (let x = x0 + 6; x < x1; x += 22) m.box([x, YG + 3, -42], [0.9, 3, 0.9], { color: hex('#0e0e14'), sub: 10, skip: ['nz'] });
      for (let x = x0 + 1; x < x1 - 1; x += 1.7) {
        const k = Math.round(x * 3);
        if (hash3(k, 4, 4) < 0.45) continue;
        const tail = hash3(k, 5, 5) < 0.5;
        m.quad([x, YG + 6.75, -37.96], [0.5, 0, 0], [0, 0.2, 0], { color: tail ? RED : WHITE, mat: 2, sub: 2, seed: (k * 7) & 255 });
      }
      m.box([(x0 + x1) / 2, YG + 6.8, -38.05], [(x1 - x0) / 2, 0.1, 0.05], { color: hex('#2a2a32'), sub: 10 });
    }
    m.quad([-90, YG - 3, -60], [FWRAP * 2 + 20 > 320 ? 320 : FWRAP * 2 + 20, 0, 0], [0, 4.5, 0], { color: hex('#0a0a0e'), sub: 20 });
  }

  // ======== sky
  m.range('sky', { casts: false });
  m.dome(232, { seg: 36, rings: 10 });
  // bake-only: the cutting's other side toward the camera, so the roofs are not lit from below
  m.range('bake_enclosure', { bakeOnly: true });
  m.quad([24, -4.3, 5], [-48, 0, 0], [0, 5.5, 0], { color: scale(hex('#2a2a30'), 0.5), sub: 4 });

  return {
    area: 'night_freight', mesh: m,
    env: {
      sky: L('#4a3458', 0.32), ground: L('#0c0e12', 0.1), samples: 28, maxDist: 20, bounce: 1, emissive: 1.3,
      lights: [
        { kind: 'dir', dir: [-0.5, 0.35, -0.8], color: L('#36e0ff', 0.09) },
        { kind: 'dir', dir: [0.6, 0.45, -0.66], color: L('#ff5ac0', 0.06) },
        { kind: 'point', pos: [-0.55, -0.85, 1.6], color: RED, range: 2.5, power: 0.4 },
        { kind: 'point', pos: [0.55, -0.85, 1.6], color: RED, range: 2.5, power: 0.4 },
        { kind: 'spot', pos: [2.0, 5.0, 2.5], axis: [-0.3, -1, -0.45], color: L('#c4dcff', 1), range: 12, power: 9, cosIn: 0.8, cosOut: 0.55 },
        ...[-12, 12, 36, 60, 84, 108].map((x) => ({ kind: 'spot', pos: [x + 0.2, 1.65, -6.75], axis: [0, -0.55, -1], color: SODIUM, range: 9, power: 7, cosIn: 0.7, cosOut: 0.3 })),
        ...[0, 48, 96].map((x) => ({ kind: 'point', pos: [x, 3.3, -7.6], color: x === 48 ? CYAN : MAGENTA, range: 6, power: 1.6 })),
        ...Array.from({ length: 18 }, (_, i) => -24 + i * 8).map((x) => ({ kind: 'point', pos: [x, -4.25 + 3.45, -7.2], color: SODIUM, range: 4.5, power: 1.4, noShadow: true })),
      ],
    },
    moon: { dir: [0.15, 0.3, 0.94], size: 0.6, color: '#e8d8ff' },
    lights: [
      { kind: 'point', pos: [-0.55, -0.9, 1.5], hex: '#ff3a2a', use: 'halo' },
      { kind: 'point', pos: [0.55, -0.9, 1.5], hex: '#ff3a2a', use: 'halo' },
      { kind: 'smear', pos: [-3.0, 0, 0], hex: '#36e0ff', use: 'smear' },
      { kind: 'smear', pos: [3.4, 0, 0], hex: '#ff3fb4', use: 'smear' },
    ],
    life: [
      { id: 'scenery', emitter: 'scroll', pos: [0, -4.25, -4.5], params: { range: 'life:scenery', axis: [1, 0, 0], speed: -22, wrap: WRAP } },
      { id: 'catenary', emitter: 'flags', pos: [0, 3.35, -0.95], params: { wire: true, sparks: '#9ad8ff' } },
      { id: 'tunnel', emitter: 'lights', pos: [0, 2.5, 0], params: { dim: 0.6, lamps: '#ffa040', seconds: 3, period: 30 } },
      { id: 'signal_pass', emitter: 'lights', pos: [30, 1.4, -4.0], params: { range: 'life:scenery' } },
      { id: 'strand', emitter: 'strand', pos: [0, 3.35, -4.0], params: { along: 'wire', color: '#d8a0ff', pace: true } },
      { id: 'rain_streak', emitter: 'drips', pos: [0, 4, 0], params: { count: 60, spanX: 9, rain: true, slant: -0.6 } },
      { id: 'wheel_sparks', emitter: 'spray', pos: [0, -4.0, 1.0], params: { spanX: 8, sparks: true } },
      { id: 'horn', emitter: 'lights', pos: [-40, 0, 0], params: {} },
      { id: 'skyline', emitter: 'scroll', pos: [0, -2, -150], params: { range: 'life:skyline', axis: [1, 0, 0], speed: -2.2, wrap: FWRAP } },
    ],
  };
}

export function build() { return [containerRow(), nightFreight()]; }
