# Blank/near-uniform check for rendered stills. usage: blank_check.py <prefix> <frames> <out.json>
import json, sys
from PIL import Image

pre, frames, out = sys.argv[1], [int(x) for x in sys.argv[2].split(",")], sys.argv[3]
rows, bad = {}, []
for f in frames:
    g = Image.open(f"{pre}{f}.jpg").convert("L")
    lo, hi = g.getextrema()
    blank = (hi - lo) < 10
    rows[str(f)] = {"luma_min": lo, "luma_max": hi, "blank": blank}
    if blank:
        bad.append(f)
json.dump({"frames": rows, "blank": bad, "ok": not bad}, open(out, "w"), indent=2)
print(f"blank check: {len(frames)} frames, {len(bad)} blank")
sys.exit(1 if bad else 0)
