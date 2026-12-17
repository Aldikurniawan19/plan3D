import { memo, useEffect, useMemo, useRef } from 'react';
import { ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import type { MachineConfig } from '../../types/plant';
import { usePlantStore } from '../../store/usePlantStore';
import { ANDON_MATS, GEOS, MATS, getRoundedBox } from '../../three/materials';
import { GeometryPart, mergeTransformedGeometries } from '../../three/geometryUtils';
import { getBadgeTexture, getRlStationPadTexture } from '../../three/textures';
import type { MachineAnimRefs } from './ColdHeadingMachine';

interface Props {
  config: MachineConfig;
  registerAnimRefs: (id: string, refs: MachineAnimRefs | null) => void;
}

// Shared merged stainless-steel vibratory hopper bowl + 4 rim clamp thumb-bolts
let sharedBowlGeo: THREE.BufferGeometry | null = null;
function getMergedBowlGeo(): THREE.BufferGeometry {
  if (sharedBowlGeo) return sharedBowlGeo;
  const bed = new THREE.CylinderGeometry(0.33, 0.28, 0.08, 16);
  const cone = new THREE.SphereGeometry(0.12, 12, 10);
  const clampStem = new THREE.CylinderGeometry(0.018, 0.018, 0.13, 8);
  const clampWing = getRoundedBox(0.085, 0.025, 0.028, 0.008, 2);

  const parts: GeometryPart[] = [
    { geo: GEOS.rlBowl },
    { geo: bed, pos: [0, -0.05, 0] },
    { geo: cone, pos: [0, 0.02, 0] },
  ];
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + Math.PI / 4;
    const rx = Math.cos(ang) * 0.45;
    const rz = Math.sin(ang) * 0.45;
    parts.push({ geo: clampStem, pos: [rx, 0.28, rz] });
    parts.push({ geo: clampWing, pos: [rx, 0.34, rz], rot: [0, -ang, 0] });
  }

  sharedBowlGeo = mergeTransformedGeometries(parts);
  bed.dispose();
  cone.dispose();
  clampStem.dispose();
  return sharedBowlGeo;
}

// Shared bright-orange 5-spoked industrial flywheel matching the reference photo
let sharedRlFlywheelOrangeGeo: THREE.BufferGeometry | null = null;
function getRlFlywheelOrangeGeo(): THREE.BufferGeometry {
  if (sharedRlFlywheelOrangeGeo) return sharedRlFlywheelOrangeGeo;
  const rim = new THREE.TorusGeometry(0.425, 0.062, 12, 26);
  const hub = new THREE.CylinderGeometry(0.145, 0.145, 0.135, 16);
  const spoke = getRoundedBox(0.3, 0.09, 0.072, 0.026, 2);

  const parts: GeometryPart[] = [
    { geo: rim },
    { geo: hub, rot: [Math.PI / 2, 0, 0] },
  ];
  for (let i = 0; i < 5; i++) {
    const ang = (i * Math.PI * 2) / 5;
    parts.push({
      geo: spoke,
      pos: [Math.cos(ang) * 0.25, Math.sin(ang) * 0.25, 0],
      rot: [0, 0, ang],
    });
  }

  sharedRlFlywheelOrangeGeo = mergeTransformedGeometries(parts);
  rim.dispose();
  hub.dispose();
  return sharedRlFlywheelOrangeGeo;
}

let sharedRlFlywheelCapGeo: THREE.BufferGeometry | null = null;
function getRlFlywheelCapGeo(): THREE.BufferGeometry {
  if (sharedRlFlywheelCapGeo) return sharedRlFlywheelCapGeo;
  const axle = new THREE.CylinderGeometry(0.068, 0.068, 0.18, 12);
  sharedRlFlywheelCapGeo = mergeTransformedGeometries([
    { geo: axle, rot: [Math.PI / 2, 0, 0] },
  ]);
  axle.dispose();
  return sharedRlFlywheelCapGeo;
}

export const ThreadRollingMachine = memo(function ThreadRollingMachine({ config, registerAnimRefs }: Props) {
  const { id, x, z } = config;
  const labelsVisible = usePlantStore((s) => s.labelsVisible);
  const isSelected = usePlantStore((s) => s.selectedId === id);
  const isHovered = usePlantStore((s) => s.hoveredId === id && s.selectedId !== id);
  const isDimmed = usePlantStore((s) => s.filterMode !== 'all' && s.filterMode !== 'rolling');
  const status = usePlantStore((s) => s.machineSummary[id]?.status ?? config.initialStatus);

  const selectMachine = usePlantStore((s) => s.selectMachine);
  const focusMachineSide = usePlantStore((s) => s.focusMachineSide);
  const setHoveredId = usePlantStore((s) => s.setHoveredId);

  const bowlRef = useRef<THREE.Mesh>(null);
  const flywheelRef = useRef<THREE.Group>(null);
  const slideBlockRef = useRef<THREE.Mesh>(null);
  const doorPivotRef = useRef<THREE.Group>(null);
  const stockMeshRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  const badgeTex = useMemo(() => getBadgeTexture(id, '#60A5FA'), [id]);
  const stationPadTex = useMemo(() => getRlStationPadTexture(id), [id]);

  const geos = useMemo(
    () => ({
      bowl: getMergedBowlGeo(),
      flywheelOrange: getRlFlywheelOrangeGeo(),
      flywheelCap: getRlFlywheelCapGeo(),
      slideDie: getRoundedBox(0.62, 0.22, 0.18, 0.03, 2),
      serviceCover: getRoundedBox(0.82, 0.08, 0.58, 0.03, 2),
      blankTote: getRoundedBox(1.0, 0.7, 1.0, 0.12, 3),
    }),
    []
  );

  useEffect(() => {
    registerAnimRefs(id, {
      type: 'rolling',
      rotator: bowlRef.current,
      innerGear: flywheelRef.current,
      slideBlock: slideBlockRef.current,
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

  const handleDoubleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    selectMachine(id, false);
    focusMachineSide(id, true);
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

      {/* Exposed Spinning Bright-Orange 5-Spoked Flywheel inside Curved Green Belt-Guard */}
      <group ref={flywheelRef} position={[-0.98, 1.66, -0.44]}>
        <mesh geometry={geos.flywheelOrange} material={MATS.rlFlywheelOrange} castShadow />
        <mesh geometry={geos.flywheelCap} material={MATS.chromeMetal} />
      </group>

      {/* Reciprocating Chrome Flat-Die Slide Carriage inside Central Rolling Bed */}
      <mesh
        ref={slideBlockRef}
        position={[-0.14, 1.33, -0.04]}
        geometry={geos.slideDie}
        material={MATS.chromeMetal}
      />

      {/* Openable Top Service Cover atop Crank Drive Head */}
      <group ref={doorPivotRef} position={[-0.46, 1.82, -0.74]}>
        <mesh position={[0, 0.04, 0.3]} geometry={geos.serviceCover} material={MATS.rlGreen} />
      </group>

      {/* Vibrating Stainless-Steel Rotary Hopper Bowl + 4 Rim Clamp Bolts */}
      <mesh
        ref={bowlRef}
        position={[1.44, 1.9, -0.06]}
        geometry={geos.bowl}
        material={MATS.chromeMetal}
        castShadow
      />

      {/* 3-Tier Capsule Andon Signal Beacon beside Tall White Control Panel */}
      <group position={[0.28, 2.6, -0.78]}>
        <mesh position={[0, 0.35, 0]} geometry={GEOS.andonSeg} material={status === 'maint' ? ANDON_MATS.redOn : ANDON_MATS.off} />
        <mesh position={[0, 0.19, 0]} geometry={GEOS.andonSeg} material={status === 'standby' ? ANDON_MATS.amberOn : ANDON_MATS.off} />
        <mesh position={[0, 0.03, 0]} geometry={GEOS.andonSeg} material={status === 'running' ? ANDON_MATS.greenOn : ANDON_MATS.off} />
      </group>

      {/* Input Blank Baut Blue Tote (+X side) */}
      <mesh ref={stockMeshRef} position={[2.65, 0.62, 0]} geometry={geos.blankTote} material={MATS.toteBlue} castShadow />

      {/* Top-Facing Rounded Code Badge (RL-11 .. RL-26) */}
      {labelsVisible && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-0.46, 1.94, -0.44]}>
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
        position={[0, 1.35, 0]}
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
      >
        <boxGeometry args={[7.4, 2.7, 2.8]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
});
