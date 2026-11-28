import Foundation

/// The Pisa pipeline. Later films provide their own list or the same list with different project data.
public func makeStages() -> [Stage] {
    [
        DoctorStage(),
        FactsStage(),
        ScriptStage(),
        VoiceStage(),
        TimingStage(),
        ShotsStage(),
        SceneStage(),
        CastStage(),
        LookStage(),
        RenderStage(),
        ScoreStage(),
        SFXStage(),
        MixStage(),
        MuxQAStage(),
    ]
}
