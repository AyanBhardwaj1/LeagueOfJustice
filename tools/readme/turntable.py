"""Lays a turntable recording (tools/readme/turntable.cjs) out as an animated grid for the README's models
section: one cell per fighter, every cell turning at once, each fighter's name and triangle count underneath.
Owner: readme.

    python3 tools/readme/turntable.py CAPTURE_DIR docs/readme/turntable.webp [--cols 4] [--ms 80] [--q 62]
"""
import argparse, json, os, re, sys, tempfile
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, os.path.dirname(__file__))
from textpath import _font  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
ap = argparse.ArgumentParser()
ap.add_argument('cap')
ap.add_argument('out')
ap.add_argument('--cols', type=int, default=4)
ap.add_argument('--ms', type=int, default=80)
ap.add_argument('--q', type=int, default=62)
a = ap.parse_args()

meta = json.load(open(os.path.join(a.cap, 'turntable.json')))
names = {r['id']: r['name'] for r in json.load(open(os.path.join(ROOT, 'data', 'roster.json')))['fighters']}
tmp = tempfile.mkdtemp()
fonts = {}
for name, w in (('display', 800), ('text', 600)):
    f = _font(name, w)
    f.flavor = None
    fonts[name] = os.path.join(tmp, '%s%d.ttf' % (name, w))
    f.save(fonts[name])
NAME = ImageFont.truetype(fonts['display'], 17)
SUB = ImageFont.truetype(fonts['text'], 12)

ids, steps, cw, ch = meta['ids'], meta['steps'], meta['w'], meta['h']
LAB = 44                                   # label band under each cell
rows = -(-len(ids) // a.cols)
W, H = cw * a.cols, (ch + LAB) * rows
frames = []
for s in range(steps):
    im = Image.new('RGB', (W, H), (8, 10, 13))
    d = ImageDraw.Draw(im)
    for k, fid in enumerate(ids):
        r, c = divmod(k, a.cols)
        x, y = c * cw, r * (ch + LAB)
        im.paste(Image.open(os.path.join(a.cap, fid, 't%03d.png' % s)).convert('RGB'), (x, y))
        d.rectangle((x, y + ch, x + cw - 1, y + ch + LAB - 1), fill=(11, 10, 22))
        d.text((x + cw / 2, y + ch + 15), names.get(fid, fid).upper(), font=NAME, fill=(243, 238, 226), anchor='mm')
        tris = re.search(r'(\d+) tris', meta['models'].get(fid, {}).get('stats', ''))
        sub = ('%s triangles' % format(int(tris.group(1)), ',')) if tris else ''
        d.text((x + cw / 2, y + ch + 33), sub, font=SUB, fill=(154, 160, 189), anchor='mm')
        if c:
            d.line((x, y, x, y + ch + LAB), fill=(20, 22, 30))
    frames.append(im)
frames[0].save(a.out, save_all=True, append_images=frames[1:], duration=a.ms, loop=0, quality=a.q, method=6)
print('wrote', a.out, os.path.getsize(a.out) // 1024, 'KB', len(frames), 'frames', W, 'x', H)
