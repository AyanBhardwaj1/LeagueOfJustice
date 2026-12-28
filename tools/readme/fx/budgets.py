"""Builds docs/readme/fx/budgets.svg: the speed budgets of docs/perf.md as gauges that fill to the latest measurement.
Script time, draw calls and garbage: tests/perf/modules.test.mjs (run by measure.mjs --perf, on this GPU-less build
machine). Graphics: tools/gpucost.mjs (an estimate for the target M1, not a measurement). GPU memory: the speed test
figure in docs/perf.md. Triangles: the model and stage files. Run: python3 tools/readme/fx/budgets.py   Owner: readme-fx."""
import os, re
from fxkit import (T, f, doc, header, measured, anim_linear, num, ROOT, GOLD, MUTED, DIM, CARD, EDGE, EMBER, SKY, C_MINUS, GOLDG)

W, H = 1280, 690
MS = measured()
perf = '\n'.join(MS['perf']['lines'])
perf_md = open(os.path.join(ROOT, 'docs/perf.md')).read()


def grab(rx, text=perf, cast=float):
    m = re.search(rx, text)
    return cast(m.group(1)) if m else None


script = grab(r'all parts together ([\d.]+) ms')
draws = grab(r'draw calls a frame ([\d.]+)')
parts = {k: grab(r'%s script time ([\d.]+) ms' % k) for k in ('sim', 'ai', 'render', 'audio')}
pbudget = {k: grab(r'%s script time [\d.]+ ms a frame \(median [\d.]+, 99th [\d.]+; budget ([\d.]+)\)' % k) for k in parts}
garbage = dict((m.group(1), float(m.group(2))) for m in re.finditer(r'(\w+): garbage ([\d.]+) bytes a frame', perf))
gpu = MS['gpucost']['scenes']['fight']['total']
gpu_super = MS['gpucost']['scenes']['super']['total']
gpumem = grab(r'GPU memory estimate (\d+) MB', perf_md, int)
F = MS['assets']['fighters']
near = max(F, key=lambda x: x['near'])
far = max(F, key=lambda x: x['far'])
stages = {}
for s in MS['assets']['stages']:
    stages[s['stage']] = stages.get(s['stage'], 0) + s['triangles']
big_stage = max(stages.items(), key=lambda kv: kv[1])
budget_tri_near = int(re.search(r'triangles a fighter \| ([\d,]+) near / ([\d,]+) far', perf_md).group(1).replace(',', ''))
budget_tri_far = int(re.search(r'triangles a fighter \| ([\d,]+) near / ([\d,]+) far', perf_md).group(2).replace(',', ''))
budget_stage = int(re.search(r'triangles a stage \| ([\d,]+)', perf_md).group(1).replace(',', ''))
budget_script = float(re.search(r'script \(all JS in a frame\) \| <= ([\d.]+) ms', perf_md).group(1))
budget_gpu = float(re.search(r'graphics \(GPU\) \| <= ([\d.]+) ms', perf_md).group(1))
budget_draw = int(re.search(r'draw calls \| <= (\d+)', perf_md).group(1))
budget_mem = int(re.search(r'GPU memory \| <= (\d+) MB', perf_md).group(1))

p = []
add = p.append
header(add, 'THE SPEED BUDGET', 'Target: a fanless MacBook Air M1 at a locked 60 fps, 16.7 ms a frame (docs/perf.md). Each gauge fills to the latest number the repo has.',
       sub2='The build machine has no GPU, so graphics is an estimate and no frame rate here is a real one; the real ones come from the in-game speed test.')

D = 7.0
gauges = [
    ('SCRIPT', 'all JavaScript in a frame', script, budget_script, 'ms', 'measured: tests/perf/modules.test.mjs', '%.3f'),
    ('GRAPHICS', 'GPU time, two fighters', gpu, budget_gpu, 'ms', 'estimate: tools/gpucost.mjs (super %.1f)' % gpu_super, '%.1f'),
    ('DRAW CALLS', 'a frame, both fighters + stage', draws, budget_draw, '', 'counted at a mock WebGL2 context', '%.1f'),
    ('GPU MEMORY', 'textures + buffers + targets', gpumem, budget_mem, 'MB', 'speed test estimate, docs/perf.md', '%d'),
    ('FIGHTER, NEAR', 'triangles, biggest model', near['near'], budget_tri_near, '', 'assets/fighters/%s/model.json' % near['id'], '%d'),
    ('FIGHTER, FAR', 'triangles, biggest far model', far['far'], budget_tri_far, '', 'assets/fighters/%s/model.json' % far['id'], '%d'),
    ('STAGE', 'triangles, biggest stage', big_stage[1], budget_stage, '', 'assets/stages/%s, all areas' % big_stage[0], '%d'),
    ('SAVE + RESTORE', 'the whole sim state', MS['determinism']['saveRestoreUs'] / 1000.0, 1.0, 'ms', 'measure.mjs, 20,000 times', '%.4f'),
]
CW, CH, G = 284, 190, 14
for i, (title, sub, val, bud, unit, src, fmt) in enumerate(gauges):
    x = 40 + (i % 4) * (CW + G)
    y = 112 + (i // 4) * (CH + G)
    over = val > bud
    col = C_MINUS if over else GOLD
    add('<rect x="%d" y="%d" width="%d" height="%d" rx="12" fill="%s" stroke="%s"/>' % (x, y, CW, CH, CARD, C_MINUS if over else EDGE))
    add(T(title, 13, weight=800, tracking=0.18, x=x + 18, y=y + 26, fill=col))
    add(T(sub, 11, weight=500, font='text', x=x + 18, y=y + 42, fill=MUTED))
    cx, cy, r = x + 84, y + 118, 52
    arc = 'M %s %s A %d %d 0 1 1 %s %s' % (f(cx - r * 0.866), f(cy + r * 0.5), r, r, f(cx + r * 0.866), f(cy + r * 0.5))
    add('<path d="%s" fill="none" stroke="#241d38" stroke-width="11" stroke-linecap="round"/>' % arc)
    pct = min(1.0, val / bud)
    show = max(pct, 0.012)
    fill_to = 100 - show * 100
    sp = 'calcMode="spline" keySplines="0 0 1 1;.2 .7 .3 1;0 0 1 1;.5 0 .5 1"'
    kts = [(0, 100), (0.2, 100), (1.6, fill_to), (D - 0.6, fill_to), (D, 100)]
    add('<path d="%s" fill="none" stroke="%s" stroke-width="11" stroke-linecap="round" pathLength="100" stroke-dasharray="100 100" stroke-dashoffset="100">%s</path>' % (
        arc, 'url(#gold)' if not over else C_MINUS, anim_linear('stroke-dashoffset', kts, D, extra=' ' + sp)))
    ang = -120 + 240 * show
    add('<g transform="translate(%s %s)"><g><line x1="0" y1="6" x2="0" y2="%d" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><circle r="5" fill="#fff"/>%s</g></g>' % (
        f(cx), f(cy), -(r - 12), anim_linear('transform', [(0, -120), (0.2, -120), (1.6, ang), (D - 0.6, ang), (D, -120)], D, transform='rotate', extra=' ' + sp)))
    add(T('0', 9.5, weight=500, font='text', x=cx - r * 0.866 - 2, y=cy + r * 0.5 + 18, anchor='middle', fill=DIM))
    add(T(num(bud) + (' ' + unit if unit else ''), 9.5, weight=500, font='text', x=cx + r * 0.866 + 2, y=cy + r * 0.5 + 18, anchor='middle', fill=DIM))
    vt = (fmt % val).rstrip('0').rstrip('.') if '.' in (fmt % val) else num(int(val))
    under = ('%s of %s' % (unit, num(bud) + (' ' + unit if unit else ''))) if unit else 'of %s' % num(bud)
    if title == 'SAVE + RESTORE':
        vt, under = '%s \u00b5s' % MS['determinism']['saveRestoreUs'], 'of 1 ms'
    add(T(vt, 24, weight=900, x=x + 156, y=y + 108, fill='#f3eee2'))
    add(T(under, 11, weight=600, font='text', x=x + 156, y=y + 126, fill=MUTED))
    pc = val / bud * 100
    add(T(('%.1f%% of budget' % pc) if pc >= 1 else ('%.2f%% of budget' % pc), 11.5, weight=800, font='text', x=x + 156, y=y + 146, fill=col))
    if over:
        add(T('over budget', 11, weight=700, font='text', x=x + 156, y=y + 162, fill=C_MINUS))
    add(T(src, 10, weight=500, font='text', x=x + 18, y=y + CH - 12, fill=DIM))

# ---- script by part, garbage by owner
y0 = 112 + 2 * (CH + G)
add('<rect x="40" y="%d" width="%d" height="128" rx="12" fill="%s" stroke="%s"/>' % (y0, 584, CARD, EDGE))
add(T('SCRIPT BY PART', 12, weight=800, tracking=0.2, x=58, y=y0 + 24, fill=GOLD))
add(T('ms a frame, average  \u00b7  budget', 10.5, weight=500, font='text', x=210, y=y0 + 24, fill=DIM))
for k, name in enumerate(('sim', 'ai', 'render', 'audio')):
    yy = y0 + 50 + k * 19
    v, b = parts[name], pbudget[name]
    add(T({'sim': 'sim step + view', 'ai': 'computer players', 'render': 'renderer, CPU side', 'audio': 'audio'}[name], 11.5, weight=600, font='text', x=58, y=yy + 4, fill='#c9cee3'))
    add('<rect x="200" y="%d" width="300" height="7" rx="3.5" fill="#241d38"/>' % (yy - 3))
    w = max(2.0, 300 * v / b)
    add('<rect x="200" y="%d" width="0" height="7" rx="3.5" fill="url(#gold)">%s</rect>' % (yy - 3, anim_linear('width', [(0, 0), (0.2 + k * 0.1, 0), (1.4 + k * 0.1, w), (D - 0.6, w), (D, 0)], D)))
    add(T('%s / %s' % (('%.3f' % v), num(b)), 11, weight=700, font='text', x=512, y=yy + 4, fill='#e8e4dc'))
gx = 640
add('<rect x="%d" y="%d" width="%d" height="128" rx="12" fill="%s" stroke="%s"/>' % (gx, y0, W - 40 - gx, CARD, EDGE))
add(T('GARBAGE A FRAME', 12, weight=800, tracking=0.2, x=gx + 18, y=y0 + 24, fill=GOLD))
add(T('budget: none in a round (under 1 byte a frame per owner)', 10.5, weight=500, font='text', x=gx + 170, y=y0 + 24, fill=DIM))
order = sorted(garbage.items(), key=lambda kv: kv[1])
for k, (owner, b) in enumerate(order):
    cx = gx + 18 + (k % 3) * 194
    cy = y0 + 56 + (k // 3) * 34
    ok = b < 1
    add('<rect x="%d" y="%d" width="182" height="24" rx="12" fill="%s" fill-opacity=".14" stroke="%s" stroke-opacity=".7"/>' % (cx, cy - 16, SKY if ok else C_MINUS, SKY if ok else C_MINUS))
    add(T(owner, 12, weight=700, font='text', x=cx + 14, y=cy, fill='#e8e4dc'))
    add(T('%.2f B' % b, 12, weight=800, font='text', x=cx + 168, y=cy, anchor='end', fill=SKY if ok else '#f0a0a3'))
add(T('Script, draw calls and garbage: %s run of tests/perf/modules.test.mjs (bench fight, real renderer on a mock WebGL2 context, this shared build machine).' % MS['perf']['when'],
      11, weight=500, font='text', x=40, y=H - 14, fill=DIM))
doc('budgets.svg', W, H, 'The speed budget',
    'Gauges for the speed budgets: script time, GPU time estimate, draw calls, GPU memory, triangles per fighter and stage, save and restore, script by part and garbage per frame by owner, each filling to the latest measurement',
    '', p, defs=GOLDG)
