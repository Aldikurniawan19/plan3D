import { memo, useEffect, useMemo, useRef } from 'react';
import { ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import type { MachineConfig } from '../../types/plant';
import { usePlantStore } from '../../store/usePlantStore';
import { ANDON_MATS, GEOS, MATS, getRoundedBox } from '../../three/materials';
import { mergeTransformedGeometries } from '../../three/geometryUtils';
import { getBadgeTexture, getBayPadTexture } from '../../three/textures';

export interface MachineAnimRefs {
  type: 'heading' | 'rolling';
  rotator: THREE.Object3D | null;
  innerGear: THREE.Object3D | null;
  slideBlock: THREE.Object3D | null;
  doorPivot: THREE.Object3D | null;
  stockMesh: THREE.Object3D | null;
  ring: THREE.Object3D | null;
}

interface Props {
  config: MachineConfig;
  registerAnimRefs: (id: string, refs: MachineAnimRefs | null) => void;
}

// Shared merged flywheel geometry for all 18 Cold Heading machines
let sharedFlywheelRedGeo: THREE.BufferGeometry | null = null;
function getFlywheelRedGeo(): THREE.BufferGeometry {
  if (sharedFlywheelRedGeo) return sharedFlywheelRedGeo;
  const rim = new THREE.TorusGeometry(0.5, 0.11, 14, 24);
  const spoke = getRoundedBox(0.92, 0.1, 0.09, 0.04, 2);
  sharedFlywheelRedGeo = mergeTransformedGeometries([
    { geo: rim },
    { geo: spoke },
    { geo: spoke, rot: [0, 0, Math.PI / 2] },
  ]);
  rim.dispose();
  return sharedFlywheelRedGeo;
}

let sharedFlywheelHubGeo: THREE.BufferGeometry | null = null;
function getFlywheelHubGeo(): THREE.BufferGeometry {
  if (sharedFlywheelHubGeo) return sharedFlywheelHubGeo;
  const cyl = new THREE.CylinderGeometry(0.16, 0.16, 0.18, 16);
  const cap = new THREE.SphereGeometry(0.14, 12, 10);
  sharedFlywheelHubGeo = mergeTransformedGeometries([
    { geo: cyl, rot: [Math.PI / 2, 0, 0] },
    { geo: cap, pos: [0, 0, -0.09] },
  ]);
  cyl.dispose();
  cap.dispose();
  return sharedFlywheelHubGeo;
}

export const ColdHeadingMachine = memo(function ColdHeadingMachine({ config, registerAnimRefs }: Props) {
  const { id, x, z } = config;
  const labelsVisible = usePlantStore((s) => s.labelsVisible);
  const isSelected = usePlantStore((s) => s.selectedId === id);
  const isHovered = usePlantStore((s) => s.hoveredId === id && s.selectedId !== id);
  const isDimmed = usePlantStore((s) => s.filterMode !== 'all' && s.filterMode !== 'heading');
  const status = usePlantStore((s) => s.machineSummary[id]?.status ?? config.initialStatus);

  const selectMachine = usePlantStore((s) => s.selectMachine);
  const setHoveredId = usePlantStore((s) => s.setHoveredId);

  const flywheelRef = useRef<THREE.Group>(null);
  const innerGearRef = useRef<THREE.Mesh>(null);
  const slideBlockRef = useRef<THREE.Mesh>(null);
  const doorPivotRef = useRef<THREE.Group>(null);
  const stockMeshRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  const badgeTex = useMemo(() => getBadgeTexture(id, '#34D399'), [id]);
  const bayPadTex = useMemo(() => getBayPadTexture(id, 'rgba(52, 211, 153, 0.58)'), [id]);

  const geos = useMemo(
    () => ({
      flywheelRed: getFlywheelRedGeo(),
      flywheelHub: getFlywheelHubGeo(),
      slideBlock: getRoundedBox(0.48, 0.36, 0.46, 0.09, 3),
      doorPanel: getRoundedBox(0.78, 0.74, 0.07, 0.03, 2),
    }),
    []
  );

  useEffect(() => {
    registerAnimRefs(id, {
      type: 'heading',
      rotator: flywheelRef.current,
      innerGear: innerGearRef.current,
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
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-0.2, 0.014, 0]}>
        <primitive object={GEOS.bayPadPlane} attach="geometry" />
        <meshBasicMaterial map={bayPadTex} transparent opacity={isDimmed ? 0.25 : 0.85} depthWrite={false} />
      </mesh>

      {/* Animated Spoked Red Flywheel */}
      <group ref={flywheelRef} position={[-0.55, 1.56, -0.82]}>
        <mesh geometry={geos.flywheelRed} material={MATS.accentRed} />
        <mesh geometry={geos.flywheelHub} material={MATS.chromeMetal} />
      </group>

      {/* Animated Punch Slide Block */}
      <mesh ref={slideBlockRef} position={[0.55, 1.39, 0]} geometry={geos.slideBlock} material={MATS.chromeMetal} />

      {/* Openable Rounded Service Door */}
      <group ref={doorPivotRef} position={[-0.42, 0.92, 0.76]}>
        <mesh position={[0.38, 0, 0]} geometry={geos.doorPanel} material={MATS.hdGreen} />
        <mesh position={[0.68, 0, 0.05]} material={MATS.chromeMetal}>
          <capsuleGeometry args={[0.028, 0.14, 6, 10]} />
        </mesh>
        <mesh position={[0.38, 0.18, 0.04]} material={MATS.safetyYellow}>
          <planeGeometry args={[0.26, 0.12]} />
        </mesh>
      </group>

      {/* Internal Gear Visible When Service Door Opens */}
      <mesh ref={innerGearRef} position={[-0.04, 0.92, 0.65]} rotation={[Math.PI / 2, 0, 0]} material={MATS.chromeMetal}>
        <cylinderGeometry args={[0.22, 0.22, 0.14, 16]} />
      </mesh>

      {/* Dynamic Wire Stock Coil */}
      <mesh
        ref={stockMeshRef}
        position={[-1.85, 0.94, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        geometry={GEOS.wireCoilTorus}
        material={MATS.wireCoil}
        castShadow
      />

      {/* 3-Tier Capsule Andon Signal Tower (Shared Materials) */}
      <group position={[-1.05, 1.76, -0.52]}>
        <mesh position={[0, 0.93, 0]} geometry={GEOS.andonSeg} material={status === 'maint' ? ANDON_MATS.redOn : ANDON_MATS.off} />
        <mesh position={[0, 0.77, 0]} geometry={GEOS.andonSeg} material={status === 'standby' ? ANDON_MATS.amberOn : ANDON_MATS.off} />
        <mesh position={[0, 0.61, 0]} geometry={GEOS.andonSeg} material={status === 'running' ? ANDON_MATS.greenOn : ANDON_MATS.off} />
      </group>

      {/* Top-Facing Rounded Code Badge */}
      {labelsVisible && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-0.26, 1.97, 0]}>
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
        position={[-0.2, 1.2, 0]}
        onClick={handleClick}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
      >
        <boxGeometry args={[4.4, 2.4, 2.0]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
});
