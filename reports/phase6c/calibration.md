# Critic calibration

Root cause of the constant 3/3/3/3/3: the LLM cache key ignored image bytes, so every image reused the first cached response. Fixed in `LLMGateway.complete` (image count + SHA-256 in the key).

After the fix, the models discriminate bad frames correctly (6/6 ≤2) but score Pisa goldens 2–4, mostly 3. The ≥4 good gate is not met by either model; Pisa yes/no is 7–8/12. The eyes are advice-only until a stricter calibration/template pass.

- `gemini-all`: good 0/6, bad 6/6, Pisa yes/no 8/12
- `deepseek-flash-1017`: good 1/6, bad 6/6, Pisa yes/no 7/12
