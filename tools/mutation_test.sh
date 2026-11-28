#!/bin/bash
# Mutation test: copy the engine, comment out cam.updateProjectionMatrix(), run golden on 3 frames and
# assert that it FAILS. Exit 0 only when the bug is caught; exit 2 if the renderer could not run.
# usage: tools/mutation_test.sh
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/.." && pwd)
cd "$ROOT"
source tools/env.sh
MUT=engine/.mutant
LOG=engine/out/tests/mutation.log
mkdir -p engine/out/tests reports/phase1
rm -rf "$MUT"
mkdir -p "$MUT"
cp -R engine/src "$MUT/src"
TARGET="$MUT/src/core/FilmWorld.ts"
grep -q "cam.updateProjectionMatrix();" "$TARGET" || { echo "mutation target not found in $TARGET" >&2; rm -rf "$MUT"; exit 2; }
sed -i '' 's/cam\.updateProjectionMatrix();/\/\/ cam.updateProjectionMatrix();/' "$TARGET"

REPORT=reports/phase1/golden-latest.md
[ -f "$REPORT" ] && cp "$REPORT" "$REPORT.bak"
set +e
BRIDGE_ENTRY=".mutant/src/index.ts" node tools/golden.mjs --frames 30,340,840 > "$LOG" 2>&1
CODE=$?
set -e
[ -f "$REPORT.bak" ] && mv "$REPORT.bak" "$REPORT"
if [ "$CODE" -eq 0 ]; then
  rm -rf "$MUT"
  echo "MUTATION NOT CAUGHT: golden passed with the camera bug" >&2
  exit 1
fi
if grep -Eq "failures: [1-9]" "$LOG"; then
  rm -rf "$MUT"
  [ -f reports/phase1/golden-failures.jpg ] && mv reports/phase1/golden-failures.jpg reports/phase1/mutation-failures.jpg
  echo "mutation caught: golden failed with the camera bug"
  grep -E "failures:|^\| (30|340|840) " "$LOG" || true
  exit 0
fi
echo "mutation run could not complete (renderer crash); see $LOG" >&2
tail -5 "$LOG" >&2
rm -rf "$MUT"
exit 2
