# Phase 5 live run

- Project: `engineering-failure`
- Idea: “a surprising true engineering failure with a visible physical cause and effect”
- Topic candidates: Pisa soft clay, Pisa war pause, Venice campanile. Picked: **Venice campanile (1902)**.
- Facts: 12 claims, 15 search sources (Tavily); confidence/conflicts checked once.
- Script: 7 lines, 638 Hindi characters, 30–35 s target.
- Voice: Sarvam `bulbul:v3`, speaker `aditya`, pace **1.913** (one adjustment from 1.12), **34.5 s / 1036 frames**.
- Timing: faster-whisper medium int8, **146 words**; Pisa calibration median **0 ms**, p95 **20 ms**.
- LLM spend: 73,325 input / 50,396 output tokens, **$0.248** total.
  - topics $0.0041 (14 s), facts $0.0056 (26 s), script $0.124 (156 s, 4 calls incl. repairs),
    script_review $0.114 (186 s, 5 calls incl. repairs).
- Gateway cache: re-running the same prompts reuses the response cache; `fablion run --to S4` is cached.
- Keys: local `.env` (gitignored) / Keychain CLI; no key is in git.

## Script

0. Hook — “सन 1902 की एक सुबह, वेनिस के सेंट मार्क चौक पर खड़ा 98 मीटर ऊँचा घंटाघर अचानक ढह गया।”
1. Setting — “नौवीं सदी से खड़ा यह टावर वेनिस की शान था, जो सदियों से आंधी, बिजली, भूकंप और आग झेलता आ रहा था।”
2. Problem — “लेकिन 14 जुलाई की सुबह उत्तरी दीवार पर गहरी दरार आई और 9:47 बजे पत्थर गिरने लगे।”
3. Twist — “गनीमत यह रही कि चौक पहले ही खाली था—किसी इंसान को नुकसान नहीं हुआ, बस चौकीदार की बिल्ली मरी।”
4. Explanation — “असल में उत्तरी लोड-बेयरिंग दीवार मुख्य ढांचे से अलग हो गई थी और पुराने नुकसान से अब वजन नहीं सह पा रही थी।”
5. Consequence — “टावर सीधे नीचे गिरकर मलबे का ढेर बन गया, लेकिन पास की सेंट मार्क बासीलीका को मामूली नुकसान ही हुआ।”
6. Callback — “आज उसी जगह 1912 में बना नया घंटाघर खड़ा है—बिल्कुल वैसा ही, मानो कुछ हुआ ही न हो।”

## Deviations

- The S1–S4 stage implementations remain import validators; the live steps are `fablion ai …`.
- Profiles/provenance exist, but the addendum’s `variant`/`compare` commands are not implemented yet.
- The model profile used was `balanced`; a `muse-all` comparison is not included because Muse has no vision
  for `look_review` (Phase 6).
