// Stage scene files (assets/stages/<id>/<area>.json|.bin) match docs/stages/scene-format.md and the
// stage's declared budget: triangle counts, file sizes, index ranges, materials, object and break ranges.
// Owner: stages.
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stageFiles } from '../../tools/stagecheck.mjs';
import { decodeScene } from '../../tools/stagebuild/decode.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const HARD_TRIANGLES = 200000;   // CONTRACT / schema §7: per stage, all areas
const MAX_STAGE_BYTES = 8 * 1048576;
const MAX_MATERIAL = 7;          // 8 is render's own (pulse strips): never in a scene file

let pass = 0, fail = 0;
const ok = (c, name, why = '') => { if (c) { pass++; console.log(`ok ${name}`); } else { fail++; console.log(`FAIL ${name} ${why}`); } };

for (const file of stageFiles()) {
  const S = JSON.parse(readFileSync(file, 'utf8'));
  const id = S.id;
  const withFiles = S.areas.filter((a) => typeof a.scene === 'string' && a.scene.startsWith('assets/'));
  if (!withFiles.length) continue;
  ok(withFiles.length === S.areas.length, `${id}: every area has a scene file`, S.areas.filter((a) => !withFiles.includes(a)).map((a) => a.id).join(','));
  let tris = 0, bytes = 0;
  for (const A of withFiles) {
    const tag = `${id}/${A.id}`;
    const jp = join(ROOT, A.scene);
    if (!existsSync(jp)) { ok(false, `${tag}: ${A.scene} exists`); continue; }
    const J = JSON.parse(readFileSync(jp, 'utf8'));
    const bp = join(dirname(jp), J.bin || '');
    if (!J.bin || !existsSync(bp)) { ok(false, `${tag}: bin ${J.bin} exists`); continue; }
    const bin = readFileSync(bp);
    bytes += bin.length + statSync(jp).size;
    ok(J.format === 'loj-stage-1', `${tag}: format loj-stage-1`, J.format);
    ok(J.stage === id && J.area === A.id, `${tag}: names its stage and area`, `${J.stage}/${J.area}`);
    ok(bin.length === J.vertexCount * 28 + J.indexCount * 4, `${tag}: bin size = vertices*28 + indices*4`, `${bin.length} vs ${J.vertexCount * 28 + J.indexCount * 4}`);
    ok(J.indexCount % 3 === 0 && J.triangles === J.indexCount / 3, `${tag}: triangle count matches indices`);
    tris += J.indexCount / 3;
    // ranges: contiguous from 0, cover every index, valid flags
    let at = 0, rangesOk = true, why = '';
    for (const r of J.ranges) {
      if (r.first !== at || r.count <= 0 || r.count % 3) { rangesOk = false; why = `${r.name} first ${r.first} count ${r.count} (expected first ${at})`; break; }
      if (!['always', 'intact', 'broken'].includes(r.show)) { rangesOk = false; why = `${r.name} show ${r.show}`; break; }
      at += r.count;
    }
    ok(rangesOk && at === J.indexCount, `${tag}: ${J.ranges.length} ranges contiguous and cover all ${J.indexCount} indices`, why || `${at} covered`);
    const seen = new Set();
    ok(J.ranges.every((r) => !seen.has(r.name) && seen.add(r.name)), `${tag}: range names unique`);
    // the order render relies on: always+casts, intact, objects, always no-cast, broken
    const rank = (r) => (r.show === 'broken' ? 4 : r.show === 'intact' ? 1 : r.object ? 2 : r.casts ? 0 : 3);
    ok(J.ranges.every((r, i) => i === 0 || rank(J.ranges[i - 1]) <= rank(r)), `${tag}: ranges in the documented order`, J.ranges.map((r) => rank(r)).join(''));
    // vertices and indices
    let dec = null;
    try { dec = decodeScene(J, bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length)); } catch (e) { ok(false, `${tag}: decodes`, e.message); continue; }
    let maxIdx = 0; for (const i of dec.idx) if (i > maxIdx) maxIdx = i;
    ok(maxIdx < J.vertexCount, `${tag}: indices inside the vertex buffer`, `${maxIdx} >= ${J.vertexCount}`);
    let badMat = -1, badPos = -1, badN = -1;
    for (let v = 0; v < J.vertexCount; v++) {
      const w = v * 14, m = dec.verts[w + 12];
      if (m > MAX_MATERIAL || m !== bin[v * 28 + 19]) badMat = v;
      if (!Number.isFinite(dec.verts[w]) || !Number.isFinite(dec.verts[w + 1]) || !Number.isFinite(dec.verts[w + 2])) badPos = v;
      if (Math.hypot(dec.verts[w + 3], dec.verts[w + 4], dec.verts[w + 5]) < 0.5) badN = v;
    }
    ok(badMat < 0, `${tag}: materials 0..${MAX_MATERIAL}, albedo alpha = aM.x`, `vertex ${badMat}`);
    ok(badPos < 0, `${tag}: positions finite`, `vertex ${badPos}`);
    ok(badN < 0, `${tag}: normals unit length`, `vertex ${badN}`);
    const far = Math.max(...J.bounds[0].map(Math.abs), ...J.bounds[1].map(Math.abs));
    ok(far < 240, `${tag}: inside 240 m of the area origin (render's far plane is 260 m)`, `${far} m`);
    // objects and the break
    for (const o of A.objects || []) {
      const r = J.ranges.find((x) => x.object === o.id);
      ok(!!r && r.name === `obj:${o.id}` && Array.isArray(r.pivot) && r.pivot.length === 3, `${tag}: object ${o.id} has its range and pivot`);
    }
    if (A.break) {
      ok(J.ranges.some((r) => r.show === 'intact') && J.ranges.some((r) => r.show === 'broken'), `${tag}: break ${A.break.id} has intact and broken ranges`);
      ok(J.breakPieces.length >= 6, `${tag}: break ${A.break.id} has debris pieces`, `${J.breakPieces.length}`);
      const sides = A.break.part === 'wall' ? (A.break.side === 'both' ? [-1, 1] : [A.break.side === 'left' ? -1 : 1]) : [0];
      for (const s of sides) {
        ok(J.ranges.some((r) => r.show === 'intact' && (r.side || 0) === s) && J.ranges.some((r) => r.show === 'broken' && (r.side || 0) === s), `${tag}: ${A.break.part} break side ${s} has its ranges`);
        ok(J.breakPieces.some((p) => (p.side || 0) === s), `${tag}: debris for side ${s}`);
      }
      ok(J.breakPieces.every((p) => p.box.length === 6 && p.box.slice(3).every((h) => h > 0 && h < 3) && /^#[0-9a-f]{6}$/.test(p.albedo)), `${tag}: break pieces are boxes in metres with an albedo`);
    } else ok(!J.ranges.some((r) => r.show !== 'always') && !J.breakPieces.length, `${tag}: no break, so no intact/broken ranges or debris`);
    for (const L of J.life || []) ok((A.life || []).some((l) => l.id === L.id), `${tag}: life emitter ${L.id} is in the data file`);
    // draw groups shown at once (render draws per range): within the declared draw calls
    const shown = J.ranges.filter((r) => r.show !== 'broken').length;
    ok(!S.budget || !S.budget.drawCalls || shown <= S.budget.drawCalls, `${tag}: ${shown} ranges drawn at once <= ${S.budget && S.budget.drawCalls} draw calls`);
  }
  const budget = (S.budget && S.budget.triangles) || HARD_TRIANGLES;
  ok(budget <= HARD_TRIANGLES, `${id}: declared budget ${budget} <= ${HARD_TRIANGLES}`);
  ok(tris <= budget, `${id}: ${tris} triangles <= declared ${budget}`);
  ok(bytes <= MAX_STAGE_BYTES, `${id}: scene files ${(bytes / 1048576).toFixed(2)} MB <= ${MAX_STAGE_BYTES / 1048576} MB`);
}
console.log(`${pass} passed, ${fail} failed`);
process.exitCode = fail ? 1 : 0;
