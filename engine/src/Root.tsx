import React from "react";
import { Composition } from "remotion";
import { PisaShort, PISA_FRAMES } from "./videos/pisa/Pisa";
import { Smoke } from "./tests/smoke/Smoke";

export const Root: React.FC = () => (
  <>
    <Composition id="PisaShort" component={PisaShort} durationInFrames={PISA_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="Smoke" component={Smoke} durationInFrames={10} fps={30} width={540} height={960} />
  </>
);
