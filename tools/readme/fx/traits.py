"""Builds docs/readme/fx/traits.svg: all 24 fighters, each card cycling its trait's description sentence by sentence
(data/fighters/<id>.json, trait.desc), its T and 2T moves, and a small ring for the trait's own value and range
(trait.vars / trait.max / trait.start), plus the size of its sim hook file (src/sim/traits/<id>.js).
Run: python3 tools/readme/fx/traits.py   Owner: readme-fx."""
import os, re, math
from fxkit import (T, f, width, doc, header, fighters, wrap, num, ROOT, anim_linear, GOLD, MUTED, DIM, CARD, EDGE, EMBER, SKY, VIOLET, GOLDG)

FS = fighters()
COLS, CW, CH, G = 4, 290, 150, 10
ROWS = (len(FS) + COLS - 1) // COLS
W = 40 * 2 + COLS * CW + (COLS - 1) * G
H = 116 + ROWS * (CH + G) + 26
PAGE = 3.4
LINES = 4
TW = CW - 34
TINTS = [GOLD, EMBER, SKY, VIOLET, '#7fe3ef', '#f0a0a3']
p = []
add = p.append
header(add, '%d FIGHTERS, %d TRAITS' % (len(FS), len(FS)), 'Every fighter has one trait on the T button: its own rules, and its own numbers inside the sim state. Each card reads its',
       sub2="fighter's data (trait name, description, T and 2T moves); the ring is the trait's value and range, and the last line its sim hook file.")


def pages_of(fd):
    desc = fd['trait']['desc']
    out = []
    for s in re.split(r'(?<=[.!?])\s+', desc.strip()):
        ls = wrap(s, 12.5, TW)
        for i in range(0, len(ls), LINES):
            out.append(ls[i:i + LINES])
    tm = [m for m in fd['moves'] if m['input'] in ('T', '2T')]
    seen, moves = set(), []
    for m in tm:
        if (m['input'], m['name']) not in seen:
            seen.add((m['input'], m['name']))
            moves.append(m)
    out.append([('%s  %s' % (m['input'], m['name'])) for m in moves][:LINES])
    return out


for i, fd in enumerate(FS):
    x = 40 + (i % COLS) * (CW + G)
    y = 108 + (i // COLS) * (CH + G)
    tint = TINTS[i % len(TINTS)]
    tr = fd['trait']
    add('<rect x="%d" y="%d" width="%d" height="%d" rx="12" fill="%s" stroke="%s"/>' % (x, y, CW, CH, CARD, EDGE))
    # ring: the trait's first ranged value
    vars_ = sorted(tr.get('vars', {}).items(), key=lambda kv: kv[1])
    mx = tr.get('max', {})
    var = next((k for k, _ in vars_ if k in mx), vars_[0][0] if vars_ else None)
    vmax = mx.get(var, 1) if var else 1
    vstart = (tr.get('start') or {}).get(var, 0) if var else 0
    cx, cy, r = x + CW - 34, y + 34, 17
    add('<circle cx="%d" cy="%d" r="%d" fill="none" stroke="#241d38" stroke-width="5"/>' % (cx, cy, r))
    Dr = round(2.6 + (i % 5) * 0.45, 2)
    if vmax <= 12:
        # one pip per step of the value, lighting in turn
        for k in range(vmax):
            a = math.radians(-90 + 360 * (k + 0.5) / vmax)
            px, py = cx + r * math.cos(a), cy + r * math.sin(a)
            t0 = 0.3 + k * (Dr * 0.5 / max(1, vmax))
            add('<circle cx="%s" cy="%s" r="%s" fill="%s" opacity=".15">%s</circle>' % (f(px), f(py), 3.6 if vmax <= 6 else 2.6, tint,
                anim_linear('opacity', [(0, .15), (t0, .15), (t0 + .12, 1), (Dr * 0.8, 1), (Dr * 0.8 + .25, .15), (Dr, .15)], Dr)))
    else:
        s0 = 100 - vstart / vmax * 100
        add('<circle cx="%d" cy="%d" r="%d" fill="none" stroke="%s" stroke-width="5" stroke-linecap="round" pathLength="100" stroke-dasharray="100 100" '
            'transform="rotate(-90 %d %d)" stroke-dashoffset="%s">%s</circle>' % (
                cx, cy, r, tint, cx, cy, f(s0), anim_linear('stroke-dashoffset', [(0, s0), (Dr * 0.45, 0 if vstart < vmax else 72), (Dr * 0.55, 0 if vstart < vmax else 72), (Dr, s0)], Dr)))
    if var:
        add(T(var if len(var) <= 7 else var[:6] + '.', 7.5, weight=700, font='text', x=cx, y=cy + 3, anchor='middle', fill='#c9cee3'))
    add(T(fd['name'], 19, weight=900, tracking=0.03, x=x + 16, y=y + 30, fill='#f3eee2'))
    add(T(tr['name'], 12.5, weight=700, font='text', x=x + 16, y=y + 48, fill=tint))
    if var:
        add(T('%s 0\u2013%s' % (var, num(vmax)), 10, weight=600, font='text', x=x + 22 + width(tr['name'], 12.5, weight=700, font='text'), y=y + 48, fill=DIM))
    pg = pages_of(fd)
    D = round(len(pg) * PAGE, 2)
    off = (i * 0.37) % PAGE
    for k, lines in enumerate(pg):
        t0, t1 = (k * PAGE + off) % D, ((k + 1) * PAGE + off) % D
        g = ''.join(T(ln, 12.5, weight=500, font='text', x=x + 16, y=y + 72 + j * 17, fill='#c9cee3' if k < len(pg) - 1 else '#e8e4dc') for j, ln in enumerate(lines))
        # fade in at t0, out at t1 (wrapping)
        if t0 < t1:
            pts = [(0, 0), (t0, 0), (t0 + .3, 1), (t1 - .3, 1), (t1, 0), (D, 0)]
        else:
            pts = [(0, 1), (t1 - .3, 1), (t1, 0), (t0, 0), (t0 + .3, 1), (D, 1)]
        pts = [(max(0, min(D, a)), b) for a, b in pts]
        pts = sorted(pts, key=lambda q: q[0])
        add('<g opacity="0">%s%s</g>' % (g, anim_linear('opacity', pts, D)))
    # page dots
    for k in range(len(pg)):
        t0, t1 = (k * PAGE + off) % D, ((k + 1) * PAGE + off) % D
        pts = [(0, .25), (t0, .25), (t0 + .01, 1), (t1, 1), (t1 + .01, .25), (D, .25)] if t0 < t1 else [(0, 1), (t1, 1), (t1 + .01, .25), (t0, .25), (t0 + .01, 1), (D, 1)]
        pts = sorted([(max(0, min(D, a)), b) for a, b in pts], key=lambda q: q[0])
        add('<circle cx="%d" cy="%d" r="2.5" fill="%s" opacity=".25">%s</circle>' % (x + 16 + k * 9, y + CH - 14, tint, anim_linear('opacity', pts, D)))
    hook = os.path.join(ROOT, 'src/sim/traits/%s.js' % fd['id'])
    if os.path.exists(hook):
        nlines = sum(1 for _ in open(hook))
        add(T('src/sim/traits/%s.js  \u00b7  %d lines' % (fd['id'], nlines), 9.5, weight=500, font='text', x=x + CW - 14, y=y + CH - 11, anchor='end', fill=DIM))

add(T('Text: data/fighters/<id>.json (trait). Full rules for each: docs/combat.md section 16 and docs/combat/traits.md.', 11.5, weight=500, font='text',
      x=40, y=H - 12, fill=DIM))
doc('traits.svg', W, H, '24 fighters, 24 traits',
    'A grid of all 24 fighters, each card cycling through its trait description and its T and 2T moves, with a small animated ring for the trait value and its range',
    '', p, defs=GOLDG)
