# script v1

Write a 30–35 second Hindi narration for a vertical animated short using the 7-beat template:
hook, setting, problem, twist, explanation, consequence, callback.

Rules:
- 7 lines; each line is one beat.
- Total Hindi text must be 420–470 Devanagari characters (Pisa's 7-line script is 416 at pace 1.12). Never exceed 480.
- Write numbers as Hindi words (सन उन्नीस सौ दो, अट्ठानवे मीटर), never digits.
- Hindi text in Devanagari, then an English meaning.
- The hook must lead with the most surprising concrete detail (here: the only casualty was the caretaker's cat), not the date.
- "picture" is one short production idea, never a description of what the viewer already sees.
- No captions, no on-screen text.
- Every line must trace to one or more fact ids.
- Use only catalog items in the picture idea: {{catalog}}.

Topic: {{topic}}
Facts: {{facts}}

Return ONLY JSON:
[{"line":0,"beat":"Hook","text":"...","meaning":"...","picture":"...","fact_ids":["f1"]}]
