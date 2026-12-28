// The floor plan: every desk as a dot, where you stand and which way you look. A tap walks there, or takes the lift to another floor.
import { CAST } from './cast.js';
import { deskOf, pct, known, STATES } from './status.js';
import { STYLES } from './styles.js';
import { $, el, btn, say } from './ui.js';
const W = 24, D = 15, X = x => `${x/W*100}%`, Z = z => `${(z+D)/D*100}%`, STATE = a => !a ? 'free' : ['blocked', 'waiting', 'reviewing', 'done'].includes(a.state) ? a.state : 'working';
const WORDS = [['working', 'Working'], ['blocked', 'Stuck'], ['waiting', 'Waiting'], ['done', 'Done'], ['free', 'Free']];
// app: status, room, panels, floors(): all office floors, go(id), point(x, z), wall()
export function createMap(app) {
  const root = $('map'), plan = $('plan'), bar = el('div', 'levels'), plans = new Map(); let me = null, dots = {}, drawn = '', bars = '', at = null, own = null, last = null; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Floors'); plan.before(bar);
  // each room has a plan of its own; it is read once
  const planOf = room => { let q = plans.get(room); if (!q) { q = { meta: null, bad: false }; plans.set(room, q); fetch(room === 'studio' ? 'assets/office.json' : `assets/floors/${room}/office.json`).then(r => r.ok ? r.json() : null).catch(() => null).then(m => { q.meta = m; q.bad = !m; if (!m) plans.delete(room); draw(); }); } return q; };
  // the floor you are on, until you choose another one
  const here = () => app.room?.S?.floor ?? null, floors = () => app.floors(), shown = () => { const all = floors(); return all.find(f => f.n === (at ?? here()?.n)) ?? all.at(-1); };
  function build(f, meta) { const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), add = (t, o) => { const e = document.createElementNS(ns, t); for (const k in o) e.setAttribute(k, o[k]); s.append(e); return e; }; s.setAttribute('viewBox', `0 0 ${W} ${D}`); s.setAttribute('aria-hidden', 'true');
    add('rect', { x: 0, y: 0, width: W, height: D, class: 'fl' }); add('path', { d: `M0 .06H${W-.06}V${D}`, class: 'win' }); add('path', { d: `M.06 0V${D-.06}H${W}`, class: 'wal' });
    for (const [x0, z0, x1, z1] of meta.collide) { const w = x1-x0, h = z1-z0; if (Math.min(w, h) < .02 || x0 > W-.4) continue; add('rect', { x: x0, y: z0+D, width: w, height: h, rx: Math.abs(w-h) < .06 && w < 1 ? w/2 : .08, class: Math.min(w, h) < .2 && Math.max(w, h) > 3 ? 'gl' : 'fu' }); }
    add('rect', { x: .05, y: D-3.63, width: .22, height: 3.36, class: 'scr' }); const many = floors().length > 1; if (many) add('rect', { x: 1.8, y: D-.34, width: 1.6, height: .3, class: 'scr' });
    me = el('div', 'me', el('i')); me.hidden = true; const wall = btn('Screens', () => app.wall(), 'wallspot'); wall.style.top = Z(-1.95); wall.setAttribute('aria-label', 'The wall of screens');
    dots = {}; const all = Object.entries(f.seats).filter(([slot, id]) => meta.desks[slot] && CAST[id]).map(([slot, id]) => { const [x, , z] = meta.desks[slot].seat, b = btn(null, () => app.go(id), 'dot'); b.style.left = X(x); b.style.top = Z(z); if (x > 18.5) b.classList.add('side'); else if (x > 14.5 && z < -10) b.classList.add('up'); dots[id] = b; return b; });
    plan.replaceChildren(s, wall, ...all, me); if (!$('mapkey').childElementCount) $('mapkey').replaceChildren(...WORDS.map(([k, w]) => el('span', `k-${k}`, el('i'), w))); }
  function levels(f) { const all = floors(), stuck = q => q.ids.some(id => deskOf(app.status, id)?.state === 'blocked'), sig = JSON.stringify([f.n, here()?.n, all.map(q => [q.n, q.name, stuck(q)])]); if (sig === bars) return; bars = sig; const had = bar.contains(document.activeElement); bar.hidden = all.length < 2; root.classList.toggle('tall', all.length > 1);
    bar.replaceChildren(...all.map(q => { const b = btn(String(q.n), () => { at = q.n; draw(); }, stuck(q) ? 'stuckhere' : ''); b.setAttribute('aria-pressed', q === f); b.setAttribute('aria-label', `Floor ${q.n}, ${q.name}${stuck(q) ? ', somebody is stuck' : ''}${q.n === here()?.n ? ', you are here' : ''}`); b.style.setProperty('--c', STYLES[q.style]?.accent ?? 'var(--sun)'); if (q.n === here()?.n) b.classList.add('mine'); return b; })); if (had) bar.querySelector('[aria-pressed=true]')?.focus({ preventScroll: true }); bar.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }
  function draw() { if (root.hidden) return; const f = shown(), note = $('mapnote'); if (!f) { note.textContent = 'There is no floor to show yet.'; return; } levels(f); const q = planOf(f.room ?? 'studio'); if (!q.meta) { note.textContent = q.bad ? 'The floor plan did not load.' : 'Loading the floor plan.'; return; }
    const key = `${f.key}|${f.room}|${JSON.stringify(f.seats)}|${floors().length > 1}`; if (key !== drawn) { drawn = key; build(f, q.meta); }
    for (const id in dots) { const a = deskOf(app.status, id), b = dots[id], k = STATE(a), n = app.fresh(id), sig = `${k}|${pct(a)}|${n}`; if (b.sig === sig) continue; b.sig = sig; const name = CAST[id].name; b.className = b.className.replace(/ ?k-\w+/g, ''); b.classList.add(`k-${k}`); b.replaceChildren(el('i', n ? 'fresh' : ''), el('span', '', name.split(' ')[0]), say(` ${name.split(' ').slice(1).join(' ')}, ${a ? `${(STATES[a.state] || 'Working').toLowerCase()}${a.state === 'done' || !known(a) ? '' : `, ${pct(a)} percent`}` : 'free desk'}${n ? ', something new' : ''}`)); }
    const r = app.room, mine = !!r && app.inside && here()?.n === f.n, many = floors().length > 1; own = mine ? f.n : null; me.hidden = !mine; root.classList.toggle('noroom', !r || !mine); if (mine && last) put(last);
    note.textContent = `${many ? `Floor ${f.n}, ${f.name}. ` : ''}${!r ? 'Tap a desk to see their page.' : mine ? 'Tap a desk or the floor to walk there.' : 'Tap a desk to take the lift there.'}`; }
  const put = p => { me.style.left = X(p.p[0]); me.style.top = Z(p.p[2]); me.style.transform = `rotate(${Math.atan2(Math.sin(p.yaw), -Math.cos(p.yaw))}rad)`; };
  plan.addEventListener('click', e => { if (e.target.closest('button') || own === null) return; const b = plan.getBoundingClientRect(); app.point((e.clientX-b.left)/b.width*W, (e.clientY-b.top)/b.height*D-D); });
  const close = () => { if (root.hidden) return; root.hidden = true; app.panels.shut(root); app.dock(); };
  $('mapclose').onclick = close;
  return { draw, close, get open() { return !root.hidden; }, toggle() { root.hidden ? this.show() : close(); }, show() { at = null; root.hidden = false; app.room?.unlock?.(); app.panels.open(root, { modal: false, close, focus: root }); draw(); app.dock(); },
    // you changed floors: the plan follows
    floor() { at = null; draw(); },
    here(p) { last = p; if (root.hidden || !me) return; const n = here()?.n; if (n !== this.was) { this.was = n; at = null; draw(); } if (!me.hidden) put(p); } };
}
