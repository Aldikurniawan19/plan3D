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
  getAfterRollingPadTexture,
  getBadgeTexture,
  getRlStationPadTexture,
} from '../../three/textures';
import type { MachineAnimRefs } from './ColdHeadingMachine';
import { MachineWorkstationDesk } from './MachineWorkstationDesk';
import { RollingOperator } from './RollingOperator';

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

interface RollingProcessGeos {
  slideDieChrome: THREE.BufferGeometry;
  slideDieRibs: THREE.BufferGeometry;
  blankBolt: THREE.BufferGeometry;
  polishedBolt: THREE.BufferGeometry;
  oilStream: THREE.BufferGeometry;
  oilDrop: THREE.BufferGeometry;
  oilPool: THREE.BufferGeometry;
  hotspotRing: THREE.BufferGeometry;
}

let sharedProcessGeos: RollingProcessGeos | null = null;
function getRollingProcessGeos(): RollingProcessGeos {
  if (sharedProcessGeos) return sharedProcessGeos;

  // Moving flat die carriage + machined thread-rolling groove ribs on +Z working face
  const dieBody = getRoundedBox(0.64, 0.22, 0.14, 0.025, 2);
  const dieRib = getRoundedBox(0.6, 0.014, 0.016, 0.004, 1);
  const ribParts: GeometryPart[] = [];
  for (let r = 0; r < 6; r++) {
    ribParts.push({ geo: dieRib, pos: [0, -0.075 + r * 0.03, 0.072] });
  }

  // Stage 1: Smooth matte unthreaded blank bolt (hex head at y=+0.018, hanging shaft to y=-0.125)
  const hexHead = new THREE.CylinderGeometry(0.042, 0.042, 0.034, 6);
  const blankShank = new THREE.CylinderGeometry(0.023, 0.023, 0.135, 10);
  const blankTip = new THREE.ConeGeometry(0.023, 0.022, 10);
  const blankBolt = mergeTransformedGeometries([
    { geo: hexHead, pos: [0, 0.018, 0] },
    { geo: blankShank, pos: [0, -0.066, 0] },
    { geo: blankTip, pos: [0, -0.144, 0], rot: [Math.PI, 0, 0] },
  ]);

  // Stage 3 & 4: Gleaming mirror-polished threaded bolt with 5 crisp sculpted thread rings
  const threadRing = new THREE.TorusGeometry(0.024, 0.0068, 5, 12);
  const polishedParts: GeometryPart[] = [
    { geo: hexHead, pos: [0, 0.018, 0] },
    { geo: blankShank, pos: [0, -0.066, 0] },
    { geo: blankTip, pos: [0, -0.144, 0], rot: [Math.PI, 0, 0] },
  ];
  for (let t = 0; t < 5; t++) {
    polishedParts.push({
      geo: threadRing,
      pos: [0, -0.026 - t * 0.024, 0],
      rot: [Math.PI / 2 + 0.11, 0, 0],
    });
  }
  const polishedBolt = mergeTransformedGeometries(polishedParts);

  // Cutting/lubricating oil stream, splash droplets & shimmering wet oil film on die bed
  const oilJet = new THREE.CylinderGeometry(0.011, 0.022, 0.25, 10);
  const oilSplashFlare = new THREE.ConeGeometry(0.048, 0.055, 10);
  const oilStream = mergeTransformedGeometries([
    { geo: oilJet, pos: [0, 0, 0] },
    { geo: oilSplashFlare, pos: [0, -0.12, 0] },
  ]);
  const oilDrop = new THREE.SphereGeometry(0.016, 8, 6);
  const oilPool = new THREE.CylinderGeometry(0.24, 0.26, 0.014, 16);
  oilPool.scale(1.45, 1, 0.72);

  const hotspotRing = new THREE.RingGeometry(0.24, 0.295, 28);

  sharedProcessGeos = {
    slideDieChrome: dieBody,
    slideDieRibs: mergeTransformedGeometries(ribParts),
    blankBolt,
    polishedBolt,
    oilStream,
    oilDrop,
    oilPool,
    hotspotRing,
  };

  hexHead.dispose();
  blankShank.dispose();
  blankTip.dispose();
  threadRing.dispose();
  oilJet.dispose();
  oilSplashFlare.dispose();

  return sharedProcessGeos;
}

let sharedRlInputToteGeo: THREE.BufferGeometry | null = null;
function getHollowInputToteGeo(): THREE.BufferGeometry {
  if (sharedRlInputToteGeo) return sharedRlInputToteGeo;
  const parts: GeometryPart[] = [];
  pushHollowBoltBinParts(parts, null, {
    cx: 0,
    bottomY: -0.35,
    cz: 0,
    w: 1.0,
    h: 0.7,
    d: 1.0,
    includeCornerPockets: false,
  });
  sharedRlInputToteGeo = mergeTransformedGeometries(parts);
  return sharedRlInputToteGeo;
}

// Occupied lengthwise AFTER ROLLING staging slots (local X) beside each RL output box; back edge aligns flush with output box (-2.06)
const AFTER_ROLLING_BOX_SLOTS: Record<string, readonly number[]> = {
  'RL-11': [],
  'RL-12': [-3.37, -2.89],
  'RL-13': [-3.37],
  'RL-14': [],
  'RL-15': [-3.37, -2.41],
  'RL-16': [],
  'RL-21': [-2.41],
  'RL-22': [],
  'RL-23': [-3.37, -2.89],
  'RL-24': [],
  'RL-25': [],
  'RL-26': [-2.89],
};

interface RlAfterStagingGeos {
  fullPalletWood: THREE.BufferGeometry;
  green: THREE.BufferGeometry;
  dark: THREE.BufferGeometry;
  chrome: THREE.BufferGeometry;
  silver: THREE.BufferGeometry;
  floorLabelPlane: THREE.BufferGeometry;
}

let sharedRlAfterGeos: RlAfterStagingGeos | null = null;
function getRlAfterStagingGeos(): RlAfterStagingGeos {
  if (sharedRlAfterGeos) return sharedRlAfterGeos;

  const woodParts: GeometryPart[] = [];
  const greenParts: GeometryPart[] = [];
  const darkParts: GeometryPart[] = [];
  const chromeParts: GeometryPart[] = [];
  const silverParts: GeometryPart[] = [];

  // Single full-length wooden pallet spanning the entire lengthwise AFTER ROLLING yellow bay (even when only 1 box is placed)
  const deckY = pushWoodPalletParts(woodParts, {
    cx: 0,
    cz: 0,
    w: 1.46,
    d: 0.62,
    h: 0.125,
    slatAxis: 'x',
    slatCount: 4,
  });
  const m = pushHollowBoltBinParts(greenParts, darkParts, {
    cx: 0,
    bottomY: deckY,
    cz: 0,
    w: 0.42,
    h: 0.36,
    d: 0.54,
  });
  pushBoltMoundParts(chromeParts, silverParts, {
    cx: 0,
    baseY: deckY + 0.19,
    cz: 0,
    w: m.innerW,
    d: m.innerD,
    moundH: 0.055,
    boltCount: 28,
    seed: 193,
    boltScale: 0.82,
    recessedRect: true,
  });

  sharedRlAfterGeos = {
    fullPalletWood: mergeTransformedGeometries(woodParts),
    green: mergeTransformedGeometries(greenParts),
    dark: mergeTransformedGeometries(darkParts),
    chrome: mergeTransformedGeometries(chromeParts),
    silver: mergeTransformedGeometries(silverParts),
    floorLabelPlane: new THREE.PlaneGeometry(1.5, 0.66),
  };
  return sharedRlAfterGeos;
}

export const ThreadRollingMachine = memo(function ThreadRollingMachine({ config, registerAnimRefs }: Props) {
  const { id, x, z } = config;
  const labelsVisible = usePlantStore((s) => s.labelsVisible);
  const isSelected = usePlantStore((s) => s.selectedId === id);
  const isHovered = usePlantStore((s) => s.hoveredId === id && s.selectedId !== id);
  const isProcessHovered = usePlantStore((s) => s.hoveredProcessId === id);
  const isProcessActive = usePlantStore((s) => s.processViewId === id);
  const isDimmed = usePlantStore((s) => s.filterMode !== 'all' && s.filterMode !== 'rolling');
  const status = usePlantStore((s) => s.machineSummary[id]?.status ?? config.initialStatus);

  const selectMachine = usePlantStore((s) => s.selectMachine);
  const focusMachineSide = usePlantStore((s) => s.focusMachineSide);
  const openRollingProcess = usePlantStore((s) => s.openRollingProcess);
  const setHoveredId = usePlantStore((s) => s.setHoveredId);
  const setHoveredProcessId = usePlantStore((s) => s.setHoveredProcessId);

  const bowlRef = useRef<THREE.Mesh>(null);
  const flywheelRef = useRef<THREE.Group>(null);
  const slideBlockRef = useRef<THREE.Group>(null);
  const doorPivotRef = useRef<THREE.Group>(null);
  const stockMeshRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  // Live 4-Stage Rolling Process & Lubricating Oil Refs
  const feedBoltsRef = useRef<(THREE.Object3D | null)[]>([null, null, null, null]);
  const rollingBlankRef = useRef<THREE.Mesh>(null);
  const rollingPolishedRef = useRef<THREE.Mesh>(null);
  const chuteBoltsRef = useRef<(THREE.Object3D | null)[]>([null, null]);
  const oilStreamRef = useRef<THREE.Mesh>(null);
  const oilDropsRef = useRef<(THREE.Object3D | null)[]>([null, null, null]);
  const oilPoolRef = useRef<THREE.Mesh>(null);
  const hotspotRingRef = useRef<THREE.Mesh>(null);

  // Rolling Hopper-Loading Operator Refs (standing on North loading stairs platform)
  const rlOpTorsoRef = useRef<THREE.Group>(null);
  const rlOpHeadRef = useRef<THREE.Group>(null);
  const rlOpArmsRef = useRef<THREE.Group>(null);
  const rlOpBucketRef = useRef<THREE.Group>(null);
  const rlOpPourBoltsRef = useRef<(THREE.Object3D | null)[]>([null, null, null, null]);

  const badgeTex = useMemo(() => getBadgeTexture(id, '#60A5FA'), [id]);
  const stationPadTex = useMemo(() => getRlStationPadTexture(id), [id]);
  const afterRollingTex = useMemo(() => getAfterRollingPadTexture(), []);
  const afterRollingGeos = useMemo(() => getRlAfterStagingGeos(), []);
  const occupiedAfterSlots = AFTER_ROLLING_BOX_SLOTS[id] ?? [];

  const geos = useMemo(
    () => ({
      bowl: getMergedBowlGeo(),
      flywheelOrange: getRlFlywheelOrangeGeo(),
      flywheelCap: getRlFlywheelCapGeo(),
      proc: getRollingProcessGeos(),
      serviceCover: getRoundedBox(0.82, 0.08, 0.58, 0.03, 2),
      blankTote: getHollowInputToteGeo(),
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
      rollingOperator: {
        torso: rlOpTorsoRef.current,
        head: rlOpHeadRef.current,
        armsGroup: rlOpArmsRef.current,
        bucketPivot: rlOpBucketRef.current,
        pourBolts: rlOpPourBoltsRef.current,
      },
      rollingProcess: {
        feedBolts: feedBoltsRef.current,
        rollingBlank: rollingBlankRef.current,
        rollingPolished: rollingPolishedRef.current,
        chuteBolts: chuteBoltsRef.current,
        oilStream: oilStreamRef.current,
        oilDrops: oilDropsRef.current,
        oilPool: oilPoolRef.current,
        hotspotRing: hotspotRingRef.current,
      },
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

  const handleProcessClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    openRollingProcess(id, 'die');
  };

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHoveredId(id);
    document.body.style.cursor = 'pointer';
  };

  const handlePointerOut = () => {
    setHoveredId(null);
    setHoveredProcessId(null);
    document.body.style.cursor = 'auto';
  };

  const handleProcessOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHoveredId(id);
    setHoveredProcessId(id);
    document.body.style.cursor = 'pointer';
  };

  const handleProcessOut = () => {
    setHoveredProcessId(null);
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

      {/* Painted Floor Label "AFTER ROLLING" inside the lengthwise (membujur) yellow bay beside output box */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-2.89, 0.017, 0.99]}>
        <primitive object={afterRollingGeos.floorLabelPlane} attach="geometry" />
        <meshBasicMaterial map={afterRollingTex} transparent opacity={isDimmed ? 0.35 : 0.95} depthWrite={false} />
      </mesh>

      {/* Full-length Dark Wooden Pallet spanning the entire yellow bay whenever 1+ box is staged */}
      {occupiedAfterSlots.length > 0 && (
        <mesh
          position={[-2.89, 0, 0.99]}
          geometry={afterRollingGeos.fullPalletWood}
          material={MATS.palletWoodDark}
          castShadow
          receiveShadow
        />
      )}

      {/* Partial Hollow Green Boxes seated atop the full wooden pallet (empty bays keep floor label "AFTER ROLLING" visible) */}
      {occupiedAfterSlots.map((slotX) => (
        <group key={`ar-box-${slotX}`} position={[slotX, 0, 0.99]}>
          <mesh geometry={afterRollingGeos.green} material={MATS.rlGreen} castShadow receiveShadow />
          <mesh geometry={afterRollingGeos.dark} material={MATS.darkSteel} />
          <mesh geometry={afterRollingGeos.chrome} material={MATS.chromeMetal} />
          <mesh geometry={afterRollingGeos.silver} material={MATS.silverMetal} />
        </group>
      ))}

      {/* Exposed Spinning Bright-Orange 5-Spoked Flywheel inside Curved Green Belt-Guard */}
      <group ref={flywheelRef} position={[-0.98, 1.66, -0.44]}>
        <mesh geometry={geos.flywheelOrange} material={MATS.rlFlywheelOrange} castShadow />
        <mesh geometry={geos.flywheelCap} material={MATS.chromeMetal} />
      </group>

      {/* Reciprocating Chrome Flat-Die Slide Carriage with Precision Thread-Rolling Grooves */}
      <group ref={slideBlockRef} position={[-0.04, 1.33, -0.06]}>
        <mesh geometry={geos.proc.slideDieChrome} material={MATS.chromeMetal} />
        <mesh geometry={geos.proc.slideDieRibs} material={MATS.darkSteel} />
      </group>

      {/* === LIVE 4-STAGE BOLT ROLLING & POLISHING + LUBRICATING OIL SIMULATION === */}
      {/* Stage 1: 4 Blank Bolts gliding down the inclined twin chrome feed rails */}
      {[0, 1, 2, 3].map((bIdx) => (
        <mesh
          key={`feed-bolt-${bIdx}`}
          ref={(el) => {
            feedBoltsRef.current[bIdx] = el;
          }}
          position={[0.76, 1.79, 0]}
          geometry={geos.proc.blankBolt}
          material={MATS.silverMetal}
        />
      ))}

      {/* Stage 2 & 3: Active Bolt Rolling, Threading & Polishing inside the Flat-Die Channel */}
      <mesh
        ref={rollingBlankRef}
        position={[0.2, 1.38, 0.045]}
        geometry={geos.proc.blankBolt}
        material={MATS.silverMetal}
      />
      <mesh
        ref={rollingPolishedRef}
        position={[0.0, 1.38, 0.045]}
        geometry={geos.proc.polishedBolt}
        material={MATS.chromeMetal}
        visible={false}
      />

      {/* Visible Pouring Golden Lubricating Oil Stream from Orange Coolant Nozzle + Splash Droplets + Wet Oil Pool */}
      <mesh
        ref={oilStreamRef}
        position={[0.194, 1.43, 0.048]}
        geometry={geos.proc.oilStream}
        material={MATS.cuttingOil}
      />
      {[0, 1, 2].map((dIdx) => (
        <mesh
          key={`oil-drop-${dIdx}`}
          ref={(el) => {
            oilDropsRef.current[dIdx] = el;
          }}
          position={[0.2, 1.32, 0.05]}
          geometry={geos.proc.oilDrop}
          material={MATS.cuttingOil}
        />
      ))}
      <mesh
        ref={oilPoolRef}
        position={[0.04, 1.148, 0.045]}
        geometry={geos.proc.oilPool}
        material={MATS.cuttingOilPool}
      />

      {/* Stage 4: 2 Freshly Threaded & Polished Chrome Bolts sliding down the West Output Chute */}
      {[0, 1].map((cIdx) => (
        <mesh
          key={`chute-bolt-${cIdx}`}
          ref={(el) => {
            chuteBoltsRef.current[cIdx] = el;
          }}
          position={[-1.82, 0.96, 0]}
          geometry={geos.proc.polishedBolt}
          material={MATS.chromeMetal}
        />
      ))}

      {/* Interactive Glowing Focus Ring around Oil Nozzle & Flat-Die Working Zone */}
      <mesh
        ref={hotspotRingRef}
        position={[0.14, 1.42, 0.045]}
        rotation={[-Math.PI / 2, 0, 0]}
        geometry={geos.proc.hotspotRing}
        visible={isProcessHovered || isProcessActive}
      >
        <meshBasicMaterial
          color={isProcessActive ? 0xf59e0b : 0x38bdf8}
          transparent
          opacity={0.9}
          side={THREE.DoubleSide}
        />
      </mesh>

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

      {/* Input Blank Baut Blue Tote (+X side, seated directly atop its dark wooden pallet) */}
      <mesh ref={stockMeshRef} position={[2.65, 0.522, 0]} geometry={geos.blankTote} material={MATS.toteBlue} castShadow />

      {/* Pixar Rolling Operator standing atop the North Loading Stairs pouring blank bolts into hopper */}
      <RollingOperator
        position={[1.48, 0.69, -1.16]}
        torsoRef={rlOpTorsoRef}
        headRef={rlOpHeadRef}
        armsGroupRef={rlOpArmsRef}
        bucketPivotRef={rlOpBucketRef}
        pourBoltsRef={rlOpPourBoltsRef}
      />

      {/* Kaizen/5S Operator Workstation Desk (flush with front edge of machine beside output side, facing West -X aisle) */}
      <MachineWorkstationDesk position={[-1.1, 0, 1.35]} rotationY={-Math.PI / 2} />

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

      {/* Dedicated Unoccluded Clickable Hotspot on Oil Nozzle & Flat-Die Rolling Zone */}
      <mesh
        position={[0.1, 1.58, 0.06]}
        onClick={handleProcessClick}
        onPointerOver={handleProcessOver}
        onPointerOut={handleProcessOut}
      >
        <boxGeometry args={[1.18, 0.96, 1.04]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {/* Lower Body & Input/Output Clickable Hitboxes (non-overlapping with oil/die hotspot) */}
      <mesh
        position={[0, 0.55, 0]}
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
      >
        <boxGeometry args={[6.9, 1.1, 1.85]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      <mesh
        position={[1.45, 1.72, -0.06]}
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
      >
        <boxGeometry args={[1.45, 1.15, 1.4]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      <mesh
        position={[-0.78, 2.02, -0.62]}
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
      >
        <boxGeometry args={[1.42, 1.72, 0.85]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
});
