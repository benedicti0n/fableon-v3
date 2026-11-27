# usage: python3 scripts/sheet.py <prefix> <out.jpg> f1,f2,...  -> labelled contact sheet (216x384 tiles, 7 per row)
import sys
from PIL import Image, ImageDraw
pre, out, fs = sys.argv[1], sys.argv[2], [int(x) for x in sys.argv[3].split(",")]
cols = 7; rows = (len(fs) + cols - 1) // cols
S = Image.new("RGB", (cols * 216, rows * 400), "white"); d = ImageDraw.Draw(S)
for k, f in enumerate(fs):
    x, y = (k % cols) * 216, (k // cols) * 400
    S.paste(Image.open(f"{pre}{f}.jpg").resize((216, 384)), (x, y + 16)); d.text((x + 4, y + 2), f"f{f}", fill="black")
S.save(out, quality=85)
