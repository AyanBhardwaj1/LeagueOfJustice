// Find: one box for people, helpers, tasks, files, pictures and checks. Enter goes there.
import { entries, find, KINDS } from './search.js';
import { CAST } from './cast.js';
import { $, el } from './ui.js';
// app: status, org, ids, panels, open({id, open}), actions(): [[label, words, function]]
export function createFinder(app) {
  const root = $('find'), input = $('findbox'), box = $('findlist'), note = $('findnote'); let all = [], hits = [], at = 0;
  function draw() { hits = find(all, input.value); at = Math.min(at, Math.max(0, hits.length-1)); box.replaceChildren(...hits.map((e, i) => { const li = el('li', '', el('i', '', KINDS[e.kind]), el('b', '', e.label), e.sub ? el('span', '', e.sub) : ''); li.id = `hit-${i}`; li.setAttribute('role', 'option'); if (e.open) li.style.setProperty('--c', CAST[e.open.id].color); li.onclick = () => take(i); li.onpointermove = () => { if (at !== i) mark(i, false); }; return li; }));
    note.textContent = hits.length ? '' : `Nothing here matches "${input.value.trim()}".`; note.hidden = !!hits.length; mark(at); }
  function mark(i, scroll = true) { at = i; [...box.children].forEach((li, k) => li.setAttribute('aria-selected', k === i)); const li = box.children[i]; if (li) { input.setAttribute('aria-activedescendant', li.id); if (scroll) li.scrollIntoView({ block: 'nearest' }); } else input.removeAttribute('aria-activedescendant'); }
  function take(i) { const e = hits[i]; if (!e) return; close(); if (e.run) e.run(); else app.open({ id: e.open.id, open: e.open }); }
  const close = () => { if (root.hidden) return; root.hidden = true; input.blur(); app.panels.shut(root); };
  input.oninput = () => { at = 0; draw(); };
  input.onkeydown = e => { const n = hits.length; if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (n) mark((at+(e.key === 'ArrowDown' ? 1 : -1)+n)%n); } else if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); take(at); } };
  $('findclose').onclick = close; root.addEventListener('click', e => { if (e.target === root) close(); });
  return { close, get open() { return !root.hidden; }, show() { if (!root.hidden) { input.select(); return; } all = entries(app.status, app.org, app.ids, app.actions(), id => app.floors().length > 1 ? app.where(id) : null); input.value = ''; at = 0; root.hidden = false; app.panels.open(root, { close, focus: input }); draw(); }, fresh() { if (!root.hidden) { all = entries(app.status, app.org, app.ids, app.actions(), id => app.floors().length > 1 ? app.where(id) : null); draw(); } } };
}
