// League of Justice: grey-box stages built in code. Owner: render.
// Static geometry is merged into one vertex buffer per stage with baked light in the vertex colours
// (hemisphere sky, practical lamps, ambient occlusion), drawn in a few calls per area. Breakable wall
// pieces and props are dynamic rounded boxes in the shared blob batch.
// Scene files from the stages desk (assets/stages/<id>/<area>.json + .bin) will use the same layout.
//
// Vertex (14 floats): pos xyz, normal xyz, albedo rgb (linear), baked rgb (linear), material, seed.
// Materials: 0 lit, 1 water, 2 window (twinkle), 3 sky, 4 metal, 5 lamp (steady emissive), 6 wet floor,
//            7 glass (reserved for stages), 8 pulse strip (lights up on heavy hits / time low).

export const SV_FLOATS = 14;

function srgb(c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
export function hexLin(hex, out, o) {
  let h = (hex || '#808080').replace('#', '');
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const v = parseInt(h, 16) || 0;
  out[o] = srgb(((v >> 16) & 255) / 255); out[o + 1] = srgb(((v >> 8) & 255) / 255); out[o + 2] = srgb((v & 255) / 255);
  return out;
}
const tmp3 = [0, 0, 0];
export function lin(hex) { hexLin(hex, tmp3, 0); return [tmp3[0], tmp3[1], tmp3[2]]; }

// ---------------------------------------------------------------- mesh builder

function builder() { return { v: [], idx: [], nv: 0, ranges: [] }; }

function vert(B, x, y, z, nx, ny, nz, c, mat, seed) {
  B.v.push(x, y, z, nx, ny, nz, c[0], c[1], c[2], 0, 0, 0, mat || 0, seed || 0);
  return B.nv++;
}

/** Subdivided quad: origin o, edge vectors u, v, cells nu x nv, normal n. */
function quad(B, o, u, v, nu, nv, n, c, mat, seed, colorFn) {
  const base = B.nv;
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      const s = i / nu, t = j / nv;
      const x = o[0] + u[0] * s + v[0] * t, y = o[1] + u[1] * s + v[1] * t, z = o[2] + u[2] * s + v[2] * t;
      vert(B, x, y, z, n[0], n[1], n[2], colorFn ? colorFn(x, y, z) : c, mat, seed);
    }
  }
  const cx = u[1] * v[2] - u[2] * v[1], cy = u[2] * v[0] - u[0] * v[2], cz = u[0] * v[1] - u[1] * v[0];
  const flip = cx * n[0] + cy * n[1] + cz * n[2] < 0;
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = base + j * (nu + 1) + i, b = a + 1, d = a + nu + 1, e = d + 1;
      if (!flip) B.idx.push(a, b, e, a, e, d); else B.idx.push(a, e, b, a, d, e);
    }
  }
}

/** Box with face mask (1 +x, 2 -x, 4 +y, 8 -y, 16 +z, 32 -z) and subdivision step (m). */
function box(B, cx, cy, cz, hx, hy, hz, c, mat, step, mask, seed, colorFn) {
  const m = mask === undefined ? 63 : mask;
  const st = step || 0.6;
  const nx = Math.max(1, Math.round(hx * 2 / st)), ny = Math.max(1, Math.round(hy * 2 / st)), nz = Math.max(1, Math.round(hz * 2 / st));
  if (m & 1) quad(B, [cx + hx, cy - hy, cz - hz], [0, 0, 2 * hz], [0, 2 * hy, 0], nz, ny, [1, 0, 0], c, mat, seed, colorFn);
  if (m & 2) quad(B, [cx - hx, cy - hy, cz - hz], [0, 0, 2 * hz], [0, 2 * hy, 0], nz, ny, [-1, 0, 0], c, mat, seed, colorFn);
  if (m & 4) quad(B, [cx - hx, cy + hy, cz - hz], [2 * hx, 0, 0], [0, 0, 2 * hz], nx, nz, [0, 1, 0], c, mat, seed, colorFn);
  if (m & 8) quad(B, [cx - hx, cy - hy, cz - hz], [2 * hx, 0, 0], [0, 0, 2 * hz], nx, nz, [0, -1, 0], c, mat, seed, colorFn);
  if (m & 16) quad(B, [cx - hx, cy - hy, cz + hz], [2 * hx, 0, 0], [0, 2 * hy, 0], nx, ny, [0, 0, 1], c, mat, seed, colorFn);
  if (m & 32) quad(B, [cx - hx, cy - hy, cz - hz], [2 * hx, 0, 0], [0, 2 * hy, 0], nx, ny, [0, 0, -1], c, mat, seed, colorFn);
}

/** Cylinder along an axis ('x','y','z'), outward normals. */
function cyl(B, cx, cy, cz, r, half, axis, seg, c, mat, rings) {
  const base = B.nv;
  const R = rings || 2;
  for (let j = 0; j <= R; j++) {
    const t = -half + (2 * half) * (j / R);
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      if (axis === 'x') vert(B, cx + t, cy + ca * r, cz + sa * r, 0, ca, sa, c, mat, 0);
      else if (axis === 'y') vert(B, cx + ca * r, cy + t, cz + sa * r, ca, 0, sa, c, mat, 0);
      else vert(B, cx + ca * r, cy + sa * r, cz + t, ca, sa, 0, c, mat, 0);
    }
  }
  for (let j = 0; j < R; j++) {
    for (let i = 0; i < seg; i++) {
      const a = base + j * (seg + 1) + i, b = a + 1, d = a + seg + 1, e = d + 1;
      // pick the winding whose face normal points outward (check against the vertex normal)
      const v = B.v, f = SV_FLOATS;
      const ax = v[a * f], ay = v[a * f + 1], az = v[a * f + 2];
      const ux = v[b * f] - ax, uy = v[b * f + 1] - ay, uz = v[b * f + 2] - az;
      const wx = v[e * f] - ax, wy = v[e * f + 1] - ay, wz = v[e * f + 2] - az;
      const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      const out = nx * v[a * f + 3] + ny * v[a * f + 4] + nz * v[a * f + 5] > 0;
      if (out) B.idx.push(a, b, e, a, e, d); else B.idx.push(a, e, b, a, d, e);
    }
  }
}

function beginRange(B, name, casts) { B.ranges.push({ name, first: B.idx.length, count: 0, casts: !!casts }); }
function endRange(B) { const r = B.ranges[B.ranges.length - 1]; r.count = B.idx.length - r.first; }

// ---------------------------------------------------------------- baking

/**
 * Bake light into vertex colours: hemisphere ambient, point lamps (soft falloff, no shadows) and
 * ambient occlusion from the floor, the back/side walls and soft occluder spheres (props).
 */
function bake(B, from, L) {
  const v = B.v;
  for (let o = from * SV_FLOATS; o < v.length; o += SV_FLOATS) {
    const x = v[o], y = v[o + 1], z = v[o + 2], nx = v[o + 3], ny = v[o + 4], nz = v[o + 5];
    const mat = v[o + 12];
    if (mat === 2 || mat === 3 || mat === 5 || mat === 8) { v[o + 9] = 1; v[o + 10] = 1; v[o + 11] = 1; continue; }
    const h = ny * 0.5 + 0.5;
    let r = L.ground[0] + (L.sky[0] - L.ground[0]) * h;
    let g = L.ground[1] + (L.sky[1] - L.ground[1]) * h;
    let b = L.ground[2] + (L.sky[2] - L.ground[2]) * h;
    let ao = 1;
    const dy = y - L.floorY;
    if (ny < 0.7) ao *= 1 - 0.5 * Math.exp(-Math.max(dy, 0) * 2.6);
    if (L.backZ !== undefined && ny > 0.7) ao *= 1 - 0.45 * Math.exp(-Math.max(z - L.backZ, 0) * 1.4);
    if (L.sideX !== undefined && ny > 0.7) ao *= 1 - 0.35 * Math.exp(-Math.max(L.sideX - Math.abs(x), 0) * 1.6);
    if (L.occ) for (let k = 0; k < L.occ.length; k++) {
      const s = L.occ[k];
      const d = Math.hypot(x - s[0], y - s[1], z - s[2]);
      if (d < s[3]) ao *= 1 - s[4] * (1 - d / s[3]) * (1 - d / s[3]);
    }
    r *= ao; g *= ao; b *= ao;
    for (let k = 0; k < L.lamps.length; k++) {
      const lp = L.lamps[k];
      const lx = lp.p[0] - x, ly = lp.p[1] - y, lz = lp.p[2] - z;
      const d = Math.hypot(lx, ly, lz) || 1;
      const ndl = Math.max((nx * lx + ny * ly + nz * lz) / d, 0);
      const fall = Math.max(1 - d / lp.r, 0);
      const k2 = ndl * fall * fall * (0.6 + 0.4 * ao);
      r += lp.c[0] * k2; g += lp.c[1] * k2; b += lp.c[2] * k2;
    }
    v[o + 9] = r; v[o + 10] = g; v[o + 11] = b;
  }
}

// ---------------------------------------------------------------- grey-box training room

function buildGreyboxRoom(B, ox, oy, oz) {
  const start = B.nv;
  const floorC = lin('#2b2e33'), lineC = lin('#4a5058'), accent = lin('#c9823a'), wallC = lin('#3a3e45'), panelC = lin('#444952');
  const strip = lin('#9fd4ff'), dark = lin('#16181c'), metal = lin('#5d636b'), padC = lin('#2a3442'), wood = lin('#6b5a44');
  beginRange(B, 'room_floor', false);
  quad(B, [ox - 9.5, oy, oz - 4.6], [19, 0, 0], [0, 0, 8.2], 38, 16, [0, 1, 0], floorC, 0, 0, (x, y, z) => {
    const k = ((Math.floor(x - ox) + Math.floor(z - oz + 0.5)) & 1) ? 1.0 : 0.88;
    return [floorC[0] * k, floorC[1] * k, floorC[2] * k];
  });
  for (let x = -9; x <= 9; x++) {
    const w = x === 0 ? 0.035 : 0.012;
    quad(B, [ox + x - w, oy + 0.002, oz - 4.6], [2 * w, 0, 0], [0, 0, 8.2], 1, 8, [0, 1, 0], x === 0 ? accent : lineC, 0, 0);
  }
  for (let z = -4; z <= 3; z++) quad(B, [ox - 9.5, oy + 0.002, oz + z - 0.012], [19, 0, 0], [0, 0, 0.024], 19, 1, [0, 1, 0], lineC, 0, 0);
  for (const sx of [-1.5, 1.5]) quad(B, [ox + sx - 0.18, oy + 0.003, oz - 0.18], [0.36, 0, 0], [0, 0, 0.36], 1, 1, [0, 1, 0], accent, 0, 0);
  // floor vent grille (object floor_vent at x=0)
  quad(B, [ox - 0.6, oy + 0.004, oz + 0.25], [1.2, 0, 0], [0, 0, 0.5], 1, 1, [0, 1, 0], dark, 4, 0);
  for (let i = 0; i < 7; i++) quad(B, [ox - 0.55 + i * 0.17, oy + 0.006, oz + 0.28], [0.08, 0, 0], [0, 0, 0.44], 1, 1, [0, 1, 0], metal, 4, 0);
  endRange(B);

  beginRange(B, 'room_walls', true);
  // back wall with protruding panels and glowing seams
  box(B, ox, oy + 3.5, oz - 4.75, 9.6, 3.5, 0.1, dark, 0, 1.0, 16);
  for (let iy = 0; iy < 5; iy++) {
    for (let ix = -6; ix < 6; ix++) {
      const px = ox + ix * 1.6 + 0.8, py = oy + 0.62 + iy * 1.22;
      const k = 0.92 + 0.16 * (((ix * 7 + iy * 3) & 3) / 3);
      box(B, px, py, oz - 4.62, 0.77, 0.59, 0.04, [panelC[0] * k, panelC[1] * k, panelC[2] * k], 0, 0.8, 1 | 2 | 4 | 8 | 16);
    }
  }
  quad(B, [ox - 9.6, oy + 0.1, oz - 4.57], [19.2, 0, 0], [0, 0.04, 0], 8, 1, [0, 0, 1], strip, 8, 0);
  quad(B, [ox - 9.6, oy + 3.58, oz - 4.57], [19.2, 0, 0], [0, 0.05, 0], 8, 1, [0, 0, 1], strip, 8, 1);
  // emblem: a ring with one segment missing (the broken oath)
  const seg = 28, R = 1.05, ecx = ox, ecy = oy + 4.9;
  for (let i = 0; i < seg; i++) {
    if (i === 3 || i === 4) continue;
    const a = (i + 0.5) / seg * Math.PI * 2;
    const w = (Math.PI * 2 * R / seg) * 0.42;
    const cx = ecx + Math.cos(a) * R, cy = ecy + Math.sin(a) * R;
    const ux = -Math.sin(a) * w, uy = Math.cos(a) * w, vx = Math.cos(a) * 0.07, vy = Math.sin(a) * 0.07;
    quad(B, [cx - ux - vx, cy - uy - vy, oz - 4.56], [2 * ux, 2 * uy, 0], [2 * vx, 2 * vy, 0], 1, 1, [0, 0, 1], strip, 8, 2);
  }
  // frames around the breakable end walls
  for (const s of [-1, 1]) {
    const x = ox + s * 6.25;
    box(B, x, oy + 2.6, oz - 2.05, 0.3, 2.6, 0.25, wallC, 0, 0.6);
    box(B, x, oy + 2.6, oz + 1.95, 0.3, 2.6, 0.25, wallC, 0, 0.6);
    box(B, x, oy + 4.75, oz - 0.05, 0.32, 0.35, 2.3, wallC, 0, 0.6);
    box(B, ox + s * 6.4, oy + 3.5, oz - 3.5, 0.15, 3.5, 1.2, wallC, 0, 0.8, s > 0 ? 2 | 4 | 16 : 1 | 4 | 16);
    // hazard stripe on the pillar fronts
    for (let k = 0; k < 6; k++) quad(B, [x - 0.3, oy + 0.2 + k * 0.42, oz + 2.205], [0.6, 0, 0], [0, 0.2, 0], 1, 1, [0, 0, 1], accent, 0, 0);
    // the void beyond the wall: a dark drop with a faint glow far below
    box(B, ox + s * 8.6, oy - 0.02, oz, 2.0, 0.02, 4.6, dark, 0, 1.5, 4);
  }
  // training gear in the back: bag frame, bench, plates, mats
  box(B, ox - 3.6, oy + 0.03, oz - 2.6, 1.6, 0.03, 0.9, padC, 0, 0.5, 4 | 16 | 1 | 2);
  box(B, ox + 3.4, oy + 0.25, oz - 3.1, 0.9, 0.25, 0.3, wood, 0, 0.5);
  box(B, ox + 3.4, oy + 0.55, oz - 3.4, 0.9, 0.06, 0.06, metal, 4, 0.5);
  cyl(B, ox - 5.0, oy + 2.4, oz - 3.0, 0.04, 2.4, 'y', 8, metal, 4, 4);
  cyl(B, ox - 2.2, oy + 2.4, oz - 3.0, 0.04, 2.4, 'y', 8, metal, 4, 4);
  cyl(B, ox - 3.6, oy + 4.75, oz - 3.0, 0.05, 1.45, 'x', 8, metal, 4, 2);
  for (let k = 0; k < 4; k++) cyl(B, ox + 5.8 - k * 0.45, oy + 0.18, oz - 4.2, 0.18, 0.06, 'z', 12, dark, 0, 1);
  endRange(B);

  beginRange(B, 'room_lights', false);
  for (let i = -2; i <= 2; i++) box(B, ox + i * 3.6, oy + 6.3, oz - 1.2, 1.2, 0.05, 0.7, lin('#fff6e8'), 5, 2.4, 8, i + 3);
  endRange(B);

  bake(B, start, {
    sky: lin('#565b63'), ground: lin('#24262a'), floorY: oy, backZ: oz - 4.6, sideX: 6.2,
    lamps: [
      { p: [ox - 3.6, oy + 5.8, oz - 1.2], c: [0.55, 0.52, 0.48], r: 9 },
      { p: [ox + 3.6, oy + 5.8, oz - 1.2], c: [0.55, 0.52, 0.48], r: 9 },
      { p: [ox, oy + 5.8, oz - 1.2], c: [0.4, 0.38, 0.36], r: 8 },
      { p: [ox, oy + 0.3, oz - 4.3], c: [0.12, 0.22, 0.3], r: 3.5 },
      { p: [ox, oy + 3.6, oz - 4.3], c: [0.12, 0.2, 0.28], r: 4.5 },
    ],
    occ: [[ox - 5.0, oy, oz - 0.4, 1.1, 0.5], [ox + 5.0, oy, oz - 0.4, 1.1, 0.5], [ox + 3.4, oy, oz - 3.1, 1.3, 0.5]],
  });
}

// ---------------------------------------------------------------- grey-box basement (second area)

function buildGreyboxBasement(B, ox, oy, oz) {
  const start = B.nv;
  const stone = lin('#3d3a36'), stoneD = lin('#2a2826'), pipe = lin('#5a4a3a'), rust = lin('#6e4026'), dark = lin('#121110');
  const lamp = lin('#ffc27a'), water = lin('#0b1414');
  beginRange(B, 'base_floor', false);
  quad(B, [ox - 8.5, oy, oz - 4.2], [17, 0, 0], [0, 0, 7.8], 34, 15, [0, 1, 0], stone, 0, 0, (x, y, z) => {
    const k = 0.8 + 0.3 * (((Math.floor((x - ox) * 1.25) * 13 + Math.floor((z - oz) * 1.25) * 7) & 7) / 7);
    return [stone[0] * k, stone[1] * k, stone[2] * k];
  });
  quad(B, [ox - 2.8, oy + 0.004, oz + 0.6], [1.6, 0, 0], [0, 0, 0.9], 2, 1, [0, 1, 0], water, 1, 0);
  quad(B, [ox + 2.2, oy + 0.004, oz - 1.6], [1.2, 0, 0], [0, 0, 0.8], 2, 1, [0, 1, 0], water, 1, 0);
  endRange(B);
  beginRange(B, 'base_walls', true);
  for (let iy = 0; iy < 6; iy++) {
    for (let ix = -9; ix < 9; ix++) {
      const off = (iy & 1) ? 0.5 : 0;
      const px = ox + (ix + off) * 1.0 + 0.5, py = oy + 0.3 + iy * 0.62;
      const k = 0.75 + 0.45 * (((ix * 31 + iy * 17) & 15) / 15);
      box(B, px, py, oz - 4.3, 0.48, 0.29, 0.12, [stoneD[0] * k * 1.2, stoneD[1] * k * 1.2, stoneD[2] * k * 1.2], 0, 1.0, 1 | 2 | 4 | 8 | 16);
    }
  }
  box(B, ox, oy + 4.5, oz - 4.45, 9.5, 2.6, 0.05, dark, 0, 1.5, 16);
  cyl(B, ox, oy + 2.9, oz - 3.9, 0.16, 9, 'x', 12, pipe, 4, 8);
  cyl(B, ox, oy + 2.45, oz - 3.95, 0.09, 9, 'x', 10, rust, 4, 8);
  for (const vx of [-4.5, 0.5, 5]) cyl(B, ox + vx, oy + 1.4, oz - 3.9, 0.1, 1.4, 'y', 10, pipe, 4, 3);
  for (const s of [-1, 1]) {
    box(B, ox + s * 5.35, oy + 2.4, oz, 0.3, 2.4, 4.2, stoneD, 0, 0.7, s > 0 ? 2 | 4 : 1 | 4);
    box(B, ox + s * 5.1, oy + 1.6, oz - 2.6, 0.25, 1.6, 0.25, stone, 0, 0.6);
  }
  for (const lx of [-3, 3]) box(B, ox + lx, oy + 3.4, oz - 4.1, 0.12, 0.16, 0.1, lamp, 5, 1, 63, lx + 4);
  // the broken ceiling the fighters fell through
  box(B, ox - 2.5, oy + 5.2, oz, 3.5, 0.15, 4.2, dark, 0, 1.5, 8);
  box(B, ox + 4.2, oy + 5.2, oz, 1.5, 0.15, 4.2, dark, 0, 1.5, 8);
  endRange(B);
  bake(B, start, {
    sky: lin('#38383a'), ground: lin('#1a1918'), floorY: oy, backZ: oz - 4.2, sideX: 5.1,
    lamps: [
      { p: [ox - 3, oy + 3.3, oz - 3.8], c: [1.4, 0.8, 0.35], r: 6.5 },
      { p: [ox + 3, oy + 3.3, oz - 3.8], c: [1.4, 0.8, 0.35], r: 6.5 },
      { p: [ox + 1.0, oy + 6, oz + 0.5], c: [0.5, 0.55, 0.65], r: 7 },
    ],
    occ: [[ox - 4, oy, oz - 0.4, 1.0, 0.5], [ox + 4, oy, oz - 0.4, 1.0, 0.5]],
  });
}

// ---------------------------------------------------------------- public

export const DEFAULT_LIGHT = {
  key: { dir: [-0.42, 0.78, 0.46], color: '#f2efe8', intensity: 1.0, shadow: true },
  rim: { dir: [0.55, 0.3, -0.78], color: '#cfe0ff', intensity: 1.0 },
  ambient: { sky: '#8d939c', ground: '#4a4c50', intensity: 0.55 },
  fog: { color: '#9aa0a8', near: 2500, far: 12000 },
  exposure: 0, bloom: 0.2,
};
export const DEFAULT_CAMERA = { bounds: { x: [-760, 760], y: [-20, 460] }, fov: 30, distance: [560, 820], height: 135, lookY: 110, pitch: -3, superDistance: 300 };

/**
 * Build a stage from data/stages/<id>.json (null: the grey-box training room). Returns CPU-side data:
 * { verts: Float32Array, idx: Uint32Array, areas: [{ id, origin (m), halfWidth (m), camera, light, ranges, pieces, props, floorY }] }
 */
export function buildStage(json) {
  const B = builder();
  const areasIn = json && json.areas && json.areas.length ? json.areas : [
    { id: 'room', halfWidth: 600, origin: [0, 0, 0], scene: 'procedural:greybox_room', camera: DEFAULT_CAMERA, light: DEFAULT_LIGHT, break: { part: 'wall', side: 'both' }, objects: [] },
    { id: 'basement', halfWidth: 500, origin: [0, -900, 0], scene: 'procedural:greybox_basement', camera: DEFAULT_CAMERA, light: DEFAULT_LIGHT, objects: [] },
  ];
  const areas = [];
  for (let a = 0; a < areasIn.length; a++) {
    const A = areasIn[a];
    const o = A.origin || [0, 0, 0];
    const origin = [o[0] / 100, o[1] / 100, o[2] / 100];
    const r0 = B.ranges.length;
    const scene = A.scene || '';
    const kind = scene.indexOf('basement') >= 0 || scene.indexOf('chamber') >= 0 || a > 0 ? 'basement' : 'room';
    if (kind === 'room') buildGreyboxRoom(B, origin[0], origin[1], origin[2]);
    else buildGreyboxBasement(B, origin[0], origin[1], origin[2]);
    const ranges = B.ranges.slice(r0);
    // breakable wall pieces: rounded boxes filling the end-wall openings
    const pieces = [];
    const br = A.break;
    if (br && br.part === 'wall' && kind === 'room') {
      const sides = br.side === 'both' ? [-1, 1] : br.side === 'left' ? [-1] : [1];
      for (const s of sides) {
        for (let iy = 0; iy < 4; iy++) {
          for (let iz = 0; iz < 3; iz++) {
            const k = 0.9 + 0.2 * (((iy * 5 + iz * 3 + (s > 0 ? 1 : 0)) & 3) / 3);
            pieces.push({ side: s, x: origin[0] + s * 6.25, y: origin[1] + 0.55 + iy * 1.07, z: origin[2] - 1.2 + iz * 1.2,
              hx: 0.2, hy: 0.52, hz: 0.58, c: [0.075 * k, 0.08 * k, 0.09 * k], seed: iy * 3 + iz });
          }
        }
      }
    }
    const props = [];
    const objs = A.objects || [];
    for (let i = 0; i < objs.length; i++) {
      const ob = objs[i];
      const kindO = ob.kind || '';
      if (kindO.indexOf('crate') >= 0) {
        const low = kindO.indexOf('low') >= 0;
        props.push({ index: i, kind: 'crate', x: origin[0] + ob.x / 100, y: origin[1] + (low ? 0.3 : 0.4), z: origin[2] + (ob.z || 0) / 100,
          hx: low ? 0.5 : 0.4, hy: low ? 0.3 : 0.4, hz: 0.4, c: lin('#7a6248') });
      } else if (kindO === 'spring') {
        props.push({ index: i, kind: 'spring', x: origin[0] + ob.x / 100, y: origin[1] + 0.05, z: origin[2] + (ob.z || 0) / 100,
          hx: 0.45, hy: 0.05, hz: 0.45, c: lin('#c9823a') });
      }
    }
    areas.push({
      id: A.id, origin, halfWidth: (A.halfWidth || 600) / 100, camera: A.camera || DEFAULT_CAMERA, light: A.light || DEFAULT_LIGHT,
      ranges, pieces, props, floorY: origin[1], kind, life: A.life || [], surface: A.surface || 'stone',
    });
  }
  return { verts: new Float32Array(B.v), idx: new Uint32Array(B.idx), areas, vertexCount: B.nv };
}
