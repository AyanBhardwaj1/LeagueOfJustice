// League of Justice UI: story chapter menu. Lists the chapters from ctx.storyChapters() with who you
// play, the city, the length and where you left off; Enter starts (or continues) a chapter through
// ctx.storyStart(n, { resume }). Scenes then play through the 'ending' screen and fights through the
// usual VS and fight screens (src/modes/story.js).
//
//   ui.show('story', { push: true })
// Owner: ui.

import { h } from '../dom.js';
import { createMenu } from '../menu.js';
import { silhouette } from '../silhouette.js';
import { CPU_LEVELS } from '../catalog.js';
import { hint } from './mainmenu.js';

export function createStory(ui) {
  const ctx = ui.ctx;
  const listWrap = h('div.sy-list');
  const figure = h('div.sy-figure');
  const dTag = h('div.sy-tag');
  const dTitle = h('h2.sy-title');
  const dMeta = h('div.sy-meta');
  const dSummary = h('p.sy-summary');
  const dNote = h('p.sy-note');
  const dState = h('div.sy-state');
  const choice = h('div.sy-choice');
  const detail = h('div.sy-detail', figure, h('div.sy-text', dTag, dTitle, dMeta, dSummary, dNote, dState, choice));
  const status = h('p.sy-status');
  const el = h('section',
    h('header.sy-head', h('h1', 'Story'), h('p.sy-sub', 'Twelve chapters across the nine cities')),
    h('div.sy-body', h('div.sy-left', listWrap, status), detail),
    h('div.hints', hint('move', 'Choose'), hint('ok', 'Play'), hint('back', 'Back')));

  let chapters = [], menu = null, focusCh = null, token = 0, busy = false;
  // the Continue / Start over chooser for a chapter with a save
  let chooser = null, chooserAt = 0;

  const fighter = (id) => ui.roster.find((f) => f.id === id) || null;
  const cityName = (c) => String(c || '').replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase());
  const nameOf = (id) => ui.nameById.get(id) || id;
  const level = () => {
    const v = Number(ui.setting('storyLevel', 3)) | 0;
    return v >= 1 && v <= 6 ? v : 3;
  };

  function stateOf(c) {
    if (!c.unlocked) return { k: 'locked', t: 'Locked' };
    if (c.resume >= 0) return { k: 'resume', t: 'Continue' };
    if (c.done) return { k: 'done', t: 'Done' };
    return { k: 'new', t: 'New' };
  }

  function rowLabel(c) {
    const s = stateOf(c);
    return h('span.sy-row',
      h('span.sy-num', String(c.chapter)),
      h('span.sy-rt', h('b', c.title || 'Chapter ' + c.chapter), h('small', [nameOf(c.playAs), cityName(c.city)].filter(Boolean).join(' \u00b7 '))),
      h('span.sy-chip.' + s.k, s.t));
  }

  function build() {
    listWrap.innerHTML = '';
    const items = chapters.map((c) => ({ label: rowLabel(c), key: 'ch' + c.chapter, ch: c, cls: 'sy-item' + (c.unlocked ? '' : '.locked'), onPick: () => pick(c) }));
    items.push({
      kind: 'choice', label: 'Difficulty', key: 'level', cls: 'sy-level',
      options: CPU_LEVELS.map((l) => [l.n, l.n + ' \u00b7 ' + l.name]),
      get: () => level(), set: (v) => { ui.set('storyLevel', v); detailLevel(); },
    });
    menu = createMenu(items, {
      cls: 'sy-menu', sound: ui.sound,
      onFocus: (it) => { if (it.ch) showDetail(it.ch); else detailLevel(); },
      onBack: () => { ui.back() || ui.show('menu'); },
      start: Math.max(0, chapters.findIndex((c) => c.unlocked && (c.resume >= 0 || !c.done))),
    });
    listWrap.appendChild(menu.el);
    const first = menu.item && menu.item.ch;
    if (first) showDetail(first);
  }

  function showDetail(c) {
    focusCh = c;
    closeChooser();
    const f = fighter(c.playAs);
    figure.innerHTML = f && f.look ? silhouette(f) : '';
    figure.classList.toggle('locked', !c.unlocked);
    dTag.textContent = 'Chapter ' + c.chapter + (c.city ? ' \u00b7 ' + cityName(c.city) : '');
    dTitle.textContent = c.title || '';
    dMeta.textContent = [f ? 'You play ' + f.name : '', c.minutes ? 'about ' + c.minutes + ' minutes' : ''].filter(Boolean).join(' \u00b7 ');
    dSummary.textContent = c.summary || '';
    const miss = c.missing || {};
    const mf = (miss.fighters || []).map(nameOf), ms = (miss.stages || []).length;
    dNote.textContent = mf.length || ms
      ? 'Not built yet: ' + [mf.length ? mf.join(', ') : '', ms ? ms + (ms === 1 ? ' stage' : ' stages') : ''].filter(Boolean).join(' and ') + '. Built fighters and stages stand in, and the fight card says who.'
      : '';
    const s = stateOf(c);
    dState.className = 'sy-state ' + s.k;
    dState.textContent = s.k === 'locked' ? 'Finish the chapter before it to open this one.'
      : s.k === 'resume' ? 'You left off partway. Enter to continue or start over.'
        : s.k === 'done' ? 'Finished. Play it again any time.' : 'Enter to begin.';
  }

  function detailLevel() {
    const l = CPU_LEVELS[level() - 1];
    dState.className = 'sy-state level';
    dState.textContent = l ? 'Story fights: level ' + l.n + ', ' + l.name + '. ' + l.line : '';
  }

  function openChooser(c) {
    chooserAt = 0;
    choice.innerHTML = '';
    const opts = [['Continue', () => begin(c, true)], ['Start over', () => begin(c, false)]];
    chooser = opts.map(([label, fn], k) => {
      const b = h('button.btn.sy-opt', { type: 'button', onclick: () => fn() }, label);
      b.addEventListener('pointerenter', () => { chooserAt = k; paintChooser(); });
      choice.appendChild(b);
      return { b, fn };
    });
    choice.classList.add('show');
    paintChooser();
  }
  function paintChooser() { if (chooser) chooser.forEach((o, k) => o.b.classList.toggle('focus', k === chooserAt)); }
  function closeChooser() { chooser = null; choice.innerHTML = ''; choice.classList.remove('show'); }

  function pick(c) {
    if (busy) return;
    if (!c.unlocked) { ui.sound('deny'); ui.toast('Finish chapter ' + (c.chapter - 1) + ' first.'); return; }
    if (c.resume >= 0) { openChooser(c); return; }
    begin(c, false);
  }

  function begin(c, resume) {
    if (busy) return;
    if (!ctx.storyStart) { ui.toast('Story mode is not in this build.'); return; }
    busy = true;
    ui.sound('start');
    closeChooser();
    status.textContent = 'Opening chapter ' + c.chapter + '\u2026';
    let p;
    try { p = ctx.storyStart(c.chapter, { resume }); } catch (err) { p = Promise.reject(err); }
    Promise.resolve(p).then(() => { busy = false; status.textContent = ''; }, (err) => {
      busy = false;
      status.textContent = '';
      ui.sound('deny');
      ui.toast('The chapter could not start: ' + (err && err.message ? err.message : 'unknown error'), 4200);
      if (ui.screen !== 'story') ui.show('story', {});
    });
  }

  function load() {
    const my = ++token;
    status.textContent = 'Reading the chapters\u2026';
    if (!ctx.storyChapters) { status.textContent = 'Story mode is not in this build.'; return; }
    let p;
    try { p = ctx.storyChapters(); } catch (err) { p = Promise.reject(err); }
    Promise.resolve(p).then((list) => {
      if (my !== token) return;
      chapters = (list || []).slice().sort((a, b) => a.chapter - b.chapter);
      status.textContent = chapters.length ? '' : 'No chapters are written yet.';
      build();
    }, (err) => {
      if (my !== token) return;
      status.textContent = 'The chapters could not be read: ' + (err && err.message ? err.message : 'unknown error');
    });
  }

  return {
    el,
    enter() { busy = false; closeChooser(); load(); },
    leave() { token++; closeChooser(); },
    nav(e) {
      if (chooser) {
        if (e.left || e.up) { chooserAt = 0; paintChooser(); ui.sound('move'); return; }
        if (e.right || e.down) { chooserAt = 1; paintChooser(); ui.sound('move'); return; }
        if (e.ok) { ui.sound('ok'); chooser[chooserAt].fn(); return; }
        if (e.back) { ui.sound('back'); closeChooser(); if (focusCh) showDetail(focusCh); return; }
        return;
      }
      if (menu) { menu.nav(e); return; }
      if (e.back) { ui.sound('back'); ui.back() || ui.show('menu'); }
    },
  };
}
