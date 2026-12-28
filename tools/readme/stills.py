"""Stage stills for the README, from the stage desk's renderer shots (docs/stages/shots/, owner: stages):
cuts off the diagnostics line along the bottom and scales to 640 wide. Rerun after the shots are retaken.
Run: python3 tools/readme/stills.py   Owner: readme."""
import os
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SHOTS = [
    ('neon_freight_yard_night_freight.jpg', 'neon_freight_yard_night_freight.jpg'),
    ('opera_house_stage_break.jpg', 'opera_house_stage_break.jpg'),
]
out_dir = os.path.join(ROOT, 'docs', 'readme', 'stills')
os.makedirs(out_dir, exist_ok=True)
for src, dst in SHOTS:
    im = Image.open(os.path.join(ROOT, 'docs', 'stages', 'shots', src)).convert('RGB')
    w, h = im.size
    cut = round(h * 32 / 720)                      # the diagnostics line is the bottom 32 of 720 rows
    im = im.crop((0, 0, w, h - cut))
    im = im.resize((640, round(im.height * 640 / w)), Image.LANCZOS)
    p = os.path.join(out_dir, dst)
    im.save(p, quality=82, optimize=True, progressive=True)
    print('wrote', os.path.relpath(p, ROOT), os.path.getsize(p) // 1024, 'KB')
