# 3 stills per shot, one row per shot: python3 contact.py <prefix> <out.jpg> <a,mid,b;...>
import sys
from PIL import Image, ImageDraw, ImageFont
pre, out, spec = sys.argv[1], sys.argv[2], sys.argv[3]
rows = [s.strip() for s in spec.split(';') if s.strip()]
TILE_W, TILE_H = 240, 427
img = Image.new('RGB', (3 * TILE_W, len(rows) * (TILE_H + 18)), 'white')
d = ImageDraw.Draw(img)
try:
    f = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf', 13)
except Exception:
    f = ImageFont.load_default()
for r, row in enumerate(rows):
    shot, frames = row.split(':')
    for c, fr in enumerate(frames.split(',')):
        im = Image.open(f'{pre}{fr}.jpg').resize((TILE_W, TILE_H))
        x, y = c * TILE_W, r * (TILE_H + 18)
        img.paste(im, (x, y + 18))
        d.text((x + 4, y + 2), f'shot {shot}  f{fr}', fill='black', font=f)
img.save(out, quality=88)
print(out, img.size)
