# shot_eyes v2

You are the picture editor. The first image is a 3-frame strip of ONE shot. The second is a Pisa golden
reference. Judge the shot against its story card.

Score 1–5: story readable, characters visible and readable, setting identifiable as St Mark's Square,
framing, lighting. The Pisa golden frames are the 4–5 reference; a failed frame (wall, empty, cut head,
polyhedra) gets 1–2. `pisa_quality` is true only if this would sit in the Pisa film.
You do NOT edit the camera. Do not return a camera array or camera keys.

Return ONLY this exact shape:
{"shot": 3, "story": 4, "characters": 4, "setting": 5, "framing": 4, "light": 4, "pisa_quality": true, "reasons": ["..."]}
