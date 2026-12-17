import { memo, useEffect, useMemo, useRef } from 'react';
import { ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import type { MachineConfig } from '../../types/plant';
import { usePlantStore } from '../../store/usePlantStore';
import { ANDON_MATS, GEOS, MATS, getRoundedBox } from '../../three/materials';
import { mergeTransformedGeometries } from '../../three/geometryUtils';
import { getBadgeTexture, getBayPadTexture } from '../../three/textures';
import type { MachineAnimRefs } from './ColdHeadingMachine';

interface Props {
  config: MachineConfig;
  registerAnimRefs: (id: string, refs: MachineAnimRefs | null) => void;
}

// Shared merged bowl center insert + crossbars for all 18 Thread Rolling machines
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
  const barH = getRoundedBox(0.78, 0.06, 0.05, 0.02, 2);
  const barV = getRoundedBox(0.05, 0.06, 0.74, 0.02, 2);
  sharedLidFrameCrossGeo = mergeTransformedGeometries([
    { geo: barH, pos: [0, 0.135, 0.7] },
    { geo: barV, pos: [0, 0.135, 0.7] },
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
  const bayPadTex = useMemo(() => getBayPadTexture(id, 'rgba(96, 165, 250, 0.58)'), [id]);

  const geos = useMemo(
    () => ({
      bowl: getMergedBowlGeo(),
      lidFrame: getRoundedBox(1.22, 0.14, 1.42, 0.06, 3),
      winGlass: getRoundedBox(0.78, 0.06, 0.74, 0.025, 2),
      lidCross: getLidCrossGeo(),
      blankTote: getRoundedBox(0.92, 0.72, 0.92, 0.12, 3),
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
      {/* Floor Safety Bay Outline */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.2, 0.014, 0]}>
        <primitive object={GEOS.bayPadPlane} attach="geometry" />
        <meshBasicMaterial map={bayPadTex} transparent opacity={isDimmed ? 0.25 : 0.85} depthWrite={false} />
      </mesh>

      {/* Openable Rounded Top Cover with Glossy 4-Pane Inspection Window */}
      <group ref={doorPivotRef} position={[-0.48, 1.54, -0.7]}>
        <mesh position={[0, 0.05, 0.7]} geometry={geos.lidFrame} material={MATS.rlGreen} />
        <mesh position={[0, 0.12, 0.7]} geometry={geos.winGlass} material={MATS.glassPane} />
        <mesh geometry={geos.lidCross} material={MATS.darkSteel} />
      </group>

      {/* Internal Thread Rolling Dies */}
      <mesh ref={innerGearRef} position={[-0.48, 1.34, 0]} rotation={[0, 0, Math.PI / 2]} material={MATS.chromeMetal}>
        <cylinderGeometry args={[0.25, 0.25, 0.54, 18]} />
      </mesh>

      {/* Vibrating Stainless-Steel Bowl Feeder */}
      <mesh ref={bowlRef} position={[0.66, 1.98, -0.18]} geometry={geos.bowl} material={MATS.chromeMetal} />

      {/* 3-Tier Capsule Andon Signal Beacon (Shared Materials) */}
      <group position={[0.05, 2.28, -0.32]} rotation={[0.18, 0, 0]}>
        <group position={[0.24, 0.26, -0.02]}>
          <mesh position={[0, 0.33, 0]} geometry={GEOS.andonSeg} material={status === 'maint' ? ANDON_MATS.redOn : ANDON_MATS.off} />
          <mesh position={[0, 0.17, 0]} geometry={GEOS.andonSeg} material={status === 'standby' ? ANDON_MATS.amberOn : ANDON_MATS.off} />
          <mesh position={[0, 0.01, 0]} geometry={GEOS.andonSeg} material={status === 'running' ? ANDON_MATS.greenOn : ANDON_MATS.off} />
        </group>
      </group>

      {/* Dynamic Blank Baut Blue Tote */}
      <mesh ref={stockMeshRef} position={[1.75, 0.6, 0]} geometry={geos.blankTote} material={MATS.toteBlue} castShadow />

      {/* Top-Facing Rounded Code Badge */}
      {labelsVisible && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-0.48, 1.76, 0.02]}>
          <primitive object={GEOS.badgePlane} attach="geometry" />
          <meshBasicMaterial map={badgeTex} transparent opacity={isDimmed ? 0.3 : 1} />
        </mesh>
      )}

      {/* Selection / Hover Floor Rings */}
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]} visible={isSelected}>
        <primitive object={GEOS.selectionRing} attach="geometry" />
        <meshBasicMaterial color={0x3b82f6} side={THREE.DoubleSide} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.024, 0]} visible={isHovered}>
        <primitive object={GEOS.hoverRing} attach="geometry" />
        <meshBasicMaterial color={0x38bdf8} transparent opacity={0.75} side={THREE.DoubleSide} />
      </mesh>

      {/* Clickable Hitbox */}
      <mesh
        position={[0.2, 1.3, 0]}
        onClick={handleClick}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
      >
        <boxGeometry args={[4.3, 2.6, 2.0]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
});
