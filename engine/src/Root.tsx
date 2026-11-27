import React from "react";
import { Composition } from "remotion";
import { ShortComposition } from "./core/ShortComposition";
import { pisaFilm } from "./videos/pisa";
import { Smoke } from "./tests/smoke/Smoke";

const PisaShort: React.FC = () => <ShortComposition film={pisaFilm} />;

export const Root: React.FC = () => (
  <>
    <Composition id="PisaShort" component={PisaShort} durationInFrames={pisaFilm.total} fps={pisaFilm.fps} width={1080} height={1920} />
    <Composition id="Smoke" component={Smoke} durationInFrames={10} fps={30} width={540} height={960} />
  </>
);
