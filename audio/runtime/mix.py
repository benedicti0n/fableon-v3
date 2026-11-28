# Mix runtime: mix.json + voice + stems -> 12_mix/{mix.wav, stems, report.json}. Parameters live in mix.json;
# the automation functions are the same as the reference mixer.
import json, os, sys
import numpy as np
from scipy import ndimage

LIB = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "audio", "lib")
sys.path.insert(0, LIB)
from dsp import SR, ns, dbg, read_wav, write_wav, integrated, true_peak, st, fades
from mixer import limiter, lufs, speech_spans


def duck_db(spans, DUR, depth=-3.0, pre=0.08, post=0.12, att=0.07, rel=0.45):
    ctrl = 1000
    nc = int(DUR * ctrl) + 2
    va = np.zeros(nc)
    for s, e in spans:
        va[max(0, int((s - pre) * ctrl)): int((e + post) * ctrl)] = 1.0
    ka, kr = 1 - np.exp(-1 / (att * ctrl)), 1 - np.exp(-1 / (rel * ctrl))
    env, e = np.zeros(nc), 0.0
    for i in range(nc): e += (va[i] - e) * (ka if va[i] > e else kr); env[i] = e
    return np.interp(np.arange(ns(DUR)) / SR, np.arange(nc) / ctrl, depth * env)


def section_curve(m, v, sections, N, fps, no_voice=False):
    curve, gains, t = np.zeros(N), {}, np.arange(N) / SR
    for sec in sections:
        name, a, b, tgt = sec["name"], sec["from"], sec["to"], sec["music_rel_voice_lu"]
        Lm = integrated(m[:, ns(a):ns(b)])
        Lv = 0.0 if no_voice else integrated(v[:, ns(a):ns(b)])
        if not no_voice and (not np.isfinite(Lv) or name == "ending"): Lv = integrated(v)
        gains[name] = (Lv + tgt - Lm) if np.isfinite(Lm) else 0.0
        curve[(t >= a) & (t < b)] = gains[name]
    sm = ndimage.uniform_filter1d(curve, ns(0.4), mode="nearest")
    hard = np.zeros(N, bool)
    for tb in (119, 626, 929):
        hard[ns(tb / fps - 0.2): ns(tb / fps + 0.2)] = True
    return np.where(hard, curve, sm), gains


def rewind(x, N, eff):
    a, b = ns(eff["src"]["from"]), ns(eff["src"]["to"]); seg = x[:, a:b][:, ::-1]
    A, B = ns(eff["dst"]["from"]), ns(eff["dst"]["to"]); n = B - A
    src = np.linspace(0, seg.shape[1] - 1, n)
    y = np.stack([np.interp(src, np.arange(seg.shape[1]), seg[c]) for c in range(2)])
    y = fades(y * eff.get("gain", 0.8), 0.02, 0.05)
    out = x.copy(); w = ns(0.02)
    out[:, A:A + n] *= np.concatenate([np.linspace(1, 0, w), np.zeros(n - 2 * w), np.linspace(0, 1, w)])[None, :]
    out[:, A:A + n] += y
    return out


def main(project):
    clock = json.load(open(os.path.join(project, "04_timing", "clock.json"), encoding="utf-8"))
    fps = float(clock["fps"]); DUR = float(clock["total"]) / fps; N = ns(DUR)
    doc = json.load(open(os.path.join(project, "12_mix", "mix.json"), encoding="utf-8"))
    words_path = os.path.join(project, "04_timing", "words.json")
    words = json.load(open(words_path, encoding="utf-8")) if os.path.exists(words_path) else []
    voice_path = os.path.join(project, "03_voice", "voice.wav")
    no_voice = doc.get("voice", True) is None or not os.path.exists(voice_path)
    if no_voice:
        v = np.zeros(N)
    else:
        x, sr = read_wav(voice_path); assert sr == SR, sr
        vm = x[0] if x.shape[0] == 1 else x.mean(0)
        v = np.zeros(N); v[:min(N, len(vm))] = vm[:N]; v = st(v)
    m_raw, sr2 = read_wav(os.path.join(project, "10_score", "music_raw.wav")); assert sr2 == SR, sr2
    s, sr3 = read_wav(os.path.join(project, "11_sfx", "stem_sfx.wav")); assert sr3 == SR, sr3
    assert m_raw.shape[1] >= N and s.shape[1] >= N
    d = doc.get("duck", {})
    duck = dbg(duck_db(speech_spans(words), DUR, d.get("depth_db", -3), d.get("pre", .08), d.get("post", .12), d.get("att", .07), d.get("rel", .45))) if words else np.ones(N)
    m_d = m_raw[:, :N] * duck[None, :]
    curve, gains = section_curve(m_d, v, doc["sections"], N, fps, no_voice)
    for eff in doc.get("effects", []):
        if eff["type"] == "rewind":
            m_d = rewind(m_d * dbg(curve)[None, :], N, eff)
            s = rewind(s[:, :N], N, eff)
    mix0 = v + m_d + s
    G = doc.get("targets", {}).get("lufs", -15.0) - lufs(mix0)
    for _ in range(6):
        y, g3 = limiter(mix0 * dbg(G)); L = lufs(y)
        if abs(L - doc.get("targets", {}).get("lufs", -15.0)) < 0.02: break
        G += doc.get("targets", {}).get("lufs", -15.0) - L
    y = fades(y, 0.0, doc.get("fade_out_s", 0.03)); assert y.shape == (2, N)
    outdir = os.path.join(project, "12_mix"); os.makedirs(outdir, exist_ok=True)
    for name, arr in (("mix", y), ("stem_voice", v * dbg(G)), ("stem_music", m_d * dbg(G)), ("stem_sfx", s * dbg(G))):
        write_wav(os.path.join(outdir, name + ".wav"), arr)
    lmu, ls = (float(x) for x in (lufs(m_d * dbg(G)), lufs(s * dbg(G))))
    lv = None if no_voice else float(lufs(v * dbg(G)))
    lm = float(lufs(y))
    tp = float(true_peak(y))
    rep = {
        "seconds": float(round(N / SR, 3)), "frames": int(clock["total"]), "fps": float(fps), "master_gain_db": float(round(G, 2)),
        "lufs": float(round(lm, 2)), "true_peak_dbtp": float(round(tp, 2)),
        "lufs_voice": None if lv is None else float(round(lv, 2)), "lufs_music": float(round(lmu, 2)), "lufs_sfx": float(round(ls, 2)),
        "sections_db": {k: float(round(g, 1)) for k, g in gains.items()},
        "ok": {"lufs": bool(abs(lm - doc.get("targets", {}).get("lufs", -15.0)) <= 0.1),
               "true_peak": bool(tp <= doc.get("targets", {}).get("tp_db", -1.2) + 0.2)},
    }
    open(os.path.join(outdir, "report.json"), "w", encoding="utf-8").write(json.dumps(rep, indent=2) + "\n")
    return rep
