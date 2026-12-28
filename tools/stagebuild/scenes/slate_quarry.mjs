// Slate quarry (Cairnmoor, dusk, storm): Arrieta's Terrace, and the old miners' gallery 5.2 m below it.
// Follows docs/stages/slate_quarry.md. Metres, area-local. Owner: stages.
import { Mesh, hex, mix, scale, vary, hash3, fbm, rng, rot } from '../geom.mjs';

// ---------------------------------------------------------------- palette
const SLATE = hex('#2a2f36'), SLATE_D = hex('#1a1e24'), SLATE_L = hex('#4a525c'), SLATE_B = hex('#343c48');
const WETFLOOR = hex('#30353d'), GAP = hex('#0c0e11');
const HEATHER = hex('#3a3428'), MOSS = hex('#2c3a26');
const RUST = hex('#8a4422'), IRON = hex('#2c2a28'), TIMBER = hex('#5a4630'), TIMBER_D = hex('#3a2c1e'), PALLET = hex('#6a5438');
const YELLOW = hex('#b8902a'), TUNG = hex('#ffcf8a'), CARBIDE = hex('#ffb060'), STRAND = hex('#163440');
const SIL = hex('#0c1016'), WIN = hex('#ffd08a'), RIDGE = hex('#141a22'), WATER = hex('#0a1418');

const rustOn = (base, k = 0.4, f = 1.5, seed = 0) => (p) => {
  const n = fbm(p[0] * f + seed, p[1] * f * 2, p[2] * f - seed, 3);
  return mix(base, RUST, Math.max(0, Math.min(1, (n - 0.55) * 4)) * k);
};
// slate strata: bands tilted about 8 degrees, wet sheen darker low down
const strata = (seed = 0, lift = 0) => (p, n, d) => {
  const band = fbm(p[0] * 0.05 + seed, (p[1] + p[0] * 0.14) * 1.7, p[2] * 0.3, 2);
  const c = mix(SLATE_D, mix(SLATE, SLATE_B, fbm(p[0] * 0.7, p[1] * 0.9, seed, 2)), band);
  return scale(c, 0.85 + (d || 0) * 1.2 + lift);
};
// quarry face: stepped strata ledges (tilted), big blocky relief, small grain; tops of ledges catch the light
const faceDisp = (seed = 0) => (p) => {
  const s = (p[1] + p[0] * 0.14) * 1.25 + seed;
  const step = (s - Math.floor(s));
  const block = fbm(p[0] * 0.32 + seed, p[1] * 0.5, seed, 3);
  return (block - 0.5) * 0.45 + step * 0.16 + (fbm(p[0] * 2.6, p[1] * 3.1, seed, 2) - 0.5) * 0.06;
};
const faceCol = (seed = 0) => (p, n, d) => {
  const band = fbm(p[0] * 0.05 + seed, (p[1] + p[0] * 0.14) * 1.25, seed, 2);
  let c = mix(SLATE_D, mix(SLATE, SLATE_B, fbm(p[0] * 0.6, p[1] * 0.8, seed, 2)), 0.35 + band * 0.65);
  const up = Math.max(0, n[1]);
  c = mix(c, SLATE_L, Math.min(1, up * 1.6) * 0.45);
  return scale(c, 0.8 + (d || 0) * 0.5);
};
const rockDisp = (amp, f = 1.2, seed = 0) => (p) => (fbm(p[0] * f + seed, p[1] * f * 1.6, p[2] * f, 3) - 0.5) * amp + Math.sin((p[1] + p[0] * 0.14) * 7) * amp * 0.12;

// ---------------------------------------------------------------- terrace
function terrace() {
  const m = new Mesh();

  // ---- floor: wet slate slabs in rows, the undercut zone (|x| < 1.5) separate as break pieces
  const slabRow = (z0, z1, row, x0, x1, inZone) => {
    const r = rng(1000 + row * 31 + Math.round(x0 * 10));
    for (let x = x0; x < x1 - 0.05;) {
      let w = 0.6 + r() * 0.8;
      if (x + w > x1 - 0.3) w = x1 - x;
      const c = vary(scale(mix(WETFLOOR, SLATE_L, r() * 0.35), 0.8 + r() * 0.35), 0.12, 2.4, row);
      const tilt = (r() - 0.5) * 0.02, h = 0.03 + r() * 0.012, g = 0.012;
      const cx = x + w / 2, cz = (z0 + z1) / 2, hx = w / 2 - g, hz = (z1 - z0) / 2 - g;
      m.box([cx, -h + tilt * 0.3, cz], [hx, h, hz], { rot: rot(0, 0, tilt), color: c, mat: 6, sub: 0.3, skip: ['ny'] });
      if (inZone) m.piece([cx, -h, cz], [hx, h, hz], c(([cx, 0, cz])), 1 + Math.min(3, Math.floor((1.5 - Math.abs(cx)) / 0.4)), 0, (row * 13 + Math.round(cx * 7)) & 255);
      x += w;
    }
  };
  const rows = [-2.2, -1.45, -0.7, 0.05, 0.8, 1.45, 2.0];
  m.range('floor_casts');
  for (let k = 0; k < rows.length - 1; k++) {
    slabRow(rows[k], rows[k + 1], k, -12, -1.5, false);
    slabRow(rows[k], rows[k + 1], k + 50, 1.5, 12, false);
  }
  m.quad([-12, -0.075, 2.0], [24, 0, 0], [0, 0, -4.2], { color: GAP, sub: 3 });
  m.range('floor_intact', { show: 'intact' });
  for (let k = 0; k < rows.length - 1; k++) slabRow(rows[k], rows[k + 1], k + 100, -1.5, 1.5, true);
  m.range('floor_broken', { show: 'broken' });
  {
    const r = rng(77);
    for (const s of [-1, 1]) for (let k = 0; k < rows.length - 1; k++) {
      const w = 0.12 + r() * 0.3, tilt = (0.15 + r() * 0.5) * s;
      m.box([s * (1.5 - w / 2), -0.04 - w * 0.2, (rows[k] + rows[k + 1]) / 2], [w / 2, 0.035, (rows[k + 1] - rows[k]) / 2 - 0.02], { rot: rot(0, 0, tilt), color: scale(SLATE_L, 0.8), mat: 0, sub: 0.3 });
    }
    for (const s of [-1, 1]) m.grid(s < 0 ? [-1.52, -5, 2.0] : [1.52, -5, -2.2], [0, 0, s < 0 ? -4.2 : 4.2], [0, 4.95, 0], { disp: rockDisp(0.1, 2.2, s), color: scale(SLATE_D, 0.5), sub: 0.5 });
    m.grid([-1.5, -5, -2.21], [3, 0, 0], [0, 4.95, 0], { disp: rockDisp(0.1, 2.2, 5), color: scale(SLATE_D, 0.45), sub: 0.5 });
    m.quad([-1.5, -5, 2.0], [3, 0, 0], [0, 0, -4.2], { color: hex('#050607'), sub: 1 });
  }

  // ---- the bench edge toward the camera and the lower bench (the quarry drops away in terraces)
  m.range('bench', { casts: false });
  m.grid([-14, -4.2, 2.05], [28, 0, 0], [0, 4.13, 0], { disp: rockDisp(0.14, 1.1, 2), color: strata(3, 0.15), sub: 0.6 });
  m.grid([-14, -4.2, 7], [28, 0, 0], [0, 0, -4.95], { disp: rockDisp(0.12, 0.8, 4), color: (p, n, d) => scale(mix(WETFLOOR, MOSS, fbm(p[0] * 0.4, 0, p[2] * 0.4, 2) * 0.6), 0.7 + d), mat: 6, sub: 0.8 });

  // ---- the slate face behind (z -2.2 to the next bench at y 3.0), stepping up and back in benches
  m.range('face_casts');
  m.grid([-14, 0, -2.75], [21, 0, 0], [0, 3.05, 0], { disp: faceDisp(1), color: faceCol(1), sub: 0.22 });
  // rubble strip at the face foot (the face's relief undercuts the floor edge)
  m.grid([-14, -0.02, -2.2], [21, 0, 0], [0, 0, -1.3], { disp: (p) => fbm(p[0] * 3, 0, p[2] * 3, 2) * 0.06, color: (p) => scale(SLATE_D, 0.6 + fbm(p[0] * 4, 1, p[2] * 4, 2) * 0.5), sub: 0.3 });
  // a few old drill lines (half-round grooves), irregular
  { const r = rng(5150); for (let k = 0; k < 9; k++) { const x = -12 + k * 2.3 + r() * 1.2, y0 = 0.3 + r() * 0.8, h = 0.9 + r() * 1.5; m.cyl([x, y0, -2.2], [(r() - 0.5) * 0.15, h, 0.02], 0.022, { seg: 5, color: scale(SLATE_D, 0.5), caps: false }); } }
  // runoff threads: thin, dim, wavering; the moving water is render's life cue
  for (const x of [-9.2, -5.6, -3.1, 0.9, 3.7, 5.9]) {
    let px = x, py = 3.0;
    for (let k = 0; k < 6; k++) {
      const nx = x + Math.sin(k * 1.7 + x) * 0.05, ny = py - 0.5;
      m.quad([nx - 0.012, ny, -1.95], [0.024, 0, 0], [px - nx, py - ny, 0], { color: hex('#46525e'), mat: 6, sub: 0.6, sway: 90 });
      px = nx; py = ny;
    }
  }
  // return face at x 7: the face turns away and the valley opens beyond the right wall
  m.grid([7, 0, -2.25], [0, 0, -9], [0, 9.5, 0], { disp: faceDisp(7), color: faceCol(7), sub: 0.4 });
  m.range('benches', { casts: false });
  for (let k = 0; k < 3; k++) {
    const y0 = 3.0 + k * 3.2, z0 = -2.25 - k * 4.2, z1 = z0 - 4.2;
    m.grid([-16, y0, z0], [23, 0, 0], [0, 0, z1 - z0], { disp: rockDisp(0.1, 0.9, k + 10), color: (p) => mix(HEATHER, MOSS, fbm(p[0] * 0.5, k, p[2] * 0.5, 2)), sub: 0.9 });
    m.grid([-16, y0, z1], [23, 0, 0], [0, 3.25, 0], { disp: faceDisp(k + 20), color: faceCol(k + 2), sub: 0.5 });
  }
  // ---- the ridge, the valley and Cairnmoor's lights beyond the corner (far)
  m.range('far', { casts: false, far: true });
  {
    const base = m.vertexCount, n = 36;
    for (let i = 0; i <= n; i++) {
      const x = -60 + (180 * i) / n, h = 18 + Math.pow(fbm(x * 0.025, 4, 0, 3), 1.3) * 30;
      m.vert([x, -30, -90], [0, 0, 1], RIDGE, 0, 0, 0);
      m.vert([x, h, -90], [0, 0.3, 0.95], RIDGE, 0, 0, 0);
    }
    for (let i = 0; i < n; i++) { const a = base + i * 2; m.tri(a, a + 2, a + 3); m.tri(a, a + 3, a + 1); }
    m.quad([7, -30, -10], [110, 0, 0], [0, 0, -80], { color: hex('#10141a'), sub: 12 });
    const r = rng(4040);
    for (let k = 0; k < 46; k++) {
      const x = 14 + r() * 60, z = -40 - r() * 40, w = 2 + r() * 5, h = 2 + r() * 4;
      m.box([x, -30 + h / 2, z], [w / 2, h / 2, 2], { color: SIL, sub: 6, skip: ['ny', 'nz'] });
      m.quad([x - w / 2 - 0.2, -30 + h, z + 2.2], [w + 0.4, 0, 0], [0, 1.6, -2.2], { color: hex('#2a2e34'), sub: 6 });
      if (r() < 0.6) m.quad([x - 0.4, -30 + h * 0.4, z + 2.02], [0.8, 0, 0], [0, 0.8, 0], { color: WIN, mat: 2, sub: 2, seed: (r() * 255) | 0 });
    }
  }
  m.range('sky', { casts: false });
  m.dome(200, { seg: 32, rings: 9 });

  // ---- dry-stone walls at the ends (x ±6.0 .. ±6.8): stacked slabs
  m.range('walls_casts');
  for (const s of [-1, 1]) {
    const xi = s * 6.0, xo = s * 6.8, H = 1.5;
    m.box([(xi + xo) / 2, H / 2, -0.3], [0.4, H / 2, 1.9], { color: GAP, sub: 1, skip: ['ny'] });
    const r = rng(s > 0 ? 606 : 505);
    for (let y = 0; y < H - 0.02;) {
      const t = 0.07 + r() * 0.07;
      for (let z = -2.2; z < 1.6 - 0.05;) {
        const L = Math.min(0.3 + r() * 0.4, 1.6 - z);
        const out = (r() - 0.5) * 0.04;
        m.box([(xi + xo) / 2 - s * out, y + t / 2, z + L / 2], [0.41, t / 2 - 0.006, L / 2 - 0.008], { color: scale(mix(SLATE, SLATE_L, r()), 0.7 + r() * 0.5), sub: 0.5, skip: ['ny'] });
        z += L;
      }
      y += t;
    }
    m.box([(xi + xo) / 2, H + 0.05, -0.3], [0.44, 0.05, 1.95], { color: scale(SLATE_L, 0.9), sub: 0.6 });
  }
  // cart rails along the back, sleepers, an old slate cart beyond the left wall
  for (const z of [-1.95, -1.45]) m.box([0, 0.03, z], [13, 0.02, 0.02], { color: rustOn(IRON, 0.7, 1.2), mat: 4, sub: 1, skip: ['ny'] });
  for (let x = -12.6; x < 13; x += 0.7) m.box([x, 0.012, -1.7], [0.08, 0.012, 0.38], { color: TIMBER_D, sub: 0.5, skip: ['ny'] });
  {
    const x = -8.4;
    m.box([x, 0.55, -1.7], [0.7, 0.3, 0.42], { color: rustOn(IRON, 0.8, 2), mat: 4, sub: 0.3, skip: ['ny'] });
    for (const dx of [-0.45, 0.45]) for (const z of [-1.95, -1.45]) m.cyl([x + dx, 0.14, z - 0.04], [0, 0, 0.08], 0.12, { seg: 10, color: IRON, mat: 4 });
    for (let k = 0; k < 9; k++) m.box([x - 0.55 + k * 0.14, 0.9, -1.7], [0.06, 0.08, 0.36], { rot: rot(0, 0, 0.3), color: scale(SLATE, 1.2), sub: 0.4 });
  }
  // ---- the haul crane's jib overhead (lattice boom) with the tungsten lamp rack; the ropeway
  m.range('crane', { casts: false });
  {
    const a = [-13, 7.4, 1.2], b = [9, 6.4, 1.2];
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
    for (const dz of [-0.3, 0.3]) for (const dyy of [0, 0.55]) m.cyl([a[0], a[1] + dyy, a[2] + dz], [dx, dy, 0], 0.05, { seg: 6, color: rustOn(YELLOW, 0.6, 0.8), mat: 4, caps: false, sub: 2 });
    for (let k = 0; k <= 26; k++) {
      const t = k / 26, x = a[0] + dx * t, y = a[1] + dy * t;
      m.cyl([x, y, a[2] - 0.3], [0, 0, 0.6], 0.025, { seg: 4, color: YELLOW, mat: 4, caps: false });
      if (k < 26) m.cyl([x, y, a[2] + ((k & 1) ? 0.3 : -0.3)], [dx / 26, dy / 26 + 0.55, 0], 0.022, { seg: 4, color: YELLOW, mat: 4, caps: false });
    }
    void len; void ang;
    // lamp rack (the key light's source, front-right and high)
    m.box([4.2, 6.15, 2.4], [0.9, 0.06, 0.08], { color: IRON, mat: 4, sub: 0.4 });
    for (let k = 0; k < 4; k++) {
      const x = 3.55 + k * 0.42, r = rot(0, -0.9, 0);
      m.box([x, 6.0, 2.5], [0.17, 0.13, 0.12], { rot: r, color: rustOn(IRON, 0.3), mat: 4, sub: 0.2 });
      m.box([x, 5.9, 2.6], [0.14, 0.015, 0.09], { rot: r, color: TUNG, mat: 5, sub: 0.15, seed: 30 + k });
    }
    m.cyl([4.2, 6.2, 2.4], [0.2, 0.5, -1.2], 0.04, { seg: 5, color: IRON, mat: 4 });
    // ropeway cable along the back of the frame top
    m.cyl([-14, 6.9, -0.25], [28, -0.2, 0], 0.025, { seg: 5, color: IRON, mat: 4, caps: false, sub: 3 });
  }
  // the spoil chute at x 0: a narrow timber trough hung from the bench above on iron brackets; scree below
  m.range('chute_casts');
  {
    const top = [0, 3.1, -2.75], bot = [0, 1.45, -1.55];
    const dz = bot[2] - top[2], dy = bot[1] - top[1], len = Math.hypot(dz, dy), pitch = Math.atan2(-dy, dz);
    const mid = [0, (top[1] + bot[1]) / 2, (top[2] + bot[2]) / 2];
    const r = rot(0, pitch, 0);
    m.box(mid, [0.24, 0.02, len / 2], { rot: r, color: vary(scale(TIMBER_D, 0.65), 0.15, 3), sub: 0.3 });
    for (const s of [-1, 1]) m.box([s * 0.24, mid[1] + 0.09, mid[2]], [0.02, 0.1, len / 2], { rot: r, color: vary(scale(TIMBER_D, 0.55), 0.15, 3, s), sub: 0.3 });
    for (const t of [0.25, 0.7]) {
      const y = top[1] + dy * t, z = top[2] + dz * t;
      m.box([0, y - 0.05, (z - 2.25) / 2], [0.28, 0.02, Math.max(0.05, (z + 2.25) / 2 * -1 + 0.02)], { color: rustOn(IRON, 0.6, 3, t), mat: 4, sub: 0.3 });
    }
    m.box([0, 1.5, -1.47], [0.25, 0.13, 0.02], { color: rustOn(TIMBER_D, 0.5, 4), sub: 0.2 });
    const q = rng(99);
    for (let k = 0; k < 26; k++) {
      const x = (q() - 0.5) * 1.6, z = -2.05 + q() * 0.4, sz = 0.04 + q() * 0.08;
      m.box([x, sz * 0.6, z], [sz, sz * 0.6, sz * 0.8], { rot: rot(q() * 3, q() * 0.5, q() * 0.5), color: scale(SLATE, 0.6 + q() * 0.5), sub: 0.3, skip: ['ny'] });
    }
  }
  // Cairnmoor's strand: a glowing seam in the slate face
  m.range('life:strand', { casts: false, pivot: [2.0, 0.6, -2.0] });
  {
    let prev = [1.55, 0.35, -1.98];
    for (let k = 1; k <= 10; k++) {
      const p = [1.55 + k * 0.08 + (k & 1 ? 0.03 : -0.02), 0.35 + k * 0.055, -1.98];
      m.cyl(prev, [p[0] - prev[0], p[1] - prev[1], 0], 0.012, { seg: 4, color: STRAND, mat: 5, seed: k * 17, caps: false });
      prev = p;
    }
  }

  // ---- objects
  for (const s of [-1, 1]) {
    const id = s < 0 ? 'haul_cable_l' : 'haul_cable_r', x = s * 4.9, z = -0.25;
    m.range(`obj:${id}`, { object: id, pivot: [x, 6.85, z] });
    m.cyl([x, 6.85, z], [0, -4.65, 0], 0.016, { seg: 5, color: IRON, mat: 4, caps: false, sub: 0.6, sway: (p) => Math.round((6.85 - p[1]) / 4.9 * 255) });
    m.box([x, 2.05, z], [0.13, 0.16, 0.09], { color: rustOn(YELLOW, 0.7, 4), mat: 4, sub: 0.2, sway: 235 });
    m.cyl([x, 2.05, z + 0.1], [0, 0, 0.03], 0.09, { seg: 10, color: IRON, mat: 4, sway: 235 });
    m.torus([x + 0.07, 1.72, z], [0, 0, 1], 0.11, 0.03, { seg: 14, side: 6, color: rustOn(IRON, 0.6, 6), mat: 4, sway: 255 });
  }
  for (const s of [-1, 1]) {
    const id = s < 0 ? 'slate_stack_l' : 'slate_stack_r', x = s * 2.4, z = -1.15;
    m.range(`obj:${id}`, { object: id, pivot: [x, 0, z] });
    for (const dz of [-0.28, 0, 0.28]) m.box([x, 0.06, z + dz], [0.45, 0.04, 0.05], { color: vary(PALLET, 0.15, 4, dz * 10), sub: 0.3 });
    for (const dx of [-0.38, 0, 0.38]) m.box([x + dx, 0.13, z], [0.05, 0.03, 0.34], { color: PALLET, sub: 0.3 });
    const q = rng(s > 0 ? 12 : 21);
    for (let k = 0; k < 16; k++) {
      m.box([x + (q() - 0.5) * 0.05, 0.17 + k * 0.024, z + (q() - 0.5) * 0.05], [0.3, 0.008, 0.21], { rot: rot((q() - 0.5) * 0.12, 0, (q() - 0.5) * 0.03), color: scale(mix(SLATE_D, SLATE, q()), 0.7 + q() * 0.4), mat: 6, sub: 0.3 });
    }
  }
  m.range('obj:spoil_chute', { object: 'spoil_chute', pivot: [0, 1.45, -1.55] });
  m.box([0.22, 1.62, -1.44], [0.04, 0.04, 0.03], { color: rustOn(IRON, 0.5, 5), mat: 4, sub: 0.2 });
  m.cyl([0.24, 1.62, -1.41], [0.18, 0.2, 0.02], 0.014, { seg: 5, color: IRON, mat: 4 });

  return {
    area: 'terrace', mesh: m,
    env: {
      sky: scale(hex('#4a5a72'), 0.42), ground: scale(hex('#15181c'), 0.15), samples: 32, maxDist: 24, bounce: 1, emissive: 1.2,
      lights: [
        { kind: 'spot', pos: [4.2, 5.85, 2.55], axis: [-0.45, -1, -0.6], color: TUNG, range: 15, power: 30, cosIn: 0.86, cosOut: 0.62 },
        { kind: 'spot', pos: [-5.5, 6.6, 1.2], axis: [0.3, -1, -0.4], color: scale(TUNG, 0.8), range: 13, power: 14, cosIn: 0.86, cosOut: 0.6 },
        { kind: 'dir', dir: [-0.55, 0.4, -0.73], color: scale(hex('#8fa3c4'), 0.28) },
        { kind: 'point', pos: [2.0, 0.6, -1.8], color: hex('#4a9ab8'), range: 2.0, power: 0.35 },
      ],
    },
    moon: { dir: [0, -1, 0], size: 0.0, color: '#8fa3c4' }, // no moon in the storm: pointed below the horizon
    lights: [
      { kind: 'spot', pos: [4.2, 5.85, 2.55], dir: [-0.45, -1, -0.6], hex: '#ffcf8a', use: 'halo+key' },
      { kind: 'spot', pos: [-5.5, 6.6, 1.2], dir: [0.3, -1, -0.4], hex: '#ffcf8a', use: 'halo' },
    ],
    life: [
      { id: 'rain', emitter: 'rain', pos: [0, 6, 0], params: { from: [-0.35, -1, 0], spanX: 16 } },
      { id: 'crane_swing', emitter: 'path', pos: [-2, 7, 1.2], params: { range: 'crane', swing: 0.04 } },
      { id: 'runoff', emitter: 'jets', pos: [0, 1.5, -2.05], params: { at: [[-9.2, 3], [-5.6, 3], [-3.1, 3], [0.9, 3], [3.7, 3], [5.9, 3]], down: true } },
      { id: 'lightning', emitter: 'lights', pos: [30, 30, -90], params: { flash: '#e8e6ff' } },
      { id: 'town_lights', emitter: 'path', pos: [20, -28, -40], params: { to: [50, -18, -70], headlights: true } },
      { id: 'rain_splash', emitter: 'spray', pos: [0, 0, 0], params: { spanX: 12, decals: true } },
      { id: 'slate_slide', emitter: 'debris', pos: [0, 2.8, -2.2], params: { spanX: 8 } },
      { id: 'strand', emitter: 'strand', pos: [2.0, 0.6, -1.98], params: { range: 'life:strand' } },
      { id: 'floor_drain', emitter: 'drips', pos: [0, 0, 0], params: { spanX: 1.5 } },
      { id: 'gust', emitter: 'rain', pos: [0, 2, 3], params: { sheet: true } },
      { id: 'floor_drop', emitter: 'debris', pos: [0, 0, 0], params: { pieces: 'breakPieces' } },
    ],
  };
}

// ---------------------------------------------------------------- gallery
function gallery() {
  const m = new Mesh();
  const HW = 5.2, ZB = -2.2, ZF = 3.4, ROOF = 3.2;
  const floorCol = (p, n, d) => scale(mix(SLATE, SLATE_D, fbm(p[0] * 0.8, 1, p[2] * 0.8, 2)), 1.25 + d * 5);

  m.range('floor');
  m.grid([-6.6, 0, ZF + 1], [13.2, 0, 0], [0, 0, ZB - ZF - 1], { disp: (p) => (fbm(p[0] * 1.4, 0, p[2] * 1.4, 3) - 0.62) * 0.08, color: floorCol, mat: 6, sub: 0.3 });
  // rails across the fight (the ore cart rolls on them), sleepers
  for (const z of [-0.36, 0.36]) m.box([0, 0.035, z], [6.5, 0.025, 0.022], { color: rustOn(IRON, 0.8, 1.5, z), mat: 4, sub: 0.8, skip: ['ny'] });
  for (let x = -6.3; x < 6.5; x += 0.65) m.box([x, 0.008, 0], [0.08, 0.012, 0.55], { rot: rot((hash3(x * 10, 1, 1) - 0.5) * 0.1, 0, 0), color: TIMBER_D, sub: 0.5, skip: ['ny'] });
  // fallen slabs from the terrace above, behind the fight plane
  {
    const r = rng(808);
    for (let k = 0; k < 9; k++) {
      const x = (r() - 0.5) * 3.2, z = -1.9 + r() * 0.8, w = 0.3 + r() * 0.5;
      m.box([x, 0.05 + r() * 0.08, z], [w / 2, 0.03, w * 0.35], { rot: rot(r() * 3, (r() - 0.5) * 0.5, (r() - 0.5) * 0.6), color: scale(WETFLOOR, 0.9 + r() * 0.3), mat: 6, sub: 0.3 });
    }
  }

  // ---- walls: tool-marked slate (back), the side walls, the flooded side passage
  m.range('walls_casts');
  const back = (x0, x1, y0, y1) => m.grid([x0, y0, ZB], [x1 - x0, 0, 0], [0, y1 - y0, 0], { disp: (p) => rockDisp(0.14, 1.5, 3)(p) + Math.abs(Math.sin(p[1] * 4.2)) * 0.03, color: strata(4, 1.3), sub: 0.3 });
  back(-6.6, 1.6, 0, ROOF); back(3.4, 6.6, 0, ROOF); back(1.6, 3.4, 2.1, ROOF);
  for (const s of [-1, 1]) m.grid(s < 0 ? [-HW, 0, ZF] : [HW, 0, ZB], [0, 0, s < 0 ? ZB - ZF : ZF - ZB], [0, ROOF, 0], { disp: rockDisp(0.16, 1.3, s + 7), color: strata(s + 8, 1.2), sub: 0.35 });
  {
    // the passage: a short tunnel behind the opening with sea-dark water and a far glimmer
    const x0 = 1.6, x1 = 3.4;
    for (const [xa, n] of [[x0, 1], [x1, -1]]) m.grid(n > 0 ? [xa, 0, ZB - 4] : [xa, 0, ZB], [0, 0, n > 0 ? 4 : -4], [0, 2.1, 0], { disp: rockDisp(0.08, 2, xa), color: scale(SLATE_D, 0.6), sub: 0.4 });
    m.grid([x0, 2.1, ZB], [x1 - x0, 0, 0], [0, 0, -4], { disp: rockDisp(0.06, 2, 3), color: scale(SLATE_D, 0.5), sub: 0.4 });
    m.quad([x0, 0, ZB - 4], [x1 - x0, 0, 0], [0, 2.1, 0], { color: hex('#06080a'), sub: 0.5 });
    m.range('passage_water', { casts: false });
    m.quad([x0, -0.06, ZB + 0.05], [x1 - x0, 0, 0], [0, 0, -4.05], { color: WATER, mat: 6, sub: 0.4 });
    m.box([2.5, 1.0, ZB - 3.9], [0.06, 0.06, 0.02], { color: hex('#6aa8c8'), mat: 5, sub: 0.2, seed: 77 });
    m.range('walls_casts');
  }
  // timber props along the back wall with cap beams, carbide lamps on hooks
  for (const x of [-2.6, 2.6, -0.6]) {
    if (x === -0.6) continue;
    m.box([x, ROOF / 2, ZB + 0.25], [0.11, ROOF / 2, 0.11], { color: vary(TIMBER, 0.18, 2.2, x), sub: 0.4 });
  }
  m.box([0, ROOF - 0.1, ZB + 0.25], [6.0, 0.1, 0.14], { color: vary(TIMBER_D, 0.15, 1.5, 3), sub: 0.5 });
  m.range('lamps');
  const lamp = (x, y, z) => {
    m.cyl([x, y + 0.3, z], [0, -0.22, 0], 0.008, { seg: 4, color: IRON, mat: 4, caps: false });
    m.cyl([x, y - 0.06, z], [0, 0.14, 0], 0.035, { seg: 8, color: hex('#9a7a3a'), mat: 4 });
    m.box([x, y + 0.11, z + 0.03], [0.012, 0.025, 0.012], { color: CARBIDE, mat: 5, sub: 0.1, seed: Math.round(x * 30) & 255 });
  };
  for (const x of [-2.6, 2.6]) lamp(x + 0.16, 2.0, ZB + 0.38);

  // ---- roof (never in the key's shadow pass), the hole above the middle, rain-lit edges, sky
  m.range('roof', { casts: false });
  const roof = (x0, x1, z0, z1) => m.grid([x0, ROOF, z0], [x1 - x0, 0, 0], [0, 0, z1 - z0], { disp: rockDisp(0.12, 1.1, 9), color: strata(9, 0.7), sub: 0.45 });
  roof(-6.6, -1.5, ZB, ZF); roof(1.5, 6.6, ZB, ZF); roof(-1.5, 1.5, ZB, -1.2); roof(-1.5, 1.5, 1.2, ZF);
  for (const [o, u] of [[[-1.5, ROOF, -1.2], [3, 0, 0]], [[1.5, ROOF, 1.2], [-3, 0, 0]]]) m.grid(o, u, [0, 2.0, 0], { disp: rockDisp(0.08, 2, o[0]), color: scale(SLATE_D, 0.55), sub: 0.4 });
  for (const [o, u] of [[[-1.5, ROOF, 1.2], [0, 0, -2.4]], [[1.5, ROOF, -1.2], [0, 0, 2.4]]]) m.grid(o, u, [0, 2.0, 0], { disp: rockDisp(0.08, 2, o[2]), color: scale(SLATE_D, 0.55), sub: 0.4 });
  {
    const r = rng(616);
    for (let k = 0; k < 8; k++) {
      const s = k & 1 ? 1 : -1, x = s * (1.25 + r() * 0.2), z = (r() - 0.5) * 2, a = 0.4 + r() * 0.8;
      m.box([x, ROOF - 0.18, z], [0.03, 0.25, 0.16 + r() * 0.1], { rot: rot(0, 0, s * a), color: scale(SLATE, 0.9), mat: 6, sub: 0.3 });
    }
  }
  m.range('sky_hole', { casts: false });
  m.quad([-1.6, 9, -1.3], [3.2, 0, 0], [0, 0, 2.6], { color: [0.1, 0.1, 0.12], mat: 3, sub: 2 });
  m.range('bake_enclosure', { bakeOnly: true });
  m.quad([-6.6, 0, 9], [0, 0, -5.6], [0, ROOF, 0], { color: scale(SLATE, 0.5), sub: 2 });
  m.quad([6.6, 0, ZF], [0, 0, 5.6], [0, ROOF, 0], { color: scale(SLATE, 0.5), sub: 2 });
  m.quad([6.6, 0, 9], [-13.2, 0, 0], [0, ROOF, 0], { color: scale(SLATE, 0.5), sub: 2 });
  m.quad([-6.6, ROOF, ZF], [13.2, 0, 0], [0, 0, 5.6], { color: scale(SLATE, 0.5), sub: 2 });

  // ---- objects: the two pit props (with lamps), the ore cart on the rails
  for (const s of [-1, 1]) {
    const id = s < 0 ? 'pit_prop_l' : 'pit_prop_r', x = s * 4.2, z = -0.95;
    m.range(`obj:${id}`, { object: id, pivot: [x, 0, z] });
    m.box([x, (ROOF - 0.22) / 2, z], [0.12, (ROOF - 0.22) / 2, 0.12], { color: vary(TIMBER, 0.2, 2.6, s * 3), sub: 0.35 });
    m.box([x, ROOF - 0.12, z], [0.16, 0.1, 0.7], { color: vary(TIMBER_D, 0.15, 2, s), sub: 0.35 });
    m.box([x + s * 0.06, ROOF - 0.28, z + 0.2], [0.04, 0.05, 0.1], { rot: rot(0, 0, 0.3 * s), color: hex('#8a6a40'), sub: 0.2 });
    lamp(x - s * 0.17, 2.05, z + 0.1);
  }
  {
    const x = 0, z = 0;
    m.range('obj:ore_cart', { object: 'ore_cart', pivot: [x, 0, z] });
    m.box([x, 0.62, z], [0.62, 0.3, 0.46], { color: rustOn(IRON, 0.8, 2.2), mat: 4, sub: 0.3, skip: ['py'] });
    m.box([x, 0.93, z], [0.66, 0.025, 0.5], { color: rustOn(IRON, 0.6, 3), mat: 4, sub: 0.3 });
    m.box([x, 0.3, z], [0.55, 0.04, 0.32], { color: IRON, mat: 4, sub: 0.3 });
    for (const dx of [-0.38, 0.38]) for (const dz of [-0.36, 0.36]) m.cyl([x + dx, 0.17, z + dz - Math.sign(dz) * 0.03], [0, 0, Math.sign(dz) * 0.06], 0.14, { seg: 12, color: rustOn(IRON, 0.5, 4, dx), mat: 4 });
    const q = rng(4321);
    for (let k = 0; k < 14; k++) m.box([x + (q() - 0.5) * 1.0, 0.9 + q() * 0.08, z + (q() - 0.5) * 0.7], [0.08 + q() * 0.08, 0.04, 0.06 + q() * 0.06], { rot: rot(q() * 3, q() * 0.4, q() * 0.4), color: scale(SLATE, 0.8 + q() * 0.5), sub: 0.3 });
  }

  return {
    area: 'gallery', mesh: m,
    env: {
      sky: scale(hex('#6a7a92'), 0.7), ground: scale(hex('#100e0c'), 0.1), samples: 32, maxDist: 14, bounce: 1, emissive: 1.5,
      floor: scale(hex('#20242c'), 0.035),
      lights: [
        { kind: 'spot', pos: [0.2, 8.5, 0.3], axis: [-0.06, -1, -0.1], color: hex('#a8b4c8'), range: 14, power: 70, cosIn: 0.96, cosOut: 0.84 },
        ...[-4.37, -2.44, 2.76, 4.37].map((x) => ({ kind: 'point', pos: [x, 2.16, Math.abs(x) > 4 ? -0.82 : ZB + 0.45], color: CARBIDE, range: 8, power: 4.5 })),
        { kind: 'point', pos: [2.5, 1.0, ZB - 3.7], color: hex('#6aa8c8'), range: 4, power: 0.8 },
      ],
    },
    moon: { dir: [0, -1, 0], size: 0.0, color: '#a8b4c8' },
    lights: [
      { kind: 'spot', pos: [0.2, 8.5, 0.3], dir: [-0.06, -1, -0.1], hex: '#a8b4c8', use: 'shaft+key' },
      ...[-4.37, -2.44, 2.76, 4.37].map((x) => ({ kind: 'point', pos: [x, 2.16, Math.abs(x) > 4 ? -0.82 : ZB + 0.45], hex: '#ffb060', use: 'halo+rim' })),
    ],
    life: [
      { id: 'rain_column', emitter: 'shaft', pos: [0, ROOF, 0], params: { radius: 1.3, rain: true, color: '#a8b4c8' } },
      { id: 'carbide_lamps', emitter: 'lights', pos: [0, 2.1, -1], params: { flicker: true, lamps: [[-4.37, 2.16, -0.82], [-2.44, 2.16, -1.75], [2.76, 2.16, -1.75], [4.37, 2.16, -0.82]] } },
      { id: 'passage_glint', emitter: 'lights', pos: [2.5, -0.1, -4.2], params: { water: true } },
      { id: 'roof_dust', emitter: 'motes', pos: [0, ROOF, 0], params: { spanX: 8 } },
      { id: 'drips', emitter: 'drips', pos: [0, ROOF, 0], params: { count: 16, spanX: 1.4 } },
      { id: 'prop_groan', emitter: 'motes', pos: [0, ROOF, -1], params: { props: [-4.2, 4.2] } },
    ],
  };
}

export function build() { return [terrace(), gallery()]; }
