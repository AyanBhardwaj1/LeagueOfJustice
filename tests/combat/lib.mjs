// Tiny test helpers for tests/combat (owner: combat). Prints "ok name" / "FAIL name: why", last line "N passed, M failed".
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
export const rules = () => readJson('data/rules.json');
export const fighterIds = () => fs.readdirSync(path.join(ROOT, 'data', 'fighters')).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort();
export const fighter = (id) => readJson(`data/fighters/${id}.json`);

export function runner() {
  let passed = 0, failed = 0;
  const check = (cond, name, why) => {
    if (cond) { passed++; console.log('ok ' + name); }
    else { failed++; console.log('FAIL ' + name + (why ? ': ' + (typeof why === 'function' ? why() : why) : '')); }
  };
  const test = (name, fn) => {
    try { const r = fn(); if (r === true || r === undefined) check(true, name); else check(false, name, r); }
    catch (e) { check(false, name, e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : String(e)); }
  };
  const done = () => { console.log(`${passed} passed, ${failed} failed`); process.exitCode = failed ? 1 : 0; };
  return { check, test, done };
}
