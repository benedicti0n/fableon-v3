# script v1

Write a {{target_seconds}}-second Hindi narration for a vertical animated short using the 7-beat template:
hook, setting, problem, twist, explanation, consequence, callback.

Rules:
- {{lines_min}}–{{lines_max}} lines; each line is one beat.
- Total Hindi text must be {{chars_min}}–{{chars_max}} Devanagari characters for this project's target length. Never exceed {{chars_max}}.
- Write numbers as Hindi words (सन उन्नीस सौ दो, अट्ठानवे मीटर), never digits.
- Hindi text in Devanagari, then an English meaning.
- The hook must lead with the most surprising concrete detail from the facts, not the date.
- "picture" is one short production idea, never a description of what the viewer already sees.
- No captions, no on-screen text.
- Every line must trace to one or more fact ids.
- Use only catalog items in the picture idea: {{catalog}}.

Topic: {{topic}}
Facts: {{facts}}

Return ONLY JSON:
[{"line":0,"beat":"Hook","text":"...","meaning":"...","picture":"...","fact_ids":["f1"]}]
