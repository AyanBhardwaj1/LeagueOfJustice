// League of Justice UI: the ladder. One fighter climbs eight fights (six opponents, a rival, the
// Regent) and earns their ending. Fights against fighters that are not built yet stay on the path,
// marked as coming; the ladder plays the ones that exist and grows as the roster does.
//
// Flow: main menu > character select (mode 'ladder', pick one fighter) > this screen > Fight >
// VS > fight > results (Next fight / Try again) > this screen > ... > ending scene > main menu.
// State lives in ui.ladder so results can report back: ui.show('ladder', { result: 'win' | 'lose' }).
// Owner: ui.

import { h, frag } from '../dom.js';
import { createMenu } from '../menu.js';
import { silhouette } from '../silhouette.js';
import { oathRing, sealMarkup } from '../emblem.js';
import { ladderPath } from '../story.js';
import { hint } from './mainmenu.js';

const LEVELS = [[1, '1 · Learning'], [2, '2 · Easy'], [3, '3 · Steady'], [4, '4 · Sharp'], [5, '5 · Hard'], [6, '6 · Relentless']];
const ROLE = { rival: 'Rival', final: 'Final fight' };

export function createLadder(ui) {
  const ctx = ui.ctx;
  const heroSil = h('div.ld-sil');
  const heroName = h('h2.ld-name');
  const heroReal = h('div.ld-real');
  const progress = h('div.ld-progress');
  const track = h('ol.ld-track');
  const nextKicker = h('div.ld-kicker');
  const nextName = h('div.ld-next');
  const nextWhere = h('div.ld-where');
  const nextLine = h('div.ld-line');
  const menuBox = h('div.ld-menu');
  const el = h('section',
    h('div.ld-ring', frag(oathRing({ cls: 'ld-ring-svg' }))),
    h('div.ld-hero', heroSil, h('div.ld-hero-text', h('div.ld-mode', 'Ladder'), heroName, heroReal, progress)),
    h('div.ld-right', track, h('div.ld-card', nextKicker, nextName, nextWhere, nextLine, menuBox)),
    h('div.hints', hint('move', 'Choose'), hint('ok', 'Pick'), hint('back', 'Back')));

  let menu = null;

  function fighter(id) { return ui.roster.find((f) => f.id === id) || { id, name: id }; }

  function newLadder(id) {
    const L = { fighter: id, level: (ui.ladder && ui.ladder.level) || 3, path: ladderPath(id, ui.roster, null), beaten: [], index: 0, losses: 0, finished: false };
    L.index = nextIndex(L, -1);
    ui.ladder = L;
    // the fighter file names the rival (its versus lines); refine the path once it loads
    ui.fighterData(id).then((json) => {
      if (ui.ladder !== L || L.beaten.length) return;
      L.path = ladderPath(id, ui.roster, json);
      L.index = nextIndex(L, -1);
      if (ui.screen === 'ladder') draw();
    }, () => {});
    return L;
  }

  function nextIndex(L, from) {
    for (let i = from + 1; i < L.path.length; i++) if (L.path[i].available && !L.beaten.includes(i)) return i;
    return -1;
  }

  function stageFor(opp) {
    const ok = (id) => ui.stages.find((s) => s.id === id && s.selectable);
    const me = fighter(ui.ladder.fighter);
    const s = ok(opp.stage) || ok(me.stage) || ui.stages.find((x) => x.selectable);
    return s ? s.id : (ctx.stages && ctx.stages[0] && ctx.stages[0].id) || '';
  }

  function fight() {
    const L = ui.ladder;
    const opp = L.path[L.index];
    if (!opp) return;
    ui.sound('ok');
    const req = { mode: 'ladder', fighters: [L.fighter, opp.id], cpu: [0, L.level], stage: stageFor(opp), ladder: { index: L.index, of: L.path.length } };
    ui.lastStart = req;
    let promise = null;
    try { promise = ctx.start ? ctx.start(req) : null; } catch (err) { promise = Promise.reject(err); }
    ui.show('vs', { ...req, promise, keepStack: true });
  }

  function ending() {
    ui.show('ending', { fighter: ui.ladder.fighter, then: 'menu', from: 'ladder' });
  }

  function draw() {
    const L = ui.ladder;
    const me = fighter(L.fighter);
    el.style.setProperty('--c1', me.look ? me.look.c[0] : '#555');
    el.style.setProperty('--c2', me.look ? me.look.c[1] : '#999');
    heroSil.innerHTML = me.look ? silhouette(me, { cls: 'big' }) : '';
    heroName.textContent = me.name || L.fighter;
    heroReal.textContent = me.realName || '';
    const playable = L.path.filter((p) => p.available).length;
    progress.innerHTML = '';
    progress.append(
      h('span.ld-count', h('b', String(L.beaten.length)), ' of ', String(L.path.length), ' won'),
      h('span.ld-bars', L.path.map((p, i) => h('i' + (L.beaten.includes(i) ? '.won' : i === L.index ? '.next' : !p.available ? '.soon' : '')))));
    if (L.losses) progress.append(h('span.ld-losses', L.losses === 1 ? '1 loss' : L.losses + ' losses'));

    track.innerHTML = '';
    L.path.forEach((p, i) => {
      const f = fighter(p.id);
      const state = L.beaten.includes(i) ? 'won' : i === L.index ? 'next' : p.available ? 'open' : 'soon';
      track.appendChild(h('li.ld-node.' + state + (p.role !== 'fight' ? '.' + p.role : ''),
        h('span.ld-num', String(i + 1)),
        h('span.ld-face', { html: f.look ? silhouette(f, { crop: true }) : '' }),
        state === 'won' ? h('span.ld-seal', { html: sealMarkup() }) : null,
        h('span.ld-nm', f.name || p.id),
        h('span.ld-tag', state === 'soon' ? 'Coming' : ROLE[p.role] || (state === 'next' ? 'Next' : state === 'won' ? 'Won' : ''))));
    });

    const opp = L.index >= 0 ? L.path[L.index] : null;
    if (opp) {
      const f = fighter(opp.id);
      nextKicker.textContent = 'Fight ' + (L.index + 1) + (ROLE[opp.role] ? ' · ' + ROLE[opp.role] : '');
      nextName.textContent = f.name;
      const st = ui.stages.find((s) => s.id === stageFor(opp));
      nextWhere.textContent = st ? st.name + (st.city ? ' · ' + st.city : '') : '';
      nextLine.textContent = f.role || '';
    } else {
      nextKicker.textContent = L.finished ? 'Ladder complete' : 'For now';
      nextName.textContent = L.finished ? 'Every fight won' : 'That is every fighter built so far';
      nextWhere.textContent = '';
      nextLine.textContent = L.path.length - playable > 0
        ? (L.path.length - playable) + ' more fights open up as the other fighters are finished.'
        : '';
    }

    const items = [];
    if (opp) items.push({ label: L.beaten.length || L.losses ? 'Next fight' : 'Fight', hint: f2(opp), onPick: fight });
    else items.push({ label: 'Watch the ending', hint: 'Their story, after the ladder', onPick: ending });
    items.push({ kind: 'choice', label: 'Computer level', options: LEVELS, get: () => L.level, set: (v) => { L.level = v; } });
    items.push({ label: 'Move list', onPick: () => ui.show('moves', { push: true, fighters: [L.fighter] }) });
    items.push({ label: L.beaten.length ? 'Give up the ladder' : 'Choose another fighter', onPick: () => { ui.ladder = null; ui.show('select', { mode: 'ladder', cpu: true }); } });
    menuBox.innerHTML = '';
    menu = createMenu(items, { cls: 'ld-list', sound: ui.sound, onBack: () => { ui.sound('back'); if (!ui.back()) ui.show('menu'); } });
    menuBox.appendChild(menu.el);
  }

  function f2(opp) { const f = fighter(opp.id); return 'Against ' + f.name; }

  return {
    el,
    enter(a) {
      if (a.fighter && (!ui.ladder || ui.ladder.fighter !== a.fighter || a.fresh)) newLadder(a.fighter);
      if (!ui.ladder) newLadder(ui.roster.find((f) => f.selectable).id);
      const L = ui.ladder;
      if (a.result === 'win' && L.index >= 0) {
        L.beaten.push(L.index);
        L.index = nextIndex(L, L.index);
        if (L.index < 0 && L.beaten.length) { L.finished = L.beaten.length === L.path.length; draw(); if (!a.quiet) ending(); return; }
      } else if (a.result === 'lose') L.losses++;
      draw();
    },
    leave() {},
    nav(e) { menu && menu.nav(e); },
  };
}
