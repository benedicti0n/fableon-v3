#!/usr/bin/env python3
"""Fail unless the named profile routes every task to a DeepSeek model with no fallbacks."""
import json, sys
from pathlib import Path

root = Path(__file__).resolve().parents[2]
profile = sys.argv[1] if len(sys.argv) > 1 else "deepseek-flash-1017"
cfg = json.loads((root / "config/models.json").read_text())
prof = json.loads((root / f"config/profiles/{profile}.json").read_text())
bad = []
for task, route in prof["routes"].items():
    model = route["model"]
    info = cfg["models"].get(model)
    if not info:
        bad.append(f"{task}: model {model} missing from config/models.json"); continue
    if info.get("provider") != "deepseek":
        bad.append(f"{task}: model {model} provider={info.get('provider')}")
    if route.get("fallbacks"):
        bad.append(f"{task}: fallbacks={route['fallbacks']}")
if bad:
    print("PROFILE NOT DEEPSEEK-ONLY")
    for b in bad: print(" -", b)
    sys.exit(1)
print(f"PROFILE {profile} OK: {len(prof['routes'])} tasks, all provider=deepseek, fallbacks=[]")
