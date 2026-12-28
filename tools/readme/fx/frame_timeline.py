"""Builds docs/readme/fx/frame-timeline.svg: three of Meridian's moves as strips of 60 Hz cells. Startup, active and
recovery come from data/fighters/meridian.json; the playhead follows the sim's own per-frame trace of each move
(tools/readme/fx/measured.json, written by measure.mjs), so it stops for hit stop and for the super flash exactly as
the game does. Under each strip, the defender's stun on hit and on block, and the frame advantage that leaves.
Run: python3 tools/readme/fx/frame_timeline.py   Owner: readme-fx."""
from fxkit import (T, f, doc, header, fighter, move, measured, rules, signed, anim_discrete, anim_linear, burst,
                   GOLD, MUTED, TEXT, DIM, CARD, EDGE, C_START, C_ACT, C_REC, C_STOP, C_PLUS, C_MINUS, C_STUN, PHASE, SPARK)

W, H = 1280, 680
MER = fighter('meridian')
RU = rules()
MS = measured()
TICK = 1 / 24          # one sim frame of the trace = 1/24 s on screen (2.5x slow motion)
X0, PITCH, CW = 336, 11.0, 9.4
LANES = [('c5L', 'normal  \u00b7  close version of 5L'), ('214M', 'special'), ('236236H', 'super  \u00b7  costs 4 bars')]
p = []
add = p.append
css = []

header(add, 'FRAME DATA, PLAYED BACK', "Three of Meridian's moves, one cell per 60 Hz frame (16.7 ms). Startup, active and recovery are the move's data;",
       sub2='the playhead runs on the sim\'s own trace of the move, so it stops dead for hit stop and the super flash. Shown 2.5x slower than the game.')

# legend
lx = 40
for name, col in [('startup', C_START), ('active', C_ACT), ('recovery', C_REC), ('hit stop (both frozen)', C_STOP),
                  ('defender in stun', C_STUN), ('frame advantage', C_PLUS), ('punishable gap', C_MINUS)]:
    add('<rect x="%d" y="112" width="14" height="10" rx="2" fill="%s"/>' % (lx, col))
    add(T(name, 12, weight=600, font='text', x=lx + 20, y=121, fill='#c9cee3'))
    lx += 34 + int(len(name) * 6.6)

LANE_Y = [176, 336, 496]
for li, (mid, kind) in enumerate(LANES):
    mv = move(MER, mid)
    tr = MS['moves'][mid]['onHit']
    ph = tr['phases']        # [moveFrame, phase, globalFreeze, attackerHitstop] per sim frame
    total = mv['startup'] + mv['active'] + mv['recovery']
    hits = mv['hits']
    at0, atN = hits[0]['at'], hits[-1]['at']
    adv_h, adv_b = mv['onHit'], mv['onBlock']
    kd_hit = any(h['knock'] != 'none' for h in hits) or adv_h > max(h['hitstun'] for h in hits)
    y = LANE_Y[li]
    # ---- left column: input, name, numbers
    add(T(mv['input'], 30, weight=900, tracking=0.02, x=40, y=y + 6, fill=GOLD))
    add(T(mv['name'], 18, weight=800, tracking=0.03, x=40, y=y + 32, fill='#f3eee2'))
    add(T(kind, 12, weight=500, font='text', x=40, y=y + 50, fill=MUTED))
    add(T('%d startup  \u00b7  %d active  \u00b7  %d recovery  =  %d' % (mv['startup'], mv['active'], mv['recovery'], total), 12, weight=600,
          font='text', x=40, y=y + 72, fill='#c9cee3'))
    nh = len(hits)
    stops = sorted(set(h['hitstop'] for h in hits))
    add(T('%d hit%s  \u00b7  hit stop %s  \u00b7  %s damage' % (nh, '' if nh == 1 else 's', '/'.join(map(str, stops)),
          format(sum(h['damage'] for h in hits), ',')), 12, weight=500, font='text', x=40, y=y + 90, fill=MUTED))
    hit_txt = ('KD %s on hit' % signed(adv_h)) if kd_hit else ('%s on hit' % signed(adv_h))
    add(T(hit_txt + '  \u00b7  %s on block' % signed(adv_b), 12, weight=700, font='text', x=40, y=y + 108,
          fill=C_PLUS if adv_b >= 0 else '#f0a0a3'))

    # ---- the strip: attacker row, defender on hit, defender on block
    ext = 0 if kd_hit and adv_b <= 0 else max(0, adv_b if kd_hit else max(adv_h, adv_b))
    ncell = total + ext
    rowA, rowH, rowB = y - 14, y + 18, y + 36
    cells_dim, cells_lit = [], []
    for fr in range(1, total + 1):
        phs = 'startup' if fr <= mv['startup'] else ('active' if fr <= mv['startup'] + mv['active'] else 'recovery')
        live = any(h['at'] <= fr < h['at'] + h['len'] for h in hits)
        col = PHASE[phs] if phs != 'active' or live else '#b0603a'
        x = X0 + (fr - 1) * PITCH
        cells_dim.append('<rect x="%s" y="%d" width="%s" height="22" rx="2" fill="%s" opacity=".2"/>' % (f(x), rowA, CW, col))
        cells_lit.append('<rect x="%s" y="%d" width="%s" height="22" rx="2" fill="%s"/>' % (f(x), rowA, CW, col))
    # defender rows: in stun from the frame after the first contact to the frame before they act again
    end_h = total + adv_h
    end_b = total + adv_b
    strip_end = total + max(ext, 0)
    for row, end, lab in ((rowH, end_h, 'on hit'), (rowB, end_b, 'on block')):
        add(T(lab, 10.5, weight=600, font='text', x=X0 - 8, y=row + 9, anchor='end', fill=DIM))
        cut = min(end, strip_end + (6 if kd_hit and row == rowH else 0))
        x0 = X0 + at0 * PITCH
        w = (cut - at0) * PITCH - (PITCH - CW)
        cells_dim.append('<rect x="%s" y="%d" width="%s" height="10" rx="2" fill="%s" opacity=".18"/>' % (f(x0), row, f(w), C_STUN))
        cells_lit.append('<rect x="%s" y="%d" width="%s" height="10" rx="2" fill="%s" opacity="%s"/>' % (f(x0), row, f(w), C_STUN, '1' if row == rowH else '.65'))
        if end > cut:   # knockdown: runs off the strip
            ax = X0 + cut * PITCH
            cells_lit.append('<path d="M %s %d l 9 5 l -9 5 z" fill="%s"/>' % (f(ax), row, C_STUN))
    add(T('attacker', 10.5, weight=600, font='text', x=X0 - 8, y=rowA + 15, anchor='end', fill=DIM))
    # frame axis
    for fr in range(0, ncell + 1, 5):
        if fr == 0:
            continue
        x = X0 + (fr - 0.5) * PITCH
        add('<line x1="%s" x2="%s" y1="%d" y2="%d" stroke="#fff" stroke-opacity=".08"/>' % (f(x), f(x), rowA - 4, rowB + 14))
        add(T(str(fr), 10, weight=500, font='text', x=x, y=rowB + 26, anchor='middle', fill=DIM))
    add(''.join(cells_dim))
    rv_idx = len(p)
    add('<clipPath id="rv%d"><rect x="%d" y="%d" width="0" height="80">%%REVEAL%d%%</rect></clipPath>' % (li, X0, rowA - 6, li))
    add('<g clip-path="url(#rv%d)">%s</g>' % (li, ''.join(cells_lit)))

    # ---- advantage markers (fade in once the playhead has passed)
    marks = []
    def bracket(fa, fb, row, col, label):
        xa, xb = X0 + fa * PITCH, X0 + fb * PITCH - (PITCH - CW)
        yy = row + 12
        return ('<path d="M %s %d v 4 H %s v -4" fill="none" stroke="%s" stroke-width="1.6"/>' % (f(xa), yy, f(xb), col) +
                T(label, 12, weight=800, font='text', x=xb + 6, y=row + 9, fill=col))
    if not kd_hit:
        if adv_h > 0:
            marks.append(bracket(total, end_h, rowH, C_PLUS, '%s on hit' % signed(adv_h)))
        elif adv_h < 0:
            marks.append(bracket(end_h, total, rowH, C_MINUS, '%s on hit' % signed(adv_h)))
    else:
        marks.append(T('knocked down: %s' % signed(adv_h), 12, weight=800, font='text', x=X0 + (strip_end + 7) * PITCH + 6, y=rowH + 9, fill=C_PLUS))
    if adv_b > 0:
        marks.append(bracket(total, end_b, rowB, C_PLUS, '%s on block' % signed(adv_b)))
    elif adv_b < 0:
        marks.append(bracket(end_b, total, rowB, C_MINUS, '%s on block' % signed(adv_b)))
    else:
        marks.append(T('0 on block', 12, weight=800, font='text', x=X0 + total * PITCH + 6, y=rowB + 9, fill=MUTED))

    # ---- the trace -> timing
    ticks = [(r[0], r[1], r[2], r[3]) for r in ph]
    for k in range(1, ext + 1):
        ticks.append((total + k, 'after', 0, 0))
    n = len(ticks)
    t_end = n * TICK
    D = round(t_end + 1.6, 2)
    xs = [X0 + (mf - 0.5) * PITCH for mf, _, _, _ in ticks]
    pos = [(i * TICK, (xs[i], 0)) for i in range(n)] + [(t_end, (xs[-1], 0)), (D, (xs[-1], 0))]
    rev = [(i * TICK, ticks[i][0] * PITCH) for i in range(n)] + [(t_end, ticks[-1][0] * PITCH), (D, ticks[-1][0] * PITCH)]
    p[rv_idx] = p[rv_idx].replace('%%REVEAL%d%%' % li, anim_linear('width', rev, D))
    add('<g opacity="0">%s%s</g>' % (''.join(marks), anim_discrete('opacity', [(0, 0), (t_end, 1)], D)))
    # hit sparks: one per contact, lit for its hit stop
    hit_ticks = []
    for i, (mf, phs, fz, st) in enumerate(ticks):
        if st > 0 and (i == 0 or ticks[i - 1][3] == 0):
            hit_ticks.append((i, mf, st))
    for i, mf, st in hit_ticks:
        cx = X0 + (mf - 0.5) * PITCH
        add('<g opacity="0">%s%s</g>' % (burst(cx, rowA + 11, 15, cls='spin'),
            anim_discrete('opacity', [(0, 0), (i * TICK, 1), ((i + st + 1) * TICK, 0)], D)))
    # phase readout riding the playhead
    labels = {'startup': ('STARTUP', C_START), 'active': ('ACTIVE', C_ACT), 'recovery': ('RECOVERY', C_REC), 'after': ('DEFENDER STILL IN STUN', C_STUN)}
    state = []
    for i, (mf, phs, fz, st) in enumerate(ticks):
        if fz > 0:
            state.append('flash')
        elif st > 0:
            state.append('stop')
        else:
            state.append(phs)
    head = ['<line x1="0" x2="0" y1="%d" y2="%d" stroke="#fff" stroke-width="1.6" stroke-opacity=".9"/>' % (rowA - 12, rowB + 14),
            '<path d="M -5 %d h 10 l -5 6 z" fill="#fff"/>' % (rowA - 18)]
    allst = sorted(set(state))
    for s in allst:
        if s == 'stop':
            txt, col = 'HIT STOP: BOTH FROZEN', C_STOP
        elif s == 'flash':
            txt, col = 'SUPER FLASH: %d FRAMES, THE OPPONENT CANNOT ACT' % MS['moves'][mid]['onHit']['flash'], GOLD
        else:
            txt, col = labels[s]
        pts = [(0, 0)] + [(i * TICK, 1 if state[i] == s else 0) for i in range(n)] + [(t_end, 0)]
        head.append('<g opacity="0">%s%s</g>' % (T(txt, 11, weight=800, tracking=0.14, x=6, y=rowA - 12, fill=col),
                    anim_discrete('opacity', pts, D)))
    add('<g>%s%s</g>' % (''.join(head), anim_linear('transform', pos, D, transform='translate')))
    # super flash: the whole lane flashes gold while the world is frozen
    fl = [i for i, s in enumerate(state) if s == 'flash']
    if fl:
        add('<rect x="%d" y="%d" width="%d" height="%d" rx="10" fill="%s" opacity="0">%s</rect>' % (
            X0 - 70, rowA - 24, W - X0 + 40, 92, GOLD,
            anim_linear('opacity', [(0, 0), (fl[0] * TICK, 0), (fl[0] * TICK + 0.05, 0.22), ((fl[-1] + 1) * TICK, 0.06), ((fl[-1] + 1) * TICK + 0.05, 0), (D, 0)], D)))
    if li < 2:
        add('<line x1="40" x2="%d" y1="%d" y2="%d" stroke="%s"/>' % (W - 40, y + 128, y + 128, EDGE))

add(T('Advantage = stun \u2212 (total \u2212 the frame the hit lands). Hit stop freezes both fighters, so it cancels out (docs/combat.md, section 1).', 12.5,
      weight=500, font='text', x=40, y=H - 34, fill=MUTED))
add(T('Data: data/fighters/meridian.json, checked by tools/framedata.mjs. 5L and 214M re-measured in the sim\'s training readout: the same numbers.', 12.5,
      weight=500, font='text', x=40, y=H - 16, fill=DIM))

css.append('.spin > polygon { transform-box: fill-box; transform-origin: 50% 50%; animation: spin .5s linear infinite; }')
css.append('@keyframes spin { from { transform: rotate(0) scale(1); } 50% { transform: rotate(22deg) scale(1.25); } to { transform: rotate(45deg) scale(1); } }')
doc('frame-timeline.svg', W, H, 'Frame data, played back',
    "Meridian's 5L, 214M and 236236H as strips of 60 Hz frames: startup, active and recovery cells, a playhead that stops for hit stop and the super flash, and the advantage on hit and on block",
    '\n'.join(css), p, defs=SPARK)
