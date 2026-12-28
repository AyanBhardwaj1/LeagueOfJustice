// Viewer shim (owner: stages): stands in for src/render/stage.js through an import map, so render's own
// renderer, shaders, camera, lights and post draw the stages desk's scene files. Everything except
// buildStage comes from render's real module; buildStage uses the decoded scenes the viewer put on
// globalThis.__lojScenes (and falls back to render's procedural rooms when there are none).
import * as real from '/src/render/stage.js?real';
import { stateIndices } from '../decode.mjs';

export const SV_FLOATS = real.SV_FLOATS;
export const hexLin = real.hexLin;
export const lin = real.lin;
export const DEFAULT_LIGHT = real.DEFAULT_LIGHT;
export const DEFAULT_CAMERA = real.DEFAULT_CAMERA;

export function buildStage(json) {
  const scenes = globalThis.__lojScenes;
  if (!json || !scenes || !json.areas.every((a) => scenes[a.id])) return real.buildStage(json);
  const mode = globalThis.__lojSceneMode || { state: 'intact', side: 0 };
  let nv = 0, ni = 0;
  const parts = json.areas.map((A) => {
    const sc = scenes[A.id];
    const st = stateIndices(sc, mode.state, mode.side);
    const p = { A, sc, st, vbase: nv, ibase: ni };
    nv += sc.vertexCount; ni += st.count;
    return p;
  });
  const verts = new Float32Array(nv * SV_FLOATS), idx = new Uint32Array(ni);
  const areas = [];
  parts.forEach(({ A, sc, st, vbase, ibase }, a) => {
    verts.set(sc.verts, vbase * SV_FLOATS);
    for (let i = 0; i < st.count; i++) idx[ibase + i] = st.idx[i] + vbase;
    const o = A.origin || [0, 0, 0];
    const origin = [o[0] / 100, o[1] / 100, o[2] / 100];
    areas.push({
      id: A.id, origin, halfWidth: (A.halfWidth || 600) / 100, camera: A.camera || DEFAULT_CAMERA, light: A.light || DEFAULT_LIGHT,
      ranges: [{ first: ibase, count: st.castCount, casts: true }, { first: ibase + st.castCount, count: st.count - st.castCount, casts: false }],
      pieces: [], props: [], floorY: origin[1], kind: a === 0 ? 'room' : 'basement', life: A.life || [], surface: A.surface || 'stone',
    });
  });
  return { verts, idx, areas, vertexCount: nv };
}
