"""Stacks shoot.cjs frames into one contact sheet PNG to look at: python3 sheet.py out.png a.png b.png ...  Owner: readme-fx."""
import sys
from PIL import Image, ImageDraw
out, files = sys.argv[1], sys.argv[2:]
ims = [Image.open(p).convert('RGB') for p in files]
s = 0.62
ims = [i.resize((int(i.width * s), int(i.height * s))) for i in ims]
w = max(i.width for i in ims)
sheet = Image.new('RGB', (w, sum(i.height + 18 for i in ims)), '#000')
y = 0
d = ImageDraw.Draw(sheet)
for p, i in zip(files, ims):
    d.text((6, y + 3), p.rsplit('/', 1)[-1], fill='#ff0')
    sheet.paste(i, (0, y + 18))
    y += i.height + 18
sheet.save(out)
