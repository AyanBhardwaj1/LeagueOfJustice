#!/usr/bin/env node
// Stage scene builder (owner: stages). Builds assets/stages/<id>/<area>.json + .bin in render's format
// (docs/stages/scene-format.md): geometry from tools/stagebuild/scenes/<id>.mjs, vertex light baked here.
//
//   node tools/stagebuild/build.mjs                 build every stage that has a scene script
//   node tools/stagebuild/build.mjs tidal_lock      one stage
//   node tools/stagebuild/build.mjs --fast greybox  quick look (8 bake samples; do not commit those files)
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { bake } from './bake.mjs';
import { pack, writeArea } from './write.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const args = process.argv.slice(2);
const fast = args.includes('--fast');
const want = args.filter((a) => !a.startsWith('--'));
const ids = want.length ? want : readdirSync(join(HERE, 'scenes')).filter((f) => f.endsWith('.mjs')).map((f) => f.slice(0, -4));

let fail = 0;
for (const id of ids) {
  const t0 = Date.now();
  const data = JSON.parse(readFileSync(join(ROOT, 'data', 'stages', `${id}.json`), 'utf8'));
  const mod = await import(pathToFileURL(join(HERE, 'scenes', `${id}.mjs`)).href);
  const areas = mod.build();
  let tris = 0, bytes = 0;
  console.log(`${id}:`);
  for (const A of areas) {
    const env = { ...A.env };
    if (fast) env.samples = 8;
    const light = bake(A.mesh, env, (s) => console.log(s));
    const packed = pack(A.mesh, light, { stage: id, area: A.area, moon: A.moon, life: A.life, lights: A.lights, samples: env.samples });
    const dir = join(ROOT, 'assets', 'stages', id);
    writeArea(dir, packed);
    const j = packed.json;
    const size = statSync(join(dir, j.bin)).size + statSync(join(dir, `${A.area}.json`)).size;
    tris += j.triangles; bytes += size;
    console.log(`  ${A.area}: ${j.triangles} triangles, ${j.vertexCount} vertices, ${j.ranges.length} ranges, ${j.breakPieces.length} break pieces, ${(size / 1048576).toFixed(2)} MB`);
    for (const r of j.ranges) console.log(`    ${r.name.padEnd(22)} ${String(r.count / 3).padStart(7)} tris  ${r.show}${r.casts ? ' casts' : ''}`);
    const area = data.areas.find((a) => a.id === A.area);
    if (!area) { console.log(`  FAIL: area ${A.area} is not in data/stages/${id}.json`); fail++; }
  }
  const budget = data.budget || {};
  const over = budget.triangles && tris > budget.triangles;
  console.log(`  total ${tris} triangles (budget ${budget.triangles || '?'}${over ? ', OVER' : ''}), ${(bytes / 1048576).toFixed(2)} MB, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  if (over || tris > 200000) fail++;
}
process.exit(fail ? 1 : 0);
