#!/bin/bash
# Fablion V3 environment doctor. Prints a report and exits non-zero if a check fails.
# Writes the same report to reports/doctor.txt (relative to the repo root).
set -u
cd "$(dirname "$0")/.." || exit 2
# Node 22 + the repo venv first; fails fast with an actionable message if either is missing.
source tools/env.sh
mkdir -p reports
OUT=reports/doctor.txt
: > "$OUT"
FAIL=0

say() { printf '%s\n' "$*" | tee -a "$OUT"; }
pass() { say "PASS  $*"; }
warn() { say "WARN  $*"; }
fail() { say "FAIL  $*"; FAIL=1; }
have() { command -v "$1" >/dev/null 2>&1; }

say "Fablion V3 doctor"
say "date: $(date '+%Y-%m-%d %H:%M:%S %Z')"
say ""

# macOS
if have sw_vers; then
  say "macOS: $(sw_vers -productName) $(sw_vers -productVersion) ($(sw_vers -buildVersion))"
else
  fail "sw_vers not found (not macOS?)"
fi

# Architecture
ARCH=$(uname -m)
if [ "$ARCH" = "arm64" ]; then pass "arch: arm64"; else fail "arch: $ARCH (must be arm64)"; fi

# RAM
MEM_BYTES=$(sysctl -n hw.memsize 2>/dev/null || echo 0)
MEM_GB=$(awk -v b="$MEM_BYTES" 'BEGIN { printf "%.1f", b/1073741824 }')
say "RAM: ${MEM_GB} GB ($(sysctl -n hw.model 2>/dev/null || echo unknown))"
if [ "$MEM_BYTES" -lt 8589934592 ]; then warn "RAM below 8 GB; rendering may be slow"; fi

# Free disk on the data volume
FREE_KB=$(df -k /System/Volumes/Data 2>/dev/null | awk 'NR==2 {print $4}')
FREE_GB=$(awk -v k="$FREE_KB" 'BEGIN { printf "%.1f", k/1048576 }')
say "free disk: ${FREE_GB} GB"
if [ "$FREE_KB" -lt 5242880 ]; then fail "free disk below 5 GB"; elif [ "$FREE_KB" -lt 15728640 ]; then warn "free disk below 15 GB"; fi

# Node / npm (Node 22 is put first on PATH by tools/env.sh)
if [ -x "$NODE" ]; then
  NODE_V=$("$NODE" -v); NODE_MAJ=$("$NODE" -p 'process.versions.node.split(".")[0]')
  say "node: $NODE_V ($NODE)"
  if [ "$NODE_MAJ" -eq 22 ]; then pass "node is 22.x"; else fail "node major $NODE_MAJ (Node 22 required)"; fi
else
  fail "Node 22 not found (brew install node@22)"
fi
if have npm; then say "npm: $(npm -v)"; else fail "npm not found"; fi

# Swift + Xcode Command Line Tools (orchestrator)
if have swift; then
  say "swift: $(swift --version 2>&1 | head -1)"
  if xcode-select -p >/dev/null 2>&1; then pass "Xcode CLT: $(xcode-select -p)"; else fail "Xcode CLT not selected"; fi
else
  fail "swift not found (install Xcode Command Line Tools)"
fi

# ffmpeg (arm64 build)
if have ffmpeg; then
  FF_V=$(ffmpeg -version 2>/dev/null | head -1)
  say "ffmpeg: $FF_V"
  if file "$(command -v ffmpeg)" | grep -q arm64; then pass "ffmpeg is an arm64 build"; else fail "ffmpeg is not an arm64 build"; fi
else
  fail "ffmpeg not found (install via Homebrew)"
fi

# Python + libraries from the repo venv
if [ -x "$PY" ]; then
  say "python: $("$PY" --version 2>&1) ($PY)"
  PY_LIBS=$("$PY" - <<'PY' 2>&1
import sys
import numpy, scipy, PIL
print(f"PASS  libs: numpy {numpy.__version__}, scipy {scipy.__version__}, pillow {PIL.__version__}")
PY
)
  say "$PY_LIBS"
  case "$PY_LIBS" in
    PASS*) : ;;
    *) fail "python libraries missing (need numpy, scipy, pillow in .venv)" ;;
  esac
else
  fail "venv python not found at $PY"
fi

say ""
if [ "$FAIL" -ne 0 ]; then
  say "RESULT: FAIL"
  exit 1
fi
say "RESULT: PASS"
exit 0
