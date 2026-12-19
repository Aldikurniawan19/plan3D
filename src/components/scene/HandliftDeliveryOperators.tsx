import { memo, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { INITIAL_MACHINES } from '../../constants/plantConfig';
import { simRuntime, usePlantStore } from '../../store/usePlantStore';
import {
  GeometryPart,
  mergeTransformedGeometries,
  pushBoltMoundParts,
  pushHollowBoltBinParts,
} from '../../three/geometryUtils';
import { MATS, getRoundedBox } from '../../three/materials';

const HD_MACHINES = INITIAL_MACHINES.filter((m) => m.type === 'heading');

const YAW_EAST = Math.PI / 2;
const YAW_WEST = -Math.PI / 2;
const YAW_NORTH = Math.PI;

const HD_PICKUP_X = -10.35; // World X center of each HD machine's 3-box GOOD collection area
const RL_COL1_INPUT_X = 9.85; // World X of RL-1x Input Blank Baut blue tote
const RL_COL2_INPUT_X = 19.05; // World X of RL-2x Input Blank Baut blue tote

const HANDLE_BASE_TILT = -0.26; // Tilted slightly back toward the walking operator
const LIFT_HEIGHT_LOADED = 0.058;

type DeliveryPhase =
  | 'LOAD_WAIT'
  | 'EXIT_HD'
  | 'TURN_EAST'
  | 'TRAVEL_EAST'
  | 'TURN_RL_NORTH'
  | 'ENTER_RL'
  | 'UNLOAD_WAIT'
  | 'EXIT_RL'
  | 'TURN_WEST'
  | 'TRAVEL_WEST'
  | 'TURN_HD_NORTH'
  | 'ENTER_HD';

interface DeliveryAgentState {
  hdId: string;
  rlCol1Id: string;
  rlCol2Id: string;
  zRow: number;
  zLane: number;
  zApproachHD: number;
  zApproachRL: number;
  targetCol: 0 | 1;
  targetRlX: number;
  phase: DeliveryPhase;
  x: number;
  z: number;
  yaw: number;
  hasLoad: boolean;
  liftY: number;
  timer: number;
  walkPhase: number;
  legAngle: number;
  torsoTilt: number;
  handleTilt: number;
  headYaw: number;
  headPitch: number;
  speedScale: number;
  phaseSeed: number;
}

interface DeliveryAgentRefs {
  root: THREE.Group | null;
  liftGroup: THREE.Group | null;
  payloadGroup: THREE.Group | null;
  handleGroup: THREE.Group | null;
  torsoGroup: THREE.Group | null;
  headGroup: THREE.Group | null;
  leftLegGroup: THREE.Group | null;
  rightLegGroup: THREE.Group | null;
}

interface HandliftDeliveryGeos {
  // Grounded handlift base (wheels, hydraulic pump, spring, axles)
  baseDark: THREE.BufferGeometry;
  baseRed: THREE.BufferGeometry;
  baseChrome: THREE.BufferGeometry;
  // Liftable yellow forks + sloped bulkhead
  forksYellow: THREE.BufferGeometry;
  forksDark: THREE.BufferGeometry;
  // Pivoting steering handle + D-loop grip
  handleDark: THREE.BufferGeometry;
  handleDecal: THREE.BufferGeometry;
  // Carried pallet + blue GOOD bolt blank box
  payloadWood: THREE.BufferGeometry;
  payloadBlue: THREE.BufferGeometry;
  payloadDark: THREE.BufferGeometry;
  payloadSilver: THREE.BufferGeometry;
  payloadChrome: THREE.BufferGeometry;
  payloadTag: THREE.BufferGeometry;
  // Walking Pixar delivery operator
  hipNavy: THREE.BufferGeometry;
  legNavy: THREE.BufferGeometry;
  legBoot: THREE.BufferGeometry;
  legSole: THREE.BufferGeometry;
  torsoShirt: THREE.BufferGeometry;
  torsoVest: THREE.BufferGeometry;
  torsoWhite: THREE.BufferGeometry;
  headSkin: THREE.BufferGeometry;
  headDark: THREE.BufferGeometry;
  headCapBlue: THREE.BufferGeometry;
  headCapAccent: THREE.BufferGeometry;
  headGlasses: THREE.BufferGeometry;
}

let cachedDeliveryGeos: HandliftDeliveryGeos | null = null;

function createLimbSegmentGeo(
  p1: [number, number, number],
  p2: [number, number, number],
  radius: number
): THREE.BufferGeometry {
  const v1 = new THREE.Vector3(p1[0], p1[1], p1[2]);
  const v2 = new THREE.Vector3(p2[0], p2[1], p2[2]);
  const dir = new THREE.Vector3().subVectors(v2, v1);
  const dist = dir.length();
  const mid = new THREE.Vector3().addVectors(v1, v2).multiplyScalar(0.5);

  const geo = new THREE.CapsuleGeometry(radius, Math.max(0.015, dist - radius * 1.15), 6, 10);
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  const mat = new THREE.Matrix4().compose(mid, quat, new THREE.Vector3(1, 1, 1));
  geo.applyMatrix4(mat);
  return geo;
}

function createSlopedBulkheadCheekGeo(): THREE.BufferGeometry {
  // Side profile in (X -> world +Z, Y -> world +Y), matching yellow sloped pallet jack bulkhead
  const shape = new THREE.Shape();
  shape.moveTo(0.08, 0.068);
  shape.lineTo(-0.075, 0.475);
  shape.lineTo(-0.22, 0.475);
  shape.lineTo(-0.22, 0.405);
  shape.lineTo(-0.115, 0.405);
  shape.lineTo(-0.005, 0.135);
  shape.lineTo(0.08, 0.135);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.052,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.01,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.026);
  geo.rotateY(-Math.PI / 2);
  return geo;
}

function createHandleLoopGeo(): THREE.BufferGeometry {
  // Smooth ergonomic pentagonal/D-loop closed grip matching the industrial pallet jack handle
  const curve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(0, 0.61, 0),
      new THREE.Vector3(0.132, 0.705, 0),
      new THREE.Vector3(0.155, 0.84, 0),
      new THREE.Vector3(0.125, 0.885, 0),
      new THREE.Vector3(0, 0.89, 0),
      new THREE.Vector3(-0.125, 0.885, 0),
      new THREE.Vector3(-0.155, 0.84, 0),
      new THREE.Vector3(-0.132, 0.705, 0),
    ],
    true,
    'centripetal',
    0.25
  );
  return new THREE.TubeGeometry(curve, 36, 0.019, 8, true);
}

function getHandliftDeliveryGeos(): HandliftDeliveryGeos {
  if (cachedDeliveryGeos) return cachedDeliveryGeos;

  // --- 1. HANDLIFT BASE (Hydraulic Pump, Coil Spring, Twin Steer Wheels & Tandem Fork Rollers) ---
  const pumpBase = getRoundedBox(0.24, 0.085, 0.23, 0.024, 2);
  const pumpCyl = new THREE.CylinderGeometry(0.056, 0.064, 0.24, 14);
  const pumpCollar = new THREE.CylinderGeometry(0.068, 0.068, 0.036, 14);
  const pushRod = getRoundedBox(0.038, 0.044, 0.24, 0.012, 2);
  const pistonRam = new THREE.CylinderGeometry(0.03, 0.03, 0.13, 12);
  const springRing = new THREE.TorusGeometry(0.025, 0.0068, 6, 12);

  // Twin rear steering wheels (black hub + red polyurethane tread)
  const steerTire = new THREE.CylinderGeometry(0.095, 0.095, 0.05, 18);
  const steerHub = new THREE.CylinderGeometry(0.06, 0.06, 0.058, 14);
  const steerAxle = new THREE.CylinderGeometry(0.018, 0.018, 0.21, 10);

  // Tandem small front fork load rollers (2 per fork = 4 total)
  const rollerTire = new THREE.CylinderGeometry(0.04, 0.04, 0.06, 12);
  const rollerHub = new THREE.CylinderGeometry(0.023, 0.023, 0.068, 10);
  const rollerAxle = new THREE.CylinderGeometry(0.011, 0.011, 0.09, 8);

  const baseDarkParts: GeometryPart[] = [
    { geo: pumpBase, pos: [0, 0.165, -0.22] },
    { geo: pumpCyl, pos: [0, 0.305, -0.225] },
    { geo: pumpCollar, pos: [0, 0.22, -0.225] },
    { geo: pushRod, pos: [-0.11, 0.125, -0.11] },
    { geo: pushRod, pos: [0.11, 0.125, -0.11] },
    { geo: steerHub, pos: [-0.066, 0.095, -0.23], rot: [0, 0, Math.PI / 2] },
    { geo: steerHub, pos: [0.066, 0.095, -0.23], rot: [0, 0, Math.PI / 2] },
  ];
  const baseRedParts: GeometryPart[] = [
    { geo: steerTire, pos: [-0.066, 0.095, -0.23], rot: [0, 0, Math.PI / 2] },
    { geo: steerTire, pos: [0.066, 0.095, -0.23], rot: [0, 0, Math.PI / 2] },
  ];
  const baseChromeParts: GeometryPart[] = [
    { geo: pistonRam, pos: [0, 0.425, -0.225] },
    { geo: steerAxle, pos: [0, 0.095, -0.23], rot: [0, 0, Math.PI / 2] },
  ];
  // Coil spring rings right behind hydraulic cylinder
  for (let i = 0; i < 5; i++) {
    baseChromeParts.push({
      geo: springRing,
      pos: [0, 0.255 + i * 0.024, -0.295],
      rot: [Math.PI / 2, 0, 0],
    });
  }
  // 4 tandem load rollers tucked under the fork tips
  for (const fx of [-0.205, 0.205]) {
    for (const fz of [0.76, 0.855]) {
      baseRedParts.push({ geo: rollerTire, pos: [fx, 0.04, fz], rot: [0, 0, Math.PI / 2] });
      baseDarkParts.push({ geo: rollerHub, pos: [fx, 0.04, fz], rot: [0, 0, Math.PI / 2] });
      baseChromeParts.push({ geo: rollerAxle, pos: [fx, 0.04, fz], rot: [0, 0, Math.PI / 2] });
    }
  }

  const baseDark = mergeTransformedGeometries(baseDarkParts);
  const baseRed = mergeTransformedGeometries(baseRedParts);
  const baseChrome = mergeTransformedGeometries(baseChromeParts);

  // --- 2. LIFTABLE YELLOW FORKS & SLOPED BULKHEAD ---
  const forkBeam = getRoundedBox(0.145, 0.056, 0.94, 0.017, 2);
  const forkTip = getRoundedBox(0.135, 0.04, 0.13, 0.014, 2);
  const forkTieBar = getRoundedBox(0.56, 0.066, 0.135, 0.02, 2);
  const bulkheadCheek = createSlopedBulkheadCheekGeo();
  const bulkheadTopBridge = getRoundedBox(0.49, 0.078, 0.17, 0.024, 2);
  const bulkheadBackPlate = getRoundedBox(0.36, 0.34, 0.048, 0.014, 2);
  const rollerCutout = getRoundedBox(0.086, 0.012, 0.13, 0.004, 1);
  const shoulderPin = new THREE.CylinderGeometry(0.024, 0.024, 0.036, 10);

  const forksYellow = mergeTransformedGeometries([
    { geo: forkBeam, pos: [-0.205, 0.095, 0.45] },
    { geo: forkBeam, pos: [0.205, 0.095, 0.45] },
    { geo: forkTip, pos: [-0.205, 0.088, 0.96], rot: [0.22, 0, 0] },
    { geo: forkTip, pos: [0.205, 0.088, 0.96], rot: [0.22, 0, 0] },
    { geo: forkTieBar, pos: [0, 0.098, -0.02] },
    { geo: bulkheadCheek, pos: [-0.205, 0, 0] },
    { geo: bulkheadCheek, pos: [0.205, 0, 0] },
    { geo: bulkheadTopBridge, pos: [0, 0.455, -0.145] },
    { geo: bulkheadBackPlate, pos: [0, 0.275, -0.025], rot: [-0.36, 0, 0] },
  ]);
  const forksDark = mergeTransformedGeometries([
    { geo: rollerCutout, pos: [-0.205, 0.123, 0.81] },
    { geo: rollerCutout, pos: [0.205, 0.123, 0.81] },
    { geo: shoulderPin, pos: [-0.245, 0.125, 0.03], rot: [0, 0, Math.PI / 2] },
    { geo: shoulderPin, pos: [0.245, 0.125, 0.03], rot: [0, 0, Math.PI / 2] },
  ]);

  // --- 3. STEERING TILLER HANDLE & ERGONOMIC D-LOOP GRIP (Pivot at [0, 0.26, -0.27]) ---
  const handleClevis = getRoundedBox(0.088, 0.135, 0.082, 0.02, 2);
  const handleShaft = getRoundedBox(0.044, 0.78, 0.052, 0.015, 2);
  const handleLoop = createHandleLoopGeo();
  const handleTrigger = getRoundedBox(0.088, 0.022, 0.024, 0.008, 2);
  const handleDecalStrip = getRoundedBox(0.03, 0.115, 0.056, 0.004, 1);

  const handleDark = mergeTransformedGeometries([
    { geo: handleClevis, pos: [0, 0.065, 0] },
    { geo: handleShaft, pos: [0, 0.48, 0] },
    { geo: handleLoop },
    { geo: handleTrigger, pos: [0.058, 0.825, 0], rot: [0, 0, -0.22] },
  ]);
  const handleDecal = mergeTransformedGeometries([{ geo: handleDecalStrip, pos: [0, 0.78, 0] }]);

  // --- 4. CARRIED PAYLOAD (Mini Wood Pallet + Hollow Deep Blue GOOD Box with Recessed Dense Bolts) ---
  const palletSlat = getRoundedBox(0.66, 0.032, 0.17, 0.01, 2);
  const palletRunner = getRoundedBox(0.062, 0.056, 0.66, 0.014, 2);
  const goodTagGeo = new THREE.PlaneGeometry(0.32, 0.14);

  const pZ = 0.49;
  const payloadWood = mergeTransformedGeometries([
    { geo: palletSlat, pos: [0, 0.145, pZ - 0.23] },
    { geo: palletSlat, pos: [0, 0.145, pZ] },
    { geo: palletSlat, pos: [0, 0.145, pZ + 0.23] },
    { geo: palletRunner, pos: [-0.305, 0.105, pZ] },
    { geo: palletRunner, pos: [0.305, 0.105, pZ] },
  ]);
  const payloadBlueParts: GeometryPart[] = [];
  const payloadDarkParts: GeometryPart[] = [];
  const payloadBin = pushHollowBoltBinParts(payloadBlueParts, payloadDarkParts, {
    cx: 0,
    bottomY: 0.16,
    cz: pZ,
    w: 0.58,
    h: 0.44,
    d: 0.68,
  });
  const payloadBlue = mergeTransformedGeometries(payloadBlueParts);
  const payloadDark = mergeTransformedGeometries(payloadDarkParts);
  const payloadChromeParts: GeometryPart[] = [];
  const payloadSilverParts: GeometryPart[] = [];
  pushBoltMoundParts(payloadChromeParts, payloadSilverParts, {
    cx: 0,
    baseY: 0.39,
    cz: pZ,
    w: payloadBin.innerW,
    d: payloadBin.innerD,
    moundH: 0.08,
    boltCount: 44,
    seed: 173,
    boltScale: 0.88,
    recessedRect: true,
  });
  const payloadSilver = mergeTransformedGeometries(payloadSilverParts);
  const payloadChrome = mergeTransformedGeometries(payloadChromeParts);
  const payloadTag = mergeTransformedGeometries([
    { geo: goodTagGeo, pos: [-0.296, 0.38, pZ], rot: [0, -Math.PI / 2, 0] },
    { geo: goodTagGeo, pos: [0.296, 0.38, pZ], rot: [0, Math.PI / 2, 0] },
    { geo: goodTagGeo, pos: [0, 0.38, pZ + 0.346] },
  ]);

  // --- 5. WALKING PIXAR DELIVERY OPERATOR (Blue Cap, SHTS Blue Shirt, Lime Safety Vest) ---
  const hipGeo = getRoundedBox(0.34, 0.18, 0.22, 0.08, 3);
  const hipNavy = mergeTransformedGeometries([{ geo: hipGeo, pos: [0, 0.74, -0.82] }]);

  // Single articulated leg (pivoted at hip [±0.11, 0.74, -0.82])
  const legCapsule = new THREE.CapsuleGeometry(0.082, 0.46, 6, 12);
  const bootGeo = getRoundedBox(0.13, 0.11, 0.24, 0.045, 2);
  const bootSoleGeo = getRoundedBox(0.14, 0.035, 0.25, 0.015, 2);
  const legNavy = mergeTransformedGeometries([{ geo: legCapsule, pos: [0, -0.32, 0] }]);
  const legBoot = mergeTransformedGeometries([{ geo: bootGeo, pos: [0, -0.675, 0.035] }]);
  const legSole = mergeTransformedGeometries([{ geo: bootSoleGeo, pos: [0, -0.72, 0.035] }]);

  // Torso (origin at waist [0, 0.80, -0.82]) with both arms reaching directly onto D-loop handle bar
  const chestGeo = getRoundedBox(0.38, 0.44, 0.25, 0.11, 3);
  const shoulderBall = new THREE.SphereGeometry(0.082, 12, 10);
  const elbowBall = new THREE.SphereGeometry(0.056, 10, 8);
  const collarRing = new THREE.TorusGeometry(0.095, 0.026, 8, 16);
  const gloveHand = new THREE.SphereGeometry(0.058, 10, 8);
  const vestPanelFront = getRoundedBox(0.395, 0.28, 0.04, 0.018, 2);
  const vestBand = getRoundedBox(0.41, 0.055, 0.275, 0.02, 2);

  // Exact handle top grip coordinates in torso-local space
  const handL: [number, number, number] = [0.105, 0.315, 0.322];
  const handR: [number, number, number] = [-0.105, 0.315, 0.322];
  const elbowL: [number, number, number] = [0.20, 0.25, 0.16];
  const elbowR: [number, number, number] = [-0.20, 0.25, 0.16];
  const shoulderL: [number, number, number] = [0.22, 0.39, 0];
  const shoulderR: [number, number, number] = [-0.22, 0.39, 0];

  const upperArmL = createLimbSegmentGeo(shoulderL, elbowL, 0.058);
  const foreArmL = createLimbSegmentGeo(elbowL, handL, 0.05);
  const upperArmR = createLimbSegmentGeo(shoulderR, elbowR, 0.058);
  const foreArmR = createLimbSegmentGeo(elbowR, handR, 0.05);

  const torsoShirt = mergeTransformedGeometries([
    { geo: chestGeo, pos: [0, 0.24, 0] },
    { geo: shoulderBall, pos: shoulderL },
    { geo: shoulderBall, pos: shoulderR },
    { geo: elbowBall, pos: elbowL },
    { geo: elbowBall, pos: elbowR },
    { geo: upperArmL },
    { geo: foreArmL },
    { geo: upperArmR },
    { geo: foreArmR },
  ]);
  const torsoVest = mergeTransformedGeometries([
    { geo: vestBand, pos: [0, 0.14, 0] },
    { geo: vestBand, pos: [0, 0.28, 0] },
    { geo: vestPanelFront, pos: [0, 0.22, 0.115] },
    { geo: vestPanelFront, pos: [0, 0.22, -0.115] },
  ]);
  const torsoWhite = mergeTransformedGeometries([
    { geo: collarRing, pos: [0, 0.46, 0], rot: [Math.PI / 2, 0, 0] },
    { geo: gloveHand, pos: handL, scale: [1.0, 0.95, 1.15] },
    { geo: gloveHand, pos: handR, scale: [1.0, 0.95, 1.15] },
  ]);

  // Head + Pixar Blue Factory Cap + Safety Glasses (origin at neck base [0, 0.48, 0] in torso)
  const neckGeo = new THREE.CylinderGeometry(0.062, 0.072, 0.1, 12);
  const headSphere = new THREE.SphereGeometry(0.162, 16, 14);
  const earBall = new THREE.SphereGeometry(0.036, 10, 8);
  const noseBall = new THREE.SphereGeometry(0.028, 10, 8);
  const eyeBall = new THREE.SphereGeometry(0.022, 10, 8);
  const browBar = getRoundedBox(0.052, 0.015, 0.02, 0.006, 2);
  const capCrown = new THREE.SphereGeometry(0.172, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54);
  const capBand = new THREE.TorusGeometry(0.168, 0.016, 8, 22);
  const capVisor = new THREE.CylinderGeometry(0.135, 0.145, 0.022, 18);
  const capButton = new THREE.SphereGeometry(0.024, 10, 8);
  const capPatch = getRoundedBox(0.078, 0.044, 0.022, 0.008, 2);
  const safetyGlasses = getRoundedBox(0.23, 0.068, 0.032, 0.014, 2);

  const headSkin = mergeTransformedGeometries([
    { geo: neckGeo, pos: [0, 0.04, 0] },
    { geo: headSphere, pos: [0, 0.19, 0] },
    { geo: earBall, pos: [-0.158, 0.18, -0.01] },
    { geo: earBall, pos: [0.158, 0.18, -0.01] },
    { geo: noseBall, pos: [0, 0.168, 0.158] },
  ]);
  const headDark = mergeTransformedGeometries([
    { geo: eyeBall, pos: [-0.056, 0.208, 0.142] },
    { geo: eyeBall, pos: [0.056, 0.208, 0.142] },
    { geo: browBar, pos: [-0.056, 0.244, 0.144], rot: [0, 0, 0.08] },
    { geo: browBar, pos: [0.056, 0.244, 0.144], rot: [0, 0, -0.08] },
  ]);
  const headCapBlue = mergeTransformedGeometries([
    { geo: capCrown, pos: [0, 0.228, -0.005] },
    { geo: capBand, pos: [0, 0.232, -0.005], rot: [Math.PI / 2, 0, 0] },
    { geo: capVisor, pos: [0, 0.238, 0.168], rot: [0.1, 0, 0], scale: [1.02, 1, 1.05] },
    { geo: capButton, pos: [0, 0.402, -0.005] },
  ]);
  const headCapAccent = mergeTransformedGeometries([
    { geo: capPatch, pos: [0, 0.304, 0.152], rot: [-0.28, 0, 0] },
  ]);
  const headGlasses = mergeTransformedGeometries([{ geo: safetyGlasses, pos: [0, 0.206, 0.158] }]);

  cachedDeliveryGeos = {
    baseDark,
    baseRed,
    baseChrome,
    forksYellow,
    forksDark,
    handleDark,
    handleDecal,
    payloadWood,
    payloadBlue,
    payloadDark,
    payloadSilver,
    payloadChrome,
    payloadTag,
    hipNavy,
    legNavy,
    legBoot,
    legSole,
    torsoShirt,
    torsoVest,
    torsoWhite,
    headSkin,
    headDark,
    headCapBlue,
    headCapAccent,
    headGlasses,
  };

  // Dispose temporary uncached primitives
  pumpCyl.dispose();
  pumpCollar.dispose();
  pistonRam.dispose();
  springRing.dispose();
  steerTire.dispose();
  steerHub.dispose();
  steerAxle.dispose();
  rollerTire.dispose();
  rollerHub.dispose();
  rollerAxle.dispose();
  bulkheadCheek.dispose();
  shoulderPin.dispose();
  handleLoop.dispose();
  goodTagGeo.dispose();
  legCapsule.dispose();
  shoulderBall.dispose();
  elbowBall.dispose();
  collarRing.dispose();
  gloveHand.dispose();
  upperArmL.dispose();
  foreArmL.dispose();
  upperArmR.dispose();
  foreArmR.dispose();
  neckGeo.dispose();
  headSphere.dispose();
  earBall.dispose();
  noseBall.dispose();
  eyeBall.dispose();
  capCrown.dispose();
  capBand.dispose();
  capVisor.dispose();
  capButton.dispose();

  return cachedDeliveryGeos;
}

function wrapAngleDiff(target: number, current: number): number {
  let d = (target - current) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function createInitialAgents(): DeliveryAgentState[] {
  // Staggered starting positions so logistics activity spans the whole aisle immediately on load
  const stagger: {
    phase: DeliveryPhase;
    x: number;
    zOffset: 'lane' | 'hd' | 'rl';
    yaw: number;
    hasLoad: boolean;
    targetCol: 0 | 1;
    speedScale: number;
  }[] = [
    { phase: 'TRAVEL_EAST', x: -1.4, zOffset: 'lane', yaw: YAW_EAST, hasLoad: true, targetCol: 0, speedScale: 1.0 },
    { phase: 'TRAVEL_EAST', x: 13.8, zOffset: 'lane', yaw: YAW_EAST, hasLoad: true, targetCol: 1, speedScale: 0.96 },
    { phase: 'TRAVEL_WEST', x: 1.8, zOffset: 'lane', yaw: YAW_WEST, hasLoad: false, targetCol: 0, speedScale: 1.04 },
    { phase: 'LOAD_WAIT', x: HD_PICKUP_X, zOffset: 'hd', yaw: YAW_NORTH, hasLoad: false, targetCol: 1, speedScale: 0.98 },
    { phase: 'TRAVEL_EAST', x: -5.2, zOffset: 'lane', yaw: YAW_EAST, hasLoad: true, targetCol: 0, speedScale: 1.02 },
    { phase: 'TRAVEL_WEST', x: 11.2, zOffset: 'lane', yaw: YAW_WEST, hasLoad: false, targetCol: 1, speedScale: 0.94 },
  ];

  return HD_MACHINES.map((hd, idx) => {
    const rowNum = idx + 1;
    const zRow = hd.z;
    const zLane = zRow + 2.58;
    const zApproachHD = zRow + 1.56;
    const zApproachRL = zRow + 1.76;
    const st = stagger[idx % stagger.length];
    const targetRlX = st.targetCol === 0 ? RL_COL1_INPUT_X : RL_COL2_INPUT_X;
    const startZ = st.zOffset === 'hd' ? zApproachHD : st.zOffset === 'rl' ? zApproachRL : zLane;

    return {
      hdId: hd.id,
      rlCol1Id: `RL-1${rowNum}`,
      rlCol2Id: `RL-2${rowNum}`,
      zRow,
      zLane,
      zApproachHD,
      zApproachRL,
      targetCol: st.targetCol,
      targetRlX,
      phase: st.phase,
      x: st.x,
      z: startZ,
      yaw: st.yaw,
      hasLoad: st.hasLoad,
      liftY: st.hasLoad ? LIFT_HEIGHT_LOADED : 0,
      timer: 0,
      walkPhase: idx * 1.35,
      legAngle: 0,
      torsoTilt: st.hasLoad ? 0.13 : 0.05,
      handleTilt: HANDLE_BASE_TILT,
      headYaw: 0,
      headPitch: 0.06,
      speedScale: st.speedScale,
      phaseSeed: idx * 1.7 + 0.4,
    };
  });
}

function chooseNextTargetCol(agent: DeliveryAgentState): 0 | 1 {
  const nextCol: 0 | 1 = agent.targetCol === 0 ? 1 : 0;
  const col1Status = simRuntime.machines.get(agent.rlCol1Id)?.status;
  const col2Status = simRuntime.machines.get(agent.rlCol2Id)?.status;
  if (nextCol === 0 && col1Status === 'maint' && col2Status !== 'maint') return 1;
  if (nextCol === 1 && col2Status === 'maint' && col1Status !== 'maint') return 0;
  return nextCol;
}

export const HandliftDeliveryOperators = memo(function HandliftDeliveryOperators() {
  const geos = useMemo(() => getHandliftDeliveryGeos(), []);
  const agentsRef = useRef<DeliveryAgentState[] | null>(null);
  if (!agentsRef.current) {
    agentsRef.current = createInitialAgents();
  }

  const refsList = useRef<DeliveryAgentRefs[]>(
    HD_MACHINES.map(() => ({
      root: null,
      liftGroup: null,
      payloadGroup: null,
      handleGroup: null,
      torsoGroup: null,
      headGroup: null,
      leftLegGroup: null,
      rightLegGroup: null,
    }))
  );

  // Single 60fps zero-allocation simulation loop for all 6 handlift delivery operators
  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const elapsed = state.clock.elapsedTime;
    const paused = usePlantStore.getState().isPaused;
    const agents = agentsRef.current!;

    for (let i = 0; i < agents.length; i++) {
      const a = agents[i];
      const refs = refsList.current[i];

      if (!paused) {
        const hdStatus = simRuntime.machines.get(a.hdId)?.status;
        const paceMul = (hdStatus === 'maint' ? 0.68 : hdStatus === 'standby' ? 0.85 : 1.0) * a.speedScale;
        const speedLoaded = 2.18 * paceMul;
        const speedEmpty = 2.62 * paceMul;
        const speedApproach = 1.25 * paceMul;
        const turnRate = 3.9 * paceMul;

        let targetLegAngle = 0;
        let targetTorsoTilt = a.hasLoad ? 0.09 : 0.04;
        let targetHandleTilt = HANDLE_BASE_TILT + (a.hasLoad ? 0.032 : 0.014);
        let targetHeadYaw = Math.sin(elapsed * 0.95 + a.phaseSeed) * 0.16;
        let targetHeadPitch = 0.06;
        let walkBounce = 0;

        switch (a.phase) {
          case 'LOAD_WAIT': {
            a.timer += dt;
            if (a.timer >= 0.35 && !a.hasLoad) {
              a.hasLoad = true;
            }
            if (a.timer >= 0.4 && a.timer <= 1.15) {
              const p = (a.timer - 0.4) / 0.75;
              a.liftY = LIFT_HEIGHT_LOADED * Math.min(1, p);
              const pump = Math.sin(p * Math.PI * 4) * 0.065;
              targetHandleTilt = HANDLE_BASE_TILT + pump;
              targetTorsoTilt = 0.14 + pump * 2.1;
            } else if (a.timer > 1.15) {
              a.liftY = LIFT_HEIGHT_LOADED;
            }
            targetHeadYaw = Math.sin(elapsed * 1.4 + a.phaseSeed) * 0.12;
            targetHeadPitch = 0.24;
            if (a.timer >= 1.45) {
              a.timer = 0;
              a.targetCol = chooseNextTargetCol(a);
              a.targetRlX = a.targetCol === 0 ? RL_COL1_INPUT_X : RL_COL2_INPUT_X;
              a.phase = 'EXIT_HD';
            }
            break;
          }

          case 'EXIT_HD': {
            // Back straight South into clear corridor before turning
            const step = speedApproach * dt;
            a.z += step;
            a.walkPhase -= step * 2.7;
            targetLegAngle = Math.sin(a.walkPhase) * 0.32;
            walkBounce = Math.abs(Math.sin(a.walkPhase)) * 0.015;
            targetHeadYaw = 0.42; // Glancing over shoulder while backing out
            targetHeadPitch = 0.08;
            if (a.z >= a.zLane) {
              a.z = a.zLane;
              a.phase = 'TURN_EAST';
            }
            break;
          }

          case 'TURN_EAST': {
            const diff = wrapAngleDiff(YAW_EAST, a.yaw);
            const maxStep = turnRate * dt;
            if (Math.abs(diff) <= maxStep) {
              a.yaw = YAW_EAST;
              a.phase = 'TRAVEL_EAST';
            } else {
              a.yaw += Math.sign(diff) * maxStep;
              a.walkPhase += 3.2 * dt;
              targetLegAngle = Math.sin(a.walkPhase) * 0.2;
              walkBounce = Math.abs(Math.sin(a.walkPhase)) * 0.01;
            }
            targetHeadYaw = -0.22;
            break;
          }

          case 'TRAVEL_EAST': {
            const distLeft = a.targetRlX - a.x;
            const decel = distLeft < 1.3 ? Math.max(0.42, distLeft / 1.3) : 1.0;
            const step = speedLoaded * decel * dt;
            a.x += step;
            a.walkPhase += step * 2.85;
            targetLegAngle = Math.sin(a.walkPhase) * 0.46;
            walkBounce = Math.abs(Math.sin(a.walkPhase)) * 0.024;
            // Extra attentive aisle glance while crossing central aisle (X in [-2.6, 2.6])
            targetHeadYaw =
              Math.abs(a.x) < 2.6
                ? Math.sin(elapsed * 2.4 + a.phaseSeed) * 0.34
                : Math.sin(elapsed * 0.9 + a.phaseSeed) * 0.14;
            if (a.x >= a.targetRlX) {
              a.x = a.targetRlX;
              a.phase = 'TURN_RL_NORTH';
            }
            break;
          }

          case 'TURN_RL_NORTH': {
            const diff = wrapAngleDiff(YAW_NORTH, a.yaw);
            const maxStep = turnRate * dt;
            if (Math.abs(diff) <= maxStep) {
              a.yaw = YAW_NORTH;
              a.phase = 'ENTER_RL';
            } else {
              a.yaw += Math.sign(diff) * maxStep;
              a.walkPhase += 3.2 * dt;
              targetLegAngle = Math.sin(a.walkPhase) * 0.2;
              walkBounce = Math.abs(Math.sin(a.walkPhase)) * 0.01;
            }
            targetHeadYaw = 0.24;
            break;
          }

          case 'ENTER_RL': {
            const step = speedApproach * dt;
            a.z -= step;
            a.walkPhase += step * 2.8;
            targetLegAngle = Math.sin(a.walkPhase) * 0.34;
            walkBounce = Math.abs(Math.sin(a.walkPhase)) * 0.016;
            targetHeadYaw = 0;
            targetHeadPitch = 0.16;
            if (a.z <= a.zApproachRL) {
              a.z = a.zApproachRL;
              a.timer = 0;
              a.phase = 'UNLOAD_WAIT';
            }
            break;
          }

          case 'UNLOAD_WAIT': {
            a.timer += dt;
            if (a.timer <= 0.55) {
              const p = a.timer / 0.55;
              a.liftY = LIFT_HEIGHT_LOADED * (1 - p);
              targetHandleTilt = HANDLE_BASE_TILT - 0.03 * Math.sin(p * Math.PI);
            } else {
              a.liftY = 0;
            }
            if (a.timer >= 0.65 && a.hasLoad) {
              a.hasLoad = false;
            }
            targetTorsoTilt = 0.1;
            targetHeadYaw = Math.sin(elapsed * 1.3 + a.phaseSeed) * 0.1;
            targetHeadPitch = 0.25;
            if (a.timer >= 1.35) {
              a.timer = 0;
              a.phase = 'EXIT_RL';
            }
            break;
          }

          case 'EXIT_RL': {
            const step = speedApproach * 1.15 * dt;
            a.z += step;
            a.walkPhase -= step * 2.8;
            targetLegAngle = Math.sin(a.walkPhase) * 0.32;
            walkBounce = Math.abs(Math.sin(a.walkPhase)) * 0.015;
            targetHeadYaw = -0.4;
            targetHeadPitch = 0.08;
            if (a.z >= a.zLane) {
              a.z = a.zLane;
              a.phase = 'TURN_WEST';
            }
            break;
          }

          case 'TURN_WEST': {
            const diff = wrapAngleDiff(YAW_WEST, a.yaw);
            const maxStep = turnRate * 1.12 * dt;
            if (Math.abs(diff) <= maxStep) {
              a.yaw = YAW_WEST;
              a.phase = 'TRAVEL_WEST';
            } else {
              a.yaw += Math.sign(diff) * maxStep;
              a.walkPhase += 3.4 * dt;
              targetLegAngle = Math.sin(a.walkPhase) * 0.2;
              walkBounce = Math.abs(Math.sin(a.walkPhase)) * 0.01;
            }
            targetHeadYaw = 0.22;
            break;
          }

          case 'TRAVEL_WEST': {
            const distLeft = a.x - HD_PICKUP_X;
            const decel = distLeft < 1.3 ? Math.max(0.42, distLeft / 1.3) : 1.0;
            const step = speedEmpty * decel * dt;
            a.x -= step;
            a.walkPhase += step * 2.85;
            targetLegAngle = Math.sin(a.walkPhase) * 0.48;
            walkBounce = Math.abs(Math.sin(a.walkPhase)) * 0.024;
            targetHeadYaw =
              Math.abs(a.x) < 2.6
                ? Math.sin(elapsed * 2.4 + a.phaseSeed) * 0.34
                : Math.sin(elapsed * 0.95 + a.phaseSeed) * 0.14;
            if (a.x <= HD_PICKUP_X) {
              a.x = HD_PICKUP_X;
              a.phase = 'TURN_HD_NORTH';
            }
            break;
          }

          case 'TURN_HD_NORTH': {
            const diff = wrapAngleDiff(YAW_NORTH, a.yaw);
            const maxStep = turnRate * 1.12 * dt;
            if (Math.abs(diff) <= maxStep) {
              a.yaw = YAW_NORTH;
              a.phase = 'ENTER_HD';
            } else {
              a.yaw += Math.sign(diff) * maxStep;
              a.walkPhase += 3.4 * dt;
              targetLegAngle = Math.sin(a.walkPhase) * 0.2;
              walkBounce = Math.abs(Math.sin(a.walkPhase)) * 0.01;
            }
            targetHeadYaw = -0.24;
            break;
          }

          case 'ENTER_HD': {
            const step = speedApproach * 1.1 * dt;
            a.z -= step;
            a.walkPhase += step * 2.8;
            targetLegAngle = Math.sin(a.walkPhase) * 0.34;
            walkBounce = Math.abs(Math.sin(a.walkPhase)) * 0.016;
            targetHeadYaw = 0;
            targetHeadPitch = 0.16;
            if (a.z <= a.zApproachHD) {
              a.z = a.zApproachHD;
              a.timer = 0;
              a.phase = 'LOAD_WAIT';
            }
            break;
          }
        }

        const smooth = Math.min(1, dt * 11);
        a.legAngle += (targetLegAngle - a.legAngle) * smooth;
        a.torsoTilt += (targetTorsoTilt - a.torsoTilt) * smooth;
        a.handleTilt += (targetHandleTilt - a.handleTilt) * smooth;
        a.headYaw += (targetHeadYaw - a.headYaw) * Math.min(1, dt * 6);
        a.headPitch += (targetHeadPitch - a.headPitch) * Math.min(1, dt * 6);

        if (refs.torsoGroup) {
          refs.torsoGroup.position.y = 0.8 + walkBounce;
        }
      }

      // Sync transforms to Three.js scene graph & expose live position for cinematic tracking
      const shared = simRuntime.handliftAgents[i];
      if (shared) {
        shared.x = a.x;
        shared.z = a.z;
        shared.yaw = a.yaw;
        shared.hasLoad = a.hasLoad;
        shared.phase = a.phase;
      } else {
        simRuntime.handliftAgents[i] = {
          hdId: a.hdId,
          x: a.x,
          z: a.z,
          yaw: a.yaw,
          hasLoad: a.hasLoad,
          phase: a.phase,
        };
      }

      if (refs.root) {
        refs.root.position.set(a.x, 0, a.z);
        refs.root.rotation.y = a.yaw;
      }
      if (refs.liftGroup) {
        refs.liftGroup.position.y = a.liftY;
      }
      if (refs.payloadGroup) {
        refs.payloadGroup.visible = a.hasLoad;
      }
      if (refs.handleGroup) {
        refs.handleGroup.rotation.x = a.handleTilt;
      }
      if (refs.leftLegGroup) {
        refs.leftLegGroup.rotation.x = a.legAngle;
      }
      if (refs.rightLegGroup) {
        refs.rightLegGroup.rotation.x = -a.legAngle;
      }
      if (refs.torsoGroup) {
        refs.torsoGroup.rotation.x = a.torsoTilt;
      }
      if (refs.headGroup) {
        refs.headGroup.rotation.y = a.headYaw;
        refs.headGroup.rotation.x = a.headPitch;
      }
    }
  });

  return (
    <group name="handlift-delivery-operators">
      {agentsRef.current.map((agent, idx) => (
        <group
          key={agent.hdId}
          ref={(el) => {
            refsList.current[idx].root = el;
          }}
          position={[agent.x, 0, agent.z]}
          rotation={[0, agent.yaw, 0]}
        >
          {/* Grounded Handlift Pump, Coil Spring & Red Polyurethane Wheels */}
          <mesh geometry={geos.baseDark} material={MATS.darkSteel} />
          <mesh geometry={geos.baseRed} material={MATS.accentRed} />
          <mesh geometry={geos.baseChrome} material={MATS.chromeMetal} />

          {/* Liftable Yellow Forks, Sloped Bulkhead & Carried GOOD Bolt Box */}
          <group
            ref={(el) => {
              refsList.current[idx].liftGroup = el;
            }}
            position={[0, agent.liftY, 0]}
          >
            <mesh geometry={geos.forksYellow} material={MATS.craneYellow} castShadow receiveShadow />
            <mesh geometry={geos.forksDark} material={MATS.darkSteel} />

            {/* Blue GOOD Output Box + Mini Wood Pallet (visible when delivering HD -> RL) */}
            <group
              ref={(el) => {
                refsList.current[idx].payloadGroup = el;
              }}
              visible={agent.hasLoad}
            >
              <mesh geometry={geos.payloadWood} material={MATS.palletWoodDark} />
              <mesh geometry={geos.payloadBlue} material={MATS.toteBlue} castShadow />
              <mesh geometry={geos.payloadDark} material={MATS.darkSteel} />
              <mesh geometry={geos.payloadSilver} material={MATS.silverMetal} />
              <mesh geometry={geos.payloadChrome} material={MATS.chromeMetal} />
              <mesh geometry={geos.payloadTag} material={MATS.goodTag} />
            </group>
          </group>

          {/* Pivoting Black Steering Handle & Ergonomic D-Loop Grip */}
          <group
            ref={(el) => {
              refsList.current[idx].handleGroup = el;
            }}
            position={[0, 0.26, -0.27]}
            rotation={[HANDLE_BASE_TILT, 0, 0]}
          >
            <mesh geometry={geos.handleDark} material={MATS.darkSteel} castShadow />
            <mesh geometry={geos.handleDecal} material={MATS.safetyYellow} />
          </group>

          {/* Pixar Delivery Operator (Blue Cap, SHTS Blue Shirt, Lime Safety Vest) */}
          <mesh geometry={geos.hipNavy} material={MATS.operatorNavy} />

          {/* Articulated Walking Left Leg */}
          <group
            ref={(el) => {
              refsList.current[idx].leftLegGroup = el;
            }}
            position={[0.11, 0.74, -0.82]}
          >
            <mesh geometry={geos.legNavy} material={MATS.operatorNavy} castShadow />
            <mesh geometry={geos.legBoot} material={MATS.darkSteel} />
            <mesh geometry={geos.legSole} material={MATS.safetyYellow} />
          </group>

          {/* Articulated Walking Right Leg */}
          <group
            ref={(el) => {
              refsList.current[idx].rightLegGroup = el;
            }}
            position={[-0.11, 0.74, -0.82]}
          >
            <mesh geometry={geos.legNavy} material={MATS.operatorNavy} castShadow />
            <mesh geometry={geos.legBoot} material={MATS.darkSteel} />
            <mesh geometry={geos.legSole} material={MATS.safetyYellow} />
          </group>

          {/* Torso with Both Arms Gripping the Handlift Handle */}
          <group
            ref={(el) => {
              refsList.current[idx].torsoGroup = el;
            }}
            position={[0, 0.8, -0.82]}
            rotation={[agent.torsoTilt, 0, 0]}
          >
            <mesh geometry={geos.torsoShirt} material={MATS.operatorShirt} castShadow />
            <mesh geometry={geos.torsoVest} material={MATS.operatorVest} />
            <mesh geometry={geos.torsoWhite} material={MATS.panelWhite} />

            {/* Animated Head + Blue Factory Cap + Safety Glasses */}
            <group
              ref={(el) => {
                refsList.current[idx].headGroup = el;
              }}
              position={[0, 0.48, 0]}
            >
              <mesh geometry={geos.headSkin} material={MATS.operatorSkin} castShadow />
              <mesh geometry={geos.headDark} material={MATS.darkSteel} />
              <mesh geometry={geos.headCapBlue} material={MATS.operatorCap} castShadow />
              <mesh geometry={geos.headCapAccent} material={MATS.panelWhite} />
              <mesh geometry={geos.headGlasses} material={MATS.glassPane} />
            </group>
          </group>
        </group>
      ))}
    </group>
  );
});
