# Word timing: the exact Pisa method. faster-whisper medium int8 on each line, cut from a-trim to b,
# offset a-trim, clamped to [a,b]. Word text is Whisper's text; only the timings are used.
import json, os, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "audio", "lib"))
from dsp import read_wav, SR

_MODEL = None

def _model():
    global _MODEL
    if _MODEL is None:
        from faster_whisper import WhisperModel
        _MODEL = WhisperModel("medium", device="cpu", compute_type="int8")
    return _MODEL


def _words(audio):
    from scipy.signal import resample_poly
    audio = resample_poly(np.asarray(audio, np.float32), 1, 3)  # 48 kHz -> 16 kHz
    segs, _ = _model().transcribe(audio, language="hi", word_timestamps=True, beam_size=5)
    out = []
    for s in segs:
        for w in (s.words or []):
            t = w.word.strip()
            if t:
                out.append({"w": t, "s": float(w.start), "e": float(w.end)})
    return out


def _line_words(line, y, sr):
    a, b = float(line["a"]), float(line["b"])
    trim = float(line.get("trim", 0.0))
    start = max(0.0, a - trim)
    audio = y[int(start * sr):int(b * sr)].astype(np.float32)
    off = start
    out = []
    for w in _words(audio):
        out.append({"line": line["i"], "w": w["w"], "s": round(max(a, w["s"] + off), 3), "e": round(min(b, w["e"] + off), 3)})
    return out


def align_project(project):
    lines = json.load(open(os.path.join(project, "03_voice", "lines.json"), encoding="utf-8"))
    x, sr = read_wav(os.path.join(project, "03_voice", "voice.wav")); y = x[0] if x.shape[0] == 1 else x.mean(0)
    if sr != SR:
        raise SystemExit("voice.wav must be 48 kHz")
    words = []
    for line in lines:
        words += _line_words(line, y, sr)
    clock = json.load(open(os.path.join(project, "04_timing", "clock.json"), encoding="utf-8"))
    fps = int(clock["fps"])
    counts = {}
    for w in words:
        n = counts.get(w["line"], 0)
        counts[w["line"]] = n + 1
        w["id"] = f"L{w['line']}W{n}"
        w["s_frame"] = int(round(w["s"] * fps))
        w["e_frame"] = int(round(w["e"] * fps))
    out = os.path.join(project, "04_timing", "words.json")
    json.dump(words, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    return {"stage": "timing", "words": len(words), "output": out}


def calibrate(project):
    lines = json.load(open(os.path.join(project, "03_voice", "lines.json"), encoding="utf-8"))
    ref = json.load(open(os.path.join(project, "04_timing", "words.json"), encoding="utf-8"))
    x, sr = read_wav(os.path.join(project, "03_voice", "voice.wav")); y = x[0] if x.shape[0] == 1 else x.mean(0)
    errs, matched = [], 0
    for line in lines:
        refw = [w for w in ref if w["line"] == line["i"]]
        new = _line_words(line, y, sr)
        if len(new) != len(refw):
            print(f"line {line['i']}: {len(refw)} reference words vs {len(new)} aligned")
        for r, n in zip(refw, new):
            errs.append(abs(n["s"] - r["s"]) * 1000); matched += 1
    if not errs:
        return {"median_ms": None, "p95_ms": None, "words": 0}
    return {"median_ms": round(float(np.median(errs)), 1), "p95_ms": round(float(np.percentile(errs, 95)), 1), "words": matched}
