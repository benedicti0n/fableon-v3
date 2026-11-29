# Word timing: faster-whisper medium (the same aligner that produced Pisa's words.json) + DP mapping onto the
# exact script words. Writes 04_timing/words.json.
import difflib, json, os, re, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "audio", "lib"))
from dsp import read_wav, SR

PAD = 0.2
_MODEL = None
_STABLE = None

def _stable():
    global _STABLE
    if _STABLE is None:
        import stable_whisper
        _STABLE = stable_whisper.load_faster_whisper("medium", device="cpu", compute_type="int8")
    return _STABLE


def _aligned(audio, text):
    from scipy.signal import resample_poly
    r = _stable().align(resample_poly(np.asarray(audio, np.float32), 1, 3), text, language="hi")
    return [{"w": w.word.strip(), "s": float(w.start), "e": float(w.end)} for seg in r.segments for w in (seg.words or []) if w.word.strip()]


def _model():
    global _MODEL
    if _MODEL is None:
        from faster_whisper import WhisperModel
        _MODEL = WhisperModel("medium", device="cpu", compute_type="int8")
    return _MODEL


def _norm(s):
    s = re.sub(r"[^\w\u0900-\u097F]", "", s)
    return s.lower()


def _words(audio):
    from scipy.signal import resample_poly
    audio = resample_poly(np.asarray(audio, np.float32), 1, 3)  # 48 kHz -> 16 kHz
    segs, _ = _model().transcribe(audio, language="hi", word_timestamps=True, beam_size=5)
    out = []
    for s in segs:
        for w in (s.words or []):
            t = w.word.strip()
            if t:
                out.append({"w": t, "s": w.start, "e": w.end})
    return out


def _align(script_words, asr):
    A = [_norm(w) for w in script_words]
    B = [_norm(w["w"]) for w in asr]
    n, m = len(A), len(B)
    dp = [[0.0] * (m + 1) for _ in range(n + 1)]
    bt = [[None] * (m + 1) for _ in range(n + 1)]
    GAP = 0.7
    for i in range(1, n + 1): dp[i][0] = dp[i - 1][0] + GAP; bt[i][0] = "U"
    for j in range(1, m + 1): dp[0][j] = dp[0][j - 1] + GAP; bt[0][j] = "L"
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            sim = difflib.SequenceMatcher(None, A[i - 1], B[j - 1]).ratio()
            cand = [(dp[i - 1][j - 1] + (1 - sim), "D"), (dp[i - 1][j] + GAP, "U"), (dp[i][j - 1] + GAP, "L")]
            dp[i][j], bt[i][j] = min(cand)
    i, j, pairs = n, m, {}
    while i > 0 or j > 0:
        op = bt[i][j]
        if op == "D":
            sim = difflib.SequenceMatcher(None, A[i - 1], B[j - 1]).ratio()
            if sim >= 0.45: pairs[i - 1] = j - 1
            i -= 1; j -= 1
        elif op == "U": i -= 1
        else: j -= 1
    return pairs


def _line_times(script_words, asr, a, b):
    pairs = _align(script_words, asr)
    times = [None] * len(script_words)
    for i, j in pairs.items():
        times[i] = (max(a, min(b, asr[j]["s"] - PAD + a)), max(a, min(b, asr[j]["e"] - PAD + a)))
    # interpolate unmatched script words between matched neighbours by character length
    for i in range(len(times)):
        if times[i] is not None: continue
        left = next((k for k in range(i - 1, -1, -1) if times[k] is not None), None)
        right = next((k for k in range(i + 1, len(times)) if times[k] is not None), None)
        if left is not None and right is not None:
            t0, t1 = times[left][1], times[right][0]
            span = max(1, sum(len(script_words[k]) for k in range(left + 1, right)))
            off = sum(len(script_words[k]) for k in range(left + 1, i)) / span
            t = t0 + (t1 - t0) * off
            times[i] = (t, t + (t1 - t0) / span)
        elif left is not None:
            t = times[left][1] + 0.15
            times[i] = (t, t + 0.15)
        elif right is not None:
            t = max(a, times[right][0] - 0.15)
            times[i] = (t, t + 0.15)
        else:
            dur = (b - a) / max(1, len(script_words))
            times[i] = (a + i * dur, a + (i + 1) * dur)
    # monotonic clamp
    out = []
    prev = a
    for (s, e) in times:
        s = max(prev, s); e = max(s + 0.01, e); prev = s
        out.append((s, e))
    return out


def align_project(project):
    lines = json.load(open(os.path.join(project, "03_voice", "lines.json"), encoding="utf-8"))
    x, sr = read_wav(os.path.join(project, "03_voice", "voice.wav")); y = x[0] if x.shape[0] == 1 else x.mean(0)
    if sr != SR:
        raise SystemExit("voice.wav must be 48 kHz")
    words = []
    for line in lines:
        a, b = float(line["a"]), float(line["b"])
        seg = y[int(a * sr):int(b * sr)]
        pad = np.zeros(int(PAD * sr)); audio = np.concatenate([pad, seg, pad]).astype(np.float32)
        asr = _aligned(audio, line["text"])
        sw = line["text"].split()
        base = asr[0]["s"] if asr else 0.0
        shifted = [{"w": w["w"], "s": w["s"] - base, "e": w["e"] - base} for w in asr]
        times = _line_times(sw, shifted, a, b)
        for w, (s, e) in zip(sw, times):
            words.append({"line": line["i"], "w": w, "s": round(float(s), 3), "e": round(float(e), 3)})
    out = os.path.join(project, "04_timing", "words.json")
    json.dump(words, open(out, "w"), indent=1)
    return {"stage": "timing", "words": len(words), "output": out}


def calibrate(project):
    lines = json.load(open(os.path.join(project, "03_voice", "lines.json"), encoding="utf-8"))
    ref = json.load(open(os.path.join(project, "04_timing", "words.json"), encoding="utf-8"))
    x, sr = read_wav(os.path.join(project, "03_voice", "voice.wav")); y = x[0] if x.shape[0] == 1 else x.mean(0)
    errs, total = [], 0
    for line in lines:
        refw = [w for w in ref if w["line"] == line["i"]]
        if not refw: continue
        a, b = float(line["a"]), float(line["b"])
        seg = y[int(a * sr):int(b * sr)]
        pad = np.zeros(int(PAD * sr)); audio = np.concatenate([pad, seg, pad]).astype(np.float32)
        asr = _aligned(audio, line["text"])
        sw0 = line["text"].split()
        base = asr[0]["s"] if asr else 0.0
        shifted = [{"w": w["w"], "s": w["s"] - base, "e": w["e"] - base} for w in asr]
        times = _line_times(sw0, shifted, a, b)
        # match by order (script words vs reference words)
        sw = line["text"].split()
        for i, (s, _e) in enumerate(times):
            if i < len(refw): errs.append(abs(s - refw[i]["s"]) * 1000)
        total += len(sw)
    if not errs: return {"median_ms": None, "p95_ms": None, "words": 0}
    return {"median_ms": round(float(np.median(errs)), 1), "p95_ms": round(float(np.percentile(errs, 95)), 1), "words": len(errs)}
