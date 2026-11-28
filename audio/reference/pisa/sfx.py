# Sound effects + ambience of the Pisa short as a cue list timed to the picture (frames from story.ts / cast.ts at 30 fps),
# rendered into one stereo stem with the template's rule: each EVENT's level is given relative to the voice (its max
# momentary loudness) and placed SFX_DB = -6 dB under that; BEDS (integrated loudness) are not reduced.
import argparse, json, os, sys
_ap = argparse.ArgumentParser()
_ap.add_argument("--project", required=True)
_ap.add_argument("--lib", required=True)
_a = _ap.parse_args()
sys.path.insert(0, _a.lib)

import math
import numpy as np
from dsp import SR, ns, tt, rng, dbg, lp, hp, bp, pan, st, place, fades, widen, make_ir, convolve_st, momentary_max, integrated, colored, smooth_noise, modal, read_wav, write_wav
import sfx_gen as G

FPS = 30.0
fr = lambda f: f / FPS
DUR = 1023 / FPS
N = ns(DUR)
SFX_DB = -6.0


class Cue:
    def __init__(self, t, name, desc, gen, naive, kind="event", p=0.0, lpf=None, send=0.12):
        self.t, self.name, self.desc, self.gen, self.naive, self.kind, self.p, self.lpf, self.send = t, name, desc, gen, naive, kind, p, lpf, send
        self.applied = naive + (SFX_DB if kind == "event" else 0.0)


def hh(i, s=0):  # cast.ts hash (IEEE doubles: same values as JS)
    v = math.sin(i * 127.1 + s * 311.7) * 43758.5453
    return v - math.floor(v)


def hammer_times(rate, off, a, b):
    """cast.ts hammer(t, rate, off): struck (k = 1) where (t * rate + off) % 1 == 0.22"""
    out, n = [], math.floor(a * rate + off)
    while True:
        t = (n + 0.22 - off) / rate
        if t > b: break
        if t >= a: out.append(t)
        n += 1
    return out


def amb(dur, seed, birds=0.45, chatter=0.0, site=0.0):
    def g():
        r = rng(seed); n = ns(dur)
        x = G.breeze(dur, r, 1.0, 0.15, 800)
        x += pan(G.bird_chirps(dur, r, birds, "sparrow") * 0.08, 0.5)
        x += pan(G.bird_chirps(dur, r, birds * 0.6, "sparrow") * 0.05, -0.6)
        if chatter:
            for v in range(10):
                y = G.babble(dur, r, r.uniform(110, 260), r.uniform(0.95, 1.25), r.uniform(3.6, 4.8), r.uniform(0.5, 0.75), fmax=3400)
                x += pan(lp(y, r.uniform(2200, 3400), 1) * r.uniform(0.2, 0.6) * chatter, r.uniform(-0.9, 0.9))
        if site:  # distant chisels and mallets all over the site
            tm = r.uniform(0.05, 0.3)
            while tm < dur - 0.3:
                h = lp(G.hammer_hit(r, r.uniform(0.3, 0.6)), r.uniform(1800, 3500), 1) * site * r.uniform(0.15, 0.4)
                place(x, pan(h, r.uniform(-0.8, 0.8)), tm); tm += r.uniform(0.18, 0.55)
        return fades(x, 0.3, 0.4), 0.0
    return g


def squelch(r):
    d = 0.7; t = tt(d); n = len(t)
    nz = r.standard_normal(n)
    body = lp(nz, 500, 2) * np.exp(-t / 0.12) * 1.4
    gl = np.sin(2 * np.pi * (180 * t - 120 * t * t)) * np.exp(-t / 0.15) * 0.6
    return fades(body + gl + G.bubbles(d, r, 18, 200, 900) * 0.5, 0.005, 0.1)


def boing(r, f0=230.0):
    d = 0.9; t = tt(d)
    f = f0 * (1 + 0.45 * np.exp(-t / 0.05)) * (1 + 0.06 * np.sin(2 * np.pi * 9 * t) * np.exp(-t / 0.4))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.3) * 0.8


def tok(r):
    d = 0.4; t = tt(d)
    return (modal(d, [(820, 1.0, 0.03), (1640, 0.5, 0.02), (2900, 0.3, 0.012)], r) + bp(r.standard_normal(len(t)), 600, 5000, 1) * np.exp(-t / 0.004)) * 1.0


def rumble(dur, r):
    n = ns(dur); t = np.arange(n) / SR
    env = np.minimum(1, t / 0.25) * np.minimum(1, (dur - t) / 0.6)
    lo = lp(colored(n, r, 1.6), 90, 2) * 3.0 + np.sin(2 * np.pi * 38 * t + 2 * np.sin(2 * np.pi * 0.7 * t)) * 0.5
    x = st(lo * env * (0.8 + 0.2 * smooth_noise(n, r, 3.0)))
    x += pan(G.rattle(dur, r, 26, env, heavy=True) * 0.35, -0.5) + pan(G.rattle(dur, r, 20, env) * 0.25, 0.6)
    return x


def crash(r):
    x = np.atleast_2d(G.wood_crack(r)).mean(0)
    d = 2.0; t = tt(d)
    boom = np.sin(2 * np.pi * 44 * t) * np.exp(-t / 0.35) * 1.4 + lp(r.standard_normal(len(t)), 160, 2) * np.exp(-t / 0.5) * 1.5
    y = np.zeros(len(t)); y[: len(x)] += x[: len(t)]
    return y + boom + G.rattle(d, r, 40, np.exp(-t / 0.6), heavy=True)[: len(t)] * 0.5


def cues():
    C, R = [], rng(1173)
    rr = lambda: rng(int(R.integers(1 << 30)))
    add = C.append
    # ---------------- ambience
    add(Cue(0.0, "amb_modern", "piazza today: breeze, sparrows, tourists chatting (shots 1-2)", amb(fr(119) + 0.2, 11, 0.45, chatter=0.8), -26, "bed", send=0.0))
    add(Cue(fr(119), "amb_site", "1173 building site: breeze, sparrows, distant chisels and mallets (shots 3-6)", amb(fr(402 - 119), 12, 0.4, site=1.0), -27, "bed", send=0.0))
    add(Cue(fr(402), "amb_war", "breeze (war shot)", amb(fr(457 - 402), 13, 0.2), -30, "bed", send=0.0))
    add(Cue(fr(457), "amb_pause", "a hundred quiet years: wind, a few birds (shots 8-11)", amb(fr(703 - 457), 14, 0.25), -30, "bed", send=0.0))
    add(Cue(fr(703), "amb_rebuild", "building again: breeze, distant mallets (shots 12-13)", amb(fr(886 - 703), 15, 0.4, site=0.8), -28, "bed", send=0.0))
    add(Cue(fr(886), "amb_today", "piazza today: tourists chatting, birds (shots 14-15)", amb(fr(1023 - 886), 16, 0.4, chatter=0.8), -26, "bed", send=0.0))
    # ---------------- hook + flashes + camera moves
    add(Cue(fr(70) - 0.02, "shutter", "a tourist's camera click on the cut to the close-up", lambda: (G.clink(rr(), 3200, 0.06, 1.2) + G.clink(rr(), 2100, 0.06), 0.0), -16, p=0.3))
    for f0 in (119, 626):
        def flash(r=rr()):
            y = G.whoosh(0.75, r, 0.33, 500, 4200, 0.9, 0.09, 0.4); t = tt(0.75)
            return widen(y + np.where(t > 0.33, np.exp(-(t - 0.33) / 0.12) * np.sin(2 * np.pi * 62 * (t - 0.33)), 0) * 0.8, r, 12, 0.9), 0.33
        add(Cue(fr(f0), "flash", f"swell into the white flash ({f0})", flash, -10, send=0.1))
    for f0, d in ((180, 0.9), (724, 1.6), (978, 1.5)):
        add(Cue(fr(f0) + d * 0.5, "whoosh_cam", f"camera glide ({f0})", (lambda d=d, r=rr(): (G.whoosh(d, r, d * 0.5, 300, 1800, 0.9, 0.3, 0.1), d * 0.5)), -16, send=0.1))
    # ---------------- builders' hammers (ground crew: rate 1.3, off hh(i, 4); scaffold crew: rate 1.4, off hh(i, 7), even i)
    for (a, b, spots, scale_db) in ((209, 270, 4, -12), (119, 209, 7, -22), (270, 287, 1, -14)):
        for i in range(spots):
            if spots == 1: offs = [0.3]
            elif i % 3 == 1: continue
            else: offs = [hh(i, 4)]
            for off in offs:
                for t in hammer_times(1.3, off, fr(a), fr(b)):
                    add(Cue(t, "chisel", f"builder {i} hammer on stone", (lambda r=rr(): (G.hammer_hit(r, 0.7), 0.0)), scale_db - 2 * (i % 2), p=0.25 * ((i % 2) * 2 - 1), lpf=6000 if scale_db < -15 else None))
    for (a, b, lvl) in ((209, 270, -18), (703, 791, -18)):
        for i in (0, 2):
            for t in hammer_times(1.4, hh(i, 7), fr(a), fr(b)):
                add(Cue(t, "scaffold_hammer", "hammer up on the scaffold", (lambda r=rr(): (G.hammer_hit(r, 0.5), 0.0)), lvl, p=0.2 * (i - 1), lpf=5000, send=0.3))
    # ---------------- soft soil: squelch + "whoa"
    add(Cue(fr(287), "squelch", "feet sink into the soft ground: squelch + bubbles", lambda: (squelch(rr()), 0.0), -6, p=0.1))
    add(Cue(fr(291), "whoa", "builder: 'whoa!'", lambda: (G.whoa(rr(), 150, 0.45), 0.0), -10, p=0.1))
    # ---------------- the lean: stone grinding creak + settle thud + gasps from the scaffold
    add(Cue(fr(370), "stone_creak", "the tower grinds over on its soft base (370-396)", lambda: (G.creak(0.95, rr(), 40, 70, G.TIMBER, rough=0.3, noise=0.12, scale=1.2), 0.0), -6, send=0.25))
    add(Cue(fr(396), "settle", "the lean settles: low stone thud", lambda: (lp(np.atleast_2d(G.wood_crack(rr())).mean(0), 400, 2), 0.0), -10, send=0.2))
    for k, f0 in enumerate((374, 378, 383)):
        add(Cue(fr(f0), "gasp", "builder on the scaffold gasps", (lambda r=rr(): (lp(G.oof(r, "oh"), 3500, 1), 0.0)), -20, p=0.3 * (k - 1), send=0.3))
    # ---------------- war: boots on the beat, tools dropped
    t = 13.5
    while t < fr(457):
        add(Cue(t, "boots", "16 soldiers marching in step", (lambda r=rr(): G.column_stomp(r, 0.8, 0, 16, 0.008, 0.5, 0.6)), -12, p=-0.1, send=0.15))  # column_stomp returns (audio, anchor)
        t += 0.5
    for k, d in enumerate((0.0, 0.07, 0.16)):
        add(Cue(fr(426) + d, "tool_drop", "builders drop their hammers", (lambda r=rr(): (G.clink(r, None, 0.15, 0.8), 0.0)), -14, p=0.2 * (k - 1)))
    # ---------------- soil: drips, the ground cracking dry, hammer 'tok' + boing
    for f0 in (553, 567, 579):
        add(Cue(fr(f0), "drip", "water squeezed out of the soil", (lambda r=rr(): (G.bubbles(0.35, r, 10, 900, 2600), 0.0)), -16, p=0.2))
    add(Cue(fr(560), "dry_crack", "the soil dries and cracks", lambda: (G.creak(1.2, rr(), 160, 260, G.WOOD, rough=0.4, noise=0.2, scale=0.6), 0.0), -18))
    add(Cue(fr(603), "tok", "hammer hits rock-hard ground: 'tok'", lambda: (tok(rr()), 0.0), -4, p=0.05))
    add(Cue(fr(604), "boing", "cartoon boing as the hammer bounces", lambda: (boing(rr()), 0.0), -10, p=0.05))
    # ---------------- what if: stacking clicks, creak, topple whoosh, crash
    t = fr(632)
    while t < fr(662):
        add(Cue(t, "stack", "time-lapse floors stacking", (lambda r=rr(): (G.clink(r, None, 0.05, 0.6), 0.0)), -22, p=0.1, send=0.2)); t += 0.125
    add(Cue(fr(650), "topple_creak", "overloaded tower creaks", lambda: (G.creak(0.6, rr(), 50, 30, G.TIMBER, rough=0.35, scale=1.3), 0.0), -10, send=0.25))
    add(Cue(fr(680), "topple_air", "air rush as it topples (664 -> 680)", lambda: (G.whoosh(0.55, rr(), 0.53, 200, 1400, 0.9, 0.05, 0.2), 0.53), -9, send=0.15))
    add(Cue(fr(680), "crash", "the tower hits the ground: crack, boom, debris", lambda: (crash(rr()), 0.0), -2, send=0.2))
    # ---------------- banana pop, earthquake
    add(Cue(fr(827), "pop", "banana pops in", lambda: (G.bubbles(0.12, rr(), 6, 500, 1400) * 2.0, 0.0), -14, p=0.4))
    add(Cue(fr(929), "quake", "earthquake rumble: deep roar, rattling windows and tiles (929-990)", lambda: (rumble(fr(990 - 929) + 0.5, rr()), 0.0), -5, kind="event", send=0.1))
    for k, f0 in enumerate((933, 940, 946)):
        add(Cue(fr(f0), "tourist_gasp", "tourists: 'whoa!'", (lambda r=rr(), k=k: (G.whoa(r, [190, 240, 130][k], 0.5), 0.0)), -14, p=0.4 * (k - 1)))
    return C


def render(v_ref):
    C = cues()
    out, send = np.zeros((2, N)), np.zeros(N)
    for c in C:
        x, anchor = c.gen()
        x = np.asarray(x, float)
        x = pan(x, c.p) if x.ndim == 1 else x
        tgt = v_ref + c.applied
        cur = momentary_max(x) if c.kind == "event" else integrated(x)
        if np.isfinite(cur): x = x * dbg(tgt - cur)
        if c.lpf: x = lp(x, c.lpf, 1)
        place(out, x, c.t - anchor)
        if c.send > 0: G._place_mono(send, c.send * x.mean(0), c.t - anchor)
    out += 0.55 * convolve_st(send, make_ir(1.1, 77, pre=0.01, hf=1.6, early=[(0.09, 0.45, -0.5), (0.14, 0.3, 0.6)]))[:, :N]
    out = hp(out, 25, 2)
    e = ns(DUR - 0.12); out[:, e:] *= np.linspace(1, 0, N - e)[None, :] ** 2
    return out, C


if __name__ == "__main__":
    P = os.path.abspath(_a.project)
    x, sr = read_wav(os.path.join(P, "03_voice", "voice.wav")); assert sr == SR, sr
    vm = x[0] if x.shape[0] == 1 else x.mean(0)
    v = np.zeros(N); v[:min(N, len(vm))] = vm[:N]; v = st(v)
    s, C = render(integrated(v))
    out = os.path.join(P, "11_sfx", "stem_sfx.wav")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    write_wav(out, s)
    rep = ["# SFX cues", f"- {N / SR:.3f} s ({int(round(DUR * FPS))} frames), {len(C)} cues", ""]
    rep += [f"- {c.t:6.2f} s (f{c.t * FPS:5.0f})  {c.kind:5s} {c.name}: {c.desc}" for c in sorted(C, key=lambda c: c.t)]
    open(os.path.join(P, "11_sfx", "cues.md"), "w", encoding="utf-8").write("\n".join(rep) + "\n")
    print(json.dumps({"stage": "sfx", "output": out, "cues": len(C), "seconds": round(N / SR, 3)}))
