// League of Justice UI: Fight setup, the first screen of the fighting mode.
//   1 vs 1 or 2 vs 2 Tag; against the computer or a second player; the computer's level 1-6.
// The choice is remembered (localStorage 'loj.fightSetup') and goes on to character select.
// Owner: ui.

import { h, frag } from '../dom.js';
import { hint } from './mainmenu.js';
import { silhouette } from '../silhouette.js';
import { CPU_LEVELS } from '../catalog.js';

const KEY = 'loj.fightSetup';

export function loadSetup() {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { s = null; }
  const ok = s && (s.format === '1v1' || s.format === 'tag') && (s.opponent === 'cpu' || s.opponent === 'player');
  return ok ? { format: s.format, opponent: s.opponent, level: Math.max(1, Math.min(6, s.level | 0 || 3)) } : { format: '1v1', opponent: 'cpu', level: 3 };
}
function saveSetup(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* private mode: fine */ } }

export function createSetup(ui) {
  const st = ui.setup || (ui.setup = loadSetup());
  let row = 0;                 // 0 format, 1 opponent, 2 level (computer only), 3 go
  let leaving = 0;

  // ---- format cards: one figure or two, side against side
  const pair = ui.roster.filter((f) => f.selectable);
  const a = pair[0] || ui.roster[0], b = pair[1] || ui.roster[1] || a;
  const fig = (f, cls) => h('span.su-fig' + cls, frag(silhouette(f, { crop: true })));
  const fmtCards = [
    { key: '1v1', title: '1 vs 1', sub: 'One fighter each. Best of three rounds.', art: h('div.su-art', fig(a, '.l1'), h('i.su-vs', 'vs'), fig(b, '.r1')) },
    { key: 'tag', title: '2 vs 2 Tag', sub: 'Two fighters each. Tag out, or call your partner in for an assist.', art: h('div.su-art.tag', fig(b, '.l2'), fig(a, '.l1'), h('i.su-vs', 'vs'), fig(a, '.r2'), fig(b, '.r1')) },
  ].map((c) => Object.assign(c, { el: h('button.su-card', { type: 'button', onclick: () => { st.format = c.key; row = 0; ui.sound('ok'); refresh(); } }, c.art, h('div.su-title', c.title), h('div.su-sub', c.sub)) }));

  const oppCards = [
    { key: 'cpu', title: 'Computer', sub: 'You against the computer, at the level you pick.' },
    { key: 'player', title: 'Second player', sub: 'Two players on one machine: keyboard halves or controllers.' },
  ].map((c) => Object.assign(c, { el: h('button.su-opp', { type: 'button', onclick: () => { st.opponent = c.key; row = 1; ui.sound('ok'); refresh(); } }, h('div.su-title', c.title), h('div.su-sub', c.sub)) }));

  const lvTiles = CPU_LEVELS.map((L) => Object.assign({}, L, {
    el: h('button.su-lv', { type: 'button', onclick: () => { st.level = L.n; row = 2; ui.sound('tick'); refresh(); } },
      h('b.su-lv-n', String(L.n)), h('span.su-lv-name', L.name), h('span.su-lv-pips', Array.from({ length: 6 }, (_, k) => h('i' + (k < L.n ? '.on' : ''))))),
  }));
  const lvName = h('div.su-lv-big'), lvLine = h('div.su-lv-line');
  const lvRow = h('div.su-row.su-level', h('div.su-k', 'Computer level'), h('div.su-lvs', lvTiles.map((t) => t.el)), h('div.su-lv-say', lvName, lvLine));

  const goBtn = h('button.su-go', { type: 'button', onclick: () => { row = 3; go(); } }, h('span', 'Choose fighters'), h('i.su-go-arrow', '\u203a'));
  const rows = [
    h('div.su-row.su-format', h('div.su-k', 'Format'), h('div.su-cards', fmtCards.map((c) => c.el))),
    h('div.su-row.su-against', h('div.su-k', 'Against'), h('div.su-opps', oppCards.map((c) => c.el))),
    lvRow,
    h('div.su-row.su-gorow', goBtn),
  ];
  const summary = h('div.su-summary');
  const el = h('section',
    h('header.su-head', h('div.su-kicker', 'Fight'), h('h2', 'Set up the match'), summary),
    h('div.su-body', rows),
    h('div.hints', hint('move', 'Choose'), hint('ok', 'Next'), hint('back', 'Back')));

  function cpuOn() { return st.opponent === 'cpu'; }

  function refresh() {
    fmtCards.forEach((c) => c.el.classList.toggle('on', st.format === c.key));
    oppCards.forEach((c) => c.el.classList.toggle('on', st.opponent === c.key));
    lvTiles.forEach((t) => t.el.classList.toggle('on', st.level === t.n));
    lvRow.classList.toggle('off', !cpuOn());
    rows.forEach((r, i) => r.classList.toggle('focus', i === row));
    const L = CPU_LEVELS[st.level - 1];
    lvName.textContent = L.n + ' \u00b7 ' + L.name;
    lvLine.textContent = L.line;
    summary.textContent = (st.format === 'tag' ? '2 vs 2 Tag' : '1 vs 1') + ' \u00b7 ' + (cpuOn() ? 'against the computer, level ' + st.level + ' (' + L.name.toLowerCase() + ')' : 'against a second player') + ' \u00b7 best of three';
    el.classList.toggle('is-tag', st.format === 'tag');
  }

  function step(dy) {
    let r = row + dy;
    if (r === 2 && !cpuOn()) r += dy;
    if (r < 0 || r > 3) return;
    row = r;
    ui.sound('move');
    refresh();
  }

  function change(dx) {
    if (row === 0) st.format = dx > 0 ? 'tag' : '1v1';
    else if (row === 1) st.opponent = dx > 0 ? 'player' : 'cpu';
    else if (row === 2) st.level = Math.max(1, Math.min(6, st.level + dx));
    else return;
    ui.sound('tick');
    refresh();
  }

  function go() {
    saveSetup(st);
    ui.sound('start');
    goBtn.classList.remove('fire'); void goBtn.offsetWidth; goBtn.classList.add('fire');
    clearTimeout(leaving);
    leaving = setTimeout(() => ui.show('select', { push: true, mode: st.format === 'tag' ? 'tag' : 'versus', cpu: cpuOn(), level: st.level }), 160);
  }

  return {
    el,
    enter(args) {
      clearTimeout(leaving);
      if (args && args.format) st.format = args.format;
      if (!args || !args.keepStack) row = 0;
      refresh();
    },
    leave() { clearTimeout(leaving); },
    nav(e) {
      if (e.up) step(-1);
      else if (e.down) step(1);
      else if (e.left) change(-1);
      else if (e.right) change(1);
      else if (e.ok) { if (row === 3) go(); else step(1); }
      else if (e.back) { ui.sound('back'); ui.back() || ui.show('menu'); }
    },
  };
}
