// Short browser speed check (owner: qa). Opens a browser, so it only runs with
//   QA_BROWSER=1 node tests/qa/perf.test.cjs      or   node tests/run.mjs --browser
// Runs tools/perf.cjs for 10 s of CPU vs CPU after 20 s of warm-up (QA_PERF_SECONDS, QA_PERF_WARM) and judges only the real numbers (draw calls, triangles,
// resolution, buffers, errors, garbage). Times from this machine are SOFTWARE GL, NOT REPRESENTATIVE.
'use strict';
const path = require('node:path');

if (process.env.QA_BROWSER !== '1') {
  console.log('skip qa/perf opens a browser: run with QA_BROWSER=1 or node tests/run.mjs --browser');
  console.log('0 passed, 0 failed');
} else {
  const { runPerf, SOFT } = require('../../tools/perf.cjs');
  const out = path.join(__dirname, '..', '..', 'out', 'perf');
  const secs = Number(process.env.QA_PERF_SECONDS || 10);
  const warm = Number(process.env.QA_PERF_WARM || 20);
  runPerf({ seconds: secs, warm, quiet: true, out }).then((r) => {
    let p = 0, f = 0;
    for (const c of r.checks) {
      if (c.ok) { p++; console.log(`ok perf: ${c.name}`); } else { f++; console.log(`FAIL perf: ${c.name}${c.detail ? ': ' + c.detail : ''}`); }
    }
    console.log(`  (${SOFT}) fps ${r.frameMs.fps.toFixed(1)}, worst frame ${r.frameMs.worst.toFixed(1)} ms; report ${r.files[0]}`);
    console.log(`${p} passed, ${f} failed`);
    process.exitCode = f ? 1 : 0;
  }).catch((e) => {
    console.log(`FAIL perf run: ${String((e && e.stack) || e).split('\n').slice(0, 3).join(' | ')}`);
    console.log('0 passed, 1 failed');
    process.exitCode = 1;
  });
}
