#!/usr/bin/env node
// Mode-flow smoke test (owner: cse): title -> menu (keyboard), training (move, reset, record,
// playback, pause/resume), back to select, then 2-player versus on one keyboard with real key presses.
// Drives the flow through window.__loj.ctx (the same calls the UI makes) plus real keyboard events,
// so it checks main.js and the modes whatever the menus look like.
//
//   QA_BROWSER=1 node tests/smoke/flow.test.cjs     (or --browser; --out DIR for screenshots)

'use strict';
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { serve, loadPlaywright, ENV_NOISE, launch } = require('./lib.cjs');

const argv = process.argv.slice(2);
function arg(name, dflt) { const i = argv.indexOf('--' + name); return i >= 0 && i + 1 < argv.length ? argv[i + 1] : dflt; }
const RUN = process.env.QA_BROWSER === '1' || argv.includes('--browser');
const OUT = arg('out', process.env.SMOKE_OUT || path.join(os.tmpdir(), 'loj-smoke'));
const ROOT = path.resolve(__dirname, '..', '..');

let passed = 0, failed = 0;
function check(cond, name, info) { if (cond) { passed++; console.log('ok ' + name + (info ? '  (' + info + ')' : '')); } else { failed++; console.log('FAIL ' + name + (info ? '  ' + info : '')); } }
function done() { console.log(passed + ' passed, ' + failed + ' failed'); process.exit(failed ? 1 : 0); }

if (!RUN) { console.log('skip smoke/flow opens a browser: run with QA_BROWSER=1 or --browser'); console.log('0 passed, 0 failed'); process.exit(0); }

(async () => {
  const pw = loadPlaywright();
  if (!pw) { check(false, 'playwright available'); return done(); }
  fs.mkdirSync(OUT, { recursive: true });
  const server = await serve(ROOT);
  const port = server.address().port;
  let browser;
  const errorsSeen = [];
  try {
    browser = await launch(pw);
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    page.on('console', (m) => { if (m.type() === 'error' && !ENV_NOISE.some((r) => r.test(m.text()))) errorsSeen.push(m.text()); });
    page.on('pageerror', (e) => errorsSeen.push(String(e)));
    page.on('response', (r) => { if (r.status() >= 400) errorsSeen.push(r.status() + ' ' + r.url()); });
    const ev = (fn, a) => page.evaluate(fn, a);
    const cdp = await context.newCDPSession(page);
    const snap = async (name) => { const c = await cdp.send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(OUT, name), Buffer.from(c.data, 'base64')); };
    // Waits count sim frames, not wall time: on a busy machine with software GL the page can run far
    // below 60 Hz, and a wall-clock wait would then test nothing.
    const frames = async (n) => {
      const f0 = await ev(() => window.__loj.simFrames);
      await page.waitForFunction((t) => window.__loj.simFrames >= t, f0 + n, { timeout: 120000, polling: 100 });
    };
    const hold = async (keys, n) => { for (const k of keys) await page.keyboard.down(k); await frames(n); for (const k of keys) await page.keyboard.up(k); };

    await page.goto('http://127.0.0.1:' + port + '/index.html', { waitUntil: 'load' });
    await page.waitForFunction(() => window.__loj && window.__loj.ready, null, { timeout: 30000 });
    const t = await ev(() => window.__loj.timing());
    check(true, 'title screen up', Math.round(t.titleMs) + ' ms in-page');
    check(await ev(() => window.__loj.phase()) === 'title', 'starts on the title screen', await ev(() => window.__loj.phase()));
    await page.waitForTimeout(400);
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.__loj.phase() === 'menu', null, { timeout: 30000, polling: 100 }).catch(() => {});
    const scr = await ev(() => window.__loj.phase());
    check(scr === 'menu', 'Enter on the title opens the main menu', 'screen ' + scr);
    await snap('flow-menu.png');

    // ---- training
    await ev(() => window.__loj.ctx.start({ mode: 'training', fighters: ['meridian', 'gravel_saint'], cpu: [0, 0], stage: 'greybox' }));
    await page.waitForFunction(() => window.__loj.state.mode && window.__loj.state.running, null, { timeout: 60000, polling: 100 });
    check(await ev(() => window.__loj.state.mode && window.__loj.state.mode.name) === 'training', 'training starts');
    await frames(10);
    const x0 = await ev(() => window.__loj.view.p[0].x);
    await hold(['KeyD'], 40);
    const x1 = await ev(() => window.__loj.view.p[0].x);
    check(x1 > x0 + 0.05, 'player 1 walks right on D', x0.toFixed(2) + ' -> ' + x1.toFixed(2) + ' m');
    await ev(() => window.__loj.ctx.trainingReset('left'));
    await frames(3);
    const xl = await ev(() => window.__loj.view.p[0].x);
    check(xl < x0 - 0.5, 'reset to the left corner', 'x ' + xl.toFixed(2) + ' m');
    await page.keyboard.press('Digit8');   // reset middle (hotkey)
    await frames(3);
    const xm = await ev(() => window.__loj.view.p[0].x);
    check(Math.abs(xm - x0) < 0.3, 'hotkey 8 resets to the middle', 'x ' + xm.toFixed(2) + ' m');

    await ev(() => window.__loj.ctx.record());
    await page.waitForFunction(() => window.__loj.ctx.training.recording, null, { timeout: 60000, polling: 50 });   // after the lead-in
    const d0 = await ev(() => window.__loj.view.p[1].x);
    await hold(['KeyA'], 40);                // player 1's keys drive the dummy while recording
    await ev(() => window.__loj.ctx.record());   // stop
    const info = await ev(() => ({ len: window.__loj.ctx.training.recLen, rec: window.__loj.ctx.training.recording }));
    const d1 = await ev(() => window.__loj.view.p[1].x);
    check(info.len >= 40 && info.len < 400 && !info.rec, 'record the dummy', info.len + ' frames recorded, dummy moved ' + (d1 - d0).toFixed(2) + ' m');
    await ev(() => window.__loj.ctx.trainingReset('center'));
    await ev(() => window.__loj.ctx.playback());
    await frames(20);
    const pl = await ev(() => ({ playing: window.__loj.ctx.training.playing, pos: window.__loj.ctx.training.recPos, x: window.__loj.view.p[1].x }));
    check(pl.playing && pl.pos > 0, 'play the recording', 'at frame ' + pl.pos + ', dummy x ' + pl.x.toFixed(2));
    await ev(() => window.__loj.ctx.stopRecording());

    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__loj.state.paused, null, { timeout: 30000, polling: 50 }).catch(() => {});
    const paused = await ev(() => window.__loj.state.paused);
    const f0 = await ev(() => window.__loj.simFrames);
    await page.waitForTimeout(1000);
    const f1 = await ev(() => window.__loj.simFrames);
    check(paused && f1 === f0, 'Escape pauses and the sim stops', 'paused ' + paused + ', frames ' + f0 + ' -> ' + f1);
    await snap('flow-pause.png');
    await ev(() => window.__loj.ctx.resume());
    await page.waitForFunction((t) => window.__loj.simFrames > t, f1, { timeout: 30000, polling: 50 }).catch(() => {});
    const f2 = await ev(() => window.__loj.simFrames);
    check(f2 > f1, 'resume runs the sim again', f1 + ' -> ' + f2);

    await ev(() => window.__loj.ctx.toSelect());
    await page.waitForFunction(() => window.__loj.phase() === 'select', null, { timeout: 30000, polling: 100 }).catch(() => {});
    check(await ev(() => window.__loj.state.mode) === null && await ev(() => window.__loj.phase()) === 'select', 'back to character select', await ev(() => window.__loj.phase()));

    // ---- versus, two players on one keyboard
    await ev(() => window.__loj.ctx.start({ mode: 'versus', fighters: ['gravel_saint', 'meridian'], cpu: [0, 0], stage: 'greybox' }));
    await page.waitForFunction(() => window.__loj.state.running && window.__loj.view.phase === 'fight', null, { timeout: 120000, polling: 100 }).catch(() => {});
    check(await ev(() => window.__loj.view.phase) === 'fight', 'versus reaches the fight', await ev(() => window.__loj.view.phase));
    const a0 = await ev(() => [window.__loj.view.p[0].x, window.__loj.view.p[1].x]);
    await hold(['KeyD', 'ArrowLeft'], 50);
    const a1 = await ev(() => [window.__loj.view.p[0].x, window.__loj.view.p[1].x]);
    check(a1[0] > a0[0] && a1[1] < a0[1], 'both players walk with their own keys', 'p1 ' + a0[0].toFixed(2) + '->' + a1[0].toFixed(2) + ', p2 ' + a0[1].toFixed(2) + '->' + a1[1].toFixed(2));
    const h0 = await ev(() => window.__loj.view.p[1].health);
    // walk in and jab until something lands (at most 12 tries, each about 24 frames)
    let h1 = h0;
    await page.keyboard.down('KeyD');
    for (let i = 0; i < 12 && h1 >= h0; i++) {
      await page.keyboard.press('KeyU'); await frames(12);
      await page.keyboard.press('KeyI'); await frames(12);
      h1 = await ev(() => window.__loj.view.p[1].health);
    }
    await page.keyboard.up('KeyD');
    check(h1 < h0, 'player 1 can hit player 2', 'health ' + h0 + ' -> ' + h1);
    await snap('flow-versus.png');
    const errs = await ev(() => window.__loj.errors.map((e) => e.where + ': ' + e.msg.split('\n')[0]));
    check(errs.length === 0 && errorsSeen.length === 0, 'no errors during the flow', errs.concat(errorsSeen).slice(0, 4).join(' | '));
  } catch (e) {
    check(false, 'flow run', String(e && e.stack || e).split('\n').slice(0, 3).join(' / '));
  } finally {
    if (browser) await browser.close().catch(() => {});
    server.close();
  }
  done();
})();
