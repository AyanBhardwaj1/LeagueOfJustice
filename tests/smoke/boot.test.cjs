#!/usr/bin/env node
// Smoke test (owner: cse): serve the folder, open it in Chromium, boot straight into
// versus CPU vs CPU, run for 20 s, and check that nothing broke.
//
//   QA_BROWSER=1 node tests/smoke/boot.test.cjs            (or: node tests/run.mjs smoke --browser)
//   node tests/smoke/boot.test.cjs --browser --seconds 20 --out /some/dir --query "p1=meridian&p2=gravel_saint"
//
// Checks: page loads, first playable within the brief's 8 s (warning only here: software GL),
// no console errors, no page errors, no failed requests, no WebGL errors (gl.getError and Chrome's
// GL_* console warnings), the sim advances, the canvas is not blank. Saves a screenshot
// (deviceScaleFactor 1) to --out (default: $SMOKE_OUT or the OS temp dir).
// This machine has no GPU: Chromium draws with SwiftShader, so the frame rate printed here is NOT real.

'use strict';
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { serve, loadPlaywright, ENV_NOISE, launch } = require('./lib.cjs');

const argv = process.argv.slice(2);
function arg(name, dflt) { const i = argv.indexOf('--' + name); return i >= 0 && i + 1 < argv.length ? argv[i + 1] : dflt; }
const RUN = process.env.QA_BROWSER === '1' || argv.includes('--browser');
const SECONDS = Number(arg('seconds', process.env.SMOKE_SECONDS || 20));
// how long the boot may take before the fight counts as stuck (a loaded 4-core box with software GL is slow)
// window size; smaller is kinder to a busy machine's software GL (--size 1280x720 for a full-size look)
const [VW, VH] = String(arg('size', process.env.SMOKE_SIZE || '960x540')).split('x').map(Number);
const READY_MS = Number(arg('ready', process.env.SMOKE_READY_MS || 90000));
const OUT = arg('out', process.env.SMOKE_OUT || path.join(os.tmpdir(), 'loj-smoke'));
const EXTRA_QUERY = arg('query', '');
const ROOT = path.resolve(__dirname, '..', '..');

let passed = 0, failed = 0;
function ok(name, info) { passed++; console.log('ok ' + name + (info ? '  (' + info + ')' : '')); }
function fail(name, info) { failed++; console.log('FAIL ' + name + (info ? '  ' + info : '')); }
function check(cond, name, info) { cond ? ok(name, info) : fail(name, info); }
function done() { console.log(passed + ' passed, ' + failed + ' failed'); process.exit(failed ? 1 : 0); }

if (!RUN) {
  console.log('skip smoke/boot opens a browser: run with QA_BROWSER=1 or --browser');
  console.log('0 passed, 0 failed');
  process.exit(0);
}

(async () => {
  const pw = loadPlaywright();
  if (!pw) { fail('playwright available', 'require("playwright") failed (install it or set NODE_PATH)'); return done(); }
  fs.mkdirSync(OUT, { recursive: true });
  const server = await serve(ROOT);
  const port = server.address().port;
  let browser;
  const consoleErrors = [], glWarnings = [], pageErrors = [], badRequests = [];
  try {
    browser = await launch(pw);
    const context = await browser.newContext({ viewport: { width: VW || 960, height: VH || 540 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    page.on('console', (msg) => {
      const t = msg.text();
      if (ENV_NOISE.some((r) => r.test(t))) return;
      if (/^\[load\]/.test(t)) console.log('   page: ' + t);
      if (msg.type() === 'error') consoleErrors.push(t);
      else if (msg.type() === 'warning' && /\bGL_[A-Z_]+|WebGL:|\[\.WebGL/i.test(t)) glWarnings.push(t);
    });
    page.on('pageerror', (e) => pageErrors.push(String(e && e.stack || e)));
    page.on('requestfailed', (r) => badRequests.push(r.url() + ' ' + ((r.failure() && r.failure().errorText) || '')));
    page.on('response', (r) => { if (r.status() >= 400) badRequests.push(r.status() + ' ' + r.url()); });

    const q = 'test=cpu&level=3&seed=1&fc=1' + (EXTRA_QUERY ? '&' + EXTRA_QUERY : '');
    const url = 'http://127.0.0.1:' + port + '/index.html?' + q;
    const t0 = Date.now();
    await page.goto(url, { waitUntil: 'load', timeout: 30000 });
    ok('page loads', url.replace(/^http:\/\/127\.0\.0\.1:\d+/, ''));

    // wait for the fight, saying what the load waits on when it is slow
    let readyOk = false;
    while (Date.now() - t0 < READY_MS) {
      const r = await Promise.race([
        page.evaluate(() => ({ failed: window.__lojBootFailed || '', ready: !!(window.__loj && window.__loj.ready), t: window.__loj && window.__loj.timing ? window.__loj.timing() : null, line: (document.getElementById('boot-line') || {}).textContent })),
        new Promise((res) => setTimeout(() => res(null), 15000)),
      ]).catch(() => null);
      if (r && r.ready) { readyOk = true; break; }
      if (r && r.failed) { console.log('   the boot failed: ' + r.failed); break; }
      const el = Date.now() - t0;
      if (el > 10000) console.log('   ' + Math.round(el / 1000) + ' s: ' + (r ? (r.t && r.t.waiting ? 'waiting on "' + r.t.waiting + '" for ' + r.t.waitingMs + ' ms' : 'boot line "' + r.line + '"') : 'page did not answer within 15 s (main thread busy)'));
      await new Promise((res) => setTimeout(res, el > 10000 ? 5000 : 250));
    }
    const readyWall = Date.now() - t0;
    check(readyOk, 'boots to a playable fight', readyOk ? readyWall + ' ms wall clock' : 'window.__loj.ready never became true');
    if (!readyOk) {
      const line = await page.evaluate(() => (document.getElementById('boot-line') || {}).textContent).catch(() => '?');
      console.log('   boot line: ' + line);
    } else {
      const timing = await page.evaluate(() => window.__loj.timing());
      const fp = timing.readyMs;
      console.log('   first playable ' + Math.round(fp) + ' ms in-page (brief: 8000 ms; software GL here, so only a warning)');
      if (fp > 8000) console.log('   warning: first playable over 8 s on this machine');
    }

    if (!readyOk) throw new Error('no fight to test (see above)');
    const stubs = await page.evaluate(() => (window.__loj ? window.__loj.stubs : ['?'])).catch(() => ['?']);
    console.log('   stand-in parts: ' + (stubs.length ? stubs.join(', ') : 'none (all real)'));

    // run
    const f0 = await page.evaluate(() => (window.__loj ? window.__loj.simFrames : 0)).catch(() => 0);
    const glErrs = [];
    const phases = new Set();
    const end = Date.now() + SECONDS * 1000;
    const slow = (p, ms, v) => Promise.race([p, new Promise((res) => setTimeout(() => res(v), ms))]);
    let unanswered = 0;
    while (Date.now() < end) {
      await page.waitForTimeout(1000);
      const r = await slow(page.evaluate(() => {
        const c = document.getElementById('gl');
        const gl = c && c.getContext('webgl2');
        return { err: gl ? gl.getError() : -1, lost: gl ? gl.isContextLost() : true, phase: window.__loj ? window.__loj.phase() : '?' };
      }).catch((e) => ({ err: -2, lost: false, phase: 'eval failed: ' + e.message })), 20000, null);
      if (!r) { unanswered++; console.log('   page did not answer within 20 s (main thread busy)'); continue; }
      if (r.err !== 0) glErrs.push('getError=' + r.err);
      if (r.lost) glErrs.push('context lost');
      phases.add(r.phase);
    }
    if (unanswered) console.log('   ' + unanswered + ' polls unanswered: the page is starved (machine load ' + require('os').loadavg()[0].toFixed(1) + ' on ' + require('os').cpus().length + ' cores)');
    const res = await page.evaluate(() => ({
      simFrames: window.__loj.simFrames, matches: window.__loj.matches, errors: window.__loj.errors.map((e) => e.where + ': ' + e.msg.split('\n')[0]),
      hash: window.__loj.hash(), gpu: (window.__loj.renderer.stats || {}).gpuName || '', report: window.__loj.speedReport(),
      view: { p0x: window.__loj.view.p[0].x, p1x: window.__loj.view.p[1].x, h0: window.__loj.view.p[0].health, h1: window.__loj.view.p[1].health, frame: window.__loj.view.frame },
    }));
    const steps = res.simFrames - f0;
    check(steps > SECONDS * 10, 'sim advances', steps + ' sim frames in ' + SECONDS + ' s (' + (steps / SECONDS).toFixed(1) + '/s; software GL, not a real rate)');
    check(res.view.h0 < 10000 || res.view.h1 < 10000 || res.matches > 0, 'the CPUs fight (someone took damage)', 'health ' + res.view.h0 + ' / ' + res.view.h1 + ', matches finished ' + res.matches);
    console.log('   phases seen: ' + [...phases].join(', '));
    check(glErrs.length === 0, 'no WebGL errors', glErrs.slice(0, 3).join('; '));
    check(glWarnings.length === 0, 'no GL warnings in the console', glWarnings.slice(0, 3).join(' | '));
    check(consoleErrors.length === 0, 'no console errors', consoleErrors.slice(0, 5).join(' | '));
    check(pageErrors.length === 0, 'no uncaught page errors', pageErrors.slice(0, 3).join(' | '));
    check(res.errors.length === 0, 'no errors caught by the game', res.errors.slice(0, 3).join(' | '));
    check(badRequests.length === 0, 'no failed requests', badRequests.slice(0, 5).join(' | '));

    // Raw CDP capture: page.screenshot() also waits for fonts and stable frames, which under software
    // GL at a few frames a second can take longer than its 30 s timeout.
    const shot = path.join(OUT, 'boot-cpu-vs-cpu.png');
    const cdp = await page.context().newCDPSession(page);
    const cap = await Promise.race([
      cdp.send('Page.captureScreenshot', { format: 'png' }),
      new Promise((_, rej) => setTimeout(() => rej(new Error('screenshot took over 90 s')), 90000)),
    ]);
    const buf = Buffer.from(cap.data, 'base64');
    fs.writeFileSync(shot, buf);
    // A blank canvas compresses to almost nothing; a drawn scene does not.
    check(buf.length > 15000, 'screenshot is not blank', shot + ' (' + buf.length + ' bytes)');
    const pixels = await page.evaluate(() => {
      const c = document.getElementById('gl');
      return { w: c.width, h: c.height };
    });
    console.log('   canvas ' + pixels.w + 'x' + pixels.h + ', GPU string: ' + (res.gpu || 'n/a'));
    fs.writeFileSync(path.join(OUT, 'speed-report.txt'), res.report + '\n');
    console.log('   speed report saved to ' + path.join(OUT, 'speed-report.txt') + ' (software renderer: rates are not real)');
  } catch (e) {
    fail('smoke run', String(e && e.stack || e).split('\n').slice(0, 4).join(' / '));
  } finally {
    if (browser) await browser.close().catch(() => {});
    server.close();
  }
  done();
})();
