// Who is doing what. Reads the page's shared database when there is one, otherwise the snapshot saved beside the page.
// Desk doc: {id, agent, title, team, level: chief|lead|engineer, reportsTo: <desk>|'you', role, project, state, task, detail, progress, blocker, next, log:[{at,text}], subs:[{name,task,state}], screen, say, work, updatedAt}
// `work` is what is on their computer, see work.js. A sub may carry detail, progress, blocker, next, log, work and updatedAt too.
// Office doc: {id:'office', project, note, updatedAt}
import { ORDER } from './cast.js';
import { adopt } from './roles.js';
import { MAX, cleanWork, hush } from './work.js';
const STALE = 12*3600e3;
const list = v => Array.isArray(v) ? v : [], str = (v, n = 1200) => typeof v === 'string' ? hush(v.slice(0, n)).trim() : typeof v === 'number' ? String(v) : '', obj = v => v && typeof v === 'object';
const TEXT = ['agent', 'title', 'team', 'level', 'reportsTo', 'role', 'project', 'state', 'task', 'detail', 'blocker', 'next', 'note', 'screen', 'updatedAt', 'name', 'look', 'job', 'pace', 'floor', 'startedAt'];
// Records are written by other sessions, so tidy them once here and let the rest of the office trust them.
const logOf = v => list(v).filter(obj).slice(-24).map(l => ({ at: str(l.at, 40), text: str(l.text, 400) })).filter(l => l.text);
const SUB = ['name', 'task', 'state', 'detail', 'next', 'blocker', 'updatedAt'];
function cleanSub(s) { const o = { log: logOf(s.log), progress: s.progress ?? null, work: cleanWork(s.work) }; for (const k of SUB) o[k] = str(s[k]); return o; }
// What somebody does this moment, read from their real steps by scripts/feed.py.
const KINDS = ['edit', 'run', 'read', 'look', 'think', 'talk', 'wait', 'done'], kindOf = k => KINDS.includes(k) ? k : 'run', stepOf = s => ({ at: str(s.at, 40), kind: kindOf(s.kind), text: str(s.text, 200) });
function cleanFeed(d) { const out = {}; for (const [id, p] of Object.entries(obj(d?.people) ? d.people : {}).slice(0, 160)) if (obj(p)) out[id] = { at: str(p.at, 40), kind: kindOf(p.kind), now: str(p.now, 220), result: str(p.result, 120), since: str(p.since, 40), hour: Math.max(0, Math.round(+p.hour || 0)), beat: list(p.beat).slice(-30).map(n => Math.max(0, Math.round(+n || 0))), files: list(p.files).slice(0, 8).map(f => str(f, 80)).filter(Boolean),
  recent: list(p.recent).filter(obj).slice(0, 12).map(stepOf).filter(s => s.text), code: obj(p.code) && list(p.code.lines).length ? { file: str(p.code.file, 80), at: str(p.code.at, 40), lines: list(p.code.lines).slice(0, 20).map(l => hush(String(l ?? '').slice(0, 160)).trimEnd()) } : null }; return { at: str(d?.at, 40), people: out, ended: list(d?.ended).slice(0, 160).map(e => str(e, 60)) }; }
const cleanNote = (id, m) => ({ id, to: str(m.to, 60), kind: str(m.kind, 20) || 'suggestion', text: str(m.text, 2000), pace: str(m.pace, 20), state: str(m.state, 20) || 'new', at: str(m.at, 40), passedAt: str(m.passedAt, 40), reply: str(m.reply, 2000), replyAt: str(m.replyAt, 40) });
const told = (v, n = 0) => typeof v === 'string' ? str(v) : n > 4 || !obj(v) ? '' : Array.isArray(v) ? v.slice(0, 40).map(x => told(x, n+1)) : Object.fromEntries(Object.entries(v).slice(0, 40).map(([k, x]) => [k, told(x, n+1)]));       // their own words, cleaned like every other text
function clean(d) { const o = { ...d }; for (const k of TEXT) o[k] = str(d[k]); o.log = logOf(d.log); o.subs = list(d.subs).filter(obj).slice(0, MAX.subs).map(cleanSub); o.say = obj(d.say) ? told(d.say) : {}; o.work = cleanWork(d.work); return o; }
// st.live: connected to the shared database. st.lost: was connected and is not now. st.heard: when it last answered. st.settled: this is the real picture, not the moment before the first answer.
export async function connectStatus(url, onChange) {
  const st = { agents: {}, office: null, live: false, db: null, lost: false, heard: 0, settled: false, feed: null, screens: {}, inbox: [], crew: {} }, WAIT = [2, 5, 12, 30, 60]; let tries = 0, stop = null, again = 0, run = 0;
  const put = d => { if (!d?.id) return; if (d.id === 'office') st.office = clean(d); else { const c = clean(d); if (adopt(d.id, c)) st.agents[d.id] = c; } };
  // People nobody reported for today: the record of their steps is enough to give them a desk. It is taken anew each time, so that "finished" arrives too.
  // Whoever reported by themselves and then went home without saying so is finished as soon as the record says it.
  let own = []; const seat = () => { st.agents = {}; st.office = null; own.forEach(put); for (const [id, d] of Object.entries(st.crew)) { if (!obj(d)) continue; const a = deskOf(st, id); if (!a) put({ ...d, id }); else if (d.state === 'done' && a.state !== 'done' && Date.parse(d.updatedAt) > Date.parse(a.updatedAt)) Object.assign(a, { state: 'done', blocker: '', updatedAt: d.updatedAt }); } };
  const saved = async () => { try { const r = await fetch(url, { cache: 'no-cache' }); if (!r.ok || st.live) return; const s = await r.json(); own = Object.entries(s.agents || {}).filter(([, d]) => obj(d)).map(([id, d]) => ({ ...d, id })); if (s.office) own.push({ ...s.office, id: 'office' }); if (s.live) { st.feed = cleanFeed(s.live); st.crew = obj(s.crew) ? s.crew : {}; st.screens = obj(s.screens) ? s.screens : {}; } seat(); } catch {} };
  await saved(); if (!window.claude?.use) st.settled = true; onChange(st);
  setInterval(async () => { if (!st.db && !document.hidden) await saved(); onChange(st); }, 60000);     // ages move on, quiet desks become free, and a local report is read again
  const drop = () => { st.live = false; st.lost = st.heard > 0; onChange(st); };
  function listen() { clearTimeout(again); const me = ++run; try { stop?.(); } catch {} stop = null; const later = () => { if (me !== run) return; drop(); again = setTimeout(listen, WAIT[Math.min(tries++, WAIT.length-1)]*1000); };
    try { stop = st.db.collection('agents').onSnapshot(snap => { if (me !== run) return; tries = 0; const sure = !snap.metadata?.fromCache; own = snap.docs.map(d => ({ id: d.id, ...d.data() })); seat(); if (sure || snap.docs.length) st.settled = true; if (sure) { st.live = true; st.lost = false; st.heard = Date.now(); } onChange(st); }, later); } catch { later(); } }
  // The two quick ones: what everybody does this moment, and the messages of the founder. Each comes back by itself after a break.
  function follow(name, take, wait = 3) { let off = null; const again = () => { try { off?.(); } catch {} off = null; setTimeout(() => follow(name, take, Math.min(60, wait*2)), wait*1000); };
    try { off = st.db.collection(name).onSnapshot(snap => { wait = 3; if (!snap.metadata?.fromCache) st.heard = Date.now(); take(snap.docs); onChange(st); }, again); } catch { again(); } }
  const quick = () => { follow('live', docs => { for (const d of docs) { const v = d.data(); if (d.id === 'feed') st.feed = cleanFeed(v); if (d.id === 'screens') st.screens = obj(v?.people) ? v.people : {}; if (d.id === 'crew') { st.crew = obj(v?.people) ? v.people : {}; seat(); } } });
    follow('inbox', docs => { st.inbox = docs.map(d => cleanNote(d.id, d.data() ?? {})).sort((a, b) => a.at.localeCompare(b.at)).slice(-200); }); };
  st.send = async m => { if (!st.db || st.lost) throw new Error('The office is not connected right now, so the message was not sent. Try again in a moment.'); const id = `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    try { await st.db.doc(`inbox/${id}`).set({ to: String(m.to), kind: String(m.kind || 'suggestion'), text: String(m.text || '').slice(0, 2000), pace: String(m.pace || ''), at: new Date().toISOString(), state: 'new', by: 'founder' }); } catch { throw new Error('The message could not be sent. Try again in a moment.'); } return id; };
  addEventListener('offline', () => { if (st.db) drop(); }); addEventListener('online', () => { if (st.db) { tries = 0; listen(); } }); document.addEventListener('visibilitychange', () => { if (!document.hidden && st.lost) { tries = 0; listen(); } });
  (async () => { for (let i = 0; window.claude?.use && !st.db; i++) { try { st.db = await window.claude.use('db') ?? null; } catch {} if (st.db) { listen(); quick(); return; } if (i > 2) break; await new Promise(r => setTimeout(r, 1500*(i+1))); } if (!st.settled) { st.settled = true; onChange(st); } })();
  return st;
}
// The desk's current record, or null when nobody has reported from it in half a day.
export const deskOf = (st, id) => { const a = st.agents[id]; return a && Date.now()-Date.parse(a.updatedAt) < STALE ? a : null; };
// What somebody does this moment, or null. quiet: nothing came in for three minutes.
export function feedOf(st, id) { const p = st.feed?.people[id]; if (!p) return null; const age = Math.max(0, (Date.now()-Date.parse(p.at))/1000); return { ...p, age: isFinite(age) ? age : 1e9, quiet: !(age < 180) && !p.since }; }
export { list, clean };
export const helpers = a => list(a?.subs).slice(0, 5);
export const everyone = a => list(a?.subs);      // all helpers, not only the ones that fit around the desk
export const busy = a => !!a && a.state !== 'done';
export const pct = a => Math.min(100, Math.max(0, Math.round(+a?.progress || 0)));
export const known = a => !!a && a.progress !== undefined && a.progress !== null && a.progress !== '';      // nobody gave a number: then none is shown, a made-up 0% would be wrong
export function summary(st) {
  const on = ORDER.map(i => deskOf(st, i)).filter(busy), seated = new Set(on.map(a => a.agent)), h = on.reduce((n, a) => n+everyone(a).filter(s => s.state !== 'done' && !seated.has(s.name)).length, 0), projects = [...new Set(on.map(a => a.project).filter(Boolean))];
  return { agents: on.length, helpers: h, projects: projects.length ? projects : st.office?.project ? [st.office.project] : [] };
}
const join = a => a.length < 2 ? a.join('') : a.length === 2 ? a.join(' and ') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`;
export function headline(st) { const s = summary(st); if (!s.agents) return 'Nobody is checked in right now. The desks fill up when a session starts work.'; return `${s.agents} ${s.agents === 1 ? 'person' : 'people'}${s.helpers ? ` and ${s.helpers} ${s.helpers === 1 ? 'helper' : 'helpers'}` : ''} working${s.projects.length ? ` on ${join(s.projects)}` : ''}.`; }
export function ago(iso) { const s = (Date.now()-Date.parse(iso))/1000; if (!isFinite(s)) return 'no report yet'; if (s < 50) return 'just now'; if (s < 3000) return `${Math.max(1, Math.round(s/60))} min ago`; if (s < 80000) return `${Math.round(s/3600)} h ago`; return `${Math.round(s/86400)} d ago`; }
export const STATES = { working: 'Working', done: 'Done', blocked: 'Stuck', waiting: 'Waiting', reviewing: 'Checking' };
export const stateText = a => a ? `${STATES[a.state] || 'Working'}, ${ago(a.updatedAt)}` : 'Free desk';
