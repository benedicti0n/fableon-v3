#!/bin/bash
# Render the Phase 0 golden stills on this Mac and compare them with pisa_hindi_short.mp4.
# Writes engine/out/golden-m1/, engine/out/ref-frames/, and reports/phase0/:
#   stills-ssim.tsv, stills-ssim.md, golden-m1-sheet.jpg, ssim-low-<frame>.jpg (3 worst side-by-sides)
# Usage: tools/compare_stills.sh [reference.mp4]   (default: ~/Downloads/pisa_hindi_short.mp4)
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/.." && pwd)
cd "$ROOT"
REF=${1:-$HOME/Downloads/pisa_hindi_short.mp4}
FRAMES="30,95,160,240,300,340,395,430,480,530,600,610,650,675,685,740,785,840,920,950,1000"
OUT=reports/phase0
STILLS=engine/out/golden-m1
REFS=engine/out/ref-frames
mkdir -p "$OUT" "$STILLS" "$REFS"
PY=.venv/bin/python
[ -x "$PY" ] || PY=python3

if [ ! -f "$REF" ]; then echo "reference video not found: $REF" >&2; exit 2; fi

echo "== rendering 21 golden stills at scale 0.5"
MISSING=0
for f in ${FRAMES//,/ }; do [ -f "$STILLS/f_$f.jpg" ] || MISSING=1; done
if [ "$MISSING" -eq 0 ]; then
  echo "stills already present; skipping render (delete $STILLS to force)"
else
  ( cd engine && node scripts/stills.mjs out/golden-m1/f_ "$FRAMES" 0.5 ) || {
    echo "still render failed; retrying once after 3s" >&2
    sleep 3
    ( cd engine && node scripts/stills.mjs out/golden-m1/f_ "$FRAMES" 0.5 )
  }
fi

echo "== extracting the same frames from the reference"
SEL="select="
for f in ${FRAMES//,/ }; do SEL="${SEL}eq(n\\,$f)+"; done
SEL="${SEL%+}"
rm -f "$REFS"/ref_*.png
ffmpeg -y -v error -i "$REF" -vf "$SEL,scale=540:960:flags=bicubic" -fps_mode passthrough -start_number 0 "$REFS/ref_%03d.png"
NREF=$(ls "$REFS"/ref_*.png | wc -l | tr -d ' ')
NEXP=$(echo "$FRAMES" | tr ',' '\n' | wc -l | tr -d ' ')
[ "$NREF" -eq "$NEXP" ] || { echo "expected $NEXP reference frames, got $NREF" >&2; exit 3; }
# rename ref_000.png ... to ref_<frame>.png so lookups are direct
i=0
for f in ${FRAMES//,/ }; do
  mv "$REFS/ref_$(printf '%03d' "$i").png" "$REFS/ref_$f.png"
  i=$((i + 1))
done

echo "== SSIM + blank check"
TSV="$OUT/stills-ssim.tsv"
printf 'frame\tssim\tluma_min\tluma_max\tblank\n' > "$TSV"
i=0
for f in ${FRAMES//,/ }; do
  ref="$REFS/ref_$f.png"
  m1="$STILLS/f_$f.jpg"
  [ -f "$m1" ] || { echo "missing still $m1" >&2; exit 4; }
  stat=$(ffmpeg -v error -i "$ref" -i "$m1" -lavfi "[0:v][1:v]ssim=stats_file=-" -f null - 2>/dev/null | head -1)
  ssim=$(printf '%s' "$stat" | sed -n 's/.*All:\([0-9.]*\).*/\1/p')
  luma=$("$PY" - "$m1" <<'PY'
import sys
from PIL import Image
g = Image.open(sys.argv[1]).convert("L")
lo, hi = g.getextrema()
print(f"{lo}\t{hi}\t{'yes' if hi - lo < 10 else 'no'}")
PY
)
  printf '%s\t%s\t%s\n' "$f" "$ssim" "$luma" >> "$TSV"
  i=$((i + 1))
done

{
  echo "| frame | SSIM | luma min | luma max | blank |"
  echo "|---:|---:|---:|---:|:---:|"
  tail -n +2 "$TSV" | awk -F'\t' '{ printf "| %s | %s | %s | %s | %s |\n", $1, $2, $3, $4, $5 }'
} > "$OUT/stills-ssim.md"
column -t -s $'\t' "$TSV"

echo "== side-by-side images for the 3 lowest SSIM frames"
tail -n +2 "$TSV" | sort -t $'\t' -k2,2n | head -3 | while IFS=$'\t' read -r f ssim lo hi blank; do
  "$PY" - "$STILLS/f_$f.jpg" "$REFS/ref_$f.png" "$OUT/ssim-low-$f.jpg" "$f" "$ssim" <<'PY'
import sys
from PIL import Image, ImageDraw
m1, ref, out, frame, ssim = sys.argv[1:6]
a, b = Image.open(m1).convert("RGB"), Image.open(ref).convert("RGB")
w, h, bar = a.width, a.height, 34
S = Image.new("RGB", (w * 2, h + bar), "white")
S.paste(a, (0, bar)); S.paste(b, (w, bar))
d = ImageDraw.Draw(S)
d.text((8, 8), f"frame {frame}  M1", fill="black")
d.text((w + 8, 8), f"reference  SSIM {ssim}", fill="black")
S.save(out, quality=85)
PY
done
ls -lh "$OUT"/ssim-low-*.jpg

echo "== contact sheet"
"$PY" engine/scripts/sheet.py "$STILLS/f_" "$OUT/golden-m1-sheet.jpg" "$FRAMES"
ls -lh "$OUT/golden-m1-sheet.jpg"
