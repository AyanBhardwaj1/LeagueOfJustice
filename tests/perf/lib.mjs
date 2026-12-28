// Shared helpers for the perf tests and tools (owner: perf). Not a test file itself.
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const readJson = (rel) => JSON.parse(readFileSync(join(ROOT, rel), 'utf8'));
export const imp = (rel) => import(pathToFileURL(join(ROOT, rel)).href);
export const has = (rel) => existsSync(join(ROOT, rel));
export const now = () => performance.now();

export function createReport() {
  let passed = 0, failed = 0;
  const r = {
    ok(name, note) { passed++; console.log('ok ' + name + (note ? '  ' + note : '')); },
    fail(name, detail) { failed++; console.log('FAIL ' + name + (detail ? ': ' + String(detail).replace(/\s*\n\s*/g, ' | ').slice(0, 700) : '')); },
    skip(name, why) { console.log('skip ' + name + (why ? ': ' + why : '')); },
    check(cond, name, detail) { if (cond) r.ok(name); else r.fail(name, typeof detail === 'function' ? detail() : detail); return !!cond; },
    note(s) { console.log('  ' + s); },
    done() { console.log(passed + ' passed, ' + failed + ' failed'); process.exitCode = failed ? 1 : 0; },
    get failed() { return failed; },
  };
  return r;
}

export function args(defaults) {
  const out = { ...defaults };
  const a = process.argv.slice(2);
  for (let i = 0; i < a.length; i++) {
    if (!a[i].startsWith('--')) continue;
    const k = a[i].slice(2);
    if (!(k in out)) continue;
    const v = a[i + 1] !== undefined && !a[i + 1].startsWith('--') ? a[++i] : 'true';
    out[k] = typeof defaults[k] === 'number' ? Number(v) : typeof defaults[k] === 'boolean' ? v !== 'false' : v;
  }
  return out;
}

// The parts in the shape main.js gives modes: parts.sim.{createMatch, step, ..., createView, fillView}, parts.events, parts.ai
export async function loadParts() {
  const [sim, view, events, load, ai] = await Promise.all([
    imp('src/sim/sim.js'), imp('src/sim/view.js'), imp('src/sim/events.js'), imp('src/data/load.js'), imp('src/ai/cpu.js'),
  ]);
  return {
    sim: { createMatch: sim.createMatch, step: sim.step, save: sim.save, restore: sim.restore, hash: sim.hash, snapshotSize: sim.snapshotSize, setOption: sim.setOption, resetPositions: sim.resetPositions, createView: view.createView, fillView: view.fillView },
    events, load, ai,
  };
}

// Entries shaped like main.js's getFighter/getStage: { id, json, compiled }
export function fighterEntry(parts, rules, id) {
  const json = readJson('data/fighters/' + id + '.json');
  return { id, json, compiled: parts.load.compileFighter(json, rules) };
}
export function stageEntry(parts, rules, id) {
  const json = readJson('data/stages/' + id + '.json');
  return { id, json, compiled: parts.load.compileStage ? parts.load.compileStage(json, rules) : json };
}

export function stats(arr) {
  const s = Array.from(arr).sort((x, y) => x - y);
  const n = s.length;
  const at = (p) => s[Math.min(n - 1, Math.max(0, Math.ceil(p * n) - 1))];
  let t = 0; for (const v of s) t += v;
  return { n, avg: n ? t / n : 0, p50: n ? at(0.5) : 0, p99: n ? at(0.99) : 0, max: n ? s[n - 1] : 0 };
}
