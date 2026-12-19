import { memo, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { PLANT } from '../../constants/plantConfig';
import { GeometryPart, mergeTransformedGeometries } from '../../three/geometryUtils';
import { MATS, getRoundedBox } from '../../three/materials';
import { getFenceAreaLabelTexture, getSignTexture } from '../../three/textures';

const H = 1.4; // Exact 140 cm height
const Z = PLANT.fenceZ; // -16.5
const FENCE_X1 = -21.8;
const FENCE_X2 = 21.8;

// Aligned dead-center with all 10 straight lengthwise material lanes (5 left + 5 right)
const MATERIAL_AREA_LABELS: ReadonlyArray<{ letter: string; x: number }> = [
  { letter: 'A', x: -18.8 },
  { letter: 'B', x: -16.15 },
  { letter: 'C', x: -13.5 },
  { letter: 'D', x: -10.85 },
  { letter: 'E', x: -8.2 },
  { letter: 'F', x: 8.2 },
  { letter: 'G', x: 10.85 },
  { letter: 'H', x: 13.5 },
  { letter: 'I', x: 16.15 },
  { letter: 'J', x: 18.8 },
];

export const YellowFence140cm = memo(function YellowFence140cm() {
  const barsRef = useRef<THREE.InstancedMesh>(null);

  const { barPositions, merged } = useMemo(() => {
    const bars: number[] = [];
    const postList: number[] = [];

    const totalLen = FENCE_X2 - FENCE_X1;
    const postCount = Math.round(totalLen / 2.4) + 1;
    for (let i = 0; i < postCount; i++) {
      postList.push(FENCE_X1 + (totalLen * i) / (postCount - 1));
    }
    for (let bx = FENCE_X1 + 0.16; bx <= FENCE_X2 - 0.16; bx += 0.18) {
      bars.push(bx);
    }

    const yellowParts: GeometryPart[] = [];
    const baseParts: GeometryPart[] = [];

    const postGeo = getRoundedBox(0.13, H - 0.04, 0.13, 0.045, 2);
    const capGeo = new THREE.SphereGeometry(0.068, 10, 8);
    const basePlateGeo = getRoundedBox(0.24, 0.06, 0.24, 0.025, 2);
    const railGeo = getRoundedBox(totalLen, 0.075, 0.075, 0.032, 2);

    // Continuous full-width horizontal rails (no gate opening)
    const midX = (FENCE_X1 + FENCE_X2) / 2;
    for (const yRail of [0.14, 0.72, H - 0.03]) {
      yellowParts.push({ geo: railGeo, pos: [midX, yRail, Z] });
    }

    // Anchor posts & base plates across entire fence span
    for (const px of postList) {
      yellowParts.push({ geo: postGeo, pos: [px, (H - 0.04) / 2, Z] });
      yellowParts.push({ geo: capGeo, pos: [px, H - 0.02, Z] });
      baseParts.push({ geo: basePlateGeo, pos: [px, 0.03, Z] });
    }

    const result = {
      barPositions: bars,
      merged: {
        yellowFrame: mergeTransformedGeometries(yellowParts),
        basePlates: mergeTransformedGeometries(baseParts),
        signBoard: getRoundedBox(1.58, 0.56, 0.07, 0.03, 2),
        areaPlate: getRoundedBox(0.96, 0.68, 0.06, 0.025, 2),
        areaFacePlane: new THREE.PlaneGeometry(0.9, 0.64),
      },
    };

    capGeo.dispose();

    return result;
  }, []);

  const signLeftTex = useMemo(
    () => getSignTexture('AREA BAHAN BAKU', 'PLAN 2', '#1E242E', '#FACC15'),
    []
  );
  const signRightTex = useMemo(
    () => getSignTexture('PEMBATAS AMAN', 'AREA PRODUKSI', '#1E242E', '#FACC15'),
    []
  );
  const areaLabelTextures = useMemo(
    () => MATERIAL_AREA_LABELS.map((item) => ({ ...item, tex: getFenceAreaLabelTexture(item.letter) })),
    []
  );

  useEffect(() => {
    if (!barsRef.current) return;
    const dummy = new THREE.Object3D();
    barPositions.forEach((bx, idx) => {
      dummy.position.set(bx, (H + 0.12) / 2, Z);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      barsRef.current!.setMatrixAt(idx, dummy.matrix);
    });
    barsRef.current.instanceMatrix.needsUpdate = true;
  }, [barPositions]);

  return (
    <group name="yellow-fence-140cm">
      <mesh geometry={merged.yellowFrame} material={MATS.fenceYellow} castShadow />
      <mesh geometry={merged.basePlates} material={MATS.darkSteel} />

      {/* Instanced Smooth Capsule Vertical Bars (Continuous Across Entire Span) */}
      <instancedMesh
        ref={barsRef}
        args={[undefined, undefined, barPositions.length]}
        material={MATS.fenceYellow}
      >
        <capsuleGeometry args={[0.02, H - 0.22, 5, 8]} />
      </instancedMesh>

      {/* Rounded Safety Sign Boards */}
      <mesh position={[-3.7, 1.05, Z + 0.08]} geometry={merged.signBoard}>
        <meshPhysicalMaterial map={signLeftTex} roughness={0.35} clearcoat={0.4} />
      </mesh>
      <mesh position={[3.7, 1.05, Z + 0.08]} geometry={merged.signBoard}>
        <meshPhysicalMaterial map={signRightTex} roughness={0.35} clearcoat={0.4} />
      </mesh>

      {/* Double-Sided Material Lane Labels (AREA A .. AREA J) mounted straight on the fence */}
      {areaLabelTextures.map(({ letter, x, tex }) => (
        <group key={`fence-area-${letter}`} position={[x, 1.06, Z]}>
          <mesh geometry={merged.areaPlate} material={MATS.darkSteel} castShadow />
          {/* Front face (visible from production hall & cross-road) */}
          <mesh position={[0, 0, 0.033]} geometry={merged.areaFacePlane}>
            <meshPhysicalMaterial map={tex} roughness={0.34} clearcoat={0.36} />
          </mesh>
          {/* Back face (visible from inside raw material room) */}
          <mesh position={[0, 0, -0.033]} rotation={[0, Math.PI, 0]} geometry={merged.areaFacePlane}>
            <meshPhysicalMaterial map={tex} roughness={0.34} clearcoat={0.36} />
          </mesh>
        </group>
      ))}
    </group>
  );
});
