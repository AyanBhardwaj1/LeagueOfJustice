#!/usr/bin/env node
// Quick fight and story smoke test (owner: cse), real key presses only.
//  1. Title -> Down -> Enter (Quick fight): a versus fight starts against the computer at level 3, on a
//     real stage, with two different built fighters; the fight phase is reached.
//  2. A fresh page: title -> main menu -> Story -> chapter 1 -> the opening scenes (Enter through them)
//     -> the first story fight starts (mode 'story', player against the computer, a stand-in named
//     on the card when the chapter's opponent is not built).
// No errors on the way. Screenshots: quick-fight.png, story-scene.png, story-fight.png.
//
//   QA_BROWSER=1 node tests/smoke/quick-story.test.cjs [--out DIR] [--size 960x540]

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
const [VW, VH] = String(arg('size', '960x540')).split('x').map(Number);

let passed = 0, failed = 0;
function check(cond, name, info) { if (cond) { passed++; console.log('ok ' + name + (info ? '  (' + info + ')' : '')); } else { failed++; console.log('FAIL ' + name + (info ? '  ' + info : '')); } }
function done() { console.log(passed + ' passed, ' + failed + ' failed'); process.exit(failed ? 1 : 0); }
if (!RUN) { console.log('skip smoke/quick-story opens a browser: run with QA_BROWSER=1 or --browser'); console.log('0 passed, 0 failed'); process.exit(0); }

(async () => {
  const pw = loadPlaywright();
  if (!pw) { check(false, 'playwright available'); return done(); }
  fs.mkdirSync(OUT, { recursive: true });
  const server = await serve(ROOT);
  const url = 'http://127.0.0.1:' + server.address().port + '/index.html';
  let browser;
  const errorsSeen = [];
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
    const focused = () => ev(() => { const r = document.querySelector('.screen.active .focus'); return r ? r.textContent.trim() : ''; });
    const boot = async () => {
      await page.goto(url, { waitUntil: 'load', timeout: 60000 });
      await page.waitForFunction(() => (window.__loj && window.__loj.ready) || window.__lojBootFailed, null, { timeout: 120000, polling: 250 });
      const bad = await ev(() => window.__lojBootFailed || '');
      if (bad) throw new Error('boot failed: ' + bad);
      await page.waitForTimeout(400);   // the title arms its keys after 250 ms
    };
    const session = () => ev(() => {
      const s = window.__loj.state, l = s.lastSetup;
      return { mode: s.mode ? s.mode.name : '', cpu: l && l.cpu, ids: l && l.ids, stage: l && l.stageId, story: l && l.story ? { note: l.story.note, chapter: l.story.chapter, fight: l.story.fight, hint: l.story.hint } : null, phase: window.__loj.view.phase };
    });

    // ---- 1. Quick fight from the title
    await boot();
    check(await screen() === 'title', 'title screen', await screen());
    await page.keyboard.press('ArrowDown'); await page.waitForTimeout(300);
    check(/quick fight/i.test(await focused()), 'Down on the title moves to Quick fight', 'focused "' + await focused() + '"');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.__loj.state.mode && window.__loj.view.phase === 'fight', null, { timeout: 180000, polling: 250 }).catch(() => {});
    const q = await session();
    const stages = await ev(() => [...window.__loj.data.stages]);
    check(!!q && q.mode === 'versus' && q.cpu && q.cpu[0] === 0 && q.cpu[1] === 3, 'Quick fight is a versus fight against the computer at level 3', JSON.stringify(q));
    check(!!q && q.ids && q.ids[0] !== q.ids[1], 'two different fighters', q && q.ids && q.ids.join(' vs '));
    check(!!q && (!stages || stages.includes(q.stage)) && q.stage !== 'greybox', 'on a real stage', q && q.stage);
    check(!!q && q.phase === 'fight', 'the fight is on', q && q.phase);
    await snap('quick-fight.png');

    // ---- 2. Story, chapter 1, through the scenes to the first fight
    await ev(() => { try { localStorage.removeItem('loj.story.v1'); } catch (e) { /* none */ } });
    await boot();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.__loj.phase() === 'menu', null, { timeout: 30000, polling: 200 }).catch(() => {});
    let f = await focused();
    for (let i = 0; i < 8 && !/^story/i.test(f); i++) { await page.keyboard.press('ArrowDown'); await page.waitForTimeout(250); f = await focused(); }
    check(/^story/i.test(f), 'the main menu offers Story', 'focused "' + f + '"');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.__loj.phase() === 'story', null, { timeout: 30000, polling: 200 }).catch(() => {});
    check(await screen() === 'story', 'the chapter list opens', await screen());
    await page.waitForTimeout(800);   // the list loads the chapter files
    const chapterRow = await focused();
    await page.keyboard.press('Enter');
    let sceneShot = false, s2 = null;
    const tStory = Date.now();
    while (Date.now() - tStory < 240000) {
      s2 = await session();
      if (s2 && s2.mode === 'story') break;
      const sc = await screen();
      if (sc === 'ending' && !sceneShot) { sceneShot = true; await page.waitForTimeout(600); await snap('story-scene.png'); }
      if (sc === 'story' || sc === 'ending') await page.keyboard.press('Enter');
      await page.waitForTimeout(700);
    }
    check(sceneShot, 'chapter 1 opens with a scene', 'chapter row "' + chapterRow.slice(0, 60) + '"');
    check(!!s2 && s2.mode === 'story' && s2.cpu && s2.cpu[0] === 0 && s2.cpu[1] > 0, 'the first story fight starts against the computer', JSON.stringify(s2));
    check(!!s2 && s2.story && s2.story.chapter === 1, 'it is chapter 1\'s fight', s2 && s2.story && ('fight ' + s2.story.fight + (s2.story.note ? '; card: ' + s2.story.note : '')));
    await page.waitForFunction(() => window.__loj.view.phase === 'intro' || window.__loj.view.phase === 'fight', null, { timeout: 120000, polling: 250 }).catch(() => {});
    await page.waitForTimeout(1200);
    await snap('story-fight.png');
    const status = await ev(() => window.__loj.story);
    if (status) console.log('   story status: ' + JSON.stringify(status));
  } catch (e) {
    check(false, 'the run finished', String(e && e.stack || e));
  } finally {
    check(errorsSeen.length === 0, 'no errors', errorsSeen.slice(0, 5).join(' | '));
    if (browser) await browser.close().catch(() => {});
    server.close();
    done();
  }
})();
