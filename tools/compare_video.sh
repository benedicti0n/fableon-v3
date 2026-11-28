#!/bin/bash
# Whole-video SSIM between the new render and a preserved reference final.
# Usage: tools/compare_video.sh [--ref <phase>] [new.mp4] [outdir]
#   --ref phase3   compares with engine/out/refs/phase3/final.mp4 (default)
# Writes <outdir>/video-ssim.txt and video-ssim.md (mean, min, 5 worst frames).
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/.." && pwd)
cd "$ROOT"
source tools/env.sh

PHASE=phase3
NEW=projects/pisa/final.mp4
OUT=reports/phase3b
while [ $# -gt 0 ]; do
  case "$1" in
    --ref) PHASE=$2; shift 2 ;;
    --ref=*) PHASE=${1#--ref=}; shift ;;
    *) break ;;
  esac
done
[ $# -ge 1 ] && NEW=$1
[ $# -ge 2 ] && OUT=$2
REF="engine/out/refs/$PHASE/final.mp4"
mkdir -p "$OUT"
STATS="$OUT/video-ssim-stats.txt"

for f in "$NEW" "$REF"; do [ -f "$f" ] || { echo "missing $f" >&2; exit 2; }; done

NEWF=$(ffprobe -v error -count_frames -select_streams v:0 -show_entries stream=nb_read_frames -of csv=p=0 "$NEW")
REFF=$(ffprobe -v error -count_frames -select_streams v:0 -show_entries stream=nb_read_frames -of csv=p=0 "$REF")
echo "new: $NEW ($NEWF frames)"
echo "ref: $REF ($REFF frames)"

ffmpeg -v error -i "$NEW" -i "$REF" -lavfi "[0:v][1:v]ssim=stats_file=$STATS" -f null -

{
  echo "# Whole-video SSIM: new render vs $PHASE reference"
  echo
  echo "- new: \`$NEW\` ($NEWF frames)"
  echo "- reference: \`$REF\` ($REFF frames)"
  echo
  awk '
    BEGIN { min = 9; minn = 0 }
    /All:/ {
      n = $1; sub("n:", "", n);
      for (i = 1; i <= NF; i++) if ($i ~ /^All:/) { v = $i; sub("All:", "", v); sub(/[^0-9.].*/, "", v) }
      sum += v; c++;
      if (v < min) { min = v; minn = n }
    }
    END {
      printf "mean SSIM: %.5f over %d frames\n", sum / c, c;
      printf "min SSIM: %.5f at frame %d\n", min, minn - 1;
    }
  ' "$STATS"
  echo
  echo "## 5 worst frames"
  echo
  echo "| frame | SSIM |"
  echo "|---:|---:|"
  awk '/All:/ { n = $1; sub("n:", "", n); for (i = 1; i <= NF; i++) if ($i ~ /^All:/) { v = $i; sub("All:", "", v); sub(/[^0-9.].*/, "", v) } print n, v }' "$STATS" \
    | sort -k2,2n | head -5 | awk '{ printf "| %d | %s |\n", $1 - 1, $2 }'
} | tee "$OUT/video-ssim.txt"

cp "$OUT/video-ssim.txt" "$OUT/video-ssim.md"
