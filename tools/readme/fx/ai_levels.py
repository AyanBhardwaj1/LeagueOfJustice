"""Builds docs/readme/fx/ai-levels.svg: the six CPU levels. Reaction delay, jitter and chances come from
src/ai/levels.js (read by Node, not copied); each level's name and one-line description are the ones the menu shows (src/ui/catalog.js CPU_LEVELS); the earliest reaction and the throw-tech rates were measured by
tests/ai/cpu.test.mjs and tests/ai/skill.test.mjs (run by measure.mjs --ai). Run: python3 tools/readme/fx/ai_levels.py
Owner: readme-fx."""
import json, os, subprocess
from fxkit import (T, f, doc, header, measured, wrap, anim_linear, anim_discrete, burst, ROOT,
                   GOLD, MUTED, DIM, CARD, EDGE, EMBER, SKY, VIOLET, SPARK, GOLDG)

src = ("import { LEVELS, LEVEL_INFO } from './src/ai/levels.js';"
       "import { CPU_LEVELS } from './src/ui/catalog.js';"
       "process.stdout.write(JSON.stringify({ LEVELS, LEVEL_INFO, CPU_LEVELS }));")
LV = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', src], cwd=ROOT))
LEVELS, INFO = LV['LEVELS'], LV['LEVEL_INFO']
MENU = {c['n']: c for c in LV['CPU_LEVELS']}   # the names and lines a player sees in the menu
for inf in INFO:
    if inf['level'] in MENU:
        inf['name'], inf['about'] = MENU[inf['level']]['name'], MENU[inf['level']]['line']
AI = measured().get('ai') or {}
W, H = 1280, 600
SLOW = 4.0                     # the reaction race runs 4x slower than the game
FS = SLOW / 60.0               # seconds on screen per game frame
D = round(36 * FS + 1.6, 2)
p = []
add = p.append
header(add, 'SIX COMPUTER LEVELS', 'Each level is a row of numbers in src/ai/levels.js. Left: an attack starts and each level reacts after its delay (plus its jitter, the faded band),',
       sub2='shown 4x slower than the game. Right: how often it blocks what it sees, punishes, anti-airs and spends meter. The CPU reads only the view, never your buttons.')

LX, LW = 330, 36 * 12          # reaction lane: 12 px a frame, 0..36 frames
RY0, RH = 124, 70
# lane header: frame ticks
for fr in range(0, 37, 6):
    x = LX + fr * 12
    add('<line x1="%d" x2="%d" y1="%d" y2="%d" stroke="#fff" stroke-opacity=".06"/>' % (x, x, RY0 - 4, RY0 + 6 * RH - 10))
    add(T('%d f' % fr, 10, weight=600, font='text', x=x, y=RY0 - 10, anchor='middle', fill=DIM))
    add(T('%d ms' % round(fr * 1000 / 60), 9, weight=500, font='text', x=x, y=RY0 + 6 * RH + 4, anchor='middle', fill=DIM))
# attack flash at frame 0
add('<g opacity="0">%s%s</g>' % (burst(LX, RY0 - 26, 10), anim_linear('opacity', [(0, 0), (0.05, 1), (0.5, 0), (D, 0)], D)))
add(T('attack starts', 10.5, weight=700, font='text', x=LX + 14, y=RY0 - 22, fill=EMBER))

CH = [('blockReact', 'blocks it'), ('punish', 'punishes'), ('antiAir', 'anti-airs'), ('meterUse', 'uses meter')]
BX0, BWc = 800, 100
for k, (_, lab) in enumerate(CH):
    add(T(lab, 11.5, weight=700, font='text', x=BX0 + k * 112, y=RY0 - 10, fill=MUTED))

for i, (L, inf) in enumerate(zip(LEVELS, INFO)):
    y = RY0 + i * RH
    tint = [MUTED, SKY, '#7fe3ef', GOLD, EMBER, '#ff5a5a'][i]
    add('<rect x="30" y="%d" width="%d" height="%d" rx="10" fill="%s" stroke="%s"/>' % (y, W - 60, RH - 8, CARD, EDGE))
    add(T('LEVEL %d' % inf['level'], 11, weight=800, tracking=0.2, x=46, y=y + 20, fill=tint))
    add(T(inf['name'], 18, weight=900, tracking=0.03, x=118, y=y + 22, fill='#f3eee2'))
    for j, ln in enumerate(wrap(inf['about'], 10.5, 262)[:2]):
        add(T(ln, 10.5, weight=500, font='text', x=46, y=y + 39 + j * 13, fill=DIM))
    # reaction lane
    cy = y + RH / 2 - 4
    d, lo, hi = L['delay'], L['delay'] + L['jitterLo'], L['delay'] + L['jitterHi']
    add('<rect x="%d" y="%s" width="%d" height="6" rx="3" fill="#241d38"/>' % (LX, f(cy - 3), LW))
    add('<rect x="%d" y="%s" width="%d" height="14" rx="4" fill="%s" opacity=".18"/>' % (LX + lo * 12, f(cy - 7), (hi - lo) * 12, tint))
    t_d = d * FS
    add('<rect x="%d" y="%s" width="0" height="6" rx="3" fill="%s">%s</rect>' % (LX, f(cy - 3), tint,
        anim_linear('width', [(0, 0), (t_d, d * 12), (D - 0.3, d * 12), (D, 0)], D)))
    add('<circle cx="0" cy="%s" r="6" fill="#fff">%s</circle>' % (f(cy), anim_linear('cx', [(0, LX), (t_d, LX + d * 12), (D, LX + d * 12)], D)))
    px = LX + d * 12 + 12 if d * 12 + 120 < LW else LX + d * 12 - 116
    pill = ('<rect x="%d" y="%s" width="104" height="22" rx="11" fill="%s"/>' % (px, f(cy - 11), tint) +
            T('reacts: %d f' % d, 11, weight=800, font='text', x=px + 52, y=cy + 4, anchor='middle', fill='#0d0b17'))
    add('<g opacity="0">%s%s</g>' % (pill, anim_discrete('opacity', [(0, 0), (t_d, 1), (D - 0.3, 0)], D)))
    meas = (AI.get('reaction') or {}).get(str(i + 1))
    if meas:
        add(T('earliest measured: %d f' % meas['earliest'], 9.5, weight=600, font='text', x=LX + LW - 2, y=y + RH - 13, anchor='end', fill=DIM))
    # chance bars
    for k, (key, _) in enumerate(CH):
        bx = BX0 + k * 112
        v = L[key]
        add('<rect x="%d" y="%s" width="%d" height="10" rx="5" fill="#241d38"/>' % (bx, f(cy - 5), BWc))
        t0 = 0.15 + k * 0.12 + i * 0.05
        add('<rect x="%d" y="%s" width="0" height="10" rx="5" fill="%s">%s</rect>' % (bx, f(cy - 5), tint,
            anim_linear('width', [(0, 0), (t0, 0), (t0 + 0.6, BWc * v), (D - 0.3, BWc * v), (D, 0)], D, extra=' calcMode="spline" keySplines="0 0 1 1;.2 .7 .3 1;0 0 1 1;.5 0 .5 1"')))
        add(T('%d%%' % round(v * 100), 11, weight=800, font='text', x=bx, y=cy + 22, fill='#e8e4dc'))

yy = RY0 + 6 * RH + 26
tt = AI.get('throwTech')
if tt:
    add(T('Measured throw escapes (tests/ai/skill.test.mjs): ' + ',  '.join('level %d  %d%%' % (l, v) for l, v in zip(tt['levels'], tt['pct'])) +
          '.   Reaction floors (tests/ai/cpu.test.mjs): the earliest reaction is never under the level\'s delay minus its jitter.', 11.5, weight=500, font='text', x=40, y=yy, fill=MUTED))
add(T('Chances are per situation (per attack seen, per jump seen), never per frame. Numbers: src/ai/levels.js. Tests run %s.' % (AI.get('when') or ''), 11.5,
      weight=500, font='text', x=40, y=yy + 20, fill=DIM))
doc('ai-levels.svg', W, H, 'Six computer levels',
    'The six CPU levels from %s to %s: a reaction race where each level responds to an attack after its real delay in frames, and bars for how often each level blocks, punishes, anti-airs and uses meter' % (INFO[0]['name'], INFO[-1]['name']),
    '', p, defs=SPARK + GOLDG)
