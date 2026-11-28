import React from "react";
import { Composition, getInputProps } from "remotion";
import { ShortComposition } from "./core/ShortComposition";
import { pisaFilm } from "./videos/pisa";
import { buildPisaDataFilm, FilmDoc } from "./videos/pisa/data";
import { Smoke } from "./tests/smoke/Smoke";

const PisaShort: React.FC = () => <ShortComposition film={pisaFilm} />;

const DataShort: React.FC = () => {
  const props = getInputProps() as { film?: FilmDoc };
  if (!props.film) throw new Error("DataShort requires inputProps.film (use --film <path>)");
  return <ShortComposition film={buildPisaDataFilm(props.film)} />;
};

export const Root: React.FC = () => (
  <>
    <Composition id="PisaShort" component={PisaShort} durationInFrames={pisaFilm.total} fps={pisaFilm.fps} width={1080} height={1920} />
    <Composition
      id="DataShort"
      component={DataShort}
      durationInFrames={1023}
      fps={30}
      width={1080}
      height={1920}
      calculateMetadata={({ props }) => {
        const film = (props as { film?: FilmDoc }).film;
        if (!film) return {};
        return { durationInFrames: film.clock.total, fps: film.clock.fps, width: film.width ?? 1080, height: film.height ?? 1920 };
      }}
    />
    <Composition id="Smoke" component={Smoke} durationInFrames={10} fps={30} width={540} height={960} />
  </>
);
