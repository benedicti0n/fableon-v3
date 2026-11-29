#!/usr/bin/env python3
"""Author the Venice oracle project (set, 15 shots, cast, states, fx) from the Prompt 14 plan.
Run from the repo root: python3 reports/phase6c3/build_oracle.py
"""
import json
import os
import math

ROOT = "projects/engineering-failure@oracle"
FPS = 30

SCENE = {
    "version": 1,
    "pieces": [
        {"id": "lagoonBase", "type": "waterPlane", "params": {"size": [2000, 2000], "at": [0, 0], "y": -0.06}},
        {"id": "piazza", "type": "pavedSquare", "params": {"size": [420, 420], "tile": 12}},
        {"id": "cityWest", "type": "houseRows", "params": {"depth": 10, "heights": [10, 13, 16], "widths": [10, 12, 14],
            "rows": [{"along": "z", "at": -235, "yaw": 90, "from": -230, "to": 230, "skipProb": 0.1}]}},
        {"id": "cityEast", "type": "houseRows", "params": {"depth": 10, "heights": [10, 13, 16], "widths": [10, 12, 14],
            "rows": [{"along": "z", "at": 235, "yaw": 90, "from": -230, "to": 230, "skipProb": 0.1}]}},
        {"id": "cityNorth", "type": "houseRows", "params": {"depth": 10, "heights": [10, 13, 16], "widths": [10, 12, 14],
            "rows": [{"along": "x", "at": -235, "yaw": 0, "from": -230, "to": 230, "skipProb": 0.1}]}},
        {"id": "citySouth", "type": "houseRows", "params": {"depth": 10, "heights": [10, 13, 16], "widths": [10, 12, 14],
            "rows": [{"along": "x", "at": 235, "yaw": 180, "from": -230, "to": 230, "skipProb": 0.1}]}},
        {"id": "campanile", "type": "campanile", "params": {
            "width": 12, "height": 62, "belfry": 11, "attic": 10, "spire": 13, "plinth": 14, "steps": 3}},
        {"id": "basilica", "type": "basilica", "params": {"at": [25, 0], "rotate": -90, "scale": 1.15}},
        {"id": "procuratieNuove", "type": "arcadeRow", "params": {
            "at": [-88, 23], "length": 150, "depth": 8, "storeys": 3, "arches": 18, "rotate": 0}},
        {"id": "procuratieVecchie", "type": "arcadeRow", "params": {
            "at": [-75, -70], "length": 150, "depth": 8, "storeys": 3, "arches": 18, "rotate": 0}},
        {"id": "dogesPalace", "type": "arcadeRow", "params": {
            "at": [35, 60], "length": 80, "depth": 8, "storeys": 2, "arches": 10, "rotate": 90}},
        {"id": "loggetta", "type": "arcadeRow", "params": {
            "at": [10, 4], "length": 10, "depth": 4, "storeys": 1, "arches": 3, "rotate": 0}},
        {"id": "lagoon", "type": "waterPlane", "params": {"size": [300, 110], "at": [0, 175], "y": 0.04}},
        {"id": "lagoonNorth", "type": "waterPlane", "params": {"size": [420, 130], "at": [0, -190], "y": 0.04}},
    ],
}


def actor(aid, outfit, x, z, **kw):
    d = {"id": aid, "outfit": outfit, "variant": kw.get("variant", 0), "okey": f"{outfit}{aid}",
         "at": [x, kw.get("y", 0), z], "view": kw.get("view", "front"), "expr": kw.get("expr", "neutral"),
         "pose": kw.get("pose", {"mode": "stand"})}
    for k in ("scale", "move", "when", "anchor", "blink", "dir", "viewFrom"):
        if k in kw:
            d[k] = kw[k]
    return d


def cat(aid, x, z, mode="sit", expr="neutral", **kw):
    return actor(aid, "cat", x, z, pose={"mode": mode}, expr=expr, view="side", **kw)


def pigeon(aid, x, z, **kw):
    return actor(aid, "pigeon", x, z, view="side", **kw)


SHOTS = [
    # 1 hero wide, pigeons foreground
    {"id": 1, "a": 0, "b": 54, "light": "day", "stage": "oracle1", "subjects": ["campanile"],
     "cams": [([-140, 1.2, -25], [0, 40, 0], 50, 0.0012), ([-120, 2.2, -20], [0, 44, 0], 50, 0)]},
    # 2 wide over the crowd, collapse
    {"id": 2, "a": 55, "b": 95, "light": "day", "stage": "oracle2", "subjects": ["campanile"], "foreground": ["procuratieNuove"],
     "cams": [([-125, 2.2, -22], [0, 35, 0], 56, 0.0), ([-110, 3.0, -16], [0, 42, 0], 56, 0)]},
    # 3 rubble + cat
    {"id": 3, "a": 96, "b": 144, "light": "day", "stage": "oracle3", "subjects": ["cat"], "foreground": ["campanile"],
     "cams": [([-23, 0.7, -14], [-20, 0.6, -12], 40, 0.0018), ([-24, 1.0, -15], [-20, 0.7, -12], 40, 0)]},
    # 4 aerial
    {"id": 4, "a": 145, "b": 214, "light": "day", "stage": "oracle4", "subjects": [],
     "cams": [([-60, 110, 170], [0, 30, 0], 45, 0.0), ([-30, 100, 130], [0, 28, 0], 45, 0)]},
    # 5 wide over crowd, point up
    {"id": 5, "a": 215, "b": 285, "light": "day", "stage": "oracle5", "subjects": ["campanile"],
     "cams": [([-125, 2.2, -22], [0, 35, 0], 56, 0.0), ([-112, 3.0, -15], [0, 42, 0], 56, 0)]},
    # 6 north wall insert, crack
    {"id": 6, "a": 286, "b": 352, "light": "day", "stage": "oracle6", "subjects": ["campanile.northCrack"],
     "cams": [([0, 30, -22], [0, 32, -6], 35, 0.0012), ([0, 31, -20], [0, 32, -6], 35, 0)]},
    # 7 official two-shot, falling brick
    {"id": 7, "a": 353, "b": 412, "light": "day", "stage": "oracle7", "subjects": ["official", "caretaker"],
     "cams": [([-31, 1.5, -21], [-23, 1.3, -12], 45, 0.001), ([-28, 1.8, -18], [-23, 1.5, -12], 45, 0)]},
    # 8 close reaction
    {"id": 8, "a": 413, "b": 470, "light": "day", "stage": "oracle8", "subjects": ["official"], "foreground": ["campanile"],
     "cams": [([-27, 1.5, -18], [-22, 1.5, -12], 40, 0.0015), ([-28, 1.7, -18], [-22, 1.5, -12], 40, 0)]},
    # 9 evacuation + pigeons + cat
    {"id": 9, "a": 471, "b": 540, "light": "day", "stage": "oracle9", "subjects": ["campanile"],
     "cams": [([-125, 2.6, -16], [0, 35, 0], 56, 0.0), ([-112, 3.2, -12], [0, 42, 0], 56, 0)]},
    # 10 side wide, cracks
    {"id": 10, "a": 541, "b": 613, "light": "day", "stage": "oracle10", "subjects": ["campanile"],
     "cams": [([-128, 1.6, -25], [0, 50, 0], 50, 0.0), ([-110, 2.2, -20], [0, 48, 0], 50, 0)]},
    # 11 cat at base, wall detaches
    {"id": 11, "a": 614, "b": 693, "light": "day", "stage": "oracle11", "subjects": ["cat"], "foreground": ["campanile"],
     "cams": [([-16, 0.8, -10], [-12, 0.7, -7], 50, 0.0012), ([-16, 0.9, -10], [-12, 0.8, -7], 50, 0)]},
    # 12 crowd at the arcade edge, clock bell
    {"id": 12, "a": 694, "b": 759, "light": "day", "stage": "oracle12", "subjects": ["campanile"],
     "cams": [([-115, 1.7, 14], [-50, 30, 6], 56, 0.0), ([-112, 2.6, 12], [-50, 33, 6], 56, 0)]},
    # 13 collapse
    {"id": 13, "a": 760, "b": 827, "light": "day", "stage": "oracle13", "subjects": ["campanile"],
     "cams": [([-128, 1.6, -25], [0, 50, 0], 50, 0.001), ([-110, 2.5, -18], [0, 48, 0], 50, 0)]},
    # 14 crane from cheer to rebuilt tower, golden
    {"id": 14, "a": 828, "b": 882, "light": "golden", "stage": "oracle14", "subjects": [],
     "cams": [([-85, 3.5, -30], [-50, 6.0, -12], 50, 0.0), ([-142, 30, -38], [0, 46, 0], 50, 0.0015)]},
    # 15 cat in the belfry, crane out over golden Venice
    {"id": 15, "a": 883, "b": 996, "light": "golden", "stage": "oracle15", "subjects": [],
     "cams": [([0, 77.2, 11.5], [0, 76.0, 7.5], 40, 0.0), ([35, 110, 210], [0, 60, 0], 45, 0.001)]},
]

def build_shots():
    shots = []
    for s in SHOTS:
        a, b = s["a"], s["b"]
        cams = []
        for i, (pos, look, fov, rate) in enumerate(s["cams"]):
            cam = {"f": a, "kind": "zoom", "pos": pos, "look": look, "fov": fov,
                   "push": {"from": a, "rate": rate}}
            if i == 1:
                cam["dur"] = max(1, b - a)
            cams.append(cam)
        shots.append({"id": s["id"], "a": a, "b": b, "light": s["light"], "stage": s["stage"],
                      "subjects": s["subjects"], **({"foreground": s["foreground"]} if "foreground" in s else {}), "cams": cams})
    return {"version": 1, "shots": shots}


CAST = {"version": 1, "shots": {}}

# 1: strolling tourists + foreground pigeons
CAST["shots"]["1"] = {"actors": [
    actor(1, "venetianMan", -55, -18, view="auto", dir=[1, 0], pose={"mode": "stroll", "phase": {"rate": 0.7, "offset": 0.1}}),
    actor(2, "venetianWoman", -62, -24, view="auto", dir=[1, 0], pose={"mode": "stroll", "phase": {"rate": 0.6, "offset": 0.4}}),
    actor(3, "townsfolk", -68, -12, view="auto", dir=[1, 0], pose={"mode": "stroll", "phase": {"rate": 0.8, "offset": 0.2}}),
    pigeon(4, -128, -24), pigeon(5, -126, -22), pigeon(6, -130, -20), pigeon(7, -124, -26),
] + [
    actor(8 + i, "townsfolk", x, z, variant=i, view="auto", dir=[1, 0],
          pose={"mode": "stroll", "phase": {"rate": 0.55 + 0.07 * i, "offset": 0.11 * i}})
    for i, (x, z) in enumerate([(-110, -20), (-115, -22), (-120, -18), (-105, -24), (-100, -20), (-95, -24), (-90, -18), (-108, -28)])
]}
# 2: crowd backs/profile to camera, watching the tower
CAST["shots"]["2"] = {"actors": [
    actor(10 + i, "townsfolk", x, z, variant=i, view="side", dir=[1, 0], expr="neutral",
          pose={"mode": "stand", "facing": 1})
    for i, (x, z) in enumerate([(-105, -12), (-109, -16), (-113, -20), (-117, -13), (-111, -24), (-103, -26), (-119, -18)])
]}
# 3: cat on the rubble with stars and a halo
CAST["shots"]["3"] = {"actors": [cat(20, -20, -12, expr=[{"at": 0, "value": "neutral"}, {"at": 116, "value": "dazed"}]) ]}
# 4: aerial, no actors
CAST["shots"]["4"] = {"actors": []}
# 5: couple + kid + townsfolk, point up at 263
CAST["shots"]["5"] = {"actors": [
    actor(21, "venetianMan", -112, -20, pose={"mode": "stand", "gesture": "point_up", "gestureFrom": 263}),
    actor(22, "venetianWoman", -118, -24, pose={"mode": "stand", "gesture": "point_up", "gestureFrom": 266}),
    actor(23, "kid", -109, -18, pose={"mode": "stand", "gesture": "point_up", "gestureFrom": 270}),
] + [
    actor(24 + i, "townsfolk", x, z, variant=i, view="side", dir=[1, 0],
          pose={"mode": "stand", "gesture": "point_up", "gestureFrom": 263 + (i % 3) * 3})
    for i, (x, z) in enumerate([(-108, -20), (-112, -24), (-116, -22), (-120, -28), (-105, -28)])
]}
# 6: crack insert, no actors
CAST["shots"]["6"] = {"actors": []}
# 7: official waves no danger, caretaker flinches
CAST["shots"]["7"] = {"actors": [
    actor(30, "official", -22, -12, expr="grin", pose={"mode": "stand", "gesture": "no_danger", "wave": {"amp": 1, "hz": 1.4, "from": 353}}),
    actor(31, "caretaker", -25, -14, expr="nervous", pose={"mode": "stand", "tilt": 3}),
]}
# 8: official grin -> shock with a hop
CAST["shots"]["8"] = {"actors": [
    actor(30, "official", -22, -12, expr=[{"at": 0, "value": "grin"}, {"at": 444, "value": "shock"}],
          pose={"mode": "stand", "hop": {"amp": 0.14, "hz": 1.8, "from": 444, "rectify": True}}),
]}
# 9: officer whistles, crowd evacuates, pigeons take off, cat stays
CAST["shots"]["9"] = {"actors": [
    actor(40, "official", -115, -12, expr="whistle", pose={"mode": "stand", "gesture": "no_danger", "gestureFrom": 471}),
    actor(41, "cat", -13, -8, pose={"mode": "sit"}, view="side"),
] + [
    actor(42 + i, "townsfolk", x, z, variant=i, view="auto", dir=[-0.7, 0.3], expr="nervous",
          move={"from": 506, "velocity": [-1.6 - 0.2 * (i % 3), -0.5 + 0.3 * (i % 4)]},
          pose={"mode": "march", "phase": {"rate": 1.0, "offset": 0.12 * i, "from": 506}})
    for i, (x, z) in enumerate([(-102, -20), (-106, -25), (-110, -30), (-114, -18), (-108, -12), (-116, -24), (-112, -8)])
] + [
    pigeon(50 + i, -22 - i * 1.5, -8 - i, move={"from": 506, "velocity": [1.4 + 0.3 * i, -1.0 - 0.2 * i], "up": 1.1})
    for i in range(4)
]}
# 10: side wide, no actors
CAST["shots"]["10"] = {"actors": []}
# 11: cat looks up at the detaching wall
CAST["shots"]["11"] = {"actors": [
    cat(60, -12, -7, mode="look_up", expr="nervous"),
    pigeon(61, -8, -4),
]}
# 12: nervous crowd at the arcade edge
CAST["shots"]["12"] = {"actors": [
    actor(70 + i, "townsfolk", x, z, variant=i, expr="nervous", pose={"mode": "stand", "tilt": 2, "look": 40})
    for i, (x, z) in enumerate([(-68, 6), (-72, 3), (-76, 7), (-80, 2), (-64, 2), (-84, 5)])
] + [
    actor(76 + i, "townsfolk", x, z, variant=i, expr="nervous", pose={"mode": "stand", "tilt": 2, "look": 40})
    for i, (x, z) in enumerate([(-74, 7), (-78, 4), (-70, 9)])
]}
# 13: collapse, no actors
CAST["shots"]["13"] = {"actors": []}
# 14: cheering crowd at the rebuilt tower
CAST["shots"]["14"] = {"actors": [
    actor(80 + i, "townsfolk", x, z, variant=i, expr="laugh",
          pose={"mode": "stand", "gesture": "cheer", "gestureFrom": 877, "hop": {"amp": 0.10, "hz": 1.7, "from": 877, "rectify": True}})
    for i, (x, z) in enumerate([(-45, -10), (-49, -14), (-53, -8), (-57, -16), (-61, -10), (-48, -18)])
]}
# 15: cat in the belfry, side then front at 912
CAST["shots"]["15"] = {"actors": [
    {"id": 90, "outfit": "cat", "variant": 0, "okey": "cat90", "view": "side", "expr": "neutral",
     "anchor": {"piece": "campanile", "name": "belfry", "offset": [0, 12.2, 8.5]},
     "pose": {"mode": "sit"}, "when": "f < 912"},
    {"id": 91, "outfit": "cat", "variant": 0, "okey": "cat91", "view": "front", "expr": "neutral",
     "anchor": {"piece": "campanile", "name": "belfry", "offset": [0, 12.2, 8.5]},
     "pose": {"mode": "stand"}, "when": "f >= 912"},
]}


def const(v):
    return [{"from": 0, "kind": "const", "a": v}]


BASE = {"built": const(1), "crack": const(0), "collapse": const(0), "collapseTop": const(0),
        "detach": const(0), "rebuilt": const(0)}
TRACKS = {"version": 1, "fps": FPS, "tracks": {"default": {k: v for k, v in BASE.items()}}}

TRACKS["tracks"]["2"] = {
    "collapseTop": [{"from": 57, "to": 70, "kind": "smooth", "a": 0, "b": 1}],
    "collapse": [{"from": 70, "to": 95, "kind": "smooth", "a": 0, "b": 1}],
}
TRACKS["tracks"]["3"] = {"collapseTop": const(1), "collapse": const(1), "built": const(0)}
TRACKS["tracks"]["6"] = {"crack": [{"from": 286, "to": 352, "kind": "smooth", "a": 0, "b": 1}]}
TRACKS["tracks"]["7"] = {"crack": const(1)}
TRACKS["tracks"]["8"] = {"crack": const(1)}
TRACKS["tracks"]["9"] = {"crack": const(1)}
TRACKS["tracks"]["10"] = {"crack": [{"from": 541, "to": 613, "kind": "smooth", "a": 1, "b": 1}]}
TRACKS["tracks"]["11"] = {"crack": const(1), "detach": [{"from": 614, "to": 667, "kind": "smooth", "a": 0, "b": 1}]}
TRACKS["tracks"]["12"] = {"crack": const(1)}
TRACKS["tracks"]["13"] = {
    "collapseTop": [{"from": 760, "to": 790, "kind": "smooth", "a": 0, "b": 1}],
    "collapse": [{"from": 790, "to": 808, "kind": "smooth", "a": 0, "b": 1}],
}
TRACKS["tracks"]["14"] = {"rebuilt": const(1)}
TRACKS["tracks"]["15"] = {"rebuilt": const(1)}

FX = {"version": 1, "events": [
    # cat stars + halo
    {"type": "stars", "shot": 3, "from": 116, "to": 144, "at": [-20, 0.85, -12], "size": [0.55, 0.28],
     "progress": {"kind": "loop", "period": 18, "from": 116}, "order": 2},
    {"type": "halo", "shot": 3, "from": 129, "to": 144, "at": [-20, 0.98, -12], "size": [0.55, 0.3],
     "progress": {"kind": "pop", "from": 129, "to": 138}, "order": 2},
    # mortar dust on the crack
    {"type": "dust", "shot": 6, "from": 318, "to": 352, "at": [0, 30, -6.4], "size": [3.2, 2.2],
     "progress": {"kind": "linear", "from": 318, "to": 352}, "soft": True, "order": 1},
    # brick falls behind the official
    {"type": "fallingBrick", "shot": 7, "from": 395, "to": 411, "at": [-12, 7.5, -6], "size": [1.2, 2.0],
     "progress": {"kind": "linear", "from": 395, "to": 411}, "order": 1},
    # creak lines on the tower base
    {"type": "creak", "shot": 8, "from": 413, "to": 470, "at": [0, 8, -6.2], "size": [7, 7],
     "progress": {"kind": "loop", "period": 22, "from": 413}, "order": 1},
    # pigeon takeoff puff
    {"type": "burst", "shot": 9, "from": 506, "to": 516, "at": [-21, 0.9, -9], "size": [2.2, 2.2],
     "progress": {"kind": "linear", "from": 506, "to": 516}, "order": -1},
    # cracks spreading on the north wall
    {"type": "cracks", "shot": 10, "from": 541, "to": 613, "at": [0, 30, -6.6], "size": [9, 9],
     "progress": {"kind": "linear", "from": 541, "to": 613}, "order": 1},
    # detach groan + dust at the base
    {"type": "dust", "shot": 11, "from": 660, "to": 693, "at": [0, 1.2, -7], "size": [5, 2.6],
     "progress": {"kind": "linear", "from": 660, "to": 693}, "soft": True, "order": 1},
    # collapse dust bursts
    {"type": "dust", "shot": 13, "from": 800, "to": 827, "at": [0, 7, -8], "size": [26, 12],
     "progress": {"kind": "linear", "from": 800, "to": 827}, "soft": True, "order": 1},
    {"type": "dust", "shot": 13, "from": 806, "to": 827, "at": [10, 5, 6], "size": [20, 10],
     "progress": {"kind": "linear", "from": 806, "to": 827}, "soft": True, "order": 1},
    # halo over the cat in the belfry
    {"type": "halo", "shot": 15, "from": 912, "to": 996, "at": [0, 77.3, 8.5], "size": [1.4, 0.8],
     "progress": {"kind": "pop", "from": 912, "to": 924}, "order": 2},
]}


def write(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w") as f:
        json.dump(data, f, indent=1)
        f.write("\n")


write(f"{ROOT}/06_scene/scene.json", SCENE)
write(f"{ROOT}/05_shots/shots.json", build_shots())
write(f"{ROOT}/07_cast/cast.json", CAST)
write(f"{ROOT}/06_scene/tracks.json", TRACKS)
write(f"{ROOT}/07_cast/fx.json", FX)
write(f"{ROOT}/05_shots/beats.json", {"version": 1})
print("wrote", ROOT)
