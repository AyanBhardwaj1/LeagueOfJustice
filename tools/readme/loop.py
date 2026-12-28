"""Builds docs/readme/loop.svg: the fixed-step loop of src/main.js on a timeline. Display frames arrive
when they like; the sim steps at exactly 60 Hz from an accumulator (at most 4 steps per frame), and the
renderer draws between the last two states with alpha = leftover / step. The timings are an example; the
step size and the cap are the ones in src/main.js. Run: python3 tools/readme/loop.py   Owner: readme."""
from svgkit import T, glyph_defs, write, REDUCED, GOLD, SKY, EMBER, TIDE

W, H = 1280, 360
STEP = 1000 / 60
MAX_STEPS = 4
X0, X1 = 200, 1220
T0, T1 = 0, 152
DUR = 7.0
xs = lambda t: X0 + (t - T0) / (T1 - T0) * (X1 - X0)
delay = lambda t: (t - T0) / (T1 - T0) * DUR

# example display frames (ms): steady 60 Hz with a little jitter, one slow frame at ~100 ms
raf = [0, 16.8, 33.5, 50.2, 67.0, 100.4, 117.1, 133.9, 150.5]
acc = 0.0
last = None
frames = []
n_step = 0
for t in raf:
    dt = STEP if last is None else t - last
    last = t
    acc += dt
    steps = []
    while acc >= STEP and len(steps) < MAX_STEPS:
        n_step += 1
        steps.append(n_step)
        acc -= STEP
    frames.append((t, dt, steps, acc / STEP))

p = []
add = p.append
add(T('THE LOOP', 15, weight=800, tracking=0.28, x=40, y=44, fill=GOLD))
add(T('One requestAnimationFrame: read input, run 0 to 4 fixed steps of 16.67 ms, then draw once, blending the last two states.', 14, weight=500, font='text', x=40, y=68, fill='#8f97b8'))

lanes = [('Display frames', 'when the browser calls us', 120, SKY), ('Sim steps', 'exactly 60 per second', 196, GOLD), ('Draw', 'alpha = leftover / step', 272, EMBER)]
for name, sub, y, col in lanes:
    add(T(name, 18, weight=800, tracking=0.03, x=40, y=y + 4, fill='#f3eee2'))
    add(T(sub, 12, weight=500, font='text', x=40, y=y + 22, fill='#8f97b8'))
    add('<line x1="%d" x2="%d" y1="%d" y2="%d" stroke="%s" stroke-opacity=".25" stroke-width="1.5"/>' % (X0, X1, y + 12, y + 12, col))

# ideal 60 Hz grid behind the steps
t = 0.0
while t <= T1:
    x = xs(t)
    add('<line x1="%.1f" x2="%.1f" y1="96" y2="300" stroke="#fff" stroke-opacity=".05"/>' % (x, x))
    t += STEP
for ms in range(0, 151, 25):
    add(T('%d ms' % ms, 11, weight=500, font='text', x=xs(ms), y=330, anchor='middle', fill='#6b7190'))

for (t, dt, steps, alpha) in frames:
    x = xs(t)
    d = delay(t)
    slow = dt > 1.5 * STEP
    add('<g class="fl" style="animation-delay:%.2fs">' % d)
    add('<rect x="%.1f" y="100" width="6" height="34" rx="2" fill="%s"/>' % (x - 3, EMBER if slow else SKY))
    add(T('%.1f' % dt, 10.5, weight=600, font='text', x=x, y=94, anchor='middle', fill=EMBER if slow else '#9ad8f5'))
    for k, s in enumerate(steps):
        bx = x + 4 + k * 34
        add('<rect x="%.1f" y="182" width="30" height="28" rx="5" fill="#2a2212" stroke="%s" stroke-width="1.5"/>' % (bx, GOLD))
        add(T(str(s), 13, weight=800, x=bx + 15, y=201, anchor='middle', fill='#fff1c9'))
        add('<path d="M %.1f 134 Q %.1f 160 %.1f 182" fill="none" stroke="%s" stroke-opacity=".5" stroke-width="1.2"/>' % (x, x, bx + 15, GOLD))
    if not steps:
        add(T('0 steps', 11, weight=600, font='text', x=x + 6, y=200, fill='#6b7190'))
    h = max(2, alpha * 30)
    add('<rect x="%.1f" y="%.1f" width="8" height="%.1f" rx="2" fill="%s"/>' % (x - 4, 284 - h, h, EMBER))
    add('</g>')
    if slow:
        add(T('a slow frame: two steps, no time lost', 12, weight=600, font='text', x=x + 74, y=150, fill=EMBER))

add(T('More than 4 steps behind (a stall): the backlog is dropped, the loop never spirals.', 12, weight=500, font='text', x=X1, y=356 - 4, anchor='end', fill='#6b7190'))
# playhead
add('<g class="ph"><line x1="%d" x2="%d" y1="86" y2="300" stroke="#fff" stroke-opacity=".7" stroke-width="1.5"/><circle cx="%d" cy="86" r="4" fill="#fff"/></g>' % (X0, X0, X0))

CSS = """
.fl { opacity: .45; animation: fl %(D)ss ease-out infinite; }
@keyframes fl { 0%% { opacity: 1; } 18%% { opacity: 1; } 30%%, 100%% { opacity: .45; } }
.ph { animation: ph %(D)ss linear infinite; }
@keyframes ph { from { transform: translateX(0); } to { transform: translateX(%(DX)dpx); } }
""" % {'D': DUR, 'DX': X1 - X0} + REDUCED

svg = '''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" role="img" aria-label="The fixed-step loop: display frames, 60 Hz sim steps from an accumulator, and an interpolated draw">
<title>The fixed-step loop</title>
<style>{CSS}</style>
{GLYPHS}
<rect width="{W}" height="{H}" rx="18" fill="#0d0b17"/>
{BODY}
</svg>
'''.format(W=W, H=H, CSS=CSS, BODY='\n'.join(p), GLYPHS=glyph_defs())
write('loop.svg', svg)
