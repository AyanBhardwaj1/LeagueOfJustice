"""Builds docs/readme/banner.svg: the broken nine-point oath ring re-forging, then breaking again.
Pure SVG + CSS animation (GitHub shows SVGs as images: no scripts, no web fonts, so all text is outlined
from the game's own fonts). Run: python3 tools/readme/banner.py   Owner: readme."""
import random
from svgkit import T, P, glyph_defs, polar, f, write, REDUCED, GOLD, NIGHT

W, H = 1280, 440
CX, CY = 640, 160
R = 96
rnd = random.Random(9)

# ---- ring pieces (angles clockwise from straight up). The crack runs top to bottom, right of centre.
def arc(a0, a1, r=R):
    x0, y0 = polar(r, a0)
    x1, y1 = polar(r, a1)
    sweep = (a1 - a0) % 360
    return 'M %s %s A %d %d 0 %d 1 %s %s' % (f(x0), f(y0), r, r, 1 if sweep > 180 else 0, f(x1), f(y1))

left = arc(176, 352)
right = arc(18, 150)
crack = 'M 14 -122 L 6 -72 L 22 -42 L 2 4 L 28 40 L 16 78 L 34 122'

spikes = []
for i in range(9):
    a = i * 40
    tip = polar(124, a)
    b0 = polar(103, a - 4.6)
    b1 = polar(103, a + 4.6)
    spikes.append('<polygon class="pt" style="animation-delay:%.2fs" points="%s,%s %s,%s %s,%s"/>' % (
        i * 0.16, f(tip[0]), f(tip[1]), f(b0[0]), f(b0[1]), f(b1[0]), f(b1[1])))

# ---- skyline (two layers) and windows
def skyline(x0, x1, base, hmin, hmax, seed):
    r = random.Random(seed)
    d = ['M %d %d' % (x0, H)]
    x = x0
    y = base
    d.append('V %d' % y)
    while x < x1:
        w = r.choice([18, 22, 26, 30, 36, 40, 46])
        h = r.randint(hmin, hmax)
        y = base - h
        d.append('V %d h %d' % (y, w))
        if r.random() < 0.18:   # spire
            d.append('v -%d h 6 v %d' % (r.randint(10, 26), 0))
        x += w + (6 if d[-1].endswith('v 0') else 0)
    d.append('V %d Z' % H)
    return ' '.join(d)

far = skyline(-60, W + 60, 352, 20, 96, 4)
near_l = 'M0 440 V338 h40 v-22 h18 v34 h30 v-58 h22 v58 h26 v-30 h34 v40 h20 v-76 l12 -14 l12 14 v76 h30 v-36 h40 v26 h22 v-52 h16 v52 h36 v-24 h28 v34 h46 v-64 h10 v-18 h10 v18 h10 v64 h40 V440 Z'
near_r = 'M720 440 V350 h36 v-40 h24 v40 h30 v-64 h18 v64 h26 v-28 h40 v38 h22 v-84 l14 -16 l14 16 v84 h34 v-46 h30 v36 h28 v-58 h18 v58 h36 v-30 h30 v40 h44 v-50 h22 v50 h38 V440 Z'
windows = []
for _ in range(46):
    x = rnd.choice([rnd.randint(30, 560), rnd.randint(730, 1260)])
    y = rnd.randint(296, 350) if 120 < x < 1160 else rnd.randint(300, 420)
    windows.append('<rect class="win" style="animation-delay:-%.1fs;animation-duration:%.1fs" x="%d" y="%d" width="3" height="3"/>' % (
        rnd.uniform(0, 9), rnd.uniform(5, 11), x, y))
stars = []
for _ in range(70):
    stars.append('<circle class="star" style="animation-delay:-%.1fs" cx="%d" cy="%d" r="%.1f"/>' % (
        rnd.uniform(0, 6), rnd.randint(10, W - 10), rnd.randint(10, 250), rnd.choice([0.6, 0.8, 1.0, 1.2])))

# ---- embers rising from the ring
embers = []
for _ in range(26):
    x = CX + rnd.gauss(0, 150)
    y = rnd.randint(250, 330)
    dur = rnd.uniform(5.5, 10)
    embers.append('<circle class="em" style="animation-delay:-%.1fs;animation-duration:%.1fs" cx="%d" cy="%d" r="%.1f"/>' % (
        rnd.uniform(0, dur), dur, x, y, rnd.choice([1.2, 1.6, 2.0, 2.4])))

# ---- type, outlined from styles/fonts (Big Shoulders Display, Inter)
title = P('LEAGUE OF JUSTICE', 78, weight=900, tracking=0.1, x=CX, y=342, anchor='middle')
title_d = title.split('d="')[1].split('"')[0]
tag = T('NINE CITIES SWORE AN OATH. SOMEONE BROKE IT.', 15, weight=600, tracking=0.32, font='text', x=CX, y=377, anchor='middle', fill='#d7dcef')
spec = T('2.5D SUPERHERO FIGHTING  ·  1 VS 1  ·  2 VS 2 TAG  ·  PLAIN WEBGL2  ·  DETERMINISTIC 60 HZ  ·  RUNS IN A BROWSER TAB', 11.5, weight=500, tracking=0.22, font='text', x=CX, y=405, anchor='middle', fill='#8f97b8')

CSS = """
.pt { fill: url(#gold); opacity: .32; animation: pt 8s ease-out infinite; }
@keyframes pt { 0%, 19% { opacity: .32; } 24% { opacity: 1; } 79% { opacity: 1; } 84%, 100% { opacity: .32; } }
.hl, .hr { fill: none; stroke: url(#gold); stroke-width: 7; stroke-linecap: round; animation: 8s cubic-bezier(.2,.7,.3,1.2) infinite; }
.hl { transform: translate(-11px, 4px) rotate(-4deg); animation-name: hl; }
.hr { transform: translate(11px, -3px) rotate(5deg); animation-name: hr; }
@keyframes hl { 0%, 36% { transform: translate(-11px, 4px) rotate(-4deg); } 46%, 81% { transform: none; } 83.5%, 100% { transform: translate(-11px, 4px) rotate(-4deg); } }
@keyframes hr { 0%, 36% { transform: translate(11px, -3px) rotate(5deg); } 46%, 81% { transform: none; } 83.5%, 100% { transform: translate(11px, -3px) rotate(5deg); } }
.crack { fill: none; stroke-linejoin: bevel; stroke-dasharray: 100; animation: crack 8s linear infinite; }
@keyframes crack { 0%, 38% { opacity: 1; stroke-dashoffset: 0; } 45%, 80.9% { opacity: 0; stroke-dashoffset: 100; } 81% { opacity: 1; stroke-dashoffset: 100; } 83% { opacity: 1; stroke-dashoffset: 0; } 100% { opacity: 1; stroke-dashoffset: 0; } }
.halo { animation: halo 8s ease-in-out infinite; }
@keyframes halo { 0%, 38% { opacity: .3; } 48%, 78% { opacity: .9; } 86%, 100% { opacity: .3; } }
.glow { animation: glow 8s ease-in-out infinite; transform-origin: 640px 190px; }
@keyframes glow { 0%, 38% { opacity: .55; transform: scale(1); } 50%, 78% { opacity: 1; transform: scale(1.08); } 88%, 100% { opacity: .55; transform: scale(1); } }
.forge { opacity: 0; animation: forge 8s ease-out infinite; }
@keyframes forge { 0%, 43% { opacity: 0; transform: scale(.2); } 46% { opacity: .95; } 56%, 100% { opacity: 0; transform: scale(1.9); } }
.snap { opacity: 0; animation: snap 8s ease-out infinite; }
@keyframes snap { 0%, 80.8% { opacity: 0; transform: scale(.4); } 82% { opacity: 1; transform: scale(.9); } 90%, 100% { opacity: 0; transform: scale(1.5); } }
.seam { fill: none; stroke: url(#gold); stroke-width: 7; opacity: 0; animation: seam 8s ease-out infinite; }
@keyframes seam { 0%, 43% { opacity: 0; } 47%, 80.8% { opacity: 1; } 81.2%, 100% { opacity: 0; } }
.gem { animation: gem 8s ease-in-out infinite; }
@keyframes gem { 0%, 40% { opacity: .55; } 48%, 79% { opacity: 1; } 85%, 100% { opacity: .55; } }
.shine { animation: shine 8s ease-in-out infinite; }
@keyframes shine { 0%, 46% { transform: translateX(-520px); } 64%, 100% { transform: translateX(1500px); } }
.em { fill: #ffb347; opacity: 0; animation: em 8s linear infinite; }
@keyframes em { 0% { opacity: 0; transform: translate(0, 0); } 12% { opacity: .9; } 70% { opacity: .5; } 100% { opacity: 0; transform: translate(18px, -230px); } }
.win { fill: #ffcf7a; opacity: .55; animation: win 7s steps(1) infinite; }
@keyframes win { 0%, 70% { opacity: .6; } 71%, 86% { opacity: .12; } 87%, 100% { opacity: .6; } }
.star { fill: #fff; opacity: .5; animation: star 4.5s ease-in-out infinite; }
@keyframes star { 0%, 100% { opacity: .15; } 50% { opacity: .7; } }
.far { animation: drift 46s ease-in-out infinite alternate; }
.near { animation: drift2 46s ease-in-out infinite alternate; }
@keyframes drift { from { transform: translateX(-18px); } to { transform: translateX(18px); } }
@keyframes drift2 { from { transform: translateX(10px); } to { transform: translateX(-10px); } }
""" + REDUCED

svg = '''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" role="img" aria-label="League of Justice: nine cities swore an oath, someone broke it">
<title>League of Justice</title>
<style>{CSS}</style>
{GLYPHS}
<defs>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{NIGHT}"/><stop offset=".55" stop-color="#151230"/><stop offset="1" stop-color="#2a0f1c"/></linearGradient>
  <radialGradient id="glowg" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffb347" stop-opacity=".55"/><stop offset=".45" stop-color="#ff5a36" stop-opacity=".16"/><stop offset="1" stop-color="#ff5a36" stop-opacity="0"/></radialGradient>
  <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff1c9"/><stop offset=".45" stop-color="{GOLD}"/><stop offset="1" stop-color="#a8521c"/></linearGradient>
  <linearGradient id="tgold" x1="0" y1="270" x2="0" y2="345" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff6dc"/><stop offset=".5" stop-color="{GOLD}"/><stop offset="1" stop-color="#b0561c"/></linearGradient>
  <linearGradient id="steel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e9eef7"/><stop offset="1" stop-color="#7d8aa6"/></linearGradient>
  <linearGradient id="shineg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <radialGradient id="flashg"><stop offset="0" stop-color="#fff8e6"/><stop offset=".35" stop-color="#ffd27a" stop-opacity=".8"/><stop offset="1" stop-color="#ff7a3d" stop-opacity="0"/></radialGradient>
  <filter id="soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="6"/></filter>
  <filter id="soft2" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.2"/></filter>
  <clipPath id="tclip"><path d="{TD}"/></clipPath>
  <pattern id="grain" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".5" fill="#fff" opacity=".05"/><circle cx="4" cy="3.5" r=".5" fill="#fff" opacity=".035"/></pattern>
</defs>
<rect width="{W}" height="{H}" fill="url(#sky)"/>
<rect width="{W}" height="{H}" fill="url(#grain)"/>
<g>{STARS}</g>
<path class="far" d="{FAR}" fill="#100d22"/>
<g class="near" fill="#0b0a18"><path d="{NL}"/><path d="{NR}"/></g>
<g class="near">{WIN}</g>
<ellipse class="glow" cx="{CX}" cy="190" rx="430" ry="230" fill="url(#glowg)"/>
<g>{EMB}</g>
<g transform="translate({CX} {CY})">
  <circle class="halo" r="{R}" fill="none" stroke="#ff7a3d" stroke-width="12" filter="url(#soft)"/>
  {SPIKES}
  <path class="hl" d="{LEFT}"/>
  <path class="hr" d="{RIGHT}"/>
  <circle class="seam" r="{R}"/>
  <path class="crack" d="{CRACK}" pathLength="100" stroke="#ffb347" stroke-width="11" opacity=".4" filter="url(#soft)"/>
  <path class="crack" d="{CRACK}" pathLength="100" stroke="#fff3d6" stroke-width="3"/>
  <circle class="forge" r="80" fill="url(#flashg)"/>
  <circle class="snap" r="70" fill="url(#flashg)"/>
  <circle r="30" fill="#140d1e" stroke="url(#steel)" stroke-width="3"/>
  <path class="gem" d="M -12 -14 L 0 -22 L 12 -14 L 12 6 L 0 20 L -12 6 Z" fill="url(#gold)"/>
</g>
<path d="{TD}" transform="translate(0 4)" fill="#000" opacity=".55"/>
<path d="{TD}" fill="url(#tgold)"/>
<g clip-path="url(#tclip)"><g transform="skewX(-20)"><rect class="shine" x="40" y="260" width="160" height="100" fill="url(#shineg)"/></g></g>
{TAG}
{SPEC}
<rect x="10" y="10" width="{W2}" height="{H2}" fill="none" stroke="{GOLD}" stroke-opacity=".22" stroke-width="1.5"/>
<path d="M10 40 V10 H40 M{RX0} 10 H{RX1} V40 M{RX1} {BY0} V{BY1} H{RX0} M40 {BY1} H10 V{BY0}" fill="none" stroke="{GOLD}" stroke-width="3"/>
</svg>
'''.format(GLYPHS=glyph_defs(), W=W, H=H, CSS=CSS, NIGHT=NIGHT, GOLD=GOLD, TD=title_d, STARS=''.join(stars), FAR=far, NL=near_l, NR=near_r,
           WIN=''.join(windows), CX=CX, CY=CY, EMB=''.join(embers), R=R, SPIKES=''.join(spikes), LEFT=left, RIGHT=right,
           CRACK=crack, TAG=tag, SPEC=spec, W2=W - 20, H2=H - 20, RX0=W - 40, RX1=W - 10, BY0=H - 40, BY1=H - 10)
write('banner.svg', svg)
