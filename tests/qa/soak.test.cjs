// 10-minute soak in the browser (owner: qa). Opens a browser for over ten minutes, so it only runs with
//   QA_BROWSER=1 QA_SOAK=1 node tests/qa/soak.test.cjs      or   node tests/run.mjs --browser --soak
// qa-timeout: 1500
//
// CPU vs CPU (?test=cpu, which starts a new match whenever one ends) for QA_SOAK_SECONDS (default 600) after
// 30 s of warm-up. Every 60 s a full GC, then the JS heap is read: it must stay flat after the first two
// minutes. Also judged over the whole soak: no textures or buffers made after warm-up, no WebGL, console or
// page errors, the context never lost, matches keep finishing. Frame times are SOFTWARE GL, NOT REPRESENTATIVE
// (and include the forced GCs).
'use strict';
const path = require('node:path');

if (process.env.QA_BROWSER !== '1' || process.env.QA_SOAK !== '1') {
  console.log('skip qa/soak runs a browser for 10 minutes: run with QA_BROWSER=1 QA_SOAK=1 or node tests/run.mjs --browser --soak');
  console.log('0 passed, 0 failed');
} else {
  const { runPerf, SOFT } = require('../../tools/perf.cjs');
  const out = path.join(__dirname, '..', '..', 'out', 'perf', 'soak');
  const secs = Number(process.env.QA_SOAK_SECONDS || 600);
  let p = 0, f = 0;
  const check = (c, n, d) => { if (c) { p++; console.log(`ok soak: ${n}`); } else { f++; console.log(`FAIL soak: ${n}${d ? ': ' + d : ''}`); } };
  runPerf({ seconds: secs, warm: 30, gcEvery: 60, width: 1280, height: 720, dpr: 1, quiet: true, out }).then((r) => {
    const judged = /errors|WebGL|context|textures|buffers|requests|ready|garbage|GPU memory/i;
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
    const gm = r.game || {};
    check((gm.matches | 0) >= 2, `matches keep finishing (${gm.matches | 0} in ${(secs / 60).toFixed(0)} minutes)`, `matches ${gm.matches}`);
    console.log(`  (${SOFT}) fps ${r.frameMs.fps.toFixed(1)}, worst frame ${r.frameMs.worst.toFixed(1)} ms; report ${r.files && r.files[0]}`);
    console.log(`${p} passed, ${f} failed`);
    process.exitCode = f ? 1 : 0;
  }).catch((e) => {
    console.log(`FAIL soak run: ${String((e && e.stack) || e).split('\n').slice(0, 3).join(' | ')}`);
    console.log(`${p} passed, ${f + 1} failed`);
    process.exitCode = 1;
  });
}
