// Screenshots of the fighter viewer: node tools/charbuild/shoot.cjs <outdir> [id] [shot ...]
// shot = name:querystring, e.g.  face:view=face&expr=triumph   (defaults: a standard set)
// In the game itself: g520:game=1&stage=tidal_lock&frame=520&size=1280x720
// One browser, closed at the end; deviceScaleFactor 1; software WebGL here, so no frame rates are measured.
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), { execSync } = require('node:child_process');
function requirePlaywright() {
  const tries = ['playwright', '/opt/node22/lib/node_modules/playwright'];
  try { tries.push(path.join(execSync('npm root -g', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(), 'playwright')); } catch { /* none */ }
  for (const t of tries) { try { return require(t); } catch { /* next */ } }
  throw new Error('playwright not found');
}
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.bin': 'application/octet-stream' };
const root = path.resolve(__dirname, '..', '..');
const out = path.resolve(process.argv[2] || '.'); const id = process.argv[3] || 'meridian';
const DEF = ['full:view=full&pose=relaxed', 'three:view=three&pose=guard', 'back:view=back&pose=relaxed', 'face:view=face', 'face34:view=face&yaw=32', 'profile:view=profile', 'hands:view=hands&pose=relaxed', 'triumph:view=face&expr=triumph&yaw=18'];
const named = Object.fromEntries(DEF.map((d) => [d.split(':')[0], d]));
// a bare name ('full', 'hands') means the standard shot of that name; 'name:query' is a custom one
const shots = (process.argv.slice(4).length ? process.argv.slice(4) : DEF).map((s) => (s.includes(':') ? s : named[s] || `${s}:view=${s}`));
fs.mkdirSync(out, { recursive: true });
const server = http.createServer((req, res) => {
  const p = path.normalize(path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (!p.startsWith(root)) { res.writeHead(403); res.end(); return; }
  fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(d); });
});
server.listen(0, '127.0.0.1', async () => {
  const port = server.address().port; const { chromium } = requirePlaywright();
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    for (const s of shots) {
      const [name, q] = s.split(':'); const [w, h] = (q.match(/size=(\d+)x(\d+)/) || [0, 900, 900]).slice(1).map(Number);
      const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
      const logs = []; page.on('console', (m) => logs.push(m.text())); page.on('pageerror', (e) => logs.push('ERR ' + e.message));
      const t0 = Date.now();
      const game = /(^|&)game=1/.test(q);   // the game's own dev page: game=1&stage=tidal_lock&frame=520
      if (game) {
        await page.goto(`http://127.0.0.1:${port}/src/render/dev.html?hud=0&auto=0&${q}`);
        try {
          await page.waitForFunction(() => window.__dev && window.__dev.R, null, { timeout: 120000 });
          // the fighters' models stream in after the stage: wait for them, or the shot shows the puppets
          const st = await page.evaluate(async () => { const R = window.__dev.R; if (R.loadDone) await Promise.race([R.loadDone(), new Promise((r) => setTimeout(r, 150000))]); return { models: R.stats.models, error: R.stats.error || '' }; });
          logs.push(`models ${st.models}${st.error ? ' error ' + st.error : ''}`);
          const fr = +((q.match(/frame=(\d+)/) || [0, 200])[1]);
          await page.evaluate((f) => { window.__dev.stop(); window.__dev.goto(f); window.__dev.render(3); }, fr); await page.waitForTimeout(500);
        } catch (e) { console.log(name, 'not ready', e.message, logs.join('\n').slice(0, 3000)); }
      } else {
        await page.goto(`http://127.0.0.1:${port}/tools/charbuild/viewer.html?id=${id}&ui=0&still=1&w=${w}&h=${h}&${q}`);
        try { await page.waitForFunction(() => window.__ready === true, null, { timeout: 120000 }); } catch (e) { console.log(name, 'not ready', logs.join('\n').slice(0, 3000)); }
      }
      await page.screenshot({ path: path.join(out, name + '.png') });
      console.log(name, ((Date.now() - t0) / 1000).toFixed(1) + 's', logs.filter((l) => /ERR|error|warn|^models/i.test(l)).slice(0, 5).join(' | ').slice(0, 1500));
      await page.close();
    }
  } finally { await browser.close(); server.close(); }
});
