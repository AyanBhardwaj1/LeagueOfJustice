// League of Justice UI: main menu. Built modes first; the rest are marked honestly as not built yet.
// Owner: ui.

import { h, frag } from '../dom.js';
import { createMenu } from '../menu.js';
import { oathRing } from '../emblem.js';

const BLURB = {
  friend: 'Two players on one machine. Share a keyboard or bring controllers.',
  cpu: 'You against the computer. Pick its level on the next screen.',
  training: 'Frame data, hit boxes, a dummy you can record, instant reset.',
  story: 'Twelve chapters across the nine cities. Coming in a later build.',
  ladder: 'Climb eight fights to your fighter\u2019s ending. Only the fighters built so far can be fought yet.',
  lessons: 'Learn the basics one step at a time. Combo trials come later.',
  gauntlets: 'Weekly runs with changed rules. Coming in a later build.',
  collection: 'Costumes and colours you earn by playing. Coming in a later build.',
  settings: 'Sound, picture, controls and accessibility.',
};

export function createMainMenu(ui) {
  const blurb = h('p.mm-blurb');
  const items = [
    { label: 'Versus a friend', key: 'friend', onPick: () => ui.show('select', { mode: 'versus', cpu: false, push: true }) },
    { label: 'Versus the computer', key: 'cpu', onPick: () => ui.show('select', { mode: 'versus', cpu: true, push: true }) },
    { label: 'Training', key: 'training', onPick: () => ui.show('select', { mode: 'training', cpu: true, push: true }) },
    { label: 'Ladder', key: 'ladder', onPick: () => ui.show('select', { mode: 'ladder', cpu: true, push: true }) },
    { label: 'Lessons', key: 'lessons', onPick: () => ui.show('lessons', { push: true }) },
    { label: 'Story', key: 'story', soon: true },
    { label: 'Weekly gauntlets', key: 'gauntlets', soon: true },
    { label: 'Collection', key: 'collection', soon: true },
    { label: 'Settings', key: 'settings', cls: 'mm-settings', onPick: () => ui.show('settings', { push: true }) },
  ];
  const menu = createMenu(items, {
    cls: 'mm-list',
    sound: ui.sound,
    onFocus: (it) => { blurb.textContent = BLURB[it.key] || ''; },
    onSoon: (it) => ui.toast(it.label + ' is not built yet. It is on the plan.'),
    onBack: () => ui.show('title'),
  });

  const el = h('section',
    h('div.mm-brand', h('div.mm-ring', frag(oathRing({ core: true }))), h('div.mm-name', h('span', 'League'), h('span.of', 'of'), h('span', 'Justice'))),
    h('div.mm-col', menu.el, blurb),
    h('div.hints', hint('ok', 'Choose'), hint('back', 'Back')));

  return {
    el,
    enter() { menu.refresh(); blurb.textContent = BLURB[menu.item && menu.item.key] || ''; },
    leave() {},
    nav(e) { menu.nav(e); },
  };
}

export function hint(kind, text) {
  const key = kind === 'ok' ? 'Enter' : kind === 'back' ? 'Esc' : kind === 'move' ? '\u2190\u2191\u2193\u2192' : kind;
  const pad = kind === 'ok' ? 'A' : kind === 'back' ? 'B' : '';
  return h('span.hint', h('kbd', key), pad ? h('kbd.pad', pad) : null, h('span', text));
}
