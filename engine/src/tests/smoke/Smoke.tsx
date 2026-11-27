// Tiny stack smoke test: a lit box through the same ink + tone-mapping post chain as the films.
// Catches the React 19 / R3F 9 / postprocessing 3 blank-frame regression. Rendered by tests/smoke/run.mjs.
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { InkPass } from "../../videos/pisa/ink";

const Inner: React.FC = () => {
  const { scene, camera } = useThree();
  const fx = useMemo(() => ({
    ink: new InkPass(scene, camera as THREE.PerspectiveCamera),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
  }), [scene, camera]);
  useEffect(() => () => InkPass.prototype.dispose.call(fx.ink), [fx]);
  return (
    <>
      <color attach="background" args={["#cfe3f2"]} />
      <ambientLight intensity={0.6} />
      <directionalLight position={[3, 5, 4]} intensity={2.2} />
      <mesh rotation={[0.35, 0.6, 0]} position={[0, 0, 0]}>
        <boxGeometry args={[2, 2, 2]} />
        <meshLambertMaterial color="#e8b04a" />
      </mesh>
      <EffectComposer multisampling={4}>
        <primitive object={fx.ink} dispose={null} />
        <primitive object={fx.tone} dispose={null} />
      </EffectComposer>
    </>
  );
};

export const Smoke: React.FC = () => (
  <AbsoluteFill>
    <ThreeCanvas width={540} height={960} gl={{ antialias: false, stencil: false }} camera={{ fov: 40, position: [0, 0, 6], near: 0.2, far: 100 }}>
      <Inner />
    </ThreeCanvas>
  </AbsoluteFill>
);
