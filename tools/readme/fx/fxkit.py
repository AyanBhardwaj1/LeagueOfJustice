"""Shared helpers for the animated README diagrams in docs/readme/fx/ (owner: readme-fx).
Builds on tools/readme/svgkit.py (owner: readme): same palette, same outlined game fonts (GitHub shows SVGs as
images, which cannot load fonts or run scripts), same dark card look. Animation is CSS @keyframes and SMIL only.
Every number comes from data/, src/ or tools/readme/fx/measured.json (written by measure.mjs)."""
import json, os, sys, subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..'))
from svgkit import T, P, glyph_defs, reset_glyphs, width, f, REDUCED, GOLD, GOLD_HI, GOLD_LO, EMBER, TIDE, SKY, VIOLET, MUTED, TEXT, NIGHT  # noqa: E402,F401

ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
OUT = os.path.join(ROOT, 'docs', 'readme', 'fx')
BG = '#0d0b17'
CARD = '#120f20'
EDGE = '#2a2340'
DIM = '#6b7190'
# frame data colours (startup / active / recovery / hit stop / plus / minus)
C_START = '#3fa7b5'
C_ACT = EMBER
C_REC = '#7b6cd9'
C_STOP = GOLD
C_PLUS = SKY
C_MINUS = '#e5484d'
C_STUN = '#c2557a'
PHASE = {'startup': C_START, 'active': C_ACT, 'recovery': C_REC}


def load(rel):
    with open(os.path.join(ROOT, rel)) as fh:
        return json.load(fh)


def rules():
    return load('data/rules.json')


def fighter(fid):
    return load('data/fighters/%s.json' % fid)


def fighters():
    ids = sorted(n[:-5] for n in os.listdir(os.path.join(ROOT, 'data', 'fighters')) if n.endswith('.json'))
    roster = load('data/roster.json')['fighters']
    order = [r['id'] for r in roster if r['id'] in ids]
    return [fighter(i) for i in order + [i for i in ids if i not in order]]


def measured():
    p = os.path.join(HERE, 'measured.json')
    if not os.path.exists(p):
        subprocess.check_call(['node', os.path.join(HERE, 'measure.mjs')], cwd=ROOT)
    with open(p) as fh:
        return json.load(fh)


def move(fd, mid):
    for m in fd['moves']:
        if m['id'] == mid:
            return m
    raise KeyError(mid)


def wrap(text, size, maxw, font='text', weight=500):
    lines, cur = [], ''
    for word in text.split(' '):
        t = (cur + ' ' + word).strip()
        if cur and width(t, size, weight=weight, font=font) > maxw:
            lines.append(cur)
            cur = word
        else:
            cur = t
    if cur:
        lines.append(cur)
    return lines


def neg(t, D):
    """animation-delay that puts a loop of length D at phase t when the page opens (already running)."""
    return '-%.3fs' % ((D - t) % D)


def kt(times, D):
    """SMIL keyTimes from absolute seconds (0..D)."""
    return ';'.join(('%.4f' % min(1.0, max(0.0, t / D))).rstrip('0').rstrip('.') or '0' for t in times)


def num(v):
    """1234 -> 1,234 ; 0.25 -> 0.25"""
    if isinstance(v, int) or (isinstance(v, float) and v.is_integer() and abs(v) >= 1):
        return format(int(v), ',')
    return ('%.3f' % v).rstrip('0').rstrip('.')


def signed(v):
    return ('+%d' % v) if v > 0 else ('\u2212%d' % -v if v < 0 else '0')


def header(add, title, sub, x=40, y=44, sub2=None):
    add(T(title, 15, weight=800, tracking=0.28, x=x, y=y, fill=GOLD))
    add(T(sub, 14, weight=500, font='text', x=x, y=y + 24, fill=MUTED))
    if sub2:
        add(T(sub2, 14, weight=500, font='text', x=x, y=y + 44, fill=MUTED))


def doc(name, W, H, title, aria, css, body, defs='', bg=True):
    svg = ('<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" role="img" aria-label="{A}">\n'
           '<title>{TI}</title>\n<style>{CSS}</style>\n{G}\n<defs>{D}</defs>\n{BG}\n{B}\n</svg>\n').format(
        W=W, H=H, A=aria.replace('"', "'"), TI=title, CSS=css + '\n' + REDUCED, G=glyph_defs(), D=defs,
        BG=('<rect width="%d" height="%d" rx="18" fill="%s"/>' % (W, H, BG)) if bg else '', B='\n'.join(body) if isinstance(body, list) else body)
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, name)
    with open(path, 'w') as fh:
        fh.write(svg)
    n = len(svg.encode())
    print('wrote', os.path.relpath(path, ROOT), n, 'bytes')
    assert n < 400 * 1024, '%s is over 400 KB' % name
    for bad in ('<script', 'foreignObject', '@import', 'url(http', 'href="http'):
        assert bad not in svg, '%s contains %s' % (name, bad)
    reset_glyphs()
    return path


SPARK = ('<radialGradient id="spark"><stop offset="0" stop-color="#fff8e6"/><stop offset=".4" stop-color="#ffd27a" stop-opacity=".85"/>'
         '<stop offset="1" stop-color="#ff7a3d" stop-opacity="0"/></radialGradient>')
GOLDG = ('<linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff1c9"/><stop offset=".45" stop-color="%s"/>'
         '<stop offset="1" stop-color="#a8521c"/></linearGradient>' % GOLD)


def burst(cx, cy, r, cls='', style='', rays=8, col='#fff1c9'):
    """a hit spark: glow + star rays (scale/fade it with CSS on the group)."""
    import math
    pts = []
    for i in range(rays * 2):
        a = math.pi * i / rays
        rr = r if i % 2 == 0 else r * 0.32
        pts.append('%s,%s' % (f(math.cos(a) * rr), f(math.sin(a) * rr)))
    return ('<g class="%s" style="%s" transform="translate(%s %s)"><circle r="%s" fill="url(#spark)"/>'
            '<polygon points="%s" fill="%s"/></g>') % (cls, style, f(cx), f(cy), f(r * 1.25), ' '.join(pts), col)


def _rle(pts):
    out = []
    for t, v in pts:
        if not out or out[-1][1] != v:
            out.append((t, v))
    return out


def anim_discrete(attr, pts, D, extra=''):
    """SMIL step animation: pts = [(seconds, value)], value holds until the next point; loops every D s."""
    pts = _rle(sorted(pts, key=lambda p: p[0]))
    if pts[0][0] > 0:
        pts.insert(0, (0, pts[-1][1]))
    return '<animate attributeName="%s" calcMode="discrete" dur="%ss" repeatCount="indefinite" values="%s" keyTimes="%s"%s/>' % (
        attr, f(D) if D >= 1 else D, ';'.join(str(v) for _, v in pts), kt([t for t, _ in pts], D), extra)


def _compress_linear(pts):
    if len(pts) < 3:
        return pts
    out = [pts[0]]
    for i in range(1, len(pts) - 1):
        (t0, a), (t1, b), (t2, c) = pts[i - 1], pts[i], pts[i + 1]
        if isinstance(a, tuple):
            same = all(abs((b[k] - a[k]) * (t2 - t1) - (c[k] - b[k]) * (t1 - t0)) < 1e-6 for k in range(len(a)))
        else:
            same = abs((b - a) * (t2 - t1) - (c - b) * (t1 - t0)) < 1e-6
        if not same:
            out.append(pts[i])
    out.append(pts[-1])
    return out


def anim_linear(attr, pts, D, transform=None, extra=''):
    """SMIL linear animation through pts = [(seconds, value or (x, y))]; first point must be at 0, last at D."""
    pts = _compress_linear(pts)
    fmt = (lambda v: '%s %s' % (f(v[0]), f(v[1]))) if isinstance(pts[0][1], tuple) else (lambda v: f(v))
    vals = ';'.join(fmt(v) for _, v in pts)
    if transform:
        return '<animateTransform attributeName="transform" type="%s" dur="%ss" repeatCount="indefinite" values="%s" keyTimes="%s"%s/>' % (
            transform, D, vals, kt([t for t, _ in pts], D), extra)
    return '<animate attributeName="%s" dur="%ss" repeatCount="indefinite" values="%s" keyTimes="%s"%s/>' % (
        attr, D, vals, kt([t for t, _ in pts], D), extra)
