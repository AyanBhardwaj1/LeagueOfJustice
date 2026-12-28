// League of Justice UI: the versus card shown while the match loads. No spinner, no waiting
// screen: it holds the two names and the stage, and steps aside the moment the fight is ready.
// Owner: ui.

import { h, frag } from '../dom.js';
import { oathRing } from '../emblem.js';
import { silhouette } from '../silhouette.js';

export function createVs(ui) {
  // slabs, then figures, then words: the two sides overlap in the middle
  const sides = [0, 1].map((i) => {
    const sil = h('div.vs-sil'), name = h('div.vs-name'), real = h('div.vs-real'), who = h('div.vs-who');
    const el = h('div.vs-side.p' + (i + 1), h('div.vs-slab'), sil);
    const text = h('div.vs-text.p' + (i + 1), who, name, real);
    return { el, sil, name, real, who, text };
  });
  const stageName = h('div.vs-stage'), state = h('div.vs-state');
  const el = h('section', sides[0].el, sides[1].el,
    h('div.vs-mid', h('div.vs-ring', frag(oathRing({ glow: true }))), h('div.vs-word', 'versus')),
    sides[0].text, sides[1].text,
    h('div.vs-foot', stageName, state));

  let token = 0;

  return {
    el,
    enter(a) {
      const my = ++token;
      const ids = a.fighters || [];
      for (let i = 0; i < 2; i++) {
        const f = ui.roster.find((x) => x.id === ids[i]) || ui.roster[i] || {};
        const s = sides[i];
        for (const node of [s.el, s.text]) {
          node.style.setProperty('--c1', f.look ? f.look.c[0] : '#444');
          node.style.setProperty('--c2', f.look ? f.look.c[1] : '#888');
        }
        s.sil.innerHTML = f.look ? silhouette(f, { cls: 'big' }) : '';
        s.name.textContent = f.name || '';
        s.real.textContent = f.realName || '';
        const cpu = a.cpu && a.cpu[i];
        s.who.textContent = i === 0 ? 'Player 1' : a.mode === 'training' ? 'Training dummy' : cpu ? 'Computer · level ' + cpu : 'Player 2';
      }
      const st = ui.stages.find((x) => x.id === a.stage);
      stageName.textContent = st ? st.name + (st.city ? ' · ' + st.city : '') : '';
      state.textContent = 'Getting the fight ready';
      state.className = 'vs-state';
      const p = a.promise;
      if (p && p.then) {
        p.then(() => {
          if (my !== token) return;
          state.textContent = 'Ready';
          if (ui.screen === 'vs') ui.show('fight');   // main also calls show('fight'); either is fine
        }, (err) => {
          if (my !== token) return;
          state.textContent = 'This fight could not load: ' + (err && err.message ? err.message : 'unknown error') + '. Press back to choose again.';
          state.className = 'vs-state bad';
        });
      } else if (!ui.ctx.start) {
        // dev page: no game behind us
        setTimeout(() => { if (my === token && ui.screen === 'vs') ui.show('fight'); }, 1600);
      }
    },
    leave() { token++; },
    nav(e) { if (e.back && /bad/.test(sideState())) { ui.back() || ui.show('menu'); } },
  };
  function sideState() { return state.className; }
}
