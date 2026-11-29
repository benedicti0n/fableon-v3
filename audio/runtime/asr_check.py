# Per-line ASR check: transcribe each synthesized line with faster-whisper and compare it to the script text.
import difflib, json, os, re, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "audio", "lib"))
from dsp import read_wav
from .timing import _words

NUM = {"0": "शून्य", "1": "एक", "2": "दो", "3": "तीन", "4": "चार", "5": "पाँच", "6": "छह", "7": "सात", "8": "आठ", "9": "नौ"}

def norm(s):
    s = re.sub(r"[,।.;:!?\-]", "", s)
    s = s.replace("\u093c", "").replace("\u0901", "").replace("\u0902", "")
    return re.sub(r"\s+", "", s)

def similarity(script, asr):
    a, b = norm(script), norm(asr)
    if not a or not b: return 0.0
    return difflib.SequenceMatcher(None, a, b).ratio()

def check(project):
    lines = json.load(open(os.path.join(project, "03_voice", "lines.json"), encoding="utf-8"))
    script = json.load(open(os.path.join(project, "02_script", "script.json"), encoding="utf-8"))
    x, sr = read_wav(os.path.join(project, "03_voice", "voice.wav")); y = x[0] if x.shape[0] == 1 else x.mean(0)
    out = []
    for line in lines:
        a, b, trim = float(line["a"]), float(line["b"]), float(line.get("trim", 0.0))
        audio = y[int(max(0, a - trim) * sr):int(b * sr)].astype(np.float32)
        text = " ".join(w["w"] for w in _words(audio)).strip()
        sim = similarity(script[line["i"]]["text"], text)
        out.append({"line": line["i"], "similarity": round(sim, 3), "text": text})
    path = os.path.join(project, "03_voice", "asr_check.json")
    json.dump(out, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    return {"stage": "asr_check", "lines": len(out), "min": min(o["similarity"] for o in out), "scores": [o["similarity"] for o in out]}
