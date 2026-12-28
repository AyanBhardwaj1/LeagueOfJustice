// "Since your last visit", the quiet marks on people with something new, and one small notice at a time while the page is open.
import { store } from './store.js';
import { prefs } from './prefs.js';
import { digest, goodDigest, changes } from './news.js';
import { ageWords } from './work.js';
import { $, el, btn } from './ui.js';
const AWAY = 20*60e3, SHOW = 9000;
// app: status, ids, panels, open(change), awake(): somebody is looking at an office floor or the list, not on the way in; strolling(): the same with nothing else open
export function createNotices(app) {
  const card = $('since'), toast = $('toast'); let base = null, baseAt = null, prev = null, seen = goodDigest(store.get('seen')), fresh = new Set(), items = [], all = false, shown = false, queue = [], now = null, timer = 0, left = 0, from = 0, hidden = 0;
  const v = store.get('visit'); if (v && typeof v === 'object') { base = goodDigest(v.desks); baseAt = typeof v.at === 'string' ? v.at : null; }
  const save = () => { if (prev) store.set('visit', { at: new Date().toISOString(), desks: prev }); };
  const mark = () => { fresh = new Set(app.ids.filter(id => prev?.[id] && changes({ [id]: seen?.[id] }, app.status, [id]).length)); };

  // ---------------- the short list
  function draw() { items = base ? changes(base, app.status, app.ids) : []; if (card.hidden) return; const most = all ? 40 : app.touch ? 4 : 6, head = $('sincehead'), ul = $('sincelist'); head.textContent = baseAt ? `Since your last visit, ${ageWords(baseAt)}` : 'Since your last visit';
    if (!items.length) { ul.replaceChildren(el('li', 'dim', base ? 'Nothing has changed.' : 'This is the first visit on this device, so there is nothing to compare with yet.')); return; }
    const row = c => { const b = btn(null, () => { app.open(c); }, `ch ${c.kind}`); b.append(el('b', '', c.head), c.text ? el('span', '', c.text) : ''); return el('li', '', b); };
    ul.replaceChildren(...items.slice(0, most).map(row), items.length > most ? el('li', '', btn(`Show ${items.length-most} more`, () => { all = true; draw(); ul.children[most]?.querySelector('button')?.focus(); }, 'rest')) : ''); }
  const close = () => { if (card.hidden) return; card.hidden = true; app.panels.shut(card); };
  $('sinceclose').onclick = close;

  // ---------------- one notice at a time
  // In the room a notice looks for a free place, from the top left: it never lies on the menu, the way up, the greeting, the stick, another note or the middle of the picture.
  const AROUND = ['dock', 'skipup', 'since', 'air', 'hint', 'greet', 'stick', 'going', 'prompt', 'look', 'map', 'ride', 'talkbox', 'slip'], GAP = 8;
  const others = () => { const w = innerWidth, h = innerHeight; return [...AROUND.map($).filter(e => e && !e.hidden && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').map(e => e.getBoundingClientRect()).filter(r => r.width && r.height), { left: w/2-70, right: w/2+70, top: h/2-36, bottom: h/2+36 }]; };
  const clear = (q, all) => q.left >= 0 && q.top >= 0 && q.right <= innerWidth && q.bottom <= innerHeight && !all.some(r => q.left < r.right+GAP-1 && q.right > r.left-GAP+1 && q.top < r.bottom+GAP-1 && q.bottom > r.top-GAP+1);
  function place(anew) { if (toast.hidden) return; const b = document.body.classList, free = b.contains('in') && !['paged', 'leaning', 'monfull', 'touring', 'far'].some(c => b.contains(c)), s = toast.style; if (!free) { toast.classList.remove('aloft'); s.translate = s.maxWidth = ''; return; }
    const all = others(); if (!anew && toast.classList.contains('aloft') && (toast.matches(':hover') || clear(toast.getBoundingClientRect(), all))) return;
    toast.classList.add('aloft'); s.translate = s.maxWidth = ''; const o = toast.getBoundingClientRect(), end = innerWidth-o.left, need = Math.min(o.width, 330), up = (k, first) => [first, ...all.map(r => r[k]+GAP)].filter(v => v >= first).sort((x, y) => x-y);
    // in a very low window there may be no such place: then near the middle, but still on nothing else
    for (const some of [all, all.slice(0, -1)]) for (const y of up('bottom', o.top)) for (const x of up('right', o.left)) { const beside = some.filter(r => r.bottom+GAP > y+1 && r.top-GAP < y+o.height-1 && r.right > x), room = Math.min(end, ...beside.map(r => r.left-GAP))-x; if (room < need) continue; s.maxWidth = `${Math.floor(Math.min(560, room))}px`; const q = toast.getBoundingClientRect(); if (clear({ left: x, top: y, right: x+q.width, bottom: y+q.height }, some)) { s.translate = `${x-o.left}px ${y-o.top}px`; return; } }
    s.maxWidth = ''; }
  new MutationObserver(() => place()).observe(document.body, { attributes: true, attributeFilter: ['class'] }); addEventListener('resize', () => place(true)); setInterval(place, 400);
  function gone() { clearTimeout(timer); now = null; toast.classList.remove('on'); toast.hidden = true; if (queue.length) setTimeout(next, 500); }
  function next() { if (now || !queue.length || document.hidden || !app.awake() || (app.touch && !card.hidden)) return; if (queue.length > 3) { const k = queue.length; queue = []; put({ head: `${k} desks have news`, action: ['Show the list', () => app.list()] }); return; } const c = queue.shift(); put({ head: c.head, text: c.text, kind: c.kind, action: ['Go there', () => app.open(c)] }); }
  function put(m) { now = m; toast.hidden = false; toast.className = `on ${m.kind ?? ''}`; $('toasttext').replaceChildren(el('b', '', m.head), m.text ? el('span', '', m.text) : ''); const a = $('toastdo'); a.hidden = !m.action; if (m.action) { a.textContent = m.action[0]; a.onclick = () => { const f = m.action[1]; gone(); f(); }; } place(true); run(m.ms ?? SHOW); }
  const run = ms => { clearTimeout(timer); left = ms; from = performance.now(); timer = setTimeout(gone, ms); }, hold = () => { if (!now) return; clearTimeout(timer); left = Math.max(2500, left-(performance.now()-from)); }, go = () => { if (now) run(left); };
  for (const [n, f] of [['pointerenter', hold], ['pointerleave', go], ['focusin', hold], ['focusout', go]]) toast.addEventListener(n, f);
  $('toastclose').onclick = gone; setInterval(() => { N.greet(); next(); }, 1500);
  setInterval(() => { if (!document.hidden) save(); }, 30000); addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { hidden = Date.now(); save(); return; } if (!hidden || Date.now()-hidden < AWAY || !prev) return;       // came back after a while: that counts as a new visit
    base = prev; baseAt = new Date(hidden).toISOString(); queue = []; setTimeout(() => { draw(); if (items.length && !now) put({ head: `${items.length} ${items.length === 1 ? 'thing has' : 'things have'} changed while you were away`, action: ['Show', () => N.show()] }); }, 3000); });
  const N = {
    take() { const st = app.status; if (!st.settled) return; const d = digest(st, app.ids);
      if (!prev) { if (!seen) { seen = d; store.set('seen', seen); } }
      else if (prefs.all.notices) for (const c of changes(prev, st, app.ids)) if ((c.kind === 'stuck' || c.kind === 'done') && !app.watching(c.id)) { queue = queue.filter(q => q.id !== c.id); queue.push(c); }
      const first = !prev; prev = d; mark(); draw(); if (first && app.inside && !shown) N.greet(); if (!first) next(); if (first) save0(); },
    fresh: id => fresh.has(id), get any() { return fresh.size > 0; }, get items() { return items; }, get toast() { return now; },
    see(id) { if (!prev?.[id]) return; seen = { ...seen, [id]: prev[id] }; store.set('seen', seen); if (fresh.delete(id)) app.marked(); },
    seeAll() { seen = { ...seen, ...prev }; store.set('seen', seen); fresh.clear(); app.marked(); },
    // once somebody stands on an office floor: only when there is something to say
    greet() { if (shown || !prev || document.hidden || !app.strolling()) return; shown = true; draw(); if (items.length && prefs.all.notices) N.show(false); },
    show(asked = true) { shown = true; all = false; card.hidden = false; draw(); app.panels.open(card, { modal: false, close, focus: asked ? undefined : false }); }, close, get open() { return !card.hidden; },
    // our own short answers, such as "Copied"
    tell(head, text = '', action = null, ms = 5000) { if (now?.id) queue.unshift(now); put({ head, text, action, ms }); }, hush() { if (!now) return false; gone(); return true; }, off() { queue = []; if (now?.kind) gone(); },
  };
  // The list compares with the last visit, not with this one, so this visit is written down only once it has been read.
  const save0 = () => setTimeout(save, 4000);
  return N;
}
