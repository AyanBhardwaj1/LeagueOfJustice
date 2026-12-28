// Stage data checks (owner: stages): every data/stages/*.json against docs/stages/schema.md,
// plus a check that the checker itself catches broken files.
import { readFileSync } from 'node:fs';
import { checkStage, runAll, stageFiles } from '../../tools/stagecheck.mjs';

let extraPass = 0, extraFail = 0;
function mustFail(name, mutate) {
  const file = stageFiles().find(f => f.endsWith('tidal_lock.json'));
  const s = JSON.parse(readFileSync(file, 'utf8'));
  mutate(s);
  const log = console.log; let caught = 0;
  console.log = (l) => { if (String(l).startsWith('FAIL')) caught++; };
  try { checkStage(s, 'tidal_lock'); } catch { caught++; } finally { console.log = log; }
  if (caught) { extraPass++; console.log(`ok checker catches ${name}`); }
  else { extraFail++; console.log(`FAIL checker missed ${name}`); }
}
mustFail('an object without its mirror', s => { s.areas[0].objects[0].x = -470; });
mustFail('an unfair spawn', s => { s.areas[0].spawn = [-150, 200]; });
mustFail('an arrival gap under 300 cm', s => { s.areas[0].break.transition.arrive.defender.x = 0; });
mustFail('a plus-on-block swing', s => { for (const o of s.areas[0].objects) if (o.kind === 'cargo_hook') o.actions.neutral.hits[0].blockstun = 40; });
mustFail('a stage over 200k triangles', s => { s.budget.triangles = 210000; });

const r = runAll(stageFiles(), { extraPass, extraFail });
process.exitCode = r.fail ? 1 : 0;
