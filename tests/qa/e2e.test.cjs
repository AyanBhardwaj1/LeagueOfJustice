// End to end through the real menus (owner: qa). Opens a browser, so it only runs with
//   QA_BROWSER=1 node tests/qa/e2e.test.cjs      or   node tests/run.mjs --browser
// qa-timeout: 1200
//
// 1v1: title -> main menu -> "Versus the computer" -> pick two fighters -> computer level -> stage ->
//      VS screen -> a full best of 3 (player 1 is driven by key presses, the computer by its own AI) ->
//      results -> Rematch -> the new match starts and runs.
// 2v2 tag: the same flow if the main menu offers a tag mode (skipped, and said so, until it does).
// Throughout: no console errors, page errors, failed requests, WebGL errors, lost context or __loj.errors.
// Speeds from this machine are SOFTWARE GL, NOT REPRESENTATIVE (the fight runs slower than on a real GPU).
//
// Env: QA_E2E_P1, QA_E2E_P2 (fighter ids), QA_E2E_LEVEL (1-6, default 4), QA_E2E_MATCH_S (time limit for one
// best of 3, default 600 s), QA_E2E_W / QA_E2E_H (viewport, default 1280x720 @1x).
'use strict';
const path = require('node:path');
const SOFTWARE = 'SOFTWARE GL, NOT REPRESENTATIVE';

const R = {
  p: 0, f: 0,
  ok(n) { this.p++; console.log(`ok ${n}`); },
  fail(n, d) { this.f++; console.log(`FAIL ${n}${d ? ': ' + d : ''}`); },
  check(c, n, d) { if (c) this.ok(n); else this.fail(n, typeof d === 'function' ? d() : d); return !!c; },
  skip(n, why) { console.log(`skip ${n}: ${why}`); },
  note(s) { console.log(`  ${s}`); },
  done() { console.log(`${this.p} passed, ${this.f} failed`); process.exitCode = this.f ? 1 : 0; },
};

if (process.env.QA_BROWSER !== '1') {
  console.log('skip qa/e2e opens a browser: run with QA_BROWSER=1 or node tests/run.mjs --browser');
  console.log('0 passed, 0 failed');
} else {
  main().catch((e) => { R.fail('e2e run', String((e && e.stack) || e).split('\n').slice(0, 4).join(' | ')); }).finally(() => R.done());
}

async function main() {
  const { startServer, watchPage, instrument, requirePlaywright, chromePath, CHROME_ARGS, SOFT } = require('../../tools/perf.cjs');
  const ROOT = path.join(__dirname, '..', '..');
  const P1 = process.env.QA_E2E_P1 || 'meridian', P2 = process.env.QA_E2E_P2 || 'gravel_saint';
  const LEVEL = Math.max(1, Math.min(6, Number(process.env.QA_E2E_LEVEL || 4) | 0));
  const MATCH_S = Number(process.env.QA_E2E_MATCH_S || 600);
  const W = Number(process.env.QA_E2E_W || 1280), H = Number(process.env.QA_E2E_H || 720);
  const { chromium } = requirePlaywright();
  const srv = await startServer(ROOT);
  const base = `http://127.0.0.1:${srv.port}/`;
  let browser = null;
  const close = async () => {
    try { if (browser) await browser.close(); } catch { /* closing anyway */ }
    browser = null;
    await new Promise((r) => srv.server.close(() => r()));
  };
  const onSig = () => { R.fail('e2e run', 'stopped from outside (timeout?)'); close().then(() => { R.done(); process.exit(1); }); };
  process.once('SIGTERM', onSig); process.once('SIGINT', onSig);
  try {
    browser = await chromium.launch({ executablePath: chromePath(), headless: true, args: CHROME_ARGS });
    const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    const rep = { consoleErrors: [], consoleWarnings: [], pageErrors: [], failedRequests: [], webglErrors: [], webglPerfWarnings: [] };
    watchPage(page, base, rep);
    await page.addInitScript(instrument, { warm: 0 });

    const screen = () => page.evaluate(() => { const r = document.querySelector('[data-screen]'); return r ? r.dataset.screen : ''; });
    const waitScreen = async (names, ms) => {
      const want = [].concat(names);
      const end = Date.now() + ms;
      let s = '';
      while (Date.now() < end) { s = await screen(); if (want.includes(s)) return s; await page.waitForTimeout(100); }
      return null;
    };
    const look = () => page.evaluate(() => {
      const L = window.__loj, v = L && L.view;
      if (!v) return null;
      return { phase: L.phase(), vphase: v.phase, round: v.round, wins: [v.wins[0], v.wins[1]], matchWinner: v.matchWinner, timer: v.timer,
        hp: [v.p[0].health, v.p[1].health], ids: [v.p[0].id, v.p[1].id], frame: v.frame, simFrames: L.simFrames, matches: L.matches,
        hash: L.hash(), errors: (L.errors || []).length };
    });

    // ---- boot
    const t0 = Date.now();
    await page.goto(base + 'index.html', { waitUntil: 'load', timeout: 30000 });
    let ready = false;
    for (const end = Date.now() + 40000; Date.now() < end;) {
      ready = await page.evaluate(() => !!(window.__loj && window.__loj.ready));
      if (ready) break;
      await page.waitForTimeout(100);
    }
    if (!R.check(ready, 'the game boots to its title (window.__loj.ready)', 'not ready after 40 s')) return;
    R.note(`ready ${((Date.now() - t0) / 1000).toFixed(1)} s after opening the page (${SOFT})`);
    R.check(await waitScreen('title', 5000), 'the title screen shows', `screen is "${await screen()}"`);

    // ---- title -> main menu
    await page.waitForTimeout(500); // the title arms itself 250 ms after it shows
    await page.keyboard.press('Enter');
    let s = await waitScreen('menu', 4000);
    if (!s) { await page.mouse.click(W / 2, H / 2); s = await waitScreen('menu', 4000); }
    if (!R.check(s, 'a key press on the title opens the main menu', `screen is "${await screen()}"`)) return;
    const items = await page.$$eval('[data-screen] .menu-item .mi-label', (els) => els.filter((e) => e.offsetParent !== null).map((e) => e.textContent.trim()));
    R.note(`main menu: ${items.join(' | ')}`);
    const tagLabel = items.find((x) => /\btag\b|2\s*v\s*2|two on two|team/i.test(x));

    // ---- 1v1 against the computer
    const ok1 = await fight1v1(page, { screen, waitScreen, look, P1, P2, LEVEL, MATCH_S, W, H, label: '1v1' });

    // ---- 2v2 tag
    if (!tagLabel) R.skip('2v2 tag vs the computer', `no tag mode in the main menu yet (items: ${items.join(', ')})`);
    else if (ok1 !== null) {
      await page.goto(base + 'index.html', { waitUntil: 'load', timeout: 30000 });
      for (const end = Date.now() + 40000; Date.now() < end;) { if (await page.evaluate(() => !!(window.__loj && window.__loj.ready))) break; await page.waitForTimeout(100); }
      await waitScreen('title', 5000); await page.waitForTimeout(500); await page.keyboard.press('Enter');
      if (await waitScreen('menu', 4000)) await fightTag(page, { screen, waitScreen, look, tagLabel, LEVEL, MATCH_S, W, H });
      else R.fail('2v2 tag: back to the main menu', `screen is "${await screen()}"`);
    }

    // ---- errors over the whole session
    const q = await page.evaluate(() => {
      const qa = window.__qa, L = window.__loj;
      return { glErrors: qa ? qa.glErrors.slice(0, 20) : [], lost: qa ? qa.lost : -1, contexts: qa ? qa.contexts.length : 0,
        lojErrors: L ? (L.errors || []).map((e) => String((e && e.message) || e).slice(0, 200)) : ['no __loj'] };
    });
    const list = (a) => a.slice(0, 6).join(' || ');
    R.check(!rep.pageErrors.length, 'no uncaught page errors', () => `${rep.pageErrors.length}: ${list(rep.pageErrors)}`);
    R.check(!rep.consoleErrors.length, 'no console errors', () => `${rep.consoleErrors.length}: ${list(rep.consoleErrors)}`);
    R.check(!rep.failedRequests.length, 'no failed requests', () => `${rep.failedRequests.length}: ${list(rep.failedRequests)}`);
    R.check(!rep.webglErrors.length && !q.glErrors.length, 'no WebGL errors (console and gl.getError every 30 frames)', () => `${list(rep.webglErrors)} ${JSON.stringify(q.glErrors)}`);
    R.check(q.lost === 0 && q.contexts > 0, 'the WebGL context was made and never lost', `contexts ${q.contexts}, lost ${q.lost}`);
    R.check(!q.lojErrors.length, 'the game reported no errors of its own (__loj.errors)', () => list(q.lojErrors));
    if (rep.consoleWarnings.length) R.note(`console warnings (not judged): ${rep.consoleWarnings.length}: ${list(rep.consoleWarnings)}`);
  } finally {
    process.removeListener('SIGTERM', onSig); process.removeListener('SIGINT', onSig);
    await close();
  }
}

// Player 1's keys from the game's own bindings (falls back to the standard preset).
async function keysOf(page) {
  const k = await page.evaluate(() => {
    const b = window.__loj && window.__loj.ctx && window.__loj.ctx.input && window.__loj.ctx.input.bindings;
    const p = b && b.players && b.players[0] && b.players[0].keys;
    if (!p) return null;
    const one = (a) => (Array.isArray(p[a]) && p[a][0]) || null;
    return { up: one('up'), down: one('down'), left: one('left'), right: one('right'), L: one('L'), M: one('M'), H: one('H'), T: one('T'), X: one('X'), G: one('G') };
  });
  const std = { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', L: 'KeyU', M: 'KeyI', H: 'KeyO', T: 'KeyJ', X: 'KeyK', G: 'KeyL' };
  const out = {};
  for (const n of Object.keys(std)) out[n] = (k && k[n]) || std[n];
  return out;
}

// Plays player 1 with simple pressure: walk in, mash attacks, sometimes crouch, jump or guard.
// Never presses Enter or Escape (pause). Returns a stop() function.
function startMasher(page, keys) {
  let running = true, held = [];
  let seed = 12345;
  const rnd = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
  (async () => {
    while (running) {
      try {
        for (const k of held) await page.keyboard.up(k);
        held = [];
        const r = rnd(10);
        if (r < 5) held.push(keys.right); else if (r < 6) held.push(keys.left); else if (r < 7) held.push(keys.down); else if (r < 8) held.push(keys.up);
        else if (r < 9) held.push(keys.G);
        for (const k of held) await page.keyboard.down(k);
        const b = [keys.L, keys.M, keys.H, keys.L, keys.M, keys.T][rnd(6)];
        await page.keyboard.down(b); await page.waitForTimeout(34); await page.keyboard.up(b);
        await page.waitForTimeout(60 + rnd(120));
      } catch { break; }
    }
    try { for (const k of held) await page.keyboard.up(k); } catch { /* page gone */ }
  })();
  return () => { running = false; };
}

// Watches one best of 3 until the results screen. Returns { ok, last, rounds, secs } and reports checks.
async function watchMatch(page, h, label) {
  const keys = await keysOf(page);
  const stop = startMasher(page, keys);
  const t0 = Date.now();
  let last = null, results = null, roundsSeen = new Set(), wentToFight = false, stuck = 0, prevFrames = -1, hpMoved = false, startHp = null;
  try {
    while (Date.now() - t0 < h.MATCH_S * 1000) {
      await page.waitForTimeout(1000);
      const v = await h.look();
      const sc = await h.screen();
      if (v) {
        last = v;
        if (v.vphase === 'fight') { wentToFight = true; roundsSeen.add(v.round); }
        if (!startHp && v.vphase === 'fight') startHp = v.hp.slice();
        if (startHp && (v.hp[0] < startHp[0] || v.hp[1] < startHp[1])) hpMoved = true;
        if (v.simFrames === prevFrames && sc === 'fight') stuck++; else stuck = 0;
        prevFrames = v.simFrames;
      }
      if (sc === 'pause') { R.note(`${label}: the game paused itself; resuming with Escape`); await page.keyboard.press('Escape'); }
      if (sc === 'results') { results = sc; break; }
      if (stuck >= 20) break;
    }
  } finally { stop(); }
  const secs = (Date.now() - t0) / 1000;
  R.check(wentToFight, `${label}: the fight starts (phase "fight" reached)`, `last ${JSON.stringify(last)}`);
  R.check(hpMoved, `${label}: hits land (health went down)`, `last ${JSON.stringify(last)}`);
  R.check(stuck < 20, `${label}: the simulation keeps running during the fight`, `sim frames stopped at ${prevFrames} for 20 s on screen "${await h.screen()}"`);
  const okRes = R.check(results, `${label}: a full best of 3 reaches the results screen (${secs.toFixed(0)} s, ${SOFTWARE})`,
    `screen "${await h.screen()}" after ${secs.toFixed(0)} s; last ${JSON.stringify(last)}`);
  if (last) {
    const w = last.wins;
    R.check(Math.max(w[0], w[1]) === 2 && Math.min(w[0], w[1]) <= 1 && (last.matchWinner === 0 || last.matchWinner === 1) && w[last.matchWinner] === 2,
      `${label}: best of 3: the winner has 2 rounds (wins ${w[0]}-${w[1]}, rounds played ${w[0] + w[1]})`,
      `wins ${JSON.stringify(w)}, matchWinner ${last.matchWinner}, round ${last.round}`);
  }
  return { ok: !!okRes, last, rounds: roundsSeen.size, secs };
}
async function clickMenu(page, text) {
  const loc = page.locator('[data-screen] .menu-item', { hasText: text }).first();
  if (!(await loc.count())) return false;
  await loc.click();
  return true;
}

async function fight1v1(page, h) {
  const L = h.label;
  if (!R.check(await clickMenu(page, 'Versus the computer'), `${L}: the main menu has "Versus the computer"`, 'no such item')) return null;
  if (!R.check(await h.waitScreen('select', 4000), `${L}: it opens character select`, `screen "${await h.screen()}"`)) return null;
  const card = (id) => page.locator(`button.card[data-id="${id}"]`);
  if (!R.check((await card(h.P1).count()) && (await card(h.P2).count()), `${L}: select shows ${h.P1} and ${h.P2}`, 'card missing')) return null;
  await card(h.P1).click();
  await page.waitForTimeout(250);
  await card(h.P2).click();
  await page.waitForTimeout(250);
  // computer level: click its dot, then confirm
  const dot = page.locator(`.sel-panel.p2 .pn-level.show .lv-dots i:nth-child(${h.LEVEL})`);
  const hasLevel = await dot.count();
  R.check(hasLevel, `${L}: select asks for the computer's level`, 'no level control after picking both fighters');
  if (hasLevel) await dot.click();
  await page.waitForTimeout(150);
  await page.keyboard.press('Enter');
  if (!R.check(await h.waitScreen('stage', 4000), `${L}: confirming the level opens stage select`, `screen "${await h.screen()}"`)) return null;
  const stage = page.locator('button.stage-card.ready').first();
  if (!R.check(await stage.count(), `${L}: stage select has a playable stage`, 'none')) return null;
  await stage.click();
  // some builds pick on the first click, some need a confirm
  if (!(await h.waitScreen(['vs', 'fight'], 1500))) await page.keyboard.press('Enter');
  const vsOrFight = await h.waitScreen(['vs', 'fight'], 6000);
  R.check(vsOrFight, `${L}: picking the stage goes to the VS screen and the fight`, `screen "${await h.screen()}"`);
  const vsText = await page.evaluate(() => (document.querySelector('[data-screen]') || document.body).innerText);
  R.check(new RegExp(`level\\s*${h.LEVEL}`, 'i').test(vsText) || !/Computer/.test(vsText), `${L}: the chosen computer level (${h.LEVEL}) reaches the match`, 'the VS screen does not show it');
  const fightAt = Date.now();
  if (!R.check(await h.waitScreen('fight', 60000), `${L}: the fight loads (${((Date.now() - fightAt) / 1000).toFixed(1)} s)`, `screen "${await h.screen()}"`)) return null;
  const first = await h.look();
  R.check(first && first.ids[0] === h.P1 && first.ids[1] === h.P2, `${L}: the fight has the picked fighters`, `fighters ${first && JSON.stringify(first.ids)}`);
  const m1 = await watchMatch(page, h, L);
  if (!m1.ok) return false;
  R.note(`${L}: match took ${m1.secs.toFixed(0)} s wall (${SOFTWARE}); last state ${JSON.stringify(m1.last)}`);
  // ---- rematch
  await page.waitForTimeout(800);
  if (!R.check(await clickMenu(page, 'Rematch'), `${L}: the results screen offers Rematch`, 'no Rematch item')) return false;
  const re = await h.waitScreen(['vs', 'fight'], 8000);
  if (!R.check(re, `${L}: Rematch starts a new match`, `screen "${await h.screen()}"`)) return false;
  await h.waitScreen('fight', 30000);
  const keys = await keysOf(page);
  const stop = startMasher(page, keys);
  await page.waitForTimeout(2500);
  const a = await h.look();
  await page.waitForTimeout(6000);
  const b = await h.look();
  stop();
  R.check(a && a.round === 1 && a.wins[0] === 0 && a.wins[1] === 0, `${L}: the rematch starts from round 1 at 0-0`, `${JSON.stringify(a)}`);
  R.check(a && b && b.simFrames > a.simFrames && b.frame > a.frame && (b.vphase === 'fight' || b.vphase === 'intro' || b.vphase === 'ko' || b.vphase === 'roundEnd' || b.vphase === 'vow' || b.vphase === 'super'),
    `${L}: the rematch runs (${a && b ? b.simFrames - a.simFrames : 0} sim frames in 6 s, ${SOFTWARE})`, `${JSON.stringify(a)} -> ${JSON.stringify(b)}`);
  if (a && b) R.note(`${L}: rematch speed ${((b.simFrames - a.simFrames) / 6).toFixed(0)} sim frames a second (${SOFTWARE}; 60 is real time)`);
  return true;
}

// Tag: generic until the mode lands. Picks ready cards until select moves on, sets a level, picks a stage.
async function fightTag(page, h) {
  const L = '2v2 tag';
  if (!R.check(await clickMenu(page, h.tagLabel), `${L}: the main menu has "${h.tagLabel}"`, 'no such item')) return;
  const s1 = await h.waitScreen(['select', 'setup'], 4000);
  if (!R.check(s1, `${L}: it opens a select screen`, `screen "${await h.screen()}"`)) return;
  const ids = await page.$$eval('button.card.ready', (els) => els.map((e) => e.dataset.id));
  for (let k = 0; k < 8 && ['select', 'setup'].includes(await h.screen()); k++) {
    const lvl = page.locator(`.pn-level.show .lv-dots i:nth-child(${h.LEVEL})`);
    if (await lvl.count()) { await lvl.first().click(); await page.waitForTimeout(150); await page.keyboard.press('Enter'); }
    else if (ids.length) await page.locator(`button.card[data-id="${ids[k % ids.length]}"]`).click();
    await page.waitForTimeout(450);
  }
  if (!R.check(await h.waitScreen('stage', 4000), `${L}: picking the teams opens stage select`, `screen "${await h.screen()}"`)) return;
  await page.locator('button.stage-card.ready').first().click();
  if (!(await h.waitScreen(['vs', 'fight'], 1500))) await page.keyboard.press('Enter');
  if (!R.check(await h.waitScreen('fight', 60000), `${L}: the tag fight loads`, `screen "${await h.screen()}"`)) return;
  const m = await watchMatch(page, h, L);
  if (m.ok && R.check(await clickMenu(page, 'Rematch'), `${L}: results offers Rematch`, 'no Rematch item')) {
    R.check(await h.waitScreen(['vs', 'fight'], 8000), `${L}: Rematch starts a new tag match`, `screen "${await h.screen()}"`);
  }
}
