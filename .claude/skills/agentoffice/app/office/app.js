// The office as a page: status, panels, list, search, map and notices. All of this works without the 3D room, which loads behind it (main.js).
import { ORDER, CAST } from './cast.js';
import { connectStatus, deskOf, headline, clean } from './status.js';
import { buildOrg } from './org.js';
import { adopt } from './roles.js';
import { seating, SLOTS } from './seating.js';
import { ageWords } from './work.js';
import { createPictures } from './pictures.js';
import { createMonitor } from './monitor.js';
import { createAudio } from './audio.js';
import { store } from './store.js';
import { prefs, calm } from './prefs.js';
import { createPanels } from './panels.js';
import { createList } from './list.js';
import { createChart } from './chart.js';
import { createFinder } from './finder.js';
import { createMap } from './map.js';
import { createNotices } from './notices.js';
import { createMore, canFill, fill } from './more.js';
import { createTour } from './tour.js';
import { createChat } from './chat.js';
import { createTalk } from './talk.js';
import { report, copy } from './report.js';
import { $, el, btn, icon } from './ui.js';

export function start() {
  const body = document.body, saved = window.claude?.hot?.data ?? {}, coarse = matchMedia('(pointer: coarse)').matches;
  let status = { agents: {} }, ids = ORDER, org = buildOrg(status, ids), room = null, inside = false, wanted = null, failed = '', page = null, last = null, losses = [], opening = null;
  const audio = createAudio(); audio.volume(prefs.all.volume/100); audio.mute(prefs.all.muted);
  const app = {
    get status() { return status; }, get org() { return org; }, get ids() { return ids; }, get room() { return room; }, get inside() { return inside; }, get covered() { return !!page || monitor.full; }, touch: coarse, fps: 0, audio, act: {},
  };
  const touch = v => { if (app.touch === v && body.classList.contains('touch') === v) return; app.touch = v; body.classList.toggle('touch', v); fit(); room?.hint(); };
  // compact: the bar at the bottom, for fingers and for narrow windows. flat: a phone held sideways.
  const fit = () => { const c = app.touch || innerWidth < 760; body.classList.toggle('compact', c); body.classList.toggle('flat', c && innerHeight < 500); }; addEventListener('resize', fit); touch(coarse); fit();
  addEventListener('pointerdown', e => { if (e.pointerType === 'touch') touch(true); else if (e.pointerType === 'mouse') touch(false); }, true);

  const panels = app.panels = createPanels({ home: () => page ? $(page) : inside ? $('view') : $('title').querySelector('button:not([hidden])'), changed: top => { $('view').tabIndex = top || !inside ? -1 : 0; if (top) { room?.rest(); room?.unlock(); } room?.hint(); } });   // the mouse is given back: a panel is there to be clicked
  const pics = app.pics = createPictures(() => { room?.pictures(); monitor.update(status, org); list.soon(); });
  // reach: somebody the room can walk you to. Everybody else has the full page.
  // Who sits where, over all floors. floors(): the office floors, lowest first. where(id): {n, name, slot} or null. place(id): "floor 3", or nothing when there is only one.
  let seats = null; const plan = () => room?.S.floors ? { floors: room.S.floors.filter(f => f.seats && !f.load), where: room.S.where } : seats ??= seating(status), floors = () => plan().floors;
  const where = id => { const q = plan().where[id], f = q && floors().find(f => f.n === q.floor); return f ? { n: f.n, name: f.name, slot: q.slot } : null; }, place = id => { const w = floors().length > 1 && where(id); return w ? `floor ${w.n}` : ''; };
  // everybody as the lift finds them: the floor you are on, then downwards, and the rest from the top
  const inOrder = () => { const now = (inside && room?.S.floor?.n) || 99, key = new Map(ids.map(id => { const w = where(id); return [id, w ? ((now-w.n+200)%100)*10+SLOTS.indexOf(w.slot) : 9e4]; })); return [...ids].sort((a, b) => key.get(a)-key.get(b)); };
  Object.assign(app, { floors, where, place });
  const reach = id => !!(room?.reach ? room.reach(id) : room?.byId[id]), desks = () => (room?.lean && !monitor.full ? room.ids : inOrder()).filter(id => deskOf(status, id)), around = id => { const a = desks(), i = a.indexOf(id), n = a.length; return n < 2 || i < 0 ? { prev: null, next: null } : { prev: a[(i+n-1)%n], next: a[(i+1)%n] }; };
  const monitor = app.monitor = createMonitor({ root: $('mon'), pictures: pics, chat: () => app.chat, around, onBack: () => app.back(), onTab: () => audio.ui(), onStep: n => app.step(n) });
  setInterval(() => { if (monitor.full) monitor.tick(); }, 90);

  // ---------------- typing to somebody (chat.js), at their desk or from anywhere: far is the conversation without the walk
  const chat = app.chat = createChat(app), far = createTalk({ app, onShow: id => { far.end(); openPage(id); }, onStart: p => { body.classList.add('talking', 'far'); room?.rest(); room?.unlock(); app.seen(p.c.id); panels.open($('talk'), { close: () => far.end(), focus: $('talkbox'), key: e => far.key(e) }); let was = performance.now(); const turn = now => { if (!far.now) return; far.speak(Math.min(.1, Math.max(0, (now-was)/1000))); was = now; requestAnimationFrame(turn); }; requestAnimationFrame(turn); }, onEnd: () => { body.classList.remove('talking', 'far'); panels.shut($('talk')); room?.hint(); } });
  app.talk = id => { if (!CAST[id]) return; if (room?.talk) room.endTalk(false); if (far.now) far.end(); room?.stopWalk(); more.closeAll(); finder.close(); far.start({ c: { id }, brow: 0, talking: false, speechTarget: 0 }); };

  // ---------------- somebody's full page, without walking there
  function openPage(id, o = {}) { if (!deskOf(status, id)) { app.tell(`${CAST[id].name} has a free desk, so there is nothing to show.`); return; } if (room?.lean) room.letGo(false); const first = !monitor.full; monitor.start({ id, st: status, org, ...o, full: true, back: 'Back' }); monitor.place(null, true); last = id; app.seen(id); if (first) panels.open($('mon'), { close: shutPage, key: e => monitor.key(e), focus: false }); body.classList.add('monfull'); monitor.settle(true); room?.unlock(); app.dock(); o.done?.(); }
  function shutPage() { if (!monitor.full) return; monitor.settle(false); monitor.stop(); body.classList.remove('monfull'); panels.shut($('mon')); app.dock(); }
  // Where every "Go there" ends: a walk through the room if there is one, the page otherwise.
  function open(c) { const o = c.open ?? {}; last = c.id; more.closeAll(); map.close(); if (!reach(c.id) || (!inside && page)) { openPage(c.id, o); return; } shutPage(); showPage(null); app.enter(); room.go(c.id, { then: 'look', ...o }); }
  Object.assign(app, { open, seen: id => { last = id; news.see(id); }, walking(name) { const b = $('going'); b.hidden = !name; body.classList.toggle('going', !!name); if (name) $('goingname').textContent = name === true ? 'Walking there' : `Walking to ${name}`; }, arrived() { if (app.touch && !calm()) try { navigator.vibrate?.(14); } catch {} },
    go: id => open({ id, open: { tab: undefined } }), point(x, z) { if (!room) return; app.enter(); showPage(null); if (app.touch) map.close(); room.goPoint(x, z); }, wall() { if (!room) return; map.close(); app.enter(); app.clear(); room.goWall(); },
    // one step back from a screen, whichever way it was opened
    back() { if (monitor.full) { shutPage(); if (tour.on) tour.stop(); } else if (room?.lean) { room.stepBack(); tour.pause(); } },
    step(n) { if (tour.on) { tour.step(n); return; } const from = monitor.open ? monitor.id : last, to = from ? around(from)[n > 0 ? 'next' : 'prev'] : desks()[0]; if (!to) return; if (monitor.full) openPage(to); else if (room?.lean) room.visit({ id: to, sub: -1, open: { tab: monitor.open ? monitor.tab : undefined } }, true); else open({ id: to }); },
    clear() { if (far.now) far.end(); chat.closeAll(); more.closeAll(); finder.close(); shutPage(); showPage(null); }, list: () => showPage('list', true), tell: (...a) => news.tell(...a), watching: id => (monitor.open && monitor.id === id) || room?.talk?.p.c.id === id, awake: () => (!!page || app.upstairs()) && !room?.talk, upstairs: () => inside && room?.S.floor?.n !== 0 && !room?.lift?.riding, strolling: () => app.upstairs() && !page && !room?.talk && !room?.lean && !panels.modal,
    marked() { redraw(); }, fresh: id => news.fresh(id) || chat.unread(id) });

  // ---------------- list and org chart: two full pages, one switch
  const list = createList({ root: $('list'), ids, pics, place, open: openPage, talk: id => app.talk(id), fresh: id => app.fresh(id), canWalk: id => id ? reach(id) : !!room, walk: id => { showPage(null); app.enter(); last = id; room.go(id, { then: deskOf(status, id) ? 'look' : 'talk' }); } });
  const chart = createChart({ box: $('people'), place, talk: id => app.talk(id), fresh: id => app.fresh(id), you: () => showPage(null), open: (id, sub) => { if (reach(id)) { showPage(null); app.enter(); last = id; room.go(id, deskOf(status, id) ? { then: 'stand' } : { then: 'talk' }); } else openPage(id, { sub }); } });
  function showPage(p, toggle) { if (p && toggle && page === p) p = null; if (p === page) return; const was = page; page = p; if (was) { $(was).classList.remove('on'); $(was).hidden = true; }
    if (p) { more.closeAll(); finder.close(); map.close(); if (room) { room.stopWalk(); if (room.talk) room.endTalk(false); if (room.lean) room.letGo(false); room.unlock(); } if (tour.on) tour.stop(); const e = $(p); e.hidden = false; e.classList.add('on'); store.set('people', p); redraw(true); if (was) panels.shut($(was), false); panels.open(e, { close: () => showPage(null), beside: ['dock'], focus: e.querySelector('h2') }); news.greet(); }
    else panels.shut($(was));
    body.classList.toggle('paged', !!page); app.dock(); }
  for (const [p, other] of [['list', 'roster'], ['roster', 'list']]) { $(`${p}org`).onclick = () => showPage(other); }
  $('rclose').onclick = $('lclose').onclick = () => showPage(null); $('lfind').onclick = $('rfind').onclick = () => finder.show(); $('lcopy').onclick = () => app.act.copy(); $('lwalk').onclick = () => { if (room) { showPage(null); app.enter(); } else if (failed) app.act.retry(); else walkIn(); };
  function redraw(force) { if (page === 'list') list.draw(status, org, force); if (page === 'roster') chart.draw(org, status); map.draw(); $('dockpeople').classList.toggle('news', news.any); $('dockmail').classList.toggle('news', chat.any); }

  // ---------------- status
  function air() { const s = status, e = $('air'), lost = s.lost || (s.live && navigator.onLine === false); const d = new Date(s.heard); const text = lost ? `Not connected. Shown as of ${d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}, ${ageWords(d.toISOString())}.` : ''; if (e.textContent !== text) e.textContent = text; e.classList.toggle('on', !!text); const live = text || (s.live ? 'Live from the desks.' : s.settled && desks().length ? 'This is the last saved report.' : ''); $('live').textContent = `${headline(s)} ${live}`.trim(); $('llive').textContent = live; $('llive').classList.toggle('bad', lost); }
  function take(s) { status = s; seats = null; org = buildOrg(s, ids); pics.setDb(s.db ?? null); news.take(); chat.take(); monitor.update(s, org); room?.status(); $('sum').textContent = headline(s); air(); redraw(); finder.fresh(); }
  app.setStatus = s => { take({ office: null, live: false, settled: true, lost: false, heard: 0, db: null, ...s, agents: Object.fromEntries(Object.entries(s.agents || {}).map(([k, d]) => { const c = clean(d); adopt(k, c); return [k, c]; })) }); room?.redraw(); };
  setInterval(air, 20000); addEventListener('offline', air); addEventListener('online', air);

  // ---------------- small things
  Object.assign(app.act, { find: () => finder.show(), org: () => showPage('roster', true), tour: () => { if (tour.on) { tour.stop(); app.leaveTour(); return; } app.clear(); map.close(); news.close(); if (room) app.enter(); tour.start(); }, since: () => news.show(), messages: () => chat.messages(), suggest: () => chat.suggest('everyone'), sound: () => { prefs.set('muted', !prefs.all.muted); audio.start(); more.sync(); }, fill, settings: () => more.settings(), help: () => more.help(), map: () => { if (page && inside && !map.open) showPage(null); map.toggle(); },
    copy: async () => { const text = report(status, org, ids, new Date(), place); if (await copy(text)) app.tell('Copied', 'The state of everybody is on the clipboard.'); else { $('copytext').value = text; $('copy').hidden = false; panels.open($('copy'), { close: shutCopy, focus: $('copytext') }); $('copytext').select(); } }, retry: () => { failed = ''; losses = []; load(); } });
  const shutCopy = () => { if ($('copy').hidden) return; $('copy').hidden = true; panels.shut($('copy')); }; $('copyclose').onclick = shutCopy; $('copy').onclick = e => { if (e.target === $('copy')) shutCopy(); };
  const news = createNotices(app), map = createMap(app), finder = createFinder(Object.assign(Object.create(app), { actions: () => [['Tour of the desks', 'Walk from screen to screen', app.act.tour], ['Copy status', 'Everybody as plain text', app.act.copy], ['Settings', 'City, weather, picture, sound, text, notices', app.act.settings], ['Help and keys', '', app.act.help], ['Map', 'Floor plan', app.act.map], ['Org chart', 'Who runs what', () => showPage('roster')], ['Since your last visit', 'What has changed', app.act.since], ['Your messages', 'What you sent, and the answers', app.act.messages], ['Suggestion for everybody', 'This floor or the whole office', app.act.suggest], ...(room ? [['All screens', 'The wall by the entrance', () => app.wall()]] : []), ...(canFill() ? [['Full screen', '', fill]] : [])] })), more = createMore(app);
  const tour = createTour({ get status() { return status; }, get ids() { const a = inOrder(); return room && inside ? a.filter(reach) : a; }, monitor, tell: (...a) => app.tell(...a), leave: () => app.leaveTour(), visit: (id, o) => { last = id; if (room && inside) room.go(id, { then: 'look', ...o }); else openPage(id, o); } }); app.leaveTour = () => { if (monitor.full) shutPage(); else { room?.stopWalk(); room?.stepBack(); } };
  Object.assign(app, { news, map, finder, more, tour, listing: list, showPage, openPage, get page() { return page; } });
  $('going').onclick = () => room?.stopWalk(true);

  // ---------------- the bar: People, Screens, Map, Find, More
  const dock = [['dockpeople', 'People', 'people', () => showPage(page ? null : store.get('people') === 'roster' ? 'roster' : 'list')], ['wallbtn', 'Screens', 'screens', () => app.wall()], ['dockmap', 'Map', 'map', () => app.act.map()], ['dockfind', 'Find', 'find', () => finder.show()], ['dockmail', 'Messages', 'mail', () => chat.messages()], ['dockmore', 'More', 'more', () => more.more()]].map(([id, name, pic, f]) => { const b = btn(null, () => { shutPage(); f(); }); b.id = id; b.append(icon(pic), el('span', '', name)); $('dock').append(b); return b; });
  app.dock = () => { const on = { dockpeople: !!page, dockmap: map.open, dockmore: !$('menu').hidden || !$('settings').hidden || !$('help').hidden }; for (const b of dock) b.id in on && b.setAttribute('aria-pressed', on[b.id]); body.classList.toggle('docked', inside || !!page); $('wallbtn').hidden = !room; $('lwalk').textContent = inside ? 'Back to the room' : room ? 'Walk in' : failed ? 'Try the room again' : 'Walk in when it is ready'; };

  // ---------------- keys
  addEventListener('keydown', e => {
    const graph = e.getModifierState?.('AltGraph'), k = e.key; if ((e.ctrlKey || e.metaKey) && !graph) { if (k.toLowerCase() === 'k' && !e.shiftKey && !e.altKey) { e.preventDefault(); finder.open ? finder.close() : finder.show(); } return; } if (e.altKey && !graph) return;
    if (k === 'Escape') { if (tour.on && !panels.top?.el.matches('.over')) { tour.stop(); app.leaveTour(); e.preventDefault(); return; } if (panels.closeTop() || news.hush()) e.preventDefault(); else if (room?.way) room.stopWalk(true); return; }
    if (k === 'Tab') { panels.tab(e); return; } const at = e.target; if (at.matches?.('input:not([type=range]):not([type=radio]),textarea,select')) return; if (/^(Enter| )$/.test(k) && at.closest?.('button,a,input')) return; if (/^(Arrow|Home|End|Page)/.test(k) && at.matches?.('input')) return;
    if (tour.on && k === ' ') { e.preventDefault(); if (!e.repeat) tour.state === 'paused' ? tour.resume() : tour.pause(); return; }
    const top = panels.modal; if (top?.key?.(e)) { if (!/^F\d/.test(k)) e.preventDefault(); return; }
    if (!top && inside && room?.key(e)) { e.preventDefault(); return; } if (e.repeat) return;
    const act = k === '/' ? app.act.find : k === '?' ? app.act.help : k === '[' || k === 'PageUp' && monitor.open ? () => app.step(-1) : k === ']' || k === 'PageDown' && monitor.open ? () => app.step(1) : !inside && !page ? null : { KeyL: () => showPage('list', true), KeyO: app.act.org, KeyN: app.act.map, KeyV: () => page || app.wall(), KeyH: app.act.help, KeyT: app.act.tour, KeyM: app.act.sound, KeyC: app.act.copy }[e.code]; if (act) { e.preventDefault(); act(); } });
  // no zooming or bouncing of the page itself
  for (const n of ['gesturestart', 'gesturechange']) document.addEventListener(n, e => e.preventDefault(), { passive: false }); document.addEventListener('contextmenu', e => { if (app.touch && !e.target.closest('input,textarea')) e.preventDefault(); });

  // ---------------- settings take effect
  const apply = (p, k) => { document.documentElement.classList.toggle('big', p.big); body.classList.toggle('calm', calm()); audio.volume(p.volume/100); audio.mute(p.muted); if (k === 'notices' && !p.notices) news.off(); if (k === 'big' || k === 'calm' || k === 'all') monitor.redraw(); }; prefs.on(apply); apply(prefs.all);

  // ---------------- walking in, now or as soon as it is ready
  app.enter = () => { if (inside || !room) return; audio.start(); inside = true; wanted = null; body.classList.add('in'); room.enter(); app.dock(); panels.modal || ($('view').tabIndex = 0); if (app.touch && !store.get('shown')) { store.set('shown', true); app.tell('Left thumb walks, drag to look', 'Or tap the floor, a person or a screen.', null, 9000); } setTimeout(() => news.greet(), calm() ? 200 : 1400); };
  function walkIn() { if (room) { app.enter(); return; } audio.start(); wanted = true; ready(); }
  $('enter').onclick = walkIn; $('justlist').onclick = () => { wanted = null; ready(); showPage('list'); }; $('retry').onclick = () => app.act.retry();
  function ready() { const e = $('enter'); body.classList.toggle('ready', !!room); body.classList.toggle('noroom', !!failed); e.hidden = !!failed; e.textContent = room ? 'Walk in' : wanted ? 'Opening' : 'Walk in'; e.setAttribute('aria-disabled', wanted && !room ? 'true' : 'false'); $('load').hidden = !!room || !!failed; $('failed').hidden = !failed; $('retry').hidden = !failed || failed.never; if (failed) { $('failtext').textContent = failed.text; } $('lnote').textContent = failed ? failed.text : ''; $('lwalk').hidden = !!failed?.never; app.dock(); }
  $('justlist').hidden = false;
  app.loading = (p, got) => { $('bar').style.width = `${Math.round(p*100)}%`; $('loadtext').textContent = `${wanted ? 'You walk in as soon as it is ready' : 'The room is loading'}, ${(got/1e6).toFixed(1)} MB`; $('bar').parentNode.setAttribute('aria-valuenow', Math.round(p*100)); };
  app.ping = (x, y) => { const e = $('ping'); e.style.left = `${x}px`; e.style.top = `${y}px`; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); };
  app.moved = (me, dt) => { map.here(me); if ((app.moved.t = (app.moved.t ?? 0)+dt) > 5 && inside) { app.moved.t = 0; keep(); } }; const keep = () => { if (room && inside) { const { p, yaw, pitch } = room.me; if (room.lift?.riding) return; store.set('place', { floor: room.S.floor.key, p: p.map(x => +x.toFixed(2)), yaw: +yaw.toFixed(3), pitch: +pitch.toFixed(3) }); } }; addEventListener('pagehide', keep);

  // The room comes later. If a file fails it is asked for again; if the graphics are lost they are started again; if neither helps there is the list.
  async function load(was) {
    if (opening) return opening; ready(); const old = $('view'); if (room || old.dataset.used) { const c = old.cloneNode(false); old.replaceWith(c); } $('view').dataset.used = 1; const slow = setTimeout(() => { if (!room) $('loadtext').textContent += '. The connection is slow, the list is ready now.'; }, 25000);
    return opening = (async () => { try { let m; for (let n = 0; !m; n++) try { m = await import(n ? `./main.js?again=${n}` : './main.js'); } catch (e) { if (n >= 2) throw Object.assign(e, { loading: true }); await new Promise(r => setTimeout(r, 900*(n+1))); }
      const r = await m.boot(app, was ?? store.get('place') ?? {}); room = r; failed = ''; org = buildOrg(status, ids); r.status(); ready(); redraw(true); if (inside) { room.enter(); app.dock(); } else if (saved.started || wanted) app.enter(); }
    catch (e) { console.warn('The room did not open:', e); room = null; const never = /WebGL2|HDR/.test(e?.message); failed = { never, text: never ? 'This browser cannot draw the 3D room, so here is the list. Everything else works.' : e?.loading ? 'A part of the room did not load. The list works, and you can try the room again.' : 'The 3D room could not start here. The list works, and you can try the room again.' }; inside = false; body.classList.remove('in', 'leaning'); ready(); if (never || was || wanted) { wanted = null; if (!page) showPage('list'); } redraw(true); }
    finally { clearTimeout(slow); opening = null; } })(); }
  app.lost = () => { const r = room; if (!r) return; losses = losses.filter(t => Date.now()-t < 120000).concat(Date.now()); const was = { ...r.hot, p: [...r.me.p] }; if (monitor.open && !monitor.full) r.letGo(false); r.dispose(); room = null; if (losses.length > 2) { failed = { text: 'The 3D room keeps stopping on this device. The list works, and you can try the room again.' }; inside = false; body.classList.remove('in'); ready(); showPage('list'); return; }
    app.tell('The picture was lost', 'Bringing it back.', null, 6000); const go = () => { if (document.hidden) { document.addEventListener('visibilitychange', go, { once: true }); return; } load(was); }; setTimeout(go, 700); ready(); };
  document.addEventListener('visibilitychange', () => { document.hidden ? (audio.pause(), keep()) : audio.resume(); });
  window.claude?.hot?.snapshot?.(() => room ? room.hot : saved);
  window.officeApp = app; ready(); connectStatus('assets/status.json', take).then(() => load(saved.p ? saved : undefined)); return app;
}
