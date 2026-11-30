# script_review v1

Score the rubric 1–5 where 3 = competent, 4 = good, 5 = excellent. A finished, approved script should normally score 3–4; do not default to 1.

Review this Hindi script for its target length. It must be {{chars_min}}–{{chars_max}} Devanagari characters (never >{{chars_max}}), use Hindi number words (no digits), and the hook must lead with the most surprising concrete detail. Check fact traceability and natural Hindi. Apply fixes once.
Return ONLY JSON:
{"lines":[{"line":0,"beat":"Hook","text":"...","meaning":"...","picture":"...","fact_ids":["f1"]}],"notes":["..."],
 "rubric":{"hook":1,"clarity":1,"humour":1,"showability":1,"fact_traceability":1,"hindi_naturalness":1}}

Script:
{{script}}

Facts:
{{facts}}
