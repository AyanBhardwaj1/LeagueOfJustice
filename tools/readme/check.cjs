// Checks every image README.md uses: the file exists, its size, and that Chromium draws it as an <img>
// (the way GitHub shows it). Writes a screenshot of all of them on one page. Owner: readme.
//   node tools/readme/check.cjs /tmp/out.png
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..');
(async () => {
  const md = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
  const srcs = [...md.matchAll(/<img[^>]+src="([^"]+)"/g), ...md.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)].map((m) => m[1]).filter((s) => !/^https?:/.test(s));
  let total = 0, bad = 0;
  for (const s of srcs) {
    const f = path.join(ROOT, s);
    if (!fs.existsSync(f)) { console.log('MISSING', s); bad++; continue; }
    const kb = fs.statSync(f).size / 1024; total += kb;
    console.log(s.padEnd(34), kb.toFixed(0).padStart(6), 'KB');
  }
  const media = fs.readdirSync(path.join(ROOT, 'docs/readme')).reduce((a, n) => a + fs.statSync(path.join(ROOT, 'docs/readme', n)).size, 0) / 1048576;
  console.log('README images', (total / 1024).toFixed(2), 'MB; docs/readme total', media.toFixed(2), 'MB');
  const html = '<body style="margin:0;background:#0d1117;width:900px">' + srcs.map((s) => `<img src="file://${path.join(ROOT, s)}" style="display:block;width:880px;margin:10px">`).join('') + '</body>';
  const tmp = path.join(require('node:os').tmpdir(), 'readme-check.html');
  fs.writeFileSync(tmp, html);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 900, height: 800 } });
  await p.goto('file://' + tmp);
  await p.waitForTimeout(1500);
  const res = await p.evaluate(() => [...document.images].map((i) => [i.src.split('/').pop(), i.complete, i.naturalWidth, i.naturalHeight]));
  for (const r of res) { console.log(r[1] && r[2] > 0 ? 'drawn  ' : 'BROKEN ', r[0], r[2] + 'x' + r[3]); if (!(r[1] && r[2] > 0)) bad++; }
  await p.screenshot({ path: process.argv[2] || '/tmp/readme-check.png', fullPage: true });
  await b.close();
  fs.unlinkSync(tmp);
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
