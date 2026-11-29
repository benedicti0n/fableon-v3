#!/bin/bash
# One check command for the engine.
#   bash tools/check.sh quick    smoke + env + tsc + boundaries
#   bash tools/check.sh golden   + golden stills
#   bash tools/check.sh full     + crossfade + mutation
# Use the "bash tools/check.sh" form: the kernel shebang path can make headless Chrome die on this Mac.
# Prints a summary table and total time; exits non-zero if any step fails.
set -uo pipefail
ROOT=$(cd "$(dirname "$0")/.." && pwd)
cd "$ROOT"
source tools/env.sh
# Engine GL default (ANGLE/Metal on macOS); set CHECK_GL=swangle to run the tests on CPU.
if [ -n "${CHECK_GL:-}" ]; then export GL="$CHECK_GL"; fi
MODE=${1:-quick}
case "$MODE" in quick|golden|full) : ;; *) echo "usage: tools/check.sh [quick|golden|full]" >&2; exit 2 ;; esac

LOGDIR=engine/out/check
mkdir -p "$LOGDIR"
ROWS=()
FAIL=0
now() { date +%s; }
TOTAL0=$(now)

step() { # name command...  (one retry: the headless launcher occasionally dies on this 8 GB M1)
  local name=$1; shift
  local t0 t1 secs code attempt
  t0=$(now)
  for attempt in 1 2; do
    "$@" > "$LOGDIR/$name$([ "$attempt" -gt 1 ] && echo ".retry$attempt").log" 2>&1
    code=$?
    [ "$code" -eq 0 ] && break
    [ "$attempt" -lt 2 ] && { echo "      $name failed (exit $code); retrying in 3s"; sleep 3; }
  done
  t1=$(now)
  secs=$((t1 - t0))
  if [ "$code" -eq 0 ]; then
    ROWS+=("$name|PASS|$secs")
    echo "PASS  $name (${secs}s$([ "$attempt" -gt 1 ] && echo ", retry"))"
  else
    ROWS+=("$name|FAIL($code)|$secs")
    echo "FAIL  $name (${secs}s) — tail of $LOGDIR/$name.log:"
    tail -15 "$LOGDIR/$name.log" | sed 's/^/      /'
    FAIL=1
  fi
  return 0
}

# Render tests first: the cheap checks (tsc/doctor) can leave this 8 GB M1 tight enough that a
# freshly launched headless Chrome is killed. Order does not change what is checked.
step smoke node engine/tests/smoke/run.mjs
if [ "$MODE" != "quick" ]; then
  step golden node tools/golden.mjs
  step datashort node tools/golden.mjs --comp DataShort --film projects/pisa/07_cast/film.json --name pisa-data --baseline pisa --threshold 0.999 --report reports/phase3/golden-data
  step plaza bash -c 'node engine/scripts/validate.mjs tests/films/plaza-demo/film.json && node tools/golden.mjs --comp DataShort --film tests/films/plaza-demo/film.json --name plaza-demo --baseline plaza-demo --threshold 0.999 --report reports/phase3b/golden-plaza-demo' 
fi
if [ "$MODE" = "full" ]; then
  step crossfade node engine/tests/crossfade/run.mjs
  step mutation bash -c 'for i in 1 2 3; do bash tools/mutation_test.sh; c=$?; [ "$c" -eq 2 ] || exit "$c"; sleep 2; done; exit 2'
fi
step validate_all bash -c 'npx tsx tools/validate_all.mts'
step env ./tools/doctor.sh
step tsc bash -c 'cd engine && npx tsc --noEmit'
step unit bash -c 'npx tsx --test engine/tests/unit/*.test.ts'
step catalog bash -c 'cd engine && npx tsx scripts/catalog.mjs --check'
step parity bash -c 'cd engine && npx tsx --test tests/parity/*.test.ts'
step swift bash -c 'cd orchestrator && swift build && swift test'
if [ "$MODE" = "full" ]; then
  step audio bash -c 'PYTHONPATH=. "$PY" tools/audio_parity.py'
  step timing bash -c 'PYTHONPATH=. "$PY" tools/timing_calibration.py'
  step plaza_audio bash tools/plaza_e2e.sh
fi
step probe npx tsx engine/scripts/probe.mts projects/pisa/07_cast/film.json
step picture "$PY" engine/tests/test_image_checks.py
step boundaries node tools/check_boundaries.mjs

TOTAL1=$(now)
TOTAL=$((TOTAL1 - TOTAL0))
echo
echo "=== check summary ($MODE) ==="
printf '%-14s %-9s %s\n' "step" "result" "seconds"
for row in "${ROWS[@]}"; do
  IFS='|' read -r name result secs <<< "$row"
  printf '%-14s %-9s %s\n' "$name" "$result" "$secs"
done
echo "total: ${TOTAL}s"
[ "$FAIL" -eq 0 ] || exit 1
echo "all checks passed"
