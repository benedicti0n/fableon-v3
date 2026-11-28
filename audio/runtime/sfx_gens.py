# SFX generators used by cues.json. Composite generators are copied from the Pisa reference; the seeded
# building blocks live in audio/lib/sfx_gen.py and audio/lib/dsp.py.
import math
import numpy as np
from scipy import signal

from dsp import SR, ns, tt, rng, lp, bp, pan, st, place, fades, widen, make_ir, convolve_st, momentary_max, integrated, colored, smooth_noise, modal
import sfx_gen as G

FPS = 30.0
fr = lambda f: f / FPS


def hh(i, s=0):
    v = math.sin(i * 127.1 + s * 311.7) * 43758.5453
    return v - math.floor(v)


def amb(dur, seed, birds=0.45, chatter=0.0, site=0.0):
    r = rng(seed); n = ns(dur)
    x = G.breeze(dur, r, 1.0, 0.15, 800)
    x += pan(G.bird_chirps(dur, r, birds, "sparrow") * 0.08, 0.5)
    x += pan(G.bird_chirps(dur, r, birds * 0.6, "sparrow") * 0.05, -0.6)
    if chatter:
        for v in range(10):
            y = G.babble(dur, r, r.uniform(110, 260), r.uniform(0.95, 1.25), r.uniform(3.6, 4.8), r.uniform(0.5, 0.75), fmax=3400)
            x += pan(lp(y, r.uniform(2200, 3400), 1) * r.uniform(0.2, 0.6) * chatter, r.uniform(-0.9, 0.9))
    if site:
        tm = r.uniform(0.05, 0.3)
        while tm < dur - 0.3:
            h = lp(G.hammer_hit(r, r.uniform(0.3, 0.6)), r.uniform(1800, 3500), 1) * site * r.uniform(0.15, 0.4)
            place(x, pan(h, r.uniform(-0.8, 0.8)), tm); tm += r.uniform(0.18, 0.55)
    return fades(x, 0.3, 0.4), 0.0


def squelch(r):
    d = 0.7; t = tt(d); n = len(t)
    nz = r.standard_normal(n)
    body = lp(nz, 500, 2) * np.exp(-t / 0.12) * 1.4
    gl = np.sin(2 * np.pi * (180 * t - 120 * t * t)) * np.exp(-t / 0.15) * 0.6
    return fades(body + gl + G.bubbles(d, r, 18, 200, 900) * 0.5, 0.005, 0.1), 0.0


def boing(r, f0=230.0):
    d = 0.9; t = tt(d)
    f = f0 * (1 + 0.45 * np.exp(-t / 0.05)) * (1 + 0.06 * np.sin(2 * np.pi * 9 * t) * np.exp(-t / 0.4))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.3) * 0.8, 0.0


def tok(r):
    d = 0.4; t = tt(d)
    return (modal(d, [(820, 1.0, 0.03), (1640, 0.5, 0.02), (2900, 0.3, 0.012)], r) + bp(r.standard_normal(len(t)), 600, 5000, 1) * np.exp(-t / 0.004)) * 1.0, 0.0


def rumble(dur, r):
    n = ns(dur); t = np.arange(n) / SR
    env = np.minimum(1, t / 0.25) * np.minimum(1, (dur - t) / 0.6)
    lo = lp(colored(n, r, 1.6), 90, 2) * 3.0 + np.sin(2 * np.pi * 38 * t + 2 * np.sin(2 * np.pi * 0.7 * t)) * 0.5
    x = st(lo * env * (0.8 + 0.2 * smooth_noise(n, r, 3.0)))
    x += pan(G.rattle(dur, r, 26, env, heavy=True) * 0.35, -0.5) + pan(G.rattle(dur, r, 20, env) * 0.25, 0.6)
    return x, 0.0


def crash(r):
    x = np.atleast_2d(G.wood_crack(r)).mean(0)
    d = 2.0; t = tt(d)
    boom = np.sin(2 * np.pi * 44 * t) * np.exp(-t / 0.35) * 1.4 + lp(r.standard_normal(len(t)), 160, 2) * np.exp(-t / 0.5) * 1.5
    y = np.zeros(len(t)); y[: len(x)] += x[: len(t)]
    return y + boom + G.rattle(d, r, 40, np.exp(-t / 0.6), heavy=True)[: len(t)] * 0.5, 0.0


def flash(r, dur):
    y = G.whoosh(dur, r, 0.33, 500, 4200, 0.9, 0.09, 0.4); t = tt(dur)
    return widen(y + np.where(t > 0.33, np.exp(-(t - 0.33) / 0.12) * np.sin(2 * np.pi * 62 * (t - 0.33)), 0) * 0.8, r, 12, 0.9), 0.33


def cue(name, params, seeds):
    r = rng(seeds[0]) if seeds else rng(0)
    if name == "amb":
        return amb(params["dur"], params["seed"], params.get("birds", 0.45), params.get("chatter", 0.0), params.get("site", 0.0))
    if name == "shutter":
        return (G.clink(rng(seeds[0]), 3200, 0.06, 1.2) + G.clink(rng(seeds[1]), 2100, 0.06), 0.0)
    if name == "flash":
        return flash(r, params.get("dur", 0.75))
    if name == "whoosh_cam":
        d = params.get("dur", 1.0)
        return G.whoosh(d, r, d * 0.5, 300, 1800, 0.9, 0.3, 0.1), d * 0.5
    if name in ("chisel", "scaffold_hammer"):
        return G.hammer_hit(r, params.get("amount", 0.7)), 0.0
    if name == "squelch":
        return squelch(r)
    if name in ("whoa", "tourist_gasp"):
        return G.whoa(r, params.get("pitch", 150), params.get("mix", 0.45)), 0.0
    if name in ("stone_creak", "topple_creak", "dry_crack"):
        kind = params.get("kind", "timber")
        return G.creak(params.get("dur", 1.0), r, params.get("f0", 40), params.get("f1", 70),
                       G.TIMBER if kind == "timber" else G.WOOD, rough=params.get("rough", 0.3),
                       noise=params.get("noise", 0.05), scale=params.get("scale", 1.0)), 0.0
    if name == "settle":
        return lp(np.atleast_2d(G.wood_crack(r)).mean(0), 400, 2), 0.0
    if name == "gasp":
        return lp(G.oof(r, "oh"), 3500, 1), 0.0
    if name == "boots":
        return G.column_stomp(r, params.get("vel", 0.8), 0, params.get("count", 16), params.get("spread", 0.008),
                              params.get("a", 0.5), params.get("b", 0.6))
    if name == "tool_drop":
        return G.clink(r, None, 0.15, 0.8), 0.0
    if name == "drip":
        return G.bubbles(0.35, r, 10, 900, 2600), 0.0
    if name == "tok":
        return tok(r)
    if name == "boing":
        return boing(r, params.get("f0", 230.0))
    if name == "stack":
        return G.clink(r, None, 0.05, 0.6), 0.0
    if name == "topple_air":
        return G.whoosh(params.get("dur", 0.55), r, params.get("amount", 0.53), params.get("f0", 200),
                        params.get("f1", 1400), params.get("rate", 0.9), params.get("attack", 0.05), params.get("release", 0.2)), params.get("amount", 0.53)
    if name == "crash":
        return crash(r)
    if name == "pop":
        return G.bubbles(0.12, r, 6, 500, 1400) * 2.0, 0.0
    if name == "quake":
        return rumble(params.get("dur", 2.53), r)
    raise ValueError(f"unknown sfx generator {name}")
