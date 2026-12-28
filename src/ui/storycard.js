// League of Justice UI: the story fight card. When a story fight starts (show('fight', { mode: 'story',
// story })) it says which chapter and fight this is, the fight's hint, and who stands in for a fighter
// that is not built yet (story.note). Shown for a few seconds over the round intro, then it folds away.
// Not part of the per-frame HUD: it changes only when a fight starts.
// Owner: ui.

import { h } from './dom.js';

export function createStoryCard(parent) {
  const kicker = h('div.sc-k');
  const hintEl = h('div.sc-hint');
  const note = h('div.sc-note');
  const el = h('div.story-card', h('i.sc-edge'), kicker, hintEl, note);
  parent.appendChild(el);
  let timer = 0;

  function show(s) {
    clearTimeout(timer);
    el.classList.remove('show', 'fold');
    if (!s) return;
    const fightNo = typeof s.fight === 'number' ? 'Fight ' + (s.fight + 1) : s.fight ? String(s.fight) : '';
    kicker.textContent = ['Chapter ' + (s.chapter || ''), s.chapterTitle || '', fightNo].filter((x) => x && x !== 'Chapter ').join(' \u00b7 ');
    hintEl.textContent = s.hint || '';
    hintEl.style.display = s.hint ? '' : 'none';
    // the stand-in note: main's plain sentence, else one made from standIns
    let n = s.note || '';
    if (!n && Array.isArray(s.standIns) && s.standIns.length) {
      n = s.standIns.map((x) => (x.name || x.wanted) + ' is not built yet: ' + (x.usedName || x.used) + ' stands in.').join(' ');
    }
    note.textContent = n;
    note.style.display = n ? '' : 'none';
    if (!kicker.textContent && !s.hint && !n) return;
    void el.offsetWidth;
    el.classList.add('show');
    timer = setTimeout(() => el.classList.add('fold'), 8000 + (n ? 2500 : 0));
  }
  function hide() { clearTimeout(timer); el.classList.remove('show', 'fold'); }

  return { el, show, hide };
}
