"""Builds docs/readme/fx/hitboxes.svg: Meridian's far 5L and 623M stepping frame by frame, with the hit boxes and
hurt boxes the sim's view writes on each frame (measure.mjs records them from fillView), over her silhouette
(docs/art, via tools/readme/silhouettes.mjs). Boxes appear and vanish on their real frames; strike and throw
invulnerability show the frames the sim reports. Run: python3 tools/readme/fx/hitboxes.py   Owner: readme-fx."""
import json, os, subprocess
from fxkit import (T, f, width, doc, header, fighter, move, measured, anim_discrete, ROOT,
                   GOLD, MUTED, DIM, CARD, EDGE, C_START, C_ACT, C_REC, PHASE, EMBER, SKY)

W, H = 1280, 600
MER = fighter('meridian')
MS = measured()
FR = 1 / 12            # one game frame = 1/12 s on screen (5x slow motion)
S = 1.0                # px per cm
sil = json.loads(subprocess.check_output(['node', os.path.join(ROOT, 'tools/readme/silhouettes.mjs')], cwd=ROOT))
SIL = next(s for s in sil if s['id'] == 'meridian')
HURT, HURT_EDGE, HIT, HIT_EDGE = '#3fa7b5', '#7fe3ef', EMBER, '#ffc39c'
p = []
add = p.append
header(add, 'HIT BOXES AND HURT BOXES, FRAME BY FRAME', "What the sim tests each frame: orange hit boxes against teal hurt boxes, in centimetres. Recorded from the sim's own view",
       sub2='of two of Meridian\'s moves (data/fighters/meridian.json), and played back at one fifth of the game\'s speed.')
defs = ['<g id="meri" fill="#27223f" stroke="#4b4370" stroke-width="1.2" stroke-linejoin="round">%s</g>' % SIL['svg']]


def panel(px, mid, inp, sub, facts):
    rows = MS['boxes'][inp]
    mv = move(MER, rows[0]['move'])
    total = mv['startup'] + mv['active'] + mv['recovery']
    n = len(rows)
    D = round(n * FR + 0.9, 2)
    pw, gy = 580, 444           # panel width, ground line
    feet = px + 150
    x0w = rows[0]['x']
    add('<rect x="%d" y="112" width="%d" height="420" rx="14" fill="%s" stroke="%s"/>' % (px, pw, CARD, EDGE))
    add(T(mv['input'] if mv['input'] != '5L' else '5L', 26, weight=900, x=px + 20, y=148, fill=GOLD))
    add(T('%s  \u00b7  %s' % (mv['name'], sub), 15, weight=800, tracking=0.03, x=px + 34 + width(mv['input'], 26, weight=900), y=146, fill='#f3eee2'))
    # ground + ruler (cm forward from where she stands)
    add('<line x1="%d" x2="%d" y1="%d" y2="%d" stroke="#3a3356" stroke-width="2"/>' % (px + 16, px + pw - 16, gy, gy))
    for cm in range(-50, 301, 25):
        x = feet + cm * S
        if px + 20 < x < px + 380:
            big = cm % 50 == 0
            add('<line x1="%s" x2="%s" y1="%d" y2="%d" stroke="#4a4266" stroke-width="1"/>' % (f(x), f(x), gy, gy + (8 if big else 4)))
            if big:
                add(T('%d cm' % cm if cm else '0', 10, weight=500, font='text', x=x, y=gy + 20, anchor='middle', fill=DIM))
    for cm in (100, 200):
        y = gy - cm * S
        add('<line x1="%d" x2="%d" y1="%s" y2="%s" stroke="#fff" stroke-opacity=".05"/>' % (px + 16, px + 380, f(y), f(y)))
        add(T('%d cm' % cm, 10, weight=500, font='text', x=px + 22, y=y - 4, fill=DIM))
    # one group per frame, shown only on that frame
    for i, r in enumerate(rows):
        g = []
        ox = feet + (r['x'] - x0w) * S
        oy = gy - r['y'] * S
        g.append('<use href="#meri" transform="translate(%s %s) scale(%s %s)" opacity=".9"/>' % (f(ox), f(oy), S, -S))
        inv = r['inv']
        for k, b in enumerate(r['hurt']):
            bx0, by0, bx1, by1 = b
            x, y, w, h = feet + (bx0 - x0w) * S, gy - by1 * S, (bx1 - bx0) * S, (by1 - by0) * S
            limb = k >= 2
            if inv & 1:
                g.append('<rect x="%s" y="%s" width="%s" height="%s" fill="#fff" fill-opacity=".06" stroke="#fff" stroke-width="1.6" stroke-dasharray="5 4"/>' % (f(x), f(y), f(w), f(h)))
            else:
                g.append('<rect x="%s" y="%s" width="%s" height="%s" fill="%s" fill-opacity=".24" stroke="%s" stroke-width="1.6"%s/>' % (
                    f(x), f(y), f(w), f(h), HURT, HURT_EDGE, ' stroke-dasharray="3 3"' if limb else ''))
        for b in r['hit']:
            bx0, by0, bx1, by1 = b
            x, y, w, h = feet + (bx0 - x0w) * S, gy - by1 * S, (bx1 - bx0) * S, (by1 - by0) * S
            g.append('<rect class="hb" x="%s" y="%s" width="%s" height="%s" fill="%s" fill-opacity=".55" stroke="%s" stroke-width="2"/>' % (
                f(x), f(y), f(w), f(h), HIT, HIT_EDGE))
        # readout
        col = PHASE[r['ph']]
        g.append(T('FRAME %d' % r['mf'], 22, weight=900, tracking=0.06, x=px + 400, y=196, fill='#f3eee2'))
        g.append(T('of %d' % total, 13, weight=600, font='text', x=px + 400, y=216, fill=MUTED))
        g.append('<rect x="%d" y="228" width="150" height="24" rx="12" fill="%s"/>' % (px + 400, col))
        g.append(T(r['ph'].upper(), 13, weight=800, tracking=0.16, x=px + 475, y=245, anchor='middle', fill='#0d0b17'))
        yy = 278
        if r['hit']:
            g.append(T('hit box live', 13, weight=700, font='text', x=px + 400, y=yy, fill=HIT_EDGE)); yy += 20
        if len(r['hurt']) > 2:
            g.append(T('arm hurt box out', 13, weight=700, font='text', x=px + 400, y=yy, fill=HURT_EDGE)); yy += 20
        if inv & 1:
            g.append(T('strike invulnerable', 13, weight=800, font='text', x=px + 400, y=yy, fill='#fff')); yy += 20
        if inv & 2:
            g.append(T('airborne: no throws', 13, weight=700, font='text', x=px + 400, y=yy, fill=SKY)); yy += 20
        t0 = i * FR
        pts = [(0, 'hidden'), (t0, 'visible'), (t0 + FR, 'hidden')] if i < n - 1 else [(0, 'hidden'), (t0, 'visible')]
        if i == 0:
            pts = [(0, 'visible'), (FR, 'hidden')]
        add('<g visibility="hidden">%s%s</g>' % (''.join(g), anim_discrete('visibility', pts, D)))
    # frame strip with a stepping cursor
    sx, sy = px + 20, 486
    cw = min(12.0, (pw - 40) / total)
    for fr in range(1, total + 1):
        phs = 'startup' if fr <= mv['startup'] else ('active' if fr <= mv['startup'] + mv['active'] else 'recovery')
        add('<rect x="%s" y="%d" width="%s" height="14" rx="2" fill="%s" opacity=".55"/>' % (f(sx + (fr - 1) * cw), sy, f(cw - 1.6), PHASE[phs]))
    pos = [(0, 'translate(0 0)')]
    cur = ['<rect x="%s" y="%d" width="%s" height="22" rx="3" fill="none" stroke="#fff" stroke-width="2"/>' % (f(sx - 1.5), sy - 4, f(cw + 1.4))]
    pts = [(i * FR, '%s 0' % f((r['mf'] - 1) * cw)) for i, r in enumerate(rows)]
    add('<g>%s<animateTransform attributeName="transform" type="translate" calcMode="discrete" dur="%ss" repeatCount="indefinite" values="%s" keyTimes="%s"/></g>' % (
        ''.join(cur), D, ';'.join(v for _, v in pts), ';'.join(('%.4f' % (t / D)) for t, _ in pts)))
    yy = 360
    for line in facts:
        add(T(line, 12, weight=500, font='text', x=px + 400, y=yy, fill=MUTED))
        yy += 18


f5l = move(MER, 'f5L')
hb = f5l['hits'][0]
he = f5l['hurtExtra'][0]
panel(40, 'f5L', '5L', 'far 5L', [
    'data: hit at frame %d for %d frames,' % (hb['at'], hb['len']),
    'box %d to %d cm forward,' % (hb['box'][0][0], hb['box'][0][0] + hb['box'][0][2]),
    '%d to %d cm up.' % (hb['box'][0][1], hb['box'][0][1] + hb['box'][0][3]),
    'The arm is hittable frames %d-%d.' % (he[0], he[1]),
    '%s on hit, %s on block.' % (('+%d' % f5l['onHit']) if f5l['onHit'] > 0 else f5l['onHit'], ('+%d' % f5l['onBlock']) if f5l['onBlock'] > 0 else '\u2212%d' % -f5l['onBlock']),
])
dp = move(MER, '623M')
h2 = dp['hits'][0]
iv = dp['invuln'][0]
mo = dp['motion'][0]
panel(660, '623M', '623M', 'rising reversal', [
    'data: invulnerable to strikes,',
    'frames %d-%d; hit frames %d-%d.' % (iv[0], iv[1], h2['at'], h2['at'] + h2['len'] - 1),
    'Rises %s cm forward and %s up' % (f(mo[2]), f(mo[3])),
    'a frame, frames %d-%d.' % (mo[0], mo[1]),
    '%s damage; \u2212%d on block.' % (format(h2['damage'], ','), -dp['onBlock']),
])
# legend
lx = 40
for name, fill, stroke, dash in [('hurt box (can be hit)', HURT, HURT_EDGE, ''), ('arm hurt box (only while the arm is out)', HURT, HURT_EDGE, '3 3'),
                                 ('hit box (hits what it touches)', HIT, HIT_EDGE, ''), ('invulnerable to strikes', '#fff', '#fff', '5 4')]:
    add('<rect x="%d" y="552" width="22" height="14" fill="%s" fill-opacity=".3" stroke="%s" stroke-width="1.6"%s/>' % (
        lx, fill, stroke, (' stroke-dasharray="%s"' % dash) if dash else ''))
    add(T(name, 12.5, weight=600, font='text', x=lx + 30, y=564, fill='#c9cee3'))
    lx += 60 + int(len(name) * 6.9)
add(T('A hit needs a live hit box to overlap a hurt box on the same frame. Boxes are written facing right, from the feet (docs/CONTRACT.md, section 4).', 12,
      weight=500, font='text', x=40, y=588, fill=DIM))

doc('hitboxes.svg', W, H, 'Hit boxes and hurt boxes, frame by frame',
    "Meridian's far 5L and 623M stepping frame by frame: teal hurt boxes, orange hit boxes appearing on their real frames, and the invulnerable frames of the rising reversal",
    '.hb { animation: hbp .35s ease-in-out infinite alternate; } @keyframes hbp { from { fill-opacity: .4; } to { fill-opacity: .75; } }', p, defs=''.join(defs))
