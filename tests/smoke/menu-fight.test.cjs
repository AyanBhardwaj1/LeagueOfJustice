#!/usr/bin/env node
// Menu-to-results smoke test (owner: cse): the founder's path through the real menus with real key
// presses only. Title -> main menu -> Fight -> setup (1 vs 1, computer) -> character select -> stage
// -> VS -> best of three against the computer (player 1 does nothing, so the computer wins) -> results
// -> Main menu. Checks no errors on the way and saves screenshots of the select, fight and results.
// With --tag it takes 2 vs 2 Tag on the setup screen instead.
//
// Enter is pressed whenever a menu screen is up, so the test does not depend on how many picks each
// screen needs. Waits count sim frames, not wall time (the machine may be slow).
//
//   QA_BROWSER=1 node tests/smoke/menu-fight.test.cjs [--tag] [--out DIR] [--size 960x540] [--level 6]

'use strict';
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { serve, loadPlaywright, ENV_NOISE, launch } = require('./lib.cjs');

const argv = process.argv.slice(2);
function arg(name, dflt) { const i = argv.indexOf('--' + name); return i >= 0 && i + 1 < argv.length ? argv[i + 1] : dflt; }
const RUN = process.env.QA_BROWSER === '1' || argv.includes('--browser');
const TAG = argv.includes('--tag');
const OUT = arg('out', process.env.SMOKE_OUT || path.join(os.tmpdir(), 'loj-smoke'));
const ROOT = path.resolve(__dirname, '..', '..');
const [VW, VH] = String(arg('size', '960x540')).split('x').map(Number);
const MATCH_WALL_MS = Number(arg('match-ms', 600000));   // the whole fight may take this long on a slow box

let passed = 0, failed = 0;
function check(cond, name, info) { if (cond) { passed++; console.log('ok ' + name + (info ? '  (' + info + ')' : '')); } else { failed++; console.log('FAIL ' + name + (info ? '  ' + info : '')); } }
function done() { console.log(passed + ' passed, ' + failed + ' failed'); process.exit(failed ? 1 : 0); }

if (!RUN) { console.log('skip smoke/menu-fight opens a browser: run with QA_BROWSER=1 or --browser'); console.log('0 passed, 0 failed'); process.exit(0); }

(async () => {
  const pw = loadPlaywright();
  if (!pw) { check(false, 'playwright available'); return done(); }
  fs.mkdirSync(OUT, { recursive: true });
  const server = await serve(ROOT);
  const port = server.address().port;
  let browser;
  const errorsSeen = [];
  const tag = TAG ? '-tag' : '';
  try {
    browser = await launch(pw);
    const context = await browser.newContext({ viewport: { width: VW || 960, height: VH || 540 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    page.on('console', (m) => {
      const t = m.text();
      if (/^\[load\]/.test(t)) console.log('   page: ' + t);
      if (m.type() === 'error' && !ENV_NOISE.some((r) => r.test(t))) errorsSeen.push(t);
    });
    page.on('pageerror', (e) => errorsSeen.push(String(e)));
    page.on('response', (r) => { if (r.status() >= 400) errorsSeen.push(r.status() + ' ' + r.url()); });
    const cdp = await context.newCDPSession(page);
    const snap = async (name) => {
      const c = await Promise.race([cdp.send('Page.captureScreenshot', { format: 'png' }), new Promise((r) => setTimeout(() => r(null), 90000))]);
      if (c) fs.writeFileSync(path.join(OUT, name), Buffer.from(c.data, 'base64'));
    };
    const ev = (fn, a) => Promise.race([page.evaluate(fn, a), new Promise((r) => setTimeout(() => r(undefined), 30000))]);
    const screen = () => ev(() => (window.__loj && window.__loj.ready ? window.__loj.phase() : ''));

    await page.goto('http://127.0.0.1:' + port + '/index.html', { waitUntil: 'load', timeout: 60000 });
    await page.waitForFunction(() => (window.__loj && window.__loj.ready) || window.__lojBootFailed, null, { timeout: 120000, polling: 250 });
    const failedBoot = await ev(() => window.__lojBootFailed || '');
    if (failedBoot) throw new Error('boot failed: ' + failedBoot);
    check(await screen() === 'title', 'title screen', await screen());
    // record every screen the UI shows: ui.show sets data-screen on the UI root each time, and a mutation
    // observer sees every change in order, even several in one busy frame
    await ev(() => {
      const list = window.__screens = [];
      const root = document.querySelector('[data-screen]');
      if (!root) return;
      new MutationObserver((recs) => {
        for (const r of recs) { if (r.oldValue !== null && list[list.length - 1] !== r.oldValue) list.push(r.oldValue); }
        const now = root.dataset.screen; if (list[list.length - 1] !== now) list.push(now);
      }).observe(root, { attributes: true, attributeFilter: ['data-screen'], attributeOldValue: true });
    });

    // ---- through the menus with Enter (and Right once on the setup screen for tag)
    const seen = [];
    let tagSet = !TAG, selectShot = false;
    const tMenus = Date.now();
    while (Date.now() - tMenus < 180000) {
      const st = await ev(() => ({ s: window.__loj.phase(), mode: window.__loj.state.mode ? window.__loj.state.mode.name : '', loading: window.__loj.state.loading }));
      if (!st) continue;
      if (st.mode) break;                                    // a fight session exists
      if (seen[seen.length - 1] !== st.s) seen.push(st.s);
      if (st.s === 'setup' && !tagSet) {                     // first row is the format: 1 vs 1 | 2 vs 2 Tag
        await page.keyboard.press('ArrowRight'); tagSet = true; await page.waitForTimeout(400); continue;
      }
      if (st.s === 'select' && !selectShot) { selectShot = true; await snap('menu-fight' + tag + '-select.png'); }
      if (st.s === 'vs' || st.s === 'loading' || st.loading) { await page.waitForTimeout(500); continue; }
      await page.keyboard.press('Enter');
      await page.waitForTimeout(450);
    }
    const pageSeen = (await ev(() => window.__screens.slice())) || [];
    for (const s of pageSeen) if (!seen.includes(s)) seen.push(s);
    const order = pageSeen.length ? pageSeen : seen;
    console.log('   screens: ' + order.join(' -> '));
    const mode = await ev(() => window.__loj.state.mode && window.__loj.state.mode.name);
    check(mode === (TAG ? 'tag' : 'versus'), 'the menus start a ' + (TAG ? 'tag' : 'versus') + ' fight', 'mode ' + mode + ' via ' + seen.join(' > '));
    check(order.includes('menu') && order.includes('setup') && order.includes('select') && order.includes('stage') && order.indexOf('select') < order.indexOf('stage'),
      'went through menu, setup, select and stage', order.join(' > '));
    const who = await ev(() => ({ cpu: window.__loj.state.lastSetup && window.__loj.state.lastSetup.cpu, ids: window.__loj.state.lastSetup && (window.__loj.state.lastSetup.teamIds || window.__loj.state.lastSetup.ids), stage: window.__loj.state.lastSetup && window.__loj.state.lastSetup.stageId }));
    check(!!who && who.cpu && who.cpu[0] === 0 && who.cpu[1] > 0, 'player 1 against the computer', who ? 'cpu ' + JSON.stringify(who.cpu) + ', ' + JSON.stringify(who.ids) + ' on ' + who.stage : '?');

    // ---- the fight, to the results (player 1 idle: the computer wins two rounds)
    await page.waitForFunction(() => window.__loj.view.phase === 'fight', null, { timeout: 120000, polling: 250 }).catch(() => {});
    await page.waitForFunction((n) => window.__loj.simFrames >= n, (await ev(() => window.__loj.simFrames)) + 240, { timeout: 180000, polling: 250 }).catch(() => {});
    await snap('menu-fight' + tag + '-fight.png');
    const h = await ev(() => [window.__loj.view.p[0].health, window.__loj.view.p[1].health, window.__loj.view.tag]);
    check(!!h && h[0] < 10000 + 2000, 'fight is on', h ? 'health ' + h[0] + ' / ' + h[1] + (TAG ? ', view.tag ' + h[2] : '') : '?');
    // wait while the sim moves: a starved software-GL browser can run far below 60 Hz, so the budget is
    // MATCH_WALL_MS of wall time, extended (up to 3x) as long as sim frames keep advancing
    const tFight = Date.now();
    let res = null, last = null, lastMove = Date.now(), lastFrames = -1;
    const f0 = (await ev(() => window.__loj.simFrames)) || 0;
    while (Date.now() - tFight < MATCH_WALL_MS * 3 && (Date.now() - tFight < MATCH_WALL_MS || Date.now() - lastMove < 60000)) {
      await page.waitForTimeout(3000);
      const r = await ev(() => ({ s: window.__loj.phase(), frames: window.__loj.simFrames, round: window.__loj.view.round, wins: window.__loj.view.wins.slice(), phase: window.__loj.view.phase, timer: window.__loj.view.timer, hp: [window.__loj.view.p[0].health, window.__loj.view.p[1].health] }));
      if (!r) continue;
      last = r;
      if (r.frames !== lastFrames) { lastFrames = r.frames; lastMove = Date.now(); }
      if (r.s === 'results') { res = r; break; }
    }
    const secs = Math.round((Date.now() - tFight) / 1000);
    const rate = last ? ' (' + Math.round((last.frames - f0) / Math.max(1, secs)) + ' sim frames/s here; 60 is real time)' : '';
    check(!!res, 'the match reaches the results screen', res ? 'after ' + res.frames + ' sim frames, wins ' + res.wins.join('-') + ', ' + secs + ' s wall' + rate
      : 'no results in ' + secs + ' s; last: ' + JSON.stringify(last) + rate);
    if (res) {
      await page.waitForTimeout(800);
      await snap('menu-fight' + tag + '-results.png');
      // move the focus to "Main menu" (checking the focused row's text) and pick it
      const focused = () => ev(() => { const r = document.querySelector('.screen.active .focus') || document.querySelector('.focus'); return r ? r.textContent.trim() : ''; });
      const items = await ev(() => [...document.querySelectorAll('.screen.active .focus, .screen.active [class*="row"]')].map((r) => r.textContent.trim()).slice(0, 8));
      let f = await focused();
      for (let i = 0; i < 6 && !/^main menu/i.test(f); i++) { await page.keyboard.press('ArrowDown'); await page.waitForTimeout(300); f = await focused(); }
      check(/^main menu/i.test(f), 'the results screen offers Main menu', 'focused "' + f + '"; rows ' + JSON.stringify(items));
      if (/^main menu/i.test(f)) {
        await page.keyboard.press('Enter');
        await page.waitForFunction(() => window.__loj.phase() === 'menu', null, { timeout: 30000, polling: 250 }).catch(() => {});
      }
      const after = await screen();
      const gone = await ev(() => window.__loj.state.mode === null && !window.__loj.state.running);
      check(after === 'menu' && gone, 'Main menu from the results ends the session', 'screen ' + after + ', session ended ' + gone);
    }
    const errs = await ev(() => window.__loj.errors.map((e) => e.where + ': ' + e.msg.split('\n')[0]));
    check((errs || []).length === 0 && errorsSeen.length === 0, 'no errors from menu to results', (errs || []).concat(errorsSeen).slice(0, 4).join(' | '));
  } catch (e) {
    check(false, 'menu-fight run', String(e && e.stack || e).split('\n').slice(0, 3).join(' / '));
  } finally {
    if (browser) await browser.close().catch(() => {});
    server.close();
  }
  done();
})();
