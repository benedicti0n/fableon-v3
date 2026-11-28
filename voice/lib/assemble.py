# Trim each Sarvam line's silence, join with hand-set pauses -> voice.wav (48 kHz mono 16-bit) + lines.json (spans).
import wave, json, numpy as np, subprocess
LEAD, TAIL = 0.25, 1.30
GAPS = [0.45, 0.30, 0.35, 0.35, 0.30, 0.40]  # after line i: hook pause (white flash), ..., pause before the earthquake line
texts = open("lines.txt", encoding="utf-8").read().strip().split("\n")
sr = 48000; out = [np.zeros(int(LEAD * sr))]; spans = []; t = LEAD
for i in range(len(texts)):
    with wave.open(f"lines/{i}.wav") as w:
        assert w.getframerate() == sr; x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(float) / 32768
    e = np.sqrt(np.convolve(x ** 2, np.ones(480) / 480, "same")); idx = np.where(e > 0.01)[0]
    a, b = max(0, idx[0] - 480), min(len(x), idx[-1] + 1440)
    seg = x[a:b].copy(); n = 240; seg[:n] *= np.linspace(0, 1, n); seg[-n:] *= np.linspace(1, 0, n)
    spans.append({"i": i, "a": round(t, 3), "b": round(t + len(seg) / sr, 3), "trim": round(a / sr, 4), "text": texts[i]})
    out.append(seg); t += len(seg) / sr
    g = GAPS[i] if i < len(GAPS) else TAIL
    out.append(np.zeros(int(g * sr))); t += g
y = np.concatenate(out); y = y / np.max(np.abs(y)) * 0.89
with wave.open("voice.wav", "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes((y * 32767).astype(np.int16).tobytes())
json.dump(spans, open("lines.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(f"voice.wav {t:.3f}s = {t * 30:.1f} frames"); [print(s["i"], s["a"], s["b"], round(s["a"] * 30), round(s["b"] * 30)) for s in spans]
