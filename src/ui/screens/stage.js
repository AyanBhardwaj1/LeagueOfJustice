// League of Justice UI: stage select. Only stages main can load are selectable; the rest of the
// twelve show as coming.
// Owner: ui.

import { h } from '../dom.js';
import { hint } from './mainmenu.js';

const COLS = 4;

export function createStageSelect(ui) {
  const stages = ui.stages;
  const cards = stages.map((s) => {
    const c = h('button.stage-card' + (s.selectable ? '.ready' : '.planned'), { type: 'button' });
    setLook(c, s);
    c.append(h('span.sc-art'), h('span.sc-name', s.name), h('span.sc-city', s.city || s.look.mood));
    if (!s.selectable) c.append(h('span.card-soon', 'Coming'));
    return c;
  });
  const grid = h('div.stage-grid', cards);

  const pvName = h('div.pv-name'), pvCity = h('div.pv-city'), pvLine = h('div.pv-line'), pvMood = h('div.pv-mood'), pvState = h('div.pv-state');
  const preview = h('div.stage-preview', h('div.pv-art', h('span.pv-sun'), h('span.pv-far'), h('span.pv-near'), h('span.pv-floor')), h('div.pv-text', pvMood, pvName, pvCity, pvLine, pvState));
  const matchup = h('div.stage-matchup');
  const el = h('section', h('header.sel-head', h('h2', 'Choose the stage'), matchup), preview, grid,
    h('div.hints', hint('move', 'Move'), hint('ok', 'Fight'), hint('back', 'Back')));

  let cur = 0, args = {}, busy = false;

  function setLook(node, s) {
    node.style.setProperty('--g1', s.look.g[0]);
    node.style.setProperty('--g2', s.look.g[1]);
    node.style.setProperty('--g3', s.look.g[2]);
  }

  function refresh() {
    cards.forEach((c, k) => c.classList.toggle('on', k === cur));
    const s = stages[cur];
    setLook(preview, s);
    preview.classList.toggle('planned', !s.selectable);
    pvName.textContent = s.name;
    pvCity.textContent = s.city ? 'In ' + s.city : '';
    pvLine.textContent = s.look.line || '';
    pvMood.textContent = s.look.mood || '';
    pvState.textContent = s.selectable ? 'Ready to fight here' : 'Coming in a later build';
    pvState.className = 'pv-state ' + (s.selectable ? 'ok' : 'soon');
  }

  function move(dx, dy) {
    const n = stages.length;
    let k = cur;
    if (dx) k = Math.min(n - 1, Math.floor(k / COLS) * COLS + ((k % COLS) + dx + COLS) % COLS);
    if (dy) { k += dy * COLS; if (k < 0) k = Math.min(n - 1, k + Math.ceil(n / COLS) * COLS); if (k >= n) k = k % COLS; }
    cur = k;
    ui.sound('move');
    refresh();
    warm();
  }

  // let audio build the highlighted stage's theme ahead (cse: ctx.prepareStage), once the cursor rests
  let warmTimer = 0;
  function warm() {
    clearTimeout(warmTimer);
    const s = stages[cur];
    if (!s || !s.selectable || !ui.ctx.prepareStage) return;
    warmTimer = setTimeout(() => { try { ui.ctx.prepareStage(s.id); } catch (err) { /* optional */ } }, 350);
  }

  function pick() {
    const s = stages[cur];
    if (!s.selectable) { ui.sound('deny'); ui.toast(s.name + ' is coming in a later build.'); return; }
    if (busy) return;
    busy = true;
    clearTimeout(warmTimer);
    ui.sound('stage');
    const req = { mode: args.mode || 'versus', fighters: args.fighters, cpu: args.cpu || [0, 0], stage: s.id };
    ui.lastStart = req;      // pause and results go back to select with the same mode
    let promise = null;
    try { promise = ui.ctx.start ? ui.ctx.start(req) : null; } catch (err) { promise = Promise.reject(err); }
    ui.show('vs', { ...req, promise, keepStack: true });
  }

  cards.forEach((c, k) => {
    c.addEventListener('pointerenter', () => { if (cur !== k) { cur = k; refresh(); } });
    c.addEventListener('click', () => { cur = k; refresh(); pick(); });
  });

  return {
    el,
    enter(a) {
      busy = false;
      if (!a.keepStack || a.fighters) args = a;
      const first = stages.findIndex((s) => s.selectable);
      if (!a.keepStack) cur = first >= 0 ? first : 0;
      const nm = (x) => (Array.isArray(x) ? x.map(nm).join(' & ') : ui.nameById.get(x) || x);
      matchup.textContent = args.fighters ? args.fighters.map(nm).join('  vs  ') : '';
      refresh();
      warm();
    },
    leave() {},
    nav(e) {
      if (e.left) move(-1, 0); else if (e.right) move(1, 0);
      else if (e.up) move(0, -1); else if (e.down) move(0, 1);
      else if (e.ok) pick();
      else if (e.back) { ui.sound('back'); ui.back() || ui.show('menu'); }
    },
  };
}
