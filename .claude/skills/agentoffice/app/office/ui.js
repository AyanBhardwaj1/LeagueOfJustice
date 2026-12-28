// Small helpers for the page around the picture.
export const $ = id => document.getElementById(id);
export const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.flat().filter(k => k !== null && k !== undefined && k !== false && k !== '')); return e; };
export const btn = (text, on, cls = '') => { const b = el('button', cls, text); b.type = 'button'; b.onclick = on; return b; };
export const say = text => el('span', 'sr', text);       // for screen readers only
const P = { people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14.4c2.1.8 3.5 2.8 3.5 5.6', screens: 'M3 5h18v11H3zM9 20h6M12 16v4', map: 'M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20zM9 4v13.5M15 6.5V20', find: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM15.5 15.5 21 21', mail: 'M3 5.5h18v13H3zM3.5 6l8.5 7 8.5-7', more: 'M4 7h16M4 12h16M4 17h16' };
export function icon(name) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', P[name]); s.append(p); return s; }
// A sideways swipe with one finger. skip(target) lets things that scroll sideways themselves keep it.
export function swipe(root, { on, skip = () => false, move }) {
  let q = null; const end = () => { q = null; move?.(0); };
  root.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') return; if (q) { end(); return; } if (!skip(e.target)) q = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() }; });
  root.addEventListener('pointermove', e => { if (q?.id !== e.pointerId) return; const dx = e.clientX-q.x, dy = e.clientY-q.y; if (Math.abs(dy) > 24 && Math.abs(dy) > Math.abs(dx)) end(); else if (Math.abs(dx) > 12) move?.(dx); });
  root.addEventListener('pointerup', e => { if (q?.id !== e.pointerId) return; const dx = e.clientX-q.x, dy = e.clientY-q.y, quick = performance.now()-q.t < 700; end(); if (quick && Math.abs(dx) > 56 && Math.abs(dx) > 1.7*Math.abs(dy)) on(dx < 0 ? 1 : -1); });
  root.addEventListener('pointercancel', e => { if (q?.id === e.pointerId) end(); });
}
