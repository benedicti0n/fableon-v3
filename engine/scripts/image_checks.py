# Model-independent image checks for a rendered still: flat colour, lawn+sky dominance, blank luma.
# usage: image_checks.py <prefix> <frame,frame,...> [--json out.json]
import json, sys, os
import numpy as np
from PIL import Image

def kmeans(x, k=6, iters=8):
    rng = np.random.default_rng(7)
    c = x[rng.choice(len(x), k, replace=False)]
    for _ in range(iters):
        d = ((x[:, None, :] - c[None, :, :]) ** 2).sum(2)
        lab = d.argmin(1)
        for j in range(k):
            m = lab == j
            if m.any(): c[j] = x[m].mean(0)
    return lab, c

def check(path):
    im = Image.open(path).convert("RGB").resize((135, 240))
    a = np.asarray(im, np.float32) / 255.0
    x = a.reshape(-1, 3)
    lab, _ = kmeans(x)
    largest = float(np.bincount(lab, minlength=6).max() / len(lab))
    g = a[:, :, 1]; r = a[:, :, 0]; b = a[:, :, 2]
    lawn = (g > r * 1.15) & (g > b * 1.15) & (g > 0.3)
    sky = (b > r * 1.1) & (b > g * 1.05) & (b > 0.4)
    green_sky = float((lawn | sky).mean())
    luma = (0.2126 * r + 0.7152 * g + 0.0722 * b)
    std = float(luma.std())
    issues = []
    if largest > 0.35: issues.append(f"largest colour region {largest:.2f} > 0.35")
    if green_sky > 0.60: issues.append(f"lawn+sky {green_sky:.2f} > 0.60")
    if std < 0.04: issues.append(f"flat luma std {std:.3f} < 0.04")
    return {"frame": int(os.path.basename(path).split("_f")[-1].split(".")[0]) if "_f" in path else 0,
            "largest": round(largest, 3), "green_sky": round(green_sky, 3), "std": round(std, 3), "issues": issues}

if __name__ == "__main__":
    prefix, frames = sys.argv[1], sys.argv[2]
    out = []
    for f in frames.split(","):
        p = f"{prefix}{f}.jpg"
        if os.path.exists(p): out.append(check(p))
    idx = sys.argv.index("--json") if "--json" in sys.argv else -1
    if idx >= 0 and idx + 1 < len(sys.argv):
        json.dump({"items": out}, open(sys.argv[idx + 1], "w"), indent=1)
    print(json.dumps({"items": out}, indent=1))
    sys.exit(1 if any(i["issues"] for i in out) else 0)
