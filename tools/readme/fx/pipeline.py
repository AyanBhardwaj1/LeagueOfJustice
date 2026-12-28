"""Builds docs/readme/fx/pipeline.svg: one display frame's path through the game, as pulses running along wires:
requestAnimationFrame, then 0 to 4 fixed steps (poll input, the CPU thinks, the sim steps, the view and events are
written, audio hears the events), then one draw and the HUD. The order is src/main.js's loop; the step size and cap
are its constants; times are the measured ones (tests/perf/modules.test.mjs via measure.mjs) and the GPU estimate
(tools/gpucost.mjs). Run: python3 tools/readme/fx/pipeline.py   Owner: readme-fx."""
import os, re
from fxkit import (T, f, doc, header, measured, anim_linear, anim_discrete, ROOT, GOLD, MUTED, DIM, CARD, EDGE, EMBER, SKY, VIOLET, GOLDG)

MAIN = open(os.path.join(ROOT, 'src/main.js')).read()
STEP_MS = 1000 / 60
assert 'const STEP_MS = 1000 / 60' in MAIN
MAX_STEPS = int(re.search(r'const MAX_STEPS = (\d+)', MAIN).group(1))
EVENT_MAX = int(re.search(r'export const EVENT_MAX = (\d+)', open(os.path.join(ROOT, 'src/sim/events.js')).read()).group(1))
MS = measured()
perf = '\n'.join(MS['perf']['lines'])
ms = {k: float(re.search(r'%s script time ([\d.]+) ms' % k, perf).group(1)) for k in ('sim', 'ai', 'render', 'audio')}
gpu = MS['gpucost']['scenes']['fight']['total']
W, H = 1280, 500
D = 4.0
p = []
add = p.append
header(add, 'ONE FRAME, END TO END', 'What happens between two screen refreshes (src/main.js). Input and the sim run in fixed %.2f ms steps, 0 to %d of them a frame;' % (STEP_MS, MAX_STEPS),
       sub2='then the frame is drawn once, blending the last two states. Everything after the sim reads only the view and the event ring, never the state itself.')

nodes = {
    'raf': (40, 190, 130, 'requestAnimation', 'Frame: the clock', MUTED, ''),
    'poll': (200, 190, 140, 'input.poll()', 'two 16-bit words', SKY, 'src/input'),
    'cpu': (370, 190, 140, 'CPU think()', 'reads the view only', VIOLET, '%.3f ms' % ms['ai']),
    'sim': (540, 190, 150, 'step(m, b1, b2)', 'integers, one array', GOLD, '%.3f ms' % ms['sim']),
    'view': (720, 190, 150, 'fillView + events', 'ring of %d x 8 ints' % EVENT_MAX, GOLD, 'src/sim/view.js'),
    'aud': (960, 116, 260, 'audio.events(ring)', 'hits, blocks, supers make sound', '#7fe3ef', '%.3f ms' % ms['audio']),
    'ren': (960, 206, 260, 'renderer.frame(prev, now, alpha)', 'CPU side, GPU estimate %.1f ms' % gpu, EMBER, '%.3f ms' % ms['render']),
    'hud': (960, 296, 260, 'HUD, afterFrame(view)', 'health, meter, timer, combo', '#c9a0ff', 'measured in the browser'),
}
for k, (x, y, w, a, b, col, foot) in nodes.items():
    add('<rect class="nd n_%s" x="%d" y="%d" width="%d" height="62" rx="10" fill="%s" stroke="%s" stroke-width="1.6"/>' % (k, x, y, w, CARD, col))
    add(T(a, 13, weight=800, font='text', x=x + 12, y=y + 24, fill='#f3eee2'))
    add(T(b, 10.5, weight=500, font='text', x=x + 12, y=y + 42, fill=MUTED))
    if foot:
        add(T(foot, 10, weight=700, font='text', x=x + 12, y=y + 56, fill=col))


def mid_r(k):
    x, y, w = nodes[k][:3]
    return x + w, y + 31


def mid_l(k):
    x, y, w = nodes[k][:3]
    return x, y + 31


wires = []
def wire(a, b, name):
    (x0, y0), (x1, y1) = mid_r(a), mid_l(b)
    d = 'M %s %s C %s %s %s %s %s %s' % (f(x0), f(y0), f((x0 + x1) / 2), f(y0), f((x0 + x1) / 2), f(y1), f(x1), f(y1))
    add('<path d="%s" fill="none" stroke="#3a3356" stroke-width="2"/>' % d)
    wires.append((name, d))
    return d


wire('raf', 'poll', 'w0')
wire('poll', 'cpu', 'w1')
wire('cpu', 'sim', 'w2')
wire('sim', 'view', 'w3')
for k in ('aud', 'ren', 'hud'):
    wire('view', k, 'o_' + k)
# the step loop: view back to poll
lx0, ly0 = nodes['view'][0] + 75, 252
lx1 = nodes['poll'][0] + 70
loop = 'M %d %d C %d %d %d %d %d %d' % (lx0, ly0, lx0, 330, lx1, 330, lx1, ly0)
add('<path d="%s" fill="none" stroke="#5a4a2a" stroke-width="2" stroke-dasharray="6 5"/>' % loop)
add('<path d="M %d %d l -6 10 h 12 z" fill="#5a4a2a"/>' % (lx1, ly0))
add(T('again while a whole %.2f ms step is waiting, at most %d times; a slower frame drops the rest' % (STEP_MS, MAX_STEPS), 11.5, weight=600, font='text',
      x=(lx0 + lx1) / 2, y=326, anchor='middle', fill='#c79a52'))
add(T('audio: every step  \u00b7  draw and HUD: once a frame', 11, weight=500, font='text', x=960, y=380, fill=DIM))

# pulses: raf -> poll -> cpu -> sim -> view, loop once, then out to the three consumers
SEG = 0.32
sched = [('w0', 0.0), ('w1', SEG), ('w2', 2 * SEG), ('w3', 3 * SEG), ('loop', 4 * SEG), ('w1', 5 * SEG), ('w2', 6 * SEG), ('w3', 7 * SEG)]
paths = dict(wires)
paths['loop'] = loop
for name, t0 in sched:
    d = paths[name]
    t1 = t0 + SEG * (1.6 if name == 'loop' else 1)
    add('<circle r="6" fill="#fff8e6" opacity="0"><animateMotion dur="%ss" repeatCount="indefinite" path="%s" keyPoints="0;0;1;1" keyTimes="0;%.4f;%.4f;1" calcMode="linear"/>%s</circle>' % (
        D, d, t0 / D, t1 / D, anim_discrete('opacity', [(0, 0), (t0, 1), (t1, 0)], D)))
t_out = 8 * SEG + 0.5 * SEG
for k in ('aud', 'ren', 'hud'):
    d = paths['o_' + k]
    t0 = t_out if k != 'aud' else 4 * SEG - 0.02
    t1 = t0 + SEG * 1.2
    add('<circle r="6" fill="#fff8e6" opacity="0"><animateMotion dur="%ss" repeatCount="indefinite" path="%s" keyPoints="0;0;1;1" keyTimes="0;%.4f;%.4f;1" calcMode="linear"/>%s</circle>' % (
        D, d, t0 / D, t1 / D, anim_discrete('opacity', [(0, 0), (t0, 1), (t1, 0)], D)))
    if k == 'aud':   # audio also hears the second step
        t0b = 8 * SEG
        add('<circle r="6" fill="#fff8e6" opacity="0"><animateMotion dur="%ss" repeatCount="indefinite" path="%s" keyPoints="0;0;1;1" keyTimes="0;%.4f;%.4f;1" calcMode="linear"/>%s</circle>' % (
            D, d, t0b / D, (t0b + SEG * 1.2) / D, anim_discrete('opacity', [(0, 0), (t0b, 1), (t0b + SEG * 1.2, 0)], D)))
# node glows as the pulse arrives
arrive = {'poll': [SEG, 5 * SEG], 'cpu': [2 * SEG, 6 * SEG], 'sim': [3 * SEG, 7 * SEG], 'view': [4 * SEG, 8 * SEG],
          'aud': [5.2 * SEG, 9.2 * SEG], 'ren': [t_out + 1.2 * SEG], 'hud': [t_out + 1.2 * SEG], 'raf': [0.01]}
for k, ts in arrive.items():
    x, y, w, _, _, col, _ = nodes[k]
    pts = [(0, 0)]
    for t in ts:
        pts += [(t, 0), (t + 0.04, 0.35), (t + 0.45, 0)]
    pts.append((D, 0))
    add('<rect x="%d" y="%d" width="%d" height="62" rx="10" fill="%s" opacity="0">%s</rect>' % (x, y, w, col, anim_linear('opacity', sorted(pts), D)))
# step counter at the sim
for k, t in enumerate((3 * SEG, 7 * SEG)):
    add('<g opacity="0">%s%s</g>' % (T('step %d' % (k + 1), 11, weight=800, font='text', tracking=0.08, x=nodes['sim'][0] + nodes['sim'][2] - 10, y=nodes['sim'][1] - 8, anchor='end', fill=GOLD),
        anim_discrete('opacity', [(0, 0), (t, 1), (t + 4 * SEG if k == 0 else D - 0.4, 0)], D)))

# ---- the frame budget, to scale
FX, FW = 40, W - 80
FY = 408
PX = FW / STEP_MS
add(T('ONE 60 HZ FRAME, TO SCALE', 11, weight=800, tracking=0.2, x=FX, y=FY - 10, fill=GOLD))
add('<rect x="%d" y="%d" width="%d" height="22" rx="4" fill="#16132a" stroke="%s"/>' % (FX, FY, FW, EDGE))
add('<rect x="%d" y="%d" width="%s" height="22" rx="4" fill="%s" fill-opacity=".12" stroke="%s" stroke-opacity=".5" stroke-dasharray="4 3"/>' % (FX, FY, f(4 * PX), GOLD, GOLD))
add(T('script budget 4 ms', 10, weight=700, font='text', x=FX + 4 * PX - 6, y=FY + 15, anchor='end', fill='#c79a52'))
x = FX
for k, col in (('sim', GOLD), ('ai', VIOLET), ('render', EMBER), ('audio', '#7fe3ef')):
    w = max(1.5, ms[k] * PX)
    add('<rect x="%s" y="%d" width="%s" height="22" fill="%s"/>' % (f(x), FY, f(w), col))
    x += w
add(T('measured script %.3f ms' % sum(ms.values()), 10.5, weight=800, font='text', x=FX + 4 * PX + 12, y=FY + 15, fill='#f3eee2'))
GY = FY + 30
add('<rect x="%d" y="%d" width="%d" height="14" rx="3" fill="#16132a" stroke="%s"/>' % (FX, GY, FW, EDGE))
add('<rect x="%d" y="%d" width="%s" height="14" rx="3" fill="%s" fill-opacity=".1" stroke="%s" stroke-opacity=".45" stroke-dasharray="4 3"/>' % (FX, GY, f(10 * PX), SKY, SKY))
add('<rect x="%d" y="%d" width="%s" height="14" rx="3" fill="%s" fill-opacity=".55"/>' % (FX, GY, f(gpu * PX), SKY))
add(T('GPU estimate %.1f ms (tools/gpucost.mjs, no GPU on this machine)  \u00b7  budget 10 ms' % gpu, 10, weight=700, font='text', x=FX + 10 * PX + 8, y=GY + 11, fill='#9ad8f5'))
for t in (0, 4, 8, 10, 12):
    add(T('%d ms' % t, 9.5, weight=500, font='text', x=FX + t * PX, y=GY + 28, anchor='middle', fill=DIM))
add(T('%.1f ms' % STEP_MS, 9.5, weight=700, font='text', x=FX + FW, y=GY + 28, anchor='end', fill=MUTED))
add('<line x1="%d" x2="%d" y1="%d" y2="%d" stroke="#fff" stroke-width="1.6" stroke-opacity=".8">%s</line>' % (FX, FX, FY - 4, GY + 18,
    anim_linear('transform', [(0, (0, 0)), (D * 0.9, (FW, 0)), (D, (FW, 0))], D, transform='translate')))
doc('pipeline.svg', W, H, 'One frame, end to end',
    'One frame of the game: the clock, input poll, the CPU, the fixed-step sim, the view and event ring, then audio, renderer and HUD, with pulses running along the wires and the frame budget drawn to scale',
    '', p, defs=GOLDG)
