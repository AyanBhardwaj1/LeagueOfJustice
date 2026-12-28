// What somebody does this very moment, out of the live feed (status.feed, written by the front desk). Pure logic, no page access, so Node can test it.
// feed: {at, people: {<desk>: {at, kind, now, since, result, recent: [{at, kind, text, result}] newest first, hour, files: [names], code: {file, lines, at}}}, ended: [ids]}
import { hush } from './work.js';
export const QUIET = 180, KINDS = { edit: 'Writing', run: 'Running', read: 'Reading', look: 'Looking', think: 'Thinking', talk: 'Talking', wait: 'Waiting', done: 'Finished' };
const line = (v, n = 200) => { const s = typeof v === 'string' || typeof v === 'number' ? hush(String(v).slice(0, n*4)).replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').trim() : ''; return s.length > n ? s.slice(0, n-1).trimEnd()+'…' : s; };
const ms = v => { const t = typeof v === 'string' ? Date.parse(v) : NaN; return Number.isFinite(t) ? t : 0; }, kind = k => KINDS[k] ? k : 'run', list = v => Array.isArray(v) ? v : [];

const seen = new WeakMap(), NONE = { people: {} };
// "Waiting for a run to finish" alone says nothing: what they did just before comes first.
const before = (now, recent) => { const s = now === 'Waiting for a run to finish' && recent.find(s => !/^(wait|think|talk|done)$/.test(s.kind) && recent[0].at-s.at < 9e5); return s ? `${s.text.replace(/[.\s]+$/, '')}, now waiting for the run` : now; };
function clean(e) {
  const recent = list(e.recent).filter(s => s && typeof s === 'object').slice(0, 12).map(s => ({ at: ms(s.at), kind: kind(s.kind), text: line(s.text), result: line(s.result, 120) })).filter(s => s.text && s.at).sort((a, b) => b.at-a.at).filter((s, i, all) => all.findIndex(q => q.at === s.at && q.text === s.text) === i && !(/^(wait|think)$/.test(s.kind) && all[i+1]?.text === s.text));       // waiting three times in a row is one step, from when it began
  const rows = list(e.code?.lines).slice(0, 24).map(l => hush(String(l ?? '').slice(0, 800).replace(/\t/g, '  ').replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, '')).trimEnd().slice(0, 200)); while (rows.length && !rows.at(-1).trim()) rows.pop();
  const file = line(e.code?.file, 90), at = ms(e.at) || recent[0]?.at || 0; if (!at) return null;
  return { at, kind: kind(e.kind), now: before(line(e.now) || recent[0]?.text || 'Getting started', recent), since: ms(e.since), result: line(e.result, 120), recent, hour: Math.max(0, Math.floor(+e.hour || 0)), beat: list(e.beat).slice(-30).map(n => Math.max(0, Math.min(999, Math.floor(+n || 0)))), files: list(e.files).map(f => line(f, 90)).filter(Boolean).slice(0, 12),
    code: file && rows.some(l => l.trim()) ? { file, lines: rows, from: 1, changed: rows.map((_, i) => i+1), at: ms(e.code.at) } : null, age: 0, quiet: false, still: false, on: false };
}
// The person's live entry, or null when the feed says nothing about them. age: seconds since the last step. quiet: nothing for 3 minutes.
// still: quiet, but the last step had not ended, such as a long run. on: something is happening. The same object comes back until new data arrives.
export function liveOf(st, id, now = Date.now()) {
  const raw = (st?.feed ?? NONE).people?.[id]; if (!raw || typeof raw !== 'object') return null; let e = seen.get(raw); if (e === undefined) { e = clean(raw); seen.set(raw, e); } if (!e) return null;
  e.age = Math.max(0, (now-e.at)/1000); e.quiet = e.age > QUIET; e.over = e.kind === 'done' || list(st.feed.ended).includes(id); e.on = !e.quiet && !e.over; e.still = e.quiet && !e.over && e.since > 0 && e.age < 3600; return e;
}
// What is on their computer: the files with the lines just written, and the terminal. st.screens is written with the feed; without it the few lines in the feed itself are used.
const shows = new WeakMap(), whole = (v, max) => Math.max(0, Math.min(max, Math.floor(+v || 0))), row = (l, n) => hush(String(l ?? '').slice(0, n*3).replace(/\t/g, '  ').replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, '')).trimEnd().slice(0, n);
function cleanScreen(v) {
  const files = list(v.files).filter(f => f && typeof f === 'object').slice(0, 4).map(f => { const lines = list(f.lines).slice(0, 60).map(l => row(l, 200)), from = whole(f.from, 1e6) || 1, on = new Set(list(f.on).map(Number)); return { file: line(f.file, 90).replace(/\.edit\.py$/, ''), kind: line(f.file, 90), dir: line(f.dir, 120), how: line(f.how, 120), fresh: f.new === true, from, lines, changed: lines.map((_, i) => i).filter(i => on.has(i)).map(i => from+i), added: whole(f.plus, 99999), removed: whole(f.minus, 99999), at: ms(f.at) }; }).filter(f => f.file && f.lines.some(l => l.trim()));
  const term = list(v.term).filter(q => q && typeof q === 'object').slice(0, 6).map(q => ({ at: ms(q.at), what: line(q.what, 160), cmd: list(q.cmd).slice(0, 3).map(r => row(r, 180)).filter(Boolean), out: list(q.out).slice(0, 6).map(r => row(r, 170)).filter(Boolean), bad: q.bad === true, over: q.over === true })).filter(q => q.cmd.length && q.at);
  // a throwaway script of a few lines never hides the real work: the newest change with something to read comes first
  const long = f => f.lines.filter(l => l.trim()).length > 5, i = files.findIndex(long); if (i > 0) files.unshift(...files.splice(i, 1));
  return { files, term };
}
export function screenOf(st, id) {
  const raw = st?.screens?.[id], c = liveOf(st, id)?.code; let v = null; if (raw && typeof raw === 'object') { v = shows.get(raw); if (!v) { v = cleanScreen(raw); shows.set(raw, v); } if (v.files.length || (v.term.length && !c)) return v; }
  if (!c) return NOTHING; let w = shows.get(c); if (!w || w.term !== (v?.term ?? NOTHING.term)) { w = { files: [{ file: c.file, kind: c.file, dir: '', how: '', fresh: true, from: 1, lines: c.lines, changed: c.changed, added: 0, removed: 0, at: c.at }], term: v?.term ?? NOTHING.term }; shows.set(c, w); } return w;      // while a command runs the file they wrote last stays in the editor
}
const NOTHING = { files: [], term: [] };
// ---------------------------------------------------------------- time, short
export const span = s => s < 60 ? `${Math.max(1, Math.round(s))} s` : s < 3600 ? `${Math.floor(s/60)} min` : s < 86400 ? `${Math.floor(s/3600)} h` : `${Math.floor(s/86400)} d`;
export const since = s => s < 6 ? 'now' : `${span(s)} ago`;
// How things stand in a few words: "Now", "12 s ago", "Quiet for 12 min", "On this step for 8 min", "Finished"
export const pulse = e => e.over ? `Finished ${since(e.age)}` : e.still ? `On this for ${span((Date.now()-e.since)/1000)}` : e.quiet ? `Quiet for ${span(e.age)}` : e.age < 6 ? 'Now' : since(e.age);
export const forWords = (e, now = Date.now()) => e.since && !e.over && !e.still && now-e.since > 20e3 ? `for ${span((now-e.since)/1000)}` : '';
export const clock = t => t ? new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '';
// "Editing search.js" is a verb and a file; a whole sentence stays a sentence.
const TWO = /^(Editing|Writing|Reading|Running|Searching|Testing:?|Looking at the picture|Opening the guide|Running the test)\s+(\S{1,60})$/;
export function headline(e, text = e.now, k = e.kind) { const m = TWO.exec(text); if (m) return { verb: m[1].replace(/:$/, ''), thing: m[2], file: /\.\w{1,6}$/.test(m[2]) }; const verb = KINDS[k]; return { verb: text.startsWith(verb) ? '' : verb, thing: text, file: false }; }
// What came out of a run: only what was really reported, as words and as good, bad or neither.
export function outcome(e, work) {
  const text = e.result || e.recent.find(s => s.kind === 'run' && s.result)?.result || ''; if (text) return { text, bad: /\b[1-9]\d* (failed|errors?)\b|\bfail(ed|ure)?\b(?!:? 0)/i.test(text) && !/\b0 failed\b/i.test(text), good: /\bpassed\b|\bok\b|\b0 failed\b/i.test(text) };
  const c = work?.checks?.find(q => ms(q.at) > Date.now()-9e5); return c ? { text: `${c.passed} passed${c.failed ? `, ${c.failed} failed` : ''}`, name: c.name, bad: c.failed > 0, good: !c.failed } : null;
}
// The newest steps of several people in one row, three of each at most: [{id, at, kind, text}], newest first
export function ticker(st, ids, n = 9) { const out = []; for (const id of ids) { const e = liveOf(st, id); if (e) for (const s of e.recent.slice(0, 3)) out.push({ id, ...s }); } return out.sort((a, b) => b.at-a.at).slice(0, n); }
export const anyLive = (st, ids) => ids.some(id => liveOf(st, id)?.on);

// ---------------------------------------------------------------- pace
export const PACES = { quick: 'Quick', normal: 'Normal', careful: 'Careful' };
const paceIn = m => PACES[m?.pace] ? m.pace : null;
// {pace, asked}: how this person works now, and the message that asked for it when the desk has not taken it up yet
export function paceOf(st, id) {
  const a = st?.agents?.[id], own = paceIn(a) ?? 'normal'; let m = null; for (const q of list(st?.inbox)) if ((q.to === id || q.to === 'everyone') && paceIn(q) && (!m || ms(q.at) >= ms(m.at))) m = q;
  return m && m.pace !== own && ms(m.at) > Date.now()-864e5 && !(m.state !== 'new' && ms(a?.paceAt) > ms(m.at)) ? { pace: m.pace, asked: m } : { pace: own, asked: null };
}
