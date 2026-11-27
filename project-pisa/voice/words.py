# Word timings: Whisper per line file (lines/pratham_i.wav), shifted onto the voice.wav timeline via lines.json.
import json, subprocess, numpy as np
from faster_whisper import WhisperModel
def load(p):
    return np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], capture_output=True).stdout, np.float32)
m = WhisperModel("medium", device="cpu", compute_type="int8", download_root="models/whisper")
spans = json.load(open("lines.json", encoding="utf-8")); out = []
for sp in spans:
    segs, _ = m.transcribe(load(f"lines/{sp["i"]}.wav"), language="hi", word_timestamps=True, beam_size=5)
    off = sp["a"] - sp["trim"]
    for s in segs:
        for w in s.words:
            out.append({"line": sp["i"], "w": w.word.strip(), "s": round(max(sp["a"], w.start + off), 3), "e": round(min(sp["b"], w.end + off), 3)})
json.dump(out, open("words.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0)
for w in out: print(f'{w["line"]} {w["s"]:6.2f} {w["e"]:6.2f} {w["w"]}')
