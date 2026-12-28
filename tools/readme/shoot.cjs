// Renders README SVGs to PNG at chosen animation times, to check them by eye. Owner: readme.
//   node tools/readme/shoot.cjs docs/readme/banner.svg 0,3.8,5,6.7 /tmp/out/banner   -> banner-0.png ...
// Loads the SVG as a document, pauses every CSS animation and seeks it, so each shot is exact.
'use strict';
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
(async () => {
  const [file, times = '0', prefix = '/tmp/shot'] = process.argv.slice(2);
  const abs = path.resolve(file);
  const svg = fs.readFileSync(abs, 'utf8');
  const m = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/);
  const w = Math.ceil(+m[1]), h = Math.ceil(+m[2]);
  fs.mkdirSync(path.dirname(prefix), { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.goto('file://' + abs);
  for (const t of times.split(',').map(Number)) {
    await p.evaluate((t) => { for (const a of document.getAnimations()) { a.pause(); a.currentTime = t * 1000 + (a.effect.getTiming().delay < 0 ? 0 : 0); } }, t);
    await p.screenshot({ path: prefix + '-' + t + '.png' });
  }
  console.log('animations', await p.evaluate(() => document.getAnimations().length));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
