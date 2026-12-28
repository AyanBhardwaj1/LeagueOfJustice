"""Builds docs/readme/fx/determinism.svg: the sim's one Int32Array (region sizes from src/sim/layout.js), two runs of
the same inputs hashing identically frame by frame, and a rollback: save, play a wrong guess, restore, replay.
Every hash is a real FNV hash of the state from a scripted Node run (measure.mjs, determinism); the timings were
measured there too. Run: python3 tools/readme/fx/determinism.py   Owner: readme-fx."""
import random
from fxkit import (T, f, doc, header, measured, anim_discrete, anim_linear, num, fighter,
                   GOLD, MUTED, DIM, CARD, EDGE, EMBER, SKY, VIOLET, C_MINUS, C_START)

W, H = 1280, 590
MS = measured()
DT = MS['determinism']
LY = MS['layout']
p = []
add = p.append
rnd = random.Random(3)
names = ' vs '.join(fighter(i)['name'] for i in DT['fighters'])
header(add, 'ONE ARRAY, SAME INPUTS, SAME FIGHT', 'The whole match is one Int32Array of %s integers (%s bytes): integer maths only, the RNG and the input history live inside it.' % (
    num(DT['ints']), num(DT['bytes'])), sub2='So the same inputs give the same state, hash for hash. These hashes are real: %s on %s, %d scripted frames, run twice.' % (
    names, DT['stage'].replace('_', ' ').title(), DT['frames']))

# ---------------------------------------------------------------- the state grid
GX, GY, COLS, CS = 40, 150, 37, 10
regions = [('globals', LY['G_SIZE'], GOLD), ('fighter 1', LY['P_SIZE'], SKY), ('fighter 2', LY['P_SIZE'], EMBER),
           ('tag partners', 2 * LY['P_SIZE'], VIOLET), ('projectiles and effects', LY['E_SIZE'] * LY['N_ENTS'], C_START),
           ('stage objects', LY['O_SIZE'] * LY['N_OBJS'], '#c9a0ff'), ('input history', 2 * LY['HIST_LEN'], '#e8e4dc')]
assert sum(n for _, n, _ in regions) == LY['STATE_SIZE'] == DT['ints']
rows_n = (DT['ints'] + COLS - 1) // COLS
add('<rect x="%d" y="%d" width="%d" height="%d" rx="12" fill="%s" stroke="%s"/>' % (GX - 14, GY - 40, COLS * CS + 28, rows_n * CS + 150, CARD, EDGE))
add(T('m.S  \u00b7  Int32Array(%s)' % num(DT['ints']), 14, weight=800, tracking=0.04, x=GX, y=GY - 16, fill='#f3eee2'))
k = 0
cells = []
for ri, (name, n, col) in enumerate(regions):
    for _ in range(n):
        x, y = GX + (k % COLS) * CS, GY + (k // COLS) * CS
        fl = (' f%d' % rnd.randint(1, 4)) if rnd.random() < 0.3 and name != 'tag partners' else ''
        cells.append('<rect x="%d" y="%d" width="8" height="8" class="r%d%s"/>' % (x, y, ri, fl))
        k += 1
add(''.join(cells))
# hash scan: one bright line passes over every row, then the hash appears
SD = 2.4
add('<rect x="%d" y="%d" width="%d" height="10" fill="#fff" opacity=".22">%s</rect>' % (GX - 2, GY - 1, COLS * CS + 2,
    anim_linear('y', [(0, GY - 1), (1.6, GY - 1 + (rows_n - 1) * CS), (SD, GY - 1 + (rows_n - 1) * CS)], SD)))
ly = GY + rows_n * CS + 18
for i, (name, n, col) in enumerate(regions):
    x = GX + (i % 2) * 190
    y = ly + (i // 2) * 18
    add('<rect x="%d" y="%d" width="10" height="10" rx="2" fill="%s"/>' % (x, y - 9, col))
    add(T('%s  %s' % (name, num(n)), 11.5, weight=600, font='text', x=x + 16, y=y, fill='#c9cee3'))
add(T('hash(m): FNV-1a over all %s bytes, %s \u00b5s' % (num(DT['bytes']), DT['hashUs']), 11.5, weight=600, font='text', x=GX, y=ly + 80, fill=MUTED))

# ---------------------------------------------------------------- two runs, hash for hash
RX, RY = 470, 110
RW, RH = 360, 404
add('<rect x="%d" y="%d" width="%d" height="%d" rx="12" fill="%s" stroke="%s"/>' % (RX, RY, RW, RH, CARD, EDGE))
add(T('TWO RUNS, SAME INPUTS', 12, weight=800, tracking=0.2, x=RX + 18, y=RY + 26, fill=GOLD))
add(T('frame', 11, weight=600, font='text', x=RX + 18, y=RY + 50, fill=DIM))
add(T('run A', 11, weight=600, font='text', x=RX + 96, y=RY + 50, fill=DIM))
add(T('run B', 11, weight=600, font='text', x=RX + 214, y=RY + 50, fill=DIM))
LH = 26
N0, NN = 1, 72
D2 = round(NN / 12.0, 2)        # 12 frames a second, 5x slower than the game
lst = []
for i in range(NN + 12):
    fr = N0 + (i % NN)
    y = i * LH
    ha, hb = DT['hashesA'][fr - 1], DT['hashesB'][fr - 1]
    lst.append(T(str(fr), 13, weight=600, font='text', x=RX + 18, y=y, fill='#8f97b8'))
    lst.append(T(ha, 14, weight=700, font='text', tracking=0.06, x=RX + 96, y=y, fill=SKY))
    lst.append(T(hb, 14, weight=700, font='text', tracking=0.06, x=RX + 214, y=y, fill=EMBER))
    lst.append(('<path d="M %s %s l 4 4 l 8 -9" fill="none" stroke="%s" stroke-width="2.4" stroke-linecap="round"/>' % (f(RX + 322), f(y - 6), GOLD))
               if ha == hb else T('\u2260', 16, weight=800, x=RX + 326, y=y, fill=C_MINUS))
add('<clipPath id="lc"><rect x="%d" y="%d" width="%d" height="%d"/></clipPath>' % (RX + 4, RY + 60, RW - 8, RH - 110))
add('<g clip-path="url(#lc)"><g>%s<animateTransform attributeName="transform" type="translate" dur="%ss" repeatCount="indefinite" values="0 %d;0 %d" keyTimes="0;1"/></g></g>' % (
    ''.join(lst), D2, RY + 84, RY + 84 - NN * LH))
add('<rect x="%d" y="%d" width="%d" height="26" fill="url(#fadeT)"/>' % (RX + 4, RY + 60, RW - 8))
add('<rect x="%d" y="%d" width="%d" height="26" fill="url(#fadeB)"/>' % (RX + 4, RY + RH - 76, RW - 8))
add(T('%d of %d frames identical' % (sum(1 for a, b in zip(DT['hashesA'], DT['hashesB']) if a == b), DT['frames']), 14, weight=800, font='text',
      x=RX + 18, y=RY + RH - 30, fill=GOLD if DT['same'] else C_MINUS))
add(T('tests/sim/determinism.test.mjs: 2,000 random rounds, twice', 11, weight=500, font='text', x=RX + 18, y=RY + RH - 12, fill=DIM))

# ---------------------------------------------------------------- rollback
BX, BY = 860, 110
BW2 = W - 40 - BX
add('<rect x="%d" y="%d" width="%d" height="404" rx="12" fill="%s" stroke="%s"/>' % (BX, BY, BW2, CARD, EDGE))
add(T('SAVE, GUESS, RESTORE, REPLAY', 12, weight=800, tracking=0.2, x=BX + 18, y=BY + 26, fill=GOLD))
S0 = DT['saveAt']
n = len(DT['wrong'])
CW, X0 = 36, BX + 30
rowy = {'save': BY + 84, 'wrong': BY + 168, 'replay': BY + 252}
D3 = 7.0
t_save, t_wrong0, t_rew0, t_rew1, t_rep0 = 0.4, 1.0, 1.0 + n * 0.18, 1.0 + n * 0.18 + 0.7, 1.0 + n * 0.18 + 0.9
t_end = t_rep0 + n * 0.18
add(T('frame %d: save(m, buf)' % S0, 13, weight=800, font='text', x=BX + 18, y=rowy['save'] - 22, fill='#f3eee2'))
add('<rect x="%d" y="%d" width="%d" height="30" rx="6" fill="#1a1630" stroke="%s"/>' % (BX + 18, rowy['save'] - 12, BW2 - 36, GOLD))
add(T('%s  \u00b7  %s bytes copied' % (DT['saved'], num(DT['bytes'])), 13, weight=700, font='text', tracking=0.04, x=BX + 30, y=rowy['save'] + 8, fill=GOLD))
add('<rect x="%d" y="%d" width="%d" height="30" rx="6" fill="%s" opacity="0">%s</rect>' % (BX + 18, rowy['save'] - 12, BW2 - 36, GOLD,
    anim_linear('opacity', [(0, 0), (t_save, 0), (t_save + 0.05, 0.5), (t_save + 0.5, 0), (t_rew1 - 0.1, 0), (t_rew1, 0.5), (t_rew1 + 0.5, 0), (D3, 0)], D3)))
add(T('a wrong guess of what player 2 pressed', 12.5, weight=700, font='text', x=BX + 18, y=rowy['wrong'] - 26, fill='#f0a0a3'))
add(T('the real inputs arrive: restore(m, buf), play again', 12.5, weight=700, font='text', x=BX + 18, y=rowy['replay'] - 26, fill=GOLD))
for row, hashes, col, t0 in (('wrong', DT['wrong'], C_MINUS, t_wrong0), ('replay', DT['replay'], GOLD, t_rep0)):
    y = rowy[row]
    for i, h in enumerate(hashes):
        cx = BX + 18 + (i % 4) * ((BW2 - 36) / 4)
        cy = y + (i // 4) * 28
        tt = t0 + i * 0.18
        add('<g opacity="0">%s%s%s</g>' % (
            '<rect x="%s" y="%s" width="%s" height="24" rx="5" fill="%s" fill-opacity=".14" stroke="%s" stroke-opacity=".6"/>' % (f(cx), f(cy - 16), f((BW2 - 36) / 4 - 6), col, col),
            T(h, 11, weight=700, font='text', tracking=0.04, x=cx + 6, y=cy, fill=col),
            anim_discrete('opacity', [(0, 0), (tt, 1), (D3 - 0.4, 0)], D3)))
        if row == 'replay' and h == DT['hashesA'][S0 + i]:
            pass
ok_n = sum(1 for i, h in enumerate(DT['replay']) if h == DT['hashesA'][S0 + i])
add('<g opacity="0">%s%s</g>' % (T('%d of %d replayed frames equal run A' % (ok_n, n), 13, weight=800, font='text', x=BX + 18, y=rowy['replay'] + 70, fill=GOLD),
    anim_discrete('opacity', [(0, 0), (t_end, 1), (D3 - 0.4, 0)], D3)))
# rewind arrow
add('<g opacity="0"><path d="M %d %d C %d %d %d %d %d %d" fill="none" stroke="%s" stroke-width="2.4" stroke-dasharray="6 5"/><path d="M %d %d l -6 10 h 12 z" fill="%s"/>%s%s</g>' % (
    BX + BW2 - 40, rowy['wrong'] + 30, BX + BW2 - 8, rowy['wrong'], BX + BW2 - 8, rowy['save'] + 40, BX + BW2 - 40, rowy['save'] + 24, GOLD, BX + BW2 - 40, rowy['save'] + 20, GOLD,
    T('rewind', 11, weight=800, font='text', x=BX + BW2 - 50, y=rowy['wrong'] - 40, anchor='end', fill=GOLD),
    anim_discrete('opacity', [(0, 0), (t_rew0, 1), (t_rew1 + 0.6, 0)], D3)))
stats = [('save + restore', '%s \u00b5s' % DT['saveRestoreUs'], 'budget 1 ms'), ('hash the state', '%s \u00b5s' % DT['hashUs'], 'FNV-1a, every byte')]
yy = BY + 344
for a, b, c in stats:
    add(T(a, 12, weight=600, font='text', x=BX + 18, y=yy, fill=MUTED))
    add(T(b, 14, weight=800, font='text', x=BX + 140, y=yy, fill='#f3eee2'))
    add(T(c, 11, weight=500, font='text', x=BX + 230, y=yy, fill=DIM))
    yy += 22
add(T('Timings: measure.mjs on this shared build machine (%s); they change run to run, the hashes never do.' % DT['machine'].split(', ')[-1], 11.5,
      weight=500, font='text', x=40, y=H - 16, fill=DIM))

css = ('rect[class^="r"] { opacity: .62; } ' +
       ' '.join('.r%d { fill: %s; }' % (i, c) for i, (_, _, c) in enumerate(regions)) + ' .r3 { opacity: .28; } '
       '.f1, .f2, .f3, .f4 { animation: fl 1.6s steps(1) infinite; } .f2 { animation-duration: 1.1s; animation-delay: -.4s; } '
       '.f3 { animation-duration: 2.3s; animation-delay: -1.2s; } .f4 { animation-duration: .9s; animation-delay: -.7s; } '
       '@keyframes fl { 0% { opacity: .62; } 30% { opacity: 1; } 55% { opacity: .35; } 80% { opacity: .85; } }')
defs = ('<linearGradient id="fadeT" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="%s"/><stop offset="1" stop-color="%s" stop-opacity="0"/></linearGradient>'
        '<linearGradient id="fadeB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="%s" stop-opacity="0"/><stop offset="1" stop-color="%s"/></linearGradient>') % (CARD, CARD, CARD, CARD)
doc('determinism.svg', W, H, 'One array, same inputs, same fight',
    'The sim state as one Int32Array of 1063 integers, two runs of the same inputs producing the same hash every frame, and a rollback that saves, plays a wrong guess, restores and replays to the same hashes',
    css, p, defs=defs)
