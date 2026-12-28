// League of Justice UI: character select. Two cursors (one per player) or one cursor that picks
// both sides (against the computer, training). Planned fighters show as silhouettes marked as
// coming. No waiting: picks are instant, the stage screen follows at once.
// Owner: ui.

import { h, frag } from '../dom.js';
import { silhouette } from '../silhouette.js';
import { hint } from './mainmenu.js';

const COLS = 6;

export function createSelect(ui) {
  const roster = ui.roster;
  const cards = roster.map((f) => {
    const c = h('button.card' + (f.selectable ? '.ready' : '.planned'), { type: 'button', 'data-id': f.id, 'aria-label': f.name });
    c.style.setProperty('--c1', f.look.c[0]);
    c.style.setProperty('--c2', f.look.c[1]);
    c.append(h('span.card-bg'), h('span.card-sil', frag(silhouette(f, { crop: true }))), h('span.card-name', f.name));
    if (!f.selectable) c.append(h('span.card-soon', 'Coming'));
    c.append(h('span.cur.cur1', '1'), h('span.cur.cur2', '2'));
    return c;
  });
  const grid = h('div.sel-grid', cards);

  const panels = [makePanel(0), makePanel(1)];
  const modeText = h('span.sel-mode');
  const stepText = h('span.sel-step');
  const el = h('section',
    h('header.sel-head', h('h2', 'Choose your fighter'), modeText, stepText),
    panels[0].el, grid, panels[1].el,
    h('div.hints', hint('move', 'Move'), hint('ok', 'Pick'), hint('back', 'Back')));

  // state
  let mode = 'versus', cpu = false;
  const cur = [0, 1];
  const locked = [false, false];
  let cpuLevel = 3;
  let step = 0;          // single-cursor flow: 0 pick own, 1 pick opponent, 2 CPU level, 3 done
  let leaving = 0;

  function makePanel(i) {
    const sil = h('div.pn-sil');
    const name = h('div.pn-name'), real = h('div.pn-real'), role = h('div.pn-role'), style = h('div.pn-style');
    const meta = h('div.pn-meta'), status = h('div.pn-status'), who = h('div.pn-who');
    const water = h('div.pn-water');
    const lock = h('div.pn-lock', 'Ready');
    const level = h('div.pn-level');
    const ruler = h('div.pn-ruler', [230, 200, 170, 140].map((cm) => h('span', { style: { bottom: ((cm / 250) * 100).toFixed(2) + '%' } }, (cm / 100).toFixed(1) + ' m')));
    const el = h('div.sel-panel.p' + (i + 1), water, h('div.pn-stage', ruler, sil), h('div.pn-info', h('div.pn-whorow', who, lock), name, real, status, role, style, meta, level));
    return { el, sil, name, real, role, style, meta, status, who, water, lock, level, shown: null };
  }

  function fill(i) {
    const f = roster[cur[i]], p = panels[i];
    if (!f) return;
    p.el.style.setProperty('--c1', f.look.c[0]);
    p.el.style.setProperty('--c2', f.look.c[1]);
    p.el.style.setProperty('--c3', f.look.c[2]);
    if (p.shown !== f.id) {
      p.shown = f.id;
      p.sil.innerHTML = silhouette(f, { cls: 'big' });
      p.sil.classList.remove('enter'); void p.sil.offsetWidth; p.sil.classList.add('enter');
      p.name.textContent = f.name;
      p.water.textContent = f.name;
      p.real.textContent = f.realName || '';
      p.role.textContent = f.role || '';
      p.style.textContent = f.style || '';
      p.meta.innerHTML = '';
      p.meta.append(h('span', h('b', ((f.height || 0) / 100).toFixed(2) + ' m'), ' tall'), f.city ? h('span', 'From ', h('b', f.city)) : null, f.age ? h('span', h('b', String(f.age)), ' years') : null);
      p.status.textContent = f.selectable ? (f.status === 'greybox' ? 'Playable now · grey box figure' : 'Playable now') : 'Coming in a later build';
      p.status.className = 'pn-status ' + (f.selectable ? 'ok' : 'soon');
    }
    p.who.textContent = whoLabel(i);
    p.el.classList.toggle('locked', locked[i]);
    p.el.classList.toggle('planned', !f.selectable);
    const showLevel = cpu && mode === 'versus' && i === 1 && (step >= 2);
    p.level.innerHTML = '';
    if (showLevel) {
      const dots = [];
      for (let k = 1; k <= 6; k++) dots.push(h('i' + (k <= cpuLevel ? '.on' : ''), { onclick: (e) => { e.stopPropagation(); cpuLevel = k; step = 2; refresh(); } }));
      p.level.append(h('span.lv-k', 'Computer level'), h('span.lv-arrow', { onclick: () => { cpuLevel = Math.max(1, cpuLevel - 1); refresh(); } }, '\u2039'), h('span.lv-dots', dots), h('b.lv-n', String(cpuLevel)), h('span.lv-arrow', { onclick: () => { cpuLevel = Math.min(6, cpuLevel + 1); refresh(); } }, '\u203a'), h('span.lv-word', LEVEL_WORD[cpuLevel]));
    }
    p.level.classList.toggle('show', showLevel);
  }

  function whoLabel(i) {
    if (i === 0) return 'Player 1';
    if (mode === 'training') return 'Training dummy';
    return cpu ? 'Computer' : 'Player 2';
  }

  function refresh() {
    for (let k = 0; k < cards.length; k++) {
      const c = cards[k];
      c.classList.toggle('on1', cur[0] === k);
      c.classList.toggle('on2', cur[1] === k && (!single() || step >= 1));
      c.classList.toggle('lock1', locked[0] && cur[0] === k);
      c.classList.toggle('lock2', locked[1] && cur[1] === k);
    }
    fill(0);
    if (mode === 'ladder') { panels[1].el.classList.add('waiting', 'ladder'); }
    else { panels[1].el.classList.remove('ladder'); if (!single() || step >= 1) fill(1); else panels[1].el.classList.add('waiting'); panels[1].el.classList.toggle('waiting', single() && step < 1); }
    modeText.textContent = mode === 'ladder' ? 'Ladder' : mode === 'training' ? 'Training' : cpu ? 'Versus the computer' : 'Versus a friend';
    stepText.textContent = single()
      ? (step === 0 ? (mode === 'ladder' ? 'Pick who climbs the ladder' : 'Pick your fighter') : step === 1 ? (mode === 'training' ? 'Pick the dummy' : 'Pick your opponent') : step === 2 ? 'Set the computer\u2019s level' : '')
      : (locked[0] && locked[1] ? '' : 'Each player picks with their own keys');
  }

  function single() { return cpu || mode === 'training' || mode === 'ladder'; }

  function moveCur(i, dx, dy) {
    if (locked[i]) return;
    const n = roster.length;
    let k = cur[i];
    if (dx) k = (k % COLS + dx + COLS) % COLS + Math.floor(k / COLS) * COLS;
    if (dy) { k += dy * COLS; if (k < 0) k += Math.ceil(n / COLS) * COLS; if (k >= n) k = k % COLS; }
    if (k >= n) k = n - 1;
    cur[i] = k;
    ui.sound('move');
    refresh();
  }

  function pick(i) {
    const f = roster[cur[i]];
    if (!f.selectable) { ui.sound('deny'); ui.toast(f.name + ' is coming in a later build.'); nudge(cards[cur[i]]); return; }
    locked[i] = true;
    ui.sound('ok');
    if (mode === 'ladder') step = 3;
    else if (single()) {
      if (step === 0) { step = 1; cur[1] = cur[0] === 0 ? 1 : 0; if (!roster[cur[1]].selectable) cur[1] = cur[0]; }
      else if (step === 1) step = mode === 'versus' ? 2 : 3;
      else if (step === 2) step = 3;
    }
    refresh();
    maybeDone();
  }

  function unpick(i) {
    if (mode === 'ladder') { if (step === 3) { step = 0; locked[0] = false; refresh(); return true; } return false; }
    if (single()) {
      if (step === 3 || step === 2) { step = mode === 'versus' && step === 3 ? 2 : 1; if (step === 1) locked[1] = false; refresh(); return true; }
      if (step === 1) { step = 0; locked[0] = false; locked[1] = false; refresh(); return true; }
      return false;
    }
    if (locked[i]) { locked[i] = false; refresh(); return true; }
    return false;
  }

  function maybeDone() {
    const done = single() ? step === 3 : locked[0] && locked[1];
    if (!done) return;
    clearTimeout(leaving);
    if (mode === 'ladder') { leaving = setTimeout(() => ui.show('ladder', { push: true, fighter: roster[cur[0]].id, fresh: true }), 380); return; }
    leaving = setTimeout(() => {
      ui.show('stage', {
        push: true, mode,
        fighters: [roster[cur[0]].id, roster[cur[1]].id],
        cpu: [0, single() ? (mode === 'training' ? 1 : cpuLevel) : 0],
      });
    }, 380);
  }

  function nudge(c) { c.classList.remove('nudge'); void c.offsetWidth; c.classList.add('nudge'); }

  // mouse: hover moves the active cursor, click picks
  cards.forEach((c, k) => {
    c.addEventListener('pointerenter', () => {
      const i = activeMouse();
      if (i < 0 || locked[i] || cur[i] === k) return;
      cur[i] = k; refresh();
    });
    c.addEventListener('click', () => {
      const i = activeMouse();
      if (i < 0) return;
      cur[i] = k;
      pick(i);
    });
  });
  function activeMouse() {
    if (mode === 'ladder') return step === 0 ? 0 : -1;
    if (single()) return step === 0 ? 0 : step === 1 ? 1 : -1;
    return !locked[0] ? 0 : !locked[1] ? 1 : -1;
  }

  function navPlayer(i, e) {
    if (!e) return;
    if (e.left) moveCur(i, -1, 0);
    else if (e.right) moveCur(i, 1, 0);
    else if (e.up) moveCur(i, 0, -1);
    else if (e.down) moveCur(i, 0, 1);
    else if (e.ok) { if (!locked[i]) pick(i); }
    else if (e.back) { if (!unpick(i)) ui.back() || ui.show('menu'); }
  }

  return {
    el,
    enter(args) {
      clearTimeout(leaving);
      if (!args.keepStack) {
        mode = args.mode || 'versus';
        cpu = !!args.cpu;
        locked[0] = locked[1] = false;
        step = 0;
        const firstReady = Math.max(0, roster.findIndex((f) => f.selectable));
        cur[0] = firstReady;
        const second = roster.findIndex((f, k) => f.selectable && k !== firstReady);
        cur[1] = second >= 0 ? second : firstReady;
      } else {
        // back from the stage screen: undo the last pick only
        if (mode === 'ladder') { step = 0; locked[0] = false; }
        else if (single()) { step = mode === 'versus' ? 2 : 1; if (step === 1) locked[1] = false; }
        else locked[1] = false;
      }
      refresh();
    },
    leave() { clearTimeout(leaving); },
    nav(m, e1, e2) {
      if (mode === 'ladder') { if (step >= 3) { if (m.back) unpick(0); return; } navPlayer(0, m); return; }
      if (single()) {
        if (step === 2) {
          if (m.left) { cpuLevel = Math.max(1, cpuLevel - 1); ui.sound('tick'); refresh(); }
          else if (m.right) { cpuLevel = Math.min(6, cpuLevel + 1); ui.sound('tick'); refresh(); }
          else if (m.ok) { step = 3; ui.sound('ok'); refresh(); maybeDone(); }
          else if (m.back) unpick(1);
          return;
        }
        if (step >= 3) { if (m.back) unpick(1); return; }
        navPlayer(step === 0 ? 0 : 1, m);
        return;
      }
      if (e1 || e2) { navPlayer(0, e1); navPlayer(1, e2); }
      else navPlayer(locked[0] ? 1 : 0, m);
    },
  };
}

const LEVEL_WORD = ['', 'Learning', 'Easy', 'Steady', 'Sharp', 'Hard', 'Relentless'];
