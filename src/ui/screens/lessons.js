// League of Justice UI: the lessons screen (list, steps, start) and the lesson bar shown over a
// lesson's training match. Lessons come from ctx.lessons (same format as SAMPLE_LESSONS in
// ../lessons.js); without them the three sample lessons show, marked as samples.
// Owner: ui.

import { h } from '../dom.js';
import { createMenu } from '../menu.js';
import { SAMPLE_LESSONS, createLessonRunner } from '../lessons.js';
import { numStr, buildTables } from '../tables.js';
import { hint } from './mainmenu.js';

function lessonsOf(ctx) {
  const L = ctx && ctx.lessons;
  if (Array.isArray(L) && L.length) return { list: L, sample: false };
  if (L && Array.isArray(L.lessons) && L.lessons.length) return { list: L.lessons, sample: false };
  return { list: SAMPLE_LESSONS, sample: true };
}

const done = new Set();
function loadDone() {
  try { const s = globalThis.localStorage && localStorage.getItem('loj.lessonsDone'); if (s) for (const id of JSON.parse(s)) done.add(id); } catch (e) { /* sandboxed: progress lasts until the page closes */ }
}
function saveDone() {
  try { if (globalThis.localStorage) localStorage.setItem('loj.lessonsDone', JSON.stringify([...done])); } catch (e) { /* ignore */ }
}

export function createLessons(ui) {
  loadDone();
  const ctx = ui.ctx;
  const listBox = h('div.ls-listbox');
  const dTitle = h('h3.ls-title'), dSum = h('p.ls-sum'), dSteps = h('ol.ls-steps'), dWho = h('div.ls-who'), dState = h('div.ls-state');
  const note = h('p.ls-note');
  const el = h('section',
    h('header.ls-head', h('h2', 'Lessons'), h('p', 'Real fighting-game basics, one step at a time. Each lesson runs in training, so nothing can go wrong.')),
    h('div.ls-body', h('div.ls-left', listBox, note), h('div.ls-detail', dState, dTitle, dSum, dWho, h('div.ls-steps-k', 'Steps'), dSteps)),
    h('div.hints', hint('move', 'Choose'), hint('ok', 'Start'), hint('back', 'Back')));

  let menu = null, lessons = [], sample = true, args = {};

  function players(L) {
    const ids = ui.roster.filter((f) => f.selectable).map((f) => f.id);
    const mine = L.fighter || (ui.lastStart && ui.lastStart.fighters && ui.lastStart.fighters[0]) || ids[0];
    const dummy = L.dummy || ids.find((x) => x !== mine) || mine;
    return [mine, dummy];
  }

  function detail(L) {
    if (!L) return;
    dTitle.textContent = L.title;
    dSum.textContent = L.summary || '';
    dSteps.innerHTML = '';
    for (const s of L.steps || []) dSteps.appendChild(h('li', s.text));
    const [a, b] = players(L);
    dWho.textContent = 'As ' + (ui.nameById.get(a) || a) + ', with ' + (ui.nameById.get(b) || b) + ' as the dummy';
    dState.textContent = done.has(L.id) ? 'Done' : (L.group || 'Lesson');
    dState.className = 'ls-state' + (done.has(L.id) ? ' done' : '');
  }

  function start(L) {
    ui.sound('ok');
    const fighters = players(L);
    const stage = (ui.stages.find((s) => s.selectable) || {}).id || '';
    const req = { mode: 'training', fighters, cpu: [0, (L.setup && L.setup.cpuLevel) || 1], stage, lesson: L.id };
    ui.lastStart = req;
    let promise = null;
    try { promise = ctx.start ? ctx.start(req) : null; } catch (err) { promise = Promise.reject(err); }
    if (promise && promise.then) promise.then(() => ui.beginLesson(L), () => {});
    else setTimeout(() => ui.beginLesson(L), 1700);   // dev page: no game behind
    ui.show('vs', { ...req, promise, keepStack: true });
  }

  function build(focusId) {
    ({ list: lessons, sample } = lessonsOf(ctx));
    const items = [];
    let group = null;
    for (const L of lessons) {
      if (L.group !== group) { group = L.group; if (group) items.push({ kind: 'header', label: group }); }
      items.push({ label: L.title, hint: done.has(L.id) ? 'Done' : (L.steps || []).length + ' steps', cls: done.has(L.id) ? 'ls-done' : '', lesson: L, onPick: () => start(L) });
    }
    items.push({ label: 'Combo trials', soon: true, note: 'Not built yet' });
    const at = Math.max(0, items.filter((x) => x.kind !== 'header').findIndex((x) => x.lesson && x.lesson.id === focusId));
    listBox.innerHTML = '';
    menu = createMenu(items, {
      cls: 'ls-list', sound: ui.sound, start: at,
      onFocus: (it) => detail(it.lesson),
      onBack: close,
      onSoon: () => ui.toast('Ten combo trials for each fighter come with the finished fighters.'),
    });
    listBox.appendChild(menu.el);
    const first = items.find((x) => x.lesson && (!focusId || x.lesson.id === focusId)) || items.find((x) => x.lesson);
    detail(first && first.lesson);
    note.textContent = sample ? 'These are sample lessons while the full course is written.' : '';
  }

  function close() {
    ui.sound('back');
    if (args.overGame && ctx.toMenu) { ctx.toMenu(); return; }
    if (!ui.back()) ui.show('menu');
  }

  return {
    el,
    enter(a) {
      args = a;
      if (a.completed) { done.add(a.completed); saveDone(); }
      ({ list: lessons } = lessonsOf(ctx));
      const next = a.completed ? lessons[lessons.findIndex((x) => x.id === a.completed) + 1] : null;
      build(next ? next.id : a.completed);
      if (a.completed) ui.toast(next ? 'Lesson complete. Next: ' + next.title + '.' : 'Lesson complete.');
    },
    leave() {},
    nav(e) { menu && menu.nav(e); },
  };
}

/**
 * The bar over a lesson's fight: lesson title, step k of n, what to do, a tip, progress pips.
 * update() allocates nothing; text changes happen on step changes and progress changes only.
 */
export function createLessonBar(parent, ui) {
  buildTables();
  const kicker = h('div.lb-k');
  const stepNo = document.createTextNode('1'), stepOf = document.createTextNode('1');
  const text = h('div.lb-text'), tip = h('div.lb-tip');
  const pips = h('div.lb-pips');
  const cnt = document.createTextNode('0'), need = document.createTextNode('1');
  const count = h('span.lb-count', cnt, ' / ', need);
  const doneEl = h('div.lb-done', 'Done');
  const el = h('div.lesson-bar', h('div.lb-top', kicker, h('span.lb-step', 'Step ', stepNo, ' of ', stepOf)), text, tip, h('div.lb-prog', pips, count), doneEl);
  parent.appendChild(el);

  let run = null, lesson = null, closing = 0;
  const pipEls = [];

  function onStep(i, s) {
    stepNo.nodeValue = numStr(i + 1);
    text.textContent = s.text;
    tip.textContent = s.tip || '';
    el.classList.remove('ok');
    const n = run ? run.need(i) : 1;
    pips.innerHTML = ''; pipEls.length = 0;
    const few = n <= 8;
    if (few) for (let k = 0; k < n; k++) { const p = h('i'); pips.appendChild(p); pipEls.push(p); }
    pips.classList.toggle('bar', !few);
    pips.style.setProperty('--f', '0');
    count.classList.toggle('show', n > 1);
    need.nodeValue = numStr(n);
    cnt.nodeValue = '0';
    el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
  }
  function onProgress(c, n) {
    cnt.nodeValue = numStr(c);
    if (pipEls.length) for (let k = 0; k < pipEls.length; k++) pipEls[k].classList.toggle('on', k < c);
    else pips.style.setProperty('--f', c >= n ? '1' : c * 4 < n ? '0.25' : c * 2 < n ? '0.5' : '0.75');
    if (c >= n) el.classList.add('ok');
  }
  function onDone() {
    el.classList.add('complete');
    text.textContent = 'Lesson complete';
    tip.textContent = lesson.title;
    const id = lesson.id;
    clearTimeout(closing);
    closing = setTimeout(() => {
      if (!run || run.lesson.id !== id) return;
      if (ui.ctx.pause) ui.ctx.pause();
      ui.endLesson();
      ui.show('lessons', { completed: id, overGame: true });
    }, 1600);
  }

  return {
    el,
    start(L) {
      lesson = L;
      kicker.textContent = 'Lesson · ' + L.title;
      stepOf.nodeValue = numStr((L.steps || []).length);
      el.classList.remove('complete', 'ok');
      el.classList.add('show');
      // the lesson's own training setup first, then step 1
      if (L.setup && ui.ctx.trainingOption) for (const k in L.setup) ui.ctx.trainingOption(k, L.setup[k]);
      run = createLessonRunner(L, { ctx: ui.ctx, onStep, onProgress, onDone });
      run.goto(0);
      return run;
    },
    stop() { clearTimeout(closing); run = null; lesson = null; el.classList.remove('show', 'complete', 'ok'); },
    update(view, events) { if (run) run.update(view, events); },
    get run() { return run; },
    get lesson() { return lesson; },
  };
}
