// The tour: from desk to desk, stopping at every screen for a while. It can be paused, and it waits as soon as you take over.
import { CAST } from './cast.js';
import { deskOf } from './status.js';
import { $ } from './ui.js';
const EACH = 6500;       // a page stays this long
// app: status, ids, tell, visit(id, {done, stopped}), leave(), monitor
export function createTour(app) {
  const bar = $('tour'); let list = [], i = 0, on = false, state = 'going', views = [], v = 0, left = 0, last = 0, clock = 0, turnNo = 0;
  const show = () => { const id = list[i]; $('tourname').textContent = CAST[id].name; $('tourcount').textContent = `${i+1} of ${list.length}`; $('tourpause').textContent = state === 'paused' ? 'Go on' : 'Pause'; $('tourprev').disabled = i === 0; $('tournext').textContent = i === list.length-1 ? 'Finish' : 'Next'; const all = Math.max(1, views.length), k = state === 'going' ? 0 : (v+1-left/EACH)/all; $('tourline').style.transform = `scaleX(${Math.min(1, Math.max(0, k))})`; };
  function to(n) { i = n; state = 'going'; views = []; const me = ++turnNo; show(); app.visit(list[i], { tab: 'now', done: () => { if (!on || me !== turnNo) return; views = app.monitor.open ? app.monitor.views : ['now']; v = 0; left = EACH; last = performance.now(); state = 'showing'; show(); }, stopped: () => { if (on && me === turnNo) pause(); } }); }
  function pause() { if (!on || state === 'paused') return; state = 'paused'; show(); }
  function resume() { if (state !== 'paused') return; if (views.length && app.monitor.open && app.monitor.id === list[i]) { state = 'showing'; last = performance.now(); show(); } else to(i); }
  function next() { if (i < list.length-1) to(i+1); else { stop(); app.leave(); app.tell('That was everyone.', '', ['Once more', start]); } }
  function tick() { if (state !== 'showing' || document.hidden) { last = performance.now(); return; } const t = performance.now(); left -= Math.min(400, t-last); last = t; if (left <= 0) { if (++v < views.length) { app.monitor.show(views[v]); left = EACH; } else { next(); return; } } show(); }
  function start() { list = app.ids.filter(id => deskOf(app.status, id)); if (!list.length) { app.tell('Nobody is checked in, so there is nothing to show yet.'); return; } on = true; bar.hidden = false; document.body.classList.add('touring'); clearInterval(clock); clock = setInterval(tick, 100); to(0); }
  function stop() { if (!on) return; on = false; turnNo++; clearInterval(clock); bar.hidden = true; document.body.classList.remove('touring'); }
  $('tournext').onclick = next; $('tourprev').onclick = () => i > 0 && to(i-1); $('tourpause').onclick = () => state === 'paused' ? resume() : pause(); $('tourend').onclick = () => { stop(); app.leave(); };
  $('mon').addEventListener('pointerdown', () => pause());      // you want to look for yourself
  return { start, stop, pause, resume, next, prev: () => i > 0 && to(i-1), get on() { return on; }, get state() { return state; }, get at() { return list[i]; }, step: n => n > 0 ? next() : i > 0 && to(i-1) };
}
