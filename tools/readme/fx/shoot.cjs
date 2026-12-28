// Renders animated README SVGs at chosen times, to look at the frames. Owner: readme-fx.
//   flock /tmp/loj-readme.lock node tools/readme/fx/shoot.cjs docs/readme/fx/frame-timeline.svg 0,0.5,1,3 /tmp/out
// For each time t (seconds) it opens the SVG, pauses every CSS animation and the SMIL clock, sets both to t and writes
// <out>-<t>.png. Also loads the SVG through an <img>, the way GitHub shows it, and checks that it draws.
'use strict';
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
(async () => {
  const [file, times = '0,1,2', out = '/tmp/fx'] = process.argv.slice(2);
  const abs = path.resolve(file);
  const svg = fs.readFileSync(abs, 'utf8');
  const vb = /viewBox="0 0 (\d+) (\d+)"/.exec(svg);
  const w = +vb[1], h = +vb[2];
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: w, height: h } });
  for (const t of times.split(',').map(Number)) {
    await p.goto('file://' + abs);
    await p.evaluate((t) => {
      const s = document.documentElement;
      if (s.pauseAnimations) { s.pauseAnimations(); s.setCurrentTime(t); }
      for (const a of document.getAnimations()) { a.pause(); a.currentTime = t * 1000; }
    }, t);
    await p.waitForTimeout(60);
    await p.screenshot({ path: `${out}-${t}.png` });
  }
  // as an <img>, like GitHub
  const html = `${out}-img.html`;
  fs.writeFileSync(html, `<body style="margin:0;background:#0d1117"><img id="i" src="file://${abs}"></body>`);
  await p.goto('file://' + path.resolve(html));
  await p.waitForTimeout(400);
  const ok = await p.evaluate(() => { const i = document.getElementById('i'); return [i.complete, i.naturalWidth, i.naturalHeight]; });
  fs.unlinkSync(html);
  console.log(path.basename(file), 'as <img>:', ok[0] && ok[1] > 0 ? 'drawn' : 'BROKEN', ok[1] + 'x' + ok[2], (fs.statSync(abs).size / 1024).toFixed(1) + ' KB');
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
