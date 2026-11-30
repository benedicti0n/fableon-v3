# DS60 no-Gemini proof

- Profile: `deepseek-flash-1017`; `tools/ds60/assert_profile.py` → 13/13 tasks provider=deepseek, fallbacks=[].
- Provider guard: `FABLION_ALLOWED_PROVIDERS=deepseek`; LLMGateway refuses a non-DeepSeek primary or fallback before network I/O.
  Swift tests: `providerGuardRefusesGeminiBeforeNetwork`, `providerGuardAllowsDeepSeek`,
  `providerGuardRefusesForbiddenFallbackAfterPrimaryFailure` pass.
- `tools/ds60/audit_calls.py projects/ds60`: **121 calls, all provider=deepseek, model=deepseek-flash, 0 fallbacks**, $0.3263.
- `grep -ri "gemini|generativelanguage|googleapis" projects/ds60/llm` → no output.
- Non-LLM services: Sarvam `bulbul:v3` voice, local faster-whisper timing, Tavily raw search (not language models).
