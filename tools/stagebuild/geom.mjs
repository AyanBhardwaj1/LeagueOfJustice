// Stage geometry builder (owner: stages). Builds triangle meshes in metres, area-local, grouped in named ranges.
// Every primitive subdivides its faces to about `sub` metres so vertex-baked light holds detail.
// Deterministic: no Math.random anywhere, so the same scene script always writes the same files.

export function srgbToLinear(c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
export function linearToSrgb(c) { return c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055; }
export function hex(h) {
  const s = h.replace('#', '');
  return [0, 2, 4].map((i) => srgbToLinear(parseInt(s.slice(i, i + 2), 16) / 255));
}
export function toHex(c) {
  return '#' + c.map((v) => Math.round(Math.min(1, Math.max(0, linearToSrgb(v))) * 255).toString(16).padStart(2, '0')).join('');
}
export function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
export function scale(c, k) { return [c[0] * k, c[1] * k, c[2] * k]; }

export function hash3(x, y, z) {
  let h = Math.imul((x * 73856093) | 0, 0x9e3779b1) ^ Math.imul((y * 19349663) | 0, 0x85ebca6b) ^ Math.imul((z * 83492791) | 0, 0xc2b2ae35);
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
export function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const s = (t) => t * t * (3 - 2 * t);
  const u = s(x - xi), v = s(y - yi), w = s(z - zi);
  const L = (a, b, t) => a + (b - a) * t;
  const h = (i, j, k) => hash3(xi + i, yi + j, zi + k);
  return L(L(L(h(0, 0, 0), h(1, 0, 0), u), L(h(0, 1, 0), h(1, 1, 0), u), v),
           L(L(h(0, 0, 1), h(1, 0, 1), u), L(h(0, 1, 1), h(1, 1, 1), u), v), w);
}
export function fbm(x, y, z, oct = 3) {
  let a = 0, f = 1, s = 0.5, n = 0;
  for (let i = 0; i < oct; i++) { a += noise3(x * f, y * f, z * f) * s; n += s; f *= 2.03; s *= 0.5; }
  return a / n;
}
export function rng(seed) {
  let s = (seed | 0) || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
}

/** 3x3 rotation (row-major) R = Ry(yaw) * Rx(pitch) * Rz(roll), radians. */
export function rot(yaw = 0, pitch = 0, roll = 0) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
  return [
    cy * cr + sy * sp * sr, -cy * sr + sy * sp * cr, sy * cp,
    cp * sr, cp * cr, -sp,
    -sy * cr + cy * sp * sr, sy * sr + cy * sp * cr, cy * cp,
  ];
}
const I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
export function mulv(m, v) { return [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]]; }
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export function norm(v) { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
export function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
const colAt = (o, p, n, t) => (typeof o.color === 'function' ? o.color(p, n, t) : (o.color || [0.5, 0.5, 0.5]));
const swayAt = (o, p) => (typeof o.sway === 'function' ? o.sway(p) : (o.sway || 0));

/**
 * A mesh: shared vertex arrays plus one triangle list per range, in insertion order.
 * Vertex colour is linear albedo; mat = material id; seed 0..255; sway 0..255.
 */
export class Mesh {
  constructor() {
    this.P = []; this.N = []; this.C = []; this.M = []; this.S = []; this.W = [];
    this.ranges = new Map();
    this.cur = null;
    this.pieces = [];
  }
  get vertexCount() { return this.P.length / 3; }
  get triangles() { let n = 0; for (const r of this.ranges.values()) n += r.tris.length / 3; return n; }
  range(name, opt = {}) {
    if (!this.ranges.has(name)) {
      this.ranges.set(name, { name, tris: [], casts: opt.casts !== false, show: opt.show || 'always', side: opt.side || 0, object: opt.object, pivot: opt.pivot, bakeOnly: !!opt.bakeOnly, far: !!opt.far });
    }
    this.cur = this.ranges.get(name);
    return this;
  }
  vert(p, n, c, mat, seed = 0, sway = 0) {
    this.P.push(p[0], p[1], p[2]); this.N.push(n[0], n[1], n[2]); this.C.push(c[0], c[1], c[2]);
    this.M.push(mat); this.S.push(seed & 255); this.W.push(Math.max(0, Math.min(255, sway | 0)));
    return this.vertexCount - 1;
  }
  tri(a, b, c) { this.cur.tris.push(a, b, c); }

  /** Subdivided parallelogram from corner o0 along edges u, v; normal = u x v. */
  quad(o0, u, v, o = {}) {
    const n = norm(cross(u, v));
    const lu = Math.hypot(...u), lv = Math.hypot(...v);
    const sub = o.sub || 0.5, cap = o.maxSeg || 96;
    const nu = Math.max(1, Math.min(cap, Math.ceil(lu / sub - 1e-6))), nv = Math.max(1, Math.min(cap, Math.ceil(lv / sub - 1e-6)));
    const base = this.vertexCount;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const a = i / nu, b = j / nv;
      const p = [o0[0] + u[0] * a + v[0] * b, o0[1] + u[1] * a + v[1] * b, o0[2] + u[2] * a + v[2] * b];
      this.vert(p, n, colAt(o, p, n), o.mat || 0, o.seed || 0, swayAt(o, p));
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
      this.tri(a, b, d); this.tri(a, d, c);
    }
    return this;
  }

  /**
   * Displaced grid: like quad (corner o0, edges u, v, normal u x v) but every vertex moves along the normal by
   * o.disp(p) metres, and normals come from the displaced neighbours. For rock faces, rubble floors, roofs.
   * o.color(p, n, d) gets the displaced point, its normal and the displacement.
   */
  grid(o0, u, v, o = {}) {
    const n0 = norm(cross(u, v));
    const lu = Math.hypot(...u), lv = Math.hypot(...v);
    const sub = o.sub || 0.4, cap = o.maxSeg || 128;
    const nu = Math.max(1, Math.min(cap, Math.ceil(lu / sub - 1e-6))), nv = Math.max(1, Math.min(cap, Math.ceil(lv / sub - 1e-6)));
    const at = (a, b) => {
      const p = [o0[0] + u[0] * a + v[0] * b, o0[1] + u[1] * a + v[1] * b, o0[2] + u[2] * a + v[2] * b];
      const d = o.disp ? o.disp(p) : 0;
      return [p[0] + n0[0] * d, p[1] + n0[1] * d, p[2] + n0[2] * d, d];
    };
    const base = this.vertexCount, ea = 0.5 / nu, eb = 0.5 / nv;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const a = i / nu, b = j / nv, p = at(a, b);
      const pa = at(a + ea, b), ma = at(a - ea, b), pb = at(a, b + eb), mb = at(a, b - eb);
      let n = norm(cross([pa[0] - ma[0], pa[1] - ma[1], pa[2] - ma[2]], [pb[0] - mb[0], pb[1] - mb[1], pb[2] - mb[2]]));
      if (n[0] * n0[0] + n[1] * n0[1] + n[2] * n0[2] < 0) n = [-n[0], -n[1], -n[2]];
      const q = [p[0], p[1], p[2]];
      this.vert(q, n, colAt(o, q, n, p[3]), o.mat || 0, o.seed || 0, swayAt(o, q));
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
      this.tri(a, b, d); this.tri(a, d, c);
    }
    return this;
  }

  /** Box centred at c, half extents h, optional rotation o.rot (3x3). o.skip: faces to leave out ('px','nx','py','ny','pz','nz'). */
  box(c, h, o = {}) {
    const r = o.rot || I3, skip = o.skip || [];
    const faces = [
      ['px', [1, 0, 0], [0, 0, -1], [0, 1, 0]], ['nx', [-1, 0, 0], [0, 0, 1], [0, 1, 0]],
      ['py', [0, 1, 0], [1, 0, 0], [0, 0, -1]], ['ny', [0, -1, 0], [1, 0, 0], [0, 0, 1]],
      ['pz', [0, 0, 1], [1, 0, 0], [0, 1, 0]], ['nz', [0, 0, -1], [-1, 0, 0], [0, 1, 0]],
    ];
    for (const [name, n, u, v] of faces) {
      if (skip.includes(name)) continue;
      const fc = [n[0] * h[0], n[1] * h[1], n[2] * h[2]];
      const uu = [u[0] * h[0] * 2, u[1] * h[1] * 2, u[2] * h[2] * 2];
      const vv = [v[0] * h[0] * 2, v[1] * h[1] * 2, v[2] * h[2] * 2];
      const o0 = mulv(r, [fc[0] - uu[0] / 2 - vv[0] / 2, fc[1] - uu[1] / 2 - vv[1] / 2, fc[2] - uu[2] / 2 - vv[2] / 2]);
      this.quad([o0[0] + c[0], o0[1] + c[1], o0[2] + c[2]], mulv(r, uu), mulv(r, vv), o);
    }
    return this;
  }

  /** Cylinder (or cone with o.rad1) from point a along axis; seg sides; caps unless o.caps === false. */
  cyl(a, axis, rad, o = {}) {
    const seg = o.seg || 10, len = Math.hypot(...axis), w = norm(axis);
    const t = Math.abs(w[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const u = norm(cross(t, w)), v = cross(w, u);
    const nl = Math.max(1, Math.ceil(len / (o.sub || 0.5)));
    const r1 = o.rad1 !== undefined ? o.rad1 : rad;
    const dirAt = (ang) => [u[0] * Math.cos(ang) + v[0] * Math.sin(ang), u[1] * Math.cos(ang) + v[1] * Math.sin(ang), u[2] * Math.cos(ang) + v[2] * Math.sin(ang)];
    const base = this.vertexCount;
    for (let j = 0; j <= nl; j++) {
      const f = j / nl, rr = rad + (r1 - rad) * f;
      for (let i = 0; i <= seg; i++) {
        const dn = dirAt((i / seg) * Math.PI * 2);
        const p = [a[0] + axis[0] * f + dn[0] * rr, a[1] + axis[1] * f + dn[1] * rr, a[2] + axis[2] * f + dn[2] * rr];
        this.vert(p, dn, colAt(o, p, dn), o.mat || 0, o.seed || 0, swayAt(o, p));
      }
    }
    for (let j = 0; j < nl; j++) for (let i = 0; i < seg; i++) {
      const p0 = base + j * (seg + 1) + i, p1 = p0 + 1, p2 = p0 + seg + 1, p3 = p2 + 1;
      this.tri(p0, p3, p2); this.tri(p0, p1, p3);
    }
    if (o.caps !== false) {
      for (const [f, s] of [[0, -1], [1, 1]]) {
        const rr = f ? r1 : rad;
        const cc = [a[0] + axis[0] * f, a[1] + axis[1] * f, a[2] + axis[2] * f];
        const n = [w[0] * s, w[1] * s, w[2] * s];
        const ci = this.vert(cc, n, colAt(o, cc, n), o.mat || 0, o.seed || 0, swayAt(o, cc));
        const ring = [];
        for (let i = 0; i < seg; i++) {
          const d = dirAt((i / seg) * Math.PI * 2);
          const p = [cc[0] + d[0] * rr, cc[1] + d[1] * rr, cc[2] + d[2] * rr];
          ring.push(this.vert(p, n, colAt(o, p, n), o.mat || 0, o.seed || 0, swayAt(o, p)));
        }
        for (let i = 0; i < seg; i++) {
          const a0 = ring[i], a1 = ring[(i + 1) % seg];
          if (s > 0) this.tri(ci, a0, a1); else this.tri(ci, a1, a0);
        }
      }
    }
    return this;
  }

  /**
   * Tube along a polyline: pts [[x,y,z]...], radius per point (number or array). Rings follow the path with
   * parallel transport, so bent trunks, roots and cables do not twist. o.color(p, n, t) gets t = 0..1 along
   * the path. o.cap: close the far end with a cone tip (true) or flat ('flat'). Faces point outward.
   */
  tube(pts, radii, o = {}) {
    const seg = o.seg || 8, n = pts.length;
    const R = (k) => (Array.isArray(radii) ? radii[k] : radii);
    const tang = (k) => norm(k === 0 ? sub3(pts[1], pts[0]) : k === n - 1 ? sub3(pts[n - 1], pts[n - 2]) : sub3(pts[k + 1], pts[k - 1]));
    let w = tang(0);
    const t0 = Math.abs(w[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let u = norm(cross(t0, w));
    const lens = [0];
    for (let k = 1; k < n; k++) lens.push(lens[k - 1] + Math.hypot(...sub3(pts[k], pts[k - 1])));
    const total = lens[n - 1] || 1, base = this.vertexCount;
    for (let k = 0; k < n; k++) {
      const wk = tang(k);
      u = norm(sub3(u, scale(wk, u[0] * wk[0] + u[1] * wk[1] + u[2] * wk[2])));
      const v = cross(wk, u), rr = R(k), t = lens[k] / total;
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * Math.PI * 2;
        const dn = [u[0] * Math.cos(a) + v[0] * Math.sin(a), u[1] * Math.cos(a) + v[1] * Math.sin(a), u[2] * Math.cos(a) + v[2] * Math.sin(a)];
        const q = [pts[k][0] + dn[0] * rr, pts[k][1] + dn[1] * rr, pts[k][2] + dn[2] * rr];
        this.vert(q, dn, colAt(o, q, dn, t), o.mat || 0, o.seed || 0, swayAt(o, q));
      }
      w = wk;
    }
    for (let k = 0; k < n - 1; k++) for (let i = 0; i < seg; i++) {
      const p0 = base + k * (seg + 1) + i, p1 = p0 + 1, p2 = p0 + seg + 1, p3 = p2 + 1;
      this.tri(p0, p3, p2); this.tri(p0, p1, p3);
    }
    if (o.cap) {
      const last = base + (n - 1) * (seg + 1), e = pts[n - 1];
      const tip = o.cap === 'flat' ? e : [e[0] + w[0] * R(n - 1) * 1.5, e[1] + w[1] * R(n - 1) * 1.5, e[2] + w[2] * R(n - 1) * 1.5];
      const ci = this.vert(tip, w, colAt(o, tip, w, 1), o.mat || 0, o.seed || 0, swayAt(o, tip));
      for (let i = 0; i < seg; i++) this.tri(ci, last + i, last + i + 1);
    }
    return this;
  }

  /** Torus around unit axis: major radius R, minor r. o.color may take (p, n, t) with t = 0..1 around the ring. */
  torus(c, axis, R, r, o = {}) {
    const seg = o.seg || 16, side = o.side || 6, w = norm(axis);
    const t = Math.abs(w[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const u = norm(cross(t, w)), v = cross(w, u);
    const base = this.vertexCount;
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      const d = [u[0] * Math.cos(a) + v[0] * Math.sin(a), u[1] * Math.cos(a) + v[1] * Math.sin(a), u[2] * Math.cos(a) + v[2] * Math.sin(a)];
      for (let j = 0; j <= side; j++) {
        const b = (j / side) * Math.PI * 2;
        const n = [d[0] * Math.cos(b) + w[0] * Math.sin(b), d[1] * Math.cos(b) + w[1] * Math.sin(b), d[2] * Math.cos(b) + w[2] * Math.sin(b)];
        const p = [c[0] + d[0] * R + n[0] * r, c[1] + d[1] * R + n[1] * r, c[2] + d[2] * R + n[2] * r];
        this.vert(p, n, colAt(o, p, n, i / seg), o.mat || 0, o.seed || 0, swayAt(o, p));
      }
    }
    for (let i = 0; i < seg; i++) for (let j = 0; j < side; j++) {
      const a = base + i * (side + 1) + j, b = a + side + 1;
      this.tri(a, b, b + 1); this.tri(a, b + 1, a + 1);
    }
    return this;
  }

  /** Sky (material 3): a dome around (cx, cy, cz), radius R, normals inward. Covers every direction above -8 degrees. */
  dome(R, o = {}) {
    const seg = o.seg || 32, rings = o.rings || 8;
    const base = this.vertexCount;
    for (let j = 0; j <= rings; j++) {
      const el = -0.14 + (j / rings) * (Math.PI / 2 + 0.14);
      for (let i = 0; i <= seg; i++) {
        const az = (i / seg) * Math.PI * 2;
        const d = [Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)];
        this.vert([d[0] * R + (o.cx || 0), d[1] * R + (o.cy || 0), d[2] * R + (o.cz || 0)], [-d[0], -d[1], -d[2]], [0.1, 0.1, 0.15], 3, 0, 0);
      }
    }
    for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) {
      const a = base + j * (seg + 1) + i, b = a + seg + 1;
      this.tri(a, b + 1, b); this.tri(a, a + 1, b + 1);
    }
    return this;
  }

  /** Record a break piece (a debris box for render) in metres. */
  piece(c, h, albedo, crack, side = 0, seed = 0) {
    this.pieces.push({ box: [c[0], c[1], c[2], h[0], h[1], h[2]].map((x) => Math.round(x * 1000) / 1000), albedo: toHex(albedo), crack, side, seed: seed & 255 });
  }
}

/** Colour with deterministic large-scale variation: base * (1 ± k), fbm at `freq` per metre. */
export function vary(base, k = 0.12, freq = 1.7, seed = 0) {
  return (p) => {
    const f = fbm(p[0] * freq + seed * 7.1, p[1] * freq + seed * 3.3, p[2] * freq + seed * 1.9) - 0.5;
    return scale(base, Math.max(0, 1 + f * 2 * k));
  };
}
