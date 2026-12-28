// What changed: since the last visit, and while the page is open. Compares short digests of the desks; everything said here comes from the records.
import { CAST } from './cast.js';
import { deskOf, everyone } from './status.js';
const works = a => [[a, -1, ''], ...everyone(a).map((s, i) => [s, i, s.name])], keyOf = p => p.key || `${p.src.slice(0, 80)}|${p.at}`, setOf = c => `${c.name}|${c.at}|${c.passed}|${c.failed}`;
// {desk: {who, state, task, stuck, pics: [], checks: []}}, small enough to keep in localStorage
export function digest(st, ids) {
  const o = {}; for (const id of ids) { const a = deskOf(st, id); if (!a) continue; const w = works(a).map(([x]) => x.work).filter(Boolean);
    o[id] = { who: a.agent, state: a.state, task: a.task.slice(0, 200), stuck: a.state === 'blocked' ? (a.blocker || a.task).slice(0, 200) : '', pics: [...new Set(w.flatMap(x => x.pictures.map(keyOf)))].slice(0, 60), checks: [...new Set(w.flatMap(x => x.checks.map(setOf)))].slice(0, 60) }; }
  return o; }
export const goodDigest = d => d && typeof d === 'object' && !Array.isArray(d) && Object.values(d).every(v => v && typeof v === 'object' && Array.isArray(v.pics) && Array.isArray(v.checks)) ? d : null;
const RANK = { stuck: 0, failed: 1, done: 2, moving: 3, pictures: 4, checks: 5 }, n = (k, a, b = a+'s') => `${k} ${k === 1 ? a : b}`;
// [{id, kind, head, text, open: {tab, sub, pic}}], problems first
export function changes(old, st, ids) {
  const out = []; for (const id of ids) { const a = deskOf(st, id); if (!a) continue; const b = old?.[id], first = CAST[id].name, add = (kind, head, text, open) => out.push({ id, kind, head, text, open });
    const now = digest(st, [id])[id];
    if (now.state === 'blocked' && now.stuck !== b?.stuck) add('stuck', `${first} is stuck`, a.blocker || a.task, { tab: 'now' });
    else if (now.state === 'done' && (b?.state !== 'done' || b.task !== now.task)) add('done', `${first} is finished`, a.task, { tab: 'now' });
    else if (b?.state === 'blocked' && now.state !== 'blocked' && now.state !== 'done') add('moving', `${first} is moving again`, a.task, { tab: 'now' });
    const seen = new Set(b?.pics), fresh = new Map(); works(a).forEach(([x, sub, who]) => x.work?.pictures.forEach((p, pic) => { const k = keyOf(p); if (!seen.has(k) && !fresh.has(k)) fresh.set(k, { p, sub, pic, who }); }));
    if (fresh.size) { const f = [...fresh.values()].sort((q, r) => (r.p.at || '').localeCompare(q.p.at || ''))[0]; add('pictures', `${n(fresh.size, 'new picture')} from ${first}`, [f.p.caption, f.who].filter(Boolean).join(', '), { tab: 'pictures', sub: f.sub, pic: f.pic }); }
    const had = new Set(b?.checks), sets = new Map(); works(a).forEach(([x, sub]) => x.work?.checks.forEach(c => { const k = setOf(c); if (!had.has(k) && !sets.has(k)) sets.set(k, { c, sub }); }));
    if (sets.size) { const all = [...sets.values()], bad = all.reduce((k, q) => k+q.c.failed, 0), ok = all.reduce((k, q) => k+q.c.passed, 0), f = all.find(q => q.c.failed) ?? all[0]; add(bad ? 'failed' : 'checks', bad ? `${n(bad, 'check')} failed at ${first}'s desk` : `${n(ok, 'check')} passed at ${first}'s desk`, bad ? `${f.c.name}, ${ok} passed` : f.c.name, { tab: 'checks', sub: f.sub }); } }
  return out.sort((x, y) => RANK[x.kind]-RANK[y.kind]); }
