"""Export projects/pisa/code/score.py to 10_score/score.json by executing the reference build with recording
instrument wrappers. Seeds are recorded, so the runtime never has to replay RNG order for notes."""
import argparse, importlib.util, json, os, sys, types
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
PROJECT = os.path.join(ROOT, "projects", "pisa")
LIB = os.path.join(ROOT, "audio", "lib")
sys.path.insert(0, LIB)
import music as M
import instruments as I
from dsp import ns, SR

class RecArray(np.ndarray):
    call = None
    def __new__(cls, arr, call):
        obj = np.asarray(arr).view(cls)
        obj.call = call
        return obj

SEED_QUEUE = []
_orig_rng = M.rng
def rec_rng(seed):
    SEED_QUEUE.append(int(seed))
    return _orig_rng(seed)
M.rng = rec_rng

def wrap(name):
    fn = getattr(I, name)
    def w(*a, **k):
        aa = []
        for v in a:
            if isinstance(v, np.random.Generator):
                aa.append({"rng_seed": SEED_QUEUE.pop(0)})
            elif isinstance(v, list):
                aa.append([({"rng_seed": SEED_QUEUE.pop(0)} if isinstance(x, np.random.Generator) else x) for x in v])
            else:
                aa.append(v)
        kk = {}
        for kk_, v in k.items():
            kk[kk_] = {"rng_seed": SEED_QUEUE.pop(0)} if isinstance(v, np.random.Generator) else v
        r = fn(*a, **k)
        if isinstance(r, np.ndarray):
            r = RecArray(r, {"fn": name, "args": aa, "kwargs": kk})
        return r
    setattr(I, name, w)
for n in ["pluck", "glock", "brass", "cymbal", "pad", "musicbox", "timpani", "triangle", "brush", "snare", "vibes", "fife"]:
    wrap(n)

def wrap_plain(name):
    fn = getattr(I, name)
    def w(*a, **k):
        for v in a:
            if isinstance(v, np.random.Generator):
                SEED_QUEUE.pop(0)
        for v in k.values():
            if isinstance(v, np.random.Generator):
                SEED_QUEUE.pop(0)
        return fn(*a, **k)
    setattr(I, name, w)
wrap_plain("snare_roll")

class TrackDict(dict):
    def __init__(self):
        super().__init__()
        object.__setattr__(self, "_log", [])
        object.__setattr__(self, "_prev", {})
        object.__setattr__(self, "band", None)
    def __getitem__(self, k):
        return np.array(super().__getitem__(k), copy=True)
    def __setitem__(self, k, v):
        prev = self._prev.get(k)
        vv = np.array(v, copy=True)
        super().__setitem__(k, vv)
        if self.band is not None:
            self._log.append((len(self.band.events), k))
        self._prev[k] = vv

class Band(M.Band):
    def __init__(self):
        super().__init__()
        self.tr = TrackDict()
        self.tr.band = self
        self.events = []
    def track(self, name, send):
        if name not in self.tr:
            self.tr[name] = np.ones((2, M.N))
            self.send[name] = send
        return self.tr[name]
    def add(self, name, x, t, p=0.0, g=1.0, send=0.15):
        self.track(name, send)
        call = getattr(x, "call", {"fn": "raw"})
        self.events.append({"op": "note", "track": name, "at": float(t), "pan": float(p), "gain": float(g), "call": call})

# import the reference score.py without running its __main__
sys.argv = ["score.py", "--project", PROJECT, "--lib", LIB]
spec = importlib.util.spec_from_file_location("pisa_score", os.path.join(ROOT, "audio", "reference", "pisa", "score.py"))
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
mod.M.Band = Band
b = mod.build()

def clean(v):
    if isinstance(v, RecArray):
        return clean(np.asarray(v))
    if isinstance(v, np.ndarray):
        return [clean(x) for x in v.tolist()]
    if isinstance(v, np.random.Generator):
        return {"rng_seed": RNG_MAP.get(id(v))}
    if isinstance(v, (np.floating, np.integer)):
        return v.item()
    if isinstance(v, (list, tuple)):
        return [clean(x) for x in v]
    if isinstance(v, dict):
        return {k: clean(x) for k, x in v.items()}
    if isinstance(v, types.GeneratorType):
        return [clean(x) for x in v]
    if callable(v):
        return {"kind": "callable"}
    return v

events = []
for e in b.events:
    call = e["call"]
    args = clean(call.get("args", []))
    kwargs = clean(call.get("kwargs", {}))
    if call.get("fn") == "pad" and isinstance(call.get("kwargs", {}).get("trem"), object) and callable(call["kwargs"].get("trem")):
        kwargs["trem"] = {"kind": "sway", "t0": e["at"]}
    events.append({**{k: e[k] for k in ("op", "track", "at", "pan", "gain")}, "fn": call.get("fn", "raw"), "args": args, "kwargs": kwargs})

# Cuts are applied by multiplying every track buffer in one run of __setitem__ calls at a fixed event index.
# The sequence of cuts in score.py is the white-flash hook cut, then the quake stop (which clears the rebuild
# tails before the quake timpani/tremolo and ending cadence are added).
runs = []
for idx, k in getattr(b.tr, "_log", []):
    if idx == 0:
        continue
    if runs and runs[-1][0] == idx:
        runs[-1][1].append(k)
    else:
        runs.append([idx, [k]])
meta = [
    {"kind": "hook", "at": float(mod.FLASH - 0.03), "until": float(mod.FLASH + 0.015), "except": []},
    {"kind": "stop", "at": float(mod.fr(929)), "width": 0.05, "except": []},
]
cuts = []
for (idx, keys), m in zip(runs[:len(meta)], meta):
    cuts.append({"op": "cut", **m})
# insert from the end so earlier indices stay valid
for c, (idx, keys) in reversed(list(zip(cuts, runs))):
    events.insert(idx, c)

out = {
    "version": 1,
    "key": "Bb",
    "tempo_bpm": 120,
    "meter": "4/4",
    "grid_offset_s": 0,
    "rng_seed": 1831,
    "duration_s": 34.1,
    "motifs": {"theme": [list(x) for x in mod.THEME]},
    "chords": {str(k): v for k, v in mod.CHORDS.items()},
    "tracks": {name: send for name, send in b.send.items()},
    "events": events,
}
p = os.path.join(PROJECT, "10_score", "score.json")
os.makedirs(os.path.dirname(p), exist_ok=True)
open(p, "w").write(json.dumps(out, indent=1) + "\n")
print(json.dumps({"score": p, "events": len(events), "cuts": len(cuts), "tracks": len(b.send), "bytes": os.path.getsize(p)}))
