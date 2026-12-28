// League of Justice UI: the ending scene player. Plays a fighter's ladder ending (or any scene in
// the data/story format) as text: stage directions as narration, lines with the speaker's name and
// a silhouette portrait, and title cards. Any attack button shows the next beat early; Back twice
// skips. Beats time themselves by length (docs/story/format.md).
//
//   ui.show('ending', { fighter: 'meridian', then: 'menu' })        // the ladder ending
//   ui.show('ending', { scene, cast, title, then: 'menu' })         // a data/story scene
// Owner: ui.

import { h } from '../dom.js';
import { silhouette } from '../silhouette.js';
import { speakerFighter, sceneBeats, beatSeconds } from '../story.js';
import { STAGE_LOOK } from '../catalog.js';

const EXTRA = { id: '_extra', height: 176, look: { c: ['#2a2a36', '#6c6c80', '#b8b8c8'], build: 'average', extra: '' } };

export function createEnding(ui) {
  const sky = h('div.en-sky');
  const card = h('div.en-card');
  const act = h('div.en-act');
  const face = h('div.en-face');
  const who = h('div.en-who');
  const line = h('div.en-line');
  const talk = h('div.en-talk', face, h('div.en-say', who, line));
  const bar = h('div.en-bar');
  const skip = h('div.en-skip');
  const el = h('section', sky, h('div.en-band.top'), h('div.en-band.bot'), card, act, talk, bar, skip);

  let beats = [], i = -1, timer = 0, args = {}, cast = null, skipArmed = false, token = 0;
  el.addEventListener('click', () => { if (i >= 0 && i < beats.length) { ui.sound('tick'); show(i + 1); } });
  const sides = new Map();

  function setLook(fid) {
    const f = ui.roster.find((x) => x.id === fid);
    const st = f && STAGE_LOOK[f.stage];
    const g = st ? st.g : ['#07070d', '#15152a', '#c8c8d8'];
    el.style.setProperty('--g0', g[0]); el.style.setProperty('--g1', g[1]); el.style.setProperty('--g2', g[2]);
  }

  function portrait(name, castKey) {
    const fid = (cast && castKey && cast[castKey] && cast[castKey].fighter) || speakerFighter(name, ui.roster, cast, args.fighter || (args.scene && args.scene.playAs));
    const f = fid && ui.roster.find((x) => x.id === fid);
    return silhouette(f && f.look ? f : EXTRA, { portrait: true });
  }

  function show(k) {
    clearTimeout(timer);
    i = k;
    skipArmed = false;
    skip.textContent = 'Enter next · Esc skip';
    if (i >= beats.length) { finish(); return; }
    const b = beats[i];
    for (const n of [card, act, talk]) n.classList.remove('show');
    if (b.card) { card.textContent = b.card; card.classList.add('show'); }
    else if (b.line) {
      who.textContent = b.speaker || '';
      if (b.how) who.appendChild(h('span.en-how', b.how));
      line.textContent = b.line;
      face.innerHTML = portrait(b.speaker, b.castKey);
      // each speaker keeps a side: first one left, the next right
      if (!sides.has(b.speaker)) sides.set(b.speaker, sides.size % 2);
      talk.classList.toggle('right', sides.get(b.speaker) === 1);
      talk.classList.add('show');
      if (b.id && ui.ctx.audio && ui.ctx.audio.say) { try { ui.ctx.audio.say(b.id); } catch (e) { /* no voice yet */ } }
    } else { act.textContent = b.action; act.classList.add('show'); }
    bar.style.setProperty('--p', String((i + 1) / beats.length));
    timer = setTimeout(() => show(i + 1), beatSeconds(b) * 1000 * (ui.setting('largeText', false) ? 1.25 : 1));
  }

  function finish() {
    clearTimeout(timer);
    i = beats.length;
    const then = args.then || 'menu';
    if (typeof then === 'function') then();
    else ui.show(then);
  }

  function start(list, title) {
    beats = [{ card: title }].concat(list);
    sides.clear();
    show(0);
  }

  return {
    el,
    enter(a) {
      args = a;
      clearTimeout(timer);
      const my = ++token;
      for (const n of [card, act, talk]) n.classList.remove('show');
      cast = a.cast || null;
      setLook(a.fighter || (a.scene && a.scene.playAs));
      if (a.scene) { start(sceneBeats(a.scene, cast), a.title || a.scene.title || ''); return; }
      const f = ui.roster.find((x) => x.id === a.fighter) || { name: a.fighter };
      card.textContent = 'Reading the ending…';
      card.classList.add('show');
      ui.endingFor(a.fighter).then((e) => {
        if (my !== token) return;
        if (!e || !e.beats.length) { card.textContent = (f.name || 'This fighter') + ' has no ending written yet.'; timer = setTimeout(finish, 2600); return; }
        start(e.beats, (f.name || '') + (e.title ? ' · ' + e.title : ''));
      }, () => {
        if (my !== token) return;
        card.textContent = 'The ending could not be loaded.';
        timer = setTimeout(finish, 2600);
      });
    },
    leave() { clearTimeout(timer); token++; },
    nav(e) {
      if (e.back || e.start) {
        if (skipArmed) { ui.sound('back'); finish(); return; }
        skipArmed = true;
        skip.textContent = 'Press again to skip the scene';
        return;
      }
      if (e.ok || e.right || e.down) { ui.sound('tick'); show(i + 1); }
    },
  };
}
