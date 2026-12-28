#!/usr/bin/env python3
"""Status keeper for the Agent Office. Standard library only.

  office.py seat <desk|any> --agent NAME --task TEXT [--job --level --reports-to --team --title --role --project --note
                            --detail --next --progress --state --blocker --screen --say FILE]
                                                            a desk is one of the first seven, somebody from "who", or a new id such as fde-2
  office.py log  <desk> TEXT [--progress N --state S --task --detail --next --blocker --screen --reports-to]
  office.py sub  <desk> NAME [--task TEXT] [--state S] [--remove]
  office.py done <desk> [TEXT] [--progress N]
  office.py work <desk> [--live FILE] [--sub NAME] [--files F ...] [--pictures P[=CAPTION] ...] [--checks R[=NAME] ...] [--now TEXT]
                        [--log TEXT] [--task --detail --next --progress --state --blocker] [--root DIR] [--since REF] [--json]
                                                            show the real work on this desk's computer, and make the report ready to send
  office.py feed [--wait SECONDS] [--session DIR]           what every agent of this session does right now, ready to send to live/feed and live/crew
  office.py who  [desk]                                     which agent sits at a desk (to pass a message on)
  office.py show [--json]
  office.py org                                             print who reports to whom
  office.py ops  [desk ...] [--versions '{"iris": 3}']      JSON for the database tool (db_write)
  office.py serve [--port 4173]                             view the office on this computer only

The local file is .agentoffice/status.json in the project (override with --file or AGENTOFFICE_FILE).
"""
import argparse, contextlib, datetime as dt, functools, http.server, json, os, re, shutil, sys, tempfile, time
from pathlib import Path
sys.dont_write_bytecode = True
import work
from work import Bad

DESKS = ['chief', 'iris', 'dex', 'noor', 'sol', 'juniper', 'pax']
ID = re.compile(r'(?!(?:office|any|you|everyone|floor|main)$)[a-z0-9][a-z0-9-]{0,40}')      # the same rule as adopt() in app/office/roles.js
LEVELS = ['chief', 'lead', 'engineer']
# the usual seating plan: level, team, who they report to
PLAN = {'chief': ('chief', '', 'you'), 'iris': ('lead', 'Design', 'chief'), 'dex': ('lead', 'Engineering', 'chief'), 'pax': ('lead', 'Quality', 'chief'),
        'juniper': ('engineer', 'Design', 'iris'), 'noor': ('engineer', 'Engineering', 'dex'), 'sol': ('engineer', 'Engineering', 'dex')}
STATES = ['working', 'done', 'blocked', 'waiting', 'reviewing']
SCREENS = ['blocks', 'path', 'pulse', 'radar', 'waves', 'chart', 'code']
FREE_AFTER = 3*3600      # a desk nobody has written to for this long is free again
KEEP_LOG = 12
SECRET = re.compile(r'-----BEGIN [A-Z ]*PRIVATE KEY|\b(sk|pk|rk)[-_](live|test|ant|proj)?[-_]?[A-Za-z0-9_-]{16,}|\bgh[pousr]_[A-Za-z0-9]{20,}|\bAKIA[0-9A-Z]{16}\b|\bxox[abprs]-[A-Za-z0-9-]{10,}|\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.')

def now(): return dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
def age(doc):
    try: return time.time()-dt.datetime.fromisoformat(doc['updatedAt'].replace('Z', '+00:00')).timestamp()
    except (KeyError, ValueError, AttributeError): return float('inf')
def is_free(doc): return not doc or doc.get('state') == 'done' or age(doc) > FREE_AFTER

def status_path(given):
    given = given or os.environ.get('AGENTOFFICE_FILE')
    if given: return Path(given).resolve()
    here = Path.cwd().resolve()
    root = next((p for p in (here, *here.parents) if (p/'.agentoffice').is_dir() or (p/'.git').exists()), here)
    return root/'.agentoffice'/'status.json'

def load(path):
    try: data = json.loads(path.read_text('utf-8'))
    except FileNotFoundError: return {'agents': {}}
    except ValueError as e: raise Bad(f'{path} is not valid JSON ({e}). Fix it or delete it, then try again.')
    if not isinstance(data, dict) or not isinstance(data.get('agents'), dict): raise Bad(f'{path} has no "agents" object.')
    return data

@contextlib.contextmanager
def editing(path):
    """Read, change and save under a lock, so agents reporting at the same moment do not lose each other's lines."""
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.parent.name == '.agentoffice' and not (path.parent/'.gitignore').exists(): (path.parent/'.gitignore').write_text('*\n')
    lock = path.with_suffix('.lock'); end = time.time()+10
    while True:
        try: os.close(os.open(lock, os.O_CREAT | os.O_EXCL | os.O_WRONLY)); break
        except FileExistsError:
            with contextlib.suppress(FileNotFoundError):
                if time.time()-lock.stat().st_mtime > 30: lock.unlink(); continue      # left behind by a process that died
            if time.time() > end: raise Bad(f'{lock} is held by another process. Try again.')
            time.sleep(.03)
    try:
        data = load(path); yield data
        fd, tmp = tempfile.mkstemp(dir=path.parent, suffix='.tmp')
        with os.fdopen(fd, 'w', encoding='utf-8') as f: json.dump(data, f, indent=1, ensure_ascii=False); f.write('\n')
        os.replace(tmp, path)
    finally:
        with contextlib.suppress(FileNotFoundError): lock.unlink()

# ---------------------------------------------------------------- checks
def text(s, what):
    s = ' '.join(str(s).split())
    if not s: raise Bad(f'{what} is empty.')
    if SECRET.search(s): raise Bad(f'{what} looks like it holds a key or token. Leave it out.')
    return s
def desk_id(v):
    if not ID.fullmatch(v): raise Bad(f'"{v}" cannot be a desk. Use one of {", ".join(DESKS)}, or a new id of small letters, digits and hyphens, such as fde-2.')
    return v
def crowd(path):
    """What the feed knows about people who have not reported by themselves: {desk: entry of crew.json}."""
    try: return {c['desk']: c for c in json.loads((path.parent/'crew.json').read_text('utf-8')).values() if c.get('desk')}
    except (OSError, ValueError, AttributeError): return {}
def everyone(docs): return DESKS+sorted(d for d in docs if d not in DESKS and d != 'office')
def around(data):
    """Everybody who is at work, by their own report or in the feed: for the question who can lead whom."""
    crew = data.get('crew') or {}; return {**crew, **{d: v for d, v in data['agents'].items() if d not in crew or not is_free(v)}}
def blank(desk, agent, at): return {'id': desk, 'agent': agent, 'title': '', 'team': '', 'level': '', 'reportsTo': '', 'role': '', 'project': '', 'state': 'working', 'task': '', 'detail': '', 'progress': None, 'blocker': '', 'next': '', 'log': [], 'subs': [], 'screen': 'code', 'updatedAt': at}
def persona(docs, desk, crew, job=None):
    """Who sits at a desk that is not one of the first seven: the person the feed already shows there, or somebody new."""
    import feed as F
    c = crew.get(desk) or {}; old = docs.get(desk) or {}; who = next(({'name': d['name'], 'look': d.get('look') or ''} for d in (old, c) if d.get('name')), None) or F.someone(desk, {d.get('name') for d in [*docs.values(), *crew.values()]})
    return {**who, 'job': job or c.get('job') or old.get('job') or 'engineer'}
def one_of(v, allowed, what):
    if v not in allowed: raise Bad(f'"{v}" is not a {what}. Use one of: {", ".join(allowed)}.')
    return v
def percent(v):
    try: n = int(v)
    except ValueError: raise Bad(f'Progress must be a whole number from 0 to 100, not "{v}".')
    if not 0 <= n <= 100: raise Bad(f'Progress must be from 0 to 100, not {n}.')
    return n
def say(src):
    raw = src if src.lstrip().startswith('{') else Path(src).read_text('utf-8')
    if SECRET.search(raw): raise Bad('--say looks like it holds a key or token. Leave it out.')
    try: d = json.loads(raw)
    except ValueError as e: raise Bad(f'--say is not valid JSON ({e}).')
    lines = lambda x: isinstance(x, list) and all(isinstance(i, str) for i in x)
    if not isinstance(d, dict) or not lines(d.get('hello', [])) or not isinstance(d.get('chats', []), list) or not all(isinstance(c, list) and len(c) == 2 and isinstance(c[0], str) and lines(c[1]) for c in d.get('chats', [])):
        raise Bad('--say must look like {"hello": ["line"], "chats": [["question", ["line"]]]}.')
    return {'hello': d.get('hello', []), 'chats': d.get('chats', [])}

def apply(doc, a):
    """Shared options of seat and log."""
    for k in ('role', 'project', 'task', 'detail', 'next'):
        v = getattr(a, k, None)
        if v is not None: doc[k] = text(v, k.capitalize())
    if a.progress is not None: doc['progress'] = percent(a.progress)
    if a.screen: doc['screen'] = one_of(a.screen, SCREENS, 'screen')
    if a.blocker is not None:
        if a.state and a.state != 'blocked': raise Bad('--blocker goes with the state blocked.')
        doc['blocker'] = text(a.blocker, 'Blocker'); doc['state'] = 'blocked'
    if a.state:
        doc['state'] = one_of(a.state, STATES, 'state')
        if a.state == 'done': raise Bad('Use the done command to finish a desk.')
        if a.state == 'blocked' and not doc.get('blocker'): raise Bad('The state blocked needs --blocker with the real reason.')
        if a.state != 'blocked': doc['blocker'] = ''

def add_log(doc, line, at): doc['log'] = (doc.get('log') or [])[-(KEEP_LOG-1):]+[{'at': at, 'text': text(line, 'Log line')}]
def desk_doc(data, desk, path):
    desk_id(desk); docs = data['agents']; doc = docs.get(desk)
    if not doc and desk in (crew := crowd(path)):          # the feed shows them already: their first own report needs no seat
        c = crew[desk]; doc = docs[desk] = blank(desk, c.get('name') or desk, now()); doc.update({k: c[k] for k in ('team', 'title', 'level', 'reportsTo', 'project', 'startedAt', 'pace', 'floor') if c.get(k)}); doc['task'] = c.get('task') or ((data.get('crew') or {}).get(desk) or {}).get('task') or ''
        if desk not in DESKS: doc.update(persona({}, desk, crew))
    if not doc: raise Bad(f'Nobody sits at {desk} yet. Use: office.py seat {desk} --agent NAME --task TEXT')
    return doc

# ---------------------------------------------------------------- who reports to whom
def reports(docs, desk): return [d for d in everyone(docs) if d != desk and docs.get(d) and docs[d].get('reportsTo') == desk and not is_free(docs[d])]
def check_boss(docs, desk, boss):
    """The boss must be the user or someone who is at a desk now, and the line must end at the user."""
    if boss != 'you' and boss not in everyone(docs): raise Bad(f'"{boss}" is not someone to report to. Use you, or a desk: {", ".join(everyone(docs))}.')
    if boss == desk: raise Bad(f'{desk} cannot report to itself.')
    if desk == 'chief' and boss != 'you': raise Bad('The chief reports to you, the user.')
    if boss != 'you' and is_free(docs.get(boss)): raise Bad(f'Nobody is working at {boss}, so {desk} cannot report there. Seat {boss} first.')
    seen, at = [desk], boss
    while at != 'you':
        if at in seen: raise Bad(f'That makes a loop: {" > ".join(seen+[at])}.')
        seen.append(at); at = (docs.get(at) or {}).get('reportsTo') or 'you'
    return boss
def place(docs, desk, doc, a):
    """Fill level, reportsTo, team and title for a new arrival."""
    level, team, boss = usual = PLAN.get(desk) or (doc.get('level') or 'engineer', doc.get('team') or '', doc.get('reportsTo') or 'chief')
    level = one_of(a.level, LEVELS, 'level') if a.level else level
    if (level == 'chief') != (desk == 'chief'): raise Bad('The chief level and the chief desk belong together. The main session sits there.')
    if a.reports_to: boss = text(a.reports_to, 'Reports to')
    elif boss != 'you' and (level != usual[0] or is_free(docs.get(boss))): boss = 'chief' if desk in PLAN or not is_free(docs.get('chief')) else 'you'       # no such lead today: straight to the chief
    boss = check_boss(docs, desk, boss); above = docs.get(boss) or {}
    if a.team: team = text(a.team, 'Team')
    elif level == 'engineer' and not (team and desk not in PLAN): team = above.get('team', '')
    title = text(a.title, 'Title') if a.title else doc.get('title') or '' if desk not in PLAN else {'chief': 'Chief', 'lead': f'{team} lead'.strip().capitalize(), 'engineer': 'Engineer'}[level]
    doc.update(level=level, reportsTo=boss, team=team, title=title)

# ---------------------------------------------------------------- commands
def cmd_seat(a, path):
    with editing(path) as data:
        docs = data['agents']; desk = a.desk; agent = text(a.agent, 'Agent')
        if desk == 'any':
            if a.level == 'chief': raise Bad('The chief sits at the chief desk. Use: seat chief')
            a.level = one_of(a.level or 'engineer', LEVELS, 'level')
            order = sorted((d for d in DESKS if d != 'chief'), key=lambda d: PLAN[d][0] != a.level)      # desks meant for this level first
            desk = next((d for d in order if is_free(docs.get(d)) and not reports(docs, d)), None)
            if not desk: raise Bad('The first seven desks are busy. Give this agent a desk of its own with a new id, such as: office.py seat fde-2 --agent NAME --task TEXT')
        desk_id(desk); old = docs.get(desk); crew = crowd(path)
        if not is_free(old) and old.get('agent') != agent: raise Bad(f'{desk} is taken by {old.get("agent")}, still active. Pick another desk, or "any".')
        if old and old.get('agent') != agent and reports(docs, desk): raise Bad(f'{", ".join(reports(docs, desk))} still report to {desk}. Close them or move them first (log DESK TEXT --reports-to OTHER).')
        if old and old.get('agent') != agent:       # people who finished under the last person here move up a step, so they do not show under the new one
            for d in everyone(docs):
                if d != desk and d in docs and docs[d].get('reportsTo') == desk: docs[d]['reportsTo'] = old.get('reportsTo') or 'you'
        at = now(); kept = (old or {}).get('slots'); doc = blank(desk, agent, at); job = one_of(a.job, [j for j, _ in __import__('feed').JOBS], 'job') if a.job else None
        if desk not in DESKS: doc.update({k: crew.get(desk, {})[k] for k in ('team', 'title', 'level', 'reportsTo', 'startedAt', 'pace', 'floor') if crew.get(desk, {}).get(k)}); doc.update(persona(docs, desk, crew, job or (None if desk in crew else __import__('feed').job_of(f'{desk} {a.role or ""} {a.task}'))))
        place(around(data), desk, doc, a); apply(doc, a)
        if a.say: doc['say'] = say(a.say)
        if kept: doc['slots'] = kept         # the picture places in the database stay with the desk
        add_log(doc, f'Started: {doc["task"]}', at); docs[desk] = doc
        if a.project or a.note:
            o = docs.setdefault('office', {'id': 'office', 'project': '', 'note': ''})
            if a.project: o['project'] = doc['project']
            if a.note: o['note'] = text(a.note, 'Note')
            o['updatedAt'] = at
    print(f'{agent} sits at {desk}{" as "+doc["name"] if doc.get("name") else ""}.')

def cmd_log(a, path):
    with editing(path) as data:
        doc = desk_doc(data, a.desk, path)
        if doc.get('state') == 'done': raise Bad(f'{a.desk} is already closed. Seat an agent there first.')
        if a.reports_to:
            doc['reportsTo'] = check_boss(around(data), a.desk, text(a.reports_to, 'Reports to'))
            if doc.get('level') == 'engineer': doc['team'] = (around(data).get(doc['reportsTo']) or {}).get('team', '')
        apply(doc, a); doc['updatedAt'] = now(); add_log(doc, a.text, doc['updatedAt'])
    print(f'{a.desk}: logged.')

def cmd_sub(a, path):
    with editing(path) as data:
        doc = desk_doc(data, a.desk, path); name = text(a.name, 'Name'); subs = doc.setdefault('subs', []); cur = next((s for s in subs if s['name'] == name), None)
        if doc.get('state') == 'done': raise Bad(f'{a.desk} is already closed. Seat an agent there first.')
        if a.remove:
            if not cur: raise Bad(f'{a.desk} has no sub-agent called {name}.')
            subs.remove(cur); word = 'removed'
        else:
            if a.state: one_of(a.state, STATES, 'state')
            if not cur:
                if not a.task: raise Bad('A new sub-agent needs --task.')
                cur = {'name': name, 'task': '', 'state': 'working'}; subs.append(cur); word = 'joined'
            else: word = 'updated'
            if a.task: cur['task'] = text(a.task, 'Task')
            if a.state: cur['state'] = a.state
        doc['updatedAt'] = now()
    print(f'{a.desk}: {name} {word}.')

def read_live(files):
    """Documents saved by db_get or db_list with as_file: one JSON object per line with id, data and version."""
    docs, ver = {}, {}
    for f in files or []:
        for l in Path(f).read_text('utf-8').splitlines():
            if not l.strip(): continue
            try: d = json.loads(l)
            except ValueError: raise Bad(f'{f} is not a file saved by db_get or db_list with as_file.')
            if isinstance(d, dict) and d.get('id'): docs[d['id']] = d.get('data') or {}; ver[d['id']] = d.get('version')
    return docs, ver
SENT = ('role', 'task', 'detail', 'next', 'progress', 'state', 'blocker', 'screen', 'log', 'subs', 'work', 'slots', 'updatedAt')
def cmd_work(a, path):
    desk_id(a.desk); live, ver = read_live(a.live); root = Path(a.root).resolve() if a.root else path.parent.parent; cover = work.Cover(root)
    if a.live and a.desk not in live: raise Bad(f'The saved file holds nothing for {a.desk}. Read agents/{a.desk} with db_get and as_file, or seat the desk first.')
    if not root.is_dir(): raise Bad(f'There is no folder {root}.')
    if not any((a.files, a.pictures, a.checks, a.now, a.log, a.task, a.detail, a.next, a.progress, a.state, a.blocker)): raise Bad('Nothing to report. Give at least one of --files, --pictures, --checks, --now or --log.')
    for k in ('task', 'detail', 'next', 'blocker', 'log', 'now'):
        if getattr(a, k): setattr(a, k, cover(getattr(a, k)))
    def change(doc):
        old = json.dumps(doc); at = now(); who = doc
        if doc.get('state') == 'done' and not a.sub: raise Bad(f'{a.desk} is already closed. Seat an agent there first.')
        if a.sub:
            name = text(a.sub, 'Name'); subs = doc.setdefault('subs', []); who = next((s for s in subs if s.get('name') == name), None)
            if not who:
                if not a.task: raise Bad(f'{a.desk} has no sub-agent called {name}. Give --task to add it.')
                who = {'name': name, 'task': '', 'state': 'working'}; subs.append(who)
            if a.state == 'done': who.update(state='done', blocker='', next=''); a.state = None
        apply(who, a)
        if a.log: add_log(who, a.log, at)
        doc, send = work.build(a.desk, doc, root, a.files or (), a.since, a.pictures or (), a.checks or (), a.now, a.sub and name, at, cover, {k: v for k, v in ver.items() if k.startswith(a.desk+'-')}); return json.loads(old), doc, send
    if a.live: old, doc, send = change(live[a.desk])
    else:
        with editing(path) as data: old, doc, send = change(desk_doc(data, a.desk, path)); data['agents'][a.desk] = doc
    if a.json: print(json.dumps(doc, indent=1, ensure_ascii=False)); return
    base = path.parent; base.mkdir(parents=True, exist_ok=True)
    if base.name == '.agentoffice' and not (base/'.gitignore').exists(): (base/'.gitignore').write_text('*\n')
    out = base/'send'/'+'.join([a.desk]+([re.sub(r'\W+', '-', a.sub.lower())] if a.sub else [])); shutil.rmtree(out, ignore_errors=True); out.mkdir(parents=True)
    def save(f, d): f.parent.mkdir(parents=True, exist_ok=True); f.write_text(json.dumps(d, ensure_ascii=False, separators=(',', ':')), 'utf-8'); return str(f)
    entry = {'op': 'update', 'path': f'agents/{a.desk}', 'file_path': save(out/'desk.json', {k: doc[k] for k in SENT if k in doc and doc[k] != old.get(k)}), 'ifVersion': ver[a.desk]} if a.live else {'op': 'set', 'path': f'agents/{a.desk}', 'file_path': save(out/'desk.json', doc)}
    files = [entry]
    for src, (d, v) in send.items():
        e = {'op': 'set', 'path': src, 'file_path': save(out/(src.split('/')[1]+'.json'), d)}
        if v: e['ifVersion'] = v
        files.append(e)
        if not a.live: save(base/(src+'.json'), d)
    w = next(s for s in doc['subs'] if s['name'] == ' '.join(a.sub.split()))['work'] if a.sub else doc['work']; say = lambda *x: print(*x, file=sys.stderr)
    for c in w.get('code', []) if a.files else []: say(f'code      {c["file"]}, lines {c["from"]} to {c["from"]+len(c["lines"])-1}, {len(c["changed"])} of them changed')
    for p in w.get('pictures', []) if a.pictures else []: say(f'picture   {p["caption"]} ({p["w"]} by {p["h"]}, {p["at"]})')
    for c in w.get('checks', []) if a.checks else []: say(f'checks    {c["name"]}: {c["passed"]} passed, {c["failed"]} failed')
    if cover.n: say(f'hidden    {cover.said()}')
    say(f'\nReady. Send it with db_write_files, using this list as "files"{"" if a.live else " (add ifVersion where the online document already exists)"}:'); print(json.dumps(files, indent=1))

def cmd_feed(a, path):
    import feed as F
    if a.wait: time.sleep(min(300, max(0, a.wait)))
    d = F.session_dir(a.session)
    if not d: raise Bad('No session record found. Give its folder with --session.')
    home = path.parent; doc, desks, shows = F.collect(d, home, seated=load(path)['agents']); out = home/'send'; out.mkdir(parents=True, exist_ok=True)
    for name, data in (('feed', doc), ('crew', {'at': doc['at'], 'people': desks}), ('screens', {'at': doc['at'], 'people': shows})): t = out/f'live-{name}.tmp'; t.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), 'utf-8'); os.replace(t, out/f'live-{name}.json')
    with editing(path) as data: data['live'] = doc; data['crew'] = desks; data['screens'] = shows
    on = [p for p in doc['people'].values() if p['kind'] != 'done']; print(f"{doc['at']} {len(on)} working, {len(doc['ended'])} finished\nlive/feed {out/'live-feed.json'}\nlive/crew {out/'live-crew.json'}\nlive/screens {out/'live-screens.json'}")
def cmd_who(a, path):
    try: crew = json.loads((path.parent/'crew.json').read_text('utf-8'))
    except (OSError, ValueError): raise Bad('No crew yet. Run "office.py feed" first.')
    for aid, c in crew.items():
        if not a.desk or c.get('desk') == a.desk: print(f"{c.get('desk')}\t{aid}\t{c.get('name') or ''}\t{c.get('title') or c.get('job') or ''}")

def cmd_done(a, path):
    with editing(path) as data:
        doc = desk_doc(data, a.desk, path); busy = [s['name'] for s in doc.get('subs', []) if s.get('state') != 'done']
        if busy: raise Bad(f'{a.desk} still has sub-agents open: {", ".join(busy)}. Close them first (sub {a.desk} NAME --state done).')
        if reports(data['agents'], a.desk): raise Bad(f'{", ".join(reports(data["agents"], a.desk))} still report to {a.desk}. Close or move them first.')
        doc.update(state='done', progress=100 if a.progress is None else percent(a.progress), blocker='', next='', updatedAt=now()); add_log(doc, a.text or f'Finished: {doc.get("task")}', doc['updatedAt'])
    print(f'{a.desk}: closed at {doc["progress"]} percent.')

def cmd_show(a, path):
    docs = load(path)['agents']
    if a.json: print(json.dumps(docs, indent=1, ensure_ascii=False)); return
    o = docs.get('office') or {}
    if o: print(' | '.join(x for x in (o.get('project'), o.get('note')) if x))
    for d in everyone(docs):
        doc = docs.get(d)
        if not doc: print(f'{d:8} free'); continue
        print(f'{d:8} {doc.get("state", "?"):9} {doc.get("progress") or 0:3}%  {doc.get("agent")}: {doc.get("task")}  ({int(age(doc)//60)} min ago{", desk is free" if is_free(doc) else ""})')
        if doc.get('blocker'): print(f'{"":8} stuck on: {doc["blocker"]}')
        for s in doc.get('subs', []): print(f'{"":8} + {s["name"]} ({s["state"]}): {s["task"]}')

def cmd_org(a, path):
    docs = load(path)['agents']; seen = set()
    def line(d, pad, mark):
        doc = docs[d]; seen.add(d); team = f', {doc["team"]}' if doc.get('team') and doc['team'].lower() not in (doc.get('title') or '').lower() else ''
        print(f'{pad}{mark}{doc.get("agent")} ({doc.get("title") or doc.get("level") or "no title"}{team}) at {d}: {doc.get("state")} {doc.get("progress") or 0}%, {doc.get("task")}{f" (no word for {int(age(doc)//3600)} h)" if doc.get("state") != "done" and FREE_AFTER < age(doc) < float("inf") else ""}')
    def below(boss, pad):
        kids = [('desk', d) for d in everyone(docs) if d in docs and d not in seen and docs[d].get('reportsTo') == boss]+[('sub', x) for x in (docs.get(boss) or {}).get('subs', [])]
        for i, (kind, k) in enumerate(kids):
            last = i == len(kids)-1; mark = '`- ' if last else '|- '
            if kind == 'desk': line(k, pad, mark); below(k, pad+('   ' if last else '|  '))
            else: print(f'{pad}{mark}{k["name"]} (sub-agent): {k["state"]}, {k["task"]}')
    print('You'); below('you', '')
    lost = [d for d in everyone(docs) if d in docs and d not in seen]
    if lost:
        print('\nNot connected to you (reportsTo is missing, wrong or a loop):')
        for d in lost: line(d, '', '|- ')

def cmd_ops(a, path):
    docs = load(path)['agents']; want = a.desks or list(docs)
    try: ver = json.loads(a.versions) if a.versions else {}
    except ValueError as e: raise Bad(f'--versions is not valid JSON ({e}).')
    if not isinstance(ver, dict) or not all(type(v) is int and v > 0 for v in ver.values()): raise Bad('--versions must look like {"iris": 3}.')
    ops = []
    for d in want:
        if d != 'office': desk_id(d)
        if d not in docs: raise Bad(f'The local file has nothing for {d}.')
        op = {'op': 'set', 'path': f'agents/{d}', 'data': docs[d]}
        if d in ver: op['ifVersion'] = ver[d]
        ops.append(op)
    if not ops: raise Bad('Nothing to send yet. Seat an agent first.')
    print(json.dumps({'ops': ops}, indent=1, ensure_ascii=False))

class Handler(http.server.SimpleHTTPRequestHandler):
    status = None
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.bin': 'application/octet-stream'}
    def local(self):       # refuse other host names, so a web page elsewhere cannot read this through a rebinding trick
        if re.fullmatch(r'(localhost|127\.0\.0\.1)(:\d+)?', self.headers.get('Host', '')): return True
        self.send_error(403); return False
    def serve_status(self):
        try: data = load(self.status); docs = data['agents']
        except Bad as e: self.send_error(500, 'Status file cannot be read'); print(e, file=sys.stderr); return
        body = json.dumps({'office': docs.get('office'), 'agents': docs, 'live': data.get('live'), 'crew': data.get('crew')}, ensure_ascii=False).encode()
        self.send_response(200); self.send_header('Content-Type', 'application/json'); self.send_header('Content-Length', str(len(body))); self.end_headers()
        if self.command == 'GET': self.wfile.write(body)
    def translate_path(self, path):
        m = re.fullmatch(r'/(pictures/[a-z0-9][a-z0-9-]{0,40}-\d+\.json)', path.split('?')[0]); return str(self.status.parent/m[1]) if m else super().translate_path(path)
    def do_GET(self):
        if self.local(): self.serve_status() if self.path.split('?')[0].endswith('/status.json') else super().do_GET()
    def do_HEAD(self):
        if self.local(): self.serve_status() if self.path.split('?')[0].endswith('/status.json') else super().do_HEAD()
    def end_headers(self): self.send_header('Cache-Control', 'no-store'); super().end_headers()
    def list_directory(self, path): self.send_error(404)
    def log_message(self, *a): pass

def cmd_serve(a, path):
    app = Path(__file__).resolve().parent.parent/'app'
    if not (app/'index.html').is_file(): raise Bad(f'This copy of the skill has no app folder ({app}), so there is nothing to show locally. Use the online office page.')
    load(path); Handler.status = path
    try: srv = http.server.ThreadingHTTPServer(('127.0.0.1', a.port), functools.partial(Handler, directory=str(app)))
    except OSError as e: raise Bad(f'Port {a.port} cannot be used ({e.strerror}). Try --port 0 for any free one.')
    print(f'Agent Office: http://127.0.0.1:{srv.server_address[1]}/  (this computer only, Ctrl+C to stop)\nReading {path}', flush=True)
    with contextlib.suppress(KeyboardInterrupt): srv.serve_forever()
    srv.server_close()

def main():
    p = argparse.ArgumentParser(prog='office.py', description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); p.add_argument('--file', help='status file to use'); sp = p.add_subparsers(dest='cmd', required=True)
    def common(q, task_required=False):
        q.add_argument('--task', required=task_required)
        for o in ('--detail', '--next', '--progress', '--state', '--blocker', '--screen'): q.add_argument(o)
    q = sp.add_parser('seat', help='put an agent at a desk'); q.add_argument('desk'); q.add_argument('--agent', required=True); common(q, True)
    for o in ('--role', '--project', '--note', '--say', '--job', '--level', '--reports-to', '--team', '--title'): q.add_argument(o)
    q = sp.add_parser('log', help='report a milestone'); q.add_argument('desk'); q.add_argument('text'); common(q); q.add_argument('--reports-to')
    q = sp.add_parser('sub', help='add, update or remove a sub-agent'); q.add_argument('desk'); q.add_argument('name'); q.add_argument('--task'); q.add_argument('--state'); q.add_argument('--remove', action='store_true')
    q = sp.add_parser('work', help='show the real work on a desk'); q.add_argument('desk'); common(q); q.add_argument('--live', action='append', help='file saved by db_get or db_list with as_file'); q.add_argument('--json', action='store_true', help='print the whole document')
    for o in ('--sub', '--root', '--since', '--now', '--log'): q.add_argument(o)
    for o in ('--files', '--pictures', '--checks'): q.add_argument(o, nargs='+')
    q = sp.add_parser('done', help='close a desk'); q.add_argument('desk'); q.add_argument('text', nargs='?'); q.add_argument('--progress', help='where the work stopped, if it is not complete')
    q = sp.add_parser('feed', help='what everybody does right now'); q.add_argument('--wait', type=float, default=0); q.add_argument('--session')
    q = sp.add_parser('who', help='which agent sits at a desk'); q.add_argument('desk', nargs='?')
    q = sp.add_parser('show', help='print the office'); q.add_argument('--json', action='store_true')
    sp.add_parser('org', help='print who reports to whom')
    q = sp.add_parser('ops', help='print db_write ops'); q.add_argument('desks', nargs='*'); q.add_argument('--versions')
    q = sp.add_parser('serve', help='view it locally'); q.add_argument('--port', type=int, default=4173)
    a = p.parse_args()
    try: globals()['cmd_'+a.cmd](a, status_path(a.file))
    except (Bad, OSError) as e: print(f'office.py: {e}', file=sys.stderr); return 1
    return 0

if __name__ == '__main__': sys.exit(main())
