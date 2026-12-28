"""What is on a desk's computer: real code, real pictures and real test results, made small and safe to show.
Used by office.py. Standard library only; pictures need Pillow, ffmpeg, cwebp or ImageMagick, whichever is there."""
import base64, datetime as dt, hashlib, importlib.util, io, json, re, shutil, subprocess, tempfile
from pathlib import Path

LINES, WIDTH, FILES = 40, 200, 3            # code: lines per excerpt, characters per line, files per desk
PICTURES, SUB_PICTURES, SLOTS = 4, 2, 12    # pictures kept for a desk, for one helper, and places in the database per desk
SIDE, BYTES = (1280, 960), 92_000           # largest picture size and webp bytes
CHECKS, CASES, WHOLE = 6, 24, 200_000       # test sets, single results per set, bytes for the whole desk document

class Bad(Exception): pass
def iso(t): return dt.datetime.fromtimestamp(t, dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')

# ---------------------------------------------------------------- private things
MASK = '•••••'
KEY = re.compile(r'\b(?:sk|pk|rk)[-_](?:live|test|ant|proj)?[-_]?[A-Za-z0-9_-]{16,}|\bgh[pousr]_[A-Za-z0-9]{20,}|\bgithub_pat_\w{20,}|\bglpat-[\w-]{16,}|\bA(?:KIA|SIA)[0-9A-Z]{16}\b|\bxox[abprs]-[A-Za-z0-9-]{10,}|\bAIza[\w-]{30,}|\bya29\.[\w-]{20,}|\bnpm_[A-Za-z0-9]{30,}|\bhf_[A-Za-z0-9]{30,}|\beyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]*|\bBearer\s+[\w.~+/=-]{16,}')
NAMED = re.compile(r'''((?:pass(?:word|wd|phrase)?|secret|token|api[_-]?key|access[_-]?key|private[_-]?key|client[_-]?secret|credentials?|auth)[\w-]*["']?\s*[:=]\s*)(["'])((?:(?!\2).){6,})\2''', re.I)
ENV = re.compile(r'^(\s*(?:export\s+)?[A-Z0-9_]*(?:PASS|SECRET|TOKEN|KEY|CREDENTIAL)[A-Z0-9_]*\s*=\s*)(?!["\'])(\S{6,})', re.M)
URL = re.compile(r'\b([a-z][a-z0-9+.-]*://)[^\s/@:]+:[^\s/@]+@', re.I)
MAIL = re.compile(r'[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}\b', re.I)
HOME = re.compile(r'''(?:/home|/Users)/[^/\s"'`:]+|/root(?=/|\b)|[A-Z]:\\Users\\[^\\\s"'`]+''')
LONG = re.compile(r'(?<![\w/+-])(?=[A-Za-z0-9+/_-]*\d)(?=[A-Za-z0-9+/_-]*[a-z])(?=[A-Za-z0-9+/_-]*[A-Z])[A-Za-z0-9+/_-]{36,}={0,2}(?![\w/+-])')
NEVER = re.compile(r'(^|/)(\.env(\..*)?|\.npmrc|\.pypirc|\.netrc|\.git-credentials|id_(rsa|dsa|ecdsa|ed25519)(\.pub)?|credentials?(\.\w+)?|secrets?(\.\w+)?|service[-_]account.*\.json|.*\.(pem|key|p12|pfx|keystore|jks|kdbx))$', re.I)
BLOCK = re.compile(r'-----BEGIN [A-Z ]*PRIVATE KEY')
class Cover:
    """Hides keys, addresses and home folders, and counts what it hid."""
    def __init__(self, root=None): self.n = {}; self.root = str(root).rstrip('/')+'/' if root else None
    def _sub(self, rx, to, s, what):
        s, n = rx.subn(to, s)
        if n: self.n[what] = self.n.get(what, 0)+n
        return s
    def __call__(self, s):
        if self.root: s = s.replace(self.root, '')
        s = self._sub(KEY, MASK, s, 'key'); s = self._sub(NAMED, lambda m: f'{m[1]}{m[2]}{MASK}{m[2]}' if re.search(r'\d|[A-Z].*[a-z]|\W', m[3]) and not re.search(r'\s', m[3]) else m[0], s, 'secret value') if NAMED.search(s) else s
        s = self._sub(ENV, lambda m: m[1]+MASK, s, 'secret value'); s = self._sub(URL, lambda m: f'{m[1]}{MASK}@', s, 'login in an address'); s = self._sub(MAIL, '[e-mail]', s, 'e-mail address'); s = self._sub(HOME, '~', s, 'home folder'); return self._sub(LONG, MASK, s, 'long code')
    def line(self, s, n): s = ' '.join(self(str(s)).split()); return s if len(s) <= n else s[:n-1].rstrip()+'…'
    def said(self): return ', '.join(f'{n} {w}{"" if n == 1 else "es" if w.endswith("ss") else "s"}' for w, n in self.n.items())

# ---------------------------------------------------------------- code
def git(root, *a):
    try: r = subprocess.run(['git', '-C', str(root), '-c', 'core.quotepath=off', *a], capture_output=True, text=True, errors='replace', timeout=30)
    except (OSError, subprocess.TimeoutExpired): return None
    return r.stdout if r.returncode == 0 else None
HUNK = re.compile(r'^@@ -\d+(?:,(\d+))? \+(\d+)(?:,(\d+))? @@', re.M)
def changes(root, rel, since):
    """(changed line numbers, added, removed, when) of the newest real change to a file. Uncommitted work first, then the last commit."""
    def read(diff):
        on, add, gone = [], 0, 0
        for m in HUNK.finditer(diff): a = int(m[1] or 1); b = int(m[3] or 1); add += b; gone += a; on += range(int(m[2]), int(m[2])+b)
        return on, add, gone
    if since: d = git(root, 'diff', '--no-ext-diff', '-U0', since, '--', rel); return (*read(d), None) if d else ([], 0, 0, None)
    if git(root, 'rev-parse', '--is-inside-work-tree') is None: return [], 0, 0, None
    if not (git(root, 'ls-files', '--', rel) or '').strip(): return None, 0, 0, None         # a new file: every line is a change
    d = git(root, 'diff', '--no-ext-diff', '-U0', 'HEAD', '--', rel)
    if d: return (*read(d), None)
    d = git(root, 'log', '-1', '--no-ext-diff', '-U0', '--format=when %ct', '-p', '--', rel)
    when = re.search(r'^when (\d+)', d or '', re.M); return (*read(d), int(when[1])) if when else ([], 0, 0, None)
def window(lines, on):
    """The stretch of LINES lines that shows most of the change, with a little of what stands above it."""
    if not on: return 0
    marks = set(on); real = {n for n in marks if n <= len(lines) and lines[n-1].strip()}; best = (-1, 0)
    for n in sorted(real or marks): a = max(1, n-4); k = sum(1 for i in range(a, a+LINES) if i in real); best = max(best, (k, -a))
    return min(-best[1]-1, max(0, len(lines)-LINES))
def code(root, name, since, cover):
    p = (root/name).resolve() if not Path(name).is_absolute() else Path(name).resolve()
    if not p.is_file(): raise Bad(f'There is no file {name} under {root}.')
    if not p.is_relative_to(root): raise Bad(f'{name} is outside the project. Only files under --root are shown.')
    rel = p.relative_to(root).as_posix()
    if NEVER.search(rel): raise Bad(f'{rel} is the kind of file that holds secrets. It is not shown.')
    if p.stat().st_size > 4_000_000: raise Bad(f'{rel} is too large to show.')
    raw = p.read_bytes()
    if b'\0' in raw[:8000]: raise Bad(f'{rel} is not a text file. Pictures go with --pictures.')
    text = raw.decode('utf-8', 'replace')
    if BLOCK.search(text): raise Bad(f'{rel} holds a private key. It is not shown.')
    lines = text.splitlines(); on, add, gone, when = changes(root, rel, since)
    if on is None: on = list(range(1, len(lines)+1)); add = len(lines)
    if not any(l.strip() for l in lines): raise Bad(f'{rel} is empty.')
    a = window(lines, on); cut = lines[a:a+LINES]
    while cut and not cut[-1].strip(): cut.pop()
    clip = lambda s: s if len(s) <= WIDTH else s[:WIDTH-1]+'…'; shown = [clip(cover(l.expandtabs(4).rstrip())) for l in cut]
    return {'file': cover(rel), 'from': a+1, 'lines': shown, 'changed': [n for n in on if a < n <= a+len(shown)], 'added': add, 'removed': gone, 'at': iso(when or p.stat().st_mtime)}

# ---------------------------------------------------------------- pictures
def webp(p):
    """(webp bytes, width, height), small enough to send, without the camera and place notes a photo carries."""
    out = []
    if importlib.util.find_spec('PIL'):
        from PIL import Image, ImageOps
        with Image.open(p) as im:
            im = ImageOps.exif_transpose(im); im = im.convert('RGBA' if im.mode in ('RGBA', 'LA', 'P') else 'RGB')
            if im.mode == 'RGBA': bg = Image.new('RGB', im.size, (12, 20, 23)); bg.paste(im, mask=im.getchannel('A')); im = bg
            for k in (1, .85, .7, .55, .4):
                q = im.copy(); q.thumbnail((int(SIDE[0]*k), int(SIDE[1]*k)), Image.LANCZOS)
                for quality in (80, 70, 60, 50):
                    b = io.BytesIO(); q.save(b, 'WEBP', quality=quality, method=5); out = [b.getvalue(), *q.size]
                    if len(out[0]) <= BYTES: return tuple(out)
        return tuple(out)
    with tempfile.TemporaryDirectory() as d:
        t = Path(d)/'o.webp'; box = lambda k: (int(SIDE[0]*k), int(SIDE[1]*k))
        tools = [('ffmpeg', lambda w, h, q: ['ffmpeg', '-v', 'error', '-y', '-i', str(p), '-frames:v', '1', '-map_metadata', '-1', '-vf', f"scale='min({w},iw)':'min({h},ih)':force_original_aspect_ratio=decrease", '-c:v', 'libwebp', '-quality', str(q), str(t)]),
                 ('magick', lambda w, h, q: ['magick', str(p), '-auto-orient', '-strip', '-resize', f'{w}x{h}>', '-quality', str(q), str(t)]), ('convert', lambda w, h, q: ['convert', str(p), '-auto-orient', '-strip', '-resize', f'{w}x{h}>', '-quality', str(q), str(t)]),
                 ('cwebp', lambda w, h, q: ['cwebp', '-quiet', '-metadata', 'none', '-resize', str(w), '0', '-q', str(q), str(p), '-o', str(t)])]
        for name, cmd in tools:
            if not shutil.which(name): continue
            for k in (1, .8, .6, .4):
                for q in (76, 58):
                    if subprocess.run(cmd(*box(k), q), capture_output=True).returncode or not t.is_file(): break
                    b = t.read_bytes()
                    if len(b) <= BYTES: return (b, *size(b))
                else: continue
                break
    raise Bad(f'{p.name} could not be made into a small webp picture. Pillow, ffmpeg, cwebp or ImageMagick has to be installed, or the file is damaged.')
def size(b):
    if b[12:16] == b'VP8 ': return int.from_bytes(b[26:28], 'little') & 0x3fff, int.from_bytes(b[28:30], 'little') & 0x3fff
    if b[12:16] == b'VP8L': n = int.from_bytes(b[21:25], 'little'); return (n & 0x3fff)+1, (n >> 14 & 0x3fff)+1
    return int.from_bytes(b[24:27], 'little')+1, int.from_bytes(b[27:30], 'little')+1
def shot(spec, root, cover):
    name, _, caption = spec.partition('=') if not Path(spec).is_file() else (spec, '', '')
    p = next((q for q in (Path(name), root/name) if q.is_file()), None)
    if not p: raise Bad(f'There is no picture {name}.')
    try: b, w, h = webp(p)
    except Bad: raise
    except Exception as e: raise Bad(f'{p.name} is not a picture that can be read ({type(e).__name__}).')
    if not caption: caption = re.sub(r'[_\-.]+', ' ', p.stem).strip().capitalize()
    return {'key': hashlib.sha1(b).hexdigest()[:10], 'caption': cover.line(caption, 120), 'at': iso(p.stat().st_mtime), 'w': w, 'h': h}, 'data:image/webp;base64,'+base64.b64encode(b).decode()

# ---------------------------------------------------------------- test results
SUM = re.compile(r'^(?:#\s*)?(?P<name>[^\n:=]{2,80}?)?\s*:?\s*(?P<p>\d+)\s+pass(?:ed|ing)?\b,?\s*(?:(?P<f>\d+)\s+fail(?:ed|ing|ures?)?\b)?(?:,?\s*(?P<s>\d+)\s+(?:skipped|pending|todo|not testable))?', re.M)
GOOD = re.compile(r'^\s*(?:ok\b(?:\s+\d+)?(?:\s*[-:]\s+|\s+)|PASS(?:ED)?\b[:\s]+|[✓✔√]\s*|--- PASS: |\[(?:ok|pass)\]\s*)(?P<t>\S.*)$', re.I | re.M)
FAIL = re.compile(r'^\s*(?:not ok\b(?:\s+\d+)?(?:\s*[-:]\s+|\s+)|FAIL(?:ED|URE)?\b[:\s]+|[✗✘✕×❌]\s*|--- FAIL: |\[(?:fail|failed|error)\]\s*)(?P<t>\S.*)$', re.M)
ANSI = re.compile(r'\x1b\[[0-9;?]*[A-Za-z]')
def results(spec, root, cover):
    name, _, label = spec.partition('=') if not Path(spec).is_file() else (spec, '', '')
    p = next((q for q in (Path(name), root/name) if q.is_file()), None)
    if not p: raise Bad(f'There is no result file {name}.')
    s = ANSI.sub('', p.read_text('utf-8', 'replace'))[-400_000:]; at = iso(p.stat().st_mtime)
    n = {'passed': None, 'failed': 0, 'skipped': 0}; title = label
    good = [m['t'] for m in GOOD.finditer(s) if not re.match(r'\d+(\.\d+)?\s*m?s$', m['t'])]; bad = [m['t'] for m in FAIL.finditer(s) if not re.match(r'\d+$', m['t'])]
    if s.lstrip().startswith('<') and '<testsuite' in s:                       # JUnit
        q = [tuple(int((re.search(rf'\b{k}="(\d+)"', t) or [0, 0])[1]) for k in ('tests', 'failures', 'errors', 'skipped')) for t in re.findall(r'<testsuite\b[^>]*>', s)]; t, f, e, k = map(sum, zip(*q)); n = {'passed': t-f-e-k, 'failed': f+e, 'skipped': k}
        cases = re.findall(r'<testcase\b([^>]*?)(/>|>(.*?)</testcase>)', s, re.S); nm = lambda a: (re.search(r'\bname="([^"]*)"', a) or [0, '?'])[1]; bad = [nm(a) for a, _, b in cases if re.search(r'<(failure|error)\b', b or '')]; good = [nm(a) for a, _, b in cases if not re.search(r'<(failure|error|skipped)\b', b or '')]
    elif (m := re.search(r'^# pass (\d+)\s*$', s, re.M)): f = re.search(r'^# fail (\d+)', s, re.M); k = re.search(r'^# skipped (\d+)', s, re.M); n = {'passed': int(m[1]), 'failed': int(f[1]) if f else 0, 'skipped': int(k[1]) if k else 0}       # node --test
    elif (m := list(re.finditer(r'^=+ (.*\b(?:passed|failed|error).*) in [\d.:]+', s, re.M))) or (m := list(re.finditer(r'^\s*Tests:\s+(.*\btotal\b.*)$', s, re.M))):       # pytest, jest
        g = lambda w: sum(int(x) for x in re.findall(rf'(\d+) {w}', m[-1][1])); n = {'passed': g('passed'), 'failed': g('failed')+g('error'), 'skipped': g('skipped')}
    elif (m := re.findall(r'^test result: \w+\. (\d+) passed; (\d+) failed; (\d+) ignored', s, re.M)): n = dict(zip(('passed', 'failed', 'skipped'), (sum(map(int, c)) for c in zip(*m))))      # cargo
    elif (m := re.search(r'^\s*(\d+) passing\b', s, re.M)): f = re.search(r'^\s*(\d+) failing\b', s, re.M); n = {'passed': int(m[1]), 'failed': int(f[1]) if f else 0, 'skipped': 0}         # mocha
    elif (m := list(SUM.finditer(s))): m = m[-1]; n = {'passed': int(m['p']), 'failed': int(m['f'] or 0), 'skipped': int(m['s'] or 0)}; title = title or (m['name'] or '').strip(' -=#*')
    elif good or bad: n = {'passed': len(good), 'failed': len(bad), 'skipped': 0}
    if n['passed'] is None or sum(n.values()) == 0: raise Bad(f'{p.name} holds no test results that can be read. It needs lines such as "12 passed, 1 failed", "ok name" or "FAIL name".')
    cases = [{'ok': False, 'text': cover.line(t, 150)} for t in bad[:CASES]]+[{'ok': True, 'text': cover.line(t, 150)} for t in good[:max(6, CASES//2-len(bad))]]
    return {'name': cover.line(title or re.sub(r'[_\-.]+', ' ', p.stem), 70).capitalize(), **n, 'at': at, 'cases': cases}

# ---------------------------------------------------------------- the whole desk
def build(desk, doc, root, files=(), since=None, pictures=(), checks=(), now=None, sub=None, stamp=None, cover=None, versions=None):
    """Put new work into a copy of the desk document. Returns (document, {picture path: (document, version it replaces)})."""
    cover = cover or Cover(root); doc = json.loads(json.dumps(doc)); at = doc if sub is None else next(s for s in doc['subs'] if s['name'] == sub)
    w = dict(at.get('work') or {}); w['at'] = stamp
    if now: w['now'] = cover.line(now, 280)
    if files:
        if len(files) > FILES: raise Bad(f'Up to {FILES} files. Pick the ones that show the work best.')
        w['code'] = [code(root, f, since, cover) for f in files]
    if checks:
        if len(checks) > CHECKS: raise Bad(f'Up to {CHECKS} result files.')
        w['checks'] = [results(c, root, cover) for c in checks]
    send = {}
    if pictures:
        most = PICTURES if sub is None else SUB_PICTURES; new = [shot(p, root, cover) for p in pictures[:most]]; old = [p for p in w.get('pictures', []) if p.get('key') not in {n['key'] for n, _ in new}]
        keep = sorted([(n, src) for n, src in new]+[(p, None) for p in old], key=lambda x: x[0]['at'], reverse=True); keep = [k for k in keep if k[1]]+[k for k in keep if not k[1]]; keep = keep[:most]
        slots = {**doc.get('slots', {}), **(versions or {})}; mine = {p.get('src') for p in w.get('pictures', [])}; others = {p.get('src') for x in [doc, *doc.get('subs', [])] for p in (x.get('work') or {}).get('pictures', [])}-mine
        used = others | {p['src'] for p, src in keep if not src}; free = [n for n in range(1, SLOTS+1) if f'pictures/{desk}-{n}' not in used]; same = {p.get('key'): p['src'] for p in w.get('pictures', [])}
        for p, src in keep:
            if not src: continue
            if p['key'] in same and same[p['key']] not in used: p['src'] = same[p['key']]; used.add(p['src']); continue         # already there
            n = next((n for n in free if f'pictures/{desk}-{n}' not in used and f'pictures/{desk}-{n}' not in same.values()), None) or next((n for n in free if f'pictures/{desk}-{n}' not in used), None)
            if not n: raise Bad(f'{desk} has no free place for another picture. Report without --pictures for helpers that are done.')
            p['src'] = f'pictures/{desk}-{n}'; used.add(p['src']); v = int(slots.get(f'{desk}-{n}', 0)); send[p['src']] = ({'id': f'{desk}-{n}', 'key': p['key'], 'at': p['at'], 'w': p['w'], 'h': p['h'], 'src': src}, v); slots[f'{desk}-{n}'] = v+1
        w['pictures'] = sorted([p for p, _ in keep], key=lambda p: p['at'], reverse=True); doc['slots'] = slots
    at['work'] = w
    if sub is not None: at['updatedAt'] = stamp
    doc['updatedAt'] = stamp
    if len(json.dumps(doc, ensure_ascii=False).encode()) > WHOLE: raise Bad('This desk holds too much now. Report fewer files, or clear helpers that are done.')
    return doc, send
