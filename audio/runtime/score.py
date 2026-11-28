# Score runtime: score.json -> 10_score/music_raw.wav. The event list is expanded (notes + cuts) so every
# instrument seed is explicit; the arrangement metadata (motifs/chords) is for authors and the catalog.
import json, os, sys
import numpy as np

LIB = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "audio", "lib")
sys.path.insert(0, LIB)
import music as M
import instruments as I
from dsp import rng, ns, SR, write_wav, integrated

FPS = 30.0

def _sway(t0):
    return lambda t: 1 + 0.1 * np.sin(2 * np.pi * 0.7 * (t + t0 - 43.4))

def _arg(v):
    if isinstance(v, dict):
        if "rng_seed" in v:
            return rng(int(v["rng_seed"]))
        if v.get("kind") == "sway":
            return _sway(float(v["t0"]))
    if isinstance(v, list):
        return [_arg(x) for x in v]
    return v

def render(project):
    doc = json.load(open(os.path.join(project, "10_score", "score.json"), encoding="utf-8"))
    b = M.Band()
    for name, send in doc["tracks"].items():
        b.track(name, send)
    for e in doc["events"]:
        if e["op"] == "note":
            fn = getattr(I, e["fn"])
            x = fn(*[_arg(a) for a in e["args"]], **{k: _arg(v) for k, v in e["kwargs"].items()})
            b.add(e["track"], x, e["at"], e.get("pan", 0.0), e.get("gain", 1.0))
        elif e["op"] == "cut":
            n = len(b.tr[next(iter(b.tr))][0]) if b.tr else ns(doc.get("duration_s", 67.5))
            a = ns(e["at"])
            kind = e["kind"]
            if kind == "hook":
                z = ns(e["until"])
                cut = np.ones(n); cut[a:z] = np.linspace(1, 0, z - a); cut[z:] = 0
            elif kind == "stop":
                w = ns(float(e.get("width", 0.05)))
                cut = np.ones(n); cut[a:a + w] = np.linspace(1, 0, w); cut[a + w:] = 0
            else:
                cut = np.ones(n); cut[a:] = np.linspace(1, 0, n - a) ** 1.5
            exc = set(e.get("except", []))
            for k in b.tr:
                if k not in exc:
                    b.tr[k] *= cut[None, :]
    out, _ = M.render(b, ref=-20.0)
    total = doc.get("duration_s", 34.1)
    N = ns(total)
    out = out[:, :N]
    e = ns(total - 0.25)
    if e < N:
        out[:, e:] *= np.linspace(1, 0, N - e)[None, :] ** 1.5
    path = os.path.join(project, "10_score", "music_raw.wav")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    write_wav(path, out)
    return {"stage": "score", "output": path, "seconds": round(out.shape[1] / SR, 3), "lufs": round(integrated(out), 2)}
