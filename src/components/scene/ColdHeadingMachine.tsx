import { memo, useEffect, useMemo, useRef } from 'react';
import { ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import type { MachineConfig } from '../../types/plant';
import { usePlantStore } from '../../store/usePlantStore';
import { ANDON_MATS, GEOS, MATS, getRoundedBox } from '../../three/materials';
import {
  GeometryPart,
  mergeTransformedGeometries,
  pushBoltMoundParts,
  pushHollowBoltBinParts,
  pushWoodPalletParts,
} from '../../three/geometryUtils';
import {
  getAfterHeadingPadTexture,
  getBadgeTexture,
  getHdStationPadTexture,
} from '../../three/textures';
import { HeadingOperator, OperatorAnimRefs, OperatorPose } from './HeadingOperator';
import { MachineWorkstationDesk } from './MachineWorkstationDesk';
import type { RollingOperatorAnimRefs } from './RollingOperator';

export interface RollingProcessAnimRefs {
  feedBolts: (THREE.Object3D | null)[];
  rollingBlank: THREE.Object3D | null;
  rollingPolished: THREE.Object3D | null;
  chuteBolts: (THREE.Object3D | null)[];
  oilStream: THREE.Object3D | null;
  oilDrops: (THREE.Object3D | null)[];
  oilPool: THREE.Object3D | null;
  hotspotRing: THREE.Object3D | null;
}

export interface MachineAnimRefs {
  type: 'heading' | 'rolling';
  rotator: THREE.Object3D | null;
  innerGear: THREE.Object3D | null;
  slideBlock: THREE.Object3D | null;
  doorPivot: THREE.Object3D | null;
  stockMesh: THREE.Object3D | null;
  ring: THREE.Object3D | null;
  operator?: OperatorAnimRefs;
  rollingOperator?: RollingOperatorAnimRefs;
  rollingProcess?: RollingProcessAnimRefs;
}

const OPERATOR_LAYOUT: Record<
  string,
  { pos: [number, number, number]; rotY: number; basePose: OperatorPose }
> = {
  'HD-1': { pos: [-1.82, 0, 1.42], rotY: 2.38, basePose: 'inspect' },
  'HD-2': { pos: [1.42, 0, -1.62], rotY: 0.0, basePose: 'hmi' },
  'HD-3': { pos: [-1.88, 0, -1.62], rotY: 0.0, basePose: 'checkBox' },
  'HD-4': { pos: [-1.82, 0, 1.42], rotY: 2.45, basePose: 'inspect' },
  'HD-5': { pos: [1.42, 0, -1.62], rotY: -0.05, basePose: 'hmi' },
  'HD-6': { pos: [-1.52, 0, 1.48], rotY: 2.65, basePose: 'maint' },
};

interface Props {
  config: MachineConfig;
  registerAnimRefs: (id: string, refs: MachineAnimRefs | null) => void;
}

// Shared merged flywheel geometry for all 6 Cold Heading machines
let sharedFlywheelRedGeo: THREE.BufferGeometry | null = null;
function getFlywheelRedGeo(): THREE.BufferGeometry {
  if (sharedFlywheelRedGeo) return sharedFlywheelRedGeo;
  const rim = new THREE.TorusGeometry(0.54, 0.11, 14, 26);
  const spoke = getRoundedBox(1.0, 0.095, 0.09, 0.04, 2);
  sharedFlywheelRedGeo = mergeTransformedGeometries([
    { geo: rim },
    { geo: spoke },
    { geo: spoke, rot: [0, 0, Math.PI / 3] },
    { geo: spoke, rot: [0, 0, (2 * Math.PI) / 3] },
  ]);
  rim.dispose();
  return sharedFlywheelRedGeo;
}

// Occupied aisle-edge AFTER HEADING slots per HD unit (some units/slots left empty so floor label "AFTER HEADING" is clearly visible)
const AFTER_HEADING_BOX_SLOTS: Record<string, readonly number[]> = {
  'HD-1': [],
  'HD-2': [-0.46, 0.0],
  'HD-3': [-0.46],
  'HD-4': [],
  'HD-5': [-0.46, 0.46],
  'HD-6': [],
};

interface AisleStagingBoxGeos {
  fullPalletWood: THREE.BufferGeometry;
  blue: THREE.BufferGeometry;
  dark: THREE.BufferGeometry;
  chrome: THREE.BufferGeometry;
  silver: THREE.BufferGeometry;
  floorLabelPlane: THREE.BufferGeometry;
}

let sharedAisleBoxGeos: AisleStagingBoxGeos | null = null;
function getAisleStagingBoxGeos(): AisleStagingBoxGeos {
  if (sharedAisleBoxGeos) return sharedAisleBoxGeos;

  const woodParts: GeometryPart[] = [];
  const blueParts: GeometryPart[] = [];
  const darkParts: GeometryPart[] = [];
  const chromeParts: GeometryPart[] = [];
  const silverParts: GeometryPart[] = [];

  // Single full-length wooden pallet spanning the entire yellow AFTER HEADING bay (even if only 1 box sits on it)
  const deckY = pushWoodPalletParts(woodParts, {
    cx: 0,
    cz: 0,
    w: 0.64,
    d: 1.44,
    h: 0.125,
    slatAxis: 'z',
    slatCount: 4,
  });
  const m = pushHollowBoltBinParts(blueParts, darkParts, {
    cx: 0,
    bottomY: deckY,
    cz: 0,
    w: 0.54,
    h: 0.38,
    d: 0.42,
  });
  pushBoltMoundParts(chromeParts, silverParts, {
    cx: 0,
    baseY: deckY + 0.2,
    cz: 0,
    w: m.innerW,
    d: m.innerD,
    moundH: 0.06,
    boltCount: 28,
    seed: 59,
    boltScale: 0.82,
    recessedRect: true,
  });

  sharedAisleBoxGeos = {
    fullPalletWood: mergeTransformedGeometries(woodParts),
    blue: mergeTransformedGeometries(blueParts),
    dark: mergeTransformedGeometries(darkParts),
    chrome: mergeTransformedGeometries(chromeParts),
    silver: mergeTransformedGeometries(silverParts),
    floorLabelPlane: new THREE.PlaneGeometry(1.48, 0.66),
  };
  return sharedAisleBoxGeos;
}

let sharedFlywheelHubGeo: THREE.BufferGeometry | null = null;
function getFlywheelHubGeo(): THREE.BufferGeometry {
  if (sharedFlywheelHubGeo) return sharedFlywheelHubGeo;
  const cyl = new THREE.CylinderGeometry(0.17, 0.17, 0.2, 16);
  const cap = new THREE.SphereGeometry(0.15, 12, 10);
  sharedFlywheelHubGeo = mergeTransformedGeometries([
    { geo: cyl, rot: [Math.PI / 2, 0, 0] },
    { geo: cap, pos: [0, 0, 0.1] },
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
  const focusMachineSide = usePlantStore((s) => s.focusMachineSide);
  const setHoveredId = usePlantStore((s) => s.setHoveredId);

  const flywheelRef = useRef<THREE.Group>(null);
  const innerGearRef = useRef<THREE.Mesh>(null);
  const slideBlockRef = useRef<THREE.Mesh>(null);
  const doorPivotRef = useRef<THREE.Group>(null);
  const stockMeshRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const opTorsoRef = useRef<THREE.Group>(null);
  const opHeadRef = useRef<THREE.Group>(null);
  const opRightArmRef = useRef<THREE.Group>(null);

  const opCfg = OPERATOR_LAYOUT[id] ?? { pos: [-1.82, 0, 1.42] as [number, number, number], rotY: 2.38, basePose: 'inspect' as OperatorPose };
  const opPose: OperatorPose = status === 'maint' ? 'maint' : opCfg.basePose;

  const badgeTex = useMemo(() => getBadgeTexture(id, '#34D399'), [id]);
  const stationPadTex = useMemo(() => getHdStationPadTexture(id), [id]);
  const afterHeadingTex = useMemo(() => getAfterHeadingPadTexture(), []);
  const aisleBoxGeos = useMemo(() => getAisleStagingBoxGeos(), []);
  const occupiedAisleSlots = AFTER_HEADING_BOX_SLOTS[id] ?? [];

  const geos = useMemo(
    () => ({
      flywheelRed: getFlywheelRedGeo(),
      flywheelHub: getFlywheelHubGeo(),
      slideBlock: getRoundedBox(0.56, 0.38, 0.52, 0.09, 3),
      doorPanel: getRoundedBox(0.84, 0.74, 0.07, 0.03, 2),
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
      operator: {
        pose: opPose,
        torso: opTorsoRef.current,
        head: opHeadRef.current,
        rightArm: opRightArmRef.current,
      },
    });
    return () => registerAnimRefs(id, null);
  }, [id, opPose, registerAnimRefs]);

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
    <group position={[x, 0, z]} rotation={[0, Math.PI, 0]}>
      {/* Elongated Floor Station Pad covering AFTER HEADING Bay + Material Stand + Good Boxes + HD Body + NG Box */}
      <mesh rotation={[-Math.PI / 2, 0, Math.PI]} position={[-2.15, 0.013, -0.05]}>
        <primitive object={GEOS.hdBayPadPlane} attach="geometry" />
        <meshBasicMaterial map={stationPadTex} transparent opacity={isDimmed ? 0.25 : 0.85} depthWrite={false} />
      </mesh>

      {/* Painted Floor Label "AFTER HEADING" inside the aisle-edge yellow staging frame */}
      <mesh rotation={[-Math.PI / 2, 0, -Math.PI / 2]} position={[-9.55, 0.017, 0]}>
        <primitive object={aisleBoxGeos.floorLabelPlane} attach="geometry" />
        <meshBasicMaterial map={afterHeadingTex} transparent opacity={isDimmed ? 0.35 : 0.95} depthWrite={false} />
      </mesh>

      {/* Full-length Dark Wooden Pallet spanning the entire yellow bay whenever 1+ box is staged (matches factory photo) */}
      {occupiedAisleSlots.length > 0 && (
        <mesh
          position={[-9.55, 0, 0]}
          geometry={aisleBoxGeos.fullPalletWood}
          material={MATS.palletWoodDark}
          castShadow
          receiveShadow
        />
      )}

      {/* Partial Hollow Blue Boxes seated atop the full wooden pallet (empty bays keep floor label "AFTER HEADING" visible) */}
      {occupiedAisleSlots.map((slotZ) => (
        <group key={`ah-box-${slotZ}`} position={[-9.55, 0, slotZ]}>
          <mesh geometry={aisleBoxGeos.blue} material={MATS.toteBlue} castShadow receiveShadow />
          <mesh geometry={aisleBoxGeos.dark} material={MATS.darkSteel} />
          <mesh geometry={aisleBoxGeos.chrome} material={MATS.chromeMetal} />
          <mesh geometry={aisleBoxGeos.silver} material={MATS.silverMetal} />
        </group>
      ))}

      {/* Animated Spoked Red Flywheel at Rear-East End of Machine (matching CAD wheel symbol) */}
      <group position={[3.68, 1.38, 0.42]} rotation={[0, Math.PI / 2, 0]}>
        <group ref={flywheelRef}>
          <mesh geometry={geos.flywheelRed} material={MATS.accentRed} castShadow />
          <mesh geometry={geos.flywheelHub} material={MATS.chromeMetal} />
        </group>
      </group>

      {/* Animated Reciprocating Punch Slide Block */}
      <mesh ref={slideBlockRef} position={[-0.78, 1.54, 0.12]} geometry={geos.slideBlock} material={MATS.chromeMetal} />

      {/* Openable Rounded Service Door on South Side of Front Body */}
      <group ref={doorPivotRef} position={[-0.86, 0.94, 1.06]}>
        <mesh position={[0.42, 0, 0]} geometry={geos.doorPanel} material={MATS.hdGreen} />
        <mesh position={[0.74, 0, 0.05]} material={MATS.chromeMetal}>
          <capsuleGeometry args={[0.028, 0.15, 6, 10]} />
        </mesh>
        <mesh position={[0.42, 0.18, 0.04]} material={MATS.safetyYellow}>
          <planeGeometry args={[0.28, 0.12]} />
        </mesh>
      </group>

      {/* Internal Gear Visible When Service Door Opens */}
      <mesh ref={innerGearRef} position={[-0.45, 0.94, 0.95]} rotation={[Math.PI / 2, 0, 0]} material={MATS.chromeMetal}>
        <cylinderGeometry args={[0.24, 0.24, 0.14, 16]} />
      </mesh>

      {/* Dynamic Multi-Strand Coiled Wire Rod seated on the Green Circular Material/Rolling Stand (local X = -6.6) */}
      <mesh
        ref={stockMeshRef}
        position={[-6.6, 0.21, 0]}
        geometry={GEOS.hdWireCoilBundle}
        material={Number(id.slice(-1)) % 2 === 1 ? MATS.wireCoil45k : MATS.wireCoil35k}
        castShadow
      />

      {/* 3-Tier Capsule Andon Signal Tower */}
      <group position={[2.32, 2.0, -0.32]}>
        <mesh position={[0, 0.97, 0]} geometry={GEOS.andonSeg} material={status === 'maint' ? ANDON_MATS.redOn : ANDON_MATS.off} />
        <mesh position={[0, 0.81, 0]} geometry={GEOS.andonSeg} material={status === 'standby' ? ANDON_MATS.amberOn : ANDON_MATS.off} />
        <mesh position={[0, 0.65, 0]} geometry={GEOS.andonSeg} material={status === 'running' ? ANDON_MATS.greenOn : ANDON_MATS.off} />
      </group>

      {/* Top-Facing Rounded Code Badge (HD-1 .. HD-6), counter-rotated so text stays upright */}
      {labelsVisible && (
        <mesh rotation={[-Math.PI / 2, 0, Math.PI]} position={[1.15, 2.09, 0.18]}>
          <primitive object={GEOS.hdBadgePlane} attach="geometry" />
          <meshBasicMaterial map={badgeTex} transparent opacity={isDimmed ? 0.3 : 1} />
        </mesh>
      )}

      {/* Selection / Hover Rectangular Floor Frames */}
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[-2.15, 0.026, -0.05]} visible={isSelected}>
        <primitive object={GEOS.hdSelectionFrame} attach="geometry" />
        <meshBasicMaterial color={0x3b82f6} side={THREE.DoubleSide} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-2.15, 0.025, -0.05]} visible={isHovered}>
        <primitive object={GEOS.hdHoverFrame} attach="geometry" />
        <meshBasicMaterial color={0x38bdf8} transparent opacity={0.75} side={THREE.DoubleSide} />
      </mesh>

      {/* Pixar-styled Machine Operator assigned to this Cold Heading unit */}
      <HeadingOperator
        position={opCfg.pos}
        rotationY={opCfg.rotY}
        pose={opPose}
        torsoRef={opTorsoRef}
        headRef={opHeadRef}
        rightArmRef={opRightArmRef}
      />

      {/* Kaizen/5S Operator Workstation Desk (flush with front edge of machine beside output box, facing East +X aisle) */}
      <MachineWorkstationDesk position={[-1.13, 0, -1.68]} rotationY={-Math.PI / 2} />

      {/* Full-Station Clickable Hitbox */}
      <mesh
        position={[-2.15, 1.25, -0.05]}
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
      >
        <boxGeometry args={[16.2, 2.5, 4.3]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
});
