// What somebody is really doing on their computer: checking the records, and the pure logic the screens share.
// No drawing and no page access in here, so Node can test it.
// work: {now, at, code: {file, from, lines, changed, added, removed, at} or a list of up to 3, pictures: [{src, key, caption, at, w, h}],
//        checks: [{name, passed, failed, skipped, at, cases: [{ok, text}]}]}
export const MAX = { files: 3, lines: 60, width: 200, pictures: 6, checks: 8, cases: 40, subs: 24, picture: 480e3 };
const MIN = 60e3;

// ---------------------------------------------------------------- second net for private things (the script is the first)
const HIDE = '•••••', RULES = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g, HIDE],
  [/\b(?:sk|pk|rk)[-_](?:live|test|ant|proj)?[-_]?[A-Za-z0-9_-]{16,}|\bgh[pousr]_[A-Za-z0-9]{20,}|\bgithub_pat_\w{20,}|\bAKIA[0-9A-Z]{16}\b|\bxox[abprs]-[A-Za-z0-9-]{10,}|\bAIza[\w-]{30,}|\beyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]*/g, HIDE],
  [/\b([a-z][a-z0-9+.-]*:\/\/)[^\s/@:]+:[^\s/@]+@/gi, `$1${HIDE}@`],
  [/[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}\b/gi, '[e-mail]'],
  [/\/tmp\/claude-\d+\/(?:[\w.-]+\/)*?scratchpad(?![\w-])/g, 'scratch'],
  [/(?:\/home|\/Users)\/[^/\s"'`:]+|\/root(?=\/|\b)|[A-Z]:\\Users\\[^\\\s"'`]+/g, '~'],
];
export const hush = s => RULES.reduce((t, [re, to]) => t.replace(re, to), s);

// ---------------------------------------------------------------- tidy a record written by another session
const obj = v => v && typeof v === 'object' && !Array.isArray(v), list = v => Array.isArray(v) ? v : [];
const line = (v, n) => { const s = typeof v === 'string' ? v : typeof v === 'number' ? String(v) : ''; const t = hush(s.slice(0, n*4)).replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').trim(); return t.length > n ? t.slice(0, n-1).trimEnd()+'…' : t; };
const codeLine = v => { const s = hush(String(v ?? '').slice(0, 2000).replace(/\t/g, '  ').replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, '')).trimEnd(); return s.length > MAX.width ? s.slice(0, MAX.width-1)+'…' : s; };
const count = v => { const n = Math.floor(+v); return Number.isFinite(n) && n > 0 ? Math.min(n, 1e6) : 0; };
export const time = (v, now = Date.now()) => { const t = typeof v === 'string' ? Date.parse(v) : NaN; return Number.isFinite(t) && t < now+10*MIN ? new Date(t).toISOString() : ''; };     // a time in the future is not a time anything happened
// Pictures may come from the shared store, from files beside the page, or inline. Never from another site.
export const goodSrc = s => typeof s === 'string' && (/^pictures\/[\w-]{1,80}$/.test(s) || /^\/_blob\/[\w-]{1,120}$/.test(s) || (/^assets\/[\w./-]{1,160}\.(webp|png|jpe?g)$/i.test(s) && !s.includes('..')) || goodData(s));
export const goodData = s => typeof s === 'string' && s.length < MAX.picture && /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(s);
const newest = (a, b) => (b.at || '').localeCompare(a.at || '');

function cleanCode(v, now) {
  if (!obj(v)) return null; const lines = list(v.lines).slice(0, MAX.lines).map(codeLine), file = line(v.file, 120).replace(/^~?\/+/, ''); if (!file || !lines.some(l => l.trim())) return null;
  const from = Math.max(1, count(v.from)), changed = [...new Set(list(v.changed).map(Number))].filter(n => Number.isInteger(n) && n >= from && n < from+lines.length).sort((a, b) => a-b);
  return { file, from, lines, changed, added: count(v.added), removed: count(v.removed), at: time(v.at, now) };
}
export function cleanWork(v, now = Date.now()) {
  if (!obj(v)) return null;
  const code = (Array.isArray(v.code) ? v.code : [v.code]).slice(0, MAX.files).map(c => cleanCode(c, now)).filter(Boolean).sort(newest);
  const pictures = list(v.pictures).filter(p => obj(p) && goodSrc(p.src)).slice(0, MAX.pictures).map(p => ({ src: p.src, key: line(p.key, 40), caption: line(p.caption, 140), at: time(p.at, now), w: count(p.w), h: count(p.h) })).sort(newest);
  const checks = list(v.checks).filter(obj).slice(0, MAX.checks).map(c => ({ name: line(c.name, 80) || 'Checks', passed: count(c.passed), failed: count(c.failed), skipped: count(c.skipped), at: time(c.at, now), cases: list(c.cases).filter(obj).slice(0, MAX.cases).map(q => ({ ok: q.ok === true, text: line(q.text, 160) })).filter(q => q.text) })).filter(c => c.passed+c.failed+c.skipped > 0).sort(newest);
  const o = { now: line(v.now, 280), at: time(v.at, now), code, pictures, checks }; return o.now || code.length || pictures.length || checks.length ? o : null;
}
export const totals = checks => checks.reduce((n, c) => ({ passed: n.passed+c.passed, failed: n.failed+c.failed, skipped: n.skipped+c.skipped }), { passed: 0, failed: 0, skipped: 0 });

// ---------------------------------------------------------------- time in plain words
export function ageWords(iso, now = Date.now()) {
  const s = (now-Date.parse(iso))/1000, n = (k, w) => k === 1 ? `${/^h/.test(w) ? 'an' : 'a'} ${w} ago` : `${k} ${w}s ago`; if (!Number.isFinite(s)) return 'time not recorded';
  if (s < 50) return 'just now'; if (s < 57*60) return n(Math.max(1, Math.round(s/60)), 'minute'); if (s < 23*3600) return n(Math.max(1, Math.round(s/3600)), 'hour'); return n(Math.max(1, Math.round(s/86400)), 'day');
}
export const isOld = (iso, now = Date.now()) => !(now-Date.parse(iso) < 20*MIN);

// ---------------------------------------------------------------- code, written out again
// The real changed lines are typed one after another into the real lines around them. Returns what stands on the screen after t seconds.
const HOLD = 7;
export function typing(code, t, still = false) {
  const { lines, changed, from } = code, todo = changed.map(n => n-from).filter(i => lines[i].trim()), cost = i => lines[i].trim().length+6;
  const total = todo.reduce((n, i) => n+cost(i), 0), rate = Math.min(140, Math.max(24, total/22)), span = total/rate;
  if (!todo.length || still) return { rows: lines.map((text, i) => ({ i, text, on: changed.includes(from+i) })), cursor: null, done: true, span: 0 };
  const u = t%(span+HOLD), now = u+.3*Math.sin(u*2.3)*Math.min(1, u); let left = Math.max(0, now)*rate, cursor = null; const shown = new Map();      // people type in bursts
  for (const i of todo) { if (left <= 0) { shown.set(i, null); continue; } const s = lines[i], pad = s.length-s.trimStart().length, body = s.trim().length, n = Math.min(body, Math.floor(left)); shown.set(i, s.slice(0, pad+n)); cursor = i; left -= cost(i); }
  if (cursor === null) cursor = todo[0]; if (shown.get(cursor) === null) shown.set(cursor, '');
  const first = todo[0], rows = []; lines.forEach((text, i) => { const on = changed.includes(from+i); if (shown.has(i)) { if (shown.get(i) !== null) rows.push({ i, text: shown.get(i), on }); } else if (!on || i < first || i <= cursor) rows.push({ i, text, on }); });
  return { rows, cursor: { row: rows.findIndex(r => r.i === cursor), col: shown.get(cursor).length }, done: u > span+.4, span };
}

// ---------------------------------------------------------------- colouring code
const LANG = { js: 'js', mjs: 'js', cjs: 'js', ts: 'js', tsx: 'js', jsx: 'js', json: 'js', py: 'py', sh: 'py', yml: 'py', yaml: 'py', toml: 'py', rb: 'py', css: 'css', html: 'html', md: 'md', txt: 'md' };
const NAME = { js: 'JavaScript', mjs: 'JavaScript', cjs: 'JavaScript', ts: 'TypeScript', tsx: 'TypeScript', jsx: 'JavaScript', json: 'JSON', py: 'Python', sh: 'Shell', css: 'CSS', html: 'HTML', md: 'Markdown', go: 'Go', rs: 'Rust', java: 'Java', c: 'C', cpp: 'C++', h: 'C', cs: 'C#', swift: 'Swift', kt: 'Kotlin', glsl: 'GLSL', wgsl: 'WGSL', sql: 'SQL', yml: 'YAML', yaml: 'YAML', toml: 'TOML', rb: 'Ruby', php: 'PHP', txt: 'Text' };
const ext = f => /\.(\w+)$/.exec(f)?.[1].toLowerCase() ?? ''; export const langName = f => NAME[ext(f)] ?? 'Text', baseName = f => f.split('/').at(-1), folder = f => f.split('/').slice(0, -1).join('/');
const WORDS = new Set('abstract and as assert async await break case catch class const continue def default del do elif else enum except export extends false False final finally fn for from func function global go if impl implements import in instanceof interface is lambda let match mod mut new nil None not null of or package pass private protected pub public raise return self static struct super switch this throw trait true True try type typeof undefined use var void while with yield precision uniform varying flat out layout float int vec2 vec3 vec4 mat3 mat4 bool'.split(' '));
export function tokens(text, file) {       // [[kind, text]] with kind: word, str, num, call, note, mark or ''
  const lang = LANG[ext(file)] ?? 'js'; if (lang === 'md') return [[/^\s*(#|[-*] )/.test(text) ? 'word' : '', text]];
  const note = lang === 'py' ? '#.*' : lang === 'html' ? '<!--.*?(?:-->|$)' : lang === 'css' ? '\\/\\*.*?(?:\\*\\/|$)' : '\\/\\/.*|\\/\\*.*?(?:\\*\\/|$)|^\\s*\\*(?:\\s.*|\\/)?$';
  const re = new RegExp(`(${note})|("(?:[^"\\\\]|\\\\.)*"?|'(?:[^'\\\\]|\\\\.)*'?|\`(?:[^\`\\\\]|\\\\.)*\`?)|(#[0-9a-fA-F]{3,8}\\b|\\b\\d[\\w.]*|\\.\\d+)|([A-Za-z_$][\\w$]*)|(\\s+)|([^\\s\\w$"'\`#.\\/]+|.)`, 'g'), out = []; let m;
  while ((m = re.exec(text))) { const s = m[0]; if (!s) { re.lastIndex++; continue; } const kind = m[1] ? 'note' : m[2] ? 'str' : m[3] ? 'num' : m[4] ? WORDS.has(s) ? 'word' : text[re.lastIndex] === '(' ? 'call' : '' : m[5] ? '' : 'mark'; const last = out.at(-1); if (last && last[0] === kind) last[1] += s; else out.push([kind, s]); }
  return out;
}

// ---------------------------------------------------------------- what the small screens show, in turn
// Everything the desk and its helpers have reported, newest first, one thing at a time.
export function reel(a) {
  if (!a) return []; const out = [], add = (w, who, sub) => { if (!w) return; for (const d of w.code) out.push({ kind: 'code', data: d, at: d.at, who, sub }); for (const d of w.pictures.slice(0, 3)) out.push({ kind: 'pictures', data: d, at: d.at, who, sub }); if (w.checks.length) out.push({ kind: 'checks', data: w.checks, at: w.checks[0].at, who, sub }); };
  add(a.work, '', -1); list(a.subs).forEach((s, i) => add(s.work, s.name, i)); out.sort(newest); const top = out.slice(0, 8), mixed = [];
  while (top.length) { const i = top.findIndex(v => v.kind !== mixed.at(-1)?.kind); mixed.push(top.splice(i < 0 ? 0 : i, 1)[0]); } return mixed;          // no two of a kind in a row if it can be helped
}
const lasts = (v, still) => v.kind === 'code' ? still ? 12 : typing(v.data, 0).span+HOLD-1 : v.kind === 'pictures' ? 9 : 8;
export function viewAt(views, t, still = false) {
  if (!views.length) return null; const len = views.map(v => lasts(v, still)), all = len.reduce((a, b) => a+b, 0); let u = ((t%all)+all)%all;
  for (let i = 0; i < views.length; i++) { if (u < len[i]) return { ...views[i], t: u, i }; u -= len[i]; } return { ...views[0], t: 0, i: 0 };
}
// Newest pictures from anybody in the office: [{...picture, id, who, sub}]
export function latestPictures(agents, n = 6) {
  const out = []; for (const [id, a] of agents) { a?.work?.pictures.forEach(p => out.push({ ...p, id, who: '', sub: -1 })); list(a?.subs).forEach((s, i) => s.work?.pictures.forEach(p => out.push({ ...p, id, who: s.name, sub: i }))); }
  // The same picture at two desks hangs once, under whoever sits further from the chief: they made it, the chief passed it on
  return [...new Map(out.map(p => [p.key || p.src, p])).values()].sort(newest).slice(0, n);
}
