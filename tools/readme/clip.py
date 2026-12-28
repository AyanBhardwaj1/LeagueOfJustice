"""Turns a capture (tools/readme/capture.cjs) into an animated WebP for the README: picks a range of shots,
scales them, and holds the last one a moment before the loop restarts. Owner: readme.

    python3 tools/readme/clip.py CAPTURE_DIR OUT.webp [--first 0] [--last -1] [--width 720] [--q 50] [--ms 33]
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
a = ap.parse_args()

names = sorted(n for n in os.listdir(a.cap) if n.startswith('f') and n.endswith('.png'))
names = names[a.first:(None if a.last < 0 else a.last)]
frames = []
for n in names:
    im = Image.open(os.path.join(a.cap, n)).convert('RGB')
    frames.append(im.resize((a.width, round(im.height * a.width / im.width)), Image.LANCZOS))
dur = [a.ms] * len(frames)
dur[-1] = a.hold
frames[0].save(a.out, save_all=True, append_images=frames[1:], duration=dur, loop=0, quality=a.q, method=5)
print('wrote', a.out, os.path.getsize(a.out) // 1024, 'KB', len(frames), 'frames')
