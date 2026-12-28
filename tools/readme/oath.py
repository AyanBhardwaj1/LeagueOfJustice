"""Builds docs/readme/oath.svg: the four-bar Oath meter filling, then spent on a super.
Costs from data/rules.json (meter.max 4000, bar 1000, oathCost 1000, breakawayCost 2000, superCost 4000).
Run: python3 tools/readme/oath.py   Owner: readme."""
import json, os
from svgkit import T, glyph_defs, write, REDUCED, GOLD, EMBER

MR = json.load(open(os.path.join(os.path.dirname(__file__), '..', '..', 'data', 'rules.json')))['meter']

W, H = 1280, 250
DUR = 10.0
X0, Y0, SEGW, SEGH, GAP, SK = 236, 92, 200, 34, 14, 14
p = []
add = p.append
add(T('THE OATH METER', 15, weight=800, tracking=0.28, x=40, y=44, fill=GOLD))
carry = ' It carries over between rounds.' if MR.get('roundStartCarry') else ''
add(T('Four bars, 0 to %s. Hitting fills it; taking or blocking a hit gives %d%% as much.%s' % (format(MR['max'], ','), MR['defenderPercent'], carry), 14, weight=500, font='text', x=40, y=68, fill='#8f97b8'))

# big counter 0..4 (stacked digits, one visible at a time)
for n in range(5):
    add(T(str(n), 86, weight=900, x=120, y=170, anchor='middle', class_='dg d%d' % n, fill='url(#goldT)'))
add(T('OATH', 15, weight=800, tracking=0.25, x=120, y=196, anchor='middle', fill='#c79a52'))

# four skewed segments; each fills in turn, then all drain at once (the super)
fill_at = [0.4, 1.9, 3.4, 4.9]          # seconds at which segment i starts filling (1.2 s each)
for i in range(4):
    x = X0 + i * (SEGW + GAP)
    pts = '%d,%d %d,%d %d,%d %d,%d' % (x + SK, Y0, x + SEGW + SK, Y0, x + SEGW, Y0 + SEGH, x, Y0 + SEGH)
    add('<clipPath id="s%d"><polygon points="%s"/></clipPath>' % (i, pts))
    add('<polygon points="%s" fill="#1c1430" stroke="#3c2f55" stroke-width="1.5"/>' % pts)
    add('<g clip-path="url(#s%d)"><rect class="fill f%d" x="%d" y="%d" width="%d" height="%d" fill="url(#bar)"/></g>' % (i, i, x - 4, Y0, SEGW + SK + 8, SEGH))
    add('<polygon class="lit l%d" points="%s" fill="none" stroke="#ffe7a8" stroke-width="2"/>' % (i, pts))

labels = [(0, '1 bar', 'Oath move', 'a stronger version of a special'),
          (1, '2 bars', 'Unbind', 'escape a combo, once a round'),
          (3, '4 bars', 'Super', 'the biggest move each fighter has')]
for i, top, name, line in labels:
    x = X0 + i * (SEGW + GAP)
    xe = x + SEGW - 2
    add('<line x1="%d" x2="%d" y1="%d" y2="%d" stroke="%s" stroke-opacity=".6"/>' % (xe, xe, Y0 + SEGH + 6, Y0 + SEGH + 20, GOLD))
    add('<line x1="%d" x2="%d" y1="%d" y2="%d" stroke="%s" stroke-opacity=".35"/>' % (x + 4, xe, Y0 + SEGH + 20, Y0 + SEGH + 20, GOLD))
    add(T(top.upper(), 12, weight=800, tracking=0.2, x=x + 4, y=Y0 + SEGH + 40, fill='#c79a52'))
    add(T(name, 22, weight=800, tracking=0.02, x=x + 4, y=Y0 + SEGH + 66, fill='#f3eee2'))
    add(T(line, 12.5, weight=500, font='text', x=x + 4, y=Y0 + SEGH + 86, fill='#8f97b8'))

# the super flash when the meter is spent
add('<g class="sup"><rect x="%d" y="%d" width="%d" height="%d" rx="6" fill="url(#flash)"/>' % (X0 - 20, Y0 - 16, 4 * SEGW + 3 * GAP + SK + 40, SEGH + 32))
add(T('SUPER', 30, weight=900, tracking=0.3, x=X0 + 2 * SEGW + 1.5 * GAP + SK / 2, y=Y0 + 29, anchor='middle', fill='#fff8e6'))
add('</g>')

pct = lambda s: s / DUR * 100
css = []
for i, t in enumerate(fill_at):
    a, b = pct(t), pct(t + 1.2)
    css.append('.f%d { transform: scaleX(0); animation: f%d %ss linear infinite; }' % (i, i, DUR))
    css.append('@keyframes f%d { 0%%, %.1f%% { transform: scaleX(0); } %.1f%%, 69%% { transform: scaleX(1); } 72%%, 100%% { transform: scaleX(0); } }' % (i, a, b))
    css.append('.l%d { opacity: 0; animation: l%d %ss ease-out infinite; }' % (i, i, DUR))
    css.append('@keyframes l%d { 0%%, %.1f%% { opacity: 0; } %.1f%% { opacity: 1; } %.1f%%, 100%% { opacity: 0; } }' % (i, pct(t + 1.15), pct(t + 1.25), pct(t + 2.0)))
# digits: n is visible from the moment bar n is full until the next one fills, 0 after the super
edges = [0] + [pct(t + 1.2) for t in fill_at] + [70.5]
for n in range(5):
    a, b = edges[n], edges[n + 1]
    if n == 0:
        css.append('.d0 { animation: d0 %ss steps(1) infinite; }' % DUR)
        css.append('@keyframes d0 { 0%% { opacity: 1; } %.1f%% { opacity: 0; } 70.5%%, 100%% { opacity: 1; } }' % b)
    else:
        css.append('.d%d { opacity: 0; animation: d%d %ss steps(1) infinite; }' % (n, n, DUR))
        css.append('@keyframes d%d { 0%% { opacity: 0; } %.1f%% { opacity: 1; } %.1f%%, 100%% { opacity: 0; } }' % (n, a, b))
css.append('.sup { opacity: 0; animation: sup %ss ease-out infinite; }' % DUR)
css.append('@keyframes sup { 0%, 69% { opacity: 0; } 70.5% { opacity: 1; } 80%, 100% { opacity: 0; } }')
css.append('.fill { transform-box: fill-box; transform-origin: 0 50%; }')

svg = '''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" role="img" aria-label="The Oath meter: four bars; one bar for an Oath move, two for Unbind, four for a super">
<title>The Oath meter</title>
<style>{CSS}</style>
{GLYPHS}
<defs>
<linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff1c9"/><stop offset=".5" stop-color="#f3b54a"/><stop offset="1" stop-color="#a8521c"/></linearGradient>
<linearGradient id="goldT" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fff1c9"/><stop offset=".5" stop-color="#f3b54a"/><stop offset="1" stop-color="#a8521c"/></linearGradient>
<linearGradient id="bar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe2a0"/><stop offset=".55" stop-color="#f3a93a"/><stop offset="1" stop-color="#b8601e"/></linearGradient>
<radialGradient id="flash"><stop offset="0" stop-color="#ffd27a" stop-opacity=".95"/><stop offset=".6" stop-color="#ff7a3d" stop-opacity=".55"/><stop offset="1" stop-color="#ff7a3d" stop-opacity="0"/></radialGradient>
</defs>
<rect width="{W}" height="{H}" rx="18" fill="#0d0b17"/>
{BODY}
</svg>
'''.format(W=W, H=H, CSS='\n'.join(css) + REDUCED, BODY='\n'.join(p), GLYPHS=glyph_defs())
write('oath.svg', svg)
