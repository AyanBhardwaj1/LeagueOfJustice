// Writes one area's scene in render's format (docs/stages/scene-format.md). Owner: stages.
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { linearToSrgb, toHex } from './geom.mjs';

export const VERTEX_BYTES = 28;

function rgbm(r, g, b) {
  const R = 8;
  let m = Math.max(r, g, b, 1e-6) / R;
  m = Math.min(1, Math.max(1 / 255, Math.ceil(m * 255) / 255));
  const k = 1 / (m * R);
  return [Math.min(255, Math.round(r * k * 255)), Math.min(255, Math.round(g * k * 255)), Math.min(255, Math.round(b * k * 255)), Math.round(m * 255)];
}

/** Pack a baked mesh. Returns { bin: Buffer, json }. extra: { stage, area, moon, life, lights, detail } */
export function pack(mesh, light, extra) {
  const ranges = [...mesh.ranges.values()].filter((r) => r.tris.length && !r.bakeOnly);
  // Order (scene-format.md): always+casts, intact, objects, always+no-cast, broken. So the intact view is one
  // span from 0, its shadow casters one span from 0, and the broken pieces sit at the end.
  const order = [
    ...ranges.filter((r) => r.show === 'always' && !r.object && r.casts),
    ...ranges.filter((r) => r.show === 'intact'),
    ...ranges.filter((r) => r.object),
    ...ranges.filter((r) => r.show === 'always' && !r.object && !r.casts),
    ...ranges.filter((r) => r.show === 'broken'),
  ];
  // compact: keep only vertices the written ranges use, in first-use order (bake-only geometry drops out)
  const remap = new Int32Array(mesh.vertexCount).fill(-1), keep = [];
  let ni = 0;
  for (const r of order) { ni += r.tris.length; for (const v of r.tris) if (remap[v] < 0) { remap[v] = keep.length; keep.push(v); } }
  const nv = keep.length;
  const buf = Buffer.alloc(nv * VERTEX_BYTES + ni * 4);
  // far ranges: no live key (extra.w = 255, render's key mask) and, until render reads that byte, normals
  // tilted up after the bake so the key's specular does not glaze distant silhouettes
  const far = new Uint8Array(mesh.vertexCount);
  for (const r of order) if (r.far) for (const v of r.tris) far[v] = 1;
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let w = 0; w < nv; w++) {
    const v = keep[w], o = w * VERTEX_BYTES;
    for (let q = 0; q < 3; q++) {
      const p = mesh.P[v * 3 + q];
      buf.writeFloatLE(p, o + q * 4);
      if (mesh.M[v] !== 3) { if (p < min[q]) min[q] = p; if (p > max[q]) max[q] = p; }
    }
    let n0 = mesh.N[v * 3], n1 = mesh.N[v * 3 + 1], n2 = mesh.N[v * 3 + 2];
    if (far[v]) { n1 += 2.5; const l = Math.hypot(n0, n1, n2); n0 /= l; n1 /= l; n2 /= l; }
    for (const [q, nn] of [[0, n0], [1, n1], [2, n2]]) buf.writeInt8(Math.max(-127, Math.min(127, Math.round(nn * 127))), o + 12 + q);
    buf.writeInt8(0, o + 15);
    for (let q = 0; q < 3; q++) buf.writeUInt8(Math.round(Math.min(1, Math.max(0, linearToSrgb(mesh.C[v * 3 + q]))) * 255), o + 16 + q);
    buf.writeUInt8(mesh.M[v], o + 19);
    const e = rgbm(light[v * 3], light[v * 3 + 1], light[v * 3 + 2]);
    for (let q = 0; q < 4; q++) buf.writeUInt8(e[q], o + 20 + q);
    buf.writeUInt8(mesh.M[v], o + 24); buf.writeUInt8(mesh.S[v], o + 25); buf.writeUInt8(mesh.W[v], o + 26); buf.writeUInt8(far[v] ? 255 : 0, o + 27);
  }
  let at = nv * VERTEX_BYTES, first = 0;
  const outRanges = [];
  for (const r of order) {
    for (const i of r.tris) { buf.writeUInt32LE(remap[i], at); at += 4; }
    const rr = { name: r.name, first, count: r.tris.length, casts: r.casts, show: r.show };
    if (r.show !== 'always' || r.side) rr.side = r.side || 0;
    if (r.object) rr.object = r.object;
    if (r.pivot) rr.pivot = r.pivot.map((x) => Math.round(x * 1000) / 1000);
    outRanges.push(rr);
    first += r.tris.length;
  }
  const json = {
    format: 'loj-stage-1',
    stage: extra.stage, area: extra.area,
    bin: `${extra.area}.bin`,
    vertexCount: nv, indexCount: ni, triangles: ni / 3,
    bounds: [min.map((x) => Math.round(x * 100) / 100), max.map((x) => Math.round(x * 100) / 100)],
    moon: extra.moon || null,
    detail: extra.detail || null,
    ranges: outRanges,
    breakPieces: mesh.pieces,
    life: extra.life || [],
    lights: (extra.lights || []).map((L) => ({ kind: L.kind, pos: L.pos, dir: L.dir, color: L.hex || toHex(L.color), use: L.use || 'bake' })),
    built: { tool: 'tools/stagebuild', samples: extra.samples },
  };
  return { bin: buf, json };
}

export function writeArea(dir, packed) {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, packed.json.bin), packed.bin);
  writeFileSync(join(dir, `${packed.json.area}.json`), JSON.stringify(packed.json, null, 1) + '\n');
}
