#!/bin/bash
# Render benchmark for PisaShort on this Mac. Frames 0-89 at scale 1:
#   a) 1 process, concurrency 1
#   b) 1 process, concurrency 2
#   c) 1 process, concurrency 4
#   d) 2 processes, 45 frames each, concurrency 1
# Then the best case at scale 1.3333 (1440x2560).
# Writes reports/benchmark-m1.md and engine/out/bench/.
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/.." && pwd)
cd "$ROOT"
source tools/env.sh
B="$ROOT/engine/out/bench"
mkdir -p "$B" reports
NODE=$(cd engine && node -v)
REMOTION=$(cd engine && node -p "require('./node_modules/remotion/package.json').version")

ts() { "$PY" -c 'import time; print(f"{time.time():.3f}")'; }
el() { "$PY" -c "print(f'{$2 - $1:.2f}')"; }
rmse() { awk '/maximum resident set size/ {print $1}' "$1"; }
realsec() { awk '/ real / {print $1}' "$1"; }
frames() { ffprobe -v error -count_frames -select_streams v:0 -show_entries stream=nb_read_frames -of csv=p=0 "$1"; }

RESULTS="$B/results.tsv"
if [ ! -f "$RESULTS" ]; then
  printf 'case\tprocesses\tconcurrency\tscale\tframes\twall_s\tfps\tpeak_rss_gb\n' > "$RESULTS"
fi
have_case() { cut -f1 "$RESULTS" | grep -qx "$1"; }

record() { # case processes conc scale wall_s rss_bytes...
  local case=$1 procs=$2 conc=$3 scale=$4 wall=$5; shift 5
  local rss=0 f=0
  for t in "$@"; do rss=$((rss + $(rmse "$t"))); done
  f=$(frames "$B/$case.mp4")
  local fps gb
  fps=$("$PY" -c "print(f'{$f / $wall:.2f}')")
  gb=$("$PY" -c "print(f'{$rss / 1073741824:.2f}')")
  printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\n' "$case" "$procs" "$conc" "$scale" "$f" "$wall" "$fps" "$gb" >> "$RESULTS"
  echo "case $case: $f frames in ${wall}s = $fps fps, peak RSS ${gb} GB"
}

render_one() { # case range scale conc
  local case=$1 range=$2 scale=$3 conc=$4
  local attempt n
  for attempt in 1 2 3 4 5 6; do
    pkill -f "chrome-headless-shell" 2>/dev/null || true
    rm -f "$B/$case.mp4" "$B/$case.time"
    sleep 2
    ( cd engine && /usr/bin/time -l -o "$B/$case.time" \
        node scripts/render.mjs "$B/$case.mp4" "$range" "$scale" "$conc" >> "$B/$case.log" 2>&1 ) || true
    n=$(frames "$B/$case.mp4" 2>/dev/null || echo 0)
    [ "$n" = "90" ] && return 0
    echo "   attempt $attempt for case $case produced ${n:-0} frames; retrying in 5s" >&2
    sleep 5
  done
  echo "case $case failed after 6 attempts" >&2
  return 1
}

run_case() { # case scale conc
  local case=$1 scale=$2 conc=$3
  if have_case "$case"; then echo "== case $case already recorded; skipping"; return 0; fi
  echo "== case $case (1 process, concurrency $conc, scale $scale)"
  local t0 t1 wall
  t0=$(ts)
  render_one "$case" 0-89 "$scale" "$conc"
  t1=$(ts); wall=$(el "$t0" "$t1")
  record "$case" 1 "$conc" "$scale" "$wall" "$B/$case.time"
}

run_dual() { # case scale
  local case=$1 scale=$2
  if have_case "$case"; then echo "== case $case already recorded; skipping"; return 0; fi
  echo "== case $case (2 processes x 45 frames, concurrency 1, scale $scale)"
  local t0 t1 wall attempt n1 n2
  for attempt in 1 2 3 4 5 6; do
    pkill -f "chrome-headless-shell" 2>/dev/null || true
    rm -f "$B/${case}_p1.mp4" "$B/${case}_p2.mp4" "$B/${case}_p1.time" "$B/${case}_p2.time"
    sleep 2
    t0=$(ts)
    ( cd engine
      /usr/bin/time -l -o "$B/${case}_p1.time" node scripts/render.mjs "$B/${case}_p1.mp4" 0-44 "$scale" 1 >> "$B/${case}_p1.log" 2>&1 &
      /usr/bin/time -l -o "$B/${case}_p2.time" node scripts/render.mjs "$B/${case}_p2.mp4" 45-89 "$scale" 1 >> "$B/${case}_p2.log" 2>&1 &
      wait ) || true
    t1=$(ts)
    n1=$(frames "$B/${case}_p1.mp4" 2>/dev/null || echo 0)
    n2=$(frames "$B/${case}_p2.mp4" 2>/dev/null || echo 0)
    [ "$n1" = "45" ] && [ "$n2" = "45" ] && break
    echo "   attempt $attempt for case $case produced ${n1:-0}+${n2:-0} frames; retrying in 5s" >&2
    sleep 5
  done
  [ "$n1" = "45" ] && [ "$n2" = "45" ] || { echo "case $case failed after 6 attempts" >&2; return 1; }
  wall=$(el "$t0" "$t1")
  ffmpeg -y -v error -i "$B/${case}_p1.mp4" -i "$B/${case}_p2.mp4" -filter_complex "[0:v][1:v]concat=n=2:v=1:a=0" -c:v libx264 -crf 16 -preset veryfast "$B/$case.mp4"
  record "$case" 2 1 "$scale" "$wall" "$B/${case}_p1.time" "$B/${case}_p2.time"
}

run_case a 1 1
run_case b 1 2
run_case c 1 4
run_dual d 1

# best by fps (scale 1 cases only)
BEST=$(tail -n +2 "$RESULTS" | grep -E '^(a|b|c|d)\t' | sort -t $'\t' -k7,7 -nr | head -1)
BEST_CASE=$(echo "$BEST" | cut -f1)
BEST_CONC=$(echo "$BEST" | cut -f3)
BEST_PROCS=$(echo "$BEST" | cut -f2)
echo "== best scale-1 case: $BEST_CASE (procs $BEST_PROCS, concurrency $BEST_CONC); running at scale 2k (1440x2560)"
if have_case best2k; then
  echo "== case best2k already recorded; skipping"
elif [ "$BEST_PROCS" = "2" ]; then
  run_dual best2k 2k
else
  run_case best2k 2k "$BEST_CONC"
fi

# Markdown report
BEST_FPS=$(echo "$BEST" | cut -f7)
K2_FPS=$(tail -n +2 "$RESULTS" | awk -F'\t' '$1=="best2k" {print $7; exit}')
{
  echo "# Render benchmark — MacBook Air M1"
  echo
  echo "- Machine: $(sysctl -n hw.model), $(sysctl -n hw.ncpu) cores, $(( $(sysctl -n hw.memsize) / 1073741824 )) GB RAM, macOS $(sw_vers -productVersion)"
  echo "- Node $NODE, Remotion $REMOTION, GL: ANGLE (Metal), Remotion headless shell"
  echo "- Composition: PisaShort; frames 0-89; CRF 16, H.264"
  echo
  echo "| case | processes | concurrency | scale | frames | wall s | fps | peak RSS GB |"
  echo "|---|---:|---:|---:|---:|---:|---:|---:|"
  tail -n +2 "$RESULTS" | awk -F'\t' '{ printf "| %s | %s | %s | %s | %s | %s | %s | %s |\n", $1, $2, $3, $4, $5, $6, $7, $8 }'
  echo
  echo "## Recommended"
  echo
  echo "Use **case $BEST_CASE**: $BEST_PROCS process(es), Remotion concurrency $BEST_CONC. It had the highest fps at scale 1."
  echo "The 1440x2560 run is in the table as \`best2k\`."
  echo "These values are written to \`engine/config/machine.json\` for the render farm and stills."
  echo
  echo "Raw logs and \`/usr/bin/time -l\` output: \`engine/out/bench/\` (not committed)."
} > reports/benchmark-m1.md

mkdir -p engine/config
cat > engine/config/machine.json <<JSON
{
  "machine": "$(sysctl -n hw.model)",
  "ram_gb": $(( $(sysctl -n hw.memsize) / 1073741824 )),
  "workers": ${BEST_PROCS:-1},
  "concurrency": ${BEST_CONC:-1},
  "scale": { "1080p": 1, "2k": "4/3" },
  "measured_fps": { "1080p": ${BEST_FPS:-0}, "2k": ${K2_FPS:-0} },
  "updated": "$(date -u '+%Y-%m-%dT%H:%M:%SZ')"
}
JSON

cat reports/benchmark-m1.md
cat engine/config/machine.json
