#!/usr/bin/env python3
"""Audit a project's LLM usage log: must be DeepSeek-only with no fallbacks."""
import json, sys
from collections import Counter
from pathlib import Path
project = Path(sys.argv[1] if len(sys.argv) > 1 else "projects/ds60")
usage = project / "llm/usage.json"
rows = json.loads(usage.read_text()) if usage.exists() else []
providers = Counter(r.get("provider") for r in rows)
models = Counter(r.get("model") for r in rows)
fallbacks = Counter(r.get("fallback_from") for r in rows)
cost = sum(r.get("cost_usd", 0) for r in rows)
bad = [r for r in rows if r.get("provider") != "deepseek" or r.get("model") != "deepseek-flash" or r.get("fallback_from")]
print(f"calls {len(rows)}")
print("providers", dict(providers))
print("models", dict(models))
print("fallbacks", dict(fallbacks))
print(f"cost ${cost:.4f}")
if bad:
    print("FAIL: non-DeepSeek or fallback calls")
    for r in bad[:10]: print(r)
    sys.exit(1)
print("PASS: all calls deepseek / deepseek-flash, 0 fallbacks")
