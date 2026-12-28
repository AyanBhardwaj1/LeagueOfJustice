// Shared helpers for qa tests and tools (owner: qa). Not a test file itself.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

// ---- reporting -------------------------------------------------------------
export function createReport() {
  let passed = 0, failed = 0, skipped = 0;
  const r = {
    ok(name, note) { passed++; console.log(`ok ${name}${note ? '  ' + note : ''}`); },
    fail(name, detail) {
      failed++;
      console.log(`FAIL ${name}${detail ? ': ' + oneLine(detail) : ''}`);
    },
    skip(name, reason) { skipped++; console.log(`skip ${name}${reason ? ': ' + reason : ''}`); },
    check(cond, name, detail) { if (cond) r.ok(name); else r.fail(name, typeof detail === 'function' ? detail() : detail); return !!cond; },
    note(s) { console.log(`  ${s}`); },
    get passed() { return passed; },
    get failed() { return failed; },
    get skipped() { return skipped; },
    done() {
      console.log(`${passed} passed, ${failed} failed`);
      process.exitCode = failed ? 1 : 0;
    },
  };
  return r;
}

function oneLine(s) {
  const t = String(s && s.stack && !(s instanceof String) ? (s.message + ' @ ' + firstFrame(s.stack)) : s);
  return t.replace(/\s*\n\s*/g, ' | ').slice(0, 600);
}
function firstFrame(stack) {
  const l = String(stack).split('\n').find((x) => /^\s+at /.test(x));
  return l ? l.trim().replace(/^at /, '').replace(ROOT + '/', '') : '';
}
export function errText(e) { return oneLine(e); }

// ---- arguments ---------------------------------------------------------------
export function args(defaults) {
  const out = { ...defaults };
  const a = process.argv.slice(2);
  for (let i = 0; i < a.length; i++) {
    if (!a[i].startsWith('--')) continue;
    const k = a[i].slice(2);
    const v = a[i + 1] !== undefined && !a[i + 1].startsWith('--') ? a[++i] : 'true';
    if (!(k in out)) continue; // ignore flags meant for other tests (the runner passes the same args to all)
    out[k] = typeof defaults[k] === 'number' ? Number(v) : typeof defaults[k] === 'boolean' ? v !== 'false' : v;
  }
  return out;
}

// ---- modules: a missing file is "not built yet", an import error is a bug ----
export async function importIfPresent(rel) {
  const p = join(ROOT, rel);
  if (!existsSync(p)) return { missing: true, path: rel };
  try {
    const mod = await import(pathToFileURL(p).href);
    return { mod, path: rel };
  } catch (e) {
    return { error: e, path: rel };
  }
}

// Loads every module a headless match needs. Returns { ok, missingNames[], errors[], sim, load, view, events, ai }.
export async function loadEngine({ needAi = false } = {}) {
  const want = {
    sim: 'src/sim/sim.js',
    load: 'src/data/load.js',
    view: 'src/sim/view.js',
    events: 'src/sim/events.js',
  };
  if (needAi) want.ai = 'src/ai/cpu.js';
  const out = { missing: [], errors: [] };
  for (const [k, rel] of Object.entries(want)) {
    let r = await importIfPresent(rel);
    if (k === 'ai' && r.missing) {
      // the contract names the folder, not the file
      for (const alt of ['src/ai/ai.js', 'src/ai/index.js']) { const r2 = await importIfPresent(alt); if (!r2.missing) { r = r2; break; } }
    }
    if (r.missing) out.missing.push(rel);
    else if (r.error) out.errors.push(`${rel}: ${errText(r.error)}`);
    else out[k] = r.mod;
  }
  out.ok = !out.missing.length && !out.errors.length;
  return out;
}

// ---- data -------------------------------------------------------------------
export function readJson(rel) {
  return JSON.parse(readFileSync(join(ROOT, rel), 'utf8'));
}
export function fighterFiles() {
  const dir = join(ROOT, 'data', 'fighters');
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((n) => n.endsWith('.json')).sort();
}
export function loadFighterJson() {
  return fighterFiles().map((n) => ({ file: `data/fighters/${n}`, json: readJson(`data/fighters/${n}`) }));
}
export function loadRules() {
  const p = join(ROOT, 'data', 'rules.json');
  return existsSync(p) ? readJson('data/rules.json') : null;
}
export function loadStage(id) {
  const dir = join(ROOT, 'data', 'stages');
  if (!existsSync(dir)) return null;
  const names = readdirSync(dir).filter((n) => n.endsWith('.json')).sort();
  if (!names.length) return null;
  const pick = (id && names.find((n) => n === `${id}.json`)) || names[0];
  return readJson(`data/stages/${pick}`);
}

// ---- deterministic test-side RNG (never Math.random) ------------------------
export function xorshift(seed) {
  let s = (seed | 0) || 0x9e3779b9;
  const next = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return s >>> 0; };
  next(); next();
  return { next, int: (n) => next() % n, chance: (p) => next() / 4294967296 < p };
}

// ---- input bits (contract section 3), read from src/core/input-bits.js when present
export const BITS = { L: 1, M: 2, H: 4, T: 8, X: 16, G: 32, I: 64, UP: 128, DOWN: 256, LEFT: 512, RIGHT: 1024, START: 2048 };
export async function inputBits() {
  const r = await importIfPresent('src/core/input-bits.js');
  if (r.mod) {
    const m = r.mod.default || r.mod;
    for (const k of Object.keys(BITS)) if (typeof m[k] === 'number' && m[k] !== BITS[k]) {
      throw new Error(`src/core/input-bits.js ${k}=${m[k]} but contract section 3 says ${BITS[k]}`);
    }
  }
  return BITS;
}

// Random but human-ish input stream: held directions, button presses with gaps,
// occasional motions and mashing. Writes into a preallocated Uint16Array(frames).
export function fillRandomInputs(out, rng) {
  const B = BITS;
  const dirs = [0, B.LEFT, B.RIGHT, B.UP, B.DOWN, B.DOWN | B.LEFT, B.DOWN | B.RIGHT, B.UP | B.LEFT, B.UP | B.RIGHT];
  const buttons = [B.L, B.M, B.H, B.T, B.X, B.G, B.I, B.L | B.M, B.M | B.H, B.L | B.H, B.L | B.X];
  const motions = [
    [B.DOWN, B.DOWN | B.RIGHT, B.RIGHT], [B.DOWN, B.DOWN | B.LEFT, B.LEFT], [B.RIGHT, B.DOWN, B.DOWN | B.RIGHT],
    [B.LEFT, B.DOWN, B.DOWN | B.LEFT], [B.DOWN, 0, B.DOWN], [B.DOWN, B.DOWN | B.RIGHT, B.RIGHT, B.DOWN, B.DOWN | B.RIGHT, B.RIGHT],
  ];
  let i = 0;
  const n = out.length;
  while (i < n) {
    const mode = rng.int(10);
    if (mode < 4) { // hold a direction, maybe with guard
      const d = dirs[rng.int(dirs.length)] | (rng.chance(0.15) ? B.G : 0);
      const len = 1 + rng.int(30);
      for (let k = 0; k < len && i < n; k++) out[i++] = d;
    } else if (mode < 7) { // single press then release
      const d = rng.chance(0.5) ? dirs[rng.int(dirs.length)] : 0;
      const b = buttons[rng.int(buttons.length)];
      const hold = 1 + rng.int(4);
      for (let k = 0; k < hold && i < n; k++) out[i++] = d | b;
      const gap = rng.int(12);
      for (let k = 0; k < gap && i < n; k++) out[i++] = d;
    } else if (mode < 9) { // a motion, mirrored half the time
      const mo = motions[rng.int(motions.length)];
      const flip = rng.chance(0.5);
      const b = buttons[rng.int(7)] | (rng.chance(0.2) ? buttons[rng.int(3)] : 0);
      for (let k = 0; k < mo.length && i < n; k++) {
        let v = mo[k];
        if (flip) v = (v & ~(B.LEFT | B.RIGHT)) | ((v & B.LEFT) ? B.RIGHT : 0) | ((v & B.RIGHT) ? B.LEFT : 0);
        out[i++] = v | (k === mo.length - 1 ? b : 0);
      }
    } else { // mash: anything at all, including illegal combinations
      const len = 1 + rng.int(20);
      for (let k = 0; k < len && i < n; k++) out[i++] = rng.next() & 0x0fff;
    }
  }
  return out;
}

// ---- match helpers --------------------------------------------------------------
// Builds whatever createMatch expects: compiled fighters when load.js has compileFighter.
export function compileAll(engine, jsons, rules) {
  const c = engine.load && (engine.load.compileFighter || (engine.load.default && engine.load.default.compileFighter));
  return jsons.map((j) => (c ? c(j, rules) : j));
}
// Compiles rules, fighters and stage once with src/data/load.js (when it has the functions).
// Returns { rules, rulesJson, fighters (compiled), fightersJson, stage, stageJson }.
export function prepare(engine, fightersJson, rulesJson, stageJson) {
  const L = engine.load || {};
  const rules = L.compileRules ? L.compileRules(rulesJson) : rulesJson;
  const fighters = fightersJson.map((j) => (L.compileFighter ? L.compileFighter(j, rules) : j));
  const stage = L.compileStage ? L.compileStage(stageJson, rules) : stageJson;
  return { rules, rulesJson, fighters, fightersJson, stage, stageJson };
}

export function now() { return Number(process.hrtime.bigint()) / 1e6; }

export function percentile(sorted, p) {
  if (!sorted.length) return NaN;
  const i = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[i];
}
