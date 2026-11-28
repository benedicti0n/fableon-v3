#!/bin/bash
# End-to-end JSON-only plaza demo: S7 bundle/events, look approval, render, score, sfx, mix, QA.
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/.." && pwd)
cd "$ROOT"
source tools/env.sh
BIN=orchestrator/.build/debug/fablion
[ -x "$BIN" ] || (cd orchestrator && swift build >/dev/null)
"$BIN" run projects/plaza-demo --only S7 --no-doctor
"$BIN" approve projects/plaza-demo look
"$BIN" run projects/plaza-demo --from S9 --force S9 --force S10 --force S11 --force S12 --force S13 --no-doctor
[ -f projects/plaza-demo/final.mp4 ] || { echo "missing plaza final.mp4" >&2; exit 1; }
grep -q "black \[\]; unplanned white \[\]; frozen spans >=12f \[\]" projects/plaza-demo/13_qa/report.md || { echo "plaza QA not clean" >&2; exit 1; }
grep -q "POPS.*: \[\]" projects/plaza-demo/13_qa/report.md || { echo "plaza QA pops" >&2; exit 1; }
echo "plaza end-to-end OK"
