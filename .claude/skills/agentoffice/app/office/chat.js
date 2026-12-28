// Talking by typing, suggestions, the things you can do to somebody, and all your messages with their answers.
// Two kinds of answer, never mixed up: a quick one that Claude writes at once in the person's voice, out of their record, and the agent's own, which comes back through the inbox.
import { CAST } from './cast.js';
import { deskOf, busy } from './status.js';
import { prompt, spoken, TOOL } from './ask.js';
import { ACTIONS, actionOf, letter, answerTo, show } from './actions.js';
import { clock } from './live.js';
import { liveLine } from './livepage.js';
import { store } from './store.js';
import { $, el, btn, say } from './ui.js';
export const QUICK = ['Show me a picture of it', 'Explain what you are doing', 'Try a simpler way', 'Check it once more'];
const LONG = 1000, first = id => (CAST[id]?.name ?? 'Somebody').split(' ')[0], T = iso => clock(Date.parse(iso)), GONE = ['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed'];
const SORRY = {
  rate_limited: 'Too many questions at once, or your Claude limit is reached. Try again in a little while.', refused: 'There is no quick answer to that one.', empty_completion: 'No quick answer came out of that. Try other words.',
  session_expired: 'You are signed out of Claude, so there is no quick answer. Sign in again and reload the page.', prompt_too_large: 'That was too long for a quick answer.', other: 'The quick answer did not come through.' };
export const stateWords = m => m.state === 'answered' ? `Answered${m.replyAt ? ` at ${T(m.replyAt)}` : ''}` : m.state === 'passed' ? `Passed on${m.passedAt ? ` at ${T(m.passedAt)}` : ''}` : m.state === 'sending' ? 'Sending' : `Sent at ${T(m.at)}, on its way`;

export function createChat(app) {
  let talk = null, cur = null, now = null, sample, tools = true, off = false, local = [], pile = [], parked = {}, known = null, read = new Set(Array.isArray(store.get('read')) ? store.get('read') : []), turns = {}, panel = null;
  const st = () => app.status, box = $('talkbox');

  // ---------------- messages: what is in the shared inbox, and what is just on its way there
  const all = () => { const have = st().inbox ?? []; local = local.filter(m => !have.some(q => q.id === m.id)); return [...have, ...local]; };
  async function send(m) { const mine = { ...m, id: `local-${Math.random()}`, at: new Date().toISOString(), state: 'sending' }; local.push(mine); fresh(); try { if (typeof st().send !== 'function') throw new Error('The office is not connected, so the message was not sent.'); const id = await st().send(m); if (typeof id === 'string') mine.id = id; mine.state = 'new'; fresh(); return mine; } catch (e) { local = local.filter(q => q !== mine); fresh(); throw new Error(e?.message && !/^[A-Z][a-z]+Error/.test(e.message) ? e.message : 'The message could not be sent. Try again in a moment.'); } }
  const actOf = m => m.kind === 'pat' || m.kind === 'pace' ? [...ACTIONS, actionOf('normal')].find(x => x.text === m.text) : null, kindOf = text => /\?\s*$/.test(text) ? 'question' : 'suggestion', DAYS = 3*864e5, isNew = m => m.state === 'answered' && m.reply && !read.has(m.id) && Date.parse(m.replyAt || m.at) > Date.now()-DAYS;
  const waiting = id => (st().inbox ?? []).filter(m => m.to === id && isNew(m)), unread = id => waiting(id).length > 0, anyNew = () => (st().inbox ?? []).some(isNew);
  const seen = ms => { let n = 0; for (const m of ms) if (isNew(m)) { read.add(m.id); n++; } if (!n) return; if (pile.some(q => q.m && read.has(q.m.id))) { pile = pile.filter(q => !q.m || !read.has(q.m.id)); drawPost(); } read = new Set([...read].slice(-400)); store.set('read', [...read]); marks(); app.marked?.(); };
  let marked = ''; const marks = () => { const ids = [...new Set((st().inbox ?? []).filter(isNew).map(m => m.to))], k = ids.join(); if (app.room?.screens?.mark && (k !== marked || app.room !== marks.room)) { marked = k; marks.room = app.room; app.room.screens.mark(ids); } };

  // ---------------- the field under the conversation
  const said = el('p', 'said'), live = liveLine(), how = el('div', 'how'), track = el('p', 'track'), knock = btn('', () => { const m = cur && waiting(cur.c.id)[0]; if (m) deliver(cur, m); }, 'mini main knock'), field = el('textarea'), form = el('form', 'sayrow'), go = el('button', 'send', 'Send'), tell = btn('Suggest', () => offerQuick(), 'alt'), act = btn('Actions', () => offerActions(), 'alt');
  field.id = 'sayit'; field.rows = 1; field.maxLength = LONG; field.enterKeyHint = 'send'; field.autocomplete = 'off'; field.setAttribute('autocapitalize', 'sentences'); go.type = 'submit'; form.append(field, go, el('span', 'alts', tell, act)); said.hidden = how.hidden = true; how.setAttribute('role', 'status');
  track.hidden = knock.hidden = true; $('line').before(live.node, track, said); $('line').after(how); $('choices').after(knock, form);
  // The last message to this person that has no answer yet, and an answer that came while you were writing
  function follow() { if (!cur) return; const id = cur.c.id, m = all().findLast(q => q.to === id && q.state !== 'answered' && Date.parse(q.at) > Date.now()-864e5), come = waiting(id).length > 0 && (!!now && now.phase !== 'end' || !!field.value.trim() || talk.speaking); const text = m && m.id !== now?.sent?.id ? `${stateWords(m)}: ${actOf(m)?.label ?? m.text}` : ''; if (track.textContent !== text) track.textContent = text; track.hidden = !text; knock.hidden = !come; if (come) knock.textContent = `${first(id)} has sent their own answer. Read it`; }
  const grow = f => { f.style.height = 'auto'; f.style.height = `${Math.min(f.scrollHeight+2, 132)}px`; }; field.oninput = () => grow(field);
  const enter = (f, done) => f.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); done(); } else if (e.key === 'Escape' && f.value.trim()) { e.preventDefault(); e.stopPropagation(); f.blur(); (f === field ? box : panel?.root.querySelector('.panel'))?.focus({ preventScroll: true }); } });
  enter(field, () => submit()); form.onsubmit = e => { e.preventDefault(); submit(); };
  // the row of questions in a low window goes sideways with the wheel too
  $('choices').addEventListener('wheel', e => { const c = $('choices'); if (c.scrollWidth > c.clientWidth+4 && Math.abs(e.deltaY) > Math.abs(e.deltaX)) c.scrollLeft += e.deltaY; }, { passive: true });
  // Fingers: while the phone's keyboard is up, whatever is being typed into stands at the top of the screen, where no keyboard reaches.
  const up = on => { document.body.classList.toggle('typing', on && app.touch); }; let down = 0;
  const lifts = f => { f.addEventListener('focus', () => { clearTimeout(down); up(true); }); f.addEventListener('blur', () => { down = setTimeout(() => up(false), 90); }); }; lifts(field);
  const vv = window.visualViewport, fitView = () => { if (vv) document.documentElement.style.setProperty('--seen', `${Math.round(vv.height)}px`); }; vv?.addEventListener('resize', fitView); fitView();

  const note = (text, ...more) => { how.replaceChildren(...(text ? [el('span', '', text)] : []), ...more.filter(Boolean)); how.hidden = !how.childNodes.length; };
  const small = (text, f, cls = '') => btn(text, () => { app.audio?.ui(); f(); }, `mini ${cls}`);
  function quote(text) { said.hidden = !text; said.replaceChildren(...(text ? [el('b', '', 'You'), text] : [])); }
  function hush() { if (now) { now.ctl?.abort(); now = null; } quote(''); note(''); $('talk').classList.remove('waits', 'own'); }      // called whenever the talk goes another way

  // ---------------- one exchange: now = {id, p, text, full, n, open, phase: wait | speak | end}
  const begin = (o = {}) => { hush(); talk.still(); talk.offer([]); now = { id: cur.c.id, p: cur, text: '', full: '', n: 0, open: false, phase: 'speak', acc: 0, hold: 0, ...o }; $('line').textContent = ''; $('heard').textContent = ''; $('more').hidden = true; return now; };
  async function submit(given) {
    const text = (given ?? field.value).trim().slice(0, LONG); if (!text || !cur) { field.focus(); return; } if (given === undefined) { field.value = ''; grow(field); if (app.touch) field.blur(); } app.audio?.ui();
    if (given === undefined && $('choices').querySelector('[data-tip]')) { handOver({ kind: 'suggestion', text, pace: '' }, text); return; }      // typed under "Suggest": straight to the agent, as the line above it says
    const q = begin({ text, open: true, phase: 'wait' }), list = turns[q.id] ??= []; list.push({ who: 'you', text }); quote(text); q.p.brow = .5; $('talk').classList.add('waits'); note('', el('span', 'dots', el('i'), el('i'), el('i')), el('span', '', `${first(q.id)} is thinking about it`), small('Stop', () => stop(q))); await quick(q, list); }
  const claude = async () => { if (off) return null; sample ??= Promise.resolve(window.claude?.use?.('sample') ?? null).then(async s => { if (s) try { tools = !!(await s.limits?.())?.tools; } catch {} return s ?? null; }).catch(() => null); const s = await Promise.race([sample, new Promise(r => setTimeout(r, 9000, null))]); if (!s && !window.claude?.use) off = true; return s; };
  // Whoever walks away while the answer is still coming gets it on a card (away).
  const wanted = q => now === q || q.away;
  async function quick(q, list) {
    const s = await claude(); if (!wanted(q)) return; if (!s) { toAgent(q); return; } q.ctl = new AbortController();
    const opts = { modelTier: 'default', cache: false, signal: q.ctl.signal, onText: ({ text }) => { if (now === q) hear(q, spoken(text)); } }; if (tools) opts.tools = [{ ...TOOL, execute: input => passOn(q, input) }];
    try { const r = await s(prompt(st(), app.org, q.id, list, tools), opts); if (!wanted(q)) return; hear(q, spoken(r.text)); q.open = false; q.cut = r.truncated; q.claude = true; list.push({ who: 'them', text: q.full }); if (q.away) late(q); }
    catch (e) { if (!wanted(q)) return; const code = e?.code ?? 'other'; if (code === 'cancelled') return;
      if (code === 'tools_unavailable' && tools) { tools = false; await quick(q, list); return; }
      if (GONE.includes(code)) { off = true; if (!q.sent) { toAgent(q); return; } }
      q.failed = code; if (code === 'refused') { q.full = ''; q.n = 0; $('line').textContent = ''; } q.open = false; q.phase = 'speak'; if (q.full) list.push({ who: 'them', text: q.full }); if (!GONE.includes(code)) q.sorry = SORRY[code] ?? SORRY.other; if (q.away) late(q); } }
  function hear(q, text) { if (!text) return; if (q.away) { q.full = text; return; } if (q.phase === 'wait') { q.phase = 'speak'; $('talk').classList.remove('waits'); note(q.sent ? sentWords(q) : '', small('Stop', () => stop(q))); } q.full = text; q.n = Math.min(q.n, text.length); }
  // What the person says out loud, one after another as it arrives. Returns true while it has the word.
  function speak(dt) {
    if (!now) return false; const q = now, p = q.p; if (q.phase === 'wait') { p.talking = false; p.speechTarget = 0; p.brow += (.32-p.brow)*Math.min(1, dt*4); return true; } if (q.phase === 'end') { p.speechTarget = 0; return true; }
    if (q.n < q.full.length) { p.talking = true; const back = q.full.length-q.n; q.wait = Math.max(0, (q.wait ?? 0)-dt); q.acc += q.wait > 0 ? 0 : dt*Math.min(150, 38+Math.max(0, back-140)*.35); let vow = false; while (q.acc >= 1 && q.n < q.full.length) { q.acc--; const ch = q.full[q.n++]; vow = /[aeiouyäöü]/i.test(ch); if (/[.!?…]/.test(ch) && back < 260) q.wait = .22; else if (/[,:;]/.test(ch) && back < 260) q.wait = .1; p.speechTarget = /\s|[.,!?…:;]/.test(ch) ? .02 : /[mbp]/i.test(ch) ? 0 : vow ? .55+.45*Math.random() : .3; if (/[a-z]/i.test(ch) && q.n%3 === 0) app.audio?.voice(CAST[q.id]?.pitch ?? 150, ch); if (q.wait) break; }
      const line = $('line'); line.textContent = q.full.slice(0, q.n); if (line.scrollHeight > line.clientHeight+2) line.scrollTop = line.scrollHeight; }
    else { p.speechTarget = 0; if (q.open) { q.hold += dt; if (q.hold > .5) p.talking = false; } else finish(q); }
    return true; }
  function skip() { if (!now) return false; if (now.phase === 'speak' && now.n < now.full.length) { now.n = now.full.length; $('line').textContent = now.full; } return true; }
  function stop(q) { if (now !== q) return; q.ctl?.abort(); q.open = false; q.stopped = true; if (q.full) (turns[q.id] ??= []).push({ who: 'them', text: q.full.slice(0, q.n) }); q.full = q.full.slice(0, q.n); q.phase = 'speak'; $('talk').classList.remove('waits'); }
  const sentWords = q => { const m = q.sent && all().find(m => m.id === q.sent.id) || q.sent; return m ? `${stateWords(m)}.${m.state === 'answered' ? '' : ' The answer of the agent shows here.'}` : ''; };
  function finish(q) {
    q.phase = 'end'; q.p.talking = false; q.p.speechTarget = 0; $('talk').classList.remove('waits'); $('heard').textContent = q.full; const agent = !q.sent && q.text && !q.own && small('Pass it on', () => forward(q), 'main'), again = q.sorry && q.failed !== 'refused' && q.failed !== 'session_expired' && small('Try again', () => { const t = q.text; turns[q.id]?.pop(); submit(t); });
    if (q.own) { const more = waiting(q.id); note(`${first(q.id)}'s own answer${q.own.replyAt ? `, ${T(q.own.replyAt)}` : ''}`, more.length ? small('Next answer', () => deliver(cur, more[0])) : null); }
    else if (q.sorry) note(q.sorry+(q.full ? ' It broke off here.' : ''), again, agent); else if (q.stopped) note(q.sent ? sentWords(q) : 'Stopped.', again, agent); else if (q.sent) note(sentWords(q)); else if (q.claude) note(`Quick answer from the record${q.cut ? ', cut short' : ''}. The agent has not seen your words.`, agent); else note(q.after ?? '');
    talk.menu(); }
  async function passOn(q, input) { if (!wanted(q)) throw new Error('The founder has moved on.'); if (q.sent) return 'It was already passed on. Do not call this again.'; const text = String(input?.text ?? '').replace(/\s+/g, ' ').trim().slice(0, 600), pace = ['quick', 'normal', 'careful'].includes(input?.pace) ? input.pace : ''; if (!text && !pace) throw new Error('Say what the founder wants.');
    q.sent = { state: 'sending', at: new Date().toISOString() }; try { q.sent = await send({ to: q.id, kind: pace && !text ? 'pace' : 'suggestion', text: text && text !== q.text ? `${text} (The founder's own words: "${q.text}")` : q.text, pace }); } catch (e) { q.sent = null; throw new Error(`Not passed on: ${e.message}`); } status(); return 'Passed on to the agent. Their own answer comes later and shows on this page.'; }
  // Without a quick answer the words go straight to the agent.
  async function toAgent(q) { try { q.sent = await send({ to: q.id, kind: kindOf(q.text), text: q.text, pace: '' }); if (now !== q) return; hear(q, `I take that with me. You get my answer as soon as I have one.`); q.open = false; }
    catch (e) { if (now !== q) return; q.open = false; q.phase = 'speak'; q.sorry = e.message; q.failed = 'send'; if (!field.value) { field.value = q.text; grow(field); } q.text = ''; turns[q.id]?.pop(); } }
  async function forward(q) { note('Sending'); try { q.sent = await send({ to: q.id, kind: kindOf(q.text), text: q.text, pace: '' }); if (now === q) note(sentWords(q)); } catch (e) { if (now === q) note(e.message, small('Try again', () => forward(q))); } }
  // The agent's own answer, spoken by the person at the desk
  function deliver(p, m) { cur = p; const q = begin({ own: m, full: m.reply }); quote(m.text); $('talk').classList.add('own'); seen([m]); (turns[q.id] ??= []).push({ who: 'you', text: m.text }, { who: 'them', text: m.reply }); }
  function status() { follow(); if (now?.sent && (now.phase === 'end' || now.phase === 'wait')) { follow(); const m = all().find(m => m.id === now.sent.id); if (now.phase === 'end') { if (m?.state === 'answered' && isNew(m) && !field.value.trim()) { deliver(cur, m); return; } note(sentWords(now)); } } else if (cur && !now && !talk.speaking && !field.value.trim()) { const m = waiting(cur.c.id)[0]; if (m) deliver(cur, m); } }

  // ---------------- answers that come while you are somewhere else: a card that stays until you have dealt with it
  const slip = el('aside', ''); slip.id = 'slip'; slip.hidden = true; slip.dataset.always = ''; slip.setAttribute('role', 'status'); slip.setAttribute('aria-label', 'Answers'); $('toast').before(slip);
  function drop(item) { if (pile.some(q => q.id === item.id)) return; pile.push(item); drawPost(); app.audio?.ui(); }
  const done = item => { pile = pile.filter(q => q !== item); if (item.m) seen([item.m]); else delete parked[item.who]; drawPost(); };
  function drawPost() {
    const q = pile[0]; slip.hidden = !q; if (!q) { slip.replaceChildren(); return; } const one = !!CAST[q.who], n = pile.length, x = btn(n > 1 ? `Next, ${n-1} more` : 'Close', () => done(q), 'mini'); slip.style.setProperty('--c', one ? CAST[q.who].color : 'var(--sun)');
    slip.replaceChildren(el('div', 'phead', el('b', '', one ? CAST[q.who].name : 'The office'), el('span', '', q.head)), q.words ? el('p', 'pwords', el('b', '', 'You'), q.words) : '', el('p', 'preply', q.reply), el('div', 'lgo', one ? btn(q.again ? 'Ask again' : 'Reply', () => { const again = q.again; if (again) done(q); app.talk(q.who); if (again) { field.value = again; grow(field); } }, 'mini main') : btn('Write to everybody', () => { done(q); suggest('everyone'); }, 'mini main'), one && app.room?.reach?.(q.who) ? btn('Go there', () => { app.open({ id: q.who, open: { then: 'talk' } }); }, 'mini') : '', x)); }
  const card = m => ({ id: m.id, m, who: m.to, head: `Own answer${m.replyAt ? `, ${T(m.replyAt)}` : ''}`, words: actOf(m)?.label ?? m.text, reply: m.reply });
  // The quick answer to somebody who has left meanwhile. Back at the same person it is simply said.
  function late(q) { q.away = false; if (!q.full && !q.sorry) return; parked[q.id] = q.full ? q : null; if (cur?.c.id === q.id && !now && !talk.speaking) { replay(cur, q); return; } drop({ id: `q${Math.random()}`, who: q.id, head: q.full ? 'Quick answer from the record' : 'No quick answer', words: q.text, reply: q.full || q.sorry, again: q.full ? '' : q.text }); }
  function replay(p, q) { cur = p; delete parked[q.id]; pile = pile.filter(i => i.m || i.who !== q.id); drawPost(); begin({ text: q.text, full: q.full, sent: q.sent, claude: q.claude, cut: q.cut, sorry: q.sorry, failed: q.failed }); quote(q.text); }

  // ---------------- quick suggestions and actions, in the place of the ready-made questions
  const offerQuick = () => { hush(); talk.still(); $('line').textContent = `A suggestion for ${first(cur.c.id)}. It goes to the agent at once.`; talk.offer([...QUICK.map(t => [t, () => handOver({ kind: 'suggestion', text: `${t}.`, pace: '' }, t)]), ['Own words, or to more people', () => suggest(cur.c.id)], ['Back', () => { $('line').textContent = ''; talk.menu(); }]]); $('choices').firstChild.dataset.tip = '1'; };
  const offerActions = () => { hush(); talk.still(); $('line').textContent = 'What would you like to do?'; talk.offer([...ACTIONS.map(a => [a.label, () => doIt(a), a.does]), ['Back', () => { $('line').textContent = ''; talk.menu(); }]]); };
  async function handOver(m, text) { const p = cur, q = begin({ text, open: true, phase: 'wait' }); quote(text); note('Sending'); try { q.sent = await send({ to: q.id, ...m }); if (now !== q) return; hear(q, 'Got it. I will work it in and tell you how it went.'); q.open = false; } catch (e) { if (now !== q) return; q.open = false; q.phase = 'speak'; q.text = ''; q.sorry = e.message; q.failed = 'refused'; } return p; }
  async function doIt(a) { const p = cur, id = p.c.id; show(app, a, p); const q = begin({ text: a.label, open: true, phase: 'wait' }); note('Sending'); try { q.sent = await send(letter(a, id)); if (now !== q) return; hear(q, answerTo(a)); q.open = false; } catch (e) { if (now !== q) return; q.open = false; q.phase = 'speak'; q.text = ''; q.sorry = e.message; q.failed = 'refused'; } }
  // From the pages: nobody stands in front of you, so only the message goes out
  async function doTo(name, id) { const a = actionOf(name); if (!a) return; if (cur?.c.id === id && a.name !== 'normal') { doIt(a); return; } try { await send(letter(a, id)); app.tell(`${a.label}: sent to ${first(id)}`, `${a.does}.`); } catch (e) { app.tell('Not sent', e.message); } }

  // ---------------- the panels: a suggestion for somebody or for everybody, and all messages
  function sheet(id, title) { const root = el('section', 'over'), h = el('h2', '', title), body = el('div', 'panel', el('header', '', h, btn('Close', () => close(root), 'x'))); root.id = id; root.hidden = true; h.id = `${id}-h`; body.tabIndex = -1; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-labelledby', h.id); root.append(body); root.onclick = e => { if (e.target === root) close(root); }; $('toast').before(root); return { root, body, h }; }
  function close(root) { if (!root || root.hidden) return; root.hidden = true; panel = null; up(false); app.panels.shut(root); app.dock?.(); }
  function open(s, focus) { if (panel && panel !== s) close(panel.root); panel = s; app.room?.unlock?.(); if (s.root.hidden) { s.root.hidden = false; app.panels.open(s.root, { close: () => close(s.root), focus: focus ?? s.body }); } else focus?.focus({ preventScroll: true }); }
  const closeAll = () => close(panel?.root), everybody = () => Object.keys(st().agents ?? {}).filter(id => CAST[id] && busy(deskOf(st(), id)));

  const S = sheet('suggest', ''), to = el('div', 'pick'), whole = el('textarea'), chips = el('div', 'chips'), sendIt = el('button', 'send', 'Send'), told = el('p', 'told'), lately = el('ul', 'letters'), more = btn('All your messages', () => letters(), 'plain'); let target = 'one', aim = null, level = null, near = [];       // level: the floor meant, that of the person or the one you are on. near: who works there
  whole.id = 'suggestit'; whole.rows = 3; whole.maxLength = LONG; whole.enterKeyHint = 'send'; told.setAttribute('role', 'status'); { const f = el('form', 'write', el('fieldset', 'to', el('legend', 'sr', 'For whom'), to), chips, whole, el('div', 'endrow', told, sendIt)); f.onsubmit = e => { e.preventDefault(); post(); }; S.body.append(f, lately, more); } sendIt.type = 'submit'; enter(whole, () => post()); lifts(whole); whole.oninput = () => { drawChips(); told.textContent = ''; };
  const drawChips = () => { for (const b of chips.children) b.setAttribute('aria-pressed', whole.value.trim() === `${b.textContent}.`); }; chips.append(...QUICK.map(t => btn(t, () => { whole.value = `${t}.`; told.textContent = ''; drawChips(); sendIt.focus({ preventScroll: true }); }, 'chip')));
  function choose(v) { target = v; S.h.textContent = v === 'one' ? `A suggestion for ${first(aim)}` : v === 'floor' ? `A suggestion for floor ${level}` : 'A suggestion for everybody'; whole.setAttribute('aria-label', S.h.textContent); whole.placeholder = v === 'one' ? `What should ${first(aim)} do or change?` : 'What should everybody do or change?'; drawLately(); }
  function suggest(id, text = '') {
    const all_ = id === 'everyone' || id === 'floor' || !CAST[id], office = everybody(), mine = app.inside ? app.room?.S?.floor?.n ?? null : null; aim = all_ ? null : id; level = aim ? app.where?.(aim)?.n ?? null : mine; const floor = near = level === null || (app.floors?.() ?? []).length < 2 ? [] : office.filter(q => app.where(q)?.n === level); S.root.style.setProperty('--c', aim ? CAST[aim].color : 'var(--sun)');
    const options = [aim && ['one', first(aim)], floor.length && ['floor', `${level === mine ? 'This floor' : `Floor ${level}`}, ${floor.length}`], ['office', `Whole office, ${office.length}`]].filter(Boolean), start = aim ? 'one' : id === 'floor' && floor.length ? 'floor' : 'office';
    to.replaceChildren(...options.map(([v, name]) => { const i = el('input'); i.type = 'radio'; i.name = 'suggest-to'; i.value = v; i.checked = v === start; i.onchange = () => choose(v); return el('label', '', i, el('span', '', name)); })); whole.value = text; told.textContent = ''; choose(start); drawChips(); open(S, app.touch ? S.body : whole); }
  async function post() {
    const text = whole.value.trim(); if (!text) { whole.focus(); return; } const people = target === 'one' ? [aim] : target === 'floor' ? near : ['everyone']; sendIt.disabled = true; told.className = 'told'; told.textContent = 'Sending'; let ok = 0, why = ''; const kind = kindOf(text);
    for (const id of people) try { await send({ to: id, kind, text, pace: '' }); ok++; } catch (e) { why = e.message; if (!ok) break; }
    sendIt.disabled = false; if (!ok) { told.className = 'told bad'; told.textContent = why; return; } whole.value = ''; drawChips(); if (app.touch) whole.blur(); told.textContent = ok < people.length ? `Sent to ${ok} of ${people.length}. ${why}` : target === 'one' ? 'Sent. The answer comes back here.' : `Sent to ${target === 'floor' ? `${ok} ${ok === 1 ? 'person' : 'people'} on floor ${level}` : 'everybody'}.`; app.audio?.ui(); drawLately(); }

  // One message to a whole floor was sent once for each person; here it is one again.
  function groups() { const out = []; for (const m of [...all()].reverse()) { const g = out.at(-1), last = g?.[0]; if (g && m.to !== 'everyone' && last.text === m.text && last.kind === m.kind && Math.abs(Date.parse(last.at)-Date.parse(m.at)) < 2e4 && !g.some(q => q.to === m.to)) g.push(m); else out.push([m]); } return out; }
  function row(g, brief) {
    const m = g[0], one = g.length === 1, id = one && m.to !== 'everyone' ? m.to : null, done = g.filter(q => q.state === 'answered'), passed = g.filter(q => q.state === 'passed' || q.state === 'answered'), li = el('li', `letter ${done.length ? 'answered' : passed.length ? 'passed' : 'new'}`); li.style.setProperty('--c', id ? CAST[id]?.color ?? 'var(--sun)' : 'var(--sun)');
    const a = actOf(m), words = one ? stateWords(m) : done.length ? `Answered by ${done.length} of ${g.length}` : passed.length ? `Passed on to ${passed.length} of ${g.length}` : `Sent at ${T(m.at)}, on its way`;
    li.append(el('div', 'lto', el('b', '', id ? CAST[id]?.name ?? id : m.to === 'everyone' ? 'Everybody' : `${g.length} people on one floor`), el('span', 'lstate', words)), el('p', 'ltext', a ? a.label : m.text));
    for (const q of done) if (q.reply) li.append(el('blockquote', isNew(q) ? 'new' : '', el('b', '', q.to === 'everyone' ? 'The answer' : `${first(q.to)}'s own answer`), el('p', '', q.reply))); if (id && !brief && deskOf(st(), id)) li.append(el('div', 'lgo', btn('Go there', () => { closeAll(); app.open({ id }); }, 'mini'), btn('Say more', () => suggest(id), 'mini'))); return li; }
  const M = sheet('messages', 'Your messages'), listed = el('ul', 'letters'); M.body.append(listed, btn('Write to everybody', () => suggest('everyone'), 'plain'));
  const keyOf = gs => gs.map(g => g.map(m => m.id+m.state+m.replyAt).join()).join('|');
  function drawLetters(force) { if (M.root.hidden && !force) return; const gs = groups().slice(0, 60), k = keyOf(gs); if (!force && k === listed.key) return; listed.key = k; listed.replaceChildren(...(gs.length ? gs.map(g => row(g)) : [el('li', 'dim', 'You have not sent anything yet. Give somebody a suggestion, and it shows here with the answer.')])); if (!M.root.hidden || force) setTimeout(() => { if (!M.root.hidden) seen(st().inbox ?? []); }, 1200); }
  function drawLately() { if (!S) return; const gs = groups().filter(g => target === 'one' ? g.some(m => m.to === aim) : target === 'floor' ? g.length > 1 : g[0].to === 'everyone').slice(0, 3), k = target+aim+keyOf(gs); more.hidden = !all().length; if (k === lately.key) return; lately.key = k; lately.replaceChildren(...gs.map(g => row(g, true))); if (!S.root.hidden && target === 'one') seen(gs.flat()); }
  const letters = () => { drawLetters(true); open(M); };

  // ---------------- something changed: a message was passed on, an answer came back
  function fresh() { drawLetters(); if (!S.root.hidden) drawLately(); marks(); }
  function take() {
    const inbox = st().inbox ?? [], before = known; known = new Set(inbox.filter(m => m.state === 'answered').map(m => m.id)); if (cur) live.update(st(), cur.c.id); status(); fresh();
    // what was answered before this visit is shown too, as long as nobody has read it
    if (!st().settled || !M.root.hidden) return; for (const m of inbox) if (isNew(m) && !(before?.has(m.id)) && !(cur && m.to === cur.c.id)) drop(card(m)); }
  setInterval(() => { marks(); if (cur) { live.update(st(), cur.c.id); follow(); } }, 1000); let lastE = 0;

  return { speak, skip, hush, suggest, talk: id => app.talk(id), act: doTo, messages: letters, take, unread, get any() { return anyNew(); }, get waits() { return !!now && now.phase !== 'end'; }, get now() { return now; }, closeAll, typing: () => document.activeElement === field, submit,
    // talk.js tells when a talk starts and ends. t: {offer, menu, still, speaking}
    attach(t) { talk = t; }, open(p) { cur = p; field.value = ''; field.placeholder = `Say something to ${first(p.c.id)}`; field.setAttribute('aria-label', field.placeholder); grow(field); live.update(st(), p.c.id); form.hidden = false; follow(); claude(); },
    // an answer that is waiting is the first thing they say
    greet(p) { const m = waiting(p.c.id)[0], q = parked[p.c.id]; if (m) deliver(p, m); else if (q) replay(p, q); return !!(m || q); }, close() { const q = now; if (q?.open && q.text && !q.own && q.phase !== 'end') { q.away = true; now = null; } hush(); cur = null; track.hidden = knock.hidden = true; up(false); if (document.activeElement === field) field.blur(); },
    // Letters go into the field, so you can simply start to write.
    key(e) { if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || !cur || e.target === field) return false; if (now && now.phase !== 'end' && /^(Space|KeyE|Enter)$/.test(e.code)) { lastE = performance.now(); skip(); return true; } if (e.code === 'KeyE' && (talk.speaking || performance.now()-lastE < 700)) { lastE = performance.now(); return false; } if (e.key.length !== 1 || !/\p{L}/u.test(e.key) || e.key === 'q') return false; field.value += e.key; field.focus({ preventScroll: true }); grow(field); return true; } };
}
