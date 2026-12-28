// The chain of command: You, the chief, team leads, engineers, helpers. Real records decide it; defaults only fill gaps.
import { CAST, ORDER } from './cast.js';
import { deskOf, helpers, pct, known } from './status.js';
import { ROLES, jobOf } from './roles.js';
const DEFAULT = {
  chief: ['Chief of Staff', 'Leadership', 'chief', 'you'], iris: ['Head of Design', 'Design', 'lead', 'chief'], dex: ['Head of Engineering', 'Engineering', 'lead', 'chief'], pax: ['Head of Quality', 'Quality', 'lead', 'chief'],
  juniper: ['Designer', 'Design', 'engineer', 'iris'], noor: ['Engineer', 'Engineering', 'engineer', 'dex'], sol: ['Engineer', 'Engineering', 'engineer', 'dex'],
};
const usual = (id, a) => { const r = ROLES[jobOf(a ?? { job: CAST[id]?.job })]; return [r.title, r.team, r.level, 'chief']; };      // everybody who came later: what their job usually is
const txt = v => typeof v === 'string' && v.trim() ? v.trim() : null;
export function buildOrg(st, ids = ORDER) {
  const N = {}; ids.forEach(id => { const a = deskOf(st, id), d = DEFAULT[id] ?? usual(id, a); N[id] = { id, a, name: CAST[id].name, first: CAST[id].name.split(' ')[0], job: a?.job || CAST[id].job || '', pace: txt(a?.pace) ?? 'normal', title: txt(a?.title) ?? txt(a?.role) ?? d[0], role: txt(a?.role), team: txt(a?.team) ?? d[1], level: txt(a?.level) ?? d[2], boss: txt(a?.reportsTo) ?? d[3], subs: helpers(a), reports: [] }; });
  const top = N.chief ? 'chief' : 'you';
  for (const n of Object.values(N)) { if (n.boss !== 'you' && (!N[n.boss] || n.boss === n.id)) n.boss = n.id === 'chief' ? 'you' : top; }
  for (const n of Object.values(N)) { const seen = new Set([n.id]); let b = n.boss; while (b !== 'you' && !seen.has(b)) { seen.add(b); b = N[b].boss; } if (b !== 'you') n.boss = n.id === 'chief' ? 'you' : N.chief?.boss === 'you' ? 'chief' : 'you'; }   // no loops
  ids.forEach(id => { if (N[id].boss !== 'you') N[N[id].boss].reports.push(N[id]); });
  const LEVEL = { chief: 0, lead: 1, engineer: 2 };
  for (const n of Object.values(N)) n.reports.sort((a, b) => (LEVEL[a.level] ?? 2)-(LEVEL[b.level] ?? 2));      // leads first; otherwise as they came
  const roots = ids.map(i => N[i]).filter(n => n.boss === 'you');
  for (const n of Object.values(N)) { const lead = Object.values(N).find(m => m.team === n.team && m.level !== 'engineer') ?? n; n.color = CAST[n.id].color; n.teamColor = CAST[lead.id].color; }
  return { N, roots };
}
export const below = n => n.reports.flatMap(r => [r, ...below(r)]);
export const bossName = (org, n) => n.boss === 'you' ? 'you' : org.N[n.boss].name;
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
const dot = s => { s = String(s || '').trim(); return !s || /[.!?…]$/.test(s) ? s : s+'.'; };
export const stuckBelow = n => below(n).filter(r => r.a?.state === 'blocked');
export function rundown(n) {     // what everyone underneath is really doing, problems first
  const all = below(n), on = all.filter(r => r.a), stuck = stuckBelow(n), free = all.filter(r => !r.a), out = [];
  if (!on.length) return ['Nobody on my side has checked in yet, so there is nothing honest I can tell you.'];
  const done = on.filter(r => r.a.state === 'done').length, h = on.reduce((k, r) => k+r.subs.filter(s => s.state !== 'done').length, 0);
  if (on.length === done) out.push(done === 1 ? 'Nothing is moving right now.' : 'Everyone who checked in is finished.'); else out.push(`${plural(on.length-done, 'person is', 'people are')} working${h ? `, with ${plural(h, 'helper', 'helpers')}` : ''}${done ? `, and ${done} ${done === 1 ? 'is' : 'are'} finished` : ''}.`);
  for (const r of stuck) out.push(`${r.first} is stuck${known(r.a) ? ` at ${pct(r.a)} percent` : ''}. ${dot(r.a.blocker || r.a.task)}`);
  for (const r of on) if (!stuck.includes(r)) out.push(r.a.state === 'done' ? `${r.first} is finished: ${dot(r.a.task)}` : `${r.first} is ${known(r.a) ? `at ${pct(r.a)} percent${r.a.state === 'waiting' ? ' and waiting' : r.a.state === 'reviewing' ? ' and checking the result' : ''}` : r.a.state === 'waiting' ? 'waiting' : r.a.state === 'reviewing' ? 'checking the result' : 'on this'}: ${dot(r.a.task || 'still getting set up')}`);
  if (free.length) out.push(`${free.map(r => r.first).join(', ').replace(/, ([^,]*)$/, ' and $1')} ${free.length === 1 ? 'has' : 'have'} a free desk.`);
  return out;
}
