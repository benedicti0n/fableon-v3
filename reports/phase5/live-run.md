# Phase 5 live run

- Project: `engineering-failure`
- Idea: “a surprising true engineering failure with a visible physical cause and effect”
- Topic candidates: Pisa soft clay, Pisa war pause, Venice campanile. Picked: **Venice campanile (1902)**.
- Facts: 12 claims, 15 search sources (Tavily); confidence/conflicts checked once.
- Script: 7 lines, 450 Unicode code points; hook leads with the caretaker’s cat; Hindi number words only.
- Voice: Sarvam `bulbul:v3`, speaker `aditya`, pace **1.248** (within the 1.0–1.25 ceiling), **34.1 s / 1025 frames**.
- Timing: faster-whisper medium int8, **97 words**; Pisa calibration median **0 ms**, p95 **20 ms**.
- LLM spend: 73,325 input / 50,396 output tokens, **$0.248** total.
  - topics $0.0041 (14 s), facts $0.0056 (26 s), script $0.124 (156 s, 4 calls incl. repairs),
    script_review $0.114 (186 s, 5 calls incl. repairs).
- Gateway cache: re-running the same prompts reuses the response cache; `fablion run --to S4` is cached.
- Keys: local `.env` (gitignored) / Keychain CLI; no key is in git.

## Script

0. Hook — “ऊँचा वेनिस का घंटाघर जब ढहा, तो जान सिर्फ़ एक बिल्ली की गई!”
1. Setting — “नौवीं सदी में बना यह वेनिस टावर सदियों से इस शहर की बड़ी पहचान था।”
2. Problem — “दीवार में बड़ी दरार के बावजूद अफ़सरों ने कहा कि ख़तरा नहीं है।”
3. Twist — “पर चौदह जुलाई की सुबह ख़तरा देखकर अधिकारियों ने पूरा चौक खाली करा दिया।”
4. Explanation — “पुरानी दरारों से टावर की उत्तरी भारी दीवार मुख्य ढाँचे से अलग हो गई थी।”
5. Consequence — “सुबह नौ बजकर तिरपन मिनट पर पूरी इमारत ताश के पत्तों की तरह धूल में ढह गई।”
6. Callback — “दस साल बाद मीनार फिर बनी, पर उस अकेली बिल्ली की कहानी अमर है।”

## Deviations

- The S1–S4 stage implementations remain import validators; the live steps are `fablion ai …`.
- Profiles/provenance exist, but the addendum’s `variant`/`compare` commands are not implemented yet.
- The model profile used was `balanced`; a `muse-all` comparison is not included because Muse has no vision
  for `look_review` (Phase 6).
