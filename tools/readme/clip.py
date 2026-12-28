"""Turns a capture (tools/readme/capture.cjs) into an animated WebP for the README: picks a range of shots,
scales them, and holds the last one a moment before the loop restarts. Owner: readme.

    python3 tools/readme/clip.py CAPTURE_DIR OUT.webp [--first 0] [--last -1] [--width 720] [--q 50] [--ms 33]
        [--pick "0,8,16,19-64"] [--hold-at "0:1500,8:1300"]
--pick chooses shots by index (ranges allowed) instead of --first/--last; --hold-at gives chosen shots their own
duration in ms, e.g. to keep a line of story text up long enough to read.
"""
import argparse, os
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument('cap')
ap.add_argument('out')
ap.add_argument('--first', type=int, default=0)
ap.add_argument('--last', type=int, default=-1)
ap.add_argument('--width', type=int, default=720)
ap.add_argument('--q', type=int, default=50)
ap.add_argument('--ms', type=int, default=33)
ap.add_argument('--hold', type=int, default=700)
ap.add_argument('--pick', default='')
ap.add_argument('--hold-at', default='')
a = ap.parse_args()

names = sorted(n for n in os.listdir(a.cap) if n.startswith('f') and n.endswith('.png'))
if a.pick:
    idx = []
    for part in a.pick.split(','):
        lo, _, hi = part.partition('-')
        idx += list(range(int(lo), int(hi) + 1)) if hi else [int(lo)]
    picked = [(i, names[i]) for i in idx]
else:
    first = a.first
    picked = list(enumerate(names))[first:(None if a.last < 0 else a.last)]
holds = {int(k): int(v) for k, v in (x.split(':') for x in a.hold_at.split(',') if x)}
names = [n for _, n in picked]
frames = []
for n in names:
    im = Image.open(os.path.join(a.cap, n)).convert('RGB')
    frames.append(im.resize((a.width, round(im.height * a.width / im.width)), Image.LANCZOS))
dur = [holds.get(i, a.ms) for i, _ in picked]
dur[-1] = a.hold
frames[0].save(a.out, save_all=True, append_images=frames[1:], duration=dur, loop=0, quality=a.q, method=5)
print('wrote', a.out, os.path.getsize(a.out) // 1024, 'KB', len(frames), 'frames')
