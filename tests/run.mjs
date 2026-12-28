#!/usr/bin/env node
// League of Justice test runner (owner: qa).
//
// Runs every tests/**/*.test.mjs and tests/**/*.test.cjs as its own Node
// process (with --expose-gc), reads each file's last "N passed, M failed"
// line, prints one summary and exits non-zero when anything failed.
//
//   node tests/run.mjs                 all tests
//   node tests/run.mjs sim combat      only files whose path contains "sim" or "combat"
//   node tests/run.mjs --verbose       stream every line of every test
//   node tests/run.mjs --jobs 2        run two files at once (default 1: the machine is shared)
//   node tests/run.mjs --timeout 300   seconds per file before it is killed (default 180)
//   node tests/run.mjs --browser       also run tests that open a browser (QA_BROWSER=1), each under flock /tmp/loj-browser.lock
//   node tests/run.mjs --browser --soak  also the 10-minute browser soak (QA_SOAK=1)
//   node tests/run.mjs --strict        a skipped test counts as a failure
//   node tests/run.mjs -- --rounds 50  everything after -- is passed to every test file
//
// A test file prints "ok <name>", "FAIL <name> ..." and optionally
// "skip <name> ..." lines, and a last line "N passed, M failed".
// A file that crashes, times out, exits non-zero without counting a failure,
// or never prints the summary line counts as one failure.

import { spawn } from 'node:child_process';
import { readdirSync, statSync, readFileSync, existsSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const BROWSER_LOCK = '/tmp/loj-browser.lock'; // shared with every desk's browser runs (flock)
// children run in their own process groups (so a timeout can stop a browser test and its browser): pass a
// Ctrl-C or kill of this runner on to them
const live = new Set();
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { for (const k of live) k('SIGTERM'); process.exit(130); });

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');

const argv = process.argv.slice(2);
const opts = { verbose: false, jobs: 1, timeout: 180, browser: false, soak: false, strict: false, filters: [], pass: [] };
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--') { opts.pass = argv.slice(i + 1); break; }
  else if (a === '--verbose' || a === '-v') opts.verbose = true;
  else if (a === '--jobs' || a === '-j') opts.jobs = Math.max(1, parseInt(argv[++i], 10) || 1);
  else if (a === '--soak') opts.soak = true;
  else if (a === '--timeout') opts.timeout = Math.max(1, parseFloat(argv[++i]) || 180);
  else if (a === '--browser') opts.browser = true;
  else if (a === '--strict') opts.strict = true;
  else if (a === '--help' || a === '-h') {
    console.log(readHelp());
    process.exit(0);
  } else opts.filters.push(a);
}

function readHelp() {
  return [
    'usage: node tests/run.mjs [filters...] [--verbose] [--jobs N] [--timeout S] [--browser] [--soak] [--strict] [-- args for tests]',
  ].join('\n');
}

function findTests(dir, out) {
  let names;
  try { names = readdirSync(dir); } catch { return out; }
  names.sort();
  for (const n of names) {
    if (n === 'node_modules' || n.startsWith('.')) continue;
    const p = join(dir, n);
    let st;
    try { st = statSync(p); } catch { continue; }
    if (st.isDirectory()) findTests(p, out);
    else if (n.endsWith('.test.mjs') || n.endsWith('.test.cjs')) out.push(p);
  }
  return out;
}

let files = findTests(here, []);
if (opts.filters.length) {
  files = files.filter((f) => opts.filters.some((s) => relative(root, f).includes(s)));
}

const SUMMARY = /^\s*(\d+)\s+passed,\s*(\d+)\s+failed\b/;

function runFile(file) {
  return new Promise((resolve) => {
    const rel = relative(root, file);
    const t0 = Date.now();
    const env = { ...process.env };
    if (opts.browser) env.QA_BROWSER = '1';
    if (opts.soak) env.QA_SOAK = '1';
    // tests that open a browser take the shared browser lock (one browser on the machine at a time)
    let src = '';
    try { src = readFileSync(file, 'utf8').slice(0, 3000); } catch { /* unreadable: run it plainly */ }
    const lock = opts.browser && /QA_BROWSER/.test(src) && existsSync('/usr/bin/flock') ? ['/usr/bin/flock', BROWSER_LOCK] : [];
    const cmd = lock.length ? lock[0] : process.execPath;
    const argv = [...lock.slice(1), ...(lock.length ? [process.execPath] : []), '--expose-gc', file, ...opts.pass];
    const child = spawn(cmd, argv, { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
    const killAll = (sig) => { try { process.kill(-child.pid, sig); } catch { try { child.kill(sig); } catch { /* gone */ } } };
    live.add(killAll);
    let out = '';
    let err = '';
    let killed = false;
    // a file may ask for more time with a "// qa-timeout: <seconds>" line near its top (browser runs)
    let limit = opts.timeout;
    { const m = src.match(/\/\/\s*qa-timeout:\s*(\d+)/); if (m) limit = Math.max(limit, Number(m[1])); }
    if (lock.length) limit += 1800; // time spent waiting for the browser lock
    // SIGTERM first so a browser test can close its browser; SIGKILL if it is still there 15 s later
    let hard = 0;
    const timer = setTimeout(() => { killed = true; killAll('SIGTERM'); hard = setTimeout(() => killAll('SIGKILL'), 15000); }, limit * 1000);
    child.stdout.on('data', (d) => {
      out += d;
      if (opts.verbose) process.stdout.write(prefixLines(rel, String(d)));
    });
    child.stderr.on('data', (d) => {
      err += d;
      if (opts.verbose) process.stderr.write(prefixLines(rel, String(d)));
    });
    child.on('close', (code, signal) => {
      clearTimeout(timer); clearTimeout(hard);
      live.delete(killAll);
      resolve({ file: rel, code, signal, killed, out, err, ms: Date.now() - t0, limit });
    });
  });
}

function prefixLines(rel, s) {
  return s.split('\n').map((l, i, a) => (i === a.length - 1 && l === '' ? '' : `[${rel}] ${l}`)).join('\n');
}

function judge(r) {
  const lines = r.out.split('\n');
  let passed = 0, failed = 0, found = false;
  for (let i = lines.length - 1; i >= 0; i--) {
    const m = SUMMARY.exec(lines[i]);
    if (m) { passed = +m[1]; failed = +m[2]; found = true; break; }
    if (lines[i].trim() !== '') break; // the summary must be the last non-empty line
  }
  const fails = lines.filter((l) => /^\s*FAIL\b/.test(l));
  const skips = lines.filter((l) => /^\s*skip\b/.test(l));
  const problems = [];
  if (r.killed) problems.push(`timed out after ${r.limit || opts.timeout} s`);
  if (!found) problems.push('no "N passed, M failed" summary as the last line');
  if (r.code !== 0 && found && failed === 0) problems.push(`exited with code ${r.code}${r.signal ? ' ' + r.signal : ''} but counted no failure`);
  if (r.code === 0 && found && failed > 0) problems.push(`counted ${failed} failure(s) but exited 0`);
  if (problems.length) failed += 1;
  return { passed, failed, fails, skips, problems };
}

const results = [];
let next = 0;
async function worker() {
  while (next < files.length) {
    const f = files[next++];
    const r = await runFile(f);
    const j = judge(r);
    results.push({ ...r, ...j });
    const tag = j.failed ? 'FAIL' : 'ok  ';
    const extra = j.skips.length ? `, ${j.skips.length} skipped` : '';
    console.log(`${tag} ${r.file}  (${j.passed} passed, ${j.failed} failed${extra}, ${(r.ms / 1000).toFixed(1)} s)`);
    if (!opts.verbose) {
      for (const l of j.fails) console.log(`       ${l.trim()}`);
      for (const p of j.problems) console.log(`       FAIL ${p}`);
      if (j.problems.length) {
        const tail = (r.err || r.out).trim().split('\n').slice(-8);
        for (const l of tail) console.log(`       | ${l}`);
      }
      for (const l of j.skips) console.log(`       ${l.trim()}`);
    } else {
      for (const p of j.problems) console.log(`       FAIL ${p}`);
    }
  }
}

if (!files.length) {
  console.log(opts.filters.length ? `no test files match: ${opts.filters.join(' ')}` : 'no test files found under tests/');
  console.log('0 passed, 1 failed');
  process.exit(1);
}

const t0 = Date.now();
await Promise.all(Array.from({ length: Math.min(opts.jobs, files.length) }, worker));

let passed = 0, failed = 0, skipped = 0;
for (const r of results) { passed += r.passed; failed += r.failed; skipped += r.skips.length; }
if (opts.strict) failed += skipped;
const badFiles = results.filter((r) => r.failed).map((r) => r.file);
console.log('');
console.log(`${results.length} files in ${((Date.now() - t0) / 1000).toFixed(1)} s${badFiles.length ? `; failing: ${badFiles.join(', ')}` : ''}`);
if (skipped) console.log(`${skipped} skipped (not tested: see the skip lines above)${opts.strict ? ', counted as failures (--strict)' : ''}`);
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
