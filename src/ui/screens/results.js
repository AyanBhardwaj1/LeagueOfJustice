// League of Justice UI: match results with rematch.
//   args: { winner: 0|1|-1, fighters:[idA,idB], names:[..], wins:[a,b], line, mode }
// Owner: ui.

import { h, frag } from '../dom.js';
import { createMenu } from '../menu.js';
import { silhouette } from '../silhouette.js';
import { oathRing } from '../emblem.js';
import { hint } from './mainmenu.js';

export function createResults(ui) {
  const ctx = ui.ctx;
  const sil = h('div.rs-sil'), mate = h('div.rs-mate'), name = h('div.rs-name'), verdict = h('div.rs-verdict'), line = h('blockquote.rs-line');
  const score = h('div.rs-score'), side = h('div.rs-side');
  let args = {};
  const rematch = () => { if (ctx.rematch) ctx.rematch(); else ui.show('fight'); };
  const toMenu = () => { if (ctx.toMenu) ctx.toMenu(); ui.show('menu'); };
  // story: a win goes straight on to the next scene (main); a loss lands here
  const storyItems = [
    { label: 'Try again', onPick: rematch },
    { label: 'Chapter list', hint: 'Your place is kept', onPick: () => { if (ctx.toMenu) ctx.toMenu(); ui.show('story', {}); } },
    { label: 'Main menu', hint: 'Your place is kept', onPick: toMenu },
  ];
  const versusItems = [
    { label: 'Rematch', onPick: rematch },
    { label: 'Change fighters', onPick: () => { if (ctx.toSelect) ctx.toSelect(); ui.show('select', ui.selectArgs(args.mode, args.cpu)); } },
    { label: 'Main menu', onPick: toMenu },
  ];
  // ladder: a win moves up the path, a loss can be retried
  const ladderWon = [
    { label: 'Continue', onPick: () => ui.show('ladder', { result: 'win' }) },
    { label: 'Main menu', hint: 'The ladder waits', onPick: () => { ui.show('ladder', { result: 'win', quiet: true }); toMenu(); } },
  ];
  const ladderLost = [
    { label: 'Try again', onPick: () => { if (ui.ladder) ui.ladder.losses++; rematch(); } },
    { label: 'Back to the ladder', onPick: () => ui.show('ladder', { result: 'lose' }) },
    { label: 'Give up', onPick: () => { ui.ladder = null; toMenu(); } },
  ];
  const menuBox = h('div.rs-menubox');
  let menu = null;
  function setMenu(items) {
    menuBox.innerHTML = '';
    menu = createMenu(items, { cls: 'rs-list', sound: ui.sound });
    menuBox.appendChild(menu.el);
  }

  const el = h('section',
    h('div.rs-ring', frag(oathRing({ glow: true }))),
    mate, sil,
    h('div.rs-text', side, name, verdict, line, score, menuBox),
    h('div.hints', hint('ok', 'Choose')));

  return {
    el,
    enter(a) {
      args = a || {};
      const w = args.winner;
      const raw = args.fighters || [];
      const teams = args.teams || (Array.isArray(raw[0]) ? raw : null);
      const ids = raw.map((x) => (Array.isArray(x) ? x[0] : x));
      const tag = !!teams || args.mode === 'tag';
      const nm = (id) => ui.nameById.get(id) || id;
      const names = teams ? teams.map((t) => t.map(nm).join(' & ')) : args.names || ids.map(nm);
      const f = ui.roster.find((x) => x.id === ids[w]);
      const mateId = teams && (w === 0 || w === 1) ? teams[w].find((x) => x !== ids[w]) : null;
      const m = mateId ? ui.roster.find((x) => x.id === mateId) : null;
      mate.innerHTML = m ? silhouette(m, { cls: 'big' }) : '';
      el.classList.toggle('is-tag', tag);
      el.classList.toggle('draw', w !== 0 && w !== 1);
      el.classList.toggle('p2won', w === 1);
      if (f) { el.style.setProperty('--c1', f.look.c[0]); el.style.setProperty('--c2', f.look.c[1]); }
      sil.innerHTML = f ? silhouette(f, { cls: 'big' }) : '';
      if (w === 0 || w === 1) {
        side.textContent = w === 0 ? 'Player 1 wins' : (args.cpu && args.cpu[1] ? 'The computer wins' : 'Player 2 wins');
        name.textContent = names[w] || '';
        verdict.textContent = tag ? 'keep the oath' : 'keeps the oath';
      } else {
        side.textContent = 'No winner';
        name.textContent = 'Even';
        verdict.textContent = 'Both oaths broken';
      }
      line.textContent = args.line ? '\u201c' + args.line + '\u201d' : '';
      line.style.display = args.line ? '' : 'none';
      const wins = args.wins || [0, 0];
      score.innerHTML = '';
      score.append(h('span.rs-n', names[0] || ''), h('b', String(wins[0])), h('i', '\u2013'), h('b', String(wins[1])), h('span.rs-n', names[1] || ''));
      const ladder = ui.lastStart && ui.lastStart.mode === 'ladder' && ui.ladder;
      if (ladder) {
        const last = w === 0 && !ladder.path.some((p, i) => p.available && i !== ladder.index && !ladder.beaten.includes(i));
        ladderWon[0].label = last ? 'Watch the ending' : 'Continue';
        side.textContent = w === 0 ? 'Ladder · fight ' + (ladder.index + 1) + ' won' : 'Ladder · fight ' + (ladder.index + 1);
      }
      if (args.mode === 'story') {
        const sf = args.story || ui.story || {};
        side.textContent = 'Story' + (sf.chapter ? ' \u00b7 chapter ' + sf.chapter : '') + (sf.chapterTitle ? ' \u00b7 ' + sf.chapterTitle : '');
      }
      setMenu(args.mode === 'story' ? storyItems : ladder ? (w === 0 ? ladderWon : ladderLost) : versusItems);
    },
    leave() {},
    nav(e) { if (menu) menu.nav(e); },
  };
}
