// Static checks of the code against docs/CONTRACT.md section 1 (owner: qa; each file's owner fixes it).
//   node tests/qa/code.test.mjs
// - every src/**/*.js and index.html module parses as an ES module
// - every relative import names a file that exists, with its .js extension; no bare package imports
// - nothing is loaded from other sites (Google Fonts allowed)
// - src/sim, src/data, src/ai, src/core use no window, document, performance.now, Date, Math.random,
//   requestAnimationFrame or localStorage, and src/sim, src/data, src/ai no Math.sin/cos/… on floats
//   (results differ between browsers; Math.sqrt and Math.round are exact and allowed outside step())
// - no alert / confirm / prompt (they break inside a sandboxed frame)
// - src/sim, src/data, src/ai, src/core import in Node 22 with no DOM
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, relative, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { createReport, ROOT, errText } from './lib.mjs';

const R = createReport();

function walk(dir, out) {
  if (!existsSync(dir)) return out;
  for (const n of readdirSync(dir).sort()) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (n.endsWith('.js') || n.endsWith('.mjs')) out.push(p);
  }
  return out;
}
const files = walk(join(ROOT, 'src'), []);
if (!files.length) { R.skip('code rules', 'no src/ yet'); R.done(); process.exit(); }

// strip comments and string/template contents so the scans only see code
function codeOnly(src) {
  let out = '', i = 0;
  const n = src.length;
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === '/' && d === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && d === '*') { i += 2; while (i < n && !(src[i] === '*' && src[i + 1] === '/')) { if (src[i] === '\n') out += '\n'; i++; } i += 2; continue; }
    if (c === '"' || c === "'" || c === '`') {
      const q = c; out += q; i++;
      while (i < n && src[i] !== q) { if (src[i] === '\\') i++; else if (src[i] === '\n') out += '\n'; i++; }
      out += q; i++; continue;
    }
    out += c; i++;
  }
  return out;
}
// strip comments only (keeps strings, for the import scan)
function noComments(src) {
  let out = '', i = 0;
  const n = src.length;
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === '/' && d === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && d === '*') { i += 2; while (i < n && !(src[i] === '*' && src[i + 1] === '/')) { if (src[i] === '\n') out += '\n'; i++; } i += 2; continue; }
    if (c === '"' || c === "'" || c === '`') {
      const q = c; out += q; i++;
      while (i < n && src[i] !== q) { if (src[i] === '\\') { out += src[i] + (src[i + 1] || ''); i += 2; continue; } out += src[i]; i++; }
      out += q; i++; continue;
    }
    out += c; i++;
  }
  return out;
}
const lineOf = (text, idx) => text.slice(0, idx).split('\n').length;

const parseFail = [], badImport = [], bare = [], remote = [], dom = [], trig = [], dialogs = [];
const NODE_SAFE = /^src\/(sim|data|ai|core)\//;
const NO_TRIG = /^src\/(sim|data|ai)\//;
for (const f of files) {
  const rel = relative(ROOT, f);
  const src = readFileSync(f, 'utf8');
  const r = spawnSync(process.execPath, ['--input-type=module', '--check'], { input: src, encoding: 'utf8' });
  if (r.status !== 0) parseFail.push(`${rel}: ${(r.stderr || '').split('\n').find((l) => /Error/.test(l)) || 'does not parse'}`);
  const re = /(?:^|[\s;])(?:import|export)\s[^'"`]*?from\s*['"]([^'"]+)['"]|(?:^|[\s;(])import\s*\(\s*['"]([^'"]+)['"]\s*\)|^\s*import\s*['"]([^'"]+)['"]/gm;
  let m;
  const srcNc = noComments(src);
  while ((m = re.exec(srcNc))) {
    const spec = m[1] || m[2] || m[3];
    if (!spec) continue;
    if (spec.startsWith('./') || spec.startsWith('../')) {
      if (!/\.m?js$/.test(spec)) badImport.push(`${rel}:${lineOf(srcNc, m.index)} imports "${spec}" without .js`);
      else if (!existsSync(resolve(dirname(f), spec))) badImport.push(`${rel}:${lineOf(srcNc, m.index)} imports "${spec}", which does not exist`);
    } else if (/^https?:/.test(spec)) remote.push(`${rel}: imports ${spec}`);
    else if (!spec.startsWith('/')) bare.push(`${rel}:${lineOf(srcNc, m.index)} imports package "${spec}"`);
  }
  const urls = src.match(/https?:\/\/[^\s'"`)]+/g) || [];
  for (const u of urls) {
    if (/fonts\.(googleapis|gstatic)\.com/.test(u)) continue;
    // a URL in a comment or in plain text is fine; only flag fetch/import/src/href uses
    const at = src.indexOf(u);
    const before = src.slice(Math.max(0, at - 40), at);
    if (/(fetch|import|src\s*=|href\s*=|url\(|new URL|Worker)\s*\(?\s*['"`]?$/.test(before)) remote.push(`${rel}: loads ${u}`);
  }
  const code = codeOnly(src);
  if (NODE_SAFE.test(rel)) {
    // globals only: "x.window" (a property) and a parameter named window are fine
    const forb = /(?<![.\w$])(window|document|navigator|globalThis)\s*\.\s*\w+|(?<![.\w$])typeof\s+(window|document)\b|(?<![.\w$])(localStorage|sessionStorage|requestAnimationFrame)\b|(?<![.\w$])performance\s*\.\s*now\b|(?<![.\w$])Date\s*\.\s*now\b|\bnew\s+Date\b|(?<![.\w$])Math\s*\.\s*random\b/g;
    while ((m = forb.exec(code))) dom.push(`${rel}:${lineOf(code, m.index)} uses ${m[0].replace(/\s+/g, '')}`);
  }
  if (NO_TRIG.test(rel)) {
    const t = /\bMath\s*\.\s*(sin|cos|tan|asin|acos|atan|atan2|sinh|cosh|tanh|exp|expm1|log|log2|log10|log1p|pow|cbrt|hypot)\b/g;
    while ((m = t.exec(code))) trig.push(`${rel}:${lineOf(code, m.index)} Math.${m[1]}`);
  }
  const dlg = /(?<![.\w])(alert|confirm|prompt)\s*\(|window\s*\.\s*(alert|confirm|prompt)\s*\(/g;
  while ((m = dlg.exec(code))) dialogs.push(`${rel}:${lineOf(code, m.index)} ${m[0].replace(/\s*\($/, '')}()`);
}
const show = (l) => `${l.length}: ${l.slice(0, 10).join('; ')}${l.length > 10 ? ' …' : ''}`;
R.check(!parseFail.length, `every src module parses as an ES module (${files.length} files)`, () => show(parseFail));
R.check(!badImport.length, 'every relative import exists and ends in .js', () => show(badImport));
R.check(!bare.length, 'no package imports at runtime', () => show(bare));
R.check(!remote.length, 'nothing loaded from other sites (Google Fonts aside)', () => show(remote));
R.check(!dom.length, 'src/sim, src/data, src/ai, src/core use no DOM, clock or Math.random', () => show(dom));
R.check(!trig.length, 'src/sim, src/data, src/ai use no Math.sin/cos/exp/pow/… (not the same on every browser)', () => show(trig));
R.check(!dialogs.length, 'no alert / confirm / prompt', () => show(dialogs));

// index.html: its module script exists; no remote scripts
const html = join(ROOT, 'index.html');
if (!existsSync(html)) R.skip('index.html', 'not present yet');
else {
  const h = readFileSync(html, 'utf8');
  const scripts = [...h.matchAll(/<script[^>]*src=["']([^"']+)["'][^>]*>/g)].map((x) => x[1]);
  const missing = scripts.filter((s) => !/^https?:/.test(s) && !existsSync(join(ROOT, s.split('?')[0])));
  const far = scripts.filter((s) => /^https?:/.test(s));
  R.check(scripts.length && !missing.length && !far.length, 'index.html loads its module scripts from this folder', () => `missing ${missing.join(', ') || '-'}; remote ${far.join(', ') || '-'}; scripts ${scripts.join(', ') || 'none'}`);
  const links = [...h.matchAll(/<link[^>]*href=["']([^"']+)["']/g)].map((x) => x[1]).filter((u) => /^https?:/.test(u) && !/fonts\.(googleapis|gstatic)\.com/.test(u));
  R.check(!links.length, 'index.html links nothing from other sites but Google Fonts', () => links.join(', '));
}

// Node-safe parts import in Node with no DOM
const nodeSafe = files.filter((f) => NODE_SAFE.test(relative(ROOT, f)));
const importFail = [];
for (const f of nodeSafe) {
  try { await import(pathToFileURL(f).href); } catch (e) { importFail.push(`${relative(ROOT, f)}: ${errText(e)}`); }
}
R.check(!importFail.length, `src/sim, src/data, src/ai, src/core import in Node with no DOM (${nodeSafe.length} files)`, () => show(importFail));
R.done();
