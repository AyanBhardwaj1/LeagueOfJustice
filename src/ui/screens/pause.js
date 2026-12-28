// League of Justice UI: pause menu, with the training settings page in training mode.
// Owner: ui.

import { h } from '../dom.js';
import { createMenu } from '../menu.js';
import { hint } from './mainmenu.js';

const STANCES = [['stand', 'Stands'], ['crouch', 'Crouches'], ['jump', 'Jumps'], ['cpu', 'Computer']];
const GUARDS = [['none', 'Never'], ['all', 'Everything'], ['after-first', 'After the first hit'], ['random', 'At random']];
const LEVELS = [[1, '1 · Learning'], [2, '2 · Easy'], [3, '3 · Steady'], [4, '4 · Sharp'], [5, '5 · Hard'], [6, '6 · Relentless']];
const SLOTS = [[1, 'Slot 1'], [2, 'Slot 2'], [3, 'Slot 3']];
const LAYOUTS = [['center', 'Middle of the stage'], ['left', 'Left corner'], ['right', 'Right corner']];

export function createPause(ui) {
  const ctx = ui.ctx;
  // training state the UI remembers (main is told through ctx.trainingOption)
  const tr = {
    dummyStance: 'stand', cpuLevel: 3, dummyGuard: 'none', infiniteHealth: true, infiniteMeter: false,
    counterHitAll: false, showBoxes: false, slot: 1, layout: 'center',
  };
  function opt(k, v) { tr[k] = v; if (ctx.trainingOption) ctx.trainingOption(k, v); }
  function fromInfo() {
    const info = ctx.trainingInfo || null;
    if (!info) return;
    if (info.dummy) tr.dummyStance = info.dummy;
    if (info.cpuLevel) tr.cpuLevel = info.cpuLevel;
    const o = info.options;
    if (o) for (const k of ['dummyGuard', 'infiniteHealth', 'infiniteMeter', 'counterHitAll', 'showBoxes']) if (k in o) tr[k] = o[k];
  }

  const title = h('h2.pz-title', 'Paused');
  const sub = h('p.pz-sub');
  const body = h('div.pz-body');
  const el = h('section', h('div.pz-panel', title, sub, body), h('div.hints', hint('ok', 'Choose'), hint('back', 'Back')));

  let mode = 'versus', page = 'main', menu = null;

  const resume = () => { ui.sound('resume'); if (ctx.resume) ctx.resume(); ui.show('fight'); };

  function mainItems() {
    const items = [{ label: 'Resume', onPick: resume }];
    if (mode === 'training') {
      items.push({ label: 'Training settings', hint: 'Dummy, recording, boxes', onPick: () => open('training') });
      items.push({ label: 'Reset positions', hint: 'Middle of the stage', onPick: () => { if (ctx.trainingReset) ctx.trainingReset(tr.layout); resume(); } });
    }
    const lesson = ui.lesson;
    const ladder = ui.lastStart && ui.lastStart.mode === 'ladder' && ui.ladder;
    if (lesson) {
      items.push({ label: 'Restart this step', onPick: () => { const r = ui.lessonRun; if (r) r.goto(Math.max(0, r.index)); resume(); } });
      items.push({ label: 'Restart the lesson', onPick: () => { const r = ui.lessonRun; if (r) r.restart(); resume(); } });
    }
    items.push({ label: 'Move list', hint: mode === 'training' ? 'With frame data' : '', onPick: () => ui.show('moves', { push: true, overGame: true, mode, fighters: ui.fightIds || (ui.lastStart && ui.lastStart.fighters) }) });
    items.push({ label: 'Settings', onPick: () => ui.show('settings', { push: true, overGame: true }) });
    if (mode !== 'training') items.push({ label: 'Restart match', onPick: () => { if (ctx.rematch) ctx.rematch(); else ui.show('fight'); } });
    if (lesson) items.push({ label: 'Lesson list', onPick: () => { if (ctx.toMenu) ctx.toMenu(); ui.show('lessons'); } });
    else if (ladder) items.push({ label: 'Back to the ladder', hint: 'This fight counts as a loss', onPick: () => { if (ctx.toMenu) ctx.toMenu(); ui.show('ladder', { result: 'lose' }); } });
    else if (mode === 'story') items.push({ label: 'Chapter list', hint: 'Your place is kept', onPick: () => { if (ctx.toMenu) ctx.toMenu(); ui.show('story', {}); } });
    else items.push({ label: 'Change fighters', onPick: () => { if (ctx.toSelect) ctx.toSelect(); ui.show('select', ui.selectArgs(mode)); } });
    items.push({ label: 'Main menu', onPick: () => { if (ctx.toMenu) ctx.toMenu(); ui.show('menu'); } });
    return items;
  }

  function trainingItems() {
    return [
      { kind: 'header', label: 'Dummy' },
      { kind: 'choice', label: 'Dummy', options: STANCES, get: () => tr.dummyStance, set: (v) => { opt('dummyStance', v); menu.refresh(); } },
      { kind: 'choice', label: 'Computer level', options: LEVELS, get: () => tr.cpuLevel, set: (v) => opt('cpuLevel', v), disabled: () => tr.dummyStance !== 'cpu' },
      { kind: 'choice', label: 'Guards', options: GUARDS, get: () => tr.dummyGuard, set: (v) => opt('dummyGuard', v) },
      { kind: 'header', label: 'Record the dummy' },
      { kind: 'choice', label: 'Slot', options: SLOTS, get: () => tr.slot, set: (v) => { tr.slot = v; } },
      { label: 'Record', hint: 'You control the dummy until you stop', onPick: () => { if (ctx.record) ctx.record(tr.slot); resume(); } },
      { label: 'Play back', hint: 'The dummy repeats the slot', onPick: () => { if (ctx.playback) ctx.playback(tr.slot); resume(); } },
      { label: 'Stop recording or playback', onPick: () => { if (ctx.stopRecording) ctx.stopRecording(); menu.refresh(); } },
      { kind: 'header', label: 'Rules' },
      { kind: 'toggle', label: 'Infinite health', get: () => tr.infiniteHealth, set: (v) => opt('infiniteHealth', v) },
      { kind: 'toggle', label: 'Infinite meter', get: () => tr.infiniteMeter, set: (v) => opt('infiniteMeter', v) },
      { kind: 'toggle', label: 'Every hit counters', get: () => tr.counterHitAll, set: (v) => opt('counterHitAll', v) },
      { kind: 'header', label: 'Show' },
      { kind: 'toggle', label: 'Hit and hurt boxes', get: () => tr.showBoxes, set: (v) => opt('showBoxes', v) },
      { kind: 'toggle', label: 'Frame data', get: () => !!ui.setting('frameData', true), set: (v) => ui.set('frameData', v) },
      { kind: 'toggle', label: 'Input display', get: () => !!ui.setting('inputDisplay', true), set: (v) => ui.set('inputDisplay', v) },
      { kind: 'header', label: 'Moves' },
      { label: 'Move list', hint: 'Inputs and frame data', onPick: () => ui.show('moves', { push: true, overGame: true, mode: 'training', fighters: ui.fightIds || (ui.lastStart && ui.lastStart.fighters) }) },
      { kind: 'header', label: 'Reset' },
      { kind: 'choice', label: 'Reset to', options: LAYOUTS, get: () => tr.layout, set: (v) => { tr.layout = v; } },
      { label: 'Reset positions now', onPick: () => { if (ctx.trainingReset) ctx.trainingReset(tr.layout); resume(); } },
    ];
  }

  function open(p) {
    page = p;
    body.innerHTML = '';
    if (p === 'training') {
      title.textContent = 'Training settings';
      sub.textContent = 'Changes apply at once.';
      menu = createMenu(trainingItems(), { cls: 'pz-list tall', sound: ui.sound, onBack: () => open('main') });
    } else {
      title.textContent = 'Paused';
      sub.textContent = ui.lesson ? 'Lesson · ' + ui.lesson.title : ui.lastStart && ui.lastStart.mode === 'ladder' && ui.ladder ? 'Ladder · fight ' + (ui.ladder.index + 1) : mode === 'training' ? 'Training' : '';
      menu = createMenu(mainItems(), { cls: 'pz-list', sound: ui.sound, onBack: resume });
    }
    body.appendChild(menu.el);
    el.classList.toggle('wide', p === 'training');
  }

  return {
    el,
    enter(a) {
      if (!a.keepStack) { mode = a.mode || mode; fromInfo(); open(a.page || 'main'); ui.sound('pause'); }
      else if (menu) menu.refresh();
    },
    leave() {},
    nav(e) { if (e.start && page === 'main') { resume(); return; } menu && menu.nav(e); },
    training: tr,
  };
}
