// 10-minute soak in the browser (owner: qa). Opens a browser for over ten minutes, so it only runs with
//   QA_BROWSER=1 QA_SOAK=1 node tests/qa/soak.test.cjs      or   node tests/run.mjs --browser --soak
// qa-timeout: 1500
//
// CPU vs CPU (?test=cpu, which starts a new match whenever one ends) for QA_SOAK_SECONDS (default 600) after
// 30 s of warm-up. Every 60 s a full GC, then the JS heap is read: it must stay flat after the first two
// minutes. Also judged over the whole soak: no textures or buffers made after warm-up, no WebGL, console or
// page errors, the context never lost, matches keep finishing. Frame times are SOFTWARE GL, NOT REPRESENTATIVE
// (and include the forced GCs).
// Chrome's own memory is watched from outside every 10 s (/proc of this process's browser tree): GPU-side shared
// memory of the renderer must stay flat too. If the page dies (it was once killed at 8 GB), the soak fails at once.
// Browser runs share the machine: run it as  flock /tmp/loj-browser.lock node tests/qa/soak.test.cjs
'use strict';
const path = require('node:path');
const fs = require('node:fs');

// this process's descendants with their Chrome process type and memory (MB)
function chromeMem() {
  const parent = new Map();
  for (const d of fs.readdirSync('/proc')) {
    if (!/^\d+$/.test(d)) continue;
    try { const st = fs.readFileSync(`/proc/${d}/stat`, 'utf8'); parent.set(+d, +st.slice(st.lastIndexOf(')') + 2).split(' ')[1]); } catch { /* gone */ }
  }
  const mine = new Set([process.pid]);
  for (let grew = true; grew;) { grew = false; for (const [pid, pp] of parent) if (!mine.has(pid) && mine.has(pp)) { mine.add(pid); grew = true; } }
  const out = [];
  for (const pid of mine) {
    if (pid === process.pid) continue;
    try {
      const cmd = fs.readFileSync(`/proc/${pid}/cmdline`, 'utf8');
      if (!/chrome/.test(cmd)) continue;
      const t = (cmd.match(/--type=([a-z-]+)/) || [])[1] || 'browser';
      const st = fs.readFileSync(`/proc/${pid}/status`, 'utf8');
      const g = (k) => +((st.match(new RegExp(k + ':\\s+(\\d+)')) || [])[1] || 0) / 1024;
      out.push({ pid, t, anon: g('RssAnon'), shmem: g('RssShmem') });
    } catch { /* gone */ }
  }
  return out;
}

if (process.env.QA_BROWSER !== '1' || process.env.QA_SOAK !== '1') {
  console.log('skip qa/soak runs a browser for 10 minutes: run with QA_BROWSER=1 QA_SOAK=1 or node tests/run.mjs --browser --soak');
  console.log('0 passed, 0 failed');
} else {
  const { runPerf, SOFT } = require('../../tools/perf.cjs');
  const out = path.join(__dirname, '..', '..', 'out', 'perf', 'soak');
  const secs = Number(process.env.QA_SOAK_SECONDS || 600);
  let p = 0, f = 0;
  const check = (c, n, d) => { if (c) { p++; console.log(`ok soak: ${n}`); } else { f++; console.log(`FAIL soak: ${n}${d ? ': ' + d : ''}`); } };
  // outside watch: the biggest renderer every 10 s; a vanished renderer ends the soak
  const t0 = Date.now();
  const mem = [];
  let seenRenderer = false, died = null;
  const watch = setInterval(() => {
    const ps = chromeMem();
    const r = ps.filter((x) => x.t === 'renderer').sort((a, b) => b.shmem + b.anon - a.shmem - a.anon)[0];
    const gpu = ps.find((x) => x.t === 'gpu-process');
    const s = Math.round((Date.now() - t0) / 1000);
    if (r && r.anon + r.shmem > 60) { seenRenderer = true; mem.push({ s, shmem: r.shmem, anon: r.anon, gpuAnon: gpu ? gpu.anon : 0 }); }
    else if (seenRenderer && !died && ps.length) {
      died = s;
      const last = mem[mem.length - 1];
      check(false, 'the page stays alive for the whole soak', `the renderer vanished at ${s} s (last seen: shmem ${last ? last.shmem.toFixed(0) : '?'} MB, anon ${last ? last.anon.toFixed(0) : '?'} MB); see dmesg for an OOM kill`);
      printMem();
      console.log(`${p} passed, ${f} failed`);
      process.exit(1);
    }
  }, 10000);
  watch.unref();
  const printMem = () => { if (mem.length) console.log(`  renderer shared memory (MB) every 60 s: ${mem.filter((x, i) => i % 6 === 0).map((x) => `${x.s}s:${x.shmem.toFixed(0)}`).join(' ')}`); };
  runPerf({ seconds: secs, warm: 30, gcEvery: 60, sampling: false, width: 1280, height: 720, dpr: 1, quiet: true, out }).then((r) => {
    const judged = /errors|WebGL|context|textures|buffers|requests|ready|GPU memory/i; // garbage: not sampled in the soak (alloc.test and perf.test judge it)
    for (const c of r.checks) if (judged.test(c.name)) check(c.ok, c.name, c.detail);
    const g = (r.heap && r.heap.gcSamples) || [];
    console.log(`  heap after GC (MB) every 60 s: ${g.map((x) => x.mb.toFixed(2)).join(' ')}`);
    const settled = g.filter((x) => x.s >= 120);
    if (settled.length >= 3) {
      const first = settled[0].mb, last = settled[settled.length - 1].mb;
      const n = settled.length;
      let sx = 0, sy = 0, sxx = 0, sxy = 0;
      for (const x of settled) { sx += x.s; sy += x.mb; sxx += x.s * x.s; sxy += x.s * x.mb; }
      const slope = (n * sxy - sx * sy) / Math.max(1e-9, n * sxx - sx * sx); // MB per second
      const trendKB = slope * (settled[n - 1].s - settled[0].s) * 1024;
      check(last - first < 1 && trendKB < 1024, `JS heap after GC stays flat from minute 2 to the end (${((last - first) * 1024).toFixed(0)} KB, trend ${trendKB.toFixed(0)} KB)`,
        `${first.toFixed(2)} MB -> ${last.toFixed(2)} MB`);
    } else check(false, 'enough heap samples after minute 2', `${settled.length} samples (soak shorter than 4 minutes?)`);
    clearInterval(watch);
    printMem();
    const ms = mem.filter((x) => x.s >= 120);
    if (ms.length >= 6) {
      const a = ms[0], b = ms[ms.length - 1];
      check(b.shmem - a.shmem < 64, `the renderer's GPU shared memory stays flat from minute 2 (${(b.shmem - a.shmem).toFixed(0)} MB)`, `${a.shmem.toFixed(0)} MB at ${a.s} s -> ${b.shmem.toFixed(0)} MB at ${b.s} s`);
      check(b.anon - a.anon < 128, `the renderer's own memory stays flat from minute 2 (${(b.anon - a.anon).toFixed(0)} MB)`, `${a.anon.toFixed(0)} MB -> ${b.anon.toFixed(0)} MB`);
    } else console.log(`  (renderer memory not judged: ${ms.length} samples after minute 2; /proc not readable?)`);
    const gm = r.game || {};
    // software GL plays about a third of real time here, so one best of 3 can take the whole 10 minutes
    check((gm.matches | 0) >= 1, `matches keep finishing (${gm.matches | 0} in ${(secs / 60).toFixed(0)} minutes, ${SOFT})`, `matches ${gm.matches}`);
    console.log(`  (${SOFT}) fps ${r.frameMs.fps.toFixed(1)}, worst frame ${r.frameMs.worst.toFixed(1)} ms; report ${r.files && r.files[0]}`);
    console.log(`${p} passed, ${f} failed`);
    process.exitCode = f ? 1 : 0;
  }).catch((e) => {
    console.log(`FAIL soak run: ${String((e && e.stack) || e).split('\n').slice(0, 3).join(' | ')}`);
    console.log(`${p} passed, ${f + 1} failed`);
    process.exitCode = 1;
  });
}
