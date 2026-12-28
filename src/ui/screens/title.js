// League of Justice UI: title screen. Press any button to go to the main menu, or go down to
// Quick fight (a random fighter each, a random stage, the computer at level 3).
// Owner: ui.

import { h, frag } from '../dom.js';
import { oathRing } from '../emblem.js';

export function createTitle(ui) {
  const press = h('div.title-press.focus', h('span.press-line'), h('span.press-text', 'Press any button'), h('span.press-line'));
  const quick = h('button.title-quick', { type: 'button' }, h('span.tq-k', 'Quick fight'), h('span.tq-sub', 'Random fighters, random stage'));
  const el = h('section',
    h('div.title-wrap',
      h('div.title-ring', frag(oathRing({ glow: true, core: true }))),
      h('h1.title-logo', h('span.tl-a', 'League'), h('span.tl-of', 'of'), h('span.tl-b', 'Justice')),
      h('p.title-tag', 'Nine cities swore an oath. Someone broke it.'),
      press, quick),
    h('div.title-foot', h('span', 'Grey box build'), h('span.dot', '\u00b7'), h('span', 'Keyboard, mouse or controller'), h('span.dot', '\u00b7'), h('span', 'Down for Quick fight')));

  let armed = false, at = 0;
  function paint() { press.classList.toggle('focus', at === 0); quick.classList.toggle('focus', at === 1); }
  function wake() { if (ui.ctx.audio && ui.ctx.audio.resume) ui.ctx.audio.resume(); }
  function go() {
    if (!armed) return;
    armed = false;
    wake();
    if (at === 1) { ui.quickFight(); return; }
    ui.sound('ok');
    ui.show('menu');
  }
  el.addEventListener('pointerdown', (e) => { if (quick.contains(e.target)) return; at = 0; paint(); go(); });
  quick.addEventListener('pointerenter', () => { if (at !== 1) { at = 1; paint(); } });
  quick.addEventListener('click', (e) => { e.stopPropagation(); at = 1; paint(); go(); });

  return {
    el,
    enter() { armed = false; at = 0; paint(); setTimeout(() => { armed = true; }, 250); },
    leave() {},
    nav(e) {
      if (!e) return;
      if (e.down || e.right) { if (at !== 1) { at = 1; paint(); ui.sound('move'); } return; }
      if (e.up || e.left) { if (at !== 0) { at = 0; paint(); ui.sound('move'); } return; }
      if (e.back) { at = 0; paint(); }
      if (e.any || e.ok || e.start || e.back) go();
    },
  };
}
