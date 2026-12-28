// The page "Live" on a monitor, a workstation to look over somebody's shoulder: what they do this moment, the code being written, their terminal, their steps.
// Built once and then only touched where something changed, so nothing jumps while you look. All of it comes from the live feed; what is not there is left out.
import { liveOf, screenOf, pulse, outcome, clock, paceOf, since } from './live.js';
import { paceName, paceWords } from './actions.js';
import { createEditor } from './editor.js';
import { el, btn } from './ui.js';
const put = (e, text) => { if (e.textContent !== text) e.textContent = text; }, hide = (e, v) => { if (e.hidden !== v) e.hidden = v; }, sign = s => `${s.at}|${s.text}`, cls = (e, c, v) => e.classList.toggle(c, !!v);

// The short line "Now: Editing search.js, 12 s ago", for the desk page and the conversation. update() returns whether there is one.
export function liveLine() { const dot = el('i', 'lpulse'), what = el('span', 'lwhat'), age = el('span', 'lage'), node = el('p', 'liveline', dot, what, age); return { node, update(st, id) { const e = liveOf(st, id); hide(node, !e); if (!e) return false; cls(dot, 'on', e.on); cls(node, 'old', !e.on && !e.over); put(what, e.over ? 'Finished' : e.now); put(age, e.over ? pulse(e).slice(9) : pulse(e)); return true; } }; }

const PATH = { edit: 'M4 20h4L19 9l-4-4L4 16v4Zm9-13 4 4', run: 'm5 6 6 6-6 6m8 0h6', read: 'M5 4h9l5 5v11H5V4Zm3 9h8m-8 4h6', look: 'M3 5h18v14H3V5Zm0 11 5-5 4 4 3-3 6 5', think: 'M9 18h6m-5 3h4M12 3a6 6 0 0 0-3 11v1h6v-1a6 6 0 0 0-3-11Z', talk: 'M4 5h16v11H9l-5 4V5Z', wait: 'M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z', done: 'm5 13 4 4L19 7' };
function sign_(kind) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', PATH[kind] ?? PATH.run); s.append(p); return s; }
const time = s => { s = Math.max(0, Math.floor(s)); const m = Math.floor(s/60); return m < 60 ? `${m}:${String(s%60).padStart(2, '0')}` : `${Math.floor(m/60)} h ${m%60} min`; };
const DOING = { read: 'is reading', look: 'is looking at something', talk: 'is talking to somebody', think: 'is thinking', wait: 'is waiting', run: 'has something running', edit: 'is writing' };
const tone = text => /\b[1-9]\d* (failed|errors?)\b|\bError\b|^FAIL|✗/i.test(text) ? 'bad' : /\bpassed\b|^ok\b|✓/i.test(text) ? 'good' : '';

// chat: suggest(id), act(name, id), talk(id), may be missing. get(): the record of the desk, the name, and helper: whom a helper works for (helpers have no steps of their own here).
export function createLivePage({ get, chat }) {
  const { id } = get(), can = !!chat();
  // on top: what they do this moment
  const badge = el('span', 'nowicon'), word = el('b'), age = el('span', 'lage'), head = el('h3'), job = el('p', 'ljob'), watch = el('strong'), watchName = el('span'), clockBox = el('div', 'nowclock', watch, watchName), beat = el('div', 'beat'), beatBox = el('div', 'beatbox', beat, el('span', '', 'last hour'));
  const now = el('div', 'nowbar', badge, el('div', 'nowtext', el('div', 'nowline', word, age), head, job), clockBox, beatBox);
  // the editor and the terminal
  const editor = createEditor(), term = el('ol', 'tlist'), termBox = el('section', 'term', el('h4', '', 'Terminal', el('span', 'thost')), term), empty = el('div', 'noscreen', el('b'), el('p')), work = el('div', 'deskwork', editor.node, termBox, empty);
  // the steps, and what you can say about them
  const hour = el('span', 'lhour'), result = el('div', 'lresult'), ol = el('ol', 'lsteps'), paceText = el('span'), normal = btn('Back to normal', () => chat()?.act('normal', id), 'lnormal'), pace = el('p', 'lpace', paceText, normal);
  const both = () => [btn('Talk', () => chat()?.talk(id), 'ltalk'), btn('Give a suggestion', () => chat()?.suggest(id), 'lsuggest')];
  const side = el('aside', 'deskside', el('h4', '', 'Steps', hour), result, ol, el('div', 'lacts', ...(can ? both() : []), pace)), none = el('div', 'mnone', el('b'), el('p'), can ? el('div', 'lacts', ...both()) : null), full = el('div', 'desk', now, work, side), node = el('div', 'plivewrap', full, none);
  ol.setAttribute('aria-label', 'Last steps, newest first'); term.setAttribute('aria-label', 'Last commands, newest first'); beat.setAttribute('role', 'img');
  let first = true, last = -1, kind = '', beats = '', had = null;

  // lists that grow at the top: known rows stay where they are, new ones slide in
  function grow(list, items, make, change) {
    const have = new Map([...list.children].map(li => [li.key, li])), top = list.scrollTop, before = list.scrollHeight, fresh = []; let at = list.firstElementChild;
    for (const s of items) { const k = s.cmd ? `${s.at}|${s.cmd[0]}` : sign(s); let li = have.get(k); if (li) { have.delete(k); change?.(li, s); if (li === at) { at = at.nextElementSibling; continue; } } else { li = make(s); li.key = k; if (!first) li.classList.add('in'); fresh.push(li); } list.insertBefore(li, at); }
    for (const li of have.values()) li.remove(); if (fresh.length && !first && top > 6) { fresh.forEach(li => li.classList.remove('in')); list.scrollTop = top+list.scrollHeight-before; }
  }
  const step = s => { const b = el('span', 'sicon', sign_(s.kind)); return el('li', `k-${s.kind}`, el('div', '', b, el('span', 'stext', s.text, s.result ? el('em', '', s.result) : ''), el('time', '', clock(s.at)))); };
  const answer = (li, q) => { const k = `${q.over}|${q.out.length}|${q.out.at(-1)}`; if (li.sign === k) return; li.sign = k; li.out.replaceChildren(...q.out.map(r => el('div', tone(r), r)), !q.over ? el('div', 'busy', 'running') : q.out.length ? '' : el('div', 'dim', 'no output')); cls(li, 'fails', q.bad); };
  const run = q => { const out = el('div', 'tout'), li = el('li', '', el('div', '', el('p', 'twhat', q.what, el('time', '', clock(q.at))), ...q.cmd.map((r, i) => el('code', i ? 'more' : '', r)), out)); li.out = out; answer(li, q); return li; };

  function update(t) {
    const { st, helper, name, a } = get(), e = helper ? null : liveOf(st, id); hide(none, !!e); hide(full, !e);
    if (!e) { put(none.firstChild, helper ? 'No steps of their own' : 'Nothing live yet'); put(none.children[1], helper ? `${name} helps ${helper}. What helpers do is reported by the person they work for.` : `The steps of ${name} run in here by themselves as soon as there are any. The last report is on the page Task.`); return; }
    const k = e.over ? 'done' : e.kind; if (k !== kind) { kind = k; badge.replaceChildren(sign_(k)); } cls(full, 'old', !e.on); cls(badge, 'on', e.on);
    put(word, e.over ? 'Finished' : e.still ? 'Still at it' : e.quiet ? 'Quiet' : 'Working now'); put(age, e.over ? pulse(e).slice(9) : e.quiet && !e.still ? `last step ${since(e.age)}` : ''); hide(age, !age.textContent); put(head, e.over ? a?.task || 'Finished' : e.now); head.title = head.textContent; put(job, a?.task && !e.over ? a.task : ''); hide(job, !job.textContent);
    const on = e.since && !e.over ? (Date.now()-e.since)/1000 : -1; put(watch, on >= 0 ? time(on) : ''); put(watchName, on >= 0 ? 'on this step' : ''); hide(clockBox, on < 0);
    const b = e.beat.join(); hide(beatBox, !e.beat.some(Boolean)); if (b !== beats) { beats = b; const top = Math.max(4, ...e.beat); if (beat.childElementCount !== e.beat.length) beat.replaceChildren(...e.beat.map(() => el('i'))); e.beat.forEach((n, i) => { beat.children[i].style.setProperty('--h', n ? Math.max(.12, n/top) : 0); }); beat.setAttribute('aria-label', `${e.hour} steps in the last hour`); }
    const v = screenOf(st, id), any = v.files.length || v.term.length; hide(editor.node, !v.files.length); hide(termBox, !v.term.length); hide(empty, !!any); cls(work, 'both', v.files.length && v.term.length); if (!any) { put(empty.firstChild, 'No code on this screen'); put(empty.lastChild, e.over ? `${name} has finished this job. The last steps are listed here too, and a message wakes them up again.` : e.quiet && !e.still ? `${name} is between two steps. As soon as a file is written or a command runs, it shows here.` : `${DOING[e.kind] ? `${name} ${DOING[e.kind]}` : `${name} is busy`}: ${e.now.replace(/[.:]$/, '')}. As soon as a file is written or a command prints something, it shows here.`); }
    if (v !== had) { had = v; if (v.files.length) editor.set(v.files); grow(term, v.term, run, answer); }
    const res = outcome(e, a?.work), r = res && e.on ? `${res.text}` : ''; if (result.sign !== r) { result.sign = r; result.replaceChildren(...(r ? [el('strong', '', res.text), el('span', '', res.name || 'Last test run')] : [])); result.className = `lresult ${res?.bad ? 'bad' : res?.good ? 'good' : ''}`; } hide(result, !r);
    put(hour, e.hour ? `${e.hour} in the last hour` : ''); grow(ol, e.recent, step);
    const p = paceOf(st, id), waiting = p.asked && p.asked.state === 'new'; put(paceText, `Pace: ${paceName(p.pace).toLowerCase()}. ${waiting ? 'Asked just now, on its way.' : p.asked ? `Passed on${p.asked.passedAt ? ` at ${clock(Date.parse(p.asked.passedAt))}` : ''}.` : `${paceWords[p.pace]}.`}`); hide(normal, p.pace === 'normal' || !can); first = false;
  }
  return { node, update, box: editor.box, free: editor.free, tick(t) { const s = Math.floor(t); if (s !== last) { last = s; update(t); } editor.tick(t); } };
}
