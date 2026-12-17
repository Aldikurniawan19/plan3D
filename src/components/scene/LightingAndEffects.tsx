import { Environment, Lightformer } from '@react-three/drei';
import { Bloom, EffectComposer, N8AO, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';

const NIGHT_BG = '#0E172A';

export function LightingAndEffects() {
  return (
    <>
      <color attach="background" args={[NIGHT_BG]} />
      <fog attach="fog" args={[NIGHT_BG, 72, 185]} />

      {/* Night-shift studio & skylight IBL for silky specular wrap on rounded bevels */}
      <Environment resolution={256} frames={1}>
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

      {/* Night-shift moonlight key, cool sky fill & warm aisle lighting */}
      <ambientLight intensity={0.3} color="#FFFBF5" />
      <hemisphereLight args={['#25446E', '#111827', 0.42]} position={[0, 30, 0]} />

      <directionalLight
        position={[22, 36, 22]}
        intensity={0.55}
        color="#9BC2FF"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={5}
        shadow-camera-far={110}
        shadow-camera-left={-38}
        shadow-camera-right={38}
        shadow-camera-top={38}
        shadow-camera-bottom={-38}
        shadow-bias={-0.0004}
        shadow-radius={3}
      />

      <directionalLight position={[-24, 20, -20]} intensity={0.48} color="#CFE4FF" />

      {/* Warm high-bay aisle fill lights */}
      {[-22, -4, 11].map((lz) => (
        <pointLight
          key={`aisle-light-${lz}`}
          position={[0, 7.4, lz]}
          intensity={55}
          distance={32}
          decay={1.6}
          color="#FFE7B8"
        />
      ))}

      {/* Soft Pixar Contact AO + Bloom + ACES ToneMapping + Vignette + SMAA */}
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
          intensity={0.85}
          luminanceThreshold={1.0}
          luminanceSmoothing={0.38}
          radius={0.72}
          mipmapBlur
        />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        <Vignette offset={0.28} darkness={0.38} />
        <SMAA />
      </EffectComposer>
    </>
  );
}
