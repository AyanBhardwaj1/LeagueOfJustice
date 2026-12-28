"""Builds docs/readme/fx/meter.svg: the Oath meter filling 0 to 4000. Every step is a real move played in the sim
(measure.mjs, meterStory): Meridian's 5L, 2M, 5H and 214M on hit and on block build both fighters' meter, an Oath
version spends a bar, the super spends all four. Gain rules from data/rules.json (meter). Run:
python3 tools/readme/fx/meter.py   Owner: readme-fx."""
from fxkit import (T, f, doc, header, fighter, move, measured, rules, anim_discrete, anim_linear, burst, num,
                   GOLD, MUTED, DIM, CARD, EDGE, EMBER, SKY, C_MINUS, SPARK, GOLDG)

W, H = 1280, 430
MS = measured()
ST = MS['meterStory']
RU = rules()
MR = RU['meter']
MER = fighter('meridian')
MAX, BAR = MR['max'], MR['bar']
p = []
add = p.append
header(add, 'THE OATH METER', "Four bars of %s. The attacker gets %d%% of a hit's meter value on hit and %d%% on block; whoever is hit or blocks gets %d%% of that." % (
    num(BAR), MR['hitGainPercent'], MR['blockGainPercent'], MR['defenderPercent']),
    sub2="Every step below was played in the sim with Meridian's real moves; the bars show what the sim's state held after each one.")

# ---- timing
DUR = {'hit': 0.36, 'blocked': 0.7, 'oath': 1.5, 'super': 2.2}
times, t = [], 0.15
for s in ST:
    times.append(t)
    t += DUR[s['label']]
T_END = t
D = round(T_END + 1.2, 2)

BX, BW, BH = 250, 640, 34
rows = [('Meridian, attacking', 'a', 128), ('Meridian, taking it', 'd', 212)]
for lab, field, y in rows:
    add(T(lab, 16, weight=800, tracking=0.03, x=40, y=y + 23, fill='#f3eee2'))
    add('<rect x="%d" y="%d" width="%d" height="%d" rx="6" fill="#1a1530" stroke="#3a3356"/>' % (BX, y, BW, BH))
    vals = [(0, 0), (times[0], 0)]
    for s, t0 in zip(ST, times):
        prev = vals[-1][1]
        vals.append((t0, prev))
        vals.append((t0 + (0.12 if s['label'] in ('hit', 'blocked') else 0.35), s[field] / MAX * BW))
    vals.append((D - 0.3, vals[-1][1]))
    vals.append((D, 0))
    add('<rect x="%d" y="%d" width="0" height="%d" rx="6" fill="url(#mfill)">%s</rect>' % (BX, y, BH, anim_linear('width', vals, D)))
    for k in range(1, 4):
        x = BX + k * BW / 4
        add('<line x1="%s" x2="%s" y1="%d" y2="%d" stroke="#0d0b17" stroke-width="3"/>' % (f(x), f(x), y, y + BH))
    # bar lamps: one per full bar
    for k in range(4):
        lx = BX + BW + 26 + k * 30
        add('<path d="M %s %d l 11 11 l -11 11 l -11 -11 z" fill="#241d38" stroke="#4a3d66"/>' % (f(lx), y + 6))
        lit = [(0, 0)]
        for s, t0 in zip(ST, times):
            lit.append((t0 + 0.12, 1 if s[field] >= (k + 1) * BAR else 0))
        lit.append((D - 0.3, 0))
        add('<path class="lamp" d="M %s %d l 11 11 l -11 11 l -11 -11 z" fill="url(#gold)" opacity="0">%s</path>' % (f(lx), y + 6, anim_discrete('opacity', lit, D)))
    add(T('0', 10, weight=500, font='text', x=BX, y=y + BH + 14, anchor='middle', fill=DIM))
    for k in range(1, 5):
        add(T(num(k * BAR), 10, weight=500, font='text', x=BX + k * BW / 4, y=y + BH + 14, anchor='middle', fill=DIM))

# ---- ticker: the step being played, with what each side got
TY = 292
add('<rect x="40" y="%d" width="%d" height="66" rx="12" fill="%s" stroke="%s"/>' % (TY, 970, CARD, EDGE))
for i, (s, t0) in enumerate(zip(ST, times)):
    g = []
    mv = move(MER, s['id'])
    if s['label'] in ('hit', 'blocked'):
        col = GOLD if s['label'] == 'hit' else SKY
        g.append(T(s['input'], 28, weight=900, x=62, y=TY + 44, fill=col))
        g.append(T('%s  \u00b7  %s' % (mv['name'], 'hits' if s['label'] == 'hit' else 'is blocked'), 16, weight=800, x=160, y=TY + 29, fill='#f3eee2'))
        base = mv['hits'][0]['meter'][0 if s['label'] == 'hit' else 1]
        pct = MR['hitGainPercent'] if s['label'] == 'hit' else MR['blockGainPercent']
        extra = s['da'] - base * pct // 100
        note = 'its meter value %d \u00d7 %d%%' % (base, pct)
        if extra > 0:
            note += '  +%d for starting a special' % extra
        elif extra < 0:
            note += '  (capped at %s)' % num(MAX)
        g.append(T(note, 12.5, weight=500, font='text', x=160, y=TY + 50, fill=MUTED))
        g.append(T('attacker +%d' % s['da'], 18, weight=800, font='text', x=640, y=TY + 30, fill=GOLD))
        g.append(T('defender +%d' % s['dd'], 14, weight=700, font='text', x=640, y=TY + 51, fill='#c9cee3'))
    elif s['label'] == 'oath':
        g.append(T(s['input'], 28, weight=900, x=62, y=TY + 44, fill=EMBER))
        g.append(T('%s  \u00b7  the Oath version: two buttons at once' % mv['name'], 16, weight=800, x=180, y=TY + 29, fill='#f3eee2'))
        g.append(T('costs %s (1 bar), +%d for starting a special' % (num(mv['cost']), s['da'] + mv['cost']), 12.5, weight=500, font='text', x=180, y=TY + 50, fill=MUTED))
        g.append(T('attacker \u2212%s' % num(-s['da']), 18, weight=800, font='text', x=760, y=TY + 40, fill=C_MINUS))
    else:
        g.append(T(s['input'], 28, weight=900, x=62, y=TY + 44, fill=GOLD))
        g.append(T('%s  \u00b7  the super: all 4 bars, %d hits' % (mv['name'], s['hits']), 16, weight=800, x=200, y=TY + 29, fill='#f3eee2'))
        g.append(T('no meter is gained during your own super', 12.5, weight=500, font='text', x=200, y=TY + 50, fill=MUTED))
        g.append(T('attacker \u2212%s' % num(-s['da']), 18, weight=800, font='text', x=760, y=TY + 40, fill=C_MINUS))
    end = times[i + 1] if i + 1 < len(times) else D - 0.3
    pts = [(0, 'hidden'), (t0, 'visible'), (end, 'hidden')]
    add('<g visibility="hidden">%s%s</g>' % (''.join(g), anim_discrete('visibility', pts, D)))
    if s['label'] in ('oath', 'super'):
        col = EMBER if s['label'] == 'oath' else GOLD
        add('<rect x="%d" y="%d" width="%d" height="%d" rx="8" fill="%s" opacity="0">%s</rect>' % (
            BX - 6, 122, BW + 12, 46, col, anim_linear('opacity', [(0, 0), (t0, 0), (t0 + 0.08, 0.5), (t0 + 0.7, 0), (D, 0)], D)))
    if s['label'] == 'super':
        add('<g opacity="0">%s%s</g>' % (burst(BX + BW / 2, 150, 42, cls='spin'), anim_linear('opacity', [(0, 0), (t0, 0), (t0 + 0.06, 1), (t0 + 0.9, 0), (D, 0)], D)))
# the step counter under the ticker
add(T('one move at a time on a training dummy; meter carries over from step to step', 11.5, weight=500, font='text', x=40, y=TY + 86, fill=DIM))

# ---- the gain table (data x rules), right
TX = 1030
add('<rect x="%d" y="112" width="210" height="270" rx="12" fill="%s" stroke="%s"/>' % (TX, CARD, EDGE))
add(T('GAIN PER HIT', 11, weight=800, tracking=0.22, x=TX + 18, y=138, fill=GOLD))
add(T('hit', 11, weight=600, font='text', x=TX + 128, y=160, anchor='end', fill=MUTED))
add(T('block', 11, weight=600, font='text', x=TX + 190, y=160, anchor='end', fill=MUTED))
yy = 184
for mid, lab in (('c5L', 'light'), ('2M', 'medium'), ('c5H', 'heavy'), ('214M', 'special')):
    mt = move(MER, mid)['hits'][0]['meter']
    add(T(lab, 13, weight=700, font='text', x=TX + 18, y=yy, fill='#e8e4dc'))
    add(T(str(mt[0] * MR['hitGainPercent'] // 100), 13, weight=800, font='text', x=TX + 128, y=yy, anchor='end', fill=GOLD))
    add(T(str(mt[1] * MR['blockGainPercent'] // 100), 13, weight=800, font='text', x=TX + 190, y=yy, anchor='end', fill=SKY))
    yy += 24
yy += 4
for line in ('the one hit gets %d%% of it' % MR['defenderPercent'], 'counter hit +%d%%, punish +%d%%' % (
        RU['counterHit']['meterBonusPercent'], RU['punish']['meterBonusPercent']), 'Oath %s  \u00b7  Unbind %s' % (num(MR['oathCost']), num(MR['breakawayCost'])),
        'super %s  \u00b7  max %s' % (num(MR['superCost']), num(MAX))):
    add(T(line, 11.5, weight=500, font='text', x=TX + 18, y=yy, fill=MUTED))
    yy += 19
add(T('Steps: tools/readme/fx/measure.mjs (meterStory), run on the real sim. Rules: data/rules.json, meter. Moves: data/fighters/meridian.json.', 11.5,
      weight=500, font='text', x=40, y=H - 18, fill=DIM))

defs = SPARK + GOLDG + ('<linearGradient id="mfill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe2a0"/><stop offset=".55" stop-color="#f3a93a"/>'
                        '<stop offset="1" stop-color="#b8601e"/></linearGradient>')
doc('meter.svg', W, H, 'The Oath meter',
    'The Oath meter filling from 0 to 4000 as real hits and blocks land, a lamp lighting at each full bar, an Oath version spending one bar and the super spending all four',
    '.lamp { filter: drop-shadow(0 0 4px #f3b54a); } .spin > polygon { transform-box: fill-box; transform-origin: 50% 50%; animation: spin .6s linear infinite; } '
    '@keyframes spin { from { transform: rotate(0) scale(1); } 50% { transform: rotate(22deg) scale(1.25); } to { transform: rotate(45deg) scale(1); } }', p, defs=defs)
