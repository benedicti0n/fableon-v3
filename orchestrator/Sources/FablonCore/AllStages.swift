import Foundation

/// The Pisa pipeline. Later films provide their own list or the same list with different project data.
public func makeStages() -> [Stage] {
    [
        DoctorStage(),
        FactsStage(),
        ScriptStage(),
        VoiceStage(),
        TimingStage(),
        ImportedCompositionStage(id: "S5", title: "Shots (imported)", file: "story.ts"),
        ImportedCompositionStage(id: "S6", title: "Scene (imported)", file: "world.ts"),
        ImportedCompositionStage(id: "S7", title: "Cast (imported)", file: "staging.ts"),
        LookStage(),
        RenderStage(),
        ScoreStage(),
        SFXStage(),
        MixStage(),
        MuxQAStage(),
    ]
}
