// Fingers and mouse on the picture: a stick where the left thumb lands, looking around by dragging anywhere else, and a short tap that means "there".
import { clamp } from '../engine/math.js';
const R = 50;
export function createHands({ canvas, stick: box, signal, down, turn, tap, active }) {
  const S = { x: 0, y: 0, hurry: false, id: null }, knob = box.firstElementChild; let look = null, q = null;
  const place = (x, y) => { box.style.left = `${x}px`; box.style.top = `${y}px`; };
  const letGo = () => { S.id = null; S.x = S.y = 0; S.hurry = false; q = null; box.classList.remove('held', 'fast'); box.style.left = box.style.top = ''; knob.style.transform = ''; };
  const on = (n, f) => canvas.addEventListener(n, f, { signal });
  on('pointerdown', e => { if (down(e)) return; const w = canvas.clientWidth, h = canvas.clientHeight; e.preventDefault();
    if (e.pointerType === 'touch' && S.id === null && e.clientX < w*.45 && e.clientY > h*.34) { S.id = e.pointerId; q = { x: e.clientX, y: e.clientY, far: 0, t: performance.now() }; box.classList.add('held'); place(q.x, q.y); }
    else if (!look) look = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0, t: performance.now(), touch: e.pointerType === 'touch' }; else return;
    try { canvas.setPointerCapture(e.pointerId); } catch {} });
  on('pointermove', e => {
    if (e.pointerId === S.id) { let dx = e.clientX-q.x, dy = e.clientY-q.y, d = Math.hypot(dx, dy); q.far = Math.max(q.far, d); if (d > R*1.7) { const k = (d-R*1.7)/d; q.x += dx*k; q.y += dy*k; place(q.x, q.y); dx = e.clientX-q.x; dy = e.clientY-q.y; d = R*1.7; }       // the ring follows a thumb that wanders off
      const k = d > 1 ? Math.min(1, d/R)/d : 0, l = d*k, live = q.far > 9 ? clamp((l-.14)/.86)/Math.max(l, .01) : 0; S.x = dx*k*live; S.y = -dy*k*live; S.hurry = d > R*1.35; box.classList.toggle('fast', S.hurry); knob.style.transform = `translate(${dx*k*R*.8}px,${dy*k*R*.8}px)`; }
    else if (look?.id === e.pointerId) { const dx = e.clientX-look.x, dy = e.clientY-look.y; look.far += Math.abs(dx)+Math.abs(dy); look.x = e.clientX; look.y = e.clientY; if (look.far > (look.touch ? 8 : 5)) turn(dx, dy, look.touch); } });
  const up = (e, still) => { const now = performance.now(); if (e.pointerId === S.id) { const short = q.far < 10 && now-q.t < 320; letGo(); if (still && short) tap(e); } else if (look?.id === e.pointerId) { const short = look.far < (look.touch ? 12 : 8) && (!look.touch || now-look.t < 500); look = null; if (still && short) tap(e); } };
  on('pointerup', e => up(e, true)); on('pointercancel', e => up(e, false)); on('lostpointercapture', e => up(e, false)); on('contextmenu', e => { if (active()) e.preventDefault(); });
  return Object.assign(S, { letGo() { letGo(); look = null; }, get looking() { return !!look && look.far > 8; } });
}
