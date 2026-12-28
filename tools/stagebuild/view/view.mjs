// Stage viewer (owner: stages). ?stage=tidal_lock&area=0&state=intact|broken&side=-1|1&x0=-1.5&x1=1.5&frames=90
// Fighters are render's real puppets standing idle (a hand-filled view, no sim). Sets window.__shot when settled.
import { createRenderer } from '/src/render/renderer.js';
import { stubCreateView } from '/src/modes/stubs.js';
import { decodeScene } from '/tools/stagebuild/decode.mjs';

const Q = new URLSearchParams(location.search);
const stageId = Q.get('stage') || 'tidal_lock';
const ai = +(Q.get('area') || 0);
const err = (m) => { document.getElementById('err').textContent += m + '\n'; window.__error = (window.__error || '') + m + '\n'; };
window.addEventListener('error', (e) => err(String(e.message)));

async function getJSON(p) { const r = await fetch(p); if (!r.ok) throw new Error(`${p}: ${r.status}`); return r.json(); }
async function getBin(p) { const r = await fetch(p); if (!r.ok) throw new Error(`${p}: ${r.status}`); return r.arrayBuffer(); }

async function main() {
  const stage = await getJSON(`/data/stages/${stageId}.json`);
  const scenes = {};
  for (const A of stage.areas) {
    const sp = A.scene || '';
    if (!sp.startsWith('assets/')) throw new Error(`area ${A.id} has no scene file (${sp})`);
    const sj = await getJSON('/' + sp);
    const bin = await getBin('/' + sp.replace(/[^/]+$/, sj.bin));
    const o = A.origin || [0, 0, 0];
    scenes[A.id] = decodeScene(sj, bin, [o[0] / 100, o[1] / 100, o[2] / 100]);
    scenes[A.id].json = sj;
  }
  globalThis.__lojScenes = scenes;
  globalThis.__lojSceneMode = { state: Q.get('state') || 'intact', side: +(Q.get('side') || 0) };
  const fighters = [await getJSON('/data/fighters/meridian.json'), await getJSON('/data/fighters/gravel_saint.json')];
  const canvas = document.getElementById('gl');
  const r = createRenderer(canvas, { quality: Q.get('q') || 'high' });
  if (r.stats.error) throw new Error(r.stats.error);
  await r.load({ stage, fighters });
  const v = stubCreateView();
  const A = stage.areas[ai];
  const sp = A.spawn || [-150, 150];
  const x0 = Q.has('x0') ? +Q.get('x0') : sp[0] / 100, x1 = Q.has('x1') ? +Q.get('x1') : sp[1] / 100;
  v.phase = 'fight'; v.timer = 60; v.stage.id = stageId; v.stage.area = ai; v.stage.halfWidth = (A.halfWidth || 600) / 100;
  for (let i = 0; i < 2; i++) {
    const p = v.p[i];
    p.id = fighters[i].id; p.x = i ? x1 : x0; p.y = 0; p.facing = i ? -1 : 1; p.health = 10000; p.healthMax = 10000; p.state = 'idle';
    p.nHurt = 0; p.nHit = 0;
  }
  const frames = +(Q.get('frames') || 90);
  let k = 0;
  const tick = () => {
    v.frame++;
    r.frame(v, v, 1, null);
    if (++k < frames) requestAnimationFrame(tick);
    else {
      const s = r.stats, sc = scenes[A.id].json;
      document.getElementById('info').textContent = `${stageId} / ${A.id} (${globalThis.__lojSceneMode.state})  scene ${sc.triangles} tris  ` +
        `frame: ${s.drawCalls} draws ${s.triangles} tris  ${s.internalW}x${s.internalH}  ${s.gpuName}`;
      window.__stats = { drawCalls: s.drawCalls, triangles: s.triangles, gpu: s.gpuName, sceneTriangles: sc.triangles };
      window.__shot = true;
    }
  };
  requestAnimationFrame(tick);
}
main().catch((e) => { err(e.stack || String(e)); window.__shot = true; });
