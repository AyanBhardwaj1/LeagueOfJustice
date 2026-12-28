// Tidal Lock (Saltmarrow, night): the gate walk on top of a sea lock, and the lock chamber 7 m below.
// Follows docs/stages/tidal_lock_art.md. Metres, area-local. Owner: stages.
// Render's camera far plane is 260 m, so the far harbour sits inside 235 m (the brief's distances, compressed).
import { Mesh, hex, mix, scale, vary, hash3, fbm, rng, rot } from '../geom.mjs';

// ---------------------------------------------------------------- palette (art brief §3)
const TAR_A = hex('#3a2c22'), TAR_B = hex('#4a3828'), GAP = hex('#1a130e');
const STEEL = hex('#4a4440'), RUST = hex('#7a3a1e'), IRON = hex('#2e2a28'), BRASS = hex('#9a7a3a');
const POST = hex('#5a4632'), CORK = hex('#e8e0d0'), BUOYRED = hex('#a8321e');
const GRANITE = hex('#6a6a68'), MORTAR = hex('#3c3c3a'), DOOR = hex('#2f4f5a');
const YELLOW = hex('#c8a030'), CHAIN = hex('#2a2826'), SODIUM = hex('#ffc27a');
const GATE_T = hex('#2a2420'), GATE_I = hex('#3a3634'), WEED = hex('#1e3020'), WEED2 = hex('#24402a'), BARN = hex('#8a8a80');
const SEA = hex('#0a1a26'), STONE = hex('#5a5854'), STONE_FAR = hex('#2c2b29'), FACE = hex('#e8dcb0'), MERID = hex('#c8a050');
const SIL = hex('#0e141c'), WIN = hex('#ffd08a'), WIN2 = hex('#a8d0ff'), TOWER = hex('#d8d0c0');
const SETT = hex('#3a3c3e'), CWATER = hex('#0c1c22'), CRATE = hex('#7a5a3a'), ICE = hex('#d8f0ff'), FISH = hex('#a8b8c0');
const LAMPW = hex('#ff9a4a'), HAWSER = hex('#5e5038'), STRAND = hex('#33536a');

const rustOn = (base, k = 0.35, f = 1.3, seed = 0) => (p) => {
  const n = fbm(p[0] * f + seed, p[1] * f * 2.2, p[2] * f - seed, 3);
  return mix(base, RUST, Math.max(0, Math.min(1, (n - 0.55) * 4)) * k);
};
const streaks = (base, seed = 0) => (p) => {
  const n = fbm(p[0] * 6 + seed, p[1] * 0.5, p[2] * 6, 2);
  return mix(base, RUST, Math.max(0, (n - 0.5) * 2.2) * 0.6);
};

// ---------------------------------------------------------------- shared pieces
function chainLinks(m, x, z, yTop, yBot, sway) {
  const step = 0.085;
  let k = 0;
  for (let y = yTop - 0.05; y > yBot; y -= step, k++) {
    const axis = k & 1 ? [1, 0, 0] : [0, 0, 1];
    const w = sway ? Math.round(Math.min(1, (yTop - y) / (yTop - yBot + 0.5)) * 255) : 0;
    m.torus([x, y, z], axis, 0.04, 0.011, { seg: 8, side: 4, color: CHAIN, mat: 4, sway: w });
  }
}

function plankDeck(m, x0, x1, z0, z1, opt) {
  // planks run across the walkway (along z), 0.2 m wide in x, on a dark under-layer
  const w = 0.2, g = 0.014;
  for (let x = x0; x < x1 - 1e-6; x += w) {
    const i = Math.round((x + 20) / w);
    if (opt.skip && opt.skip(x + w / 2)) continue;
    const c = mix(TAR_A, TAR_B, hash3(i, 7, 1));
    const col = vary(scale(c, 0.92 + hash3(i, 3, 3) * 0.16), 0.1, 2.3, i);
    const lift = (hash3(i, 1, 9) - 0.5) * 0.008;
    m.box([x + w / 2, -0.04 + lift, (z0 + z1) / 2], [w / 2 - g, 0.04, (z1 - z0) / 2], { color: col, mat: 6, sub: opt.sub || 0.3, skip: ['ny', 'px', 'nx', 'nz'] });
  }
}

// ---------------------------------------------------------------- gate walk
function gateWalk() {
  const m = new Mesh();
  const R = rng(4242);

  // ---- deck (wet tarred planks) over a dark under-layer; the mitre zone is separate (break pieces)
  m.range('deck_casts');
  plankDeck(m, -11, 11, -1.2, 1.2, { skip: (xc) => Math.abs(xc) < 1.2, sub: 0.25 });
  m.quad([-11, -0.085, 1.2], [22, 0, 0], [0, 0, -2.4], { color: GAP, sub: 2 });
  // steel fascias front and back, the cross-beams under the deck edge
  m.box([0, -0.25, 1.24], [11, 0.2, 0.04], { color: rustOn(STEEL, 0.5, 0.9, 3), mat: 4, sub: 0.5, skip: ['ny'] });
  m.box([0, -0.25, -1.24], [11, 0.2, 0.04], { color: rustOn(STEEL, 0.5, 0.9, 5), mat: 4, sub: 0.5, skip: ['ny'] });
  for (let x = -10; x <= 10; x += 2) m.box([x, -0.25, 1.3], [0.06, 0.2, 0.03], { color: rustOn(STEEL, 0.6, 2, x), mat: 4, sub: 0.5 });
  // the gate's chamber-side face under the front edge (the camera sees its top at the frame's bottom)
  m.range('gate_face', { casts: false });
  for (let y = -0.45; y > -3.4; y -= 0.32) {
    m.quad([-12, y - 0.3, 1.27], [24, 0, 0], [0, 0.3, 0], { color: vary(mix(GATE_T, WEED, Math.max(0, (-y - 1.6) / 2)), 0.18, 1.1, Math.round(y * 10)), sub: 0.6 });
  }
  for (const y of [-0.9, -2.1]) m.box([0, y, 1.3], [12, 0.07, 0.025], { color: rustOn(GATE_I, 0.5), mat: 4, sub: 0.6, skip: ['ny', 'nz'] });

  // ---- mitre deck: 12 planks x 2 halves = 24 break pieces (intact), and the hole (broken)
  m.range('mitre_deck', { show: 'intact' });
  for (let i = 0; i < 12; i++) {
    const xc = -1.1 + i * 0.2;
    const c = mix(TAR_A, TAR_B, hash3(i, 5, 2));
    for (const [zc, half] of [[-0.6, 0], [0.6, 1]]) {
      const lift = (hash3(i, half, 4) - 0.5) * 0.01;
      m.box([xc, -0.04 + lift, zc], [0.093, 0.04, 0.6 - 0.004], { color: vary(c, 0.1, 2.3, i), mat: 6, sub: 0.25, skip: ['ny'] });
      const crack = 1 + Math.min(3, Math.floor(Math.abs(xc) / 0.3));
      m.piece([xc, -0.04, zc], [0.093, 0.04, 0.596], c, 5 - crack, 0, i * 2 + half);
    }
  }
  // the mitre seam (the sag at crack 4 is render's)
  m.box([0, 0.005, 0], [0.03, 0.006, 1.2], { color: rustOn(STEEL, 0.8, 3), mat: 4, sub: 0.3 });
  m.range('mitre_hole', { show: 'broken' });
  for (let i = 0; i < 12; i++) {
    const xc = -1.1 + i * 0.2;
    for (const s of [-1, 1]) {
      const len = 0.06 + hash3(i, s, 11) * 0.42;
      const tilt = (hash3(i, s, 12) - 0.3) * 0.9;
      const zc = s * (1.2 - len / 2);
      m.box([xc, -0.04 - Math.max(0, tilt) * len * 0.5, zc], [0.09, 0.04, len / 2], { rot: rot(0, s * tilt, 0), color: mix(TAR_A, hex('#6a5038'), 0.4), mat: 0, sub: 0.25 });
    }
  }
  for (const s of [-1, 1]) m.box([s * 1.22, -1.0, 0], [0.02, 1.0, 1.2], { color: scale(GATE_T, 0.22), sub: 0.4 });
  for (const s of [-1, 1]) m.box([0, -1.0, s * 1.22], [1.2, 1.0, 0.02], { color: scale(GATE_T, 0.18), sub: 0.4 });
  m.quad([-1.2, -2.0, 1.2], [2.4, 0, 0], [0, 0, -2.4], { color: hex('#020304'), sub: 0.6 });
  // the sea-side rail over the hole, bent down
  m.cyl([-1, 0.95, -1.15], [1, -0.3, 0.04], 0.03, { seg: 8, color: rustOn(STEEL, 0.5, 1.2), mat: 4, caps: false });
  m.cyl([0, 0.65, -1.11], [1, 0.3, -0.04], 0.03, { seg: 8, color: rustOn(STEEL, 0.5, 1.2), mat: 4, caps: false });

  // ---- rails: camera side (top bar 1.1 m, posts every 2 m) and sea side (low)
  m.range('structure_casts');
  // camera-side rail only outside the walls: inside them it crossed the fighters' legs (render's note)
  for (const s of [-1, 1]) {
    for (const x of [7, 9, 11]) m.cyl([s * x, 0, 1.15], [0, 1.12, 0], 0.03, { seg: 8, color: IRON, mat: 4 });
    m.cyl([s * 7, 1.1, 1.15], [s * 4, 0, 0], 0.024, { seg: 8, color: IRON, mat: 4, caps: false });
    m.cyl([s * 7, 0.55, 1.15], [s * 4, 0, 0], 0.018, { seg: 6, color: IRON, mat: 4, caps: false });
  }
  for (let x = -10; x <= 10; x += 2) m.cyl([x, 0, -1.15], [0, 0.95, 0], 0.035, { seg: 8, color: rustOn(STEEL, 0.6, 3, x), mat: 4 });
  m.cyl([-11, 0.95, -1.15], [10, 0, 0], 0.03, { seg: 8, color: rustOn(STEEL, 0.5, 1.2), mat: 4, caps: false });
  m.cyl([1, 0.95, -1.15], [10, 0, 0], 0.03, { seg: 8, color: rustOn(STEEL, 0.5, 1.2), mat: 4, caps: false });
  m.range('mitre_deck', { show: 'intact' });
  m.cyl([-1, 0.95, -1.15], [2, 0, 0], 0.03, { seg: 8, color: rustOn(STEEL, 0.5, 1.2), mat: 4, caps: false });
  m.range('structure_casts');
  m.cyl([-11, 0.5, -1.15], [22, 0, 0], 0.02, { seg: 6, color: rustOn(STEEL, 0.5, 1.2, 9), mat: 4, caps: false });
  // mitre post (where the two gate leaves meet)
  m.box([0, 0.75, -1.05], [0.1, 0.75, 0.1], { color: rustOn(IRON, 0.4, 2), mat: 4, sub: 0.3, skip: ['ny'] });
  m.box([0, 1.53, -1.05], [0.14, 0.03, 0.14], { color: BRASS, mat: 4, sub: 0.3 });
  // bollards and a hawser coil (left foreground)
  for (const x of [-7.6, 7.6]) {
    m.cyl([x, 0, 0.85], [0, 0.42, 0], 0.13, { seg: 10, color: IRON, mat: 4 });
    m.cyl([x, 0.42, 0.85], [0, 0.05, 0], 0.17, { seg: 10, color: IRON, mat: 4 });
  }
  for (let k = 0; k < 4; k++) m.torus([-4.4, 0.04 + k * 0.055, 0.85], [0, 1, 0], 0.26 - k * 0.012, 0.03, { seg: 14, side: 5, color: vary(HAWSER, 0.15, 6, k) });

  // ---- capstan houses at the walls (x ±6.3 .. ±7.9): granite blocks, painted door, lamp, capstan on the roof
  for (const s of [-1, 1]) {
    const xi = s * 6.3, xo = s * 7.9, xc = (xi + xo) / 2, z0 = -1.7, z1 = 1.5, H = 2.6;
    m.box([xc, H / 2, (z0 + z1) / 2], [0.8, H / 2, (z1 - z0) / 2], { color: MORTAR, sub: 0.8, skip: ['ny'] });
    // block courses on the inner face (normal -s x) and the front face (+z)
    for (let y = 0, row = 0; y < H - 1e-6; y += 0.4, row++) {
      const off = (row & 1) * 0.4;
      for (let z = z0 - off; z < z1; z += 0.8) {
        const za = Math.max(z0, z) + 0.012, zb = Math.min(z1, z + 0.8) - 0.012;
        if (zb - za < 0.05) continue;
        if (Math.abs((za + zb) / 2 + 0.1) < 0.55 && y < 2.0) continue; // the door
        const c = vary(scale(GRANITE, 0.85 + hash3(row, Math.round(z * 10), s) * 0.3), 0.12, 2.5, row);
        const x = xi - s * 0.012;
        if (s > 0) m.quad([x, y + 0.012, za], [0, 0, zb - za], [0, 0.376, 0], { color: c, sub: 0.4 });
        else m.quad([x, y + 0.012, zb], [0, 0, za - zb], [0, 0.376, 0], { color: c, sub: 0.4 });
      }
      for (let x = 0 - off; x < 1.6; x += 0.8) {
        const a = Math.max(0, x) + 0.012, b = Math.min(1.6, x + 0.8) - 0.012;
        if (b - a < 0.05) continue;
        const c = vary(scale(GRANITE, 0.85 + hash3(row, Math.round(x * 10), s + 7) * 0.3), 0.12, 2.5, row + 9);
        const xa = s > 0 ? xi + a : xi - b;
        m.quad([xa, y + 0.012, z1 + 0.012], [b - a, 0, 0], [0, 0.376, 0], { color: c, sub: 0.4 });
      }
    }
    // door (recessed, painted) with a frame
    const zd = -0.1, xd = xi + s * 0.04;
    if (s > 0) m.quad([xd, 0, zd - 0.45], [0, 0, 0.9], [0, 1.95, 0], { color: vary(DOOR, 0.15, 3, s), sub: 0.3 });
    else m.quad([xd, 0, zd + 0.45], [0, 0, -0.9], [0, 1.95, 0], { color: vary(DOOR, 0.15, 3, s), sub: 0.3 });
    m.box([xi - s * 0.01, 2.0, zd], [0.05, 0.06, 0.55], { color: scale(GRANITE, 1.2), sub: 0.3 });
    for (const dz of [-0.5, 0.5]) m.box([xi - s * 0.01, 1.0, zd + dz], [0.05, 1.0, 0.05], { color: scale(GRANITE, 1.15), sub: 0.3 });
    m.box([xi - s * 0.05, 1.0, zd + 0.3], [0.03, 0.03, 0.06], { color: BRASS, mat: 4, sub: 0.3 });
    // roof slab, capstan drum with rope
    m.box([xc, H + 0.08, (z0 + z1) / 2], [0.9, 0.08, (z1 - z0) / 2 + 0.1], { color: scale(GRANITE, 1.1), sub: 0.5 });
    m.cyl([xc, H + 0.16, -0.1], [0, 0.55, 0], 0.32, { seg: 14, color: rustOn(IRON, 0.5, 3), mat: 4 });
    m.cyl([xc, H + 0.71, -0.1], [0, 0.08, 0], 0.42, { seg: 14, color: IRON, mat: 4 });
    for (let k = 0; k < 5; k++) m.torus([xc, H + 0.24 + k * 0.08, -0.1], [0, 1, 0], 0.34, 0.035, { seg: 14, side: 5, color: vary(HAWSER, 0.15, 6, k + s) });
    // caged bulkhead lamp over the door
    m.box([xi - s * 0.08, 2.25, zd], [0.06, 0.09, 0.07], { color: hex('#ffd8a0'), mat: 5, sub: 0.2, seed: 40 + s });
    m.box([xi - s * 0.02, 2.25, zd], [0.02, 0.12, 0.1], { color: IRON, mat: 4, sub: 0.2 });
  }

  // ---- gantry crane: legs outside the walls at ±8.5, the beam across the top of the frame (y 4.6–5.2)
  m.range('gantry');
  for (const s of [-1, 1]) {
    for (const z of [-1.0, 0.7]) {
      m.box([s * 8.5, 1.9, z], [0.16, 3.1, 0.16], { color: streaks(YELLOW, s + z), mat: 4, sub: 0.5, skip: ['ny'] });
      m.box([s * 8.5, -1.25, z], [0.25, 0.08, 0.25], { color: rustOn(STEEL, 0.6), mat: 4, sub: 0.4 });
    }
    // cross bracing between the legs (z) in three bays
    for (let k = 0; k < 3; k++) {
      const y0 = -0.8 + k * 1.8, ang = Math.atan2(1.8, 1.7);
      m.box([s * 8.5, y0 + 0.9, -0.15], [0.05, 1.2, 0.05], { rot: rot(0, (k & 1 ? 1 : -1) * (Math.PI / 2 - ang), 0), color: streaks(YELLOW, k + 3), mat: 4, sub: 0.5 });
      m.box([s * 8.5, y0, -0.15], [0.06, 0.06, 0.85], { color: streaks(YELLOW, k), mat: 4, sub: 0.5 });
    }
  }
  // the beam: I-section (two flanges + web) with a truss of diagonals on the camera side
  m.box([0, 5.17, -0.15], [9.2, 0.04, 0.3], { color: streaks(YELLOW, 1), mat: 4, sub: 0.5 });
  m.box([0, 4.63, -0.15], [9.2, 0.04, 0.3], { color: streaks(YELLOW, 2), mat: 4, sub: 0.5 });
  m.box([0, 4.9, -0.15], [9.2, 0.23, 0.025], { color: streaks(scale(YELLOW, 0.8), 3), mat: 4, sub: 0.4 });
  for (let x = -9; x < 9; x += 0.9) {
    m.box([x + 0.45, 4.9, 0.12], [0.03, 0.31, 0.02], { rot: rot(0, 0, ((Math.round(x / 0.9) & 1) ? 1 : -1) * 0.97), color: streaks(YELLOW, x), mat: 4, sub: 0.5 });
  }
  // rivet heads along the lower flange
  for (let x = -9; x <= 9; x += 0.3) m.box([x, 4.63, 0.16], [0.018, 0.018, 0.012], { color: rustOn(YELLOW, 0.7, 4, x), mat: 4, sub: 0.5, skip: ['nz'] });
  // trolleys over the hooks
  for (const s of [-1, 1]) {
    m.box([s * 2.5, 4.52, -0.15], [0.3, 0.08, 0.22], { color: rustOn(STEEL, 0.5), mat: 4, sub: 0.3 });
    for (const dx of [-0.2, 0.2]) m.cyl([s * 2.5 + dx, 4.52, 0.08], [0, 0, 0.05], 0.06, { seg: 10, color: IRON, mat: 4 });
  }
  // floodlights on arms reaching toward the camera (x -4 and +3, y 4.8, z +1.5), aimed down-forward
  for (const x of [-4, 3]) {
    m.box([x, 4.75, 0.7], [0.05, 0.05, 0.85], { color: streaks(YELLOW, x), mat: 4, sub: 0.4 });
    const r = rot(0, -0.75, 0);
    m.box([x, 4.62, 1.5], [0.28, 0.2, 0.17], { rot: r, color: rustOn(IRON, 0.3), mat: 4, sub: 0.2 });
    m.box([x, 4.5, 1.6], [0.24, 0.02, 0.13], { rot: r, color: SODIUM, mat: 5, sub: 0.15, seed: 60 + x });
  }
  // signal flags: a mast on the right capstan house and a halyard of pennants to the gantry beam
  m.cyl([7.6, 2.75, -0.9], [0, 3.6, 0], 0.035, { seg: 6, color: IRON, mat: 4 });
  m.cyl([6.0, 5.2, -0.6], [1.6, 1.0, -0.3], 0.008, { seg: 4, color: CHAIN, mat: 4, caps: false });
  const FLAG = ['#c8322a', '#e8c030', '#2a5aa8', '#e8e4dc', '#1a1a1a', '#c8322a'].map(hex);
  for (let k = 0; k < 6; k++) {
    const t = (k + 0.5) / 6, px = 6.0 + 1.6 * t, py = 5.2 + 1.0 * t, pz = -0.6 - 0.3 * t;
    const sw = (p) => Math.round(Math.min(1, (py - p[1]) / 0.35) * 255);
    m.quad([px - 0.12, py - 0.36, pz], [0.24, 0, 0], [0, 0.36, 0], { color: FLAG[k], sub: 0.2, sway: sw });
    m.quad([px + 0.12, py - 0.36, pz - 0.002], [-0.24, 0, 0], [0, 0.36, 0], { color: scale(FLAG[k], 0.8), sub: 0.2, sway: sw });
  }

  // ---- objects (each its own range so render can hide, throw or swing it)
  for (const s of [-1, 1]) {
    const id = s < 0 ? 'buoy_post_l' : 'buoy_post_r', x = s * 5;
    m.range(`obj:${id}`, { object: id, pivot: [x, 0, -0.95] });
    m.box([x, 0.68, -0.95], [0.07, 0.68, 0.07], { color: vary(POST, 0.15, 4, s), sub: 0.25, skip: ['ny'] });
    m.box([x, 1.38, -0.95], [0.09, 0.03, 0.09], { color: IRON, mat: 4, sub: 0.2 });
    m.cyl([x, 1.25, -0.87], [0, -0.1, 0], 0.012, { seg: 4, color: HAWSER, caps: false });
    m.torus([x, 0.86, -0.83], [0, 0, 1], 0.27, 0.075, { seg: 20, side: 8, color: (p, n, t) => (Math.floor(t * 8 + 0.5) & 1 ? BUOYRED : CORK) });
    m.cyl([x - 0.04, 0.55, -0.76], [0.08, 0, 0], 0.01, { seg: 4, color: HAWSER, caps: false });
  }
  for (const s of [-1, 1]) {
    const id = s < 0 ? 'cargo_hook_l' : 'cargo_hook_r', x = s * 2.5, z = -0.15;
    m.range(`obj:${id}`, { object: id, pivot: [x, 4.5, z] });
    chainLinks(m, x, z, 4.45, 2.62, true);
    m.box([x, 2.52, z], [0.1, 0.1, 0.07], { color: rustOn(IRON, 0.5, 5), mat: 4, sub: 0.2, sway: 230 });
    m.cyl([x, 2.42, z], [0, -0.08, 0], 0.025, { seg: 6, color: IRON, mat: 4, sway: 240 });
    m.torus([x + 0.06, 2.22, z], [0, 0, 1], 0.12, 0.032, { seg: 14, side: 6, color: rustOn(IRON, 0.6, 6), mat: 4, sway: 255 });
  }
  {
    const x = 0, z = -0.72, yc = 0.95;
    m.range('obj:sluice_wheel', { object: 'sluice_wheel', pivot: [x, yc, z] });
    m.box([x, 0.42, -0.86], [0.09, 0.42, 0.09], { color: rustOn(IRON, 0.4, 3), mat: 4, sub: 0.3, skip: ['ny'] });
    m.cyl([x, yc, -0.86], [0, 0, 0.16], 0.035, { seg: 8, color: IRON, mat: 4 });
    m.torus([x, yc, z], [0, 0, 1], 0.4, 0.028, { seg: 24, side: 6, color: IRON, mat: 4 });
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      m.cyl([x, yc, z], [Math.cos(a) * 0.38, Math.sin(a) * 0.38, 0], 0.016, { seg: 5, color: IRON, mat: 4, caps: false });
      m.cyl([x + Math.cos(a) * 0.4, yc + Math.sin(a) * 0.4, z], [Math.cos(a) * 0.08, Math.sin(a) * 0.08, 0], 0.02, { seg: 5, color: BRASS, mat: 4 });
    }
    m.cyl([x, yc, z - 0.04], [0, 0, 0.09], 0.07, { seg: 12, color: BRASS, mat: 4 });
  }

  // ---- the sea (material 1): rows spaced wider with distance
  m.range('sea', { casts: false });
  {
    const rows = [];
    for (let z = -1.3, dz = 0.35; z > -232; z -= dz, dz *= 1.09) rows.push(z);
    const cols = 90;
    const base = m.vertexCount;
    for (const z of rows) {
      const half = Math.min(135, 30 + (-z) * 0.62);
      for (let i = 0; i <= cols; i++) {
        const x = -half + (2 * half * i) / cols;
        const foam = z > -3 ? 0.25 : 0;
        m.vert([x, -1.2, z], [0, 1, 0], mix(SEA, hex('#c8d8e0'), foam * hash3(i, Math.round(z * 10), 1)), 1, (i * 7) & 255, 0);
      }
    }
    for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < cols; i++) {
      const a = base + j * (cols + 1) + i, b = a + 1, c = a + cols + 1, d = c + 1;
      m.tri(a, b, d); m.tri(a, d, c);
    }
  }

  // ---- mid back: breakwater, moored buoys, far quay, lock house, the tide clock
  m.range('backdrop', { casts: false, far: true });
  m.box([-18, -0.85, -22], [26, 0.45, 1.4], { color: vary(STONE_FAR, 0.2, 0.6, 2), sub: 2.5, skip: ['ny'] });
  m.cyl([8, -1.3, -22], [0, 0.9, 0], 1.6, { seg: 14, color: vary(STONE_FAR, 0.2, 0.6, 3), sub: 2 });
  m.cyl([8, -0.4, -22], [0, 3.3, 0], 0.12, { seg: 6, color: IRON, mat: 4 });
  m.box([8, 3.0, -22], [0.18, 0.2, 0.18], { color: hex('#7aff9a'), mat: 5, sub: 0.2, seed: 77 });
  for (const [x, z, c] of [[-12, -13, '#ff5a3a'], [6, -11, '#7aff9a'], [17, -29, '#ffb040'], [-29, -31, '#ff5a3a']]) {
    m.cyl([x, -1.5, z], [0, 1.1, 0], 0.45, { seg: 10, color: BUOYRED, sub: 1 });
    m.cyl([x, -0.4, z], [0, 0.9, 0], 0.06, { seg: 5, color: IRON, mat: 4 });
    m.box([x, 0.58, z], [0.1, 0.1, 0.1], { color: hex(c), mat: 5, sub: 0.2, seed: (x * 3) & 255 });
  }
  // far quay wall and its top, bollards
  m.box([-30, -0.5, -41], [42, 0.7, 1.2], { color: vary(STONE_FAR, 0.18, 0.4, 4), sub: 3, skip: ['ny'] });
  for (let x = -60; x <= 10; x += 7) m.cyl([x, 0.2, -40.2], [0, 0.6, 0], 0.25, { seg: 8, color: SIL });
  // lock house: stone box with a pitched roof and lit windows
  {
    const x = -12, z = -44, w = 3.2, h = 4.6, d = 2.6;
    m.box([x, 0.2 + h / 2, z], [w, h / 2, d], { color: vary(STONE, 0.15, 0.8, 5), sub: 1.2, skip: ['ny'] });
    m.quad([x - w - 0.2, 0.2 + h, z + d + 0.3], [2 * w + 0.4, 0, 0], [0, 1.8, -(d + 0.3)], { color: hex('#2a2422'), sub: 1.2 });
    m.quad([x + w + 0.2, 0.2 + h, z - d - 0.3], [-(2 * w + 0.4), 0, 0], [0, 1.8, d + 0.3], { color: hex('#2a2422'), sub: 1.2 });
    for (const wx of [-2.0, -0.7, 0.7, 2.0]) for (const wy of [2.6, 4.4]) {
      if (hash3(wx * 10, wy * 10, 5) < 0.35) continue;
      m.quad([x + wx - 0.35, 0.2 + wy - 0.5, z + d + 0.02], [0.7, 0, 0], [0, 1.0, 0], { color: hash3(wx, wy, 1) < 0.8 ? WIN : WIN2, mat: 2, sub: 1, seed: Math.round(hash3(wx, wy, 2) * 255) });
    }
    m.quad([x + 1.4 - 0.4, 0.2 + 2.6 - 0.5, z + d + 0.025], [0.8, 0, 0], [0, 1.1, 0], { color: WIN, mat: 5, sub: 1, seed: 90 }); // keeper's window
  }
  // tide clock tower: x -22, z -41, face at y 9-12
  {
    const x = -15, z = -42, hw = 1.6, fy = 8.2;
    m.box([x, 0.2 + 5.6, z], [hw, 5.6, hw], { color: vary(STONE, 0.16, 0.9, 6), sub: 1.2, skip: ['ny'] });
    m.box([x, 11.7, z], [hw + 0.25, 0.3, hw + 0.25], { color: scale(STONE, 1.15), sub: 1 });
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) m.box([x + dx * 1.3, 12.9, z + dz * 1.3], [0.18, 0.9, 0.18], { color: STONE, sub: 1 });
    m.cyl([x, 13.8, z], [0, 2.0, 0], 2.2, { rad1: 0.1, seg: 12, color: hex('#2a3a3a'), mat: 4, sub: 1 });
    m.cyl([x, 13.4, z], [0, -0.9, 0], 0.5, { rad1: 0.75, seg: 12, color: MERID, mat: 4, sub: 0.5 }); // the bell
    m.cyl([x, fy, z + hw + 0.01], [0, 0, 0.05], 1.5, { seg: 28, color: FACE, mat: 5, seed: 100 });
    m.torus([x, fy, z + hw + 0.07], [0, 0, 1], 1.5, 0.06, { seg: 28, side: 4, color: MERID, mat: 4 });
    m.box([x, fy, z + hw + 0.08], [1.45, 0.025, 0.01], { color: MERID, mat: 4, sub: 1 }); // the meridian line
    m.range('life:tide_clock', { casts: false, far: true, pivot: [x, fy, z + hw + 0.1] });
    m.box([x, fy + 0.55, z + hw + 0.11], [0.06, 0.55, 0.01], { color: hex('#1a1410'), sub: 1 });
    m.box([x, fy + 0.08, z + hw + 0.11], [0.12, 0.12, 0.012], { color: hex('#1a1410'), sub: 1 });
    m.range('backdrop', { casts: false, far: true });
  }

  // ---- far: lighthouse, ships at anchor, the city of Saltmarrow, hills
  {
    const x = 45, z = -170;
    m.cyl([x, -2, z], [0, 3, 0], 7, { rad1: 5, seg: 12, color: hex('#1a1e22'), sub: 4 });
    for (let k = 0; k < 4; k++) m.cyl([x, 1 + k * 6, z], [0, 6, 0], 2.6 - k * 0.2, { rad1: 2.4 - k * 0.2, seg: 14, color: k & 1 ? hex('#8a2a22') : TOWER, sub: 3, caps: false });
    m.cyl([x, 25, z], [0, 0.4, 0], 2.6, { seg: 14, color: IRON, mat: 4 });
    m.cyl([x, 25.4, z], [0, 2.2, 0], 1.5, { seg: 14, color: hex('#fff0c0'), mat: 5, seed: 120, caps: false });
    m.cyl([x, 27.6, z], [0, 1.4, 0], 1.8, { rad1: 0.2, seg: 14, color: hex('#1a1a1a'), mat: 4 });
  }
  for (const [x, z, L, seed] of [[-62, -110, 42, 1], [22, -132, 30, 2], [88, -150, 52, 3]]) {
    m.box([x, -0.2, z], [L / 2, 2.2, 4], { color: SIL, sub: 6 });
    m.box([x + L * 0.25, 3.5, z], [L * 0.12, 1.6, 3], { color: SIL, sub: 4 });
    m.box([x + L * 0.25, 5.8, z], [L * 0.07, 0.8, 2.5], { color: SIL, sub: 3 });
    m.cyl([x - L * 0.2, 2, z], [0, 14, 0], 0.25, { seg: 4, color: SIL, caps: false });
    m.cyl([x + L * 0.1, 2, z], [0, 10, 0], 0.22, { seg: 4, color: SIL, caps: false });
    const r = rng(seed * 77);
    for (let k = 0; k < 18; k++) {
      const lx = x + (r() - 0.5) * L * 0.9, ly = 0.6 + r() * (k < 12 ? 1.2 : 5.5), cz = z + 4.02;
      m.quad([lx - 0.25, ly - 0.25, cz], [0.5, 0, 0], [0, 0.5, 0], { color: r() < 0.8 ? WIN : WIN2, mat: 2, sub: 1, seed: (r() * 255) | 0 });
    }
    m.box([x - L * 0.2, 16.2, z], [0.2, 0.2, 0.2], { color: hex('#ff4030'), mat: 5, sub: 1, seed: seed * 40 });
  }
  {
    const r = rng(9001);
    for (let x = -135; x < 135;) {
      const w = 6 + r() * 14, h = 4 + Math.pow(r(), 1.8) * (Math.abs(x) < 80 ? 20 : 12), z = -190 - r() * 22;
      m.box([x + w / 2, h / 2 - 1.2, z], [w / 2, h / 2, 5], { color: scale(SIL, 0.8 + r() * 0.4), sub: 8, skip: ['ny', 'nz'] });
      if (r() < 0.3) m.quad([x, h - 1.2, z + 5], [w, 0, 0], [-w * 0, 2.5, -5], { color: SIL, sub: 8 });
      const nwx = Math.floor(w / 2.2), nwy = Math.floor(h / 3);
      for (let i = 0; i < nwx; i++) for (let j = 0; j < nwy; j++) {
        if (r() > 0.28) continue;
        m.quad([x + 0.8 + i * 2.2, j * 3 + 0.4, z + 5.02], [1.0, 0, 0], [0, 1.3, 0], { color: r() < 0.85 ? WIN : WIN2, mat: 2, sub: 2, seed: (r() * 255) | 0 });
      }
      x += w + r() * 3;
    }
    // hills: two ridges
    for (const [z, hmax, c, f] of [[-222, 16, '#0b1118', 0.03], [-232, 30, '#090d14', 0.018]]) {
      const base = m.vertexCount, n = 40;
      for (let i = 0; i <= n; i++) {
        const x = -140 + (280 * i) / n, h = 4 + Math.pow(fbm(x * f, z * 0.01, 3, 3), 1.5) * hmax;
        m.vert([x, -1.5, z], [0, 0, 1], hex(c), 0, 0, 0);
        m.vert([x, h, z], [0, 0.3, 0.95], hex(c), 0, 0, 0);
      }
      for (let i = 0; i < n; i++) { const a = base + i * 2; m.tri(a, a + 2, a + 3); m.tri(a, a + 3, a + 1); }
    }
  }
  // ---- sky dome (material 3, procedural in render)
  m.range('sky', { casts: false });
  m.dome(236, { seg: 36, rings: 10 });

  const L = (h, k) => scale(hex(h), k);
  return {
    area: 'gate_walk', mesh: m,
    env: {
      sky: L('#2a3a5e', 0.32), ground: L('#0b1312', 0.12), samples: 28, maxDist: 30, bounce: 1, emissive: 1.2,
      lights: [
        { kind: 'spot', pos: [3, 4.5, 1.6], axis: [-0.15, -1, -0.32], color: SODIUM, range: 14, power: 46, cosIn: 0.9, cosOut: 0.74 },
        { kind: 'spot', pos: [-4, 4.5, 1.6], axis: [0.1, -1, -0.32], color: SODIUM, range: 14, power: 14, cosIn: 0.9, cosOut: 0.74 },
        { kind: 'dir', dir: [0.55, 0.35, -0.76], color: L('#7fa8ff', 0.22) },
        ...[-1, 1].map((s) => ({ kind: 'point', pos: [s * 6.18, 2.25, -0.1], color: hex('#ffd8a0'), range: 5, power: 1.4 })),
        { kind: 'point', pos: [8, 3.0, -21.6], color: hex('#7aff9a'), range: 8, power: 2 },
        { kind: 'point', pos: [-12, 2.8, -41], color: WIN, range: 9, power: 3 },
        { kind: 'point', pos: [-15, 8.2, -39.6], color: FACE, range: 7, power: 3 },
      ],
    },
    moon: { dir: [0.3, 0.14, -0.94], size: 0.8, color: '#dfe8ff', light: [0.55, 0.35, -0.76] },
    lights: [
      { kind: 'spot', pos: [3, 4.5, 1.6], dir: [-0.15, -1, -0.32], hex: '#ffc27a', use: 'halo' },
      { kind: 'spot', pos: [-4, 4.5, 1.6], dir: [0.1, -1, -0.32], hex: '#ffc27a', use: 'halo+key' },
      { kind: 'point', pos: [-6.18, 2.25, -0.1], hex: '#ffd8a0', use: 'halo' },
      { kind: 'point', pos: [6.18, 2.25, -0.1], hex: '#ffd8a0', use: 'halo' },
    ],
    life: [
      { id: 'floodlights_on', emitter: 'lights', pos: [-0.5, 4.5, 1.6], params: { lamps: [[-4, 4.5, 1.6], [3, 4.5, 1.6]] } },
      { id: 'tide_clock', emitter: 'clock', pos: [-15, 8.2, -40.3], params: { range: 'life:tide_clock' } },
      { id: 'tide_clock_bell', emitter: 'clock', pos: [-15, 13.0, -42], params: { bell: true } },
      { id: 'lighthouse_beam', emitter: 'beam', pos: [45, 26.5, -170], params: { period: 9, length: 120 } },
      { id: 'tug', emitter: 'path', pos: [-40, -1.2, -70], params: { to: [40, -1.2, -80], seconds: 90 } },
      { id: 'gulls', emitter: 'birds', pos: [0, 9, -25], params: { count: 12, radius: 18 } },
      { id: 'gulls_lift', emitter: 'birds', pos: [0, 5.3, -0.2], params: { from: 'gantry' } },
      { id: 'sea_spray', emitter: 'spray', pos: [0, -1.2, -1.6], params: { spanX: 10 } },
      { id: 'signal_flags', emitter: 'flags', pos: [6.8, 5.6, -0.75], params: { range: 'gantry' } },
      { id: 'keeper_window', emitter: 'lights', pos: [-11, 2.3, -41.4], params: {} },
      { id: 'moths', emitter: 'motes', pos: [3, 4.3, 1.6], params: { count: 6 } },
      { id: 'seam_spurt', emitter: 'spray', pos: [0, 0, 0], params: { spanX: 1.2, up: true } },
      { id: 'beacon', emitter: 'beacon', pos: [-15, 14.7, -42], params: { color: '#ffb040' } },
      { id: 'deck_fall', emitter: 'debris', pos: [0, 0, 0], params: { pieces: 'breakPieces' } },
    ],
  };
}

// ---------------------------------------------------------------- lock chamber
function chamber() {
  const m = new Mesh();
  const HW = 5.2, ZB = -1.6, ZF = 4.0, TOP = 7.2;

  // ---- floor: granite setts under a skin of sea water (wet floor), then dark water toward the camera
  m.range('floor');
  m.quad([-6.5, -0.04, 1.7], [13, 0, 0], [0, 0, -3.3], { color: scale(SETT, 0.35), mat: 6, sub: 1 });
  for (let z = ZB, row = 0; z < 1.6 - 1e-6; z += 0.2, row++) {
    const off = (row & 1) * 0.13;
    for (let x = -HW - off; x < HW; x += 0.26) {
      const a = Math.max(-HW, x) + 0.012, b = Math.min(HW, x + 0.26) - 0.012;
      if (b - a < 0.04) continue;
      if (Math.abs((a + b) / 2) < 0.55 && z < -0.9) continue; // culvert grate
      const c = vary(scale(SETT, 0.75 + hash3(row, Math.round(x * 20), 3) * 0.5), 0.1, 3, row);
      const e = (hash3(row, Math.round(x * 20), 8) - 0.5) * 0.01;
      m.quad([a, e, z + 0.188], [b - a, 0, 0], [0, 0, -0.176], { color: c, mat: 6, sub: 0.3 });
    }
  }
  // culvert grate in the floor at the gate foot
  m.quad([-0.55, -0.12, -0.9], [1.1, 0, 0], [0, 0, -0.7], { color: hex('#05080a'), sub: 0.5 });
  for (let k = 0; k < 9; k++) m.box([-0.48 + k * 0.12, -0.02, -1.25], [0.02, 0.02, 0.35], { color: rustOn(IRON, 0.6, 5, k), mat: 4, sub: 0.4 });
  m.range('water', { casts: false });
  m.quad([-6.5, -0.1, 8], [13, 0, 0], [0, 0, -6.4], { color: CWATER, mat: 1, sub: 0.6 });
  m.range('floor');
  // a floating plank in the foreground water
  m.box([1.7, -0.06, 2.6], [0.8, 0.03, 0.1], { rot: rot(0.35, 0, 0.02), color: mix(TAR_A, hex('#6a5038'), 0.4), sub: 0.3 });

  // ---- the gate's inner face (back wall): planks, riveted iron bands, weed and barnacles to 2.5 m
  m.range('gate_face_casts');
  m.quad([-6.5, 0, ZB - 0.05], [13, 0, 0], [0, TOP, 0], { color: hex('#120e0b'), sub: 1.5 });
  for (let y = 0, row = 0; y < TOP - 1e-6; y += 0.3, row++) {
    for (let k = 0; k < 3; k++) {
      const x0 = -HW + k * (2 * HW / 3) + ((row & 1) ? 0.4 : 0) * (k === 0 ? 0 : 1), x1 = k === 2 ? HW : -HW + (k + 1) * (2 * HW / 3) + ((row & 1) ? 0.4 : 0);
      const wet = Math.max(0, Math.min(1, (2.6 - y) / 1.4));
      const base = scale(mix(GATE_T, hex('#3a3026'), hash3(row, k, 1)), 0.85 + hash3(row, k, 2) * 0.3);
      const col = (p) => {
        const n = fbm(p[0] * 1.6, p[1] * 2.2, 0.5, 3);
        return mix(base, mix(WEED2, WEED, n), Math.max(0, Math.min(1, wet * 1.3 - 0.2 + (n - 0.5) * 1.2)));
      };
      m.quad([x0 + 0.01, y + 0.012, ZB], [x1 - x0 - 0.02, 0, 0], [0, 0.276, 0], { color: col, sub: 0.28 });
    }
  }
  for (const y of [1.0, 2.6, 4.2, 5.8]) {
    m.box([0, y, ZB + 0.03], [HW, 0.07, 0.03], { color: rustOn(GATE_I, 0.6, 1.4, y), mat: 4, sub: 0.35, skip: ['ny', 'nz'] });
    for (let x = -HW + 0.15; x < HW; x += 0.32) m.box([x, y, ZB + 0.065], [0.018, 0.018, 0.01], { color: rustOn(GATE_I, 0.8, 4, x), mat: 4, sub: 0.5, skip: ['ny', 'nz'] });
  }
  // barnacles in clumps along the old waterline, weed strands that sway
  {
    const r = rng(31337);
    for (let c = 0; c < 16; c++) {
      const cx = (r() * 2 - 1) * (HW - 0.4), cy = 0.08 + r() * 0.55;
      for (let k = 0; k < 11; k++) {
        const x = cx + (r() - 0.5) * 0.45, y = Math.max(0.03, cy + (r() - 0.5) * 0.3), s = 0.012 + r() * 0.02;
        m.cyl([x, y, ZB + 0.003], [0, 0, s * 1.3], s, { rad1: s * 0.4, seg: 5, color: scale(BARN, 0.35 + r() * 0.25), caps: false });
      }
    }
    for (let k = 0; k < 90; k++) {
      const x = (r() * 2 - 1) * (HW - 0.2), y = 0.9 + r() * 1.9, h = 0.3 + r() * 0.6, w = 0.008 + r() * 0.014, zz = ZB + 0.035 + r() * 0.03;
      const lean = (r() - 0.5) * 0.12;
      const col = scale(mix(WEED, WEED2, r()), 0.55 + r() * 0.3);
      const a = m.vert([x - w, y, zz], [0, 0, 1], col, 0, 0, 0), b = m.vert([x + w, y, zz], [0, 0, 1], col, 0, 0, 0);
      const c2 = m.vert([x + lean - w * 0.6, y - h * 0.55, zz + 0.01], [0, 0, 1], col, 0, 0, 120), d2 = m.vert([x + lean + w * 0.6, y - h * 0.55, zz + 0.01], [0, 0, 1], col, 0, 0, 120);
      const e = m.vert([x + lean * 2.2, y - h, zz + 0.02], [0, 0, 1], col, 0, 0, 230);
      m.tri(c2, d2, b); m.tri(c2, b, a); m.tri(e, d2, c2);
    }
  }
  // culvert mouth behind the grate
  m.quad([-0.6, 0, ZB + 0.08], [1.2, 0, 0], [0, 0.65, 0], { color: hex('#040607'), sub: 0.3 });
  m.box([0, 0.66, ZB + 0.03], [0.65, 0.035, 0.03], { color: scale(rustOn(GATE_I, 0.7)([0, 0, 0]), 0.6), mat: 4, sub: 0.3 });

  // ---- side walls (granite blocks running toward the camera), weed lines, mooring rings
  m.range('walls');
  for (const s of [-1, 1]) {
    const x = s * HW;
    m.quad(s < 0 ? [x - 0.02, 0, ZF] : [x + 0.02, 0, ZB], [0, 0, s < 0 ? ZB - ZF : ZF - ZB], [0, TOP, 0], { color: MORTAR, sub: 1.5 });
    for (let y = 0, row = 0; y < TOP - 1e-6; y += 0.45, row++) {
      const off = (row & 1) * 0.5;
      for (let z = ZB - off; z < ZF; z += 1.0) {
        const a = Math.max(ZB, z) + 0.015, b = Math.min(ZF, z + 1.0) - 0.015;
        if (b - a < 0.05) continue;
        const wet = Math.max(0, Math.min(1, (2.4 - y) / 1.2));
        const c = mix(scale(GRANITE, 0.55 + hash3(row, Math.round(z * 10), s) * 0.25), WEED, wet * 0.75);
        const col = vary(c, 0.14, 2.2, row + s);
        if (s < 0) m.quad([x, y + 0.015, b], [0, 0, a - b], [0, 0.42, 0], { color: col, sub: 0.45 });
        else m.quad([x, y + 0.015, a], [0, 0, b - a], [0, 0.42, 0], { color: col, sub: 0.45 });
      }
    }
    for (const [ry, rz] of [[1.5, 0.6], [4.0, 2.6], [1.5, 3.4]]) m.torus([x - s * 0.06, ry, rz], [1, 0, 0], 0.16, 0.025, { seg: 14, side: 5, color: rustOn(IRON, 0.7, 4, rz), mat: 4 });
    // the rung ladders are objects (below); a drain pipe on each wall
    m.cyl([x - s * 0.08, 0, 1.6], [0, TOP, 0], 0.06, { seg: 8, color: rustOn(IRON, 0.6, 2, s), mat: 4, caps: false });
  }

  // ---- overhead: underside of the walkway deck (y 7.0) with the broken hole; the deck beyond it
  m.range('ceiling_hole', { casts: false });
  const ceilQ = (x0, x1, z0, z1, c) => m.quad([x0, 7.0, z0], [x1 - x0, 0, 0], [0, 0, z1 - z0], { color: c, sub: 0.6 });
  ceilQ(-6.5, -1.2, ZB, ZF, scale(GATE_T, 0.8));
  ceilQ(1.2, 6.5, ZB, ZF, scale(GATE_T, 0.8));
  ceilQ(-1.2, 1.2, -0.3, ZF, scale(GATE_T, 0.8));
  for (let x = -6; x <= 6; x += 2) m.box([x, 6.85, (ZB + ZF) / 2], [0.08, 0.15, (ZF - ZB) / 2], { color: rustOn(STEEL, 0.6, 1, x), mat: 4, sub: 0.6, skip: ['py'] });
  for (let i = 0; i < 7; i++) {
    const x = -1.05 + i * 0.35, len = 0.4 + hash3(i, 2, 2) * 0.9, a = 0.5 + hash3(i, 3, 3) * 0.9;
    m.box([x, 7.0 - Math.sin(a) * len / 2, -0.3 - Math.cos(a) * len / 2 + 0.1], [0.09, 0.03, len / 2], { rot: rot(0, a, (hash3(i, 4, 4) - 0.5) * 0.4), color: mix(TAR_A, hex('#6a5038'), 0.3), sub: 0.3 });
  }
  m.range('sky_hole', { casts: false });
  m.quad([-1.4, 12, -1.8], [2.8, 0, 0], [0, 0, 1.7], { color: [0.1, 0.1, 0.15], mat: 3, sub: 2 });
  // bake-only: the rest of the lock toward (and behind) the camera, so the bake sees an enclosed chamber
  m.range('bake_enclosure', { bakeOnly: true });
  m.quad([-6.5, 0, 9], [0, 0, -5], [0, TOP, 0], { color: scale(GRANITE, 0.4), sub: 2 });
  m.quad([6.5, 0, 4], [0, 0, 5], [0, TOP, 0], { color: scale(GRANITE, 0.4), sub: 2 });
  m.quad([6.5, 0, 9], [-13, 0, 0], [0, TOP, 0], { color: scale(GRANITE, 0.4), sub: 2 });
  m.quad([-6.5, 7.0, 4], [13, 0, 0], [0, 0, 5], { color: scale(GATE_T, 0.8), sub: 2 });

  // ---- the fallen work lamp (x -3.6) and its cable
  m.range('lamp');
  {
    const x = -3.6, r = rot(0.5, 0, 1.15);
    m.box([x, 0.18, -0.9], [0.22, 0.16, 0.14], { rot: r, color: rustOn(IRON, 0.4), mat: 4, sub: 0.15 });
    m.box([x + 0.14, 0.26, -0.86], [0.03, 0.12, 0.11], { rot: r, color: LAMPW, mat: 5, sub: 0.1, seed: 140 });
    m.cyl([x - 0.15, 0.1, -1.0], [-0.8, 0.0, -0.5], 0.02, { seg: 5, color: CHAIN, caps: false });
    m.cyl([x - 0.95, 0.1, -1.5], [0, 5.5, 0.0], 0.02, { seg: 5, color: CHAIN, caps: false });
  }

  // ---- Saltmarrow's strand: a coiled thread of pale light in the water at the gate foot
  m.range('life:strand', { casts: false, pivot: [0.5, 0.03, -1.2] });
  {
    let prev = null;
    for (let k = 0; k <= 60; k++) {
      const t = k / 60, a = t * Math.PI * 2 * 5, x = -0.6 + 2.0 * t + Math.cos(a) * 0.16, z = -1.3 + Math.sin(a) * 0.13 + Math.sin(t * 4) * 0.05, y = 0.025 + Math.sin(a) * 0.012;
      if (prev) m.cyl(prev, [x - prev[0], y - prev[1], z - prev[2]], 0.011, { seg: 5, color: STRAND, mat: 5, seed: (k * 9) & 255, caps: false });
      prev = [x, y, z];
    }
  }

  // ---- objects
  for (const s of [-1, 1]) {
    const id = s < 0 ? 'rung_ladder_l' : 'rung_ladder_r', x = s * 4.4;
    m.range(`obj:${id}`, { object: id, pivot: [x, 0, ZB + 0.12] });
    for (const dx of [-0.22, 0.22]) m.cyl([x + dx, 0.1, ZB + 0.14], [0, 6.85, 0], 0.025, { seg: 6, color: rustOn(IRON, 0.6, 2, dx), mat: 4 });
    for (let y = 0.4; y < 6.9; y += 0.32) m.cyl([x - 0.22, y, ZB + 0.14], [0.44, 0, 0], 0.018, { seg: 6, color: rustOn(IRON, 0.7, 4, y), mat: 4, caps: false });
    for (const y of [0.6, 3.4, 6.2]) for (const dx of [-0.22, 0.22]) m.box([x + dx, y, ZB + 0.07], [0.015, 0.015, 0.07], { color: IRON, mat: 4, sub: 0.2 });
  }
  for (const s of [-1, 1]) {
    const id = s < 0 ? 'fish_crate_l' : 'fish_crate_r', x = s * 2.4, z = -0.8;
    m.range(`obj:${id}`, { object: id, pivot: [x, 0, z] });
    for (let k = 0; k < 4; k++) {
      m.box([x, 0.05 + k * 0.11, z + 0.26], [0.35, 0.04, 0.012], { color: vary(CRATE, 0.12, 5, k), sub: 0.3 });
      m.box([x, 0.05 + k * 0.11, z - 0.26], [0.35, 0.04, 0.012], { color: vary(CRATE, 0.12, 5, k + 4), sub: 0.3 });
      m.box([x + 0.34, 0.05 + k * 0.11, z], [0.012, 0.04, 0.25], { color: vary(CRATE, 0.12, 5, k + 8), sub: 0.3 });
      m.box([x - 0.34, 0.05 + k * 0.11, z], [0.012, 0.04, 0.25], { color: vary(CRATE, 0.12, 5, k + 12), sub: 0.3 });
    }
    for (const dx of [-0.33, 0.33]) for (const dz of [-0.25, 0.25]) m.box([x + dx, 0.22, z + dz], [0.025, 0.22, 0.025], { color: scale(CRATE, 0.7), sub: 0.3 });
    m.box([x, 0.38, z], [0.33, 0.02, 0.24], { color: vary(ICE, 0.1, 8, s), sub: 0.15 });
    const r = rng(s > 0 ? 55 : 66);
    for (let k = 0; k < 7; k++) {
      const fx = x + (r() - 0.5) * 0.5, fz = z + (r() - 0.5) * 0.3, yaw = r() * Math.PI;
      m.box([fx, 0.42, fz], [0.12, 0.025, 0.035], { rot: rot(yaw, 0, 0), color: scale(FISH, 0.8 + r() * 0.4), mat: 4, sub: 0.2 });
    }
  }
  {
    const x = 0, y = 0.9, z = ZB + 0.18;
    m.range('obj:tide_valve', { object: 'tide_valve', pivot: [x, y, z] });
    m.cyl([x, y, ZB], [0, 0, 0.2], 0.05, { seg: 8, color: IRON, mat: 4 });
    m.torus([x, y, z], [0, 0, 1], 0.36, 0.03, { seg: 24, side: 6, color: rustOn(IRON, 0.5, 4), mat: 4 });
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + 0.3;
      m.cyl([x, y, z], [Math.cos(a) * 0.34, Math.sin(a) * 0.34, 0], 0.016, { seg: 5, color: IRON, mat: 4, caps: false });
    }
    m.cyl([x, y, z - 0.03], [0, 0, 0.08], 0.07, { seg: 12, color: BRASS, mat: 4 });
    m.box([x, y - 0.55, ZB + 0.05], [0.12, 0.25, 0.05], { color: rustOn(GATE_I, 0.6), mat: 4, sub: 0.2 });
  }

  const L = (h, k) => scale(hex(h), k);
  return {
    area: 'chamber', mesh: m,
    env: {
      sky: L('#5a78a8', 0.6), ground: L('#0a1610', 0.1), samples: 28, maxDist: 16, bounce: 1, emissive: 1.5,
      floor: L('#16303a', 0.012),
      lights: [
        { kind: 'point', pos: [-3.38, 0.3, -0.78], color: LAMPW, range: 9, power: 5 },
        { kind: 'spot', pos: [0.2, 10.5, -0.7], axis: [-0.05, -1, -0.12], color: L('#9ab8ff', 1), range: 16, power: 60, cosIn: 0.985, cosOut: 0.95, noShadow: false },
        { kind: 'point', pos: [0.5, 0.06, -1.2], color: STRAND, range: 3, power: 0.6 },
      ],
    },
    moon: { dir: [0.15, 0.9, 0.4], size: 1.0, color: '#dfe8ff' },
    lights: [
      { kind: 'point', pos: [-3.38, 0.3, -0.78], hex: '#ff9a4a', use: 'halo+rim' },
      { kind: 'spot', pos: [0.2, 10.5, -0.7], dir: [-0.05, -1, -0.12], hex: '#9ab8ff', use: 'shaft' },
    ],
    life: [
      { id: 'strand', emitter: 'strand', pos: [0.5, 0.03, -1.2], params: { range: 'life:strand' } },
      { id: 'moon_shaft', emitter: 'shaft', pos: [0, 7.0, -0.9], params: { to: [-0.3, 0, -0.4], radius: 1.1, color: '#9ab8ff' } },
      { id: 'leak_jets', emitter: 'jets', pos: [0, 2.0, ZB + 0.05], params: { at: [[-4.1, 1.0], [-3.2, 2.6], [-2.2, 4.2], [-1.4, 1.0], [-0.6, 5.8], [0.9, 2.6], [1.6, 1.0], [2.3, 4.2], [3.1, 2.6], [3.8, 5.8], [4.6, 1.0], [-4.7, 4.2]] } },
      { id: 'stranded_fish', emitter: 'motes', pos: [0, 0.02, 0.8], params: { count: 4 } },
      { id: 'crabs', emitter: 'path', pos: [-4.8, 0, 0.4], params: { to: [4.8, 0, 0.4] } },
      { id: 'drips', emitter: 'drips', pos: [0, 7.0, 0.8], params: { count: 20, spanX: 5 } },
      { id: 'surge', emitter: 'spray', pos: [0, 0.4, ZB + 0.1], params: { from: 'culvert' } },
      { id: 'beacon', emitter: 'beacon', pos: [0, 12, -0.9], params: { color: '#ffb040', through: 'hole' } },
      { id: 'seam_burst', emitter: 'jets', pos: [0, 3.4, ZB + 0.05], params: { all: true } },
    ],
  };
}

export function build() { return [gateWalk(), chamber()]; }
