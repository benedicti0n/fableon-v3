# Final mix of the Pisa short: voice (gain only) + original score (ducked -3 dB under speech, per-section level relative
# to the voice: the "+3 dB music" standard) + SFX stem (events -6 dB under the voice) + a tape-rewind effect on the
# "what if" rewind (frames 690-702: the crash played backwards, 2.25x fast). Master -15 LUFS, limiter -1.2 dBTP,
# exactly 1023 frames at 30 fps, 48 kHz stereo 24-bit. Writes mix.wav, stem_*.wav, cues.md.
import argparse, json, os, sys
_ap = argparse.ArgumentParser()
_ap.add_argument("--project", required=True)
_ap.add_argument("--lib", required=True)
_a = _ap.parse_args()
sys.path.insert(0, _a.lib)

import os, json, numpy as np
from scipy import ndimage
from dsp import SR, ns, dbg, read_wav, write_wav, integrated, true_peak, st, fades
from mixer import limiter, lufs, speech_spans
P = os.path.abspath(_a.project)
FPS = 30.0; fr = lambda f: f / FPS
DUR = 1023 / FPS; N = ns(DUR)
SECTIONS = [("hook", 0.0, fr(119), -9.5), ("build", fr(119), 9.0, -11.0), ("soil+lean", 9.0, fr(402), -11.0), ("war", fr(402), fr(457), -9.5),
            ("pause+soil", fr(457), fr(626), -12.0), ("whatif", fr(626), fr(703), -10.0), ("rebuild+banana", fr(703), fr(929), -10.5),
            ("quake", fr(929), 32.4, -10.0), ("ending", 32.4, DUR, -10.0)]
REW = (fr(690), fr(702)); REW_SRC = (fr(663), fr(690))


def duck_db(spans, depth=-3.0, pre=0.08, post=0.12, att=0.07, rel=0.45):
    ctrl = 1000; nc = int(DUR * ctrl) + 2; va = np.zeros(nc)
    for s, e in spans: va[max(0, int((s - pre) * ctrl)): int((e + post) * ctrl)] = 1.0
    ka, kr = 1 - np.exp(-1 / (att * ctrl)), 1 - np.exp(-1 / (rel * ctrl))
    env, e = np.zeros(nc), 0.0
    for i in range(nc): e += (va[i] - e) * (ka if va[i] > e else kr); env[i] = e
    return np.interp(np.arange(N) / SR, np.arange(nc) / ctrl, depth * env)


def section_curve(m, v):
    curve, gains, t = np.zeros(N), {}, np.arange(N) / SR
    for name, a, b, tgt in SECTIONS:
        Lm, Lv = integrated(m[:, ns(a):ns(b)]), integrated(v[:, ns(a):ns(b)])
        if not np.isfinite(Lv) or name == "ending": Lv = integrated(v)  # the final chord rings after the last word
        gains[name] = (Lv + tgt - Lm) if np.isfinite(Lm) else 0.0
        curve[(t >= a) & (t < b)] = gains[name]
    sm = ndimage.uniform_filter1d(curve, ns(0.4), mode="nearest")
    hard = np.zeros(N, bool)
    for tb in (fr(119), fr(626), fr(929)): hard[ns(tb - 0.2): ns(tb + 0.2)] = True
    return np.where(hard, curve, sm), gains


def rewind(x):
    """replace REW with the REW_SRC span played backwards, squeezed into the rewind window (tape-rewind squeal)"""
    a, b = ns(REW_SRC[0]), ns(REW_SRC[1]); seg = x[:, a:b][:, ::-1]
    n = ns(REW[1] - REW[0]); src = np.linspace(0, seg.shape[1] - 1, n)
    y = np.stack([np.interp(src, np.arange(seg.shape[1]), seg[c]) for c in range(2)])
    y = fades(y * 0.8, 0.02, 0.05)
    out = x.copy(); A = ns(REW[0]); w = ns(0.02)
    out[:, A:A + n] *= np.concatenate([np.linspace(1, 0, w), np.zeros(n - 2 * w), np.linspace(0, 1, w)])[None, :]
    out[:, A:A + n] += y
    return out


def main():
    words = json.load(open(os.path.join(P, "04_timing", "words.json"), encoding="utf-8"))
    x, sr = read_wav(os.path.join(P, "03_voice", "voice.wav")); assert sr == SR, sr
    vm = x[0] if x.shape[0] == 1 else x.mean(0)
    v = np.zeros(N); v[:min(N, len(vm))] = vm[:N]; v = st(v)
    m_raw, sr2 = read_wav(os.path.join(P, "10_score", "music_raw.wav")); assert sr2 == SR, sr2
    s, sr3 = read_wav(os.path.join(P, "11_sfx", "stem_sfx.wav")); assert sr3 == SR, sr3
    assert m_raw.shape[1] >= N and s.shape[1] >= N
    m_d = m_raw[:, :N] * dbg(duck_db(speech_spans(words)))[None, :]
    curve, gains = section_curve(m_d, v)
    m = rewind(m_d * dbg(curve)[None, :]); s = rewind(s[:, :N])
    mix0 = v + m + s
    G = -15.0 - lufs(mix0)
    for _ in range(6):
        y, g3 = limiter(mix0 * dbg(G)); L = lufs(y)
        if abs(L + 15.0) < 0.02: break
        G += -15.0 - L
    y = fades(y, 0.0, 0.03); assert y.shape == (2, N)
    outdir = os.path.join(P, "12_mix"); os.makedirs(outdir, exist_ok=True)
    for name, arr in (("mix", y), ("stem_voice", v * dbg(G)), ("stem_music", m * dbg(G)), ("stem_sfx", s * dbg(G))):
        write_wav(os.path.join(outdir, name + ".wav"), arr)
    lm, lv, lmu, ls = (float(x) for x in (lufs(y), lufs(v * dbg(G)), lufs(m * dbg(G)), lufs(s * dbg(G))))
    tp = float(true_peak(y))
    rep = {
        "seconds": float(round(N / SR, 3)), "frames": 1023, "fps": float(FPS), "master_gain_db": float(round(G, 2)),
        "lufs": float(round(lm, 2)), "true_peak_dbtp": float(round(tp, 2)),
        "lufs_voice": float(round(lv, 2)), "lufs_music": float(round(lmu, 2)), "lufs_sfx": float(round(ls, 2)),
        "sections_db": {k: float(round(g, 1)) for k, g in gains.items()},
        "ok": {"lufs": bool(abs(lm + 15.0) <= 0.1), "true_peak": bool(tp <= -1.0)},
    }
    open(os.path.join(outdir, "report.json"), "w", encoding="utf-8").write(json.dumps(rep, indent=2) + "\n")
    print(json.dumps(rep))

if __name__ == "__main__":
    main()
