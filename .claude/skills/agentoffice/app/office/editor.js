// A code editor to look into: tabs, the folder, real line numbers, colours, and the newest change being typed. Used on the page Live and on the page Code.
import { typing, tokens, langName } from './work.js';
import { el, btn } from './ui.js';
import { calm } from './prefs.js';
import { clock } from './live.js';
const nameOf = f => f.file.split('/').at(-1), dirOf = f => f.dir || f.file.split('/').slice(0, -1).join('/'), key = f => `${dirOf(f)}/${nameOf(f)}`, sign = f => `${key(f)}|${f.at}|${f.from}|${f.lines.length}|${f.changed.length}`;
const HUE = { js: '#f0d36a', mjs: '#f0d36a', cjs: '#f0d36a', ts: '#6fb1f0', tsx: '#6fb1f0', py: '#7cc4f2', css: '#c59af0', html: '#f29a6b', json: '#9fd58a', md: '#b9c8cb', sh: '#8fd6a4', glsl: '#7fd8cf' }, hue = f => HUE[/\.(\w+)$/.exec(f.kind ?? f.file)?.[1]] ?? '#9db0b6';
const ms = v => typeof v === 'number' ? v : Date.parse(v) || 0;

export function createEditor() {
  const tabs = el('div', 'etabs'), path = el('div', 'epath'), box = el('div', 'elines'), foot = el('div', 'efoot'), pos = el('span'), what = el('span', 'ewhat'), lang = el('span'), node = el('section', 'editor', tabs, path, box, foot), caret = el('i', 'caret');
  tabs.setAttribute('role', 'tablist'); tabs.setAttribute('aria-label', 'Files'); box.tabIndex = 0; box.setAttribute('role', 'region'); foot.append(what, el('span', 'eright', pos, lang));
  let files = [], open = '', shown = '', d = null, t0 = 0, rows = [], last = '', follow = true, first = true, now = 0, still = false;
  const free = () => { follow = false; }; box.addEventListener('wheel', free, { passive: true }); box.addEventListener('touchmove', free, { passive: true }); box.addEventListener('keydown', e => { if (/^(Page|Home|End|Arrow(Up|Down))/.test(e.code)) free(); });
  const put = (r, text) => { if (r.text === text) return; r.text = text; r.s.replaceChildren(...tokens(text, d.kind ?? d.file).map(([k, s]) => k ? el('span', `t-${k}`, s) : document.createTextNode(s))); };
  function show(f) {
    // only the last lines of a change are typed again, so that there is always something to read above them
    d = { ...f, changed: f.changed.filter(n => f.lines[n-f.from]?.trim()).slice(-12) }; shown = sign(f); t0 = now; last = ''; follow = first = true; const on = new Set(f.changed);
    box.setAttribute('aria-label', `${nameOf(f)}, lines ${f.from} to ${f.from+f.lines.length-1}`); box.classList.toggle('newfile', !!f.fresh); box.classList.remove('in'); void box.offsetWidth; box.classList.add('in'); box.scrollTop = 0;
    rows = f.lines.map((text, i) => { const n = el('span', 'cn', String(f.from+i)), s = el('span', 'ct'), r = el('div', on.has(f.from+i) ? 'cl on' : 'cl', n, s); r.style.setProperty('--i', `${Math.max(0, text.length-text.trimStart().length)+2}ch`); r.s = s; r.n = n; r.text = null; return r; }); box.replaceChildren(...rows);
    const dir = dirOf(f).split('/').filter(Boolean); path.replaceChildren(...dir.map(q => el('span', '', q)), el('b', '', nameOf(f)), f.how ? el('em', '', 'edit script') : '', el('span', 'ediff', f.added ? el('b', 'plus', `+${f.added}`) : '', f.removed ? el('b', 'minus', `−${f.removed}`) : ''));
    what.textContent = f.how || (still ? `${f.changed.length ? 'Last change' : 'The file'}, saved at ${clock(ms(f.at))}` : `Written at ${clock(ms(f.at))}, typed out again here`); lang.textContent = langName(f.kind ?? f.file);
  }
  function draw() {
    const have = [...tabs.children]; files.forEach((f, i) => { const b = have[i] ?? tabs.appendChild(btn('', () => { open = key(b.f); draw(); })); b.f = f; const on = key(f) === open, t = nameOf(f); if (b.label !== t) { b.label = t; b.setAttribute('role', 'tab'); b.replaceChildren(el('i'), el('span', '', t)); } b.title = f.how || key(f); b.style.setProperty('--h', hue(f)); b.setAttribute('aria-selected', on); b.className = on ? 'on' : ''; }); have.slice(files.length).forEach(b => b.remove());
    const f = files.find(q => key(q) === open) ?? files[0]; if (f && sign(f) !== shown) { show(f); const b = tabs.querySelector('.on'); if (b) tabs.scrollLeft = Math.max(0, b.offsetLeft+b.offsetWidth-tabs.clientWidth); }
  }
  return {
    node, box, get file() { return Math.max(0, files.findIndex(f => key(f) === open)); },
    // a newly written file comes to the front by itself, unless the person has chosen another tab
    set(list, o = {}) { still = !!o.still || calm(); const top = files[0], stays = open && files.length && open !== key(top) && list.some(f => key(f) === open); files = list; if (o.pick !== undefined) open = key(list[Math.min(o.pick, list.length-1)] ?? list[0]); else if (!stays) open = list[0] ? key(list[0]) : ''; draw(); },
    free, tick(t) {
      now = t; if (!d) return; const q = typing(d, t-t0, still), k = `${q.rows.length}|${q.cursor?.row}|${q.cursor?.col}|${q.done}`; if (k === last) return; last = k; const seen = new Set();
      q.rows.forEach((r, i) => { const e = rows[r.i]; seen.add(r.i); if (e.hidden) e.hidden = false; const n = String(d.from+i); if (e.n.textContent !== n) e.n.textContent = n; put(e, r.text); e.classList.toggle('cur', i === q.cursor?.row); }); rows.forEach((e, i) => { if (!seen.has(i) && !e.hidden) e.hidden = true; });
      if (!q.cursor) { pos.textContent = `Lines ${d.from} to ${d.from+d.lines.length-1}`; return; }
      const e = rows[q.rows[q.cursor.row].i]; if (caret.parentNode !== e) e.append(caret); caret.classList.toggle('blink', q.done); pos.textContent = `Ln ${d.from+q.cursor.row}, Col ${q.cursor.col+1}`;
      if (follow && box.clientHeight) { const y = e.offsetTop-box.clientHeight*.6; if (first) { first = false; box.scrollTop = Math.max(0, y); } else if (Math.abs(y-box.scrollTop) > 24) { box.scrollTop = Math.max(0, box.scrollTop+(y-box.scrollTop)*.14); if (y > 0 && y < box.scrollHeight-box.clientHeight) last = ''; } }
    },
  };
}
