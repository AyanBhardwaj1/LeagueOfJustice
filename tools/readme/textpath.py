"""Outline text into SVG path data with the game's own display font (styles/fonts/*.woff2), so README
SVGs look the same everywhere: GitHub serves SVGs as images, which cannot load fonts. Owner: readme.

    from textpath import text_path
    d, width = text_path("LEAGUE OF JUSTICE", size=66, weight=900, tracking=0.12, font="display")
Needs fontTools and brotli (pip install fonttools brotli).
"""
import io, os
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.varLib import instancer

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
FONTS = {
    'display': os.path.join(ROOT, 'styles', 'fonts', 'big-shoulders-display.woff2'),
    'text': os.path.join(ROOT, 'styles', 'fonts', 'inter.woff2'),
}
_cache = {}


def _font(name, weight):
    key = (name, weight)
    if key not in _cache:
        f = TTFont(FONTS[name])
        if 'fvar' in f:
            axes = {a.axisTag: a for a in f['fvar'].axes}
            loc = {}
            if 'wght' in axes:
                a = axes['wght']
                loc['wght'] = max(a.minValue, min(a.maxValue, weight))
            for tag, a in axes.items():
                if tag not in loc:
                    loc[tag] = a.defaultValue
            f = instancer.instantiateVariableFont(f, loc)
        _cache[key] = f
    return _cache[key]


def text_path(text, size=40, weight=800, tracking=0.0, font='display', x=0.0, y=0.0, anchor='start', prec=1):
    """Path data for `text` with its baseline at y. tracking is in em. Returns (d, advance width)."""
    f = _font(font, weight)
    upm = f['head'].unitsPerEm
    s = size / upm
    cmap = f.getBestCmap()
    gs = f.getGlyphSet()
    hmtx = f['hmtx']
    adv = 0.0
    names = []
    for ch in text:
        g = cmap.get(ord(ch))
        if g is None:
            g = cmap.get(ord('?'))
        names.append(g)
        adv += hmtx[g][0] * s + tracking * size
    adv -= tracking * size
    if anchor == 'middle':
        x -= adv / 2
    elif anchor == 'end':
        x -= adv
    out = []
    cx = x
    for g in names:
        pen = SVGPathPen(gs, ntos=lambda v: (('%.' + str(prec) + 'f') % v).rstrip('0').rstrip('.') or '0')
        tp = TransformPen(pen, (s, 0, 0, -s, cx, y))
        gs[g].draw(tp)
        d = pen.getCommands()
        if d:
            out.append(d)
        cx += hmtx[g][0] * s + tracking * size
    return ' '.join(out), adv


if __name__ == '__main__':
    import sys
    d, w = text_path(sys.argv[1] if len(sys.argv) > 1 else 'LEAGUE OF JUSTICE', size=66, weight=900)
    print(len(d), round(w, 1))


def glyph_run(text, font='display', weight=800):
    """[(glyph name, path d in font units with y up, x advance in font units)], units per em."""
    f = _font(font, weight)
    upm = f['head'].unitsPerEm
    cmap = f.getBestCmap()
    gs = f.getGlyphSet()
    hmtx = f['hmtx']
    out = []
    for ch in text:
        g = cmap.get(ord(ch)) or cmap.get(ord('?'))
        pen = SVGPathPen(gs, ntos=lambda v: str(int(round(v))))
        gs[g].draw(pen)
        out.append((g, pen.getCommands(), hmtx[g][0]))
    return out, upm
