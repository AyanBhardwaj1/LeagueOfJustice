// Glacier station (Rimeholt, polar night, aurora): the survey deck, and the blue crevasse 8 m below it.
// Follows docs/stages/glacier_station.md. Metres, area-local. Owner: stages.
import { Mesh, hex, mix, scale, vary, hash3, fbm, rng, rot } from '../geom.mjs';

// ---------------------------------------------------------------- palette
const SNOW = hex('#c8d4e4'), SNOW_S = hex('#8a9ab4'), ICE = hex('#7aa8d0'), ICE_D = hex('#2a5a8a'), ICE_DEEP = hex('#123a6a');
const STEEL = hex('#4a5058'), STEEL_D = hex('#2a2e34'), ORANGE = hex('#d8641e'), HUT = hex('#2a2c30'), HUT_T = hex('#3a3430');
const WORK = hex('#e8f0ff'), WARM = hex('#ffc27a'), AURORA = hex('#6cffc1'), AUR_V = hex('#b48cff'), ROCK = hex('#22262e');
const SIL = hex('#0a0e16'), WIN = hex('#ffd08a'), STRAND = hex('#ffe8b0');

const snowCol = (seed = 0) => (p, n) => {
  const up = Math.max(0, n[1]);
  return scale(mix(SNOW_S, SNOW, 0.35 + up * 0.65), 0.92 + fbm(p[0] * 0.8 + seed, p[1], p[2] * 0.8, 2) * 0.16);
};
const iceCol = (deep = 1) => (p) => {
  const band = fbm(p[0] * 0.2, p[1] * 1.4 + p[0] * 0.05, p[2] * 0.3, 3);
  return scale(mix(ICE_D, ICE, band), deep);
};

// ---------------------------------------------------------------- survey deck
function deck() {
  const m = new Mesh();
  const ZB = -2.2, ZF = 2.2, PW = 1.5; // panel width along x

  // ---- the ice the deck stands on, seen through the grating, and the frame
  const iceUnder = (x0, x1) => m.grid([x0, -0.32, ZF + 0.6], [x1 - x0, 0, 0], [0, 0, ZB - ZF - 0.8], { disp: (p) => (fbm(p[0] * 0.5, 0, p[2] * 0.5, 2) - 0.5) * 0.06, color: (p) => scale(mix(ICE_DEEP, ICE_D, fbm(p[0] * 1.3, 2, p[2] * 1.3, 2)), 0.9), mat: 6, sub: 0.5 });
  m.range('ice_under');
  iceUnder(-14, -PW); iceUnder(PW, 14);
  m.range('deck_casts');
  const panel = (x0, rangeName, pieces) => {
    // bearing bars along x every 0.11 m, cross rods along z every 0.3 m, a channel frame
    for (let z = ZB + 0.08; z < ZF - 0.04; z += 0.11) m.box([x0 + PW / 2, -0.03, z], [PW / 2 - 0.02, 0.03, 0.007], { color: vary(STEEL, 0.12, 1.4, z * 10), mat: 4, sub: 0.5, skip: ['ny', 'px', 'nx'] });
    for (let x = x0 + 0.15; x < x0 + PW - 0.05; x += 0.3) m.box([x, -0.012, 0], [0.006, 0.012, ZF - 0.04], { color: STEEL_D, mat: 4, sub: 0.5, skip: ['ny', 'pz', 'nz'] });
    for (const z of [ZB + 0.02, ZF - 0.02]) m.box([x0 + PW / 2, -0.045, z], [PW / 2, 0.045, 0.02], { color: STEEL_D, mat: 4, sub: 0.5, skip: ['ny'] });
    for (const xe of [x0 + 0.015, x0 + PW - 0.015]) m.box([xe, -0.045, 0], [0.016, 0.045, ZF], { color: STEEL_D, mat: 4, sub: 0.5, skip: ['ny'] });
    if (pieces) for (let k = 0; k < 6; k++) {
      const z0 = ZB + k * (ZF - ZB) / 6, cz = z0 + (ZF - ZB) / 12;
      m.piece([x0 + PW / 2, -0.03, cz], [PW / 2 - 0.02, 0.03, (ZF - ZB) / 12 - 0.01], STEEL, 1 + ((k + (x0 < 0 ? 0 : 2)) % 4), 0, (k * 37 + x0 * 10) & 255);
    }
  };
  for (let x0 = -12; x0 < 12 - 0.01; x0 += PW) if (Math.abs(x0 + PW / 2) > PW) panel(x0, 'deck_casts', false);
  // toe plates along both long edges, safety orange
  for (const z of [ZB - 0.02, ZF + 0.02]) m.box([0, 0.05, z], [12, 0.05, 0.008], { color: (p) => mix(ORANGE, STEEL_D, Math.max(0, fbm(p[0] * 2, 1, z, 2) - 0.6) * 2), sub: 0.5 });
  m.range('deck_intact', { show: 'intact' });
  panel(-PW, 'deck_intact', true); panel(0, 'deck_intact', true);
  iceUnder(-PW, PW);
  m.range('deck_broken', { show: 'broken' });
  {
    const r = rng(55);
    // torn bar ends hanging into the hole, the frame channels bent down
    for (const s of [-1, 1]) for (let z = ZB + 0.08; z < ZF - 0.04; z += 0.11) {
      const L = 0.1 + r() * 0.35, a = 0.4 + r() * 0.9;
      m.box([s * (PW - Math.cos(a) * L / 2), -Math.sin(a) * L / 2 - 0.02, z], [L / 2, 0.025, 0.007], { rot: rot(0, 0, s * a), color: STEEL, mat: 4, sub: 0.5 });
    }
    // the hole: ice walls going down 8 m into the crevasse, glowing blue
    for (const s of [-1, 1]) m.grid(s < 0 ? [-PW - 0.02, -8, ZF] : [PW + 0.02, -8, ZB], [0, 0, s < 0 ? ZB - ZF : ZF - ZB], [0, 7.7, 0], { disp: (p) => (fbm(p[1] * 0.9, p[2] * 1.2, s, 3) - 0.5) * 0.3, color: iceCol(0.9), mat: 7, sub: 0.5 });
    m.grid([-PW, -8, ZB - 0.02], [2 * PW, 0, 0], [0, 7.7, 0], { disp: (p) => (fbm(p[0] * 1.2, p[1] * 0.9, 3, 3) - 0.5) * 0.3, color: iceCol(0.8), mat: 7, sub: 0.5 });
    m.quad([-PW, -8, ZF], [2 * PW, 0, 0], [0, 0, ZB - ZF], { color: scale(ICE_DEEP, 0.5), mat: 6, sub: 1 });
  }
  // back rail: low, dark, behind the fight (top bar 1.0 m), posts every 1.5 m; nothing on the camera side
  m.range('rail_casts');
  for (let x = -11.25; x <= 11.3; x += 1.5) m.box([x, 0.5, ZB - 0.06], [0.02, 0.5, 0.02], { color: STEEL_D, mat: 4, sub: 0.5 });
  for (const y of [0.5, 1.0]) m.cyl([-11.3, y, ZB - 0.06], [22.6, 0, 0], 0.018, { seg: 6, color: y > 0.9 ? scale(ORANGE, 0.6) : STEEL_D, mat: 4, sub: 0.6 });

  // ---- snow banks: the walls at ±6 and the drifts along the back
  m.range('snow_casts');
  for (const s of [-1, 1]) {
    // a rounded drift: rises steeply from the deck edge and rolls over, lumpy, wind-scoured on the fight side
    m.grid([s * 5.92, 0, s < 0 ? 2.9 : -3.6], [0, 0, s < 0 ? -6.5 : 6.5], [s * 4.5, 0, 0], {
      disp: (p) => { const d = Math.max(0, Math.abs(p[0]) - 5.92); return 1.9 * (1 - Math.exp(-d * 2.6)) * (0.85 + 0.3 * fbm(p[2] * 0.5, s, 1, 2)) + (fbm(p[0] * 1.3, p[2] * 1.3, s + 3, 3) - 0.5) * 0.25 * Math.min(1, d * 2); },
      color: snowCol(s), sub: 0.2, maxSeg: 40 });
  }
  m.grid([-16, 0, ZB - 0.25], [32, 0, 0], [0, 0, -12], { disp: (p) => (fbm(p[0] * 0.3, 2, p[2] * 0.3, 3) - 0.4) * 0.9 * Math.min(1, (-p[2] - 2.6) / 3), color: snowCol(9), sub: 0.6 });

  // ---- huts behind: dark-painted timber and steel, snow on the roofs, folding storm shutters closed
  m.range('huts_casts');
  const hut = (x0, x1, zf, zb, h, seed, slit) => {
    const cx = (x0 + x1) / 2, cz = (zf + zb) / 2, hx = (x1 - x0) / 2, hz = (zf - zb) / 2;
    m.box([cx, h / 2, cz], [hx, h / 2, hz], { color: (p) => scale(vary(HUT, 0.15, 1.2, seed)(p), 0.85 + 0.3 * Math.abs(Math.sin(p[1] * 9.5))), sub: 0.3, skip: ['ny'] });
    for (const x of [x0, x1]) m.box([x, h / 2, zf], [0.05, h / 2 + 0.02, 0.05], { color: STEEL, mat: 4, sub: 0.4 });
    // roof slab and its snow
    m.box([cx, h + 0.08, cz], [hx + 0.25, 0.08, hz + 0.3], { color: STEEL_D, mat: 4, sub: 0.4 });
    m.grid([x0 - 0.25, h + 0.16, zf + 0.3], [x1 - x0 + 0.5, 0, 0], [0, 0, zb - zf - 0.6], { disp: (p) => 0.18 + (fbm(p[0], 1, p[2], 2) - 0.5) * 0.12 - Math.pow(Math.max(0, Math.abs(p[0] - cx) - hx + 0.3), 2) * 2, color: snowCol(seed), sub: 0.3 });
    // shuttered windows (steel shutters, slats); one slit of warm light where a scientist watches
    for (let x = x0 + 0.8; x < x1 - 0.6; x += 1.4) {
      m.box([x, h * 0.6, zf + 0.04], [0.42, 0.36, 0.03], { color: (p) => scale(STEEL, 0.7 + 0.3 * Math.abs(Math.sin(p[1] * 34))), mat: 4, sub: 0.2 });
      if (slit && Math.abs(x - slit) < 0.5) m.quad([x - 0.3, h * 0.6 + 0.05, zf + 0.075], [0.6, 0, 0], [0, 0.03, 0], { color: scale(WARM, 0.5), mat: 5, sub: 0.3, seed: 44 });
    }
  };
  hut(-2.6, 2.6, -3.0, -6.0, 2.8, 3, -1.4);
  hut(-7.6, -4.0, -4.2, -7.0, 2.4, 5, 0);
  hut(6.6, 10.4, -3.6, -6.6, 2.6, 7, 8.0);
  // the storm shutter housing above the deck on the centre hut (the object is the shutter itself)
  m.box([0, 2.62, -2.88], [1.3, 0.14, 0.12], { color: scale(ORANGE, 0.7), mat: 4, sub: 0.3 });
  // drill tower: a lattice mast with the rig, the turning lamp at the top
  m.range('tower', { casts: false });
  {
    const x = 4.4, z = -5.6, H = 12, w0 = 1.1, w1 = 0.45;
    const leg = (sx, sz) => m.cyl([x + sx * w0, 0, z + sz * w0], [sx * (w1 - w0), H, sz * (w1 - w0)], 0.05, { seg: 6, color: scale(ORANGE, 0.6), mat: 4, caps: false, sub: 1 });
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) leg(sx, sz);
    for (let k = 0; k < 10; k++) {
      const t0 = k / 10, t1 = (k + 1) / 10, wA = w0 + (w1 - w0) * t0, wB = w0 + (w1 - w0) * t1;
      for (const s of [-1, 1]) {
        m.cyl([x - wA, H * t0, z + s * wA], [2 * wA - (wA - wB), H * (t1 - t0), s * (wB - wA)], 0.02, { seg: 4, color: STEEL, mat: 4, caps: false });
        m.cyl([x + s * wA, H * t0, z - wA], [s * (wB - wA), H * (t1 - t0), 2 * wA - (wA - wB)], 0.02, { seg: 4, color: STEEL, mat: 4, caps: false });
      }
    }
    m.box([x, H + 0.15, z], [0.6, 0.15, 0.6], { color: STEEL_D, mat: 4, sub: 0.4 });
    m.cyl([x, H + 0.3, z], [0, 0.35, 0], 0.18, { seg: 10, color: scale(WARM, 0.6), mat: 5, seed: 90 });
    m.cyl([x, 0, z], [0, 3.2, 0], 0.09, { seg: 8, color: STEEL, mat: 4 }); // the drill string
    m.box([x, 0.35, z], [0.7, 0.35, 0.5], { color: scale(ORANGE, 0.55), mat: 4, sub: 0.3 }); // rig engine
  }
  // instrument masts with wind cups, guy wires
  for (const [x, z, H] of [[-9.4, -2.9, 6], [9.5, -2.8, 6.5], [-3.6, -8.5, 8]]) {
    m.cyl([x, 0, z], [0, H, 0], 0.035, { seg: 6, color: STEEL, mat: 4, sub: 1, sway: (p) => Math.round(Math.min(1, p[1] / H) * 50) });
    for (let k = 0; k < 3; k++) { const a = k * 2.09; m.cyl([x + Math.cos(a) * 0.25, H, z + Math.sin(a) * 0.25], [0, 0.08, 0], 0.06, { seg: 6, rad1: 0.03, color: scale(ORANGE, 0.7), sway: 50 }); }
    for (let k = 0; k < 3; k++) { const a = k * 2.09 + 0.5; m.cyl([x, H * 0.8, z], [Math.cos(a) * 3, -H * 0.8, Math.sin(a) * 1.5], 0.005, { seg: 3, color: STEEL_D, caps: false, sub: 2 }); }
  }

  // ---- the glacier behind, the valley and Rimeholt below on the right, the aurora (far, key mask)
  m.range('glacier', { casts: false, far: true });
  {
    m.grid([-60, -2, -14], [62, 0, 0], [0, 0, -50], { disp: (p) => Math.max(0, (-p[2] - 14) * 0.55 + (fbm(p[0] * 0.08, 1, p[2] * 0.08, 4) - 0.5) * 14 + Math.abs(Math.sin(p[0] * 0.35 + p[2] * 0.1)) * 1.5) * Math.min(1, Math.max(0.15, (2 - p[0]) / 14)), color: (p, n) => mix(scale(ICE_D, 0.6), scale(SNOW, 0.8), Math.pow(Math.max(0, n[1]), 2) * 0.85), sub: 1.4 });
    const base = m.vertexCount, n = 30;
    for (let i = 0; i <= n; i++) {
      const x = -150 + (300 * i) / n, h = 30 + Math.pow(fbm(x * 0.02, 4, 0, 3), 1.2) * 60;
      m.vert([x, -60, -160], [0, 0, 1], scale(ROCK, 0.6), 0, 0, 0);
      m.vert([x, h, -160], [0, 0.4, 0.9], mix(ROCK, SNOW_S, 0.5), 0, 0, 0);
    }
    for (let i = 0; i < n; i++) { const a = base + i * 2; m.tri(a, a + 2, a + 3); m.tri(a, a + 3, a + 1); }
    // the valley floor far below and the town of steep roofs, shutters closing street by street
    m.quad([4, -48, -30], [120, 0, 0], [0, 0, -110], { color: scale(SNOW_S, 0.35), sub: 12 });
    const r = rng(8080);
    for (let k = 0; k < 56; k++) {
      const x = 18 + r() * 70, z = -55 - r() * 70, w = 2 + r() * 4, h = 2 + r() * 3;
      m.box([x, -48 + h / 2, z], [w / 2, h / 2, 1.8], { color: SIL, sub: 6, skip: ['ny', 'nz'] });
      m.quad([x - w / 2 - 0.3, -48 + h, z + 2.1], [w + 0.6, 0, 0], [0, 2.2, -2.1], { color: scale(SNOW_S, 0.5), sub: 6 });
      if (r() < 0.55) m.quad([x - 0.4, -48 + h * 0.4, z + 1.82], [0.8, 0, 0], [0, 0.8, 0], { color: WIN, mat: 2, sub: 2, seed: (r() * 255) | 0 });
    }
    m.cyl([46, -48, -92], [0, 3, 0], 0.4, { seg: 6, color: scale(STRAND, 0.6), mat: 5, seed: 99 }); // the Sigrun Gate's strand
  }
  m.range('aurora', { casts: false, far: true });
  const curtain = (z, x0, x1, y0, H, seed, k = 1) => {
    const n = 48, base = m.vertexCount;
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = x0 + (x1 - x0) * t, zz = z + Math.sin(t * 7 + seed) * 12, yb = y0 + Math.sin(t * 5 + seed * 2) * 6 + fbm(t * 4, seed, 0, 2) * 8;
      const g = 0.5 + 0.5 * Math.sin(t * 17 + seed);
      for (const [f, c] of [[0, scale(AURORA, 0.0)], [0.08, scale(AURORA, 0.2 * k * (0.6 + 0.4 * g))], [0.45, scale(mix(AURORA, AUR_V, 0.5), 0.07 * k)], [1, [0, 0, 0]]]) m.vert([x, yb + f * H, zz], [0, 0, 1], c, 5, seed, 0);
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const a = base + i * 4 + j, b = a + 4; m.tri(a, b, b + 1); m.tri(a, b + 1, a + 1); }
  };
  curtain(-190, -170, 110, 42, 70, 1); curtain(-200, -60, 180, 55, 60, 2, 0.7); curtain(-180, -150, 40, 70, 50, 3, 0.5);
  m.range('sky', { casts: false });
  m.dome(225, { seg: 32, rings: 9 });

  // ---- objects
  for (const s of [-1, 1]) {
    const id = s < 0 ? 'ice_anchor_l' : 'ice_anchor_r', x = s * 4.9, z = -1.4;
    m.range(`obj:${id}`, { object: id, pivot: [x, 0, z] });
    m.cyl([x, -0.25, z], [0, 0.6, 0], 0.07, { seg: 8, color: scale(ORANGE, 0.75), mat: 4 });
    m.torus([x, 0.42, z], [0, 0, 1], 0.09, 0.02, { seg: 12, side: 5, color: STEEL, mat: 4 });
    // the tow rope: from the anchor up to a gantry pulley on the snow bank's post, slack in the wind
    const top = [s * 5.6, 4.6, -1.4], pts = [];
    for (let k = 0; k <= 12; k++) { const t = k / 12; pts.push([x + (top[0] - x) * t + Math.sin(t * Math.PI) * s * 0.2, 0.5 + (top[1] - 0.5) * t - Math.sin(t * Math.PI) * 0.5, z + Math.sin(t * Math.PI) * 0.15]); }
    m.tube(pts, 0.018, { seg: 5, color: hex('#b8a070'), sway: (p) => Math.round(Math.sin(Math.min(1, Math.max(0, (p[1] - 0.5) / 4.1)) * Math.PI) * 220) });
    m.cyl([s * 5.6, 0, -1.4], [0, 4.7, 0], 0.06, { seg: 8, color: STEEL_D, mat: 4 });
    m.torus([s * 5.6, 4.6, -1.3], [0, 0, 1], 0.1, 0.03, { seg: 12, side: 5, color: scale(ORANGE, 0.6), mat: 4 });
  }
  for (const s of [-1, 1]) {
    const id = s < 0 ? 'core_rack_l' : 'core_rack_r', x = s * 2.4, z = -1.55;
    m.range(`obj:${id}`, { object: id, pivot: [x, 0, z] });
    for (const dx of [-0.5, 0.5]) m.box([x + dx, 0.45, z], [0.03, 0.45, 0.2], { color: scale(ORANGE, 0.7), mat: 4, sub: 0.3 });
    for (const y of [0.3, 0.6]) m.box([x, y, z], [0.52, 0.015, 0.2], { color: STEEL_D, mat: 4, sub: 0.3 });
    for (let k = 0; k < 6; k++) for (const y of [0.36, 0.66]) m.cyl([x - 0.48, y, z - 0.12 + (k % 3) * 0.12 + (y > 0.5 ? 0.02 : 0)], [0.96, 0, 0], 0.045, { seg: 8, color: (p) => mix(scale(STEEL, 1.4), hex('#9fc8e8'), Math.abs(p[0] - x) < 0.4 ? 0.0 : 0.3), mat: 4, sub: 0.4 });
  }
  {
    m.range('obj:storm_shutter', { object: 'storm_shutter', pivot: [0, 2.6, -2.85] });
    // the folding steel shutter, rolled up in its housing; the slats hang 0.3 m below as a lip with a pull handle
    for (let k = 0; k < 4; k++) m.box([0, 2.42 - k * 0.07, -2.86], [1.25, 0.032, 0.02], { color: (p) => scale(mix(STEEL, ORANGE, 0.25), 0.8 + 0.2 * (k & 1)), mat: 4, sub: 0.3 });
    m.box([0, 2.12, -2.83], [0.18, 0.025, 0.025], { color: STEEL_D, mat: 4, sub: 0.2 });
    for (let k = 0; k < 3; k++) m.box([-1.0 + k * 1.0, 2.66, -2.75], [0.05, 0.03, 0.01], { color: hex('#f2c230'), sub: 0.1 });
  }

  return {
    area: 'deck', mesh: m,
    env: {
      sky: scale(hex('#3a5a8a'), 0.3), ground: scale(hex('#8090a8'), 0.3), samples: 32, maxDist: 24, bounce: 1, emissive: 1.4,
      lights: [
        { kind: 'spot', pos: [3.8, 6.8, 3.4], axis: [-0.45, -1, -0.55], color: WORK, range: 16, power: 34, cosIn: 0.85, cosOut: 0.6 },
        { kind: 'spot', pos: [-4.5, 6.2, 2.8], axis: [0.35, -1, -0.5], color: scale(WORK, 0.8), range: 14, power: 14, cosIn: 0.85, cosOut: 0.6 },
        { kind: 'dir', dir: [-0.2, 0.55, -0.81], color: scale(AURORA, 0.12) },
        { kind: 'point', pos: [4.4, 12.5, -5.6], color: WARM, range: 10, power: 3 },
      ],
    },
    moon: { dir: [0.5, 0.22, -0.84], size: 0.6, color: '#dfe8ff' },
    lights: [
      { kind: 'spot', pos: [3.8, 6.8, 3.4], dir: [-0.45, -1, -0.55], hex: '#e8f0ff', use: 'halo+key' },
      { kind: 'spot', pos: [-4.5, 6.2, 2.8], dir: [0.35, -1, -0.5], hex: '#e8f0ff', use: 'halo' },
      { kind: 'point', pos: [4.4, 12.5, -5.6], hex: '#ffc27a', use: 'beacon' },
    ],
    life: [
      { id: 'aurora', emitter: 'glow', pos: [0, 60, -190], params: { range: 'aurora', shiftTo: '#b48cff' } },
      { id: 'snow', emitter: 'rain', pos: [0, 5, 0], params: { snow: true, from: [0.6, -0.4, 0], spanX: 16 } },
      { id: 'masts', emitter: 'sway', pos: [0, 6, -3], params: { spin: [[-9.4, 6, -2.9], [9.5, 6.5, -2.8], [-3.6, 8, -8.5]] } },
      { id: 'drill_lamp', emitter: 'lights', pos: [4.4, 12.5, -5.6], params: { rotate: true, color: '#ffc27a' } },
      { id: 'town_shutters', emitter: 'lights', pos: [50, -46, -90], params: { windows: 'material2', closing: true } },
      { id: 'strand', emitter: 'strand', pos: [46, -46.5, -92], params: { pinprick: true } },
      { id: 'watcher', emitter: 'lights', pos: [-1.4, 1.73, -2.92], params: { slit: true } },
      { id: 'ice_fracture', emitter: 'cracks', pos: [0, -0.3, 0], params: { spanX: 1.5, color: '#6cc8ff' } },
      { id: 'roof_slide', emitter: 'debris', pos: [0, 2.9, -4.5], params: { snow: true } },
      { id: 'deck_fold', emitter: 'debris', pos: [0, 0, 0], params: { pieces: 'breakPieces', snow: true } },
    ],
  };
}

/** A faceted ice chunk: an oriented box with its corners jittered, flat-shaded faces (glass). */
function chunk(m, c, h, r, seed, col, mat = 7) {
  const q = rng(seed), C = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const v = [sx * h[0] * (0.75 + q() * 0.4), sy * h[1] * (0.75 + q() * 0.4), sz * h[2] * (0.75 + q() * 0.4)];
    const w = [r[0] * v[0] + r[1] * v[1] + r[2] * v[2], r[3] * v[0] + r[4] * v[1] + r[5] * v[2], r[6] * v[0] + r[7] * v[1] + r[8] * v[2]];
    C.push([c[0] + w[0], c[1] + w[1], c[2] + w[2]]);
  }
  const at = (sx, sy, sz) => C[(sx > 0 ? 4 : 0) + (sy > 0 ? 2 : 0) + (sz > 0 ? 1 : 0)];
  const faces = [
    [at(1, -1, -1), at(1, 1, -1), at(1, 1, 1), at(1, -1, 1)], [at(-1, -1, 1), at(-1, 1, 1), at(-1, 1, -1), at(-1, -1, -1)],
    [at(-1, 1, -1), at(-1, 1, 1), at(1, 1, 1), at(1, 1, -1)], [at(-1, -1, -1), at(1, -1, -1), at(1, -1, 1), at(-1, -1, 1)],
    [at(-1, -1, 1), at(1, -1, 1), at(1, 1, 1), at(-1, 1, 1)], [at(1, -1, -1), at(-1, -1, -1), at(-1, 1, -1), at(1, 1, -1)],
  ];
  for (const f of faces) for (const [a, b, d] of [[f[0], f[1], f[2]], [f[0], f[2], f[3]]]) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1; n = n.map((x) => x / l);
    const k = typeof col === 'function' ? col(a) : col;
    const i0 = m.vert(a, n, k, mat, seed & 255, 0), i1 = m.vert(b, n, k, mat, seed & 255, 0), i2 = m.vert(d, n, k, mat, seed & 255, 0);
    m.tri(i0, i1, i2);
  }
}

// ---------------------------------------------------------------- the blue crevasse
function crevasse() {
  const m = new Mesh();
  const ZB = -2.4, ZF = 3.4, HW = 4.8;

  m.range('floor');
  m.grid([-6.2, 0, ZF + 1], [12.4, 0, 0], [0, 0, ZB - ZF - 1], { disp: (p) => (fbm(p[0] * 0.7, 0, p[2] * 0.7, 3) - 0.5) * 0.06, color: (p) => scale(mix(hex('#6a8ab0'), hex('#a8c0dc'), fbm(p[0] * 0.9, 1, p[2] * 0.9, 2) * 0.8), 0.55), mat: 6, sub: 0.3 });
  // meltwater stream along the back in a shallow channel
  m.range('stream', { casts: false });
  m.quad([-6.2, -0.04, -1.55], [12.4, 0, 0], [0, 0, -0.5], { color: hex('#0a2a3a'), mat: 1, sub: 0.4 });
  m.range('floor');
  for (const z of [-1.53, -2.07]) m.box([0, -0.02, z], [6.2, 0.03, 0.03], { color: scale(ICE, 0.9), mat: 6, sub: 0.4 });

  // ---- blue ice walls leaning in toward a slit far above (glass material: glow from inside)
  m.range('walls_casts');
  const wallCol = (seed) => (p, n, d) => {
    const band = Math.sin(p[1] * 1.3 + p[0] * 0.12 + fbm(p[0] * 0.3, seed, p[2] * 0.3, 2) * 2.5);
    let c = mix(scale(ICE_DEEP, 1.2), ICE, 0.25 + fbm(p[0] * 0.4 + seed, p[1] * 0.5, p[2] * 0.4, 3) * 0.75);
    c = mix(c, scale(hex('#3a4450'), 0.6), Math.max(0, band - 0.82) * 4);        // dirt layers in the glacier
    c = mix(c, scale(ICE_DEEP, 0.35), Math.max(0, -(d || 0) - 0.18) * 3);        // deep fissures
    return c;
  };
  const wall = (o, u, v, seed) => m.grid(o, u, v, { disp: (p) => (fbm(p[0] * 0.45 + seed, p[1] * 0.35, p[2] * 0.45, 4) - 0.5) * 1.0 + Math.sin(p[0] * 1.9 + seed + Math.sin(p[1] * 0.7) * 1.5) * 0.12, color: wallCol(seed), mat: 7, sub: 0.3 });
  wall([-6.2, 0, ZB], [12.4, 0, 0], [0, 11, 1.6], 1);
  for (const s of [-1, 1]) wall(s < 0 ? [-HW, 0, ZF] : [HW, 0, ZB], [0, 0, s < 0 ? ZB - ZF : ZF - ZB], [-s * 2.6, 11, 0], s + 4);
  // icicles under the bulges of the walls
  m.range('icicles', { casts: false });
  {
    const r = rng(3131);
    for (let k = 0; k < 110; k++) {
      const side = k % 3, t = r();
      let p;
      if (side === 0) p = [-5 + t * 10, 2.4 + r() * 3.5, ZB + 0.15 + (r() * 0.25) + 0.15 * 2.4];
      else { const s = side === 1 ? -1 : 1, y = 2.6 + r() * 5; p = [s * (HW - 0.2 - y * 0.2), y, -2 + t * 4]; }
      const L = 0.3 + r() * 0.9;
      m.cyl(p, [0, -L, 0], 0.04 + r() * 0.05, { seg: 6, rad1: 0.004, mat: 7, color: scale(hex('#cfe8ff'), 0.6), caps: false, seed: k });
    }
  }
  // the slit of sky and aurora far above
  m.range('sky_slit', { casts: false });
  m.quad([-1.8, 14, -0.6], [3.6, 0, 0], [0, 0, 1.4], { color: [0.1, 0.1, 0.15], mat: 3, sub: 2 });
  m.range('aurora_slit', { casts: false, far: true });
  for (let i = 0; i < 12; i++) {
    const x = -1.6 + i * 0.3, y = 13.6 + Math.sin(i) * 0.15;
    m.quad([x, y, -0.4], [0.32, 0, 0], [0, 0.35, 0.2], { color: scale(AURORA, 0.15 + 0.05 * Math.sin(i * 2)), mat: 5, sub: 1, seed: i * 20 });
  }
  m.range('bake_enclosure', { bakeOnly: true });
  m.quad([-6.2, 0, 9], [0, 0, -5.6], [0, 11, 0], { color: scale(ICE_D, 0.7), sub: 2 });
  m.quad([6.2, 0, ZF], [0, 0, 5.6], [0, 11, 0], { color: scale(ICE_D, 0.7), sub: 2 });
  m.quad([6.2, 0, 9], [-12.4, 0, 0], [0, 11, 0], { color: scale(ICE_D, 0.7), sub: 2 });
  m.quad([-6.2, 11, ZF], [12.4, 0, 0], [0, 0, 5.6], { color: scale(ICE_D, 0.7), sub: 2 });

  // ---- the lost Sigrun survey: a sled and a lantern that still burns
  m.range('relics_casts');
  {
    const x = -2.3, z = -1.0;
    for (const dz of [-0.28, 0.28]) {
      const pts = []; for (let k = 0; k <= 8; k++) { const t = k / 8; pts.push([x - 0.8 + t * 1.6, 0.04 + (t > 0.85 ? (t - 0.85) * 1.6 : 0), z + dz]); }
      m.tube(pts, 0.018, { seg: 5, color: STEEL_D, mat: 4 });
    }
    for (let k = 0; k < 7; k++) m.box([x - 0.6 + k * 0.2, 0.2, z], [0.07, 0.015, 0.33], { color: vary(HUT_T, 0.2, 3, k), sub: 0.3 });
    for (const dx of [-0.6, 0, 0.6]) for (const dz of [-0.28, 0.28]) m.box([x + dx, 0.12, z + dz], [0.015, 0.08, 0.015], { color: HUT_T, sub: 0.2 });
    m.box([x + 0.1, 0.33, z - 0.05], [0.35, 0.12, 0.2], { color: hex('#4a4030'), sub: 0.3 }); // a canvas bundle
    m.grid([x - 0.9, 0.0, z + 0.5], [1.8, 0, 0], [0, 0, -1.0], { disp: (p) => Math.max(0, 0.12 - Math.abs(p[0] - x + 0.2) * 0.05) * (fbm(p[0] * 4, 0, p[2] * 4, 2)), color: snowCol(3), sub: 0.2 });
  }
  {
    const x = 2.7, y = 0.95, z = -1.9;
    chunk(m, [x, y / 2 - 0.02, z], [0.5, y / 2, 0.36], rot(0.2, 0, 0.03), 515, iceCol(0.9));
    m.cyl([x, y, z], [0, 0.05, 0], 0.08, { seg: 8, color: hex('#5a4a2a'), mat: 4 });
    m.cyl([x, y + 0.05, z], [0, 0.16, 0], 0.06, { seg: 8, color: scale(WARM, 0.5), mat: 5, seed: 12, caps: false });
    m.cyl([x, y + 0.21, z], [0, 0.06, 0], 0.075, { seg: 8, rad1: 0.03, color: hex('#5a4a2a'), mat: 4 });
    m.torus([x, y + 0.3, z], [0, 0, 1], 0.04, 0.008, { seg: 10, side: 4, color: hex('#5a4a2a'), mat: 4 });
  }

  // ---- objects: ice ledges on the side walls, the serac block in the middle
  for (const s of [-1, 1]) {
    const id = s < 0 ? 'ice_ledge_l' : 'ice_ledge_r', x = s * 4.0, z = -1.2;
    m.range(`obj:${id}`, { object: id, pivot: [x, 1.0, z] });
    // a shelf of ice grown out of the wall, a slab under it, a fringe of icicles to snap
    chunk(m, [s * 4.35, 0.98, z], [0.6, 0.13, 0.6], rot(0.15 * s, 0, s * 0.08), s > 0 ? 21 : 22, iceCol(1.3));
    chunk(m, [s * 4.6, 0.45, z - 0.1], [0.35, 0.45, 0.5], rot(-0.2 * s, 0, s * 0.1), s > 0 ? 23 : 24, iceCol(0.9));
    const q = rng(s > 0 ? 7 : 70);
    for (let k = 0; k < 9; k++) m.cyl([s * (4.0 + q() * 0.8), 0.86, z - 0.45 + q() * 0.9], [0, -(0.15 + q() * 0.4), 0], 0.03 + q() * 0.025, { seg: 6, rad1: 0.003, mat: 7, color: scale(hex('#d8f0ff'), 0.7), caps: false, seed: k * 9 });
  }
  {
    m.range('obj:serac_slope', { object: 'serac_slope', pivot: [0, 0, -1.2] });
    // a fallen block: a smooth sloped face toward the fight, broken faces behind
    chunk(m, [0.05, 0.45, -1.5], [0.85, 0.5, 0.6], rot(0.12, 0, 0.5), 31, iceCol(1.25));
    chunk(m, [-0.45, 0.25, -1.15], [0.45, 0.25, 0.4], rot(0.5, 0.1, -0.25), 32, iceCol(1.0));
    chunk(m, [0.75, 0.18, -1.0], [0.25, 0.18, 0.25], rot(-0.4, 0, 0.3), 33, iceCol(1.1));
  }

  return {
    area: 'crevasse', mesh: m,
    env: {
      sky: scale(hex('#4a7ab0'), 0.6), ground: scale(hex('#2a4a68'), 0.2), samples: 32, maxDist: 16, bounce: 1, emissive: 1.6,
      floor: scale(hex('#2a4a68'), 0.04),
      lights: [
        { kind: 'spot', pos: [0, 13.5, 0.1], axis: [0, -1, -0.12], color: hex('#bfe4ff'), range: 18, power: 60, cosIn: 0.94, cosOut: 0.78 },
        { kind: 'point', pos: [2.7, 1.12, -1.7], color: WARM, range: 5, power: 2.2 },
        { kind: 'point', pos: [0, 4, -1.6], color: hex('#6ab0ff'), range: 7, power: 1.5 },
      ],
    },
    moon: { dir: [0, -1, 0], size: 0.0, color: '#bfe4ff' },
    lights: [
      { kind: 'spot', pos: [0, 13.5, 0.1], dir: [0, -1, -0.12], hex: '#bfe4ff', use: 'shaft+key' },
      { kind: 'point', pos: [2.7, 1.12, -1.9], hex: '#ffc27a', use: 'halo' },
    ],
    life: [
      { id: 'ice_glow', emitter: 'glow', pos: [0, 3, -2.2], params: { material: 7 } },
      { id: 'stream', emitter: 'flow', pos: [0, -0.04, -1.8], params: { dir: [1, 0, 0] } },
      { id: 'lantern', emitter: 'lights', pos: [2.7, 1.12, -1.9], params: { flicker: true, color: '#ffc27a' } },
      { id: 'aurora_slit', emitter: 'glow', pos: [0, 13.8, -0.2], params: { range: 'aurora_slit' } },
      { id: 'icicle_fall', emitter: 'debris', pos: [0, 3.5, -1.5], params: { icicles: true } },
      { id: 'snow_sift', emitter: 'drips', pos: [0, 11, 0], params: { snow: true, spanX: 1.6 } },
    ],
  };
}

export function build() { return [deck(), crevasse()]; }
