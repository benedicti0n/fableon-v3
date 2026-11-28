# Original comedic score for the Pisa short (Bb major, 120 bpm: beats on t = k * 0.5 s, so the soldiers' footfalls in
# the war shot land on the beat). Built with the template's synthesized band (music.py helpers + instruments.py):
# mandolin tremolo (fast plucks), glockenspiel, pizzicato, tuba oom-pah, horns, snare, timpani, pad, vibes, music box.
# Every section follows the picture (frames at 30 fps from story.ts): hook tutti -> flash button (119) | construction
# groove | "uh-oh" on the soft soil (295) | groove -> falling slide on the lean (370-396) | war march, timpani on
# "जंगों" (427) | 100 years: pad + music box | drips + star twinkles (603) | "what if": rising runs, falling slide,
# silence for the crash (680) | theme returns for the rebuild | "ding" on the banana (827) | quake tremolo (929) |
# final cadence after the last word.
import argparse, json, os, sys
_ap = argparse.ArgumentParser()
_ap.add_argument("--project", required=True)
_ap.add_argument("--lib", required=True)
_a = _ap.parse_args()
sys.path.insert(0, _a.lib)

import numpy as np
import music as M
import instruments as I
from dsp import ns, SR

F, Q, CH = I.m2f, 0.5, M.CH
fr = lambda f: f / 30.0
FLASH, FLASH2 = fr(119), fr(626)
DUR = 1023 / 30.0
N = ns(DUR)

# our theme (Bb major): (bar, beat, length in quarters, midi)
THEME = [
    (1, 0, .5, 70), (1, .5, .5, 74), (1, 1, 1, 77), (1, 2, .5, 75), (1, 2.5, .5, 74), (1, 3, 1, 72),
    (2, 0, .5, 74), (2, .5, .5, 77), (2, 1, 1.5, 82), (2, 2.5, .5, 81), (2, 3, 1, 82),
    (3, 0, 1, 79), (3, 1, .5, 77), (3, 1.5, .5, 75), (3, 2, 1, 74), (3, 3, 1, 72),
    (4, 0, 1, 70), (4, 1, .5, 74), (4, 1.5, .5, 72), (4, 2, 2, 70),
]
CHORDS = {1: ["Bb", "Bb", "F7", "F7"], 2: ["Bb", "Bb", "Eb", "Bb"], 3: ["Gm", "Gm", "Cm", "F7"], 4: ["Bb", "F7", "Bb", "Bb"]}


def notes(t_bar1, bars, transpose=0):
    return [(t_bar1 + (b - min(bars)) * 4 * Q + beat * Q, d * Q, m + transpose) for (b, beat, d, m) in THEME if b in bars]


def mandolin(b, ns_, vel=0.42, p=0.2, rate=13.0):
    """tremolo: each melody note re-plucked `rate` times a second for its length"""
    for (t, d, m) in ns_:
        k, tt_ = 0, t
        while tt_ < t + d * 0.92:
            b.add("pluck", I.pluck(F(m), vel * (1.0 if k == 0 else 0.62) * M.R.uniform(0.9, 1.05), M._r(), dur=0.28, bright=0.75), tt_, p)
            tt_ += 1.0 / rate; k += 1


def pizz_bar(b, t_bar, chords, vel=0.5):
    for beat in range(4):
        c = CH[chords[beat]]
        b.add("pluck", I.pluck(F(c["oom"][beat % 2] + 12), vel, M._r(), dur=0.6, bright=0.4), t_bar + beat * Q, -0.15)
        if beat % 2:
            for k, m in enumerate(c["hi"][:2]):
                b.add("pluck", I.pluck(F(m), vel * 0.55, M._r(), dur=0.35, bright=0.6), t_bar + beat * Q + 0.004 * k, 0.25)


def build():
    b = M.Band()
    for name, send in [("pluck", 0.18), ("glock", 0.22), ("tuba", 0.10), ("pah", 0.18), ("snare", 0.13), ("cymbal", 0.16), ("stab", 0.16),
                       ("timpani", 0.18), ("pad", 0.25), ("vibes", 0.26), ("musicbox", 0.26), ("triangle", 0.25), ("brush", 0.12)]:
        b.track(name, send)
    # ================= HOOK 0 - 3.97: tutti theme bars 1-2, cut by the white flash, button stab on it
    h = notes(0.0, [1, 2])
    mandolin(b, h, 0.5)
    M.melody(b, "glock", h, 0.42, 12, "glock", -0.35)
    for bar in (1, 2):
        M.oompah(b, (bar - 1) * 2.0, CHORDS[bar], 0.62, True, 0.38)
        M.snare_bar(b, (bar - 1) * 2.0, "light", 0.4, steps=range(16) if bar == 1 else range(12))
    b.add("cymbal", I.cymbal(0.4, M._r()), 0.0, 0.0)
    cut = np.ones(len(b.tr["pluck"][0])); a, z = ns(FLASH - 0.03), ns(FLASH + 0.015)
    cut[a:z] = np.linspace(1, 0, z - a); cut[z:] = 0
    for k in b.tr: b.tr[k] *= cut[None, :]
    for m in [46, 53, 58, 62, 65]:
        b.add("stab", I.brass(F(m), 0.2, 0.8, M._r(), "stab", scoop=-15), FLASH, (m - 56) / 20)
    b.add("cymbal", I.cymbal(0.4, M._r(), dur=1.2), FLASH, 0.0)
    b.add("glock", I.glock(F(94), 0.6, M._r()), FLASH, -0.35)
    # ================= CONSTRUCTION 4.5 - 9.0: light pizzicato groove + glock theme (bars at 5 and 7)
    for bar_t, bars in ((5.0, [1, 2]), (7.0, [3, 4])):
        nn = notes(bar_t, bars)
        M.melody(b, "glock", nn, 0.34, 12, "glock", -0.3)
        for k, bt in enumerate((bar_t, bar_t + 2.0)): pizz_bar(b, bt, CHORDS[bars[k]], 0.5)
        for k in range(8): b.add("brush", I.brush(0.4 if k % 2 else 0.25, M._r(), dur=0.3), bar_t + k * Q, 0.1)
    # ================= SOFT SOIL: the band stops; tuba "uh-oh" on "नरम" (295 f = 9.83 s)
    for t, m in ((9.80, 46), (10.12, 45)):
        b.add("tuba", I.brass(F(m - 12), 0.3 if m == 46 else 0.55, 0.75, M._r(), "tuba", scoop=-25, fall=-1.0 if m == 45 else 0.0), t, -0.1)
    # ================= LEAN: the groove comes back on the bar at 11.0, then slides down with the lean
    pizz_bar(b, 11.0, CHORDS[1], 0.45)
    M.melody(b, "glock", notes(11.0, [1])[:4], 0.3, 12, "glock", -0.3)
    for k, m in enumerate([94, 92, 90, 89, 87, 85, 84, 82, 80, 77]):   # falling slide from the lean onset (370 f)
        b.add("glock", I.glock(F(m), 0.45 - 0.02 * k, M._r(), dur=0.6), fr(370) + k * 0.055, -0.3)
    b.add("tuba", I.brass(F(34), 0.8, 0.7, M._r(), "tuba", scoop=-10, fall=-3.0), fr(372), -0.1)
    b.add("cymbal", I.cymbal(0.35, M._r(), dur=0.45), fr(396), 0.0)                 # choked settle
    # ================= WAR 13.5 - 15.23: minor march, timpani on "जंगों" (427 f)
    M.snare_bar(b, 13.5, "march", 0.55)  # one 2 s bar of march snare from "तभी" (405 f)
    for t, ms in ((13.5, [43, 50, 55]), (14.0, [43, 50, 55]), (14.5, [38, 45, 50]), (15.0, [43, 50, 55])):
        for k, m in enumerate(ms): b.add("pah", I.brass(F(m + 12), 0.22, 0.55, M._r(), "horn", scoop=-10), t + 0.004 * k, 0.3 - 0.15 * k)
        b.add("tuba", I.brass(F(ms[0]), 0.3, 0.7, M._r(), "tuba"), t, -0.1)
    b.add("timpani", I.timpani(F(43), 0.85, M._r()), fr(427), -0.1)
    b.add("timpani", I.timpani(F(38), 0.7, M._r()), fr(427) + 0.25, -0.1)
    M.roll(b, 14.6, 15.2, 0.2, 0.5)
    # ================= 100 YEARS 15.25 - 18.2: warm pad + slow music box (time passing), dissolve to golden at 16.8
    b.add("pad", I.pad([F(m) for m in (46, 58, 62, 65)], 3.0, 0.45, M._r(), att=0.5, rel=0.8), 15.25, 0.0)
    b.add("pad", I.pad([F(m) for m in (51, 58, 63, 67)], 3.4, 0.4, M._r(), att=0.8, rel=1.0), 17.2, 0.0)
    for k, m in enumerate([82, 77, 79, 74, 77, 70]):
        b.add("musicbox", I.musicbox(F(m + 12), 0.5, M._r()), 15.5 + k * 0.5, 0.2)
    # ================= SOIL 18.2 - 20.87: drips (water squeezed out), star twinkles after the hammer bounce (603 f)
    for t in (fr(553), fr(567), fr(579)):
        b.add("pluck", I.pluck(F(89), 0.4, M._r(), dur=0.3, bright=0.9), t, 0.3)
    for k, m in enumerate([94, 98, 101, 98, 94, 98]):
        b.add("glock", I.glock(F(m), 0.28, M._r(), dur=0.8), fr(606) + k * 0.11, -0.2)
    # ================= WHAT IF 20.87 - 23.0: flash button, rising runs while the floors stack, falling slide, silence
    b.add("stab", I.brass(F(58), 0.15, 0.5, M._r(), "stab"), FLASH2, 0.0)
    scale = [58, 60, 62, 63, 65, 67, 69, 70, 72, 74, 75, 77, 79, 81, 82, 84]
    t = fr(632); k = 0
    while t < fr(662):
        b.add("pluck", I.pluck(F(scale[k % 16] + 12 * (k // 16)), 0.42, M._r(), dur=0.25, bright=0.8), t, 0.15 * ((k % 2) * 2 - 1))
        t += 0.0625; k += 1
    b.add("tuba", I.brass(F(34), 1.0, 0.6, M._r(), "tuba"), fr(632), -0.1)
    for k, m in enumerate([96, 93, 91, 88, 86, 84, 81, 79, 76, 74, 72, 69]):   # topple slide (664 -> 680)
        b.add("glock", I.glock(F(m), 0.4, M._r(), dur=0.5), fr(664) + k * 0.045, 0.2)
    b.add("timpani", I.timpani(F(34), 1.0, M._r()), fr(680), 0.0)
    # ================= REBUILD 23.5 - 26.4: theme returns, building (pickup on 23.5, bars at 24 and 26)
    for bar_t, bars in ((24.0, [1, 2]), (28.0, [3, 4])):
        nn = notes(bar_t, bars)
        mandolin(b, nn, 0.44)
        M.melody(b, "glock", nn, 0.36, 12, "glock", -0.35)
        for k, bt in enumerate((bar_t, bar_t + 2.0)):
            M.oompah(b, bt, CHORDS[bars[k]], 0.55, True, 0.34)
            M.snare_bar(b, bt, "light", 0.36)
    for k, m in enumerate([65, 67, 69]): b.add("pluck", I.pluck(F(m), 0.45, M._r(), dur=0.3, bright=0.7), 23.5 + k * 0.166, 0.1)
    b.add("cymbal", I.cymbal(0.3, M._r()), 24.0, 0.0)
    # bar 26-28: vamp under "इसलिए मीनार", banana "ding" on "केले" (827 f) and a little up-slide
    pizz_bar(b, 26.0, CHORDS[1], 0.45)
    M.oompah(b, 26.0, CHORDS[2], 0.5, True, 0.3)
    b.add("glock", I.glock(F(101), 0.7, M._r()), fr(827), 0.3)
    b.add("triangle", I.triangle(0.5, M._r()), fr(827), 0.35)
    for k, m in enumerate([77, 82, 86, 89]): b.add("musicbox", I.musicbox(F(m + 12), 0.45, M._r()), fr(827) + 0.08 + k * 0.07, 0.3)
    # ================= QUAKE from 929 f: the band stops, timpani rumble + tremolo on a diminished chord
    stop = np.ones(len(b.tr["pluck"][0])); a = ns(fr(929)); stop[a:a + ns(0.05)] = np.linspace(1, 0, ns(0.05)); stop[a + ns(0.05):] = 0
    for k in b.tr: b.tr[k] *= stop[None, :]
    for tt_, v in I.snare_roll(fr(929), fr(985), 0.25, 0.6, M._r(), rate=16.0):
        b.add("timpani", I.timpani(F(34 if int(tt_ * 16) % 2 else 35), v * 0.7, M._r(), dur=0.8), tt_, 0.0)
    trem = [(fr(929) + 0.1, 1.7, m) for m in (64, 67, 70, 73)]
    for (t0, d, m) in trem: mandolin(b, [(t0, d, m)], 0.25, 0.1 * (m - 68) / 5, rate=16.0)
    # ================= ENDING: relief cadence F7 -> Bb, final chord at 33.0 after "बचाती है" (968-984 f)
    for k, m in enumerate([53, 57, 60, 63]): b.add("pah", I.brass(F(m), 0.3, 0.45, M._r(), "horn"), 32.5 + 0.004 * k, 0.3 - 0.12 * k)
    b.add("tuba", I.brass(F(41), 0.4, 0.6, M._r(), "tuba"), 32.5, -0.1)
    for m in [46, 53, 58, 62, 65, 70]: b.add("stab", I.brass(F(m), 0.6, 0.6, M._r(), "stab", scoop=-10), 33.0, (m - 56) / 22)
    mandolin(b, [(33.0, 1.0, m) for m in (70, 74, 77)], 0.3, 0.0, rate=14.0)
    b.add("glock", I.glock(F(94), 0.5, M._r()), 33.0, -0.3)
    b.add("cymbal", I.cymbal(0.35, M._r(), dur=1.5), 33.0, 0.0)
    return b


def render():
    out, _ = M.render(build(), ref=-20.0)
    out = out[:, :N]
    e = ns(DUR - 0.25); out[:, e:] *= np.linspace(1, 0, N - e)[None, :] ** 1.5
    return out


if __name__ == "__main__":
    from dsp import write_wav, integrated
    y = render()
    out = os.path.join(os.path.abspath(_a.project), "10_score", "music_raw.wav")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    write_wav(out, y)
    print(json.dumps({"stage": "score", "output": out, "seconds": round(y.shape[1] / SR, 3), "lufs": round(integrated(y), 2)}))
