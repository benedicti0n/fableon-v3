# Phase 2 caching evidence

Cache key = SHA-256 over: the stage's input files (contents + paths), its canonical-JSON config, its
stage version, and (only where relevant) the engine version (`engine/src` + `engine/package-lock.json`)
or the audio version (`audio/lib`). Engine-scoped: S8, S9, S13. Audio-scoped: S10–S12. The imported
S1–S7 stages hash only their own artifacts. The manifest is written atomically after every stage; a
`running` record left by a crash becomes `failed` on the next load.

## (a) Cold run — S1–S13 on an empty manifest

Run in the order the approval gate requires (`--no-doctor`):

| step | result | seconds | notes |
|---|---|---:|---|
| S1 facts | ran | 0.003 | schema + source validation |
| S2 script | ran | 0.002 | 7 lines |
| S3 voice | ran | 0.003 | voice.wav + lines + tts_params |
| S4 timing | ran | 0.002 | 682 words, 1023 frames |
| S5 shots | ran | 0.0 | imported (story.ts) |
| S6 scene | ran | 0.0 | imported (world.ts) |
| S7 cast | ran | 0.0 | imported (staging.ts) |
| S8 look | **ran** | **30.5** | 21 stills + sheet + blank check |
| `fablion approve projects/pisa look` | — | — | writes the S8 hash to 08_look/APPROVED |
| S9 render | **ran** | **109.1** | 1023 frames, ANGLE/Metal |
| S10 score | ran | 11.5 | music_raw.wav |
| S11 sfx | ran | 7.4 | stem_sfx.wav + cues.md |
| S12 mix | ran | 2.8 | mix.wav + stems + report.json |
| S13 mux+QA | ran | 12.0 | final.mp4 + report.md |

Cold machine time was ~174 s (the render is 109 s of it). S0 doctor was run separately: 11.1 s.

## (b) Second run — fully cached

`/usr/bin/time -p orchestrator/.build/debug/fablion run projects/pisa --no-doctor`

Every stage (S1–S13) returned `cached`; **real 0.08 s** (well under the 5 s target).

## (c) One constant in the project mix code

Changed the `build` section target in `projects/pisa/code/mix.py` from −11.0 to −10.9 dB and re-ran:

| result | seconds |
|---|---:|
| S1–S11 | cached |
| S12 mix | **ran 2.1** |
| S13 mux+QA | **ran 8.8** |
| total | 10.9 |

No other stage ran. The change was reverted; S12/S13 re-ran on the next pass to restore the original mix.

## (d) One comment in the engine look code

Appended `// cache probe` to `engine/src/core/ink.ts` and re-ran:

- S8 look **ran 29.3 s** (engine version changed)
- S9 **refused**: exit 3, “stage S9 is not approved” (the stored approval hash no longer matches the new S8 hash)
- after `fablion approve projects/pisa look`: S9 ran 16.1 s (chunks re-joined), S13 ran 8.7 s; S10–S12 cached
- reverted the comment: S8 ran 29.1 s, S9 refused again; after re-approval S9 ran 16.1 s and S13 ran 8.5 s; S10–S12 cached.

This is the intended guardrail: an engine change invalidates the look and the full render, and the
render cannot run until the new look is approved. S5–S7 and the audio stages are unaffected.

## Status after the runs

`orchestrator/.build/debug/fablion status projects/pisa`:

```
project pisa — टेढ़ी मीनार जिसे जंग ने बचाया
stage  status   cached  duration  hash
S0     pending  no      -         d9156520
S1     done     yes     0.0s      cb08b733
S2     done     yes     0.0s      e9146320
S3     done     yes     0.0s      47fa76bb
S4     done     yes     0.0s      53d01eb2
S5     done     yes     0.0s      f5923e9d
S6     done     yes     0.0s      bebd54f8
S7     done     yes     0.0s      577100d1
S8     done     yes     29.1s     274fe025
S9     done     yes     16.1s     2d31b619
S10    done     yes     7.0s      6ebbb7d0
S11    done     yes     5.2s      87d550d0
S12    done     yes     2.3s      0c72ca31
S13    done     yes     8.5s      95fde67a
```

The durations are from the last real run; `cached yes` means the next run skips the stage because its
hash and outputs still match. S0 is intentionally uncached, and `--no-doctor` skips it.
