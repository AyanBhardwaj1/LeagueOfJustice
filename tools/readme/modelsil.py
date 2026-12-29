"""Traces the fighters' built 3D models into outlines for docs/readme/roster.svg. Owner: readme.
First render masks (front view, no floor, magenta backdrop) with the turntable recorder:

    flock /tmp/loj-browser.lock node tools/readme/turntable.cjs --mask --steps 1 --pitch 0 --w 600 --h 900 \\
        --ids <all 24, comma separated> --out DIR
    python3 tools/readme/modelsil.py DIR > tools/readme/modelsil.json

The viewer frames a fighter of height h (model.json) with a 30 degree vertical field of view from 2.05 h away,
aimed at 0.53 h, so at the model's own plane one pixel is 1.0986 h / rows metres and the floor is row
rows * (0.5 + 0.53 / 1.0986). Output matches tools/readme/silhouettes.mjs: centimetres, y up from the floor."""
import json, math, os, sys
import numpy as np
from PIL import Image
from skimage import measure

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
cap = sys.argv[1]
roster = json.load(open(os.path.join(ROOT, 'data', 'roster.json')))['fighters']
SPAN = 2 * 2.05 * math.tan(math.radians(15))   # frame height at the target plane, in fighter heights
out = []
for r in roster:
    png = os.path.join(cap, r['id'], 't000.png')
    if not os.path.exists(png):
        continue
    J = json.load(open(os.path.join(ROOT, 'assets', 'fighters', r['id'], 'model.json')))
    a = np.asarray(Image.open(png).convert('RGB'), dtype=np.float32) / 255
    rows, cols = a.shape[:2]
    # distance from the magenta backdrop: 0 on the backdrop, about 1 on the fighter, halfway on edge pixels
    key = np.sqrt((a[..., 0] - 1) ** 2 + a[..., 1] ** 2 + (a[..., 2] - 1) ** 2) / math.sqrt(3)
    m = np.clip(key * 2.2, 0, 1)
    m = np.pad(m, 2)
    cm = J['height'] * 100 * SPAN / rows           # centimetres per pixel
    floor = rows * (0.5 + 0.53 / SPAN) + 2
    cx = cols / 2 + 2
    paths, minX, maxX, maxY = [], 1e9, -1e9, -1e9
    for c in measure.find_contours(m, 0.5):
        if len(c) < 12:
            continue
        c = measure.approximate_polygon(c, tolerance=0.55)
        pts = [((x - cx) * cm, (floor - y) * cm) for y, x in c]
        area = 0.5 * sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(pts, pts[1:] + pts[:1]))
        if abs(area) < 6:                          # specks under 6 cm2
            continue
        for x, y in pts:
            minX, maxX, maxY = min(minX, x), max(maxX, x), max(maxY, y)
        paths.append('M' + 'L'.join('%.1f %.1f' % p for p in pts) + 'Z')
    # holes (between an arm and the body) come out as contours of the other winding: evenodd fills them right
    out.append({'id': r['id'], 'name': r['name'], 'H': r['height'], 'lift': 0, 'minX': minX, 'maxX': maxX,
                'maxY': maxY, 'svg': '<path fill-rule="evenodd" d="%s"/>' % ''.join(paths)})
json.dump(out, sys.stdout)
