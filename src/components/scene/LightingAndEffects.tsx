import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import { Bloom, EffectComposer, N8AO, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing';
import { SMAAPreset, ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import { usePlantStore } from '../../store/usePlantStore';

const NIGHT_BG = '#0E172A';
const PLAN2_LIGHT_Z = [-40, -22, -4, 11] as const;
const TRAINING_LIGHT_Z = [-18, 12] as const;

export function LightingAndEffects() {
  const activeRoom = usePlantStore((s) => s.activeRoom);
  const ambientRef = useRef<THREE.AmbientLight>(null);
  const hemiRef = useRef<THREE.HemisphereLight>(null);
  const keyDirRef = useRef<THREE.DirectionalLight>(null);
  const fillDirRef = useRef<THREE.DirectionalLight>(null);
  const aisleLightsRef = useRef<(THREE.PointLight | null)[]>([]);
  const lightLevelRef = useRef(1);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const target = usePlantStore.getState().lightsOn ? 1 : 0;
    const prev = lightLevelRef.current;
    const next = prev + (target - prev) * Math.min(1, dt * 7);
    const lvl = Math.abs(target - next) < 0.002 ? target : next;
    lightLevelRef.current = lvl;

    const isTraining = usePlantStore.getState().activeRoom === 'training';
    if (ambientRef.current) ambientRef.current.intensity = THREE.MathUtils.lerp(0.07, isTraining ? 0.21 : 0.26, lvl);
    if (hemiRef.current) hemiRef.current.intensity = THREE.MathUtils.lerp(0.14, isTraining ? 0.3 : 0.38, lvl);
    if (keyDirRef.current) keyDirRef.current.intensity = THREE.MathUtils.lerp(0.22, isTraining ? 0.38 : 0.48, lvl);
    if (fillDirRef.current) fillDirRef.current.intensity = THREE.MathUtils.lerp(0.12, isTraining ? 0.32 : 0.42, lvl);

    for (let i = 0; i < aisleLightsRef.current.length; i++) {
      const pl = aisleLightsRef.current[i];
      if (pl) pl.intensity = (isTraining ? 26 : 34) * lvl;
    }

    state.scene.environmentIntensity = THREE.MathUtils.lerp(0.24, isTraining ? 0.68 : 0.86, lvl);
  });

  return (
    <>
      <color attach="background" args={[NIGHT_BG]} />
      <fog attach="fog" args={[NIGHT_BG, 92, 225]} />

      {/* Night-shift studio & skylight IBL for silky specular wrap on rounded bevels */}
      <Environment resolution={512} frames={1}>
        <group rotation={[-Math.PI / 3, 0, 1]}>
          <Lightformer
            form="rect"
            intensity={0.7}
            color="#FFF8EC"
            scale={[22, 46, 1]}
            position={[-8, 12, 0]}
            rotation={[Math.PI / 2, 0, 0]}
          />
          <Lightformer
            form="rect"
            intensity={0.7}
            color="#EFF6FF"
            scale={[22, 46, 1]}
            position={[8, 12, 0]}
            rotation={[Math.PI / 2, 0, 0]}
          />
          <Lightformer
            form="rect"
            intensity={0.35}
            color="#F2E7CF"
            scale={[44, 44, 1]}
            position={[0, -8, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
          />
          <Lightformer
            form="rect"
            intensity={0.95}
            color="#BAE6FD"
            scale={[14, 10, 1]}
            position={[-20, 5, 0]}
            rotation={[0, Math.PI / 2, 0]}
          />
          <Lightformer
            form="rect"
            intensity={0.8}
            color="#FDE68A"
            scale={[14, 10, 1]}
            position={[20, 5, 0]}
            rotation={[0, -Math.PI / 2, 0]}
          />
        </group>
      </Environment>

      {/* Night-shift moonlight key, cool sky fill & switchable warm high-bay aisle lighting */}
      <ambientLight ref={ambientRef} intensity={0.26} color="#FFFBF5" />
      <hemisphereLight ref={hemiRef} args={['#25446E', '#111827', 0.38]} position={[0, 30, 0]} />

      <directionalLight
        ref={keyDirRef}
        position={[22, 36, 22]}
        intensity={0.48}
        color="#9BC2FF"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={5}
        shadow-camera-far={135}
        shadow-camera-left={-52}
        shadow-camera-right={52}
        shadow-camera-top={52}
        shadow-camera-bottom={-52}
        shadow-bias={-0.0004}
        shadow-radius={3}
      />

      <directionalLight ref={fillDirRef} position={[-24, 20, -20]} intensity={0.42} color="#CFE4FF" />

      {/* Switchable warm high-bay aisle fill lights adapted per active room */}
      {(activeRoom === 'training' ? TRAINING_LIGHT_Z : PLAN2_LIGHT_Z).map((lz, idx) => (
        <pointLight
          key={`${activeRoom}-light-${lz}`}
          ref={(el) => {
            aisleLightsRef.current[idx] = el;
          }}
          position={[activeRoom === 'training' ? -2 : 0, activeRoom === 'training' ? 6.8 : 7.4, lz]}
          intensity={activeRoom === 'training' ? 26 : 34}
          distance={activeRoom === 'training' ? 36 : 32}
          decay={1.5}
          color="#FFE7B8"
        />
      ))}

      {/* Soft Pixar Contact AO + Controlled Non-Glare Bloom + ACES ToneMapping + Vignette + SMAA High */}
      <EffectComposer multisampling={0}>
        <N8AO
          halfRes
          aoSamples={8}
          denoiseSamples={4}
          aoRadius={0.85}
          distanceFalloff={1.0}
          intensity={1.35}
          color="#2B3648"
        />
        <Bloom
          intensity={0.3}
          luminanceThreshold={1.3}
          luminanceSmoothing={0.28}
          radius={0.42}
          mipmapBlur
        />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        <Vignette offset={0.28} darkness={0.24} />
        <SMAA preset={SMAAPreset.HIGH} />
      </EffectComposer>
    </>
  );
}
