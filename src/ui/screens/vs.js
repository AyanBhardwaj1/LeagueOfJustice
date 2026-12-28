// League of Justice UI: the versus card shown while the match loads. No spinner, no waiting
// screen: it holds the two names and the stage, and steps aside the moment the fight is ready.
// Owner: ui.

import { h, frag } from '../dom.js';
import { oathRing } from '../emblem.js';
import { silhouette } from '../silhouette.js';
import { CPU_LEVELS } from '../catalog.js';

export function createVs(ui) {
  // slabs, then figures, then words: the two sides overlap in the middle
  const sides = [0, 1].map((i) => {
    const sil = h('div.vs-sil'), mate = h('div.vs-mate'), name = h('div.vs-name'), real = h('div.vs-real'), who = h('div.vs-who'), with_ = h('div.vs-with');
    const el = h('div.vs-side.p' + (i + 1), h('div.vs-slab'), mate, sil);
    const text = h('div.vs-text.p' + (i + 1), who, name, real, with_);
    return { el, sil, mate, name, real, who, with_, text };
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
      const tag = a.mode === 'tag' || Array.isArray(ids[0]);
      el.classList.toggle('is-tag', tag);
      ui.sound('vs');
      for (let i = 0; i < 2; i++) {
        const team = Array.isArray(ids[i]) ? ids[i] : [ids[i]];
        const f = ui.roster.find((x) => x.id === team[0]) || ui.roster[i] || {};
        const m = team[1] ? ui.roster.find((x) => x.id === team[1]) : null;
        const s = sides[i];
        s.mate.innerHTML = m && m.look ? silhouette(m, { cls: 'big' }) : '';
        s.with_.textContent = m ? 'with ' + m.name : '';
        s.with_.style.display = m ? '' : 'none';
        if (m) s.mate.style.setProperty('--c2', m.look.c[1]);
        for (const node of [s.el, s.text]) {
          node.style.setProperty('--c1', f.look ? f.look.c[0] : '#444');
          node.style.setProperty('--c2', f.look ? f.look.c[1] : '#888');
        }
        s.sil.innerHTML = f.look ? silhouette(f, { cls: 'big' }) : '';
        s.name.textContent = f.name || '';
        s.real.textContent = f.realName || '';
        const cpu = a.cpu && a.cpu[i];
        const L = cpu ? CPU_LEVELS[Math.max(1, Math.min(6, cpu)) - 1] : null;
        s.who.textContent = i === 0 ? (a.cpu && a.cpu[0] ? 'Computer' : 'Player 1') : a.mode === 'training' ? 'Training dummy' : L ? 'Computer \u00b7 level ' + L.n + ' ' + L.name : 'Player 2';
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
          const msg = err && err.message ? err.message : 'unknown error';
          state.textContent = 'This fight could not load: ' + msg + '. Press back to choose again.';
          state.className = 'vs-state bad';
          ui.toast(msg, 4200);
          ui.sound('deny');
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
