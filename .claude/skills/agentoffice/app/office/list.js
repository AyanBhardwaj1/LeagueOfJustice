// The plain list: everybody with state, task, progress, blocker, newest picture and last steps. Needs no graphics, so it is there at once.
import { CAST } from './cast.js';
import { deskOf, everyone, pct, known, headline, ago, STATES } from './status.js';
import { liveLine } from './livepage.js';
import { el, btn, say } from './ui.js';
const clock = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); }, URGENT = { blocked: 0, waiting: 2, done: 3 };
const newest = a => [a, ...everyone(a)].flatMap((x, i) => (x.work?.pictures ?? []).map((p, pic) => ({ p, pic, sub: i-1 }))).sort((x, y) => (y.p.at || '').localeCompare(x.p.at || ''))[0] ?? null;
// open(id, where): their full page. walk(id): over to the desk, when there is a room to walk in.
export function createList({ root, ids, pics, open, place = () => '', walk, talk, fresh, canWalk }) {
  let last = '', due = 0, lives = []; let args = null; const box = root.querySelector('.rows');
  // what they do this moment, with its age, kept fresh every second without drawing the list again
  const now = id => { const l = liveLine(); l.id = id; lives.push(l); l.update(args[0], id); return l.node; }; setInterval(() => { if (!root.hidden && args) for (const l of lives) l.update(args[0], l.id); }, 1000);
  function row(id, a, o) { const c = CAST[id], shot = newest(a), g = shot && pics.get(shot.p), done = a.state === 'done', bad = a.state === 'blocked', subs = everyone(a), on = subs.filter(s => s.state !== 'done').length, li = el('li', `row${bad ? ' stuck' : ''}`); li.style.setProperty('--c', c.color); li.dataset.id = id;
    const name = btn(c.name, () => open(id), 'open'); name.setAttribute('aria-describedby', `st-${id}`); const h = el('h3', '', name, fresh(id) ? el('span', 'fresh', say('Something new')) : '');
    const state = el('p', `st${bad ? ' bad' : ''}`, el('b', '', STATES[a.state] || 'Working'), done || !known(a) ? '' : ` ${pct(a)}%`); state.id = `st-${id}`;
    const text = el('div', 'words', el('p', 'job', o.title), el('p', 'task', a.task || 'Getting set up'), bad || a.blocker ? el('p', 'block', a.blocker || 'Has not said what is in the way') : ''), body = el('div', 'inner', text);
    if (g) { const m = el('img'); if (g.url) m.src = g.url; m.alt = shot.p.caption || 'Newest picture, no caption'; m.decoding = 'async'; const b = btn(g.url ? m : el('span', 'dim', g.state === 'loading' ? 'Loading' : 'Did not load'), () => open(id, { tab: 'pictures', sub: shot.sub, pic: shot.pic }), 'shot'); b.setAttribute('aria-label', `Newest picture: ${shot.p.caption || 'no caption'}`); body.append(b); }
    const bar = el('span'); bar.style.width = `${pct(a)}%`; const log = a.log.slice(-2).reverse(), at = place(id), meta = [at && at[0].toUpperCase()+at.slice(1), `Reported ${ago(a.updatedAt)}`, subs.length ? `${subs.length} ${subs.length === 1 ? 'helper' : 'helpers'}${on && on < subs.length ? `, ${on} still working` : ''}` : ''].filter(Boolean).join('. ');
    li.append(el('div', 'top', h, state), known(a) ? el('div', 'prog', bar) : '', body, now(id), log.length ? el('ol', 'steps', log.map(l => el('li', '', el('time', '', clock(l.at)), el('span', '', l.text)))) : '', el('div', 'end', el('span', 'dim', meta), el('div', 'gos', btn(el('span', '', 'Talk', say(` to ${c.name}`)), () => talk(id), 'go talkto'), canWalk(id) ? btn(el('span', '', 'Go there', say(`, to ${c.name}`)), () => walk(id), 'go') : ''))); return li; }
  function draw(st, org, force) {
    const on = ids.map((id, i) => [id, deskOf(st, id), i]), here = on.filter(q => q[1]).sort((a, b) => (URGENT[a[1].state] ?? 1)-(URGENT[b[1].state] ?? 1) || a[2]-b[2]), free = on.filter(q => !q[1]).map(q => q[0]);
    const key = JSON.stringify([here.map(([id, a]) => [id, a, fresh(id), place(id), (s => s && [s.p.key, s.p.at, pics.get(s.p).state])(newest(a))]), free, canWalk(), Math.floor(Date.now()/60000)], (k, v) => k === 'lines' ? undefined : v); if (!force && key === last) return; last = key;
    root.querySelector('.sum').textContent = headline(st); root.querySelector('.note').textContent = st.office?.note || '';
    const was = root.contains(document.activeElement) ? [document.activeElement.closest('[data-id]')?.dataset.id, document.activeElement.className] : null;
    lives = []; box.replaceChildren(...here.map(([id, a]) => row(id, a, org.N[id])), ...(free.length ? [el('li', 'free', el('h3', '', here.length ? 'Free desks' : 'Everyone has a free desk'), el('p', '', free.map(id => CAST[id].name).join(', ')))] : []));
    if (was?.[0]) box.querySelector(`[data-id="${was[0]}"] .${was[1].split(' ')[0]}`)?.focus({ preventScroll: true }); }
  return { draw(st, org, force = false) { args = [st, org]; draw(st, org, force); }, soon() { if (due || !args) return; due = setTimeout(() => { due = 0; if (!root.hidden) draw(...args); }, 60); } };
}
