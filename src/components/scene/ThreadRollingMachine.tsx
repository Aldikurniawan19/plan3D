import { memo, useEffect, useMemo, useRef } from 'react';
import { ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import type { MachineConfig } from '../../types/plant';
import { usePlantStore } from '../../store/usePlantStore';
import { ANDON_MATS, GEOS, MATS, getRoundedBox } from '../../three/materials';
import { mergeTransformedGeometries } from '../../three/geometryUtils';
import { getBadgeTexture, getRlStationPadTexture } from '../../three/textures';
import type { MachineAnimRefs } from './ColdHeadingMachine';

interface Props {
  config: MachineConfig;
  registerAnimRefs: (id: string, refs: MachineAnimRefs | null) => void;
}

// Shared merged bowl center insert + crossbars for all 12 Thread Rolling machines
let sharedBowlGeo: THREE.BufferGeometry | null = null;
function getMergedBowlGeo(): THREE.BufferGeometry {
  if (sharedBowlGeo) return sharedBowlGeo;
  const bed = new THREE.CylinderGeometry(0.32, 0.26, 0.09, 16);
  const cone = new THREE.SphereGeometry(0.13, 12, 10);
  sharedBowlGeo = mergeTransformedGeometries([
    { geo: GEOS.rlBowl },
    { geo: bed, pos: [0, -0.05, 0] },
    { geo: cone, pos: [0, 0.02, 0] },
  ]);
  bed.dispose();
  cone.dispose();
  return sharedBowlGeo;
}

let sharedLidFrameCrossGeo: THREE.BufferGeometry | null = null;
function getLidCrossGeo(): THREE.BufferGeometry {
  if (sharedLidFrameCrossGeo) return sharedLidFrameCrossGeo;
  const barH = getRoundedBox(0.94, 0.06, 0.05, 0.02, 2);
  const barV = getRoundedBox(0.05, 0.06, 0.8, 0.02, 2);
  sharedLidFrameCrossGeo = mergeTransformedGeometries([
    { geo: barH, pos: [0, 0.135, 0.74] },
    { geo: barV, pos: [0, 0.135, 0.74] },
  ]);
  return sharedLidFrameCrossGeo;
}

export const ThreadRollingMachine = memo(function ThreadRollingMachine({ config, registerAnimRefs }: Props) {
  const { id, x, z } = config;
  const labelsVisible = usePlantStore((s) => s.labelsVisible);
  const isSelected = usePlantStore((s) => s.selectedId === id);
  const isHovered = usePlantStore((s) => s.hoveredId === id && s.selectedId !== id);
  const isDimmed = usePlantStore((s) => s.filterMode !== 'all' && s.filterMode !== 'rolling');
  const status = usePlantStore((s) => s.machineSummary[id]?.status ?? config.initialStatus);

  const selectMachine = usePlantStore((s) => s.selectMachine);
  const setHoveredId = usePlantStore((s) => s.setHoveredId);

  const bowlRef = useRef<THREE.Mesh>(null);
  const innerGearRef = useRef<THREE.Mesh>(null);
  const doorPivotRef = useRef<THREE.Group>(null);
  const stockMeshRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  const badgeTex = useMemo(() => getBadgeTexture(id, '#60A5FA'), [id]);
  const stationPadTex = useMemo(() => getRlStationPadTexture(id), [id]);

  const geos = useMemo(
    () => ({
      bowl: getMergedBowlGeo(),
      lidFrame: getRoundedBox(1.44, 0.14, 1.48, 0.06, 3),
      winGlass: getRoundedBox(0.94, 0.06, 0.8, 0.025, 2),
      lidCross: getLidCrossGeo(),
      blankTote: getRoundedBox(1.0, 0.7, 1.0, 0.12, 3),
    }),
    []
  );

  useEffect(() => {
    registerAnimRefs(id, {
      type: 'rolling',
      rotator: bowlRef.current,
      innerGear: innerGearRef.current,
      slideBlock: null,
      doorPivot: doorPivotRef.current,
      stockMesh: stockMeshRef.current,
      ring: ringRef.current,
    });
    return () => registerAnimRefs(id, null);
  }, [id, registerAnimRefs]);

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    selectMachine(id, false);
  };

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHoveredId(id);
    document.body.style.cursor = 'pointer';
  };

  const handlePointerOut = () => {
    setHoveredId(null);
    document.body.style.cursor = 'auto';
  };

  return (
    <group position={[x, 0, z]}>
      {/* Elongated Floor Safety Bay Outline */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.014, 0]}>
        <primitive object={GEOS.rlBayPadPlane} attach="geometry" />
        <meshBasicMaterial map={stationPadTex} transparent opacity={isDimmed ? 0.25 : 0.85} depthWrite={false} />
      </mesh>

      {/* Openable Rounded Top Cover with Glossy 4-Pane Inspection Window */}
      <group ref={doorPivotRef} position={[-0.72, 1.58, -0.74]}>
        <mesh position={[0, 0.05, 0.74]} geometry={geos.lidFrame} material={MATS.rlGreen} />
        <mesh position={[0, 0.12, 0.74]} geometry={geos.winGlass} material={MATS.glassPane} />
        <mesh geometry={geos.lidCross} material={MATS.darkSteel} />
      </group>

      {/* Internal Thread Rolling Dies */}
      <mesh ref={innerGearRef} position={[-0.72, 1.38, 0]} rotation={[0, 0, Math.PI / 2]} material={MATS.chromeMetal}>
        <cylinderGeometry args={[0.26, 0.26, 0.62, 18]} />
      </mesh>

      {/* Vibrating Stainless-Steel Bowl Feeder */}
      <mesh ref={bowlRef} position={[1.02, 2.02, -0.16]} geometry={geos.bowl} material={MATS.chromeMetal} />

      {/* 3-Tier Capsule Andon Signal Beacon */}
      <group position={[0.22, 2.32, -0.34]} rotation={[0.18, 0, 0]}>
        <group position={[0.24, 0.26, -0.02]}>
          <mesh position={[0, 0.33, 0]} geometry={GEOS.andonSeg} material={status === 'maint' ? ANDON_MATS.redOn : ANDON_MATS.off} />
          <mesh position={[0, 0.17, 0]} geometry={GEOS.andonSeg} material={status === 'standby' ? ANDON_MATS.amberOn : ANDON_MATS.off} />
          <mesh position={[0, 0.01, 0]} geometry={GEOS.andonSeg} material={status === 'running' ? ANDON_MATS.greenOn : ANDON_MATS.off} />
        </group>
      </group>

      {/* Input Blank Baut Blue Tote (+X side) */}
      <mesh ref={stockMeshRef} position={[2.65, 0.62, 0]} geometry={geos.blankTote} material={MATS.toteBlue} castShadow />

      {/* Top-Facing Rounded Code Badge (RL-11 .. RL-26) */}
      {labelsVisible && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-0.72, 1.82, 0.02]}>
          <primitive object={GEOS.rlBadgePlane} attach="geometry" />
          <meshBasicMaterial map={badgeTex} transparent opacity={isDimmed ? 0.3 : 1} />
        </mesh>
      )}

      {/* Selection / Hover Rectangular Floor Frames */}
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]} visible={isSelected}>
        <primitive object={GEOS.rlSelectionFrame} attach="geometry" />
        <meshBasicMaterial color={0x3b82f6} side={THREE.DoubleSide} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.024, 0]} visible={isHovered}>
        <primitive object={GEOS.rlHoverFrame} attach="geometry" />
        <meshBasicMaterial color={0x38bdf8} transparent opacity={0.75} side={THREE.DoubleSide} />
      </mesh>

      {/* Full-Station Clickable Hitbox */}
      <mesh
        position={[0, 1.3, 0]}
        onClick={handleClick}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
      >
        <boxGeometry args={[7.4, 2.6, 2.8]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
});
