// League of Justice UI: character select.
//   1 vs 1: one fighter a side. 2 vs 2 Tag: two a side, in order (the first starts on point).
//   Against a second player each side has its own cursor; against the computer (and in training
//   and the ladder) one cursor picks your side, then the computer's. The last card is Random.
// Planned fighters show as silhouettes marked as coming. Picks are instant; the stage screen
// follows at once.
//   args: { mode: 'versus' | 'tag' | 'training' | 'ladder', cpu: bool, level: 1-6 }
// Owner: ui.

import { h, frag } from '../dom.js';
import { silhouette } from '../silhouette.js';
import { CPU_LEVELS } from '../catalog.js';
import { hint } from './mainmenu.js';

const COLS = 6;

export function createSelect(ui) {
  const roster = ui.roster;
  const RANDOM = roster.length;          // the Random card's index
  const cards = roster.map((f) => {
    const c = h('button.card' + (f.selectable ? '.ready' : '.planned'), { type: 'button', 'data-id': f.id, 'aria-label': f.name });
    c.style.setProperty('--c1', f.look.c[0]);
    c.style.setProperty('--c2', f.look.c[1]);
    c.append(h('span.card-bg'), h('span.card-sil', frag(silhouette(f, { crop: true }))), h('span.card-name', f.name));
    if (!f.selectable) c.append(h('span.card-soon', 'Coming'));
    c.append(h('span.cur.cur1', '1'), h('span.cur.cur2', '2'), h('span.card-order.o1'), h('span.card-order.o2'));
    return c;
  });
  const rnd = h('button.card.ready.random', { type: 'button', 'aria-label': 'Random' },
    h('span.card-bg'), h('span.card-q', '?'), h('span.card-name', 'Random'), h('span.card-rsub', 'Any fighter who is ready'), h('span.cur.cur1', '1'), h('span.cur.cur2', '2'));
  cards.push(rnd);
  const grid = h('div.sel-grid', cards);
  const N = cards.length;

  const panels = [makePanel(0), makePanel(1)];
  const modeText = h('span.sel-mode');
  const stepText = h('span.sel-step');
  const el = h('section',
    h('header.sel-head', h('h2', 'Choose your fighter'), modeText, stepText),
    panels[0].el, grid, panels[1].el,
    h('div.hints', hint('move', 'Move'), hint('ok', 'Pick'), hint('back', 'Undo'), h('span.hint.sel-rnd-hint', h('kbd', 'R'), h('span', 'Random'))));

  // state
  let mode = 'versus', cpu = false, level = 3;
  const cur = [0, 1];
  const picks = [[], []];                // roster indices, in pick order
  const rolling = [0, 0];                // Random's flicker timers
  let leaving = 0;

  function teamSize() { return mode === 'tag' ? 2 : 1; }
  function sides() { return mode === 'ladder' ? 1 : 2; }
  function single() { return cpu || mode === 'training' || mode === 'ladder'; }
  function full(i) { return picks[i].length >= teamSize(); }
  function done() { return full(0) && (sides() === 1 || full(1)); }
  /** Who the single cursor is picking for (0 or 1), or -1 when everyone has picked. */
  function activeSide() { return !full(0) ? 0 : sides() > 1 && !full(1) ? 1 : -1; }

  function makePanel(i) {
    const sil = h('div.pn-sil'), mate = h('div.pn-mate');
    const name = h('div.pn-name'), real = h('div.pn-real'), role = h('div.pn-role'), style = h('div.pn-style'), type = h('div.pn-type');
    const meta = h('div.pn-meta'), status = h('div.pn-status'), who = h('div.pn-who');
    const water = h('div.pn-water');
    const lock = h('div.pn-lock', 'Ready');
    const level = h('div.pn-level');
    const slots = h('div.pn-slots');
    const ruler = h('div.pn-ruler', [230, 200, 170, 140].map((cm) => h('span', { style: { bottom: ((cm / 250) * 100).toFixed(2) + '%' } }, (cm / 100).toFixed(1) + ' m')));
    const el = h('div.sel-panel.p' + (i + 1), water, h('div.pn-stage', ruler, mate, sil), h('div.pn-info', h('div.pn-whorow', who, lock), slots, type, name, real, status, role, style, meta, level));
    return { el, sil, mate, name, real, role, style, type, meta, status, who, water, lock, level, slots, shown: null, mateShown: null, slotKey: '' };
  }

  /** The fighter a panel shows: the hovered card while picking, else the point pick. */
  function shownIndex(i) {
    const picking = single() ? activeSide() === i : !full(i);
    if (picking) return cur[i] < RANDOM ? cur[i] : -1;
    if (picks[i].length) return picks[i][0];
    return cur[i] < RANDOM ? cur[i] : -1;
  }

  function fill(i) {
    const p = panels[i];
    const k = shownIndex(i);
    const f = k >= 0 ? roster[k] : null;
    if (f) {
      p.el.style.setProperty('--c1', f.look.c[0]);
      p.el.style.setProperty('--c2', f.look.c[1]);
      p.el.style.setProperty('--c3', f.look.c[2]);
    }
    const id = f ? f.id : '?';
    if (p.shown !== id) {
      p.shown = id;
      p.sil.innerHTML = f ? silhouette(f, { cls: 'big' }) : '<div class="pn-q">?</div>';
      p.sil.classList.remove('enter'); void p.sil.offsetWidth; p.sil.classList.add('enter');
      p.name.textContent = f ? f.name : 'Random';
      p.water.textContent = f ? f.name : 'Random';
      p.real.textContent = f ? f.realName || '' : '';
      p.type.textContent = f ? f.type || '' : 'Anyone who is ready';
      p.role.textContent = f ? f.role || '' : 'A fighter picked for you when you press the button.';
      p.style.textContent = f ? f.style || '' : '';
      p.meta.innerHTML = '';
      if (f) p.meta.append(...[h('span', h('b', ((f.height || 0) / 100).toFixed(2) + ' m'), ' tall'), f.city ? h('span', 'From ', h('b', f.city)) : null, f.age ? h('span', h('b', String(f.age)), ' years') : null].filter(Boolean));
      p.status.textContent = !f ? 'Random' : f.selectable ? (f.status === 'greybox' ? 'Playable now · grey box figure' : 'Playable now') : 'Coming in a later build';
      p.status.className = 'pn-status ' + (!f || f.selectable ? 'ok' : 'soon');
    }
    // tag: the partner stands behind, smaller
    const mateK = mode === 'tag' ? (picks[i].length >= 2 ? (k === picks[i][0] ? picks[i][1] : picks[i][0]) : picks[i].length === 1 && k !== picks[i][0] ? picks[i][0] : -1) : -1;
    const mateId = mateK >= 0 ? roster[mateK].id : '';
    if (p.mateShown !== mateId) {
      p.mateShown = mateId;
      p.mate.innerHTML = mateK >= 0 ? silhouette(roster[mateK], { cls: 'big' }) : '';
    }
    // tag: the two slots, in order
    const key = mode === 'tag' ? picks[i].join(',') + '|' + (full(i) ? '' : cur[i]) : '';
    if (key !== p.slotKey) {
      p.slotKey = key;
      p.slots.innerHTML = '';
      if (mode === 'tag') {
        for (let s = 0; s < 2; s++) {
          const pk = picks[i][s];
          const next = s === picks[i].length;
          p.slots.append(h('span.pn-slot' + (pk !== undefined ? '.set' : next ? '.next' : ''),
            h('b', s === 0 ? 'Point' : 'Partner'), h('span', pk !== undefined ? roster[pk].name : next ? 'Picking' : '\u2014')));
        }
      }
    }
    p.slots.classList.toggle('show', mode === 'tag');
    p.who.textContent = whoLabel(i);
    p.el.classList.toggle('locked', full(i));
    p.el.classList.toggle('planned', !!f && !f.selectable);
    p.el.classList.toggle('has-mate', mateK >= 0);
    const showLevel = cpu && i === 1 && (mode === 'versus' || mode === 'tag');
    p.level.classList.toggle('show', showLevel);
    if (showLevel) {
      const L = CPU_LEVELS[level - 1];
      p.level.innerHTML = '';
      const dots = [];
      for (let n = 1; n <= 6; n++) dots.push(h('i' + (n <= level ? '.on' : ''), { onclick: (e) => { e.stopPropagation(); level = n; ui.sound('tick'); refresh(); } }));
      p.level.append(h('span.lv-k', 'Level'), h('span.lv-dots', dots), h('b.lv-n', String(level)), h('span.lv-word', L.name));
    }
  }

  function whoLabel(i) {
    if (i === 0) return 'Player 1';
    if (mode === 'training') return 'Training dummy';
    return cpu ? 'Computer' : 'Player 2';
  }

  function refresh() {
    const act = single() ? activeSide() : -2;
    for (let k = 0; k < N; k++) {
      const c = cards[k];
      c.classList.toggle('on1', cur[0] === k && (single() ? act === 0 : !full(0)));
      c.classList.toggle('on2', cur[1] === k && (single() ? act === 1 : !full(1)) && sides() > 1);
      c.classList.toggle('lock1', picks[0].includes(k));
      c.classList.toggle('lock2', picks[1].includes(k));
    }
    if (mode === 'tag') {
      for (let k = 0; k < RANDOM; k++) {
        const o1 = picks[0].indexOf(k), o2 = picks[1].indexOf(k);
        cards[k].querySelector('.o1').textContent = o1 >= 0 ? String(o1 + 1) : '';
        cards[k].querySelector('.o2').textContent = o2 >= 0 ? String(o2 + 1) : '';
      }
    } else for (let k = 0; k < RANDOM; k++) { cards[k].querySelector('.o1').textContent = ''; cards[k].querySelector('.o2').textContent = ''; }
    fill(0);
    if (sides() === 1) panels[1].el.classList.add('waiting', 'ladder');
    else {
      panels[1].el.classList.remove('ladder');
      const wait = single() && act === 0 && picks[1].length === 0;
      panels[1].el.classList.toggle('waiting', wait);
      if (!wait) fill(1);
    }
    el.classList.toggle('is-tag', mode === 'tag');
    modeText.textContent = mode === 'ladder' ? 'Ladder' : mode === 'training' ? 'Training'
      : (mode === 'tag' ? '2 vs 2 Tag' : '1 vs 1') + (cpu ? ' \u00b7 against the computer' : ' \u00b7 two players');
    stepText.textContent = stepLine(act);
  }

  function stepLine(act) {
    if (!single()) {
      if (done()) return '';
      return mode === 'tag' ? 'Each player picks two with their own keys. The first one starts the fight.' : 'Each player picks with their own keys';
    }
    if (act === -1) return '';
    const n = picks[act].length;
    if (mode === 'ladder') return 'Pick who climbs the ladder';
    if (act === 0) return mode === 'tag' ? (n === 0 ? 'Pick your first fighter: they start the fight' : 'Pick your partner') : 'Pick your fighter';
    if (mode === 'training') return 'Pick the dummy';
    if (mode === 'tag') return n === 0 ? 'Pick the computer\u2019s first fighter, or Random' : 'Pick the computer\u2019s partner, or Random';
    return cpu ? 'Pick the computer\u2019s fighter, or Random' : 'Pick your opponent';
  }

  // the Random bar sits under the grid, across all six columns
  const lastCol = [0, 0];
  const ROWS = Math.ceil(RANDOM / COLS);
  function moveCur(i, dx, dy) {
    if (full(i) || rolling[i]) return;
    let k = cur[i];
    if (k === RANDOM) {
      if (dx) return;
      k = dy < 0 ? Math.min(RANDOM - 1, (ROWS - 1) * COLS + lastCol[i]) : lastCol[i];
    } else {
      if (dx) k = (k % COLS + dx + COLS) % COLS + Math.floor(k / COLS) * COLS;
      if (dy) {
        const row = Math.floor(k / COLS) + dy;
        if (row >= ROWS) { lastCol[i] = k % COLS; k = RANDOM; }
        else if (row < 0) { lastCol[i] = k % COLS; k = RANDOM; }
        else k = Math.min(RANDOM - 1, row * COLS + (k % COLS));
      }
      if (k >= RANDOM && k !== RANDOM) k = RANDOM - 1;
    }
    cur[i] = k;
    ui.sound('move');
    refresh();
  }

  /** Fighters side i can still pick (selectable, not already on its team). */
  function open(i) {
    const out = [];
    for (let k = 0; k < RANDOM; k++) if (roster[k].selectable && !picks[i].includes(k)) out.push(k);
    return out;
  }

  function pick(i) {
    if (full(i) || rolling[i]) return;
    if (cur[i] === RANDOM) { roll(i); return; }
    const f = roster[cur[i]];
    if (!f.selectable) { ui.sound('deny'); ui.toast(f.name + ' is coming in a later build.'); nudge(cards[cur[i]]); return; }
    if (picks[i].includes(cur[i])) { ui.sound('deny'); ui.toast(f.name + ' is already on this team.'); nudge(cards[cur[i]]); return; }
    commit(i, cur[i]);
  }

  function commit(i, k) {
    picks[i].push(k);
    ui.sound('lock');
    const c = cards[k];
    c.classList.remove('picked'); void c.offsetWidth; c.classList.add('picked');
    // the next cursor starts on a fighter that is free to pick
    const nextSide = single() ? activeSide() : i;
    if (nextSide >= 0 && !full(nextSide)) {
      const free = open(nextSide);
      if (cur[nextSide] !== RANDOM && !free.includes(cur[nextSide]) && free.length) cur[nextSide] = free[0];
      if (single() && nextSide === 1 && i === 0 && picks[1].length === 0) {
        const other = free.find((x) => !picks[0].includes(x));
        if (other !== undefined) cur[1] = other;
      }
    }
    refresh();
    maybeDone();
  }

  // Random: a quick flicker across the open fighters, then a pick
  function roll(i) {
    const free = open(i);
    if (!free.length) { ui.sound('deny'); return; }
    const target = free[Math.floor(Math.random() * free.length)];
    let n = 0;
    const steps = 7 + Math.floor(Math.random() * 3);
    ui.sound('random');
    const tickRoll = () => {
      if (n < steps) {
        cur[i] = free[(free.indexOf(target) + 1 + n) % free.length];
        if (free.length > 1 && n === steps - 1) cur[i] = target;
        n++;
        ui.sound('tick');
        refresh();
        rolling[i] = setTimeout(tickRoll, 45 + n * 9);
      } else {
        rolling[i] = 0;
        cur[i] = target;
        commit(i, target);
      }
    };
    rolling[i] = setTimeout(tickRoll, 30);
  }

  function unpick(i) {
    stopRolls();
    if (single()) {
      const s = picks[1].length ? 1 : picks[0].length ? 0 : -1;
      if (s < 0) return false;
      cur[s] = picks[s].pop();
      ui.sound('back');
      refresh();
      return true;
    }
    if (picks[i].length) { cur[i] = picks[i].pop(); ui.sound('back'); refresh(); return true; }
    return false;
  }

  function stopRolls() { for (let i = 0; i < 2; i++) if (rolling[i]) { clearTimeout(rolling[i]); rolling[i] = 0; } }

  function result() {
    const ids = (i) => picks[i].map((k) => roster[k].id);
    if (mode === 'tag') return [ids(0), ids(1)];
    return [ids(0)[0], ids(1)[0]];
  }

  function maybeDone() {
    if (!done()) return;
    clearTimeout(leaving);
    ui.sound('ready');
    if (mode === 'ladder') { leaving = setTimeout(() => ui.show('ladder', { push: true, fighter: roster[picks[0][0]].id, fresh: true }), 420); return; }
    el.classList.remove('all-set'); void el.offsetWidth; el.classList.add('all-set');
    leaving = setTimeout(() => {
      ui.show('stage', {
        push: true, mode,
        fighters: result(),
        cpu: [0, single() ? (mode === 'training' ? 1 : level) : 0],
      });
    }, 520);
  }

  function nudge(c) { c.classList.remove('nudge'); void c.offsetWidth; c.classList.add('nudge'); }

  // mouse: hover moves the active cursor, click picks
  cards.forEach((c, k) => {
    c.addEventListener('pointerenter', () => {
      const i = activeMouse();
      if (i < 0 || rolling[i] || cur[i] === k) return;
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
    if (single()) return activeSide();
    return !full(0) ? 0 : !full(1) ? 1 : -1;
  }

  function navPlayer(i, e) {
    if (!e) return;
    if (e.left) moveCur(i, -1, 0);
    else if (e.right) moveCur(i, 1, 0);
    else if (e.up) moveCur(i, 0, -1);
    else if (e.down) moveCur(i, 0, 1);
    else if (e.ok) pick(i);
    else if (e.back) { if (!unpick(i)) { ui.sound('back'); ui.back() || ui.show('menu'); } }
  }

  // R picks at random for whoever is picking (keyboard only; pads use the Random card)
  window.addEventListener('keydown', (e) => {
    if (ui.screen !== 'select' || e.code !== 'KeyR' || e.repeat) return;
    const i = activeMouse();
    if (i < 0) return;
    cur[i] = RANDOM; pick(i);
  });

  return {
    el,
    enter(args) {
      clearTimeout(leaving);
      stopRolls();
      el.classList.remove('all-set');
      if (!args.keepStack) {
        mode = args.mode || 'versus';
        cpu = !!args.cpu || mode === 'training' || mode === 'ladder';
        level = Math.max(1, Math.min(6, args.level || (ui.setup && ui.setup.level) || 3));
        picks[0].length = 0; picks[1].length = 0;
        const free = roster.map((f, k) => (f.selectable ? k : -1)).filter((k) => k >= 0);
        cur[0] = free[0] ?? 0;
        cur[1] = free[1] ?? cur[0];
      } else if (done()) {
        // back from the stage screen: undo the last pick only
        const s = sides() > 1 ? 1 : 0;
        cur[s] = picks[s].pop();
      }
      refresh();
    },
    leave() { clearTimeout(leaving); stopRolls(); },
    nav(m, e1, e2) {
      if (single()) {
        const s = activeSide();
        if (s < 0) { if (m.back) unpick(0); return; }
        navPlayer(s, m);
        return;
      }
      if (e1 || e2) { navPlayer(0, e1); navPlayer(1, e2); }
      else navPlayer(!full(0) ? 0 : 1, m);
    },
  };
}
