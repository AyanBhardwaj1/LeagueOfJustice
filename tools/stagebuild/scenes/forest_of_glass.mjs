// Forest of glass (Hollowglass, deep twilight): the Ringing Grove, and the roots 4 m below its glass crust.
// Follows docs/stages/forest_of_glass.md. Metres, area-local. Owner: stages.
// Cool key from the sky through the canopy, warm rim and glow from inside the trunks (material 7, glass).
import { Mesh, hex, mix, scale, vary, hash3, fbm, rng, rot } from '../geom.mjs';

// ---------------------------------------------------------------- palette
const MOSS = hex('#3a5a34'), MOSS_D = hex('#22361f'), SAND = hex('#4a5a58'), SAND_D = hex('#2a3634');
const CRUST = hex('#3a6a6a'), CRUST_D = hex('#1a3436');
const AMBER = hex('#ffae4a'), AMBER_D = hex('#b0601c'), TEAL = hex('#7fd8cc'), VIOLET = hex('#6a5aa8');
const FUNGUS = hex('#c8e8c0'), BARK = hex('#2a3030'), EARTH = hex('#2c2a24'), EARTH_D = hex('#1a1814');
const STRAND = hex('#ffe6a0'), FAR_TREE = hex('#141a26'), FURNACE = hex('#ff8a3a');

// glass trunk colour: amber deep inside rising to teal at the crown, a little violet in the middle
const trunkCol = (warm = 1) => (p, n, t) => {
  const a = mix(scale(AMBER, 0.55 * warm), scale(TEAL, 0.35), Math.min(1, t * 1.3));
  return mix(a, scale(VIOLET, 0.4), Math.max(0, 0.25 - Math.abs(t - 0.5)) * 1.2);
};
// rainbow caustics on the ground: a faint hue speckle on top of moss and sand
const hue = (h) => {
  const k = (n) => (n + h * 6) % 6;
  const f = (n) => 1 - Math.max(0, Math.min(1, Math.min(k(n), 4 - k(n))));
  return [f(5), f(3), f(1)];
};
const groundCol = (seed = 0, glow = 1) => (p, n, d) => {
  const m = fbm(p[0] * 0.35 + seed, 0, p[2] * 0.5, 3);
  let c = mix(scale(SAND, 0.8), scale(MOSS, 0.75), Math.max(0, Math.min(1, (m - 0.4) * 3)));
  c = mix(c, MOSS_D, Math.max(0, -(d || 0)) * 6);
  const cs = fbm(p[0] * 2.2, seed, p[2] * 2.2, 2), ch = fbm(p[0] * 0.7, 3, p[2] * 0.7, 2);
  const k = Math.max(0, cs - 0.64) * 1.4 * glow;
  return mix(c, mix(c, scale(hue(ch * 2.5), 0.35), 0.6), Math.min(1, k));
};

/** A glass tree: a bent, tapering trunk with root flares, two or three limbs, glass leaves near the crown. */
function tree(m, x, z, H, r0, seed, o = {}) {
  const q = rng(seed), lean = (q() - 0.5) * 0.25, bendZ = (q() - 0.5) * 0.15;
  const pts = [], rad = [];
  const N = Math.max(5, Math.round(H / 0.6));
  for (let k = 0; k <= N; k++) {
    const t = k / N, y = t * H;
    pts.push([x + lean * y * y / H + Math.sin(t * 3 + seed) * 0.08, y - 0.15, z + bendZ * y]);
    rad.push(r0 * (1 - t * 0.6) * (k === 0 ? 1.5 : k === 1 ? 1.15 : 1));
  }
  m.tube(pts, rad, { seg: o.seg || 10, mat: 7, color: trunkCol(o.warm ?? 1), seed: seed & 255 });
  // root flares into the ground
  if (o.roots !== false) for (let k = 0; k < 4; k++) {
    const a = k * 1.6 + q() * 0.8, L = r0 * (2.4 + q() * 1.4);
    m.tube([[x, 0.5 * r0, z], [x + Math.cos(a) * L * 0.5, 0.08, z + Math.sin(a) * L * 0.4], [x + Math.cos(a) * L, -0.05, z + Math.sin(a) * L * 0.7]],
      [r0 * 0.45, r0 * 0.28, r0 * 0.14], { seg: 6, color: (p) => mix(scale(BARK, 1.4), MOSS_D, fbm(p[0] * 3, p[1] * 3, p[2] * 3, 2)) });
  }
  // moss collar and fungus shelves at the foot (material 0 / dim 5)
  if (o.moss !== false) {
    m.cyl([x, 0, z], [0, 0.35 + q() * 0.3, 0], r0 * 1.12, { seg: 10, rad1: r0 * 1.02, caps: false, color: (p) => mix(MOSS_D, MOSS, fbm(p[0] * 3, p[1] * 4, p[2] * 3, 2)) });
    for (let k = 0; k < 3; k++) {
      const a = q() * 6.28, y = 0.3 + q() * 0.6, rr = 0.08 + q() * 0.08;
      m.cyl([x + Math.cos(a) * r0 * 0.95, y, z + Math.sin(a) * r0 * 0.95], [0, 0.025, 0], rr, { seg: 8, rad1: rr * 0.8, mat: 5, color: scale(FUNGUS, 0.09), seed: (seed + k * 40) & 255 });
    }
  }
  // limbs and leaves near the crown (mostly above the frame; their light still bakes the ground)
  if (o.limbs !== false) for (let k = 0; k < 3; k++) {
    const t = 0.55 + k * 0.15, b = pts[Math.round(t * N)], s = k & 1 ? 1 : -1, L = 1.2 + q() * 1.4;
    const tip = [b[0] + s * L, b[1] + 0.8 + q() * 0.8, b[2] + (q() - 0.5) * 1.2];
    m.tube([b, [(b[0] + tip[0]) / 2, b[1] + 0.25 + (tip[1] - b[1]) * 0.4, (b[2] + tip[2]) / 2], tip], [rad[Math.round(t * N)] * 0.55, rad[Math.round(t * N)] * 0.35, 0.03],
      { seg: 6, mat: 7, color: () => mix(scale(AMBER, 0.3), scale(TEAL, 0.4), 0.6), cap: true });
    for (let j = 0; j < (o.leaves ?? 9); j++) {
      const c = [tip[0] + (q() - 0.5) * 1.1, tip[1] - q() * 0.9, tip[2] + (q() - 0.5) * 0.9];
      leaf(m, c, 0.09 + q() * 0.05, q() * 6.28, (seed + j * 7) & 255, q() < 0.5 ? TEAL : VIOLET);
    }
  }
  return pts;
}
// a glass leaf: a small diamond, double-sided, swaying
function leaf(m, c, s, yaw, seed, col, sway = 160) {
  const r = rot(yaw, 0.4, 0.3), d = (v) => { const a = [r[0] * v[0] + r[1] * v[1] + r[2] * v[2], r[3] * v[0] + r[4] * v[1] + r[5] * v[2], r[6] * v[0] + r[7] * v[1] + r[8] * v[2]]; return [c[0] + a[0], c[1] + a[1], c[2] + a[2]]; };
  const P = [d([0, s, 0]), d([s * 0.55, 0, 0]), d([0, -s, 0]), d([-s * 0.55, 0, 0])];
  const n = [r[2], r[5], r[8]], nn = [-n[0], -n[1], -n[2]], cc = scale(col, 0.5);
  const a = P.map((p) => m.vert(p, n, cc, 7, seed, sway)), b = P.map((p) => m.vert(p, nn, cc, 7, seed, sway));
  m.tri(a[0], a[1], a[2]); m.tri(a[0], a[2], a[3]); m.tri(b[0], b[2], b[1]); m.tri(b[0], b[3], b[2]);
}

// ---------------------------------------------------------------- the Ringing Grove
function grove() {
  const m = new Mesh();
  const ZB = -2.3, ZF = 2.2;

  // ---- ground: glass sand and moss with caustics; the crust zone (|x| < 1.5) is the break
  m.range('ground_casts');
  const gdisp = (p) => (fbm(p[0] * 0.6, 0, p[2] * 0.6, 3) - 0.5) * 0.12 * Math.min(1, Math.max(0, (Math.abs(p[0]) - 1.6) / 1.5) + Math.max(0, -p[2] - 2.4) * 0.5);
  for (const [x0, x1] of [[-14, -1.5], [1.5, 14]]) m.grid([x0, 0, ZF + 1.5], [x1 - x0, 0, 0], [0, 0, ZB - ZF - 1.5], { disp: gdisp, color: groundCol(1), sub: 0.3 });
  m.grid([-1.5, 0, ZB], [3, 0, 0], [0, 0, -0.9], { disp: gdisp, color: groundCol(2), sub: 0.3 });
  m.grid([-1.5, 0, ZF + 1.5], [3, 0, 0], [0, 0, -1.5], { disp: gdisp, color: groundCol(3), sub: 0.3 });
  // the back of the grove: rolling moss with far ground under the trees, out to z -14
  m.range('ground_back', { casts: false });
  m.grid([-16, 0, ZB - 0.9], [32, 0, 0], [0, 0, -11], { disp: (p) => (fbm(p[0] * 0.25, 1, p[2] * 0.25, 3) - 0.45) * 0.8 * Math.min(1, (-p[2] - 3.2) / 4), color: groundCol(4, 0.4), sub: 0.6 });

  // crust plates: fused glass, faintly glowing seams; pieces for render's debris
  m.range('crust_intact', { show: 'intact' });
  {
    const r = rng(2024), zs = [ZB, -1.45, -0.6, 0.35, 1.25, ZF];
    let n = 0;
    for (let j = 0; j < zs.length - 1; j++) {
      for (let x = -1.5; x < 1.45;) {
        let w = 0.35 + r() * 0.45; if (x + w > 1.2) w = 1.5 - x;
        const cx = x + w / 2, cz = (zs[j] + zs[j + 1]) / 2 + (r() - 0.5) * 0.05, hx = w / 2 - 0.008, hz = (zs[j + 1] - zs[j]) / 2 - 0.008;
        const c = scale(mix(mix(SAND, CRUST, 0.45), CRUST_D, r() * 0.5), 0.75 + r() * 0.2);
        m.box([cx, -0.03, cz], [hx, 0.03, hz], { rot: rot((r() - 0.5) * 0.12, (r() - 0.5) * 0.03, (r() - 0.5) * 0.03), color: (p) => mix(c, scale(hue(fbm(p[0] * 2, 1, p[2] * 2, 2) * 2), 0.25), 0.1), mat: 6, sub: 0.25, skip: ['ny'] });
        m.piece([cx, -0.03, cz], [hx, 0.03, hz], c, 1 + Math.min(3, Math.floor((1.5 - Math.abs(cx)) / 0.4)), 0, (n++ * 29) & 255);
        x += w;
      }
    }
    m.quad([-1.5, -0.062, ZF], [3, 0, 0], [0, 0, ZB - ZF], { color: scale(AMBER, 0.035), mat: 5, sub: 0.5, seed: 9 }); // the glow under the seams
  }
  m.range('crust_broken', { show: 'broken' });
  {
    const r = rng(77);
    for (const s of [-1, 1]) for (let k = 0; k < 9; k++) {
      const z = ZB + (k + 0.5) * (ZF - ZB) / 9, w = 0.12 + r() * 0.22;
      m.box([s * (1.5 - w / 2), -0.03, z], [w / 2, 0.03, (ZF - ZB) / 18 - 0.01], { rot: rot(r() * 0.4, (r() - 0.5) * 0.3, s * (0.1 + r() * 0.4)), color: CRUST, mat: 6, sub: 0.25 });
    }
    for (const s of [-1, 1]) m.grid(s < 0 ? [-1.52, -4, ZF] : [1.52, -4, ZB], [0, 0, s < 0 ? ZB - ZF : ZF - ZB], [0, 3.96, 0], { disp: (p) => (fbm(p[1] * 2, p[2] * 2, s, 2) - 0.5) * 0.12, color: (p) => mix(EARTH_D, scale(AMBER_D, 0.3), Math.max(0, -p[1] - 2.5) * 0.4), sub: 0.4 });
    m.grid([-1.5, -4, ZB - 0.01], [3, 0, 0], [0, 3.96, 0], { disp: (p) => (fbm(p[0] * 2, p[1] * 2, 4, 2) - 0.5) * 0.12, color: EARTH_D, sub: 0.4 });
    m.quad([-1.5, -4, ZF], [3, 0, 0], [0, 0, ZB - ZF], { color: scale(AMBER, 0.12), mat: 5, sub: 0.6, seed: 31 }); // the roots glowing below
  }

  // ---- hero trunks: none directly behind the spawns; glowing trunks from ±3.4 out and behind 2 m
  m.range('trunks_casts');
  const T = [
    [-3.5, -2.9, 9, 0.32], [3.5, -3.0, 9, 0.3], [-5.0, -4.6, 10, 0.4], [5.2, -4.3, 10, 0.38],
    [-1.1, -6.5, 10, 0.34], [1.6, -7.8, 11, 0.42], [-8.2, -3.8, 11, 0.5], [8.4, -4.0, 11, 0.5],
    [-3.0, -9.5, 11, 0.45], [4.2, -10.5, 11, 0.45], [-6.5, -9.0, 11, 0.5], [7.5, -8.5, 11, 0.5],
  ];
  T.forEach(([x, z, H, r], k) => tree(m, x, z, H, r, 300 + k * 17, { warm: 1 - Math.max(0, -z - 4) * 0.06 }));
  // the fused walls at ±6: three trunks grown together into one mass of glass, plus a buttress of fused sand
  m.range('walls_casts');
  for (const s of [-1, 1]) {
    for (const [dx, dz, r] of [[0.3, -2.1, 0.4], [0.2, -1.2, 0.46], [0.35, -0.2, 0.52], [0.2, 0.8, 0.44], [0.45, 1.7, 0.4]]) tree(m, s * (6.0 + dx + r * 0.75), dz, 10, r, s > 0 ? 900 + dz * 10 : 800 + dz * 10, { limbs: false, roots: false, warm: 1.1, moss: false });
    // a mound of fused glass where the trunks grew together: rounded, glowing faintly amber
    m.grid([s * 5.95, 0, s < 0 ? 2.4 : -2.6], [0, 0, s < 0 ? -5 : 5], [s * 1.6, 0, 0], { disp: (p) => Math.max(0, Math.sin(Math.min(1, Math.abs(p[0] - s * 5.95) / 1.6) * Math.PI * 0.5)) * (0.9 + (fbm(p[2] * 0.9, 3, s, 2) - 0.5) * 0.6), color: (p) => mix(scale(AMBER_D, 0.35), scale(CRUST, 0.5), fbm(p[2] * 2, p[0] * 2, 5, 2)), mat: 7, sub: 0.25, seed: 60 });
  }

  // ---- the hanging curtain over the centre (the bell stump shatters it): leaves on threads from the canopy
  m.range('curtain', { casts: false });
  {
    const r = rng(515);
    for (let k = 0; k < 22; k++) {
      const x = -1.6 + k * 0.15 + (r() - 0.5) * 0.06, z = -1.0 + (r() - 0.5) * 0.4, y0 = 3.0 + r() * 0.9;
      m.cyl([x, y0, z], [0, 6 - y0, 0], 0.004, { seg: 3, caps: false, color: scale(TEAL, 0.2), sway: 120 });
      for (let j = 0; j < 4; j++) leaf(m, [x + (r() - 0.5) * 0.06, y0 + j * 0.22, z], 0.06 + r() * 0.03, r() * 6.28, (k * 5 + j) & 255, r() < 0.6 ? TEAL : VIOLET, 200);
    }
  }
  // ---- canopy: a glass roof of limbs and leaf clusters above the frame (casts no live shadow; bakes light)
  m.range('canopy', { casts: false });
  {
    const r = rng(616);
    for (let k = 0; k < 150; k++) leaf(m, [(r() - 0.5) * 22, 5.2 + r() * 3.5, -1 - r() * 9], 0.12 + r() * 0.08, r() * 6.28, k & 255, r() < 0.5 ? TEAL : VIOLET, 140);
  }
  // ---- far: trunks as simple glowing pillars, the treeline, Hollowglass's furnace chimneys
  m.range('far', { casts: false, far: true });
  {
    const r = rng(717);
    for (let k = 0; k < 60; k++) {
      const z = -16 - r() * 60, x = (r() - 0.5) * (30 + -z * 1.1), H = 10 + r() * 8, rr = 0.4 + r() * 0.5;
      if (Math.abs(x) < 4 && z > -22) continue;
      m.cyl([x, -0.3, z], [0, H, 0], rr, { seg: 6, rad1: rr * 0.7, caps: false, color: mix(FAR_TREE, scale(AMBER_D, 0.3), Math.exp(z / 25)), seed: k });
    }
    m.quad([-130, -0.2, -13.8], [260, 0, 0], [0, 0, -80], { color: scale(MOSS_D, 0.5), sub: 10 });
    const base = m.vertexCount, n = 40;
    for (let i = 0; i <= n; i++) {
      const x = -120 + (240 * i) / n, h = 13 + fbm(x * 0.05, 2, 0, 3) * 12;
      m.vert([x, -2, -90], [0, 0, 1], FAR_TREE, 0, 0, 0);
      m.vert([x, h, -90], [0, 0.3, 0.95], FAR_TREE, 0, 0, 0);
    }
    for (let i = 0; i < n; i++) { const a = base + i * 2; m.tri(a, a + 2, a + 3); m.tri(a, a + 3, a + 1); }
    for (const [x, z, h] of [[-38, -150, 30], [-30, -152, 36], [24, -160, 32], [52, -150, 26]]) {
      m.cyl([x, 0, z], [0, h, 0], 1.6, { seg: 8, rad1: 1.2, caps: false, color: hex('#0e1016') });
      m.cyl([x, h - 1, z], [0, 1, 0], 1.25, { seg: 8, caps: false, mat: 5, color: scale(FURNACE, 0.4), seed: (x * 3) & 255 });
    }
  }
  m.range('sky', { casts: false });
  m.dome(220, { seg: 32, rings: 9 });

  // ---- objects
  for (const s of [-1, 1]) {
    const id = s < 0 ? 'bent_sapling_l' : 'bent_sapling_r', x = s * 4.9, z = -0.6;
    m.range(`obj:${id}`, { object: id, pivot: [s * 5.4, 0, z] });
    // a young glass sapling bowed to the ground, tip pinned under a root
    const pts = [];
    for (let k = 0; k <= 14; k++) { const a = (k / 14) * Math.PI * 0.95; pts.push([s * (4.85 + Math.cos(a) * 0.6), -0.05 + Math.sin(a) * 1.45, z + Math.sin(a) * 0.08]); }
    m.tube(pts, pts.map((_, k) => 0.095 * (1 - k / 18)), { seg: 8, mat: 7, color: trunkCol(1.4), seed: 120, cap: true });
    const q = rng(s > 0 ? 41 : 14);
    for (let k = 4; k < 13; k++) leaf(m, [pts[k][0], pts[k][1] + 0.06, pts[k][2] + (q() - 0.5) * 0.16], 0.055, q() * 6.28, k * 11, k & 1 ? TEAL : VIOLET, 60);
    m.tube([[s * 4.5, 0.0, z - 0.14], [s * 4.25, 0.13, z], [s * 4.0, 0.0, z + 0.14]], [0.05, 0.055, 0.04], { seg: 6, color: scale(BARK, 1.4) }); // the root pinning the tip
  }
  for (const s of [-1, 1]) {
    const id = s < 0 ? 'shard_drift_l' : 'shard_drift_r', x = s * 2.4, z = -1.25;
    m.range(`obj:${id}`, { object: id, pivot: [x, 0, z] });
    const q = rng(s > 0 ? 66 : 99);
    m.grid([x - 0.6, 0, z + 0.42], [1.2, 0, 0], [0, 0, -0.84], { disp: (p) => Math.max(0, 1 - ((p[0] - x) / 0.55) ** 2 - ((p[2] - z) / 0.38) ** 2) * 0.16, color: (p) => mix(CRUST_D, scale(TEAL, 0.25), fbm(p[0] * 9, 1, p[2] * 9, 2)), mat: 6, sub: 0.12 });
    for (let k = 0; k < 40; k++) {
      const a = q() * 6.28, rr = Math.sqrt(q()) * 0.45, y = (0.18 - rr * 0.35) * (0.6 + q() * 0.4);
      leaf(m, [x + Math.cos(a) * rr, Math.max(0.02, y), z + Math.sin(a) * rr * 0.6], 0.07 + q() * 0.04, q() * 6.28, k * 3, q() < 0.5 ? TEAL : VIOLET, 0);
    }
  }
  {
    const x = 0, z = -1.35;
    m.range('obj:bell_stump', { object: 'bell_stump', pivot: [x, 0, z] });
    // a hollow glass stump with a broken, jagged rim: wall vertices pushed up and down around the top ring
    const seg = 18, H = 1.05, base = m.vertexCount, rows = 6;
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2, t = j / rows, jag = j === rows ? (hash3(i % seg, 4, 4) - 0.5) * 0.35 : 0;
      const rr = 0.5 - t * 0.08 + (j === 0 ? 0.06 : 0), y = t * H + jag;
      m.vert([x + Math.cos(a) * rr, y, z + Math.sin(a) * rr], [Math.cos(a), 0.1, Math.sin(a)], mix(scale(AMBER, 0.55), scale(TEAL, 0.3), t), 7, 200, 0);
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a0 = base + j * (seg + 1) + i, b0 = a0 + 1, c0 = a0 + seg + 1, d0 = c0 + 1; m.tri(a0, c0, d0); m.tri(a0, d0, b0); }
    m.cyl([x, H - 0.1, z], [0, -H + 0.15, 0], 0.36, { seg: 16, rad1: 0.4, caps: false, mat: 7, color: scale(AMBER, 0.8), seed: 201, sub: 0.3 });
    m.cyl([x, 0.0, z], [0, 0.22, 0], 0.6, { seg: 16, rad1: 0.53, caps: false, color: (p) => mix(MOSS_D, scale(MOSS, 0.6), fbm(p[0] * 5, p[1] * 5, p[2] * 5, 2)) });
  }
  return {
    area: 'grove', mesh: m,
    env: {
      sky: scale(hex('#6a6aa8'), 0.32), ground: scale(hex('#16241a'), 0.2), samples: 32, maxDist: 22, bounce: 1, emissive: 1.4,
      lights: [
        { kind: 'dir', dir: [-0.3, 0.85, 0.43], color: scale(hex('#bfeee6'), 0.35) },
        ...T.slice(0, 8).map(([x, z, , r]) => ({ kind: 'point', pos: [x, 1.6, z + r + 0.1], color: AMBER, range: 6, power: 2.2 * r / 0.35, noShadow: false })),
        { kind: 'point', pos: [-6.0, 1.4, 0], color: AMBER, range: 5, power: 2.5 },
        { kind: 'point', pos: [6.0, 1.4, 0], color: AMBER, range: 5, power: 2.5 },
        { kind: 'point', pos: [0, 0.6, -1.35], color: AMBER, range: 3, power: 0.8 },
      ],
    },
    moon: { dir: [0, -1, 0], size: 0.0, color: '#bfeee6' },
    lights: T.slice(0, 8).map(([x, z]) => ({ kind: 'point', pos: [x, 1.6, z], hex: '#ffae4a', use: 'halo' })),
    life: [
      { id: 'trunk_glow', emitter: 'glow', pos: [0, 4, -4], params: { material: 7, rise: 0.2 } },
      { id: 'leaves', emitter: 'sway', pos: [0, 6, -4], params: { ranges: ['canopy', 'curtain'] } },
      { id: 'leaf_chord', emitter: 'sway', pos: [0, 6, -4], params: { shiver: true } },
      { id: 'fungus_pulse', emitter: 'glow', pos: [0, 0.4, -3], params: { material: 5 } },
      { id: 'furnace_sparks', emitter: 'motes', pos: [0, 30, -150], params: { from: [[-38, 30], [-30, 36], [24, 32], [52, 26]], color: '#ff8a3a' } },
      { id: 'deer', emitter: 'path', pos: [-14, 0, -12], params: { to: [14, 0, -13], silhouette: 'deer' } },
      { id: 'pollen', emitter: 'motes', pos: [0, 1.5, 1.5], params: { spanX: 10, color: '#ffd890' } },
      { id: 'crust_cracks', emitter: 'cracks', pos: [0, 0, 0], params: { spanX: 1.5, color: '#ffae4a' } },
      { id: 'ko_ring', emitter: 'glow', pos: [0, 4, -4], params: { flash: true } },
      { id: 'crust_shatter', emitter: 'debris', pos: [0, 0, 0], params: { pieces: 'breakPieces', glass: true } },
    ],
  };
}

// ---------------------------------------------------------------- the roots
function roots() {
  const m = new Mesh();
  const ZB = -2.4, ZF = 3.4, TOP = 4.2;

  m.range('floor');
  m.grid([-6.6, 0, ZF + 1], [13.2, 0, 0], [0, 0, ZB - ZF - 1], { disp: (p) => (fbm(p[0] * 0.9, 0, p[2] * 0.9, 3) - 0.55) * 0.1, color: (p, n, d) => { const c = mix(scale(EARTH, 2.0), scale(MOSS, 0.7), fbm(p[0] * 0.6, 1, p[2] * 0.6, 2) * 0.7); return mix(c, scale(hue(fbm(p[0], 2, p[2], 2) * 2.5), 0.25), Math.min(0.5, Math.max(0, fbm(p[0] * 2.5, 3, p[2] * 2.5, 2) - 0.66) * 1.5)); }, sub: 0.3 });
  // still pools behind the fight
  m.range('pools', { casts: false });
  const pool = (cx, cz, rx, rz, seed) => {
    const n = 20, c = m.vert([cx, 0.012, cz], [0, 1, 0], hex('#0a1a1c'), 1, seed, 0), ring = [];
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, w = 1 + (hash3(i, seed, 2) - 0.5) * 0.25; ring.push(m.vert([cx + Math.cos(a) * rx * w, 0.012, cz + Math.sin(a) * rz * w], [0, 1, 0], hex('#0a1a1c'), 1, seed, 0)); }
    for (let i = 0; i < n; i++) m.tri(c, ring[(i + 1) % n], ring[i]);
  };
  pool(-1.7, -1.75, 1.0, 0.42, 3); pool(1.8, -1.8, 0.9, 0.38, 4);
  // rim stones of the pools
  m.range('floor');
  for (const [cx, cz, rx, rz, sd] of [[-1.7, -1.75, 1.0, 0.42, 3], [1.8, -1.8, 0.9, 0.38, 4]]) {
    const q = rng(sd);
    for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2 + q() * 0.2, r = 1.06 + q() * 0.08, sz = 0.04 + q() * 0.05; m.box([cx + Math.cos(a) * rx * r, sz * 0.5, cz + Math.sin(a) * rz * r], [sz * 1.3, sz * 0.6, sz], { rot: rot(q() * 3, 0, 0), color: mix(scale(EARTH, 2), scale(MOSS, 0.7), q()), sub: 0.3, skip: ['ny'] }); }
  }

  // ---- earth walls and the ceiling (the crust's underside with the hole above the middle)
  m.range('walls_casts');
  const earth = (p, n, d) => scale(mix(scale(EARTH, 2.2), scale(EARTH_D, 1.8), fbm(p[0] * 0.8, p[1] * 1.2, p[2] * 0.8, 3)), 0.9 + (d || 0) * 2);
  m.grid([-6.6, 0, ZB], [13.2, 0, 0], [0, TOP, 0], { disp: (p) => (fbm(p[0] * 0.7, p[1] * 0.9, 1, 3) - 0.5) * 0.35, color: earth, sub: 0.3 });
  for (const s of [-1, 1]) m.grid(s < 0 ? [-5.0, 0, ZF] : [5.0, 0, ZB], [0, 0, s < 0 ? ZB - ZF : ZF - ZB], [0, TOP, 0], { disp: (p) => (fbm(p[1] * 0.9, p[2] * 0.8, s, 3) - 0.5) * 0.3, color: earth, sub: 0.35 });
  m.range('ceiling', { casts: false });
  const ceil = (x0, x1, z0, z1) => m.grid([x0, TOP, z0], [x1 - x0, 0, 0], [0, 0, z1 - z0], { disp: (p) => -(fbm(p[0] * 0.8, 2, p[2] * 0.8, 3) - 0.4) * 0.3, color: earth, sub: 0.45 });
  ceil(-6.6, -1.5, ZB, ZF); ceil(1.5, 6.6, ZB, ZF); ceil(-1.5, 1.5, ZB, -1.3); ceil(-1.5, 1.5, 1.3, ZF);
  m.range('sky_hole', { casts: false });
  m.quad([-1.6, 9, -1.4], [3.2, 0, 0], [0, 0, 2.8], { color: [0.1, 0.1, 0.15], mat: 3, sub: 2 });
  m.range('bake_enclosure', { bakeOnly: true });
  m.quad([-6.6, 0, 9], [0, 0, -5.6], [0, TOP, 0], { color: scale(EARTH, 0.6), sub: 2 });
  m.quad([6.6, 0, ZF], [0, 0, 5.6], [0, TOP, 0], { color: scale(EARTH, 0.6), sub: 2 });
  m.quad([6.6, 0, 9], [-13.2, 0, 0], [0, TOP, 0], { color: scale(EARTH, 0.6), sub: 2 });
  m.quad([-6.6, TOP, ZF], [13.2, 0, 0], [0, 0, 5.6], { color: scale(EARTH, 0.6), sub: 2 });

  // ---- glass roots: arching down from the ceiling, crossing into columns behind the fight
  m.range('roots_casts');
  const rootCol = (warm) => (p, n, t) => mix(scale(AMBER, 0.6 * warm), scale(hex('#fff0c0'), 0.5), Math.max(0, 1 - Math.abs(t - 0.5) * 2) * 0.5);
  const arch = (xa, xb, zz, yTop, r, seed, warm = 1) => {
    const pts = [];
    for (let k = 0; k <= 12; k++) {
      const t = k / 12, x = xa + (xb - xa) * t, y = yTop - Math.sin(t * Math.PI) * (yTop - 0.6) * 0.9 - (1 - Math.sin(t * Math.PI)) * 0;
      pts.push([x + Math.sin(t * 7 + seed) * 0.08, Math.max(-0.1, k === 0 || k === 12 ? yTop + 0.2 : y + (Math.abs(t - 0.5) > 0.4 ? 0 : 0)), zz + Math.sin(t * 5 + seed) * 0.12]);
    }
    m.tube(pts, pts.map((_, k) => r * (0.8 + 0.4 * Math.abs(k / 12 - 0.5))), { seg: 8, mat: 7, color: rootCol(warm), seed: seed & 255 });
  };
  // columns: roots that come down to the floor and spread
  const column = (x, z, r, seed) => {
    const q = rng(seed);
    for (let k = 0; k < 3; k++) {
      const dx = (q() - 0.5) * 0.4, dz = (q() - 0.5) * 0.3;
      const pts = [[x + dx * 2, TOP + 0.2, z + dz], [x + dx, TOP * 0.6, z + dz * 0.5], [x - dx * 0.5, TOP * 0.25, z], [x - dx * 2.5, -0.05, z + dz * 2]];
      m.tube(pts, [r * 0.8, r * 0.6, r * 0.65, r * 0.9], { seg: 8, mat: 7, color: rootCol(1.1), seed: (seed + k) & 255 });
    }
  };
  for (const s of [-1, 1]) { column(s * 2.9, -1.9, 0.14, s > 0 ? 50 : 60); column(s * 5.6, -0.6, 0.18, s > 0 ? 70 : 80); }
  arch(-6.0, -1.2, -2.15, TOP, 0.09, 11); arch(1.2, 6.0, -2.15, TOP, 0.09, 12);
  arch(-3.6, 1.8, -2.25, TOP, 0.07, 13, 0.8); arch(-1.8, 3.8, -2.3, TOP, 0.07, 14, 0.8);
  // fungus shelves on the back wall, dim glow
  {
    const q = rng(919);
    for (let k = 0; k < 12; k++) {
      const x = (q() - 0.5) * 11, y = 0.3 + q() * 1.4, rr = 0.06 + q() * 0.08;
      if (Math.abs(x) < 1.6) continue;
      // a half-disc bracket fungus pressed into the wall
      const n = 8, c = m.vert([x, y, ZB - 0.15], [0, 1, 0], scale(FUNGUS, 0.06), 5, k * 13, 0), ring = [];
      for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI; ring.push(m.vert([x + Math.cos(a) * rr, y + 0.01, ZB - 0.15 + Math.sin(a) * (rr + 0.18)], [0, 1, 0], scale(FUNGUS, 0.06), 5, k * 13, 0)); }
      for (let i = 0; i < n; i++) m.tri(c, ring[i + 1], ring[i]);
    }
  }
  // the strand: a thread of white-gold light winding through the roots behind the fight
  m.range('life:strand', { casts: false, pivot: [0, 3.0, -2.0] });
  {
    const pts = [];
    for (let k = 0; k <= 48; k++) { const t = k / 48; pts.push([-5 + t * 10, 3.0 + Math.sin(t * 9) * 0.35 + Math.sin(t * 23) * 0.1, -2.0 + Math.sin(t * 13) * 0.08]); }
    m.tube(pts, 0.008, { seg: 4, mat: 5, color: scale(STRAND, 0.2), seed: 77 });
  }

  // ---- objects
  for (const s of [-1, 1]) {
    const id = s < 0 ? 'root_loop_l' : 'root_loop_r', x = s * 4.2, z = -0.5;
    m.range(`obj:${id}`, { object: id, pivot: [x, TOP, z] });
    const pts = [];
    for (let k = 0; k <= 16; k++) { const a = (k / 16) * Math.PI * 2; pts.push([x + Math.sin(a) * 0.32 * (k > 8 ? 1.1 : 1), TOP + 0.1 - (1 - Math.cos(a)) * 1.0 - (k > 6 && k < 10 ? 0.05 : 0), z + Math.sin(a * 0.5) * 0.08]); }
    m.tube(pts, 0.06, { seg: 8, mat: 7, color: rootCol(1.2), seed: 90, sway: (p) => Math.round(Math.min(1, (TOP - p[1]) / 2) * 200) });
  }
  {
    const x = 0, z = -1.1;
    m.range('obj:puffball', { object: 'puffball', pivot: [x, 0, z] });
    m.cyl([x, 0, z], [0, 0.3, 0], 0.16, { seg: 10, rad1: 0.2, caps: false, color: scale(FUNGUS, 0.6) });
    // the cap: a squashed sphere from rings (pale, with glowing spots)
    const rings = 7, seg = 18, R = 0.6, H = 0.55, cy = 0.28, base = m.vertexCount;
    for (let j = 0; j <= rings; j++) {
      const ph = (j / rings) * Math.PI;
      for (let i = 0; i <= seg; i++) {
        const th = (i / seg) * Math.PI * 2, n = [Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th)];
        const p = [x + n[0] * R, cy + H / 2 + n[1] * H / 2 * (n[1] < 0 ? 0.5 : 1), z + n[2] * R];
        m.vert(p, n, scale(mix(FUNGUS, hex('#b8d8a8'), j / rings), 0.8), 0, (i * 7 + j) & 255, 0);
      }
    }
    for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) {
      const a = base + j * (seg + 1) + i, b = a + 1, c = a + seg + 1, d = c + 1;
      m.tri(a, b, d); m.tri(a, d, c);
    }
  }

  return {
    area: 'roots', mesh: m,
    env: {
      sky: scale(hex('#9fe0d8'), 0.5), ground: scale(hex('#14201a'), 0.1), samples: 32, maxDist: 14, bounce: 1, emissive: 1.6,
      floor: scale(hex('#20302a'), 0.03),
      lights: [
        { kind: 'spot', pos: [0, 8.5, 0], axis: [0, -1, -0.05], color: hex('#9fe0d8'), range: 13, power: 50, cosIn: 0.96, cosOut: 0.84 },
        ...[[-2.9, -1.9], [2.9, -1.9], [-5.6, -0.6], [5.6, -0.6]].map(([x, z]) => ({ kind: 'point', pos: [x, 1.4, z + 0.3], color: AMBER, range: 6, power: 2.4 })),
        { kind: 'point', pos: [0, 3.0, -1.85], color: STRAND, range: 5, power: 0.8 },
      ],
    },
    moon: { dir: [0, -1, 0], size: 0.0, color: '#9fe0d8' },
    lights: [
      { kind: 'spot', pos: [0, 8.5, 0], dir: [0, -1, -0.05], hex: '#9fe0d8', use: 'shaft+key' },
      ...[[-2.9, -1.9], [2.9, -1.9]].map(([x, z]) => ({ kind: 'point', pos: [x, 1.4, z], hex: '#ffc070', use: 'halo+rim' })),
    ],
    life: [
      { id: 'root_glow', emitter: 'glow', pos: [0, 2, -2], params: { material: 7, pulse: 1.1 } },
      { id: 'strand', emitter: 'strand', pos: [0, 3.0, -2.0], params: { range: 'life:strand' } },
      { id: 'pools', emitter: 'ripples', pos: [0, 0.02, -1.85], params: { at: [[-1.6, -1.85], [1.6, -1.85]] } },
      { id: 'spores', emitter: 'motes', pos: [0, 1.2, 0], params: { spanX: 9, color: '#d8ffb0' } },
      { id: 'shard_drips', emitter: 'drips', pos: [0, TOP, 0], params: { spanX: 1.4, glass: true } },
    ],
  };
}

export function build() { return [grove(), roots()]; }
