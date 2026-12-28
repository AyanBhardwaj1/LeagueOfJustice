#!/usr/bin/env node
// League of Justice UI: screenshots of every screen from src/ui/dev.html (not a test; run by hand).
//   node tests/ui/screenshots.mjs [outDir] [scene ...]
// One browser, 1280x800, deviceScaleFactor 1, closed at the end. Serves the project itself.
// Owner: ui.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node22/lib/node_modules/playwright'); }

const args = process.argv.slice(2);
const out = args[0] || (process.env.TMPDIR || '/tmp') + '/loj-shots';
const ALL = ['title', 'menu', 'select', 'selectcpu', 'stage', 'vs', 'hud', 'intro', 'ko', 'fightcall', 'roundcall', 'roundwon', 'supercard', 'combobig', 'story', 'story&down=1&ok', 'storyfight', 'resultsstory', 'titlequick', 'training', 'trainpause', 'pause', 'results', 'settings', 'settings&tab=video', 'settings&tab=controls', 'settings&tab=access', 'subtitle', 'hud&palette=redgreen', 'hud&large',
  'moves', 'movestrain', 'ladder', 'ladderwon', 'ladderresult', 'ending', 'ending&f=gravel_saint&beat=3', 'lessons', 'lesson', 'settings&tab=controls&pads',
  'setup', 'setup&tag&lv', 'selecttag', 'selecttagpvp', 'selectrandom', 'vstag', 'hudtag', 'hudtagout', 'resultstag'];
const scenes = args.length > 1 ? args.slice(1) : ALL;

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png' };
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  try {
    const body = await readFile(join(root, path));
    res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream' });
    res.end(body);
  } catch { res.writeHead(404); res.end('not found'); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const browser = await playwright.chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--disable-gpu'] });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text() + ' ' + (m.location() && m.location().url || '')); });
  page.on('pageerror', (e) => errors.push(String(e)));
  for (const s of scenes) {
    const before = errors.length;
    try {
      await page.goto(`http://127.0.0.1:${port}/src/ui/dev.html?shot&scene=${s}`);
      await page.waitForFunction(() => window.__ready === true, null, { timeout: 8000 });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(s.startsWith('vs') ? 450 : 700);
      const file = join(out, s.replace(/[&=]/g, '_') + '.png');
      await page.screenshot({ path: file });
      console.log('shot', file);
    } catch (e) {
      console.log('FAILED scene ' + s + ': ' + String(e.message || e).split('\n')[0]);
    }
    for (const e of errors.slice(before)) console.log('  error in ' + s + ': ' + e);
  }
} finally {
  await browser.close();
  server.close();
}
if (errors.length) console.log(errors.length + ' console errors (listed above by scene)');
