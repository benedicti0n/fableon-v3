// Generic short-film composition: one ThreeCanvas per layer, the ink -> DOF -> bloom/tone/grade post chain,
// crossfaded layers and white flashes. A film supplies its timeline, camera/DOF functions and world factory.
import React, { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, continueRender, delayRender, getInputProps, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { FilmWorld, ShotLike } from "./FilmWorld";
import { InkPass, noInkFallback } from "./ink";
import { LensBlur, GrainEffect } from "./lensblur";
import { GradeEffect, GRADES, GRADE_STRENGTH, gradeFor } from "./grade";
import { Kit } from "./build";
import { V3 } from "./camera";

export type DofSample = { cInf: number; focus?: (f: number) => V3 };
export type Film = {
  id: string;
  fps: number;
  total: number;
  width: number;
  height: number;
  shots: ShotLike[];
  layersAt: (f: number) => { id: number; alpha: number }[];
  dofAt: (f: number) => DofSample;
  flashes: number[];
  createWorld: (kit: Kit) => FilmWorld;
  loadKit: () => Promise<Kit>;
};

type PostToggles = { ink: boolean; lens: boolean; pre: boolean; bloom: boolean; grade: boolean; grain: boolean };
const toggles = (): PostToggles => ({ ink: true, lens: true, pre: true, bloom: true, grade: true, grain: false, ...((getInputProps() as { post?: Partial<PostToggles> }).post ?? {}) });

/** Bloom for emissive sources only. Its MIP chain always starts at 540x960 (half of 1080x1920), whatever the output
 *  size, so the glow keeps the same size relative to the frame. ADD blend: HDR-safe. */
const makeBloom = (height: number) => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.5, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 });
  const mip = b.mipmapBlurPass;
  const setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((height * w) / Math.max(h, 1)), height);
  return b;
};

const fwd = new THREE.Vector3(), fpt = new THREE.Vector3();

const useKit = (film: Film) => {
  const [kit, setKit] = useState<Kit | null>(null);
  const [handle] = useState(() => delayRender(`${film.id} kit`));
  useEffect(() => { film.loadKit().then((k) => { setKit(k); continueRender(handle); }); }, [film, handle]);
  return kit;
};

const Inner: React.FC<{ film: Film; id: number; kit: Kit }> = ({ film, id, kit }) => {
  const f = useCurrentFrame();
  const { camera, scene } = useThree();
  const world = useMemo(() => { const w = film.createWorld(kit); w.setFps(film.fps); return w; }, [film, kit]);
  const target = useMemo(() => new THREE.Vector3(), []);
  const on = useMemo(toggles, []);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, camera as THREE.PerspectiveCamera),
    lens: new LensBlur({ maxCoC: 24, nearScale: 1.2 }),
    bloom: makeBloom(film.height),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    grade: new GradeEffect(GRADES.day, GRADE_STRENGTH.day),
    grain: new GrainEffect({ amount: 0.025, cellPx: 1.5 }),
  }), [camera, film.height, scene]);
  // R3F v8 writes the dispose={null} prop onto the object (fx.ink.dispose === null), so call the class method
  useEffect(() => () => InkPass.prototype.dispose.call(fx.ink), [fx]);
  const post = useMemo(() => (
    <EffectComposer multisampling={4}>{[
      on.ink ? <primitive key="ink" object={fx.ink} dispose={null} /> : null,
      on.lens && on.pre ? <primitive key="pre" object={fx.lens.pre} dispose={null} /> : null,
      on.lens ? <primitive key="lens" object={fx.lens.main} dispose={null} /> : null,
      on.bloom ? <primitive key="bloom" object={fx.bloom} dispose={null} /> : null,
      <primitive key="tone" object={fx.tone} dispose={null} />,
      on.grade ? <primitive key="grade" object={fx.grade} dispose={null} /> : null,
      on.grain ? <primitive key="grain" object={fx.grain} dispose={null} /> : null,
    ].filter((x): x is JSX.Element => x !== null)}
    </EffectComposer>
  ), [fx, on]);
  const cam = camera as THREE.PerspectiveCamera;
  target.copy(world.update(id, f, cam, scene));
  noInkFallback(world.root);
  // thin-lens focus: distance along the view axis to the shot's focus point (default: the camera's look target)
  const d = film.dofAt(f);
  cam.getWorldDirection(fwd);
  if (d.focus) fpt.set(...d.focus(f)); else fpt.copy(target);
  fx.lens.focus = Math.max(0.3, fpt.sub(cam.position).dot(fwd));
  fx.lens.cInf = d.cInf;
  gradeFor(fx.grade, film.shots[id - 1].light);
  fx.grain.seed = f;
  return (
    <>
      <primitive object={world.root} dispose={null} />
      {post}
    </>
  );
};

const dprOverride = () => (getInputProps() as { post?: { dpr?: number } }).post?.dpr;
const ShotView: React.FC<{ film: Film; id: number; kit: Kit; alpha: number }> = ({ film, id, kit, alpha }) => (
  <AbsoluteFill style={{ opacity: alpha }}>
    <ThreeCanvas width={film.width} height={film.height} {...(dprOverride() ? { dpr: dprOverride() } : {})} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance", toneMappingExposure: 1.0 }}
      camera={{ fov: 40, near: 0.2, far: 1500 }}>
      <Inner film={film} id={id} kit={kit} />
    </ThreeCanvas>
  </AbsoluteFill>
);

export const ShortComposition: React.FC<{ film: Film }> = ({ film }) => {
  const f = useCurrentFrame();
  const kit = useKit(film);
  if (!kit) return null;
  const fl = film.flashes.find((a) => f >= a && f < a + 4), flash = fl === undefined ? 0 : [1, 0.75, 0.45, 0.2][f - fl];
  return (
    <AbsoluteFill style={{ background: "#cfe3f2" }}>
      {film.layersAt(f).map((l, i) => <ShotView key={i ? "over" : "base"} film={film} id={l.id} kit={kit} alpha={l.alpha} />)}
      {flash > 0 && <AbsoluteFill style={{ background: "#ffffff", opacity: flash }} />}
    </AbsoluteFill>
  );
};
