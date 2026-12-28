// A picture you can come closer to: pinch, double tap, wheel, plus and minus, and drag to move it about.
import { clamp } from '../engine/math.js';
const MOST = 8;
export function zoomable(stage, img, at, { tap, changed }) {       // at: {k, x, y}, kept by the caller so that a redraw does not lose the place
  const fingers = new Map(); let pinch = null, drag = null, last = 0, wait = 0;
  const box = () => stage.getBoundingClientRect(), size = () => { const b = box(), a = (img.naturalWidth || 16)/(img.naturalHeight || 9), w = Math.min(b.width, b.height*a); return { b, w, h: w/a }; };
  const show = () => { const { b, w, h } = size(), mx = Math.max(0, (w*at.k-b.width)/2), my = Math.max(0, (h*at.k-b.height)/2); at.x = clamp(at.x, -mx, mx); at.y = clamp(at.y, -my, my); img.style.transform = at.k > 1 ? `translate(${at.x}px,${at.y}px) scale(${at.k})` : ''; stage.classList.toggle('near', at.k > 1); changed?.(at.k); };
  // px, py: a point on the page that stays where it is
  const to = (k, px, py) => { const { b } = size(), cx = px-b.left-b.width/2, cy = py-b.top-b.height/2, q = clamp(k, 1, MOST), f = q/at.k; at.x = cx-(cx-at.x)*f; at.y = cy-(cy-at.y)*f; at.k = q; if (q === 1) at.x = at.y = 0; show(); };
  const middle = () => { const [a, b] = [...fingers.values()]; return { x: (a.x+b.x)/2, y: (a.y+b.y)/2, d: Math.hypot(a.x-b.x, a.y-b.y) || 1 }; };
  stage.addEventListener('pointerdown', e => { if (e.button || e.target.closest('button')) return; fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { stage.setPointerCapture(e.pointerId); } catch {} if (fingers.size === 2) { pinch = middle(); drag = null; } else if (fingers.size === 1) drag = { x: e.clientX, y: e.clientY, far: 0, t: performance.now() }; });
  stage.addEventListener('pointermove', e => { const f = fingers.get(e.pointerId); if (!f) return; const dx = e.clientX-f.x, dy = e.clientY-f.y; f.x = e.clientX; f.y = e.clientY; if (pinch && fingers.size === 2) { const m = middle(); at.x += m.x-pinch.x; at.y += m.y-pinch.y; to(at.k*m.d/pinch.d, m.x, m.y); pinch = m; } else if (drag) { drag.far += Math.abs(dx)+Math.abs(dy); if (at.k > 1) { at.x += dx; at.y += dy; show(); } } });
  const up = (e, real) => { if (!fingers.delete(e.pointerId)) return; const d = drag; drag = null; if (pinch) { pinch = null; if (at.k < 1.06) to(1, e.clientX, e.clientY); last = 0; return; } if (!real || !d || d.far > 12 || performance.now()-d.t > 450) return;
    const now = performance.now(); if (now-last < 320) { last = 0; clearTimeout(wait); to(at.k > 1 ? 1 : 2.6, e.clientX, e.clientY); } else { last = now; clearTimeout(wait); if (at.k === 1) wait = setTimeout(() => stage.isConnected && tap?.(), 330); } };       // one tap: the next picture, two: closer or back
  stage.addEventListener('pointerup', e => up(e, true)); stage.addEventListener('pointercancel', e => up(e, false));
  stage.addEventListener('wheel', e => { e.preventDefault(); to(at.k*Math.exp(-e.deltaY*(e.deltaMode ? .05 : .0022)), e.clientX, e.clientY); }, { passive: false });
  img.addEventListener('load', show, { once: true }); if (img.complete && at.k > 1) requestAnimationFrame(show);
  return { by(f) { const b = box(); to(at.k*f, b.left+b.width/2, b.top+b.height/2); }, fit() { const b = box(); to(1, b.left, b.top); }, move(x, y) { at.x += x; at.y += y; show(); }, get k() { return at.k; } };
}
