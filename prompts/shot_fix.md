# shot_fix v1

You are the director. The eyes scored this shot below the bar. Change ONLY this shot's camera.
Return a small, physical correction — never a full camera array.

- `dist_mult` 0.5–2.5 multiplies the current distance.
- `az_delta` −60..60 degrees.
- `el_delta` −15..15 degrees.
- Keep the subject in frame; pull back if it is cut or too large; move in if it is tiny.
- Do not move the camera inside a piece or to a distance below 2 m.

Return ONLY:
{"shot": 3, "dist_mult": 1.15, "az_delta": 10, "el_delta": 2, "reason": "..."}

## Shot
{{shot}}

## Story card
{{card}}

## Machine failures
{{failures}}

## Eyes scores
{{scores}}
