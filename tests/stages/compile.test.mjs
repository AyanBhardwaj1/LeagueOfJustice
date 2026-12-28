// Every stage file compiles with the sim's loader, and its object actions compile as moves without warnings (owner: stages).
import { readFileSync } from 'node:fs';
import { compileStage, compileMoveTable } from '../../src/data/load.js';
import { stageFiles } from '../../tools/stagecheck.mjs';

let pass = 0, fail = 0;
const ok = (c, name, why = '') => { if (c) { pass++; console.log(`ok ${name}`); } else { fail++; console.log(`FAIL ${name} ${why}`); } };
const rules = JSON.parse(readFileSync(new URL('../../data/rules.json', import.meta.url), 'utf8'));
for (const file of stageFiles()) {
  const json = JSON.parse(readFileSync(file, 'utf8'));
  const id = json.id;
  let c = null;
  try { c = compileStage(json, rules); } catch (e) { ok(false, `${id} compiles`, e.message); continue; }
  ok(c.areas.length === json.areas.length, `${id} compiles all ${json.areas.length} areas`);
  ok(c.areas[c.startArea].id === json.startArea, `${id} starts in ${json.startArea}`);
  for (const a of c.areas) if (a.brk) ok(json.areas[a.brk.to].id === json.areas.find(x => x.id === a.id).break.transition.to, `${id}/${a.id} break leads to ${json.areas[a.brk.to].id}`);
  const nActions = json.areas.reduce((n, a) => n + a.objects.reduce((m, o) => m + Object.keys(o.actions).length, 0), 0);
  ok(c.actions.length === nActions, `${id} compiles ${nActions} object actions`);
  try {
    const t = compileMoveTable([], rules, c.actions, {});
    ok(t.warnings.length === 0, `${id} object actions compile without warnings`, JSON.stringify(t.warnings));
  } catch (e) { ok(false, `${id} object actions compile`, e.message); }
}
console.log(`${pass} passed, ${fail} failed`);
process.exitCode = fail ? 1 : 0;
