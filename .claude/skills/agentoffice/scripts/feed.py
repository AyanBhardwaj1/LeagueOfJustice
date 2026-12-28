"""What every agent of a session is doing right now, read from the record the session keeps of its own steps. Standard library only.

Nobody has to report anything for this: each agent gets a desk, a name, a job and a line that says what they do this moment.
crew.json (beside status.json) can say more about them: { "<agent id>": {"desk": "dex", "job": "engineer", "team": "Movement", "title": "...", "reportsTo": "chief"} }
"""
import datetime as dt, difflib, glob, hashlib, json, os, re, time
from pathlib import Path
from work import BLOCK, NEVER, Cover
_cover = Cover()
def hush(s): return _cover(str(s))

HERE = Path(__file__).resolve().parent
RECENT, KEEP, FIRST = 9, 60, 3_000_000
IMAGE = re.compile(r'\.(png|jpe?g|webp|gif|svg)$', re.I)
FILE = r'[\w./~$@+-]*[\w-]+\.(?:js|mjs|cjs|ts|tsx|jsx|css|html|py|json|md|txt|sh|sql|go|rs|java|kt|swift|c|cc|cpp|h|rb|php|vue|svelte|yml|yaml|toml|glsl|csv)\b'

# ---------------------------------------------------------------- what is on their screen: the piece of code just written, and the terminal
LINES, OLDER, TERM, WHOLE = 40, 18, 5, 180_000                           # lines of the newest file and of the ones before it, commands kept, bytes for everybody together
def place(path):
    """The folder as people say it: from the project on, or just the last two names."""
    d = re.sub(r'\$\{?\w+\}?/?', '', os.path.dirname(str(path))); root = str(Path.cwd())
    if d == root or not d: return ''
    if d.startswith(root+'/'): return hush(d[len(root)+1:])
    return hush('/'.join([q for q in d.split('/') if q and not re.fullmatch(r'[0-9a-f-]{8,}|tmp|scratchpad', q)][-2:]))
def rows_of(text): return [hush(r.replace('\t', '  '))[:170].rstrip() for r in text.split('\n')]
def screen(path, new, old=None, how=''):
    """The lines around a change as they stand in the file now, with their real line numbers; without the file, the new text alone."""
    new = str(new or '').strip('\n')
    if not new.strip() or NEVER.search(str(path)) or BLOCK.search(new): return None
    fresh = new.split('\n'); before = str(old).strip('\n').split('\n') if old else []; plus, minus, marks = len(fresh), len(before), set(range(len(fresh)))
    if old is not None:
        plus = minus = 0; marks = set()
        for tag, a, b, c, d in difflib.SequenceMatcher(None, before[:600], fresh[:600], autojunk=False).get_opcodes():
            if tag != 'equal': plus += d-c; minus += b-a; marks |= set(range(c, d))
    whole, at = fresh, 0
    try:
        f = Path(path)
        if os.path.isabs(str(path)) and f.is_file() and f.stat().st_size < 1_500_000:
            text = f.read_text('utf-8', 'replace'); i = -1 if BLOCK.search(text) else text.find(new)
            if i >= 0: whole = text.split('\n'); at = text.count('\n', 0, i)
    except OSError: pass
    first = at+(min(marks) if marks else 0); a = max(0, first-6); b = min(len(whole), a+LINES)
    lines = rows_of('\n'.join(whole[a:b]))
    return {'file': base(path), 'dir': place(path), 'from': a+1, 'lines': lines, 'on': sorted(at+m-a for m in marks if a <= at+m < b), 'plus': plus, 'minus': minus, **({'how': how} if how else {}), **({'new': True} if old is None else {})}
def says(content):
    """The plain text of a tool's answer."""
    if isinstance(content, str): return content
    return '\n'.join(str(x.get('text') or '') for x in content or [] if isinstance(x, dict) and x.get('type') == 'text')
ANSI = re.compile(r'\x1b\[[0-9;?]*[ -/]*[@-~]')
def command(cmd):
    """A command as you would see it typed: the first lines, never the inside of a file that is being written."""
    c = re.sub(r'^\s*cd\s+[^\n;&]+(?:;|&&)\s*', '', cmd); c = re.sub(r'(<<-?\s*["\']?(\w+)["\']?[^\n]*)\n[\s\S]*?\n\2(?=\n|$)', r'\1 …', c); return [r for r in (short(q, 170) for q in c.split('\n')) if r][:3]
def answer(text):
    rows = [r for r in (short(ANSI.sub('', q), 150) for q in text[-6000:].split('\n')) if r and not re.match(r'^(Shell cwd was reset|\[agent-proxy\])', r)]; return rows[-5:]
def tally(text):
    """'41 passed, 2 failed', only when a test run said so itself."""
    m = re.findall(r'(\d+) (?:passed|passing)\b(?:[^\n]{0,24}?(\d+) (?:failed|failing)\b)?', text[-8000:]); m = [q for q in m if int(q[0]) or int(q[1] or 0)]; return f'{m[-1][0]} passed, {m[-1][1] or 0} failed' if m else ''

# ---------------------------------------------------------------- one step in plain words
def base(p): return os.path.basename(str(p).rstrip('/')) or 'a file'
def short(s, n=140):
    s = re.sub(r'\s+', ' ', hush(str(s or ''))).strip()
    return s if len(s) <= n else s[:n-1].rstrip()+'…'
def plain(s): return re.sub(r'\*\*|`|^\s*(?:#+|[-*>]|\d+\.)\s+', '', re.sub(r'\[([^\]\n]*)\]\([^)\s]*\)', r'\1', s.strip()), flags=re.M).strip() or 'Writing'      # without the marks of formatted text
def snippet(text, n=16):
    if BLOCK.search(str(text or '')): return []
    rows = [hush(r.replace('\t', '  '))[:150].rstrip() for r in str(text or '').split('\n')[:400]]
    while rows and not rows[0].strip(): rows.pop(0)
    return rows[:n]
def shell(cmd):
    """(kind, sentence, code) for a shell command."""
    c = re.sub(r'\\\n', ' ', cmd)
    m = re.search(r'\bcat\s*>+\s*["\']?([^\s"\'<|;&]+)["\']?\s*<<-?\s*["\']?(\w+)["\']?[^\n]*\n([\s\S]*?)(?:\n\2\b|$)', c) or re.search(r'\bcat\s*<<-?\s*["\']?(?P<e>\w+)["\']?\s*>+\s*(\S+)', c)
    if m and 'e' not in m.groupdict(): return 'edit', f'Writing {base(m[1])}', {'file': base(m[1]), 'lines': snippet(m[3]), 'raw': (m[1], m[3], None, '')}
    if m: return 'edit', f'Writing {base(m[2])}', None
    here = re.search(r'python3?\b[^\n]*<<-?\s*["\']?(\w+)["\']?[^\n]*\n([\s\S]*?)(?:\n\1\b|$)', c)
    if here and re.search(r"\.write\(|write_text|json\.dump\(", here[2]):
        f = re.search(r'["\']('+FILE+r')["\']', here[2])
        if f: return 'edit', f'Editing {base(f[1])}', {'file': base(f[1]), 'lines': [], 'raw': (base(f[1])+'.edit.py', here[2], None, f'The script that changes {base(f[1])}')}
    m = re.search(r'\bsed\s+(?:-\w+\s+)*-i\b[^\n;|&]*?\s('+FILE+')', c)
    if m: return 'edit', f'Editing {base(m[1])}', None
    if re.search(r'\bfor \w+ in \$\(seq|\buntil\b|\bwhile\b', c) and re.search(r'\bsleep\b', c): return 'wait', 'Waiting for a run to finish', None
    m = re.search(r'\bsim\.mjs\s+([\w-]+)', c)
    if m: return 'run', f'Testing: {m[1]}', None
    if re.search(r'\b(pytest|jest|vitest|npm (run )?test|yarn test|go test|cargo test|check\.mjs|phpunit|rspec)\b', c): return 'run', 'Running the tests', None
    m = re.search(r'\b([\w-]+[._]tests?)\.\w+|\btests?/([\w-]+)\.(?:mjs|cjs|js|py)\b', c)
    if m and re.search(r'\b(node|python3?|deno|bun)\b', c) and not re.search(r'\b(shot|play|look)\b', m[0]): return 'run', f'Running the test {(m[1] or m[2]).split(".")[0]}', None
    if re.search(r'\b(shot|play|look\w*|pic\w*|screenshot)\.(c|m)?js\b|playwright|screenshot', c): return 'look', 'Taking pictures of the running page', None
    if re.search(r'\bgit (commit|push|add)\b', c): return 'run', 'Saving the work', None
    if re.search(r'\bgit (diff|log|status|show|blame)\b', c): return 'read', 'Looking at the changes', None
    if re.search(r'\bsleep\s+\d{2,}', c): return 'wait', 'Waiting for a run to finish', None
    m = re.search(r'(?:\bnode|\bpython3?|\$PY|/python|\bbash|\bsh)\s+(?:-[\w=-]+\s+)*(\S+\.(?:py|mjs|cjs|js|sh))\b', c)
    if m: return 'run', f'Running {base(m[1])}', None
    if re.search(r'\b(npm|yarn|pnpm|pip|cargo|make|docker|go build)\b', c): return 'run', 'Building the project', None
    if re.search(r'\bconvert\b|\bmontage\b|\bffmpeg\b', c): return 'look', 'Putting pictures together', None
    f = re.findall(FILE, c)
    if re.search(r'\b(grep|rg|ag)\b', c): return 'read', f'Searching {base(f[-1])}' if f else 'Searching the code', None
    if f and re.search(r'\b(sed -n|cat|head|tail|less|wc|cut|awk)\b', c): return 'read', f'Reading {base(f[0])}', None
    if here: return 'run', 'Checking numbers', None
    if re.search(r'\b(ls|find|ps|du|stat|tree)\b', c): return 'read', 'Looking through the files', None
    return 'run', 'Running a command', None
def step(name, i):
    """(kind, sentence, code) for one tool use, or None when it says nothing about the work."""
    i = i if isinstance(i, dict) else {}; f = i.get('file_path') or i.get('notebook_path') or i.get('path') or ''
    if name == 'Bash':
        k, t, code = shell(str(i.get('command') or '')); t = re.sub(r' \S*\$\S*', ' a file', t); d = short(i.get('description'))
        return k, d or t, code
    if name in ('Edit', 'MultiEdit', 'NotebookEdit'):
        e = i.get('edits') or [i]; new = e[-1].get('new_string') or i.get('new_source') or ''
        return 'edit', f'Editing {base(f)}', {'file': base(f), 'lines': snippet(new), 'raw': (f, new, e[-1].get('old_string') or '', '')}
    if name == 'Write': return 'edit', f'Writing {base(f)}', {'file': base(f), 'lines': snippet(i.get('content')), 'raw': (f, i.get('content'), None, '')}
    if name == 'Read': return ('look', f'Looking at the picture {base(f)}', None) if IMAGE.search(str(f)) else ('read', f'Reading {base(f)}', None)
    if name in ('Grep', 'Glob'): return 'read', f'Searching for {short(i.get("pattern"), 60)}', None
    if name in ('WebSearch', 'WebFetch'): return 'read', f'Looking up {short(i.get("query") or i.get("url"), 90)}', None
    if name == 'Agent' or name == 'Task': return 'talk', f'Starting a helper: {short(i.get("description"), 90)}', None
    if name == 'SendMessage': return 'talk', f'Sending word: {short(i.get("summary"), 100)}' if i.get('summary') else 'Sending word to a colleague', None
    if name == 'Workflow': return 'run', 'Starting a group of helpers', None
    if name == 'Skill': return 'read', f'Opening the guide {short(i.get("skill"), 60)}', None
    if name in ('ToolSearch', 'TaskUpdate', 'TaskCreate', 'TaskList', 'TaskGet', 'TodoWrite', 'SubagentHandback') or '__db_' in name or 'memory' in name: return None
    if name.endswith(('publish_files', 'publish_version', 'edit_version')): return 'run', 'Putting the page online', None
    if name.startswith('mcp__'): return 'run', f'Using {name.split("__")[-1].replace("_", " ")}', None
    return 'run', f'Using {name}', None

# ---------------------------------------------------------------- the record of a session
def session_dir(given=None):
    if given: return Path(given)
    root = Path(os.environ.get('CLAUDE_CONFIG_DIR') or Path.home()/'.claude')/'projects'; sid = os.environ.get('CLAUDE_CODE_SESSION_ID') or os.environ.get('CLAUDE_SESSION_ID')
    if sid:
        hit = glob.glob(str(root/'*'/sid)) or [p[:-6] for p in glob.glob(str(root/'*'/f'{sid}.jsonl'))]
        if hit: return Path(hit[0])
    here = Path.cwd().resolve()
    for p in (here, *here.parents):
        logs = sorted((root/re.sub(r'[^A-Za-z0-9]', '-', str(p))).glob('*.jsonl'), key=os.path.getmtime)
        if logs: return logs[-1].with_suffix('')
    return None
def read_new(path, st):
    """Follow one record from where we stopped, keep only short plain lines."""
    size = os.path.getsize(path); pos = st.get('pos')
    if pos is None or pos > size: pos = max(0, size-FIRST); st.update(steps=[], open={}, files=[], code=None, words=None, codes=[], term=[], result=None)
    with open(path, 'rb') as h: h.seek(pos); raw = h.read()
    if pos and 'pos' not in st: k = raw.find(b'\n')+1; raw = raw[k:]; pos += k
    cut = raw.rfind(b'\n')+1; st['pos'] = pos+cut                          # not from the size: the record can grow while it is read
    for row in raw[:cut].split(b'\n'):
        if b'"tool_result"' in row[:200000] and b'"tool_use_id"' in row:
            ids = [t.decode() for t in re.findall(rb'"tool_use_id"\s*:\s*"([^"]+)"', row[:400000])]
            for t in ids: st['open'].pop(t, None)
            mine = [q for q in st.setdefault('term', []) if q['id'] in ids]
            if mine and len(row) < 1_000_000:
                try: parts = (json.loads(row).get('message') or {}).get('content') or []
                except ValueError: parts = []
                for x in parts if isinstance(parts, list) else []:
                    q = next((q for q in mine if isinstance(x, dict) and q['id'] == x.get('tool_use_id')), None)
                    if not q: continue
                    text = says(x.get('content')); q['out'] = [] if BLOCK.search(text) else answer(text); q['bad'] = bool(x.get('is_error')); q['over'] = True; t = tally(text)
                    if t: st['result'] = [q['at'], t]
            continue
        if b'"assistant"' not in row or len(row) > 2_000_000: continue
        try: d = json.loads(row)
        except ValueError: continue
        if d.get('type') != 'assistant': continue
        at = str(d.get('timestamp') or '')[:19]+'Z'
        for x in (d.get('message') or {}).get('content') or []:
            if not isinstance(x, dict): continue
            if x.get('type') == 'tool_use':
                s = step(x.get('name') or '', x.get('input'))
                if not s: continue
                k, t, code = s; st['steps'].append([at, k, t]); st['open'][x.get('id') or at] = at; raw_code = (code or {}).pop('raw', None); cmd = str((x.get('input') or {}).get('command') or '') if x.get('name') == 'Bash' else ''
                if cmd and not BLOCK.search(cmd): st['term'] = ([{'id': x.get('id'), 'at': at, 'what': t, 'cmd': command(cmd)}]+st.get('term', []))[:TERM]
                if raw_code:
                    v = screen(*raw_code)
                    if v: v['at'] = at; st['codes'] = ([v]+[{**q, 'lines': q['lines'][:OLDER], 'on': [n for n in q['on'] if n < OLDER]} for q in st.get('codes', []) if (q['file'], q['dir']) != (v['file'], v['dir'])])[:3]
                m = re.match(r'(?:Editing|Writing) (\S+)$', t) if k == 'edit' else None; f = code['file'] if code else m and m[1]
                if f: st['files'] = ([f]+[q for q in st['files'] if q != f])[:8]
                if code and code['lines'] and not NEVER.search(code['file']): st['code'] = {**code, 'at': at}          # never the inside of a file that holds secrets
            elif x.get('type') == 'text' and str(x.get('text')).strip(): st['words'] = [at, short(re.split(r'(?<=[.!?])\s|\n', plain(x['text']))[0], 180)]
            elif x.get('type') == 'thinking': st['think'] = at
    st['steps'] = st['steps'][-KEEP*4:]; st['open'] = dict(list(st['open'].items())[-6:])
    return st
def born(path):
    """When this agent started: the first time in its record. It decides who gets which desk, so it may never change."""
    with open(path, 'rb') as h:
        for _ in range(12):
            m = re.search(rb'"timestamp"\s*:\s*"(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)', h.readline())
            if m: return m[1].decode()+'Z'
    return ''
def secs(at):
    try: return dt.datetime.fromisoformat(at.replace('Z', '+00:00')).timestamp()
    except ValueError: return 0
def person(st, now, ended):
    steps = st['steps']; last = steps[-1] if steps else None; o = {'recent': [{'at': a, 'kind': k, 'text': t} for a, k, t in steps[-RECENT:]][::-1], 'hour': sum(1 for s in steps if now-secs(s[0]) < 3600), 'files': st['files']}
    at = max([s for s in (last and last[0], st.get('think'), (st.get('words') or [''])[0]) if s] or [''])
    if not at: return None
    kind, text = (last[1], last[2]) if last else ('think', 'Getting started')
    if last and not st['open']:                                         # the last step is over: thinking about what comes next
        if st.get('words') and st['words'][0] >= last[0]: kind, text = 'think', st['words'][1]
        elif now-secs(last[0]) > 4 and st.get('think', '') >= last[0]: kind, text = 'think', f'Thinking about the next step'
    if ended: kind, text = 'done', 'Finished'
    o.update(at=at, kind=kind, now=text)
    if st['open'] and last: o['since'] = min(st['open'].values())
    if st.get('code') and now-secs(st['code']['at']) < 1800: o['code'] = st['code']
    if st.get('result') and now-secs(st['result'][0]) < 900: o['result'] = st['result'][1]
    beat = [0]*30                                                         # steps in each of the last 30 stretches of two minutes, oldest first
    for q in steps:
        n = int((now-secs(q[0]))//120)
        if 0 <= n < 30: beat[29-n] += 1
    o['beat'] = beat
    return o

# ---------------------------------------------------------------- who they are
JOBS = [('pm', r'product manager|roadmap|backlog|wish list'), ('cse', r'chief (software )?engineer|architect'), ('fde', r'forward deployed|customer|as the user|try it like'), ('frontdesk', r'front desk|live feed'), ('hr', r'people partner|\bhr\b|onboard'),
        ('qa', r'\btest|quality|\bqa\b|verify|audit'), ('security', r'securit|vulnerab|pentest'), ('release', r'release|deploy|publish|\bci\b'), ('review', r'\breview'), ('data', r'\bdata|machine learning|\bml\b|analy|model training'),
        ('artist', r'sculpt|paint|texture|3d|model (six|the|a)|bake|\bart\b|animation|suit'), ('designer', r'design|interface|\bui\b|\bux\b|layout|style'), ('sound', r'sound|music|audio'), ('writer', r'write|story|docs|copy|quest|mission'),
        ('research', r'research|explore|search|investigat'), ('engineer', r'.')]
def job_of(text): return next(j for j, r in JOBS if re.search(r, text, re.I))
def names():
    src = (HERE.parent/'app'/'office'/'names.js').read_text('utf-8'); return json.loads(src[src.index('['):src.rindex(']')+1])
def someone(desk, used):
    """A name and a look for somebody new. The same desk gets the same person as long as nobody else has the name."""
    pool = names(); h = int(hashlib.md5(desk.encode()).hexdigest(), 16); p = next((q for q in (pool[(h+k) % len(pool)] for k in range(len(pool))) if q['name'] not in used), pool[h % len(pool)]); return {'name': p['name'], 'look': p['look']}
def slug(text):
    words = [w for w in re.findall(r'[a-z0-9]+', text.lower()) if w not in ('the', 'a', 'an', 'and', 'of', 'to', 'for', 'build', 'make', 'office', 'with', 'in')]; return '-'.join(words[:3])[:28] or 'agent'
def screens(state, crew, people, now):
    """{desk: {files, term}} for the page of each computer. Whoever moved last comes first; past the size limit only the newest file stays, then nothing."""
    out, size = {}, 0
    for aid in sorted((a for a in state if crew.get(a, {}).get('desk') in people), key=lambda a: people[crew[a]['desk']]['at'], reverse=True):
        d, st = crew[aid]['desk'], state[aid]
        if d in out: continue
        v = {'files': [c for c in st.get('codes') or [] if now-secs(c['at']) < 7200], 'term': [{k: q[k] for k in ('at', 'what', 'cmd', 'out', 'bad', 'over') if k in q} for q in st.get('term') or [] if now-secs(q['at']) < 7200]}
        for w in (v, {'files': v['files'][:1], 'term': v['term'][:2]}):
            n = len(json.dumps(w, ensure_ascii=False, separators=(',', ':')).encode())
            if size+n <= WHOLE and (w['files'] or w['term']): out[d] = w; size += n; break
    return out
def collect(folder, home, now=None, seated=None):
    """Returns (feed document, {desk id: desk document} for everybody with steps, {desk id: files and terminal}). seated: the desks people reported from by themselves; whoever has a name there keeps it."""; seated = seated or {}
    now = now or time.time(); folder = Path(folder); keep = home/'feed_state.json'; crewf = home/'crew.json'
    def load(p):
        try: return json.loads(p.read_text('utf-8'))
        except (OSError, ValueError): return {}
    state, crew = load(keep), load(crewf); people, desks, ended = {}, {}, []
    logs = [('main', folder.with_suffix('.jsonl') if folder.with_suffix('.jsonl').exists() else Path(str(folder)+'.jsonl'), {'description': 'Runs the project and joins the parts together'})]
    for f in sorted(folder.glob('subagents/agent-*.jsonl'), key=os.path.getmtime): logs.append((f.stem[6:], f, load(f.with_suffix('.meta.json'))))
    seen = set()
    for c in crew.values():                                             # never two people with one name
        if c.get('name') in seen: c.pop('name'); c.pop('look', None)
        elif c.get('name'): seen.add(c['name'])
    used = seen | {d.get('name') for d in seated.values() if d.get('name')}
    for aid, f, meta in logs:
        if not f.exists() or now-os.path.getmtime(f) > 3*3600: continue
        c = crew.get(aid)
        if c is None:
            what = str(meta.get('description') or 'Helper'); c = {'desk': 'chief'} if aid == 'main' else {'job': job_of(what)}
            if aid != 'main':
                sid = slug(what); taken = {q.get('desk') for q in crew.values()}; c['desk'] = sid if sid not in taken else f'{sid}-{aid[:4]}'
            crew[aid] = c
        if aid != 'main' and not c.get('name') and c['desk'] not in ('chief', 'iris', 'dex', 'noor', 'sol', 'juniper', 'pax'):
            own = seated.get(c['desk']) or {}; c.update({'name': own['name'], 'look': own.get('look')} if own.get('name') else someone(c['desk'], used)); used.add(c['name'])
        st = state.get(aid) or {}
        try: state[aid] = st = read_new(f, st)
        except OSError: continue
        over = bool(meta.get('finished')) and now-os.path.getmtime(f) > 60; p = person(st, now, over)
        if not p: continue
        d = c['desk']
        if not c.get('startedAt'): c['startedAt'] = born(f) or p['at']
        if d in people and p['at'] <= people[d]['at']: continue             # two agents at one desk: whoever worked last
        people[d] = p; ended = [e for e in ended if e != d]+([d] if over else [])
        # Everybody with steps has a desk, the first seven too. In the page their own report comes first as long as it is from today.
        desks[d] = {'id': d, 'agent': aid, **({'name': c['name'], 'look': c.get('look')} if c.get('name') else {}), 'job': c.get('job') or ('chief' if aid == 'main' else 'engineer'), 'task': c.get('task') or short(re.sub(r'^[A-Z][a-z]+: ', '', str(meta.get('description') or '')), 120).capitalize(), 'state': 'done' if over else 'working', 'updatedAt': p['at'], 'startedAt': c['startedAt'],
                    **{k: c[k] for k in ('team', 'title', 'reportsTo', 'level', 'detail', 'next', 'project', 'floor', 'pace') if c.get(k)}}
    home.mkdir(parents=True, exist_ok=True)
    for path, data in ((keep, state), (crewf, crew)): t = path.with_suffix('.tmp'); t.write_text(json.dumps(data, ensure_ascii=False, indent=1 if path is crewf else None), 'utf-8'); os.replace(t, path)
    return {'at': dt.datetime.fromtimestamp(now, dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'), 'people': people, 'ended': sorted(set(ended))}, desks, screens(state, crew, people, now)
