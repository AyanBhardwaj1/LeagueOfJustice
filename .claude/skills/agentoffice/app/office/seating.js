// Who sits where. Up to seven people share one floor; more people get floors by team, with the chief's floor on top. No page access in here, so Node can test it.
import { CAST } from './cast.js';
import { buildOrg } from './org.js';
import { deskOf } from './status.js';
export const SLOTS = ['chief', 'iris', 'dex', 'noor', 'sol', 'juniper', 'pax'], FIRST = [...SLOTS];      // the glass room first, then the desks from left to right. The first seven people are named after their places.
const FULL = SLOTS.length, TOP = '(top)', TOPJOBS = new Set(['chief', 'pm', 'cse', 'hr', 'frontdesk']), LEVEL = { chief: 0, lead: 1, engineer: 2 }, rank = l => LEVEL[l] ?? 2;
const TEAMS = ['Product', 'Engineering', 'Design', 'Art', 'Story', 'Data', 'Customers', 'Quality', 'People'];      // from just under the top floor downwards; teams with other names come after these
// How a floor looks: see STYLES in styles.js. A team keeps its colours if nobody else has them.
const LIKES = { __proto__: null, Leadership: 'emerald', Product: 'mustard', Engineering: 'cobalt', Design: 'terracotta', Art: 'blush', Story: 'plum', Data: 'slate', Customers: 'sand', Quality: 'sage', People: 'blush' }, STYLE = ['cobalt', 'terracotta', 'sage', 'plum', 'mustard', 'slate', 'sand', 'blush', 'emerald', 'petrol'];
const ROOMS = { __proto__: null };      // team: room, once there is more than one room (assets/floors)
const place = t => { const i = TEAMS.indexOf(t); return i < 0 ? TEAMS.length : i; }, by = (...f) => (a, b) => { for (const g of f) { const x = g(a), y = g(b); if (x < y) return -1; if (x > y) return 1; } return 0; };
const bare = s => (s ?? '').replace(/ [A-H]$/, ''), hash = s => { let h = 7; for (const c of s) h = (h*31+c.charCodeAt(0)) >>> 0; return h; };

// Everybody who has reported in the last half day, as { id, group, level, team, boss, reports }
function crew(st) {
  const ids = Object.keys(st.agents ?? {}).filter(id => CAST[id] && deskOf(st, id)); if (!ids.length) return [];
  const org = buildOrg(st, ids).N;
  return ids.map(id => { const n = org[id], own = typeof n.a.floor === 'string' ? n.a.floor.trim().slice(0, 40) : ''; return { id, level: n.level, team: n.team, boss: n.boss, reports: n.reports.length, age: String(n.a.startedAt ?? '~'), group: own || (id === 'chief' || n.level === 'chief' || TOPJOBS.has(n.job) || n.team === 'Leadership' ? TOP : n.team) }; }).sort(by(p => rank(p.level), p => p.age, p => FIRST.indexOf(p.id) < 0 ? 9 : FIRST.indexOf(p.id), p => p.id));
}
// A team of more than seven is split along its leads, so that people who work for the same lead stay together.
function parts(g) {
  if (g.list.length <= FULL) return [{ ...g, part: '' }]; const inside = new Set(g.list.map(p => p.id)), sub = new Map();
  for (const p of g.list) { let head = p; for (let k = 0; k < 9 && inside.has(head.boss) && g.list.find(q => q.id === head.boss).boss !== head.id; k++) { const up = g.list.find(q => q.id === head.boss); if (up.reports >= g.list.length-1) break; head = up; } (sub.get(head.id) ?? sub.set(head.id, []).get(head.id)).push(p); }
  const boxes = [], n = Math.ceil(g.list.length/FULL); for (const s of [...sub.values()].sort(by(a => -a.length))) for (let i = 0; i < s.length; i += FULL) { const piece = s.slice(i, i+FULL), b = boxes.filter(b => b.length+piece.length <= FULL).sort(by(b => -b.length))[0]; if (b) b.push(...piece); else if (boxes.length < n) boxes.push([...piece]); else for (const p of piece) (boxes.find(b => b.length < FULL) ?? boxes[boxes.push([])-1]).push(p); }
  return boxes.map((list, i) => ({ ...g, list, part: boxes.length > 1 ? ` ${'ABCDEFGH'[i] ?? i+1}` : '' }));
}
// All from the start: teams as floors, small teams together
function plan(all) {
  if (all.length <= FULL && !all.some(p => p.group !== TOP && p.group !== p.team)) return [{ key: 'main', only: true, groups: [], list: all }];
  const groups = new Map(); for (const p of all) (groups.get(p.group) ?? groups.set(p.group, { name: p.group, list: [] }).get(p.group)).list.push(p);
  const top = groups.get(TOP) ?? { name: TOP, list: [] }; groups.delete(TOP); let extra = top.list.splice(FULL);       // more leaders than chairs: the rest sit with their own teams
  for (const p of extra) (groups.get(p.team) ?? groups.set(p.team, { name: p.team, list: [] }).get(p.team)).list.push(p);
  const cut = [...groups.values()].sort(by(g => place(g.name), g => g.name)).flatMap(parts), floors = [];
  for (const g of cut.sort(by(g => -g.list.length, g => place(g.name), g => g.name))) { const f = floors.filter(f => f.list.length+g.list.length <= FULL && f.groups.length < 3).sort(by(f => -f.list.length))[0]; if (f && g.list.length < 5) { f.groups.push(g.name+g.part); f.list.push(...g.list); } else floors.push({ key: g.name+g.part, groups: [g.name+g.part], list: [...g.list] }); }
  floors.sort((a, b) => place(bare(b.groups[0]))-place(bare(a.groups[0])) || (a.key < b.key ? 1 : -1));
  if (top.list.length) { const small = floors.find(f => f.list.length <= 2 && f.list.length+top.list.length <= FULL); if (small && floors.length > 1) { floors.splice(floors.indexOf(small), 1); floors.push({ key: TOP, groups: ['Leadership', ...small.groups], list: [...top.list, ...small.list] }); } else floors.push({ key: TOP, groups: ['Leadership'], list: top.list }); }
  return floors;
}
// Chairs on one floor. Whoever has one keeps it; the lead gets the glass room; the first seven like their own places.
function chairs(f, had) {
  const seats = {}, open = new Set(SLOTS), sit = (p, s) => { seats[s] = p.id; open.delete(s); p.done = true; }; f.list.forEach(p => { p.done = false; });
  for (const p of f.list) { const h = had?.get(p.id); if (h?.key === f.key && open.has(h.slot)) sit(p, h.slot); }
  const rest = () => f.list.filter(p => !p.done), lead = rest().filter(p => rank(p.level) < 2).sort(by(p => p.id === 'chief' ? 0 : 1, p => rank(p.level), p => -p.reports))[0];
  if (lead && open.has('chief') && !(f.only && lead.id !== 'chief' && FIRST.includes(lead.id))) sit(lead, 'chief');
  for (const p of rest()) if (open.has(p.id)) sit(p, p.id);
  const teams = [...new Set(f.list.map(p => p.team))]; for (const p of rest().sort((a, b) => teams.indexOf(a.team)-teams.indexOf(b.team))) { const s = SLOTS.find(s => s !== 'chief' && open.has(s)) ?? 'chief'; sit(p, s); }
  if (f.only) for (const id of FIRST) if (open.has(id) && !f.list.some(p => p.id === id)) { seats[id] = id; open.delete(id); }       // on a single floor the first seven are always in, even with nothing to do
  return seats;
}
function dress(floors) { const used = new Set(floors.map(f => f.style).filter(Boolean)); for (const f of [...floors].reverse()) { if (f.style) continue; if (f.only) { f.style = 'teal'; continue; } const team = f.key === TOP ? 'Leadership' : bare(f.groups[0]), like = LIKES[team]; const from = hash(f.key)%STYLE.length; f.style = like && !used.has(like) ? like : Array.from(STYLE, (_, i) => STYLE[(from+i)%STYLE.length]).find(s => !used.has(s) && !Object.values(LIKES).includes(s)) ?? Array.from(STYLE, (_, i) => STYLE[(from+i)%STYLE.length]).find(s => !used.has(s)) ?? STYLE[from]; used.add(f.style); }
  for (const f of floors) f.room ??= ROOMS[f.key === TOP ? 'Leadership' : bare(f.groups[0])] ?? 'studio'; }

// What is written on the wall and in the lift: one or two words. The biggest team gives the name, the second one is added when both are short.
const SHORT = { __proto__: null, 'Agent Office': 'Office tools' }, brief = g => { const t = SHORT[g] ?? g; return t.length > 16 ? t.split(/ (?:and|&) |, /)[0] : t; };
function names(floors) { const used = new Set(), out = new Map(); for (const f of [...floors].reverse()) { if (f.only) { out.set(f, 'Main floor'); continue; } if (f.key === TOP) { used.add('Leadership'); out.set(f, 'Leadership'); continue; }
    const n = [...new Set(f.groups.map(bare))].map(g => [g, f.list.filter(p => (p.group === TOP ? p.team : p.group) === g).length]).sort((a, b) => b[1]-a[1]), [a, b] = n.map(([g]) => brief(g)), both = n[1]?.[1] > 1 && `${a} and ${b[0].toLowerCase()}${b.slice(1)}`, free = t => t && t.length <= 18 && !used.has(t);
    const lead = f.list.filter(p => rank(p.level) < 2).sort(by(p => -p.reports))[0], name = [both, ...n.map(([g]) => brief(g)), lead && `${CAST[lead.id].name.split(' ')[0]}'s team`, `More ${a[0].toLowerCase()}${a.slice(1)}`].find(free) ?? [3, 4, 5, 6, 7, 8, 9].map(k => `${a} ${k}`).find(free) ?? `${a} ${out.size+1}`; used.add(name); used.add(a); out.set(f, name); }
  return out; }

let memory = null;       // [{ key, groups, only, style, room, seats, real: ids that reported }] from the last time, so that nobody has to move
export const forget = () => { memory = null; };
export function seating(st) {
  const all = crew(st), had = new Map(); for (const f of memory ?? []) for (const s in f.seats) if (f.real.has(f.seats[s])) had.set(f.seats[s], { key: f.key, slot: s }); const kept = all.filter(p => had.has(p.id)).length; let floors;
  const was = memory && kept*2 > had.size ? memory : null, room = was?.[0]?.only && all.length > FULL ? null : was;
  if (!room) floors = plan(all); else {
    // some came, some left: everybody who has a chair keeps it, new people fill free chairs with their team, and only then a new floor opens
    floors = room.map(f => ({ ...f, groups: [...f.groups], list: all.filter(p => had.get(p.id)?.key === f.key) })); const fresh = [];
    for (const p of all) { if (had.has(p.id) && floors.some(f => f.list.includes(p))) continue; const own = f => f.only || (p.group === TOP ? f.key === TOP : f.groups.some(g => g === p.group || bare(g) === p.group)); const f = floors.find(f => own(f) && f.list.length < FULL); if (f) f.list.push(p); else fresh.push(p); }
    for (const p of fresh) { const name = p.group === TOP ? p.team : p.group; let f = floors.filter(f => f.list.length < FULL && f.list.length > 0 && f.key !== TOP && (f.groups.includes(name) || f.groups.length < 3 && f.list.length < 5)).sort(by(f => f.groups.includes(name) ? 0 : 1, f => f.list.length))[0]; if (f) { f.list.push(p); if (!f.groups.includes(name)) f.groups.push(name); } else { let key = name, k = 2; while (floors.some(f => f.key === key)) key = `${name} ${k++}`; const at = floors.findIndex(f => f.key === TOP), n = { key, groups: [name], list: [p] }; at < 0 ? floors.push(n) : floors.splice(at, 0, n); } }
    floors = floors.filter(f => f.only || f.list.length); if (!floors.length) floors = plan(all); }
  dress(floors); const called = names(floors), out = { floors: [], where: {} };
  floors.forEach((f, i) => { f.seats = chairs(f, room && had); const ids = SLOTS.map(s => f.seats[s]).filter(Boolean), teams = f.only ? [...new Set(f.list.map(p => p.team))] : f.groups, n = i+1; for (const s in f.seats) out.where[f.seats[s]] = { floor: n, slot: s }; out.floors.push({ n, key: f.key, name: called.get(f), teams, ids, seats: f.seats, style: f.style, room: f.room, top: i === floors.length-1 }); });
  if (st.settled !== false) memory = floors.map(({ key, groups, only, style, room, seats, list }) => ({ key, groups, only, style, room, seats, real: new Set(list.map(p => p.id)) }));
  return out;
}
export const everybody = st => seating(st).floors.toReversed().flatMap(f => f.ids);       // from the top floor down
