#!/bin/bash
# Full render of PisaShort: 4 chunks in parallel, each its own browser (one SwiftShader core each); then concat.
cd "$(dirname "$0")/.."
export REMOTION_TMP="${REMOTION_TMP:-$PWD/.remotion-tmp}" COMP=PisaShort
D=out/pisa/chunks; mkdir -p $D
for r in 0-255 256-511 512-767 768-1022; do
  o=$D/c_$r.mp4
  [ -s $o ] && continue
  ( node scripts/render.mjs $o.tmp.mp4 $r 1 1 > $D/log_$r.txt 2>&1 && mv $o.tmp.mp4 $o; echo "chunk $r exit $? $(date +%T)" ) &
done
wait
ls $D/c_*.mp4 | grep -v tmp | sort -t_ -k2 -n | sed "s|^|file '$PWD/|; s|$|'|" > $D/list.txt
[ $(wc -l < $D/list.txt) -eq 4 ] && ffmpeg -y -v error -f concat -safe 0 -i $D/list.txt -c copy out/pisa/video_silent.mp4 && echo "=== concat done $(date +%T)"
