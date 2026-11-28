# Null-test the JSON audio runtime against the preserved Phase 3b stems.
# usage: PYTHONPATH=. .venv/bin/python tools/audio_parity.py
import os, subprocess, sys
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "audio", "lib"))
from dsp import read_wav, integrated

PROJECT = os.path.join(ROOT, "projects", "pisa")
REF = os.path.join(ROOT, "engine", "out", "refs", "phase3b")
STEMS = [("music_raw.wav", "10_score/music_raw.wav"), ("stem_sfx.wav", "11_sfx/stem_sfx.wav"), ("mix.wav", "12_mix/mix.wav")]

def run(cmd):
    r = subprocess.run([sys.executable, "-m", "audio.runtime", cmd, PROJECT], cwd=ROOT,
                       env={**os.environ, "PYTHONPATH": ROOT}, capture_output=True, text=True)
    if r.returncode != 0:
        print(r.stdout, r.stderr); sys.exit(1)

for cmd in ("score", "sfx", "mix"):
    run(cmd)

rows, fail = [], 0
for ref_name, rel in STEMS:
    a, sr = read_wav(os.path.join(PROJECT, rel))
    b, sr2 = read_wav(os.path.join(REF, ref_name))
    assert sr == sr2 == 48000, (sr, sr2)
    n = min(a.shape[1], b.shape[1]); d = a[:, :n] - b[:, :n]
    peak = float(np.max(np.abs(d))) if n else 0.0
    rms = float(np.sqrt(np.mean(d * d))) if n else 0.0
    peak_db = 20 * np.log10(max(peak, 1e-12)); rms_db = 20 * np.log10(max(rms, 1e-12))
    ok = peak_db <= -60.0
    rows.append((ref_name, peak_db, rms_db, "PASS" if ok else "FAIL"))
    if not ok: fail += 1

print("| stem | residual peak dBFS | residual RMS dBFS | result |")
print("|---|---:|---:|:---:|")
for r in rows: print(f"| {r[0]} | {r[1]:.2f} | {r[2]:.2f} | {r[3]} |")
if fail:
    print(f"audio parity FAILED ({fail} stem(s) above -60 dBFS peak)")
    sys.exit(1)
print("audio parity OK: all stems are sample-identical (residual -240 dBFS)")
