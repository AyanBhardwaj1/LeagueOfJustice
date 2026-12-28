"""Builds docs/readme/fx/input-buffer.svg: a 236+H going through the real input buffer. The trace is the sim's own
(measure.mjs): Meridian whiffs far 5H; 236+H goes in during her recovery; the press waits in the buffer and Brine
lance comes out on her first free frame. Windows from data/rules.json (input), history length from src/sim/layout.js.
Run: python3 tools/readme/fx/input_buffer.py   Owner: readme-fx."""
import math, re, os
from fxkit import (T, f, doc, header, fighter, move, measured, rules, anim_discrete, anim_linear, burst, ROOT,
                   GOLD, MUTED, DIM, CARD, EDGE, C_START, C_ACT, C_REC, PHASE, EMBER, SKY, SPARK)

W, H = 1280, 560
MS = measured()
B = MS['buffer']
RI = rules()['input']
MER = fighter('meridian')
LANCE = move(MER, '236H')
HIST_LEN = int(re.search(r'HIST_LEN = (\d+)', open(os.path.join(ROOT, 'src/sim/layout.js')).read()).group(1))
FREE = B['free']
rows = B['rows']
press = next(r['f'] for r in rows if r['bits'] & 7 and r['f'] > 0)
motion0 = next(r['f'] for r in rows if r['bits'] and r['f'] > 0)
F0, F1 = motion0 - 6, FREE + 13
FR = 0.1               # one game frame = 0.1 s on screen (6x slow motion)
X0, PW = 226, 37
n = F1 - F0 + 1
D = round(n * FR + 1.4, 2)
cx = lambda fr: X0 + (fr - F0) * PW + PW / 2
p = []
add = p.append
header(add, '236 + H THROUGH THE INPUT BUFFER', "A real trace from the sim. Meridian whiffs far 5H; 236+H goes in %d frames before she can act again. The H press waits in the" % (FREE - press),
       sub2='buffer and Brine lance comes out on her first free frame, not a frame late. Every number below is data/rules.json (input). 6x slower than the game.')

# ---- windows (brackets above)
def bracket(fa, fb, y, col, label, sub=''):
    xa, xb = X0 + (fa - F0) * PW + 3, X0 + (fb - F0 + 1) * PW - 3
    add('<path d="M %s %d v -6 H %s v 6" fill="none" stroke="%s" stroke-width="1.8"/>' % (f(xa), y, f(xb), col))
    add(T(label, 12, weight=800, font='text', x=xa, y=y - 12, fill=col))
    if sub:
        add(T(sub, 11, weight=500, font='text', x=xa, y=y + 14 - 40, fill=MUTED))
bracket(motion0, press, 150, SKY, '236 within %d frames (motion window)' % RI['motionWindow'])
bracket(press, press + RI['buffer'], 196, GOLD, 'the press stays live %d frames (buffer)' % RI['buffer'])
bracket(FREE - RI['linkWindow'], FREE - 1, 242, '#c9a0ff', 'a normal pressed here still links (%d)' % RI['linkWindow'])

# ---- row labels
Y_ST, Y_BUF, Y_MER, Y_PRJ, Y_REL = 268, 330, 382, 432, 470
for y, lab, sub in [(Y_ST, 'stick + buttons', 'history: last %d frames, in the state' % HIST_LEN), (Y_BUF, 'buffer', 'the waiting press and its age'),
                    (Y_MER, 'Meridian', 'what the sim says she does'), (Y_PRJ, 'Brine lance', 'projectile, %d cm a frame' % LANCE['projectile']['speed'])]:
    add(T(lab, 15, weight=800, tracking=0.03, x=40, y=y + 22, fill='#f3eee2'))
    add(T(sub, 10.5, weight=500, font='text', x=40, y=y + 38, fill=DIM))

ARROW = {6: 0, 3: 45, 2: 90, 1: 135, 4: 180, 7: 225, 8: 270, 9: 315}


def numpad(bits):
    x = (1 if bits & 1024 else 0) - (1 if bits & 512 else 0)
    y = (1 if bits & 128 else 0) - (1 if bits & 256 else 0)
    return 5 + x + 3 * y


lit = []      # drawn bright, revealed by the playhead
dim = []
for r in rows:
    fr = r['f']
    if not F0 <= fr <= F1:
        continue
    x = X0 + (fr - F0) * PW
    # stick
    d = numpad(r['bits'])
    cell = '<rect x="%s" y="%d" width="%d" height="40" rx="7" fill="#1a1630" stroke="#2e2748"/>' % (f(x + 2), Y_ST, PW - 4)
    dim.append(cell)
    if d != 5:
        a = ARROW[d]
        lit.append('<g transform="translate(%s %d) rotate(%d)"><path d="M -9 0 H 6 M 1 -6 L 8 0 L 1 6" fill="none" stroke="%s" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></g>' % (
            f(x + PW / 2), Y_ST + 15, a, SKY))
    else:
        dim.append('<circle cx="%s" cy="%d" r="2.5" fill="#4a4266"/>' % (f(x + PW / 2), Y_ST + 15))
    for k, (bit, name) in enumerate(((1, 'L'), (2, 'M'), (4, 'H'))):
        if r['bits'] & bit:
            lit.append('<circle cx="%s" cy="%d" r="8" fill="%s"/>' % (f(x + PW / 2), Y_ST + 31, EMBER))
            lit.append(T(name, 10, weight=900, x=x + PW / 2, y=Y_ST + 35, anchor='middle', fill='#1a0d05'))
    # buffer
    if r['bufBtn'] and fr <= FREE:
        lit.append('<rect x="%s" y="%d" width="%d" height="30" rx="6" fill="%s" fill-opacity="%s" stroke="%s"/>' % (
            f(x + 2), Y_BUF, PW - 4, GOLD, '.9' if fr < FREE else '1', GOLD))
        lit.append(T('H', 11, weight=900, x=x + PW / 2, y=Y_BUF + 13, anchor='middle', fill='#1a0d05'))
        lit.append(T('age %d' % r['bufAge'], 9, weight=700, font='text', x=x + PW / 2, y=Y_BUF + 25, anchor='middle', fill='#3a2208'))
    elif r['bufBtn']:
        lit.append('<rect x="%s" y="%d" width="%d" height="30" rx="6" fill="none" stroke="%s" stroke-opacity=".45" stroke-dasharray="3 3"/>' % (f(x + 2), Y_BUF, PW - 4, GOLD))
        lit.append(T('used', 9, weight=700, font='text', x=x + PW / 2, y=Y_BUF + 19, anchor='middle', fill='#a88a4a'))
    dim.append('<rect x="%s" y="%d" width="%d" height="30" rx="6" fill="#16132a"/>' % (f(x + 2), Y_BUF, PW - 4))
    # Meridian
    col = PHASE.get(r['ph'], '#2a2540') if r['state'] == 'attack' else '#2a2540'
    dim.append('<rect x="%s" y="%d" width="%d" height="30" rx="4" fill="%s" opacity=".22"/>' % (f(x + 1), Y_MER, PW - 2, col))
    lit.append('<rect x="%s" y="%d" width="%d" height="30" rx="4" fill="%s"/>' % (f(x + 1), Y_MER, PW - 2, col))
    lab = '5H' if r['move'] == 'f5H' else ('236H' if r['move'] == '236H' else '')
    if lab:
        lit.append(T(lab, 10, weight=800, x=x + PW / 2, y=Y_MER + 19, anchor='middle', fill='#f5f1ff' if r['ph'] == 'recovery' else '#0d0b17'))
    # relative frame number
    rel = fr - FREE
    add(T('%+d' % rel if rel else '0', 10, weight=600, font='text', x=x + PW / 2, y=Y_REL + 14, anchor='middle', fill=GOLD if rel == 0 else DIM))
add(T('frames from her first free frame', 10.5, weight=500, font='text', x=40, y=Y_REL + 14, fill=DIM))
add(''.join(dim))
# projectile: spawns on move frame spawnAt of 236H, flies speed cm/frame
spawn_f = FREE + LANCE['projectile']['spawnAt'] - 1
lance_x0 = cx(spawn_f)
lance = ('<g><path d="M -26 0 L 18 -5 L 30 0 L 18 5 Z" fill="%s"/><path d="M -40 -3 L -24 0 L -40 3" fill="none" stroke="%s" stroke-width="2"/>'
         '<circle cx="18" r="9" fill="url(#spark)" opacity=".7"/></g>') % (SKY, SKY)
t_sp = (spawn_f - F0) * FR
pw = LANCE['projectile']['speed'] / 10.0 * PW / 3.0   # drawn at a third of true scale so it stays on screen
pts = [(0, (lance_x0, Y_PRJ + 15)), (t_sp, (lance_x0, Y_PRJ + 15)), (n * FR, (lance_x0 + (F1 - spawn_f) * pw, Y_PRJ + 15)), (D, (lance_x0 + (F1 - spawn_f) * pw, Y_PRJ + 15))]
add('<g opacity="0">%s%s%s</g>' % (lance.replace('<g>', '<g>' + anim_linear('transform', pts, D, transform='translate'), 1),
    anim_discrete('opacity', [(0, 0), (t_sp, 1), (n * FR + 0.6, 0)], D), ''))
# reveal clip + playhead
rev = [(0, PW), (n * FR, n * PW), (D, n * PW)]
rv = []
for i in range(n):
    rv.append((i * FR, (i + 1) * PW))
add('<clipPath id="rv"><rect x="%d" y="%d" width="%d" height="%d">%s</rect></clipPath>' % (X0, Y_ST - 4, PW, Y_PRJ - Y_ST + 4,
    anim_discrete('width', rv + [(n * FR, n * PW)], D)))
add('<g clip-path="url(#rv)">%s</g>' % ''.join(lit))
head = ('<rect x="0" y="%d" width="%d" height="%d" rx="8" fill="#fff" fill-opacity=".05" stroke="#fff" stroke-opacity=".75" stroke-width="1.6"/>' % (Y_ST - 8, PW, Y_MER - Y_ST + 40))
hp = [(i * FR, '%s 0' % f(X0 + i * PW)) for i in range(n)]
add('<g>%s<animateTransform attributeName="transform" type="translate" calcMode="discrete" dur="%ss" repeatCount="indefinite" values="%s" keyTimes="%s"/></g>' % (
    head, D, ';'.join(v for _, v in hp), ';'.join('%.4f' % (t / D) for t, _ in hp)))
# the moment it comes out
t_out = (FREE - F0) * FR
xo = cx(FREE)
add('<g opacity="0">%s%s</g>' % (burst(xo, Y_MER + 15, 22, cls='spin') +
    '<rect x="%s" y="%d" width="330" height="34" rx="17" fill="%s"/>' % (f(xo + 30), Y_BUF - 4, EMBER) +
    T('236H  \u00b7  %s comes out on frame 0' % LANCE['name'], 13, weight=800, font='text', x=xo + 46, y=Y_BUF + 17, fill='#1a0d05'),
    anim_discrete('opacity', [(0, 0), (t_out, 1), (t_out + 1.6, 0)], D)))

# ---- measured edges
ed = B['edges']
facts = [
    ('special entered %d frames early' % B['buffer'], ('comes out on frame 0' if ed['special8'] and ed['special8'][0] == FREE else 'dropped'), GOLD),
    ('special entered %d frames early' % (B['buffer'] + 1), ('dropped' if not ed['special9'] else 'comes out'), '#f0a0a3'),
    ('normal pressed %d frames early' % B['linkWindow'], ('links on frame 0' if ed['link5'] and ed['link5'][0] == FREE else 'dropped'), '#c9a0ff'),
    ('normal pressed %d frames early' % (B['linkWindow'] + 1), ('dropped' if not ed['link6'] else 'links'), '#f0a0a3'),
]
add('<rect x="40" y="%d" width="%d" height="44" rx="10" fill="%s" stroke="%s"/>' % (H - 62, W - 80, CARD, EDGE))
add(T('MEASURED', 11, weight=800, tracking=0.22, x=58, y=H - 35, fill=GOLD))
x = 150
for a, b, col in facts:
    add(T(a + ':', 12, weight=500, font='text', x=x, y=H - 35, fill=MUTED))
    add(T(b, 12, weight=800, font='text', x=x, y=H - 21 + 2, fill=col))
    x += 262
add(T('Two attack buttons within %d frames are a pair (the Oath version). Same checks as tests/sim/buffer.test.mjs.' % RI['pairWindow'], 11, weight=500, font='text',
      x=W - 40, y=H - 6, anchor='end', fill=DIM))

doc('input-buffer.svg', W, H, '236 + H through the input buffer',
    'A 236 plus Heavy motion entered during recovery waits in the 8-frame input buffer and Brine lance comes out on the first free frame, with the 15-frame motion window and the 5-frame link window marked',
    '.spin > polygon { transform-box: fill-box; transform-origin: 50% 50%; animation: spin .5s linear infinite; } '
    '@keyframes spin { from { transform: rotate(0) scale(1); } 50% { transform: rotate(22deg) scale(1.25); } to { transform: rotate(45deg) scale(1); } }', p, defs=SPARK)
