"""Export projects/pisa/code/sfx.py to 11_sfx/cues.json. Cue order and generator seeds are captured from the
reference cue list; the runtime replays the same generators with those seeds."""
import importlib.util, json, os, sys
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
PROJECT = os.path.join(ROOT, "projects", "pisa")
LIB = os.path.join(ROOT, "audio", "lib")
sys.path.insert(0, LIB)
sys.argv = ["sfx.py", "--project", PROJECT, "--lib", LIB]
spec = importlib.util.spec_from_file_location("pisa_sfx", os.path.join(ROOT, "audio", "reference", "pisa", "sfx.py"))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

SEEDS = {}
SEED_LOG = []
_orig_rng = m.rng
def rec_rng(seed):
    g = _orig_rng(seed)
    SEEDS[id(g)] = int(seed)
    SEED_LOG.append(int(seed))
    return g
m.rng = rec_rng

C = m.cues()
seen = set()
def defaults_seeds(c):
    out = []
    for v in (c.gen.__defaults__ or ()):
        if isinstance(v, np.random.Generator):
            out.append(SEEDS[id(v)])
    return out

# Build-time defaults are already captured; for render-time rr() cues, call the generator once in list order
# so the shared RNG advances exactly as in the reference render.
cue_seeds = []
for c in C:
    s = defaults_seeds(c)
    if not s and not c.name.startswith("amb"):
        before = len(SEED_LOG)
        c.gen()
        s = SEED_LOG[before:]
    cue_seeds.append(s)

amb = {
    "amb_modern": {"dur": m.fr(119) + 0.2, "birds": 0.45, "chatter": 0.8, "site": 0.0, "seed": 11},
    "amb_site": {"dur": m.fr(402 - 119), "birds": 0.4, "chatter": 0.0, "site": 1.0, "seed": 12},
    "amb_war": {"dur": m.fr(457 - 402), "birds": 0.2, "chatter": 0.0, "site": 0.0, "seed": 13},
    "amb_pause": {"dur": m.fr(703 - 457), "birds": 0.25, "chatter": 0.0, "site": 0.0, "seed": 14},
    "amb_rebuild": {"dur": m.fr(886 - 703), "birds": 0.4, "chatter": 0.0, "site": 0.8, "seed": 15},
    "amb_today": {"dur": m.fr(1023 - 886), "birds": 0.4, "chatter": 0.8, "site": 0.0, "seed": 16},
}
whoosh = [0.9, 1.6, 1.5]
whoosh_i = 0
whoa_pitch = {"whoa": 150, "tourist_gasp": None}
tourist_pitch = [190, 240, 130]
tourist_i = 0

def params(c):
    global tourist_i, whoosh_i
    n = c.name
    if n == "amb_modern" or n.startswith("amb_"):
        return amb[n]
    if n == "whoosh_cam":
        d = whoosh[whoosh_i % len(whoosh)]; whoosh_i += 1
        return {"dur": d}
    if n == "chisel": return {"amount": 0.7}
    if n == "scaffold_hammer": return {"amount": 0.5}
    if n == "flash": return {"dur": 0.75}
    if n == "shutter": return {}
    if n == "squelch": return {}
    if n == "whoa": return {"pitch": 150, "mix": 0.45}
    if n == "stone_creak": return {"dur": 0.95, "f0": 40, "f1": 70, "rough": 0.3, "noise": 0.12, "scale": 1.2, "kind": "timber"}
    if n == "settle": return {}
    if n == "gasp": return {}
    if n == "boots": return {"vel": 0.8, "count": 16, "spread": 0.008, "a": 0.5, "b": 0.6}
    if n == "tool_drop": return {}
    if n == "drip": return {}
    if n == "dry_crack": return {"dur": 1.2, "f0": 160, "f1": 260, "rough": 0.4, "noise": 0.2, "scale": 0.6, "kind": "wood"}
    if n == "tok": return {}
    if n == "boing": return {"f0": 230.0}
    if n == "stack": return {}
    if n == "topple_creak": return {"dur": 0.6, "f0": 50, "f1": 30, "rough": 0.35, "scale": 1.3, "kind": "timber"}
    if n == "topple_air": return {"dur": 0.55, "amount": 0.53, "f0": 200, "f1": 1400, "rate": 0.9, "attack": 0.05, "release": 0.2}
    if n == "crash": return {}
    if n == "pop": return {}
    if n == "quake": return {"dur": m.fr(990 - 929) + 0.5}
    if n == "tourist_gasp":
        p = tourist_pitch[tourist_i % 3]; tourist_i += 1
        return {"pitch": p, "mix": 0.5}
    return {}

beds, events = [], []
for c, seeds in zip(C, cue_seeds):
    row = {"at": round(c.t, 6), "name": c.name, "desc": c.desc, "kind": c.kind,
           "level": c.naive, "pan": c.p, "send": c.send}
    if c.lpf is not None: row["lpf"] = c.lpf
    row["gen"] = "amb" if c.name.startswith("amb") else c.name
    row["params"] = params(c)
    if seeds: row["seeds"] = seeds
    if c.kind == "bed": beds.append(row)
    else: events.append(row)

doc = {
    "version": 1,
    "beds": beds,
    "events": events,
    "derive": [
        {"from": "hammer", "select": {"onScreen": True}, "gen": "chisel", "params": {"amount": 0.7}, "level_rel_voice": -16, "distance_fx": True},
        {"from": "footfall", "select": {"countMin": 8}, "gen": "boots", "params": {"vel": 0.8}, "level_rel_voice": -18},
        {"from": "fx:burst", "gen": "tok", "params": {}, "level_rel_voice": -8},
        {"from": "fx:banana", "gen": "pop", "params": {}, "level_rel_voice": -14},
        {"from": "kick", "gen": "whoosh_cam", "params": {"dur": 0.9}, "level_rel_voice": -16},
        {"from": "flash", "gen": "flash", "params": {"dur": 0.75}, "level_rel_voice": -10},
        {"from": "shake:quake", "gen": "quake", "params": {}, "level_rel_voice": -5},
    ],
}
p = os.path.join(PROJECT, "11_sfx", "cues.json")
os.makedirs(os.path.dirname(p), exist_ok=True)
open(p, "w").write(json.dumps(doc, indent=1) + "\n")
print(json.dumps({"cues": p, "beds": len(beds), "events": len(events), "bytes": os.path.getsize(p)}))
