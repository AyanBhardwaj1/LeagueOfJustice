// The index behind Find: people, helpers, tasks, files, pictures and checks, all from the live records.
import { CAST } from './cast.js';
import { deskOf, everyone, stateText } from './status.js';
import { ageWords, baseName, folder } from './work.js';
export const KINDS = { person: 'Person', helper: 'Helper', task: 'Task', file: 'File', picture: 'Picture', checks: 'Checks', do: 'Do' };
const plain = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), WEIGHT = { person: 0, helper: 1, do: 2, task: 3, file: 3, picture: 3, checks: 4 };
export function entries(st, org, ids, actions = [], where = () => null) {
  const out = [], add = (kind, label, sub, open, more = '') => out.push({ kind, label, sub, open, hay: plain(`${label} ${sub} ${more}`), key: plain(label) });
  for (const id of ids) { const a = deskOf(st, id), o = org.N[id], name = CAST[id].name, w = where(id); add('person', name, [o.title, w && `floor ${w.n}`, a ? stateText(a).split(',')[0] : 'Free desk'].filter(Boolean).join(', '), { id }, `${w?.name ?? ''} ${o.team} ${a?.agent ?? ''} ${a?.project ?? ''}`); if (!a) continue;
    if (a.task) add('task', a.task, w ? `${name}, floor ${w.n}` : name, { id }, `${a.detail} ${a.blocker} ${a.next}`);
    [[a, -1, name], ...everyone(a).map((s, i) => [s, i, `${s.name || 'Helper'}, helps ${name}`])].forEach(([x, sub, who]) => { if (sub >= 0) add('helper', x.name || 'Helper', [x.task, `helps ${name}`].filter(Boolean).join(', '), { id, sub, tab: 'now' }, x.detail);
      x.work?.code.forEach((c, file) => add('file', baseName(c.file), [folder(c.file), who].filter(Boolean).join(', '), { id, sub, tab: 'code', file })); x.work?.pictures.forEach((p, pic) => add('picture', p.caption || 'Picture without a caption', `${who}, ${ageWords(p.at)}`, { id, sub, tab: 'pictures', pic }));
      x.work?.checks.forEach(c => add('checks', c.name, `${c.failed ? `${c.failed} failed, ` : ''}${c.passed} passed, ${who}`, { id, sub, tab: 'checks' })); }); }
  for (const [label, sub, run] of actions) out.push({ kind: 'do', label, sub, run, hay: plain(`${label} ${sub}`), key: plain(label) });
  return out; }
export function find(list, query, max = 24) {
  const words = plain(query).split(/\s+/).filter(Boolean); if (!words.length) return list.filter(e => e.kind === 'person');
  const whole = words.length > 1 ? new RegExp(`(^|\\W)${words.join(' ').replace(/[^\w ]/g, '\\$&')}(\\W|$)`) : null, score = e => { let n = whole?.test(e.hay) ? -50 : 0; for (const w of words) { const i = e.hay.indexOf(w); if (i < 0) return -1; const k = e.key.indexOf(w); n += k === 0 ? 0 : k > 0 && /\W/.test(e.key[k-1]) ? 1 : k > 0 ? 2 : i === 0 || /\W/.test(e.hay[i-1]) ? 3 : 4; } return n*10+WEIGHT[e.kind]+1000; };
  return list.map((e, i) => [score(e), i, e]).filter(q => q[0] >= 0).sort((a, b) => a[0]-b[0] || a[1]-b[1]).slice(0, max).map(q => q[2]); }
