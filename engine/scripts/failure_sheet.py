# Build a contact sheet of golden-test failures: each tile is test | golden | diff.
# usage: failure_sheet.py <out.jpg> <frame> <test.jpg> <golden.jpg> [<frame> <test> <golden> ...]
import sys
from PIL import Image, ImageChops, ImageDraw

out = sys.argv[1]
triples = [sys.argv[i:i + 3] for i in range(2, len(sys.argv), 3)]
per_sheet = 4
panel_w, panel_h, bar = 270, 480, 26

for sheet_i in range(0, len(triples), per_sheet):
    group = triples[sheet_i:sheet_i + per_sheet]
    S = Image.new("RGB", (panel_w * 3, (panel_h + bar) * len(group)), "white")
    d = ImageDraw.Draw(S)
    for row, (frame, test, gold) in enumerate(group):
        y = row * (panel_h + bar)
        a = Image.open(test).convert("RGB").resize((panel_w, panel_h))
        b = Image.open(gold).convert("RGB").resize((panel_w, panel_h))
        diff = ImageChops.difference(a, b)
        S.paste(a, (0, y + bar)); S.paste(b, (panel_w, y + bar)); S.paste(diff, (panel_w * 2, y + bar))
        d.text((4, y + 6), f"frame {frame}  test", fill="black")
        d.text((panel_w + 4, y + 6), "golden", fill="black")
        d.text((panel_w * 2 + 4, y + 6), "diff", fill="black")
    suffix = "" if sheet_i == 0 else f"-{sheet_i // per_sheet + 1}"
    path = out.replace(".jpg", f"{suffix}.jpg")
    S.save(path, quality=85)
    print(path)
