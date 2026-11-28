# Fablion orchestrator

`orchestrator/` is a Swift 6 package:

- `FablionCore` (library): project store, manifest, hashing, stage graph, runner, sidecars, stages.
- `fablion` (executable): the CLI.
- `FablionCoreTests`: Swift Testing tests.

The SwiftUI app in a later phase links `FablionCore`; the CLI is the same API with a terminal front end.

## Project layout

```
projects/pisa/
  project.json          id, title, language, fps, composition, width/height, review_frames,
                        render {scale, workers}, voice {provider, model, speaker, pace}
  manifest.json         written atomically by the runner (stage -> record)
  01_research/facts.json
  02_script/script.json
  03_voice/voice.wav lines.json lines.txt tts_params.json
  04_timing/words.json clock.json
  05_shots/ 06_scene/ 07_cast/     READMEs; authored in engine/src/videos/pisa until Phase 3
  08_look/round_1/                review stills, sheet.jpg, checks.json, APPROVED
  09_render/                      video_silent.mp4, render_farm.json, chunks/
  10_score/music_raw.wav
  11_sfx/stem_sfx.wav cues.md
  12_mix/mix.wav stems report.json
  13_qa/report.md sheets/ planned.json (generated)
  code/score.py code/sfx.py code/mix.py
  docs/
  logs/<stage>.log
  final.mp4
```

Shared code lives outside the project: `audio/lib` (DSP, instruments, synth, SFX generators, mixer,
timeline) and `voice/lib` (Sarvam TTS, assembly, Whisper helpers). The project code takes `--project` and
`--lib` arguments and reads/writes only inside the project folder.

## Stages

| id | title | inputs | outputs | cache scope |
|---|---|---|---|---|
| S0 | Doctor | — | — | never cached (`--no-doctor` skips) |
| S1 | Research facts (imported) | `01_research/facts.json` | same | own file |
| S2 | Script (imported) | `02_script/script.json` | same | own file |
| S3 | Voice (imported) | voice.wav, lines.json, tts_params.json, script | voice files | own files |
| S4 | Word timings (imported) | words.json, clock.json, script | same | own files |
| S5 | Shots + camera | project.json, beats.json, shots.json | same (validated) | + engine version (evaluator) |
| S6 | Scene + tracks | project.json, tracks.json, scene.json | same (validated) | + engine version |
| S7 | Cast + fx + film | clock, beats, shots, tracks, scene, cast, fx | cast, fx, 07_cast/film.json, 13_qa/planned.json | + engine version |
| S8 | Look stills | project.json, 07_cast/film.json | 08_look frames, sheet, checks | + engine version |
| S9 | Full render | project.json, film.json, approval | 09_render video + farm JSON | + engine version; requires approval |
| S10 | Score | clock.json, project.json, code/score.py | 10_score/music_raw.wav | + audio version |
| S11 | Sound effects | voice, words, clock, code/sfx.py | 11_sfx stem + cues | + audio version |
| S12 | Mix | voice, words, music_raw, stem_sfx, code/mix.py | 12_mix mix, stems, report | + audio version |
| S13 | Mux + QA | 09 render, 12 mix, 13_qa/planned.json | final.mp4, 13_qa/report.md | + engine version |

Cache key: SHA-256 over the input file contents and paths, canonical JSON config, stage version, and the
engine (`engine/src` + `engine/package-lock.json`) or audio (`audio/lib`) version where scoped. The manifest
is written after every stage. A stage left `running` by a crash becomes `failed` on the next load. A stage
is cached only when its record is `done`, the hash matches and every output exists.

Approvals:

- `08_look/APPROVED` contains the S8 input hash; S9 refuses to run unless it matches the current S8 hash.
- `02_script/APPROVED` contains the S2 hash (the script gate; recorded for later authoring stages).

## CLI

Run from the repository root (the binary can be `orchestrator/.build/debug/fablion` or `swift run --package-path orchestrator fablion`):

```bash
fablion doctor
fablion status projects/pisa
fablion run projects/pisa
fablion run projects/pisa --from S8 --to S13
fablion run projects/pisa --only S12
fablion run projects/pisa --force S10 --no-doctor
fablion approve projects/pisa look
fablion stills projects/pisa --frames 30,340 --scale 0.5   # DataShort + --film internally
fablion clean projects/pisa --intermediates
fablion clean --engine-tmp
```

Exit codes: 0 ok, 1 stage failed, 2 usage, 3 not approved. The stage logs stream to stdout and to
`projects/<id>/logs/<stage>.log`.

## Adding a stage

Implement `Stage` in `Sources/FablionCore/Stages`:

```swift
public struct MyStage: Stage {
    public let id = "S14"
    public let title = "My stage"
    public var dependencies: [String] { ["S13"] }
    public var engineScoped: Bool { true }  // if engine changes must invalidate it
    public var audioScoped: Bool { false }
    public func inputs(_ project: Project, _ paths: Paths) throws -> [URL] { ... }
    public func config(_ project: Project, _ paths: Paths) -> JSONValue { ... }
    public func outputs(_ project: Project, _ paths: Paths) -> [URL] { ... }
    public func run(_ ctx: StageContext) async throws {
        try await ctx.sh("some command", timeout: 600)
    }
}
```

Add it to `makeStages()`. The runner computes the key, checks the manifest, runs it, records the outputs
and writes the manifest. Use `ctx.sh` for subprocesses (it sources `tools/env.sh`, streams the output,
forwards SIGINT and enforces a timeout). A stage can throw `StageError.notApproved` to gate the run.

## SwiftUI API

The app links `FablionCore` and drives the same runner:

```swift
let paths = try Paths.detect()
let projectRoot = /* chosen project */
var selection = StageSelection(from: nil, to: nil, only: nil, force: [], noDoctor: false)
let runner = Runner(projectRoot: projectRoot, paths: paths, stages: makeStages(), selection: selection)
runner.onEvent = { event in
    switch event {
    case .stageStarted(let id, let title): ...
    case .log(let id, let line): ...
    case .stageFinished(let id, let result, let duration): ...
    case .stageFailed(let id, let message): ...
    }
}
let summary = try await runner.run()       // RunSummary: rows, totalSeconds
let manifest = try ManifestStore(projectRoot: projectRoot).manifest
let hash = try StageHasher(projectRoot: projectRoot, paths: paths).hash("S8")
```

`fablion approve` writes the same approval file the app will write from its approval screen. `fablion status`
is the terminal view of `ManifestStore`.

## Toolchain note

The Command Line Tools ship Swift Testing outside the default search path, so `Package.swift` passes
`-F`, `-I` and `-plugin-path` flags plus the `Testing` framework and its runtime rpath. With a full Xcode
toolchain those paths are provided by the toolchain; remove the unsafe flags if the directories do not exist.
`swift build && swift test` runs in `tools/check.sh quick`.
