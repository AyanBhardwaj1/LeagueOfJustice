// Vertex light baker (owner: stages). Offline, deterministic, single thread.
// Per vertex: hemisphere (sky above, ground below, one cheap bounce off what a ray hits) with occlusion,
// plus every baked light with a shadow ray. The moving key light is NOT baked: render adds it live.
import { hash3 } from './geom.mjs';

// ---------------------------------------------------------------- BVH over triangles
export class BVH {
  constructor(tris, albedo) {
    // tris: Float32Array, 9 floats per triangle. albedo: Float32Array, 3 per triangle (linear)
    this.T = tris; this.A = albedo;
    const n = tris.length / 9;
    this.n = n;
    const idx = new Uint32Array(n);
    const cx = new Float32Array(n), cy = new Float32Array(n), cz = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      idx[i] = i; const o = i * 9;
      cx[i] = (tris[o] + tris[o + 3] + tris[o + 6]) / 3; cy[i] = (tris[o + 1] + tris[o + 4] + tris[o + 7]) / 3; cz[i] = (tris[o + 2] + tris[o + 5] + tris[o + 8]) / 3;
    }
    const nodes = []; // [minx,miny,minz,maxx,maxy,maxz, left|start, right|count, leaf]
    const build = (s, e) => {
      let a0 = Infinity, a1 = Infinity, a2 = Infinity, b0 = -Infinity, b1 = -Infinity, b2 = -Infinity;
      let c0 = Infinity, c1 = Infinity, c2 = Infinity, d0 = -Infinity, d1 = -Infinity, d2 = -Infinity;
      for (let k = s; k < e; k++) {
        const t = idx[k], o = t * 9;
        for (let v = 0; v < 9; v += 3) {
          const x = tris[o + v], y = tris[o + v + 1], z = tris[o + v + 2];
          if (x < a0) a0 = x; if (y < a1) a1 = y; if (z < a2) a2 = z;
          if (x > b0) b0 = x; if (y > b1) b1 = y; if (z > b2) b2 = z;
        }
        if (cx[t] < c0) c0 = cx[t]; if (cy[t] < c1) c1 = cy[t]; if (cz[t] < c2) c2 = cz[t];
        if (cx[t] > d0) d0 = cx[t]; if (cy[t] > d1) d1 = cy[t]; if (cz[t] > d2) d2 = cz[t];
      }
      const me = nodes.length; nodes.push(null);
      const cnt = e - s;
      if (cnt <= 4) { nodes[me] = [a0, a1, a2, b0, b1, b2, s, cnt, 1]; return me; }
      const ex = d0 - c0, ey = d1 - c1, ez = d2 - c2;
      const ax = ex >= ey && ex >= ez ? 0 : (ey >= ez ? 1 : 2);
      const C = ax === 0 ? cx : (ax === 1 ? cy : cz);
      const lo = ax === 0 ? c0 : (ax === 1 ? c1 : c2), ext = ax === 0 ? ex : (ax === 1 ? ey : ez);
      // binned SAH (12 bins) on the longest axis
      let m = s;
      if (ext > 1e-9) {
        const NB = 12, bc = new Int32Array(NB), bb = new Float64Array(NB * 6);
        for (let b = 0; b < NB; b++) { bb[b * 6] = bb[b * 6 + 1] = bb[b * 6 + 2] = Infinity; bb[b * 6 + 3] = bb[b * 6 + 4] = bb[b * 6 + 5] = -Infinity; }
        const binOf = (t) => Math.min(NB - 1, ((C[t] - lo) / ext * NB) | 0);
        for (let k = s; k < e; k++) {
          const t = idx[k], b = binOf(t), o = t * 9; bc[b]++;
          for (let v = 0; v < 9; v += 3) for (let q = 0; q < 3; q++) {
            const val = tris[o + v + q];
            if (val < bb[b * 6 + q]) bb[b * 6 + q] = val; if (val > bb[b * 6 + 3 + q]) bb[b * 6 + 3 + q] = val;
          }
        }
        const area = (x) => { const dx = x[3] - x[0], dy = x[4] - x[1], dz = x[5] - x[2]; return dx < 0 ? 0 : dx * dy + dy * dz + dz * dx; };
        let best = Infinity, bestSplit = -1;
        for (let sp = 1; sp < NB; sp++) {
          const L = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity], R = L.slice();
          let nl = 0, nr = 0;
          for (let b = 0; b < NB; b++) {
            const tgt = b < sp ? L : R; if (b < sp) nl += bc[b]; else nr += bc[b];
            for (let q = 0; q < 3; q++) { tgt[q] = Math.min(tgt[q], bb[b * 6 + q]); tgt[3 + q] = Math.max(tgt[3 + q], bb[b * 6 + 3 + q]); }
          }
          if (!nl || !nr) continue;
          const cost = area(L) * nl + area(R) * nr;
          if (cost < best) { best = cost; bestSplit = sp; }
        }
        if (bestSplit > 0) {
          let i = s, j = e - 1;
          while (i <= j) { if (binOf(idx[i]) < bestSplit) i++; else { const tmp = idx[i]; idx[i] = idx[j]; idx[j] = tmp; j--; } }
          m = i;
        }
      }
      if (m === s || m === e) m = (s + e) >> 1;
      const l = build(s, m), r = build(m, e);
      nodes[me] = [a0, a1, a2, b0, b1, b2, l, r, 0];
      return me;
    };
    if (n) build(0, n);
    this.N = new Float32Array(nodes.length * 6);
    this.L = new Int32Array(nodes.length * 3);
    nodes.forEach((nd, i) => { for (let q = 0; q < 6; q++) this.N[i * 6 + q] = nd[q]; this.L[i * 3] = nd[6]; this.L[i * 3 + 1] = nd[7]; this.L[i * 3 + 2] = nd[8]; });
    this.idx = idx;
    this.stack = new Int32Array(128);
    this.hitT = 0; this.hitTri = -1;
  }

  /** Returns true if anything is hit within (0, tmax). anyHit: stop at the first hit. */
  trace(ox, oy, oz, dx, dy, dz, tmax, anyHit) {
    if (!this.n) return false;
    const N = this.N, L = this.L, T = this.T, idx = this.idx, st = this.stack;
    const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz;
    let sp = 0; st[sp++] = 0;
    let best = tmax, bestTri = -1;
    while (sp) {
      const ni = st[--sp], b = ni * 6;
      let t0 = (N[b] - ox) * ix, t1 = (N[b + 3] - ox) * ix;
      let tmin = t0 < t1 ? t0 : t1, tmx = t0 < t1 ? t1 : t0;
      t0 = (N[b + 1] - oy) * iy; t1 = (N[b + 4] - oy) * iy;
      tmin = Math.max(tmin, t0 < t1 ? t0 : t1); tmx = Math.min(tmx, t0 < t1 ? t1 : t0);
      t0 = (N[b + 2] - oz) * iz; t1 = (N[b + 5] - oz) * iz;
      tmin = Math.max(tmin, t0 < t1 ? t0 : t1); tmx = Math.min(tmx, t0 < t1 ? t1 : t0);
      if (tmx < Math.max(tmin, 0) || tmin > best) continue;
      const l = ni * 3;
      if (L[l + 2]) {
        const s = L[l], c = L[l + 1];
        for (let k = s; k < s + c; k++) {
          const t = idx[k], o = t * 9;
          const e1x = T[o + 3] - T[o], e1y = T[o + 4] - T[o + 1], e1z = T[o + 5] - T[o + 2];
          const e2x = T[o + 6] - T[o], e2y = T[o + 7] - T[o + 1], e2z = T[o + 8] - T[o + 2];
          const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
          const det = e1x * px + e1y * py + e1z * pz;
          if (det > -1e-9 && det < 1e-9) continue;
          const inv = 1 / det;
          const sx = ox - T[o], sy = oy - T[o + 1], sz = oz - T[o + 2];
          const u = (sx * px + sy * py + sz * pz) * inv; if (u < 0 || u > 1) continue;
          const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x;
          const v = (dx * qx + dy * qy + dz * qz) * inv; if (v < 0 || u + v > 1) continue;
          const tt = (e2x * qx + e2y * qy + e2z * qz) * inv;
          if (tt > 1e-4 && tt < best) { best = tt; bestTri = t; if (anyHit) { this.hitT = tt; this.hitTri = t; return true; } }
        }
      } else {
        st[sp++] = L[l]; st[sp++] = L[l + 1];
      }
    }
    this.hitT = best; this.hitTri = bestTri;
    return bestTri >= 0;
  }
}

// ---------------------------------------------------------------- the bake
/**
 * Two passes. Pass 1: direct light at every vertex from each baked light, with a shadow ray.
 * Pass 2: cosine-weighted hemisphere: a ray that escapes sees the sky/ground gradient; a ray that hits
 * picks up that triangle's outgoing light (albedo x its pass-1 light, plus lamps' own glow) = one bounce.
 * mesh: a Mesh (geom.mjs). env: { sky, ground, samples, maxDist, bounce, emissive, lights:[...] }
 * Light kinds: { kind:'dir', dir:[toward light], color } | { kind:'point'|'spot', pos, color, range, power, axis?, cosIn?, cosOut? }
 * Ranges shown 'intact' and 'broken' never shadow each other; the sky (material 3) shadows nothing.
 * Returns Float32Array of linear light, 3 per vertex. The moving key light is not in env.lights.
 */
export function bake(mesh, env, log = () => {}) {
  const samples = env.samples || 24, maxDist = env.maxDist || 40;
  const bounce = env.bounce === undefined ? 1 : env.bounce, emissive = env.emissive === undefined ? 1.5 : env.emissive;
  const ranges = [...mesh.ranges.values()];
  const P = mesh.P, Nn = mesh.N, C = mesh.C, M = mesh.M;
  const buildSet = (state) => {
    const tl = [], vi = [];
    for (const r of ranges) {
      if (r.show !== 'always' && r.show !== state) continue;
      const t = r.tris;
      for (let k = 0; k < t.length; k += 3) {
        const a = t[k], b = t[k + 1], c = t[k + 2];
        if (M[a] === 3) continue;
        for (const v of [a, b, c]) tl.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]);
        vi.push(a, b, c);
      }
    }
    const bvh = new BVH(new Float32Array(tl), null);
    bvh.V = Int32Array.from(vi);
    return bvh;
  };
  const t0 = Date.now();
  const sets = [buildSet('intact'), buildSet('broken')];
  log(`  bvh: ${sets[0].n} + ${sets[1].n} tris in ${Date.now() - t0} ms`);
  const nv = mesh.vertexCount;
  const stateOf = new Uint8Array(nv);
  for (const r of ranges) if (r.show === 'broken') for (const v of r.tris) stateOf[v] = 1;
  const direct = new Float32Array(nv * 3);
  const out = new Float32Array(nv * 3);
  let rays = 0;
  const t1 = Date.now();
  // ---- pass 1: direct
  for (let v = 0; v < nv; v++) {
    if (M[v] === 3) continue;
    const bvh = sets[stateOf[v]];
    const px = P[v * 3], py = P[v * 3 + 1], pz = P[v * 3 + 2];
    const nx = Nn[v * 3], ny = Nn[v * 3 + 1], nz = Nn[v * 3 + 2];
    const ox = px + nx * 0.012, oy = py + ny * 0.012, oz = pz + nz * 0.012;
    let r = 0, g = 0, b = 0;
    for (const L of env.lights || []) {
      let lx, ly, lz, dist, att = 1;
      if (L.kind === 'dir') {
        const d = L.dir, l = Math.hypot(d[0], d[1], d[2]);
        lx = d[0] / l; ly = d[1] / l; lz = d[2] / l; dist = L.shadowDist || 120;
      } else {
        lx = L.pos[0] - px; ly = L.pos[1] - py; lz = L.pos[2] - pz;
        dist = Math.hypot(lx, ly, lz); lx /= dist; ly /= dist; lz /= dist;
        const range = L.range || 12;
        if (dist > range) continue;
        const win = Math.max(0, 1 - Math.pow(dist / range, 4));
        att = (win * win) / (dist * dist + 0.25) * (L.power || 1);
        if (L.kind === 'spot') {
          const ax = L.axis, al = Math.hypot(ax[0], ax[1], ax[2]);
          const cd = -(lx * ax[0] + ly * ax[1] + lz * ax[2]) / al;
          const ci = L.cosIn || 0.9, co = L.cosOut || 0.75;
          const sp = Math.max(0, Math.min(1, (cd - co) / (ci - co)));
          att *= sp * sp * (3 - 2 * sp);
          if (att <= 0) continue;
        }
      }
      const ndl = nx * lx + ny * ly + nz * lz;
      const wrap = L.wrap || 0;
      const lit = Math.max(0, (ndl + wrap) / (1 + wrap));
      if (lit <= 0) continue;
      if (!L.noShadow) { rays++; if (bvh.trace(ox, oy, oz, lx, ly, lz, dist - 0.06, true)) continue; }
      r += L.color[0] * lit * att; g += L.color[1] * lit * att; b += L.color[2] * lit * att;
    }
    direct[v * 3] = r; direct[v * 3 + 1] = g; direct[v * 3 + 2] = b;
  }
  // ---- outgoing light per occluder triangle
  const sk = env.sky, gr = env.ground;
  const ambGuess = [(sk[0] + gr[0]) * 0.5, (sk[1] + gr[1]) * 0.5, (sk[2] + gr[2]) * 0.5];
  for (const bvh of sets) {
    const V = bvh.V, n = V.length / 3, R = new Float32Array(n * 3);
    for (let t = 0; t < n; t++) {
      for (let q = 0; q < 3; q++) {
        let s = 0;
        for (let k = 0; k < 3; k++) {
          const v = V[t * 3 + k];
          const e = M[v] === 5 ? emissive : 0;
          s += C[v * 3 + q] * (direct[v * 3 + q] + ambGuess[q] + e);
        }
        R[t * 3 + q] = (s / 3) * bounce;
      }
    }
    bvh.R = R;
  }
  // ---- pass 2: hemisphere (sky + one bounce)
  for (let v = 0; v < nv; v++) {
    if (M[v] === 3) continue;
    const bvh = sets[stateOf[v]], R = bvh.R;
    const px = P[v * 3], py = P[v * 3 + 1], pz = P[v * 3 + 2];
    const nx = Nn[v * 3], ny = Nn[v * 3 + 1], nz = Nn[v * 3 + 2];
    const ox = px + nx * 0.012, oy = py + ny * 0.012, oz = pz + nz * 0.012;
    let tx, ty, tz;
    if (Math.abs(nx) < 0.9) { tx = 0; ty = -nz; tz = ny; } else { tx = nz; ty = 0; tz = -nx; }
    const tl = Math.hypot(tx, ty, tz); tx /= tl; ty /= tl; tz /= tl;
    const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
    let r = 0, g = 0, b = 0;
    const spin = hash3(Math.round(px * 97), Math.round(py * 89), Math.round(pz * 83)) * Math.PI * 2;
    for (let s = 0; s < samples; s++) {
      const u1 = (s + 0.5) / samples, phi = s * 2.399963 + spin;
      const sr = Math.sqrt(u1), lx = sr * Math.cos(phi), ly = sr * Math.sin(phi), lz = Math.sqrt(Math.max(0, 1 - u1));
      const dx = tx * lx + bx * ly + nx * lz, dy = ty * lx + by * ly + ny * lz, dz = tz * lx + bz * ly + nz * lz;
      rays++;
      if (bvh.trace(ox, oy, oz, dx, dy, dz, maxDist, false)) {
        const t = bvh.hitTri * 3;
        r += R[t]; g += R[t + 1]; b += R[t + 2];
      } else {
        const h = Math.max(-1, Math.min(1, dy)) * 0.5 + 0.5;
        r += gr[0] + (sk[0] - gr[0]) * h; g += gr[1] + (sk[1] - gr[1]) * h; b += gr[2] + (sk[2] - gr[2]) * h;
      }
    }
    const fl = env.floor || [0, 0, 0];
    out[v * 3] = direct[v * 3] + r / samples + fl[0];
    out[v * 3 + 1] = direct[v * 3 + 1] + g / samples + fl[1];
    out[v * 3 + 2] = direct[v * 3 + 2] + b / samples + fl[2];
  }
  log(`  bake: ${nv} vertices, ${rays} rays in ${((Date.now() - t1) / 1000).toFixed(1)} s`);
  return out;
}
