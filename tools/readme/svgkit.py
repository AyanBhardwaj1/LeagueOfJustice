"""Small helpers shared by the README SVG builders. Owner: readme."""
import math, os, sys

sys.path.insert(0, os.path.dirname(__file__))
from textpath import text_path, glyph_run  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'docs', 'readme')

# palette: night, gold and the broken ring (same tokens as styles/ui.css)
NIGHT = '#07070f'
INK = '#14101f'
GOLD = '#f3b54a'
GOLD_HI = '#fff1c9'
GOLD_LO = '#a8521c'
EMBER = '#ff7a3d'
TIDE = '#2d6f7a'
SKY = '#7dd3fc'
VIOLET = '#a78bfa'
MUTED = '#8f97b8'
TEXT = '#e8e4dc'


_GLYPHS = {}   # id -> path d (font units, y up); written once per file by glyph_defs()


def reset_glyphs():
    _GLYPHS.clear()


def glyph_defs():
    return '<defs>' + ''.join('<path id="%s" d="%s"/>' % (k, d) for k, d in sorted(_GLYPHS.items()) if d) + '</defs>'


def T(text, size, weight=800, tracking=0.0, font='display', x=0, y=0, anchor='start', **attrs):
    """Outlined text: each glyph is defined once in <defs> (glyph_defs()) and placed with <use>, which keeps
    text-heavy SVGs small. Extra attributes go on the <g> (class_ -> class)."""
    run, upm = glyph_run(text, font=font, weight=weight)
    s = size / upm
    track = tracking * size / s
    adv = sum(a for _, _, a in run) + track * (len(run) - 1)
    if anchor == 'middle':
        x -= adv * s / 2
    elif anchor == 'end':
        x -= adv * s
    a = ' '.join('%s="%s"' % (k.rstrip('_').replace('__', '-'), v) for k, v in attrs.items())
    uses = []
    cx = 0.0
    tag = '%s%d' % (font[0], weight)
    for name, d, w in run:
        gid = '%s-%s' % (tag, name.replace('.', '_'))
        if d:
            _GLYPHS[gid] = d
            uses.append('<use href="#%s" x="%d"/>' % (gid, round(cx)))
        cx += w + track
    return '<g transform="translate(%s %s) scale(%s %s)" %s>%s</g>' % (f(x), f(y), ('%.5f' % s).rstrip('0'), ('%.5f' % -s).rstrip('0'), a, ''.join(uses))


def P(text, size, weight=800, tracking=0.0, font='display', x=0, y=0, anchor='start', **attrs):
    """Outlined text as one <path> (for clip paths and masks)."""
    d, w = text_path(text, size=size, weight=weight, tracking=tracking, font=font, x=x, y=y, anchor=anchor)
    a = ' '.join('%s="%s"' % (k.rstrip('_').replace('__', '-'), v) for k, v in attrs.items())
    return '<path d="%s" %s/>' % (d, a)


def width(text, size, weight=800, tracking=0.0, font='display'):
    return text_path(text, size=size, weight=weight, tracking=tracking, font=font)[1]


def polar(r, deg, cx=0.0, cy=0.0):
    """deg measured clockwise from straight up."""
    a = math.radians(deg)
    return cx + r * math.sin(a), cy - r * math.cos(a)


def f(v):
    return ('%.1f' % v).rstrip('0').rstrip('.')


def write(name, svg):
    path = os.path.join(OUT, name)
    with open(path, 'w') as fh:
        fh.write(svg)
    print('wrote', os.path.relpath(path, ROOT), len(svg.encode()), 'bytes')
    return path


REDUCED = '@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation: none !important; } }'
