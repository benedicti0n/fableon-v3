# Voice runtime: script.json -> Sarvam TTS per line -> assembled 03_voice/voice.wav, lines.json,
# tts_params.json and 04_timing/clock.json. No key is written anywhere.
import base64, io, json, os, sys, urllib.request, urllib.error
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "audio", "lib"))
from dsp import read_wav, write_wav, SR

PAUSES = {"Hook": 0.45, "Setting": 0.30, "Problem": 0.35, "Twist": 0.35, "Explanation": 0.30, "Consequence": 0.40, "Callback": 0.30}
LEAD, TAIL = 0.25, 1.30
TRIM_RMS, FADE_IN, FADE_OUT = 0.01, 0.010, 0.030


def _post(text, params, key):
    body = {"text": text, "target_language_code": params.get("language", "hi-IN"),
            "speaker": params.get("speaker", "aditya"), "model": params.get("model", "bulbul:v3"),
            "pace": params.get("pace", 1.12), "speech_sample_rate": 48000}
    req = urllib.request.Request("https://api.sarvam.ai/text-to-speech", data=json.dumps(body).encode(),
                                 headers={"Content-Type": "application/json", "api-subscription-key": key}, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            obj = json.load(r)
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"Sarvam HTTP {e.code}: {e.read()[:300]!r}")
    audio = obj.get("audios") or ([obj["audio"]] if "audio" in obj else [])
    if not audio:
        raise RuntimeError(f"Sarvam response has no audio: {list(obj)}")
    return base64.b64decode(audio[0])


def _load_mono(path):
    x, sr = read_wav(path)
    y = x[0] if x.shape[0] == 1 else x.mean(0)
    if sr != SR:
        from scipy.signal import resample_poly
        from math import gcd
        g = gcd(sr, SR)
        y = resample_poly(y, SR // g, sr // g)
    return y


def _trim(y):
    """drop leading/trailing silence below RMS 0.01 (20 ms windows), keep 10 ms / 30 ms."""
    n = len(y); w = max(1, int(0.02 * SR))
    start, end = 0, n
    while start < n and np.sqrt(np.mean(y[start:start + w] ** 2) + 1e-12) < TRIM_RMS:
        start += w
    while end > start and np.sqrt(np.mean(y[max(start, end - w):end] ** 2) + 1e-12) < TRIM_RMS:
        end -= w
    y = y[start:end]
    fi, fo = min(len(y), int(FADE_IN * SR)), min(len(y), int(FADE_OUT * SR))
    if fi: y[:fi] *= np.linspace(0, 1, fi)
    if fo: y[-fo:] *= np.linspace(1, 0, fo)
    return y, start / SR


def synthesize(project):
    meta = json.load(open(os.path.join(project, "project.json"), encoding="utf-8"))
    script = json.load(open(os.path.join(project, "02_script", "script.json"), encoding="utf-8"))
    voice = meta.get("voice", {})
    params = {"provider": voice.get("provider", "sarvam"), "model": voice.get("model", "bulbul:v3"),
              "speaker": voice.get("speaker", "aditya"), "pace": voice.get("pace", 1.12),
              "language": "hi-IN", "sample_rate": 48000}
    key = os.environ.get("FABLION_SARVAM_KEY")
    if not key:
        raise SystemExit("FABLION_SARVAM_KEY is not set")
    target = float(meta.get("target_seconds", 34.1))
    linedir = os.path.join(project, "03_voice", "lines")
    os.makedirs(linedir, exist_ok=True)
    for attempt in range(2):
        total = LEAD
        placed = []
        for i, line in enumerate(script):
            raw = _post(line["text"], params, key)
            path = os.path.join(linedir, f"{i}.wav")
            open(path, "wb").write(raw)
            y, trim = _trim(_load_mono(path))
            a = total
            b = a + len(y) / SR
            placed.append((i, a, b, trim, y))
            total = b + PAUSES.get(line.get("beat", ""), 0.35)
        total = placed[-1][2] + TAIL
        if attempt == 0 and abs(total - target) / target > 0.08:
            new_pace = float(params["pace"]) * total / target
            if new_pace > 1.25:
                raise SystemExit(f"script too long: {total:.2f}s at pace {params['pace']}; would need pace {new_pace:.2f} (max 1.25). Tighten the script.")
            params["pace"] = round(max(0.5, new_pace), 3)
            print(f"pace adjusted to {params['pace']} (total {total:.2f}s vs target {target:.2f}s)")
            continue
        break
    # assemble
    n = int(round(total * SR))
    out = np.zeros(n)
    lines = []
    for i, a, b, trim, y in placed:
        A = int(round(a * SR)); B = min(n, A + len(y))
        out[A:B] += y[:B - A]
        lines.append({"i": i, "a": round(a, 4), "b": round(b, 4), "trim": round(trim, 4), "text": script[i]["text"]})
    total = n / SR
    frames = int(np.ceil(total * 30))
    clock = {"fps": 30, "total": frames, "voice_seconds": round(total, 3)}
    os.makedirs(os.path.join(project, "04_timing"), exist_ok=True)
    import wave
    with wave.open(os.path.join(project, "03_voice", "voice.wav"), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(np.clip(np.round(out * 32767.0), -32768, 32767).astype("<i2").tobytes())
    json.dump(lines, open(os.path.join(project, "03_voice", "lines.json"), "w"), indent=1)
    open(os.path.join(project, "03_voice", "lines.txt"), "w", encoding="utf-8").write("\n".join(l["text"] for l in script) + "\n")
    json.dump(params, open(os.path.join(project, "03_voice", "tts_params.json"), "w"), indent=2)
    json.dump(clock, open(os.path.join(project, "04_timing", "clock.json"), "w"), indent=2)
    return {"stage": "voice", "seconds": round(total, 3), "frames": frames, "lines": len(lines), "pace": params["pace"]}
