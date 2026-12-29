"""Builds docs/readme/roster.svg: the 24 as black silhouettes under a spotlight that walks the line. The outlines
are traced from the built 3D models (tools/readme/modelsil.json, made by tools/readme/modelsil.py); a fighter
with no traced model falls back to art's own outline (docs/art/src/fighters.mjs). Names and status from data/roster.json; the hero type is the play
fantasy from docs/RECAST.md in our own words. Run: python3 tools/readme/roster.py   Owner: readme."""
import json, os, re, subprocess
from svgkit import T, glyph_defs, write, REDUCED, GOLD, ROOT

sil = json.loads(subprocess.check_output(['node', os.path.join(ROOT, 'tools', 'readme', 'silhouettes.mjs')], cwd=ROOT))
roster = json.load(open(os.path.join(ROOT, 'data', 'roster.json')))['fighters']
by_id = {s['id']: s for s in sil}
TRACED = os.path.join(ROOT, 'tools', 'readme', 'modelsil.json')
if os.path.exists(TRACED):
    by_id.update({s['id']: s for s in json.load(open(TRACED))})

TYPE = {
    'meridian': 'Ocean champion', 'gravel_saint': 'Stone strongman', 'the_curfew': 'Night detective',
    'staccato': 'Stick acrobat', 'kiln': 'Light and void', 'breaker_nine': 'Magnetism master',
    'understory': 'Plant controller', 'paper_tiger': 'Chaos trickster', 'ninefold': 'Psychic',
    'drydock': 'Hellfire rider', 'sable_choir': 'Warrior princess', 'ledger': 'Shield soldier',
    'tangent': 'Sorcerer', 'caber': 'Rage giant', 'glasswing': 'Line swinger',
    'velvet_hammer': 'Storm and hammer', 'tremolo': 'Flying powerhouse', 'svalla': 'Frost elemental',
    'mirrorjack': 'Shape-shifter', 'tin_prophet': 'Armoured genius', 'ossuary': 'Healing berserker',
    'redline': 'Speedster', 'bramble_and_burr': 'Archer and hawk', 'the_regent': 'Cosmic tyrant',
}

W = 1280
SLOT = 100
X0 = 40
SC = 0.70          # px per cm
ROW_GROUND = [292, 562]
H = 640
DUR = 9.6          # one walk of the spotlight over all 24
STEP = DUR / 24


def lean(svg):
    """Round art's coordinates to whole cm (under 0.4 px at this scale) to keep the file small."""
    whole = lambda m: str(round(float(m.group(0))))
    tenth = lambda m: ('%.1f' % float(m.group(0))).rstrip('0').rstrip('.')
    num = r'-?\d+\.\d+'
    svg = re.sub(r'( d="[^"]*")', lambda m: re.sub(num, whole, m.group(1)), svg)           # path data: whole cm
    svg = re.sub(r'( c[xy]="[^"]*")', lambda m: re.sub(num, whole, m.group(1)), svg)        # circle centres
    return re.sub(r'( (?:r|stroke-width|opacity)="[^"]*")', lambda m: re.sub(num, tenth, m.group(1)), svg)


body = []
add = body.append
add(T('THE 24', 15, weight=800, tracking=0.28, x=40, y=44, fill=GOLD))
add(T('Every fighter at true height, in character-select order, traced from the built 3D model. Each one must read from its outline alone.', 14, weight=500, font='text', x=40, y=68, fill='#8f97b8'))
BODY = {r['id'] for r in roster if os.path.exists(os.path.join(ROOT, 'assets', 'fighters', r['id'], 'model.json'))}
PLAY = {r['id'] for r in roster if r.get('status') in ('playable', 'greybox')}
add('<g transform="translate(%d 50)">' % (W - 40))
legend = []
if BODY:
    legend.append(('<circle cx="-226" cy="%d" r="6.5" fill="none" stroke="%s" stroke-width="1.5"/><circle cx="-226" cy="%d" r="3.5" fill="%s"/>', 'playable, full body', '#f3d9a0'))
if PLAY - BODY:
    legend.append(('<circle cx="-226" cy="%d" r="4.5" fill="%s"/>', 'playable as a grey-box figure', '#cdb98f'))
if len(PLAY) < len(roster):
    legend.append(('<circle cx="-226" cy="%d" r="4.5" fill="none" stroke="#6b7190" stroke-width="1.5"/>', 'planned', '#6b7190'))
for k, (mark, label, col) in enumerate(legend):
    y = -12 + k * 19
    add(mark % ((y - 4, GOLD, y - 4, GOLD) if mark.count('%') == 4 else (y - 4, GOLD) if mark.count('%') == 2 else (y - 4,)))
    add(T(label, 12, weight=600, font='text', x=-214, y=y, fill=col))
add('</g>')

for row in range(2):
    g = ROW_GROUND[row]
    add('<rect x="30" y="%d" width="%d" height="2" fill="url(#floor)"/>' % (g, W - 60))
for i, r in enumerate(roster):
    s = by_id.get(r['id'])
    row, col = divmod(i, 12)
    cx = X0 + (col + 0.5) * SLOT
    g = ROW_GROUND[row]
    d = '%.2f' % (i * STEP)
    # spotlight cone and floor pool for this slot
    add('<g class="spot" style="animation-delay:%ss">' % d)
    add('<path d="M %.1f %d L %.1f %d L %.1f %d Z" fill="url(#cone)"/>' % (cx - 8, g - 215, cx + 62, g, cx - 78, g))
    add('<ellipse cx="%.1f" cy="%d" rx="56" ry="7" fill="url(#pool)"/>' % (cx, g + 1))
    add('</g>')
    if s:
        mid = (s['minX'] + s['maxX']) / 2
        ox = cx - mid * SC
        lift = s['lift'] * SC
        if lift:
            add('<ellipse cx="%.1f" cy="%d" rx="18" ry="2.5" fill="#000" opacity=".6"/>' % (ox, g))
        add('<g filter="url(#rim)"><g transform="translate(%.1f %.1f) scale(%s %s)" fill="#050507">%s</g></g>' % (
            ox, g - lift, SC, -SC, lean(s['svg'])))
    playable = r.get('status') in ('playable', 'greybox')
    ny = g + 24
    add('<g class="lab" style="animation-delay:%ss">' % d)
    add(T(r['name'].upper(), 13.5, weight=800, tracking=0.06, x=cx, y=ny, anchor='middle', fill='#f3eee2'))
    add(T(TYPE.get(r['id'], ''), 10, weight=500, font='text', x=cx, y=ny + 15, anchor='middle', fill='#9aa0bd'))
    add('</g>')
    if r['id'] in BODY:
        add('<circle cx="%.1f" cy="%d" r="6.5" fill="none" stroke="%s" stroke-width="1.5"/>' % (cx, ny + 27, GOLD))
        add('<circle cx="%.1f" cy="%d" r="3.5" fill="%s"/>' % (cx, ny + 27, GOLD))
    elif playable:
        add('<circle cx="%.1f" cy="%d" r="4" fill="%s"/>' % (cx, ny + 27, GOLD))
    else:
        add('<circle cx="%.1f" cy="%d" r="3.5" fill="none" stroke="#4d5270" stroke-width="1.3"/>' % (cx, ny + 27))
    add(T('%d cm' % r['height'], 9.5, weight=500, font='text', x=cx, y=g - 6 - (s['H'] + s['lift']) * SC if s else g - 140, anchor='middle', class_='ht', style='animation-delay:%ss' % d, fill='#d2a04a'))

CSS = """
.spot { opacity: 0; animation: spot %(D)ss ease-in-out infinite; }
@keyframes spot { 0%% { opacity: 0; } 2%% { opacity: 1; } 9%% { opacity: 1; } 14%%, 100%% { opacity: 0; } }
.lab { opacity: .55; animation: lab %(D)ss ease-in-out infinite; }
@keyframes lab { 0%% { opacity: .55; } 2%%, 9%% { opacity: 1; } 14%%, 100%% { opacity: .55; } }
.ht { opacity: 0; animation: ht %(D)ss ease-in-out infinite; }
@keyframes ht { 0%% { opacity: 0; } 2%%, 9%% { opacity: 1; } 14%%, 100%% { opacity: 0; } }
""" % {'D': DUR} + REDUCED

svg = '''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" role="img" aria-label="The 24 fighters as silhouettes at true height, with their hero types">
<title>The roster</title>
<style>{CSS}</style>
{GLYPHS}
<defs>
<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b0a16"/><stop offset="1" stop-color="#160e1e"/></linearGradient>
<linearGradient id="floor" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="{GOLD}" stop-opacity="0"/><stop offset=".5" stop-color="{GOLD}" stop-opacity=".55"/><stop offset="1" stop-color="{GOLD}" stop-opacity="0"/></linearGradient>
<linearGradient id="cone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd58a" stop-opacity="0"/><stop offset="1" stop-color="#ffd58a" stop-opacity=".22"/></linearGradient>
<radialGradient id="pool"><stop offset="0" stop-color="#ffd58a" stop-opacity=".75"/><stop offset="1" stop-color="#ffd58a" stop-opacity="0"/></radialGradient>
<filter id="rim" x="-20%" y="-10%" width="140%" height="120%">
  <feMorphology in="SourceAlpha" operator="dilate" radius="1.1" result="d"/>
  <feFlood flood-color="#e0a24a" flood-opacity=".7"/><feComposite in2="d" operator="in" result="o"/>
  <feMerge><feMergeNode in="o"/><feMergeNode in="SourceGraphic"/></feMerge>
</filter>
</defs>
<rect width="{W}" height="{H}" rx="18" fill="url(#bg)"/>
{BODY}
</svg>
'''.format(W=W, H=H, CSS=CSS, BODY='\n'.join(body), GLYPHS=glyph_defs(), GOLD=GOLD)
write('roster.svg', svg)
