# Phase 5 S4 calibration gate: median <=50 ms, p95 <=120 ms on Pisa.
import json, os, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from audio.runtime.timing import calibrate
r = calibrate(os.path.join(ROOT, "projects", "pisa"))
print(json.dumps(r))
if r.get("median_ms") is None or r["median_ms"] > 50 or r["p95_ms"] > 120:
    print("timing calibration FAILED")
    sys.exit(1)
print("timing calibration OK")
