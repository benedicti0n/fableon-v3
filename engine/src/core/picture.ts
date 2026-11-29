// Model-independent picture checks on probe frames: scale, head cut, clearance, shot length, activity.
import type { FrameProbe } from "./probe.ts";
import type { StoryDoc } from "./story.ts";

export type PictureIssue = { shot: number; frame: number; check: string; value: number; threshold: number; hint: string };

type ShotLike = { id: number; a: number; b: number; cams?: unknown[]; shakes?: unknown[] };

export function checkPicture(doc: StoryDoc, frames: FrameProbe[], shots: ShotLike[], shakes = false): PictureIssue[] {
  const out: PictureIssue[] = [];
  for (let i = 0; i < doc.cards.length; i++) {
    const card = doc.cards[i], shot = shots[i];
    if (!shot) continue;
    if (shot.b - shot.a > 105) {
      out.push({ shot: shot.id, frame: shot.a, check: "shot-length", value: shot.b - shot.a, threshold: 105, hint: "shorten the shot or add a real action beat" });
    }
    const moving = (shot.cams?.length ?? 0) >= 2 || shakes || (shot.shakes?.length ?? 0) > 0;
    if (!moving) out.push({ shot: shot.id, frame: shot.a, check: "activity", value: 0, threshold: 1, hint: "add a camera move, cut or subject action" });
    const threshold = card.size === "close" ? 0.5 : card.size === "medium" ? 0.25 : 0.08;
    for (const f of frames.filter((x) => x.shot === shot.id)) {
      const s = f.subjects[0];
      if (s) {
        if (s.height < threshold) out.push({ shot: shot.id, frame: f.frame, check: "subject-scale", value: s.height, threshold, hint: `frame the ${card.subject} larger` });
        if (s.actor && s.headInside < 0.85) out.push({ shot: shot.id, frame: f.frame, check: "head-cut", value: s.headInside, threshold: 0.85, hint: "keep the head inside the frame" });
      }
      if (card.size !== "insert" && f.clearance < 1.5) {
        out.push({ shot: shot.id, frame: f.frame, check: "clearance", value: f.clearance, threshold: 1.5, hint: "pull the camera off the wall" });
      }
      if (f.insidePiece) out.push({ shot: shot.id, frame: f.frame, check: "camera-inside", value: 1, threshold: 0, hint: `camera is inside ${f.insidePiece}` });
    }
  }
  return out;
}
