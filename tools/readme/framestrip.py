"""Turns a training capture (tools/readme/capture.cjs --every 1) into docs/readme/framedata.webp: every sim
frame of a combo, with a frame-data strip drawn under the picture from the view the game itself reported
(player 1's move, move phase and hit stop on each frame). Owner: readme.

    python3 tools/readme/framestrip.py CAPTURE_DIR OUT.webp [--fps 30] [--width 800] [--q 55]
"""
import argparse, json, os, sys, tempfile
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, os.path.dirname(__file__))
from textpath import _font  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument('cap')
ap.add_argument('out')
ap.add_argument('--fps', type=int, default=30)
ap.add_argument('--width', type=int, default=800)
ap.add_argument('--q', type=int, default=55)
ap.add_argument('--first', type=int, default=0)
ap.add_argument('--last', type=int, default=-1)
a = ap.parse_args()

tmp = tempfile.mkdtemp()
fonts = {}
for name, w in (('display', 800), ('text', 600)):
    f = _font(name, w)
    f.flavor = None
    p = os.path.join(tmp, '%s%d.ttf' % (name, w))
    f.save(p)
    fonts[name] = p
D = lambda s: ImageFont.truetype(fonts['display'], s)
X = lambda s: ImageFont.truetype(fonts['text'], s)

info = json.load(open(os.path.join(a.cap, 'frames.json')))['info']
last = len(info) if a.last < 0 else a.last
info = info[a.first:last]
n = len(info)
COL = {'startup': (63, 179, 127), 'active': (229, 72, 77), 'recovery': (59, 130, 246), '': (42, 47, 69)}
STOP = (243, 181, 74)
W = a.width
SH = 98                      # strip height
L0, R0 = 150, W - 16         # timeline span
cw = (R0 - L0) / n

# where each move starts (for labels)
starts = []
prev = None
for i, v in enumerate(info):
    mv = v['mv'][0]
    if mv and (mv != prev or (i and info[i - 1]['mf'][0] > v['mf'][0])):
        starts.append((i, mv))
    prev = mv


def cell(i):
    v = info[i]
    if v['hsp'][0] > 0 and v['mv'][0]:
        return STOP
    return COL.get(v['mp'][0] if v['mv'][0] else '', COL[''])


frames = []
best = [0, 0]
for k in range(n):
    src = Image.open(os.path.join(a.cap, 'f%05d.png' % (a.first + k))).convert('RGB')
    h = round(src.height * W / src.width)
    im = Image.new('RGB', (W, h + SH), (11, 10, 22))
    im.paste(src.resize((W, h), Image.LANCZOS), (0, 0))
    d = ImageDraw.Draw(im)
    y0 = h
    d.rectangle([0, y0, W, y0 + 2], fill=(243, 181, 74))
    v = info[k]
    d.text((16, y0 + 12), 'FRAME', font=D(15), fill=(199, 154, 82))
    d.text((16, y0 + 28), '%d' % (k + 1), font=D(40), fill=(255, 241, 201))
    mv = v['mv'][0]
    sub = ('%s  %s %d' % (mv, v['mp'][0], v['mf'][0])) if mv else 'free'
    if v['hsp'][0] > 0 and mv:
        sub = '%s  hit stop' % mv
    d.text((16, y0 + 74), sub, font=X(11), fill=(169, 176, 204))
    # timeline
    ty = y0 + 30
    for i in range(n):
        x0 = L0 + i * cw
        c = cell(i)
        if i > k:
            c = tuple(int(ch * 0.32 + 14) for ch in c)
        d.rectangle([x0, ty, x0 + max(1, cw - 1), ty + 22], fill=c)
    px = L0 + k * cw
    d.rectangle([px - 1, ty - 6, px + cw, ty + 28], outline=(255, 255, 255), width=2)
    for i, name in starts:
        x = L0 + i * cw
        d.line([x, ty + 24, x, ty + 32], fill=(120, 126, 156))
        d.text((x + 2, ty + 26), name, font=D(13), fill=(230, 225, 210) if i <= k else (100, 104, 130))
    # legend + caption
    lx = L0
    for label, c in (('startup', COL['startup']), ('active', COL['active']), ('recovery', COL['recovery']), ('hit stop', STOP)):
        d.rectangle([lx, y0 + 11, lx + 10, y0 + 21], fill=c)
        d.text((lx + 14, y0 + 9), label, font=X(11), fill=(169, 176, 204))
        lx += 22 + d.textlength(label, font=X(11)) + 12
    if v['c'][0] >= best[0]:
        best = [v['c'][0], v['cd'][0]]
    cap = 'every frame, half speed  ·  combo: %d hits, %s damage' % (best[0], format(best[1], ','))
    d.text((R0, y0 + 78), cap, font=X(11), fill=(169, 176, 204), anchor='ra')
    frames.append(im)

# hold the last frame a moment before the loop restarts
dur = [round(1000 / a.fps)] * n
dur[-1] = 900
frames[0].save(a.out, save_all=True, append_images=frames[1:], duration=dur, loop=0, quality=a.q, method=5)
print('wrote', a.out, os.path.getsize(a.out) // 1024, 'KB', n, 'frames')
