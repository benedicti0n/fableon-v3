# Draw a top view produced by topview.mts.
# usage: python3 engine/scripts/topview.py topview.json topview.png
import json
import math
import sys
from PIL import Image, ImageDraw, ImageFont

src, out = sys.argv[1], sys.argv[2]
d = json.load(open(src))
b = d["bounds"]
pad = 15.0
x0, x1 = b["min"][0] - pad, b["max"][0] + pad
z0, z1 = b["min"][2] - pad, b["max"][2] + pad
W = 1500
sx = W / max(1e-6, x1 - x0)
H = int((z1 - z0) * sx) + 70
H = max(500, min(H, 1700))
sx = min(sx, (H - 70) / max(1e-6, z1 - z0))
ox = (W - (x1 - x0) * sx) / 2
oz = 60 + (H - 70 - (z1 - z0) * sx) / 2


def px(x, z):
    return (ox + (x - x0) * sx, oz + (z - z0) * sx)


img = Image.new("RGB", (W, H), "#f4f1ea")
dr = ImageDraw.Draw(img, "RGBA")
try:
    font = ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial.ttf", 15)
    small = ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial.ttf", 12)
except Exception:
    font = ImageFont.load_default()
    small = font

# 10 m grid
gx = math.floor(x0 / 10) * 10
while gx < x1:
    a = px(gx, z0); c = px(gx, z1)
    dr.line([a, c], fill=(0, 0, 0, 18), width=1)
    gx += 10
gz = math.floor(z0 / 10) * 10
while gz < z1:
    a = px(x0, gz); c = px(x1, gz)
    dr.line([a, c], fill=(0, 0, 0, 18), width=1)
    gz += 10

# piece footprints
for p in d["pieces"]:
    if p["type"] in ("groundPlane", "pavedSquare", "waterPlane"):
        continue
    for box in p["boxes"]:
        a = px(box["min"][0], box["min"][2]); c = px(box["max"][0], box["max"][2])
        dr.rectangle([a, c], fill=(170, 160, 145, 150), outline=(60, 55, 48, 255), width=2)
        if c[0] - a[0] > 34:
            dr.text((a[0] + 3, a[1] + 2), p["id"][:18], fill=(35, 30, 25, 255), font=small)

# camera wedges
for cam in d["cameras"]:
    x, z = cam["pos"][0], cam["pos"][2]
    lx, lz = cam["look"][0], cam["look"][2]
    dist = math.hypot(lx - x, lz - z) or 1
    length = max(35.0, min(220.0, dist * 1.6))
    base = math.atan2(lz - z, lx - x)
    hf = cam["hfov"] / 2
    p0 = px(x, z)
    p1 = px(x + math.cos(base - hf) * length, z + math.sin(base - hf) * length)
    p2 = px(x + math.cos(base + hf) * length, z + math.sin(base + hf) * length)
    if cam["inside"]:
        fill, edge = (210, 45, 40, 70), (170, 20, 15, 255)
    elif cam["clearance"] is not None and cam["clearance"] < 1.5:
        fill, edge = (235, 140, 20, 70), (190, 100, 0, 255)
    else:
        fill, edge = (40, 120, 210, 45), (20, 70, 150, 220)
    dr.polygon([p0, p1, p2], fill=fill, outline=edge)
    dr.line([p1, p0, p2], fill=edge, width=2)
    dr.ellipse([p0[0] - 5, p0[1] - 5, p0[0] + 5, p0[1] + 5], fill=edge)
    dr.text((p0[0] + 7, p0[1] - 16), f'{cam["shot"]}', fill=edge, font=font)

# actors
for a in d["actors"]:
    p = px(a["at"][0], a["at"][2])
    dr.ellipse([p[0] - 4, p[1] - 4, p[0] + 4, p[1] + 4], fill=(230, 90, 30, 255), outline=(80, 30, 10, 255))
    dr.text((p[0] + 6, p[1] + 2), f'{a["shot"]}:{a["outfit"][:12]}', fill=(90, 40, 15, 235), font=small)

# scale bar + legend
bar = 50 * sx
bx, by = 30, H - 26
dr.line([(bx, by), (bx + bar, by)], fill=(20, 20, 20, 255), width=3)
dr.text((bx, by - 18), "50 m", fill=(20, 20, 20, 255), font=small)
dr.text((W - 470, 14), "red: camera inside a building   orange: clearance < 1.5 m", fill=(30, 30, 30, 255), font=small)
dr.text((W - 470, 32), "numbers = shot id; orange dots = actors", fill=(30, 30, 30, 255), font=small)
dr.text((30, 18), src.split("/")[-1], fill=(30, 30, 30, 255), font=font)

img.save(out, optimize=True)
print(f"topview {out} {img.width}x{img.height}")
