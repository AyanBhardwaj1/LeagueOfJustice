// League of Justice UI: title screen. Press any button.
// Owner: ui.

import { h, frag } from '../dom.js';
import { oathRing } from '../emblem.js';

export function createTitle(ui) {
  const el = h('section',
    h('div.title-wrap',
      h('div.title-ring', frag(oathRing({ glow: true, core: true }))),
      h('h1.title-logo', h('span.tl-a', 'League'), h('span.tl-of', 'of'), h('span.tl-b', 'Justice')),
      h('p.title-tag', 'Nine cities swore an oath. Someone broke it.'),
      h('div.title-press', h('span.press-line'), h('span.press-text', 'Press any button'), h('span.press-line'))),
    h('div.title-foot', h('span', 'Grey box build'), h('span.dot', '·'), h('span', 'Keyboard, mouse or controller')));

  let armed = false;
  function go() {
    if (!armed) return;
    armed = false;
    ui.sound('ok');
    if (ui.ctx.audio && ui.ctx.audio.resume) ui.ctx.audio.resume();
    ui.show('menu');
  }
  el.addEventListener('pointerdown', go);

  return {
    el,
    enter() { armed = false; setTimeout(() => { armed = true; }, 250); },
    leave() {},
    nav(e) { if (e && (e.any || e.ok || e.start || e.back || e.up || e.down || e.left || e.right)) go(); },
  };
}
