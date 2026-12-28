// Decode a loj-stage-1 scene (docs/stages/scene-format.md) into render's in-memory stage layout
// (src/render/stage.js: 14 floats per vertex = pos, normal, albedo linear, baked light linear, material, seed).
// Works in the browser and in Node. Owner: stages. Render may import or copy this.

export const SV_FLOATS = 14;
const SRGB = new Float32Array(256);
for (let i = 0; i < 256; i++) { const c = i / 255; SRGB[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }

/**
 * json: the parsed <area>.json; buf: ArrayBuffer of <area>.bin; origin: area origin in metres (world placement).
 * Returns { verts: Float32Array, idx: Uint32Array, sway: Uint8Array, vertexCount, ranges } with positions in world metres.
 */
export function decodeScene(json, buf, origin = [0, 0, 0]) {
  if (json.format !== 'loj-stage-1') throw new Error(`unknown scene format ${json.format}`);
  const nv = json.vertexCount, ni = json.indexCount;
  if (buf.byteLength !== nv * 28 + ni * 4) throw new Error(`scene ${json.stage}/${json.area}: bin is ${buf.byteLength} bytes, expected ${nv * 28 + ni * 4}`);
  const dv = new DataView(buf), u8 = new Uint8Array(buf);
  const verts = new Float32Array(nv * SV_FLOATS), sway = new Uint8Array(nv);
  for (let v = 0; v < nv; v++) {
    const o = v * 28, w = v * SV_FLOATS;
    verts[w] = dv.getFloat32(o, true) + origin[0];
    verts[w + 1] = dv.getFloat32(o + 4, true) + origin[1];
    verts[w + 2] = dv.getFloat32(o + 8, true) + origin[2];
    verts[w + 3] = dv.getInt8(o + 12) / 127; verts[w + 4] = dv.getInt8(o + 13) / 127; verts[w + 5] = dv.getInt8(o + 14) / 127;
    verts[w + 6] = SRGB[u8[o + 16]]; verts[w + 7] = SRGB[u8[o + 17]]; verts[w + 8] = SRGB[u8[o + 18]];
    const m = (u8[o + 23] * 8) / (255 * 255);
    verts[w + 9] = u8[o + 20] * m; verts[w + 10] = u8[o + 21] * m; verts[w + 11] = u8[o + 22] * m;
    verts[w + 12] = u8[o + 24]; verts[w + 13] = u8[o + 25];
    sway[v] = u8[o + 26];
  }
  const idx = new Uint32Array(buf.slice(nv * 28, nv * 28 + ni * 4));
  return { verts, idx, sway, vertexCount: nv, ranges: json.ranges };
}

/** Index list for one state of an area: casting ranges first, then the rest. state: 'intact' | 'broken'; side: which wall end broke (0 = all). */
export function stateIndices(scene, state = 'intact', side = 0) {
  const pick = (r) => {
    if (r.show === 'always') return true;
    const sideHit = !side || !r.side || r.side === side;
    if (state === 'broken') return r.show === 'broken' ? sideHit : !sideHit;
    return r.show === 'intact';
  };
  const casts = [], rest = [];
  for (const r of scene.ranges) if (pick(r)) (r.casts ? casts : rest).push(r);
  let n = 0; for (const r of [...casts, ...rest]) n += r.count;
  const out = new Uint32Array(n);
  let at = 0, castCount = 0;
  for (const r of [...casts, ...rest]) {
    out.set(scene.idx.subarray(r.first, r.first + r.count), at); at += r.count;
    if (r.casts) castCount += r.count;
  }
  return { idx: out, castCount, count: n };
}
