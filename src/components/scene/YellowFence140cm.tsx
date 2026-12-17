import { memo, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { PLANT } from '../../constants/plantConfig';
import { GeometryPart, mergeTransformedGeometries } from '../../three/geometryUtils';
import { MATS, getRoundedBox } from '../../three/materials';
import { getSignTexture } from '../../three/textures';

const H = 1.4; // Exact 140 cm height
const Z = PLANT.fenceZ; // -16.5
const GATE_HALF_W = 2.45;

const SEGMENTS = [
  { x1: -21.8, x2: -GATE_HALF_W },
  { x1: GATE_HALF_W, x2: 21.8 },
];

export const YellowFence140cm = memo(function YellowFence140cm() {
  const barsRef = useRef<THREE.InstancedMesh>(null);

  const { barPositions, merged } = useMemo(() => {
    const bars: number[] = [];
    const postList: number[] = [];

    SEGMENTS.forEach((seg) => {
      const segLen = seg.x2 - seg.x1;
      const postCount = Math.max(2, Math.round(segLen / 2.4) + 1);
      for (let i = 0; i < postCount; i++) {
        postList.push(seg.x1 + (segLen * i) / (postCount - 1));
      }
      for (let bx = seg.x1 + 0.16; bx <= seg.x2 - 0.16; bx += 0.18) {
        bars.push(bx);
      }
    });

    const yellowParts: GeometryPart[] = [];
    const baseParts: GeometryPart[] = [];

    const postGeo = getRoundedBox(0.13, H - 0.04, 0.13, 0.045, 2);
    const capGeo = new THREE.SphereGeometry(0.068, 10, 8);
    const basePlateGeo = getRoundedBox(0.24, 0.06, 0.24, 0.025, 2);
    const leafHorizGeo = getRoundedBox(2.15, 0.075, 0.075, 0.032, 2);
    const leafEndGeo = getRoundedBox(0.08, H - 0.12, 0.08, 0.032, 2);
    const leafBarGeo = new THREE.CapsuleGeometry(0.02, H - 0.22, 5, 8);
    const bollardGeo = new THREE.CapsuleGeometry(0.12, 0.88, 6, 12);

    // Fence rails
    SEGMENTS.forEach((seg) => {
      const midX = (seg.x1 + seg.x2) / 2;
      const railGeo = getRoundedBox(seg.x2 - seg.x1, 0.075, 0.075, 0.032, 2);
      for (const yRail of [0.14, 0.72, H - 0.03]) {
        yellowParts.push({ geo: railGeo, pos: [midX, yRail, Z] });
      }
    });

    // Anchor posts & base plates
    for (const px of postList) {
      yellowParts.push({ geo: postGeo, pos: [px, (H - 0.04) / 2, Z] });
      yellowParts.push({ geo: capGeo, pos: [px, H - 0.02, Z] });
      baseParts.push({ geo: basePlateGeo, pos: [px, 0.03, Z] });
    }

    // Open double-leaf swing gates baked into world space
    const leafW = 2.15;
    for (const side of [-1, 1]) {
      const dir = -side;
      const ang = side * 1.38;
      const pivotX = side * GATE_HALF_W;
      const localBarParts: GeometryPart[] = [
        { geo: leafHorizGeo, pos: [(dir * leafW) / 2, H - 0.03, 0] },
        { geo: leafHorizGeo, pos: [(dir * leafW) / 2, 0.14, 0] },
        { geo: leafEndGeo, pos: [dir * leafW, (H + 0.1) / 2, 0] },
      ];
      for (let i = 1; i <= 10; i++) {
        localBarParts.push({ geo: leafBarGeo, pos: [dir * (i * (leafW / 11)), (H + 0.12) / 2, 0] });
      }
      const gateGeo = mergeTransformedGeometries(localBarParts);
      yellowParts.push({ geo: gateGeo, pos: [pivotX, 0, Z], rot: [0, ang, 0] });
    }

    const bollardMerged = mergeTransformedGeometries([
      { geo: bollardGeo, pos: [-GATE_HALF_W - 0.25, 0.55, Z + 0.35] },
      { geo: bollardGeo, pos: [GATE_HALF_W + 0.25, 0.55, Z + 0.35] },
    ]);

    const result = {
      barPositions: bars,
      merged: {
        yellowFrame: mergeTransformedGeometries(yellowParts),
        basePlates: mergeTransformedGeometries(baseParts),
        bollards: bollardMerged,
        signBoard: getRoundedBox(1.58, 0.56, 0.07, 0.03, 2),
      },
    };

    capGeo.dispose();
    leafBarGeo.dispose();
    bollardGeo.dispose();

    return result;
  }, []);

  const signLeftTex = useMemo(
    () => getSignTexture('AREA BAHAN BAKU', 'PLAN 2', '#1E242E', '#FACC15'),
    []
  );
  const signRightTex = useMemo(
    () => getSignTexture('PEMBATAS AMAN', 'TINGGI 140 CM', '#1E242E', '#FACC15'),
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
      <mesh geometry={merged.bollards} material={MATS.hazardStripe} castShadow />

      {/* Instanced Smooth Capsule Vertical Bars */}
      <instancedMesh
        ref={barsRef}
        args={[undefined, undefined, barPositions.length]}
        material={MATS.fenceYellow}
      >
        <capsuleGeometry args={[0.02, H - 0.22, 5, 8]} />
      </instancedMesh>

      {/* Rounded Safety Sign Boards */}
      <mesh position={[-GATE_HALF_W - 1.25, 1.05, Z + 0.08]} geometry={merged.signBoard}>
        <meshPhysicalMaterial map={signLeftTex} roughness={0.35} clearcoat={0.4} />
      </mesh>
      <mesh position={[GATE_HALF_W + 1.25, 1.05, Z + 0.08]} geometry={merged.signBoard}>
        <meshPhysicalMaterial map={signRightTex} roughness={0.35} clearcoat={0.4} />
      </mesh>

      {/* Floor Hazard Threshold Strip */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.016, Z]} material={MATS.hazardStripe}>
        <planeGeometry args={[GATE_HALF_W * 2, 0.55]} />
      </mesh>
    </group>
  );
});
