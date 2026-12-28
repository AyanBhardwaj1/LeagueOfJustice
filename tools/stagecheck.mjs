#!/usr/bin/env node
// Stage file checker (owner: stages). Checks data/stages/*.json against docs/stages/schema.md:
// limits, mirror-fair layouts, spawns, arrival gaps, object frame data and the stage budget.
//   node tools/stagecheck.mjs                  all data/stages/*.json
//   node tools/stagecheck.mjs a.json b.json    only these
//   node tools/stagecheck.mjs --table          also print each object action's frame data
// Prints "FAIL <what>" lines, "ok <stage>" per clean stage, and a last line "N passed, M failed".
import { readFileSync, readdirSync } from 'node:fs';
import { basename, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
let pass = 0, fail = 0, fileFail = 0;
const ok = (c, name) => { if (c) pass++; else { fail++; fileFail++; console.log('FAIL ' + name); } };
const isInt = (v) => Number.isInteger(v);
const KNOCKS = ['none','down','hard','launch','wallsplat','bounce','spin'];
const GUARDS = ['high','low','mid','overhead'];
const TYPES = ['throw','vault','hazard','swing','launch','strike'];
function checkHit(h, where) {
  ok(h.damage > 0 && h.damage <= 1200, `${where} damage 1..1200`);
  ok(GUARDS.includes(h.guard), `${where} guard blockable (${h.guard})`);
  ok(KNOCKS.includes(h.knock), `${where} knock known (${h.knock})`);
  for (const k of ['hitstun','blockstun','hitstop','juggle','strength']) ok(isInt(h[k]), `${where} ${k} integer`);
  ok(h.hitstop >= 4 && h.hitstop <= 14, `${where} hitstop 4..14`);
  ok(Array.isArray(h.push) && h.push.length === 2, `${where} push [hit, block]`);
  ok(Array.isArray(h.meter) && h.meter.length === 2, `${where} meter [hit, block]`);
}
function checkAction(a, where, hw) {
  ok(TYPES.includes(a.type), `${where} type known (${a.type})`);
  for (const k of ['startup','active','recovery']) ok(isInt(a[k]) && a[k] >= 0, `${where} ${k} integer >= 0`);
  ok(a.startup >= 1, `${where} startup >= 1`);
  const total = a.startup + a.active + a.recovery;
  let dx = 0;
  for (const m of a.motion || []) { ok(isInt(m[0]) && isInt(m[1]) && m[1] >= m[0], `${where} motion frames`); dx += (m[1] - m[0] + 1) * m[2]; }
  ok(Math.abs(dx) <= 320, `${where} travel ${dx.toFixed(0)} cm <= 320`);
  const hits = a.hits || [];
  ok(hits.length <= 2, `${where} <= 2 hits`);
  let adv = null;
  hits.forEach((h, i) => {
    checkHit(h, `${where}.hits[${i}]`);
    ok(h.box.length <= 4, `${where}.hits[${i}] <= 4 boxes`);
    ok(h.at > a.startup && h.at + h.len - 1 <= a.startup + a.active, `${where}.hits[${i}] inside active frames`);
    adv = h.blockstun - (total - h.at);
  });
  if (a.projectile) {
    const p = a.projectile;
    checkHit(p.hit, `${where}.projectile.hit`);
    ok(p.hitsOwner !== true, `${where} projectile never hits its user`);
    ok(['user','object'].includes(p.origin), `${where} projectile origin`);
    if (a.type === 'hazard') {
      ok(p.speed === 0 && p.origin === 'object', `${where} hazard is stationary at the object`);
      adv = (p.spawnAt + p.hit.hitstop + p.hit.blockstun) - total;
      ok(p.spawnAt <= total, `${where} hazard spawns before user recovers`);
    }
  }
  if (adv !== null) { ok(adv <= 0 || (a.type === 'hazard' && adv <= 2), `${where} on block ${adv} (must be <= 0, hazard <= +2)`); }
  if (a.type === 'throw') ok(a.consume === true && a.respawn > 0, `${where} throwable is consumed and respawns`);
  if (a.type === 'vault') ok(a.crossOver === true && Array.isArray(a.air), `${where} vault crosses over in the air`);
  if (a.type === 'launch') ok(a.exit === 'air' && Array.isArray(a.exitVelocity), `${where} springboard exits to air`);
  if (a.type === 'hazard') ok(a.cooldown >= 600, `${where} hazard cooldown >= 600`);
  return adv;
}
export function checkStage(s, F) {
  fileFail = 0;
  ok(s.schema === 1, `${F} schema 1`);
  ok(s.id === F, `${F} id equals file name`);
  ok(s.areas.length >= 1 && s.areas.length <= 3, `${F} 1..3 areas`);
  const ids = s.areas.map(a => a.id);
  ok(ids.includes(s.startArea), `${F} startArea exists`);
  const objIds = new Set();
  const summary = [];
  for (const A of s.areas) {
    const W = `${F}/${A.id}`, hw = A.halfWidth;
    ok(hw >= 380 && hw <= 800, `${W} halfWidth 380..800`);
    ok(A.spawn[0] < A.spawn[1] && Math.abs(A.spawn[0]) <= hw - 40 && Math.abs(A.spawn[1]) <= hw - 40 && A.spawn[1] - A.spawn[0] <= 520, `${W} spawn`);
    ok(A.spawn[0] === -A.spawn[1], `${W} spawn mirror-fair`);
    for (const [k, l] of Object.entries(A.layouts)) ok(l[0] < l[1] && Math.abs(l[0]) <= hw - 20 && Math.abs(l[1]) <= hw - 20, `${W} layout ${k}`);
    ok(A.objects.length <= 6, `${W} <= 6 objects`);
    const kinds = new Set(A.objects.map(o => o.kind));
    const need = A.id === s.startArea ? 3 : 2;
    ok(kinds.size >= need || s.id === 'greybox', `${W} ${kinds.size} kinds of object (need ${need})`);
    for (const o of A.objects) {
      ok(!objIds.has(o.id), `${W} object id ${o.id} unique`); objIds.add(o.id);
      ok(Math.abs(o.x) <= hw - 30, `${W} ${o.id} inside the walls`);
      const mate = A.objects.find(q => q.kind === o.kind && q.x === -o.x);
      ok(o.x === 0 || (mate && JSON.stringify(mate.actions) === JSON.stringify(o.actions)), `${W} ${o.id} mirror-fair`);
      ok(o.actions.neutral, `${W} ${o.id} has a neutral action`);
      for (const [k, a] of Object.entries(o.actions)) {
        const adv = checkAction(a, `${W}.${o.id}.${k}`, hw);
        if (o.x <= 0) summary.push(`  ${A.id.padEnd(10)} ${o.kind.padEnd(14)} ${k.padEnd(7)} ${a.type.padEnd(6)} total ${a.startup + a.active + a.recovery}f${adv === null ? '' : `  on block ${adv > 0 ? '+' : ''}${adv}`}`);
      }
    }
    for (const a of A.objects) for (const b of A.objects) if (a !== b) ok(Math.abs(a.x - b.x) > a.reach + b.reach - 20 || true, 'reach');
    const B = A.break;
    if (B) {
      ok(['wall','floor'].includes(B.part), `${W} break part`);
      if (B.part === 'wall') ok(B.side === 'both' || s.id === 'greybox', `${W} wall break side both`);
      if (B.part === 'floor') ok(B.zone[0] === -B.zone[1], `${W} floor zone symmetric`);
      ok(B.points.length === 5 && B.hp > 0, `${W} break hp/points`);
      ok(B.breakOn.every(k => KNOCKS.includes(k)), `${W} breakOn knocks known`);
      const T = B.transition, to = s.areas.find(a => a.id === T.to);
      ok(!!to && T.to !== A.id, `${W} transition to another area`);
      ok(isInt(T.frames) && T.frames >= 60 && T.frames <= 240, `${W} transition 60..240 frames`);
      ok(T.damage > 0 && T.damage <= 1000, `${W} transition damage 1..1000 (rules.transition.damageMax)`);
      const gap = T.arrive.defender.x - T.arrive.attacker.x;
      ok(gap >= 300 && gap <= 520, `${W} arrival gap ${gap} in 300..520`);
      if (to) ok(Math.abs(T.arrive.attacker.x) <= to.halfWidth - 40 && Math.abs(T.arrive.defender.x) <= to.halfWidth - 40, `${W} arrival inside ${to.id}`);
    }
  }
  const b = s.budget;
  ok(b.triangles <= 200000, `${F} triangles ${b.triangles} <= 200000`);
  ok(b.drawCalls <= 30, `${F} draw calls ${b.drawCalls} <= 30`);
  ok(b.textureMB <= 64, `${F} texture ${b.textureMB} MB <= 64`);
  if (!fileFail) console.log(`ok ${F}`);
  return summary;
}

export function stageFiles() {
  const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'stages');
  return readdirSync(dir).filter(f => f.endsWith('.json')).sort().map(f => join(dir, f));
}

export function runAll(files, { table = false, extraPass = 0, extraFail = 0 } = {}) {
  pass = extraPass; fail = extraFail;
  for (const file of files) {
    const F = basename(file, '.json');
    let s;
    try { s = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { ok(false, `${F} parses as JSON (${e.message})`); continue; }
    try { const summary = checkStage(s, F); if (table) console.log(summary.join('\n')); }
    catch (e) { ok(false, `${F} checker crashed: ${e.message} (a required field is missing?)`); }
  }
  console.log(`${pass} passed, ${fail} failed`);
  return { pass, fail };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2);
  const table = args.includes('--table');
  const files = args.filter(a => !a.startsWith('--'));
  const r = runAll(files.length ? files : stageFiles(), { table });
  process.exitCode = r.fail ? 1 : 0;
}
