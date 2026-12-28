"""Builds docs/readme/tag.svg: how 2 vs 2 tag works. A 10 s loop on the left (the fighter on point takes hits,
half the damage turns red, a tag swaps the two, the resting fighter wins the red back) and four cards on the
right. Every number comes from data/rules.json (tag section). Run: python3 tools/readme/tag.py   Owner: readme."""
import json, os
from svgkit import T, glyph_defs, write, width, REDUCED, GOLD, EMBER, MUTED

TR = json.load(open(os.path.join(os.path.dirname(__file__), '..', '..', 'data', 'rules.json')))['tag']
W, H = 1280, 380
DUR = 10.0
p = []
add = p.append
pct = lambda s: s / DUR * 100


def wrap(text, size, maxw, font='text', weight=500):
    lines, cur = [], ''
    for word in text.split(' '):
        t = (cur + ' ' + word).strip()
        if cur and width(t, size, weight=weight, font=font) > maxw:
            lines.append(cur)
            cur = word
        else:
            cur = t
    if cur:
        lines.append(cur)
    return lines


add(T('2 VS 2 TAG', 15, weight=800, tracking=0.28, x=40, y=44, fill=GOLD))
add(T('Two fighters a side, one on point. Health is per fighter; the meter belongs to the team.', 14, weight=500, font='text', x=40, y=68, fill=MUTED))

# ---- the loop: two slots, two fighter cards that swap
SX, SY, SLOT = 40, 104, 104
BW, BH = 410, 22
BX = SX + 110
add('<rect x="%d" y="%d" width="%d" height="%d" rx="12" fill="#120f20" stroke="#2a2340"/>' % (SX, SY - 8, 540, 2 * SLOT + 18))
add(T('ON POINT', 12, weight=800, tracking=0.22, x=SX + 20, y=SY + 22, fill='#c79a52'))
add(T('RESTING  ·  WINS BACK RED HEALTH', 12, weight=800, tracking=0.22, x=SX + 20, y=SY + SLOT + 22, fill='#7f88ad'))


def card(cls, name, y, bars):
    g = ['<g class="%s">' % cls]
    g.append(T(name, 20, weight=800, tracking=0.03, x=SX + 20, y=y + 54, fill='#f3eee2'))
    bx, by = BX, y + 38
    g.append('<rect x="%d" y="%d" width="%d" height="%d" rx="3" fill="#221a33"/>' % (bx, by, BW, BH))
    g.append('<rect class="red %s" x="%d" y="%d" width="%d" height="%d" rx="3" fill="#e5484d"/>' % (bars[0], bx, by, BW, BH))
    g.append('<rect class="hp %s" x="%d" y="%d" width="%d" height="%d" rx="3" fill="url(#hp)"/>' % (bars[1], bx, by, BW, BH))
    g.append('<rect x="%d" y="%d" width="%d" height="%d" rx="3" fill="none" stroke="#4a3d66"/>' % (bx, by, BW, BH))
    g.append('</g>')
    return '\n'.join(g)


add(card('cA', 'Meridian', SY, ('rA', 'hA')))
add(card('cB', 'Kiln', SY + SLOT, ('rB', 'hB')))
# hit sparks on the point bar, the TAG burst between the slots, and the captions
for i, t in enumerate((0.8, 1.3, 1.8)):
    add('<circle class="spark k%d" cx="%d" cy="%d" r="16" fill="url(#spark)"/>' % (i, BX + int(BW * (1 - 0.133 * (i + 1))), SY + 49))
add('<g class="tagfx"><rect x="%d" y="%d" width="120" height="34" rx="17" fill="%s"/>' % (SX + 400, SY + SLOT - 24, EMBER))
add(T('TAG', 18, weight=900, tracking=0.25, x=SX + 460, y=SY + SLOT - 1, anchor='middle', fill='#1a0d05'))
add('</g>')
add(T('Half of each hit is red health: it comes back while that fighter rests,', 12.5, weight=500, font='text', x=SX, y=SY + 2 * SLOT + 40, fill=MUTED))
add(T('after %d frames off screen, at %d health a frame.' % (TR['recoverDelayFrames'], TR['recoverPerFrame']), 12.5, weight=500, font='text', x=SX, y=SY + 2 * SLOT + 58, fill=MUTED))

# ---- four cards
cards = [
    ('ASSIST', 'Your partner jumps in, does one move at %d%% damage and leaves. Ready again after %d frames (%d if it was hit).'
     % (TR['assistDamagePercent'], TR['assistCooldown'], TR['assistCooldown'] * TR['assistHitCooldownPercent'] // 100)),
    ('TAG', 'The outgoing fighter leaves over %d frames and can be hit; the one coming in cannot be hit until it is on screen.' % TR['leaveFrames']),
    ('TAG CANCEL  ·  1 BAR', 'Tag out of a hit or a block for %s meter, and your partner comes in attacking.' % format(TR['tagCancelCost'], ',')),
    ('KNOCKOUT', 'The partner comes in %d frames later. Lose both and the round is lost. Rounds are %d seconds.' % (TR['koEnterFrames'], TR['roundSeconds'])),
]
CX, CY, CW, CH, G = 610, 96, 305, 108, 18
for i, (head, body) in enumerate(cards):
    x, y = CX + (i % 2) * (CW + G), CY + (i // 2) * (CH + G)
    add('<rect class="cd cd%d" x="%d" y="%d" width="%d" height="%d" rx="12" fill="#120f20" stroke="#2a2340"/>' % (i, x, y, CW, CH))
    add('<rect x="%d" y="%d" width="34" height="3" rx="1.5" fill="%s"/>' % (x + 18, y + 14, (GOLD, EMBER, '#e5484d', '#7dd3fc')[i]))
    add(T(head, 17, weight=800, tracking=0.12, x=x + 18, y=y + 40, fill='#f3eee2'))
    for k, line in enumerate(wrap(body, 13, CW - 36)):
        add(T(line, 13, weight=500, font='text', x=x + 18, y=y + 62 + k * 18, fill='#a3abc8'))

# ---- timing (seconds): hits 0.8 1.3 1.8, tag 2.4-2.8, red recovers 3.6-7.4, fade 9.1-9.7
css = []
css.append('.hp, .red { transform-box: fill-box; transform-origin: 0 50%; }')
css.append('.cA, .cB { animation: %ss ease-in-out infinite; }' % DUR)
css.append('.cA { animation-name: cA; } .cB { animation-name: cB; }')
css.append('@keyframes cA { 0%%, %.1f%% { transform: translateY(0); opacity: 1; } %.1f%%, %.1f%% { transform: translateY(%dpx); opacity: 1; } %.1f%%, 100%% { transform: translateY(%dpx); opacity: 0; } }'
           % (pct(2.4), pct(2.8), pct(9.1), SLOT, pct(9.7), SLOT))
css.append('@keyframes cB { 0%%, %.1f%% { transform: translateY(0); opacity: 1; } %.1f%%, %.1f%% { transform: translateY(-%dpx); opacity: 1; } %.1f%%, 100%% { transform: translateY(-%dpx); opacity: 0; } }'
           % (pct(2.4), pct(2.8), pct(9.1), SLOT, pct(9.7), SLOT))
hp = [1.0, 0.867, 0.733, 0.6]
red = [1.0, 0.933, 0.867, 0.8]
def steps(vals, name, extra=''):
    k = ['0%% { transform: scaleX(%s); }' % vals[0]]
    for i, t in enumerate((0.8, 1.3, 1.8)):
        k.append('%.2f%% { transform: scaleX(%s); } %.2f%% { transform: scaleX(%s); }' % (pct(t) - 0.01, vals[i], pct(t), vals[i + 1]))
    return '@keyframes %s { %s %s }' % (name, ' '.join(k), extra)
css.append('.hA { animation: hA %ss linear infinite; } .rA { animation: rA %ss linear infinite; }' % (DUR, DUR))
css.append(steps(hp, 'hA', '%.1f%% { transform: scaleX(0.6); } %.1f%%, 100%% { transform: scaleX(0.8); }' % (pct(3.6), pct(7.4))))
css.append(steps(red, 'rA', '100% { transform: scaleX(0.8); }'))
for i, t in enumerate((0.8, 1.3, 1.8)):
    css.append('.k%d { opacity: 0; transform-box: fill-box; transform-origin: 50%% 50%%; animation: k%d %ss ease-out infinite; }' % (i, i, DUR))
    css.append('@keyframes k%d { 0%%, %.2f%% { opacity: 0; transform: scale(.4); } %.2f%% { opacity: 1; transform: scale(1); } %.2f%%, 100%% { opacity: 0; transform: scale(1.6); } }'
               % (i, pct(t) - 0.01, pct(t), pct(t + 0.35)))
css.append('.tagfx { opacity: 0; animation: tagfx %ss ease-out infinite; }' % DUR)
css.append('@keyframes tagfx { 0%%, %.1f%% { opacity: 0; } %.1f%%, %.1f%% { opacity: 1; } %.1f%%, 100%% { opacity: 0; } }' % (pct(2.3), pct(2.45), pct(3.0), pct(3.4)))
css.append('.cd1 { animation: cd1 %ss ease-out infinite; }' % DUR)
css.append('@keyframes cd1 { 0%%, %.1f%% { stroke: #2a2340; } %.1f%%, %.1f%% { stroke: %s; } %.1f%%, 100%% { stroke: #2a2340; } }' % (pct(2.3), pct(2.45), pct(3.0), EMBER, pct(3.8)))

svg = '''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" role="img" aria-label="2 vs 2 tag: the fighter on point takes hits, half the damage turns red, a tag swaps the two, and the resting fighter wins the red health back">
<title>2 vs 2 tag</title>
<style>{CSS}</style>
{GLYPHS}
<defs>
<linearGradient id="hp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe2a0"/><stop offset=".55" stop-color="#f3a93a"/><stop offset="1" stop-color="#b8601e"/></linearGradient>
<radialGradient id="spark"><stop offset="0" stop-color="#fff8e6"/><stop offset=".45" stop-color="#ffd27a" stop-opacity=".8"/><stop offset="1" stop-color="#ff7a3d" stop-opacity="0"/></radialGradient>
</defs>
<rect width="{W}" height="{H}" rx="18" fill="#0d0b17"/>
{BODY}
</svg>
'''.format(W=W, H=H, CSS='\n'.join(css) + REDUCED, BODY='\n'.join(p), GLYPHS=glyph_defs())
write('tag.svg', svg)
