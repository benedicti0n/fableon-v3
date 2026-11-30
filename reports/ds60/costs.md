# DS60 costs

| stage | model | tokens in/out | cost |
|---|---|---|---|
| S1 research | deepseek-flash | 46,698 / 28,741 | $0.0485 |
| S2 script | deepseek-flash | 254,974 / 53,158 | $0.1403 |
| S5 director | deepseek-flash | 133,917 / 8,060 | $0.0498 |
| S6 scene/tracks | deepseek-flash | 65,957 / 2,438 | $0.0227 |
| S7 cast/fx | deepseek-flash | 75,270 / 3,524 | $0.0268 |
| S8 look | deepseek-flash | 86,690 / 10,113 | $0.0381 |
| **total** | | | **$0.3263** |

- 121 LLM calls, 0 fallbacks.
- Sarvam: 1 full voice synthesis (14 lines, pace 1.248, 60.9 s).
- Tavily: facts run used 15 sources; within the 30-search cap.
- No render/score/SFX spend: stopped at the shot gate.
