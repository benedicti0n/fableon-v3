#!/bin/bash
# Mux the silent Pisa render with mix.wav (AAC 320k), then frame-by-frame QA.
set -e
cd "$(dirname "$0")"
source ../tools/env.sh
ffmpeg -y -v error -i ../engine/out/pisa/video_silent.mp4 -i audio/mix.wav -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 320k -ar 48000 -shortest -movflags +faststart pisa_hindi_short.mp4
cd ../engine
"$PY" - <<'PY'
import json, re
s = open("src/videos/pisa/story.ts", encoding="utf-8").read()
shots = [{"id": int(i), "a": int(a), "b": 1023 if b == "TOTAL" else int(b)} for i, a, b in re.findall(r"\{ id: (\d+), a: (\d+), b: (\w+),", s)]
xf = {int(k): int(v) for k, v in re.findall(r"(\d+): (\d+)", re.search(r"XFADE[^=]*= \{([^}]*)\}", s).group(1))}
xfade = [[sh["a"] - xf[sh["id"]] // 2, sh["a"] + xf[sh["id"]] // 2] for sh in shots if sh["id"] in xf]
# planned: the flashes, kicks (lean 372/392, war 427, hammer 603, impact 680), the rewind (690-702), the quake shake (929-990)
planned = [[119, 123], [626, 630], [370, 380], [390, 400], [425, 435], [601, 611], [664, 690], [688, 704], [927, 992]]
json.dump({"shots": shots, "xfade": xfade, "planned": planned}, open("out/pisa/shots.json", "w"), indent=1)
PY
"$PY" scripts/short_qa.py ../project-pisa/pisa_hindi_short.mp4 out/pisa/qa out/pisa/shots.json
