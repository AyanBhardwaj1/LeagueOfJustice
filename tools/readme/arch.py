"""Builds docs/readme/architecture.svg: input -> sim -> view -> render / audio / UI, with the CPU loop.
Every number on it comes from the code (see the comments). Run: python3 tools/readme/arch.py   Owner: readme."""
import random
from svgkit import T, glyph_defs, write, REDUCED, GOLD, SKY, VIOLET, EMBER, TIDE, MUTED

W, H = 1280, 600
rnd = random.Random(3)
parts = []
add = parts.append


def box(x, y, w, h, title, lines, color, cls='', title_size=22):
    add('<g class="%s">' % cls)
    add('<rect x="%d" y="%d" width="%d" height="%d" rx="14" fill="#120f20" stroke="%s" stroke-opacity=".55" stroke-width="1.5"/>' % (x, y, w, h, color))
    add('<rect x="%d" y="%d" width="%d" height="4" rx="2" fill="%s"/>' % (x + 16, y, 46, color))
    add(T(title, title_size, weight=800, tracking=0.04, x=x + 16, y=y + 34, fill='#f3eee2'))
    yy = y + 58
    for ln in lines:
        col = '#a9b0cc'
        if ln.startswith('!'):
            ln = ln[1:]
            col = color
        add(T(ln, 12.5, weight=500, font='text', x=x + 16, y=yy, fill=col))
        yy += 19
    add('</g>')


def wire(d, color, dur=2.4, delay=0.0, width=2):
    add('<path d="%s" fill="none" stroke="%s" stroke-opacity=".28" stroke-width="%d"/>' % (d, color, width))
    add('<path class="pulse" d="%s" pathLength="100" fill="none" stroke="%s" stroke-width="%d" stroke-linecap="round" '
        'style="animation-duration:%.2fs;animation-delay:-%.2fs"/>' % (d, color, width + 2, dur, delay))


# ---- headline
add(T('ONE FRAME OF LEAGUE OF JUSTICE', 15, weight=800, tracking=0.28, x=40, y=44, fill=GOLD))
add(T('Fixed 60 Hz steps. Integers only. Every byte of the fight in one typed array. Readers never touch it.', 14, weight=500, font='text', x=40, y=68, fill='#8f97b8'))

# ---- columns
box(40, 110, 200, 150, 'Devices', ['Keyboard: two players', 'on one keyboard', 'Gamepads: standard', 'mapping, hot-plug', 'Remap saved locally'], SKY, 'c1')
box(40, 290, 200, 150, 'CPU', ['6 levels', 'Reads the view as it', 'was 13 to 30 frames ago', 'Never reads the other', "player's buttons"], VIOLET, 'c1')
box(290, 110, 220, 330, 'Input', ['One 16-bit word per player', 'per frame', '', '!8-frame buffer', '!5-frame link window', '!Motions in 15 frames', '!(24 for doubles)', '!Pairs within 2 frames', '!Charge: 40 frames', '', 'Left + right = neither', 'Up + down = up'], SKY, 'c2')
# the word itself: 14 bits, low to high
bits = ['L', 'M', 'H', 'T', 'X', 'G', 'I', 'U', 'D', 'B', 'F', 'S', 'TG', 'AS']
for i, b in enumerate(bits):
    x = 306 + i * 14
    add('<rect class="bit" style="animation-delay:-%.2fs;animation-duration:%.2fs" x="%d" y="412" width="12" height="14" rx="2" fill="%s"/>' % (rnd.uniform(0, 3), rnd.choice([1.6, 2.2, 2.8, 3.4]), x, SKY))

# sim block
SX, SY, SW, SH = 545, 110, 360, 400
add('<rect x="%d" y="%d" width="%d" height="%d" rx="16" fill="#171225" stroke="%s" stroke-width="2"/>' % (SX, SY, SW, SH, GOLD))
add('<rect class="tick" x="%d" y="%d" width="%d" height="%d" rx="16" fill="none" stroke="%s" stroke-width="6" filter="url(#blur)"/>' % (SX, SY, SW, SH, GOLD))
add('<rect x="%d" y="%d" width="46" height="4" rx="2" fill="%s"/>' % (SX + 18, SY, GOLD))
add(T('Simulation', 24, weight=800, tracking=0.04, x=SX + 18, y=SY + 36, fill='#fff1c9'))
add(T('step(m, bits1, bits2)  ·  60 Hz  ·  allocates nothing', 12.5, weight=500, font='text', x=SX + 18, y=SY + 60, fill='#cdb98f'))
# the state: 690 ints as 30 x 23 cells (src/sim/layout.js STATE_SIZE; snapshotSize() = 690 for a 1v1 match)
gx, gy, cw = SX + 36, SY + 78, 9.6
for r in range(23):
    for c in range(30):
        i = r * 30 + c
        hot = rnd.random() < 0.09
        add('<rect %sx="%.1f" y="%.1f" width="8" height="8" rx="1.5" fill="%s"%s/>' % (
            'class="cell" ' if hot else '', gx + c * cw, gy + r * cw, '#e0a63e' if hot else '#3a2f22',
            (' style="animation-delay:-%.2fs;animation-duration:%.2fs"' % (rnd.uniform(0, 4), rnd.choice([0.9, 1.3, 1.7, 2.3]))) if hot else ''))
add(T('m.S  ·  Int32Array(690)  ·  2,760 bytes: the whole fight', 12.5, weight=600, font='text', x=SX + 18, y=SY + 318, fill='#f3e2b8'))
add(T('xorshift32 RNG and 32 frames of inputs live inside it', 12, weight=500, font='text', x=SX + 18, y=SY + 338, fill='#a9a08a'))
add(T('save() / restore(): one set() call  ·  hash(): FNV-1a', 12, weight=500, font='text', x=SX + 18, y=SY + 358, fill='#a9a08a'))
# event ring
add(T('m.events: up to 64 records of 8 ints per step', 12, weight=600, font='text', x=SX + 18, y=SY + 384, fill='#f3e2b8'))
for i in range(16):
    add('<rect class="ev" style="animation-delay:%.2fs" x="%d" y="%d" width="16" height="6" rx="2" fill="%s"/>' % (i * 0.15, SX + 18 + i * 19, SY + 392 - 2, EMBER))

# snapshot copy (save -> buffer), drawn under the sim box
add('<g class="snap">')
add('<rect x="%d" y="532" width="360" height="40" rx="10" fill="#120f20" stroke="%s" stroke-dasharray="4 4" stroke-opacity=".6"/>' % (SX, GOLD))
add(T('snapshot buffer: replays, training reset, rollback later', 12, weight=500, font='text', x=SX + 18, y=557, fill='#cdb98f'))
add('</g>')

box(945, 110, 135, 400, 'View', ['fillView()', 'once per step', '', 'Metres as', 'floats', '', 'Names as', 'interned', 'strings', '', 'Pre-allocated:', 'nothing new', 'per frame'], TIDE, 'c4')

box(1120, 110, 130, 116, 'Render', ['WebGL2', 'shadow, MSAA,', 'post'], EMBER, 'c5', 20)
box(1120, 252, 130, 116, 'Audio', ['WebAudio,', 'synthesised', 'at load'], GOLD, 'c5', 20)
box(1120, 394, 130, 116, 'UI', ['DOM HUD,', 'menus,', 'training panel'], SKY, 'c5', 20)

# ---- wires (marching pulses)
wire('M 240 185 H 290', SKY, 1.6)
wire('M 240 365 H 290', VIOLET, 1.6, 0.4)
wire('M 510 275 H 545', SKY, 1.6, 0.8)
wire('M 905 310 H 945', TIDE, 1.6, 1.0)
wire('M 1080 168 H 1120', EMBER, 1.6, 1.2)
wire('M 1080 310 H 1120', GOLD, 1.6, 1.3)
wire('M 1080 452 H 1120', SKY, 1.6, 1.4)
wire('M 725 510 V 532', GOLD, 1.2, 0.2)
# CPU loop: from the view back to the CPU, under everything
wire('M 1010 510 V 588 H 140 V 440', VIOLET, 4.0, 0.0)
add(T('the CPU sees what a player sees, late', 12, weight=600, font='text', x=170, y=582, fill=VIOLET))

CSS = """
.pulse { stroke-dasharray: 7 93; animation: pulse 1.6s linear infinite; }
@keyframes pulse { from { stroke-dashoffset: 100; } to { stroke-dashoffset: 0; } }
.cell { animation: cell 1.3s steps(1) infinite; }
@keyframes cell { 0%, 49% { fill: #e0a63e; } 50%, 100% { fill: #5a4426; } }
.bit { opacity: .2; animation: bit 2s steps(1) infinite; }
@keyframes bit { 0%, 64% { opacity: .18; } 65%, 100% { opacity: 1; } }
.ev { opacity: .15; animation: ev 2.4s ease-out infinite; }
@keyframes ev { 0% { opacity: 1; } 30%, 100% { opacity: .15; } }
.tick { opacity: 0; animation: tick 1s ease-out infinite; }
@keyframes tick { 0% { opacity: .55; } 40%, 100% { opacity: 0; } }
.snap { animation: snap 4s ease-in-out infinite; }
@keyframes snap { 0%, 100% { opacity: .55; } 50% { opacity: 1; } }
""" + REDUCED

svg = '''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" role="img" aria-label="Architecture: devices and CPU feed input, input feeds the deterministic simulation, the simulation fills a view that render, audio and UI read">
<title>League of Justice architecture</title>
<style>{CSS}</style>
<defs><filter id="blur" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="5"/></filter>
<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b0a16"/><stop offset="1" stop-color="#140d1c"/></linearGradient></defs>
{GLYPHS}
<rect width="{W}" height="{H}" rx="18" fill="url(#bg)"/>
{BODY}
</svg>
'''.format(W=W, H=H, CSS=CSS, BODY='\n'.join(parts), GLYPHS=glyph_defs())
write('architecture.svg', svg)
