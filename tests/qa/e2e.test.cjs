// End to end through the real menus (owner: qa). Opens a browser, so it only runs with
//   flock /tmp/loj-browser.lock env QA_BROWSER=1 node tests/qa/e2e.test.cjs   or   node tests/run.mjs --browser
// qa-timeout: 3600
//
// 1v1: title -> main menu "Fight" -> fight setup (1 vs 1, Computer, level) -> select two fighters -> stage ->
//      VS screen -> a full best of 3 (player 1 is driven by key presses, the computer by its own AI) ->
//      results -> Rematch -> the new match starts and runs.
// 2v2 tag: the same flow through the setup's "2 vs 2 Tag" card (skipped, and said so, if it is not offered).
// The page opens with ?quality=low (the game's own low-quality setting) so software GL plays closer to real time;
// every mouse click is a real click (a click that cannot get through is reported, then dispatched).
// The env QA_E2E_ONLY=1v1|tag plays one of the two.
// Throughout: no console errors, page errors, failed requests, WebGL errors, lost context or __loj.errors.
// Speeds from this machine are SOFTWARE GL, NOT REPRESENTATIVE (the fight runs slower than on a real GPU).
//
// Env: QA_E2E_P1, QA_E2E_P2 (fighter ids), QA_E2E_LEVEL (1-6, default 4), QA_E2E_MATCH_S (time limit for one
// best of 3, default 1500 s), QA_E2E_W / QA_E2E_H (viewport, default 1280x720 @1x).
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
  const MATCH_S = Number(process.env.QA_E2E_MATCH_S || 1500);
  const ONLY = process.env.QA_E2E_ONLY || '';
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
    let t0 = Date.now();
    const rep = { consoleErrors: [], consoleWarnings: [], pageErrors: [], failedRequests: [], webglErrors: [], webglPerfWarnings: [] };
    watchPage(page, base, rep);
    await page.addInitScript(instrument, { warm: 0 });

    // every page.evaluate is bounded: a page that stops answering is a failure, not a hang of the whole test
    // silences over 3 s are recorded (with what the page showed just before) and reported
    const silences = [];
    let lastSeen = null;
    const ev = async (fn, arg, ms = 150000) => {
      const a = Date.now();
      let timer;
      try {
        return await Promise.race([page.evaluate(fn, arg), new Promise((_, no) => { timer = setTimeout(() => no(new Error(`the page did not answer within ${ms / 1000} s`)), ms); })]);
      } finally {
        clearTimeout(timer);
        const took = Date.now() - a;
        if (took > 3000) silences.push({ s: took / 1000, at: ((a - t0) / 1000) | 0, before: lastSeen });
      }
    };
    const screen = () => ev(() => { const r = document.querySelector('[data-screen]'); return r ? r.dataset.screen : ''; });
    // the page may stop answering for a while (fight loading compiles shaders on software GL): waitScreen keeps
    // asking until its deadline and records the longest silence
    const stall = { worst: 0, where: '' };
    const waitScreen = async (names, ms) => {
      const want = [].concat(names);
      const end = Date.now() + ms;
      let s = '';
      while (Date.now() < end) {
        const a = Date.now();
        try { s = await ev(() => { const r = document.querySelector('[data-screen]'); return r ? r.dataset.screen : ''; }, undefined, Math.max(1000, end - Date.now())); }
        catch { s = ''; }
        const took = Date.now() - a;
        if (took > stall.worst) { stall.worst = took; stall.where = `waiting for ${want.join('/')}`; }
        if (want.includes(s)) return s;
        await page.waitForTimeout(100);
      }
      return null;
    };
    const look = () => ev(() => {
      const L = window.__loj, v = L && L.view;
      if (!v) return null;
      return { phase: L.phase(), vphase: v.phase, round: v.round, wins: [v.wins[0], v.wins[1]], matchWinner: v.matchWinner, timer: v.timer,
        hp: [v.p[0].health, v.p[1].health], ids: [v.p[0].id, v.p[1].id], frame: v.frame, simFrames: L.simFrames, matches: L.matches,
        hash: L.hash(), errors: (L.errors || []).length };
    });

    const lookRaw = look;
    const lookSeen = async () => { const r = await lookRaw(); if (r) lastSeen = { phase: r.phase, round: r.round, wins: r.wins, frame: r.frame, hp: r.hp }; return r; };
    // ---- boot
    t0 = Date.now();
    await page.goto(base + 'index.html?quality=low', { waitUntil: 'load', timeout: 30000 });
    let ready = false;
    for (const end = Date.now() + 40000; Date.now() < end;) {
      ready = await page.evaluate(() => !!(window.__loj && window.__loj.ready));
      if (ready) break;
      await page.waitForTimeout(100);
    }
    if (!R.check(ready, 'the game boots to its title (window.__loj.ready)', 'not ready after 40 s')) return;
    R.note(`ready ${((Date.now() - t0) / 1000).toFixed(1)} s after opening the page (${SOFT})`);
    R.check(await waitScreen('title', 5000), 'the title screen shows', `screen is "${await screen()}"`);

    // ---- 1v1 against the computer, then 2v2 tag
    const h = { screen, waitScreen, look: lookSeen, P1, P2, LEVEL, MATCH_S, W, H, stall };
    const r1 = ONLY === 'tag' ? { tagOffered: true } : await playMode(page, { ...h, format: '1v1', label: '1v1' }, true);
    if (ONLY === '1v1') R.note('2v2 tag not played (QA_E2E_ONLY=1v1)');
    else if (r1 && r1.tagOffered === false) R.skip('2v2 tag vs the computer', 'the game offers no tag mode yet');
    else if (r1 !== null || ONLY === 'tag') {
      await page.goto(base + 'index.html?quality=low', { waitUntil: 'load', timeout: 30000 });
      for (const end = Date.now() + 40000; Date.now() < end;) { if (await page.evaluate(() => !!(window.__loj && window.__loj.ready))) break; await page.waitForTimeout(100); }
      await waitScreen('title', 5000);
      await playMode(page, { ...h, format: 'tag', label: '2v2 tag' }, false);
    }

    // ---- the page kept answering (software GL is slow, but a silence of many seconds is a freeze for a player too)
    const worstSil = silences.reduce((x, y) => (y.s > x.s ? y : x), { s: 0 });
    if (silences.length) R.note(`page silences over 3 s: ${silences.map((x) => `${x.s.toFixed(1)} s at ${x.at} s${x.before ? ` (last seen ${JSON.stringify(x.before)})` : ''}`).join('; ')}`);
    R.check(worstSil.s < 10, `the page never stops answering for 10 s or more (worst ${worstSil.s.toFixed(1)} s, ${SOFTWARE})`, `${worstSil.s.toFixed(1)} s at ${worstSil.at} s after boot; last seen ${JSON.stringify(worstSil.before)}`);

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
  await tap(loc, `menu item "${text}"`);
  return true;
}

// A real mouse click; if Playwright cannot click it (covered by something, or never still), the click event is
// dispatched to the element instead and the reason is noted once per kind (a mouse player may hit the same wall).
const clickTrouble = new Map();
async function tap(loc, what) {
  try { await loc.click({ timeout: 5000 }); return; } catch (e) {
    const why = (String(e.message).split('\n').find((l) => /intercepts pointer events|not stable|not visible|outside of the viewport|not enabled/.test(l)) || String(e.message).split('\n')[0]).replace(/\x1b\[[0-9;]*m/g, '').trim().slice(0, 200);
    const key = what.replace(/".*"/, '').trim();
    if (!clickTrouble.has(key)) { clickTrouble.set(key, why); R.note(`a mouse click on ${what} did not go through (${why}); dispatched the click instead`); }
    await loc.dispatchEvent('click');
  }
}

// From the title through the fight setup (or the older main menu), select, stage, a best of 3, results and
// Rematch. Returns null when it could not get into a fight, else { ok, tagOffered }.
async function playMode(page, h, first) {
  const L = h.label, tag = h.format === 'tag';
  // title -> the fight setup screen (or the main menu, then its Fight / Versus the computer item)
  await page.waitForTimeout(500); // the title arms itself 250 ms after it shows
  await page.keyboard.press('Enter');
  let s = await h.waitScreen(['menu', 'setup'], 4000);
  if (!s) { await page.mouse.click(h.W / 2, h.H / 2); s = await h.waitScreen(['menu', 'setup'], 4000); }
  if (!R.check(s, `${L}: a key press on the title opens the menus`, `screen is "${await h.screen()}"`)) return null;
  let tagOffered = false, levelSet = false;
  if (s === 'menu') {
    const items = await page.$$eval('[data-screen] .menu-item .mi-label', (els) => els.filter((e) => e.offsetParent !== null).map((e) => e.textContent.trim()));
    if (first) R.note(`main menu: ${items.join(' | ')}`);
    const fightItem = items.find((x) => /^fight$/i.test(x)) || items.find((x) => /versus the computer/i.test(x));
    if (!R.check(fightItem, `${L}: the main menu has a way into a fight against the computer`, `items: ${items.join(', ')}`)) return null;
    await clickMenu(page, fightItem);
    s = await h.waitScreen(['setup', 'select'], 4000);
    if (!R.check(s, `${L}: "${fightItem}" opens the fight setup or character select`, `screen "${await h.screen()}"`)) return null;
  }
  if (s === 'setup') {
    const fmt = page.locator('button.su-card', { hasText: tag ? /tag|2\s*vs\s*2/i : /1\s*vs\s*1/i }).first();
    tagOffered = (await page.locator('button.su-card', { hasText: /tag|2\s*vs\s*2/i }).count()) > 0;
    if (tag && !tagOffered) return { ok: false, tagOffered };
    if (!R.check(await fmt.count(), `${L}: the fight setup offers ${tag ? '2 vs 2 Tag' : '1 vs 1'}`, 'no such card')) return null;
    await tap(fmt, 'a setup format card');
    const cpuCard = page.locator('button.su-opp', { hasText: /computer/i }).first();
    if (!R.check(await cpuCard.count(), `${L}: the fight setup offers the computer as opponent`, 'no Computer card')) return null;
    await tap(cpuCard, 'the setup Computer card');
    const lv = page.locator('button.su-lv').nth(h.LEVEL - 1);
    levelSet = R.check(await lv.count(), `${L}: the fight setup offers computer levels 1-6`, 'no level tiles');
    if (levelSet) await tap(lv, 'a setup level tile');
    const summary = await page.locator('.su-summary').first().innerText().catch(() => '');
    R.check(new RegExp(`level ${h.LEVEL}`).test(summary) && (tag ? /tag/i.test(summary) : /1 vs 1/.test(summary)), `${L}: the setup summary says what was picked ("${summary}")`, summary);
    await tap(page.locator('button.su-go').first(), 'the setup Go button');
    s = await h.waitScreen('select', 4000);
    if (!R.check(s, `${L}: the setup goes on to character select`, `screen "${await h.screen()}"`)) return null;
  } else if (tag) {
    return { ok: false, tagOffered: false };
  }
  // character select: 1v1 picks P1 then P2; tag picks four ready fighters. A level step is answered if shown.
  const ready = await page.$$eval('button.card.ready', (els) => els.map((e) => e.dataset.id));
  const want = tag ? [h.P1, ...ready.filter((x) => x !== h.P1 && x !== h.P2).slice(0, 1), h.P2, ...ready.filter((x) => x !== h.P1 && x !== h.P2).slice(1, 2)] : [h.P1, h.P2];
  if (!R.check(want.every((id) => ready.includes(id)), `${L}: select offers ${want.join(', ')}`, `ready cards: ${ready.join(', ')}`)) return null;
  // pick the fighters; a level step on select is answered only if the setup did not already set the level
  for (let k = 0; k < 10; k++) {
    if ((await h.screen()) !== 'select') break;
    const dot = page.locator(`.screen.active .pn-level.show .lv-dots i:nth-child(${h.LEVEL})`);
    if (k < want.length) await tap(page.locator(`.screen.active button.card[data-id="${want[k]}"]`), 'a select fighter card');
    else if (!levelSet && (await dot.count())) { await tap(dot.first(), 'a select level dot'); await page.waitForTimeout(150); await page.keyboard.press('Enter'); levelSet = true; }
    else if (await dot.count()) await page.keyboard.press('Enter'); // confirm the level the setup chose
    else break;
    await page.waitForTimeout(450);
  }
  if (!(await h.waitScreen(['stage', 'vs', 'loading', 'fight'], 2500)) && (await h.screen()) === 'select') await page.keyboard.press('Enter');
  R.check(levelSet, `${L}: the computer's level was asked for`, 'no level control in setup or select');
  if (!R.check(await h.waitScreen('stage', 4000), `${L}: picking the fighters opens stage select`, `screen "${await h.screen()}"`)) return null;
  const stage = page.locator('button.stage-card.ready').first();
  if (!R.check(await stage.count(), `${L}: stage select has a playable stage`, 'none')) return null;
  await tap(stage, 'a stage card');
  if (!(await h.waitScreen(['vs', 'loading', 'fight'], 1500))) await page.keyboard.press('Enter');
  R.check(await h.waitScreen(['vs', 'loading', 'fight'], 90000), `${L}: picking the stage goes on to the fight`, `screen "${await h.screen().catch(() => '?')}"`);
  const vsText = await page.evaluate(() => (document.querySelector('[data-screen]') || document.body).innerText).catch(() => '');
  if (/Computer/.test(vsText)) R.check(new RegExp(`level\\s*${h.LEVEL}`, 'i').test(vsText), `${L}: the VS screen shows the computer at level ${h.LEVEL}`, vsText.replace(/\s+/g, ' ').slice(0, 200));
  const fightAt = Date.now();
  if (!R.check(await h.waitScreen('fight', 180000), `${L}: the fight loads`, `screen "${await h.screen().catch(() => '?')}"`)) return null;
  R.note(`${L}: fight loaded ${((Date.now() - fightAt) / 1000).toFixed(1)} s after the VS screen; the page's longest silence so far ${(h.stall.worst / 1000).toFixed(1)} s ${h.stall.where} (${SOFTWARE})`);
  const first0 = await h.look();
  if (!tag) R.check(first0 && first0.ids[0] === h.P1 && first0.ids[1] === h.P2, `${L}: the fight has the picked fighters`, `fighters ${first0 && JSON.stringify(first0.ids)}`);
  else R.note(`${L}: on screen first: ${first0 && JSON.stringify(first0.ids)}`);
  const m1 = await watchMatch(page, h, L);
  if (!m1.ok) return { ok: false, tagOffered };
  R.note(`${L}: match took ${m1.secs.toFixed(0)} s wall (${SOFTWARE}); last state ${JSON.stringify(m1.last)}`);
  // ---- rematch
  await page.waitForTimeout(800);
  if (!R.check(await clickMenu(page, 'Rematch'), `${L}: the results screen offers Rematch`, 'no Rematch item')) return { ok: false, tagOffered };
  const re = await h.waitScreen(['vs', 'loading', 'fight'], 8000);
  if (!R.check(re, `${L}: Rematch starts a new match`, `screen "${await h.screen()}"`)) return { ok: false, tagOffered };
  await h.waitScreen('fight', 30000);
  const keys = await keysOf(page);
  const stop = startMasher(page, keys);
  await page.waitForTimeout(2500);
  const a = await h.look();
  await page.waitForTimeout(6000);
  const b = await h.look();
  stop();
  R.check(a && a.round === 1 && a.wins[0] === 0 && a.wins[1] === 0, `${L}: the rematch starts from round 1 at 0-0`, `${JSON.stringify(a)}`);
  R.check(a && b && b.simFrames > a.simFrames && b.frame > a.frame, `${L}: the rematch runs (${a && b ? b.simFrames - a.simFrames : 0} sim frames in 6 s, ${SOFTWARE})`, `${JSON.stringify(a)} -> ${JSON.stringify(b)}`);
  if (a && b) R.note(`${L}: rematch speed ${((b.simFrames - a.simFrames) / 6).toFixed(0)} sim frames a second (${SOFTWARE}; 60 is real time)`);
  return { ok: true, tagOffered };
}
