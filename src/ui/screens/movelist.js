// League of Justice UI: move list, read straight from data/fighters/<id>.json.
// Opened from pause (versus and training), from the lessons screen and from character select.
// Each move shows its numpad notation as arrows and buttons, the same input in plain words, and
// (from training) its startup and frames on block. Left and right switch between the two fighters.
// Owner: ui.

import { h, frag } from '../dom.js';
import { moveList, countMoves } from '../moves.js';
import { silhouette } from '../silhouette.js';
import { hint } from './mainmenu.js';

const ARROW = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2 L17 10 L12.2 10 L12.2 18 L7.8 18 L7.8 10 L3 10 Z"/></svg>';
// rotation of an up-pointing arrow per numpad digit, as seen facing right
const ROT = [0, 225, 180, 135, 270, 0, 90, 315, 0, 45];

function chipEl(c) {
  switch (c.k) {
    case 'dir': return h('i.mc.dir', { style: { '--rot': ROT[c.d] + 'deg' }, title: String(c.d), html: ARROW });
    case 'charge': return h('i.mc.charge', { style: { '--rot': ROT[c.d] + 'deg' }, title: 'Hold', html: ARROW });
    case 'btn': return h('i.mc.key.b' + c.b, c.b);
    case 'hold': return h('i.mc.key.hold.b' + c.b, { title: 'Hold' }, c.b);
    case 'pair': return h('i.mc.pill.pair', 'Any 2');
    case 'any': return h('i.mc.pill.any', h('b.bL', 'L'), h('b.bM', 'M'), h('b.bH', 'H'));
    case 'air': return h('i.mc.pill.air', 'Air');
    case 'or': return h('i.mc.or', 'or');
    default: return null;
  }
}

const minus = (n) => (n > 0 ? '+' + n : n < 0 ? '\u2212' + -n : '0');

export function createMoveList(ui) {
  const sil = h('div.ml-sil');
  const name = h('h2.ml-name');
  const sub = h('div.ml-sub');
  const tabs = h('div.ml-tabs');
  const nav = h('nav.ml-nav');
  const list = h('div.ml-list');
  const status = h('div.ml-status');
  const el = h('section',
    h('div.ml-side', sil, h('div.ml-who', h('div.ml-kicker', 'Move list'), name, sub), tabs, nav),
    h('div.ml-main', status, list),
    h('div.hints', hint('move', 'Scroll'), h('span.hint.ml-hint-lr', h('kbd', '\u2190 \u2192'), ' Fighter'), hint('back', 'Back')));

  const owner = [];          // owner[k]: which player fighter k belongs to
  let fighters = [], side = 0, rows = [], focus = 0, token = 0, showFrames = false, args = {};
  const secLinks = [];

  function setFighter(i) {
    side = Math.max(0, Math.min(fighters.length - 1, i));
    const id = fighters[side];
    const f = ui.roster.find((x) => x.id === id) || { id, name: id, look: null };
    name.textContent = f.name || id;
    sub.textContent = f.realName || '';
    sil.innerHTML = f.look ? silhouette(f, { cls: 'big' }) : '';
    el.style.setProperty('--c1', f.look ? f.look.c[0] : '#555');
    el.style.setProperty('--c2', f.look ? f.look.c[1] : '#999');
    tabs.innerHTML = '';
    if (fighters.length > 1) {
      fighters.forEach((fid, k) => {
        const ff = ui.roster.find((x) => x.id === fid);
        tabs.appendChild(h('button.ml-tab' + (k === side ? '.on' : ''), { type: 'button', onclick: () => { ui.sound('move'); setFighter(k); } },
          h('span.ml-tab-p', owner[k] === 1 ? 'Player 2' : 'Player 1'), (ff && ff.name) || fid));
      });
    }
    list.innerHTML = ''; nav.innerHTML = ''; rows = []; secLinks.length = 0;
    status.textContent = 'Reading the move list…';
    status.className = 'ml-status show';
    const my = ++token;
    ui.fighterData(id).then((json) => { if (my === token) render(json); }, () => {
      if (my !== token) return;
      status.textContent = (f.name || id) + (f.selectable === false ? ' is coming in a later build, so there is no move list yet.' : ' has no move list file yet.');
      status.className = 'ml-status show warn';
    });
  }

  function render(json) {
    const sections = moveList(json, ui.ctx && ui.ctx.rules);
    status.className = 'ml-status';
    const f = ui.roster.find((x) => x.id === fighters[side]);
    sub.textContent = (f && f.realName ? f.realName + ' · ' : '') + countMoves(sections) + ' moves';
    for (const s of sections) {
      const head = h('div.ml-sec', { id: 'ml-' + s.id }, h('h3', s.title), s.blurb ? h('p.ml-blurb', s.blurb) : null);
      list.appendChild(head);
      const link = h('button.ml-link', { type: 'button', onclick: () => { const r = rows.findIndex((x) => x.sec === s.id); if (r >= 0) setFocus(r, true); } }, s.title.replace(/^Trait: /, 'Trait · '));
      nav.appendChild(link);
      secLinks.push([s.id, link]);
      for (const e of s.entries) {
        const row = rowEl(e, s.id);
        list.appendChild(row);
        const k = rows.length;
        rows.push({ el: row, sec: s.id });
        row.addEventListener('pointerenter', () => setFocus(k, false));
      }
    }
    setFocus(0, false);
    list.scrollTop = 0;
  }

  function rowEl(e, sec) {
    const meta = [];
    if (e.from && sec !== 'basics' && sec !== 'specials') meta.push(e.from);
    if (e.costText) meta.push(e.costText);
    const frames = [];
    if (e.startup != null) frames.push(h('span.ml-f', h('b', String(e.startup)), ' startup'));
    if (e.onBlock != null) frames.push(h('span.ml-f' + (e.onBlock >= 0 ? '.plus' : e.onBlock <= -6 ? '.unsafe' : ''), h('b', minus(e.onBlock)), ' on block'));
    const row = h('div.ml-row.k-' + e.kind,
      h('div.ml-l', h('div.ml-mv', e.name), meta.length ? h('div.ml-meta', meta.join(' · ')) : null,
        e.tags.length ? h('div.ml-tags', e.tags.map((t) => h('span', t))) : null),
      h('div.ml-r',
        h('div.ml-in', h('span.ml-chips', e.chips.map(chipEl)), h('code.ml-num', e.input)),
        h('div.ml-words', e.words),
        frames.length ? h('div.ml-frames', frames) : null,
        e.follow.length ? h('div.ml-follow', 'Then ', e.follow.map((f, i) => h('span', (i ? (f.depth > e.follow[i - 1].depth ? ', then ' : ', or ') : '') + f.words.replace(/^./, (c) => c.toLowerCase()) + ': ', h('b', f.name)))) : null,
        e.oath ? h('div.ml-oath', h('span.ml-oath-k', 'Oath version'), h('span.ml-chips', e.oath.chips.map(chipEl)), h('span.ml-oath-w', e.oath.words + ' · ' + e.oath.costText)) : null));
    return row;
  }

  function setFocus(k, scroll) {
    if (!rows.length) return;
    k = Math.max(0, Math.min(rows.length - 1, k));
    if (rows[focus]) rows[focus].el.classList.remove('focus');
    focus = k;
    rows[k].el.classList.add('focus');
    if (scroll) rows[k].el.scrollIntoView({ block: 'nearest' });
    for (const [id, link] of secLinks) link.classList.toggle('on', id === rows[k].sec);
  }

  function close() {
    ui.sound('back');
    if (!ui.back()) ui.show(args.overGame ? 'pause' : 'menu');
  }

  return {
    el,
    enter(a) {
      args = a;
      if (a.keepStack && fighters.length) return;
      const ids = a.fighters || ui.fightIds || (ui.lastStart && ui.lastStart.fighters) || [ui.roster.find((f) => f.selectable)?.id || ui.roster[0].id];
      // 1v1 [a, b] or tag [[a1, a2], [b1, b2]]: one tab per distinct fighter, Player 1's first
      owner.length = 0;
      fighters = [];
      ids.forEach((x, p) => (Array.isArray(x) ? x : [x]).forEach((id) => { if (id && !fighters.includes(id)) { fighters.push(id); owner.push(p); } }));
      showFrames = a.mode === 'training' || !!a.frames;
      el.classList.toggle('frames', showFrames);
      el.classList.toggle('over-game', !!a.overGame);
      setFighter(a.side || 0);
    },
    leave() {},
    nav(e) {
      if (e.back || e.start) { close(); return; }
      if (e.up) { setFocus(focus - 1, true); ui.sound('tick'); }
      else if (e.down) { setFocus(focus + 1, true); ui.sound('tick'); }
      else if ((e.left || e.right) && fighters.length > 1) { ui.sound('move'); setFighter((side + (e.left ? fighters.length - 1 : 1)) % fighters.length); }
    },
  };
}
