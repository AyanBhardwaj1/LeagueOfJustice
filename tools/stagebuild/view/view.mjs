// Stage viewer (owner: stages): render's real renderer loads the stage data file and its scene files
// (assets/stages/<id>/<area>.json|.bin) exactly as the game does; the fighters are render's puppets
// standing idle in a hand-filled view (no sim). Sets window.__shot when settled.
//   ?stage=tidal_lock&area=0&x0=-1.5&x1=1.5&frames=90
//   &break=floor|left|right   sends the sim's FLOOR_BREAK / WALL_BREAK event at frame 4 (debris flies)
//   &cracks=3                 view.stage.cracks
import { createRenderer } from '/src/render/renderer.js';
import { stubCreateView } from '/src/modes/stubs.js';

const Q = new URLSearchParams(location.search);
const stageId = Q.get('stage') || 'tidal_lock';
const ai = +(Q.get('area') || 0);
const err = (m) => { document.getElementById('err').textContent += m + '\n'; window.__error = (window.__error || '') + m + '\n'; };
window.addEventListener('error', (e) => err(String(e.message)));
async function getJSON(p) { const r = await fetch(p); if (!r.ok) throw new Error(`${p}: ${r.status}`); return r.json(); }

const EV_WALL_BREAK = 15, EV_FLOOR_BREAK = 16; // src/sim/events.js
async function main() {
  const stage = await getJSON(`/data/stages/${stageId}.json`);
  const fighters = [await getJSON('/data/fighters/meridian.json'), await getJSON('/data/fighters/gravel_saint.json')];
  const canvas = document.getElementById('gl');
  const r = createRenderer(canvas, { quality: Q.get('q') || 'high' });
  if (r.stats.error) throw new Error(r.stats.error);
  await r.load({ stage, fighters });
  if (r.stats.error) throw new Error(r.stats.error);
  const v = stubCreateView();
  const A = stage.areas[ai];
  const sp = A.spawn || [-150, 150];
  const x0 = Q.has('x0') ? +Q.get('x0') : sp[0] / 100, x1 = Q.has('x1') ? +Q.get('x1') : sp[1] / 100;
  v.phase = 'fight'; v.timer = 60; v.stage.id = stageId; v.stage.area = ai; v.stage.halfWidth = (A.halfWidth || 600) / 100;
  if (Q.has('cracks')) v.stage.cracks = +Q.get('cracks');
  for (let i = 0; i < 2; i++) {
    const p = v.p[i];
    p.id = fighters[i].id; p.x = i ? x1 : x0; p.y = 0; p.facing = i ? -1 : 1; p.health = 10000; p.healthMax = 10000; p.state = 'idle';
    p.nHurt = 0; p.nHit = 0;
  }
  const brk = Q.get('break');
  const ev = { count: 0, data: new Int32Array(8 * 4) };
  const frames = +(Q.get('frames') || 90);
  let k = 0;
  const tick = () => {
    v.frame++;
    ev.count = 0;
    if (brk && k === 4) {
      ev.count = 1; ev.data[0] = brk === 'floor' ? EV_FLOOR_BREAK : EV_WALL_BREAK; ev.data[1] = v.frame; ev.data[2] = 0;
      ev.data[3] = brk === 'left' ? -1 : 1;
      if (brk === 'floor') v.stage.floorBroken = true; else v.stage.wallBroken = true;
    }
    r.frame(v, v, 1, ev);
    if (++k < frames) requestAnimationFrame(tick);
    else {
      const s = r.stats;
      document.getElementById('info').textContent = `${stageId} / ${A.id}${brk ? ' (break ' + brk + ')' : ''}  scene files: ${s.stageFile || 'none'}  ` +
        `frame: ${s.drawCalls} draws ${s.triangles} tris  ${s.internalW}x${s.internalH}  ${s.gpuName}`;
      if (!s.stageFile) err('render did not load the scene files');
      window.__stats = { drawCalls: s.drawCalls, triangles: s.triangles, gpu: s.gpuName, stageFile: s.stageFile || '', error: s.error || '' };
      window.__shot = true;
    }
  };
  requestAnimationFrame(tick);
}
main().catch((e) => { err(e.stack || String(e)); window.__shot = true; });
