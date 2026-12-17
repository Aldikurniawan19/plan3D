import * as THREE from 'three';
import { GeometryPart, mergeTransformedGeometries, pushBoltMoundParts } from './geometryUtils';
import { GEOS, getRoundedBox } from './materials';

/**
 * Pre-merged static geometry prefabs per material for Cold Heading (HD) and Thread Rolling (RL).
 * Rendered via InstancedMesh (6 HD + 18 RL) in MachinesGrid.tsx for high FPS.
 */
export interface MachineStaticPrefab {
  green: THREE.BufferGeometry;
  rollGreen?: THREE.BufferGeometry;
  castIron: THREE.BufferGeometry;
  darkSteel: THREE.BufferGeometry;
  chrome: THREE.BufferGeometry;
  silver?: THREE.BufferGeometry;
  red?: THREE.BufferGeometry;
  orange?: THREE.BufferGeometry;
  coolantBlue?: THREE.BufferGeometry;
  yellow?: THREE.BufferGeometry;
  white?: THREE.BufferGeometry;
  toteBlue?: THREE.BufferGeometry;
  goodTag?: THREE.BufferGeometry;
  ngTag?: THREE.BufferGeometry;
  hmiScreen: THREE.BufferGeometry;
  controlFace?: THREE.BufferGeometry;
}

let cachedHD: MachineStaticPrefab | null = null;
let cachedRL: MachineStaticPrefab | null = null;

function pushYellowFloorFrame(
  target: GeometryPart[],
  cx: number,
  cz: number,
  w: number,
  d: number,
  thick = 0.09
) {
  const barX = getRoundedBox(w, 0.032, thick, 0.012, 2);
  const barZ = getRoundedBox(thick, 0.032, d - thick * 2, 0.012, 2);
  const y = 0.018;
  target.push({ geo: barX, pos: [cx, y, cz - d / 2 + thick / 2] });
  target.push({ geo: barX, pos: [cx, y, cz + d / 2 - thick / 2] });
  target.push({ geo: barZ, pos: [cx - w / 2 + thick / 2, y, cz] });
  target.push({ geo: barZ, pos: [cx + w / 2 - thick / 2, y, cz] });
}

export function getColdHeadingPrefab(): MachineStaticPrefab {
  if (cachedHD) return cachedHD;

  // --- Main L-shaped Cold Heading Machine Body (240cm width profile from CAD) ---
  const baseFront = getRoundedBox(2.04, 0.44, 2.26, 0.1, 3);
  const baseRear = getRoundedBox(2.86, 0.44, 1.66, 0.1, 3);
  const bodyFront = getRoundedBox(1.92, 1.24, 2.14, 0.16, 3);
  const bodyRear = getRoundedBox(2.74, 1.24, 1.54, 0.16, 3);
  const upperHood = getRoundedBox(2.55, 0.44, 1.32, 0.14, 3);

  // Rear-Right Green Extension Housing (90cm block in CAD)
  const rightExtBase = getRoundedBox(1.42, 0.24, 1.0, 0.06, 2);
  const rightExtBody = getRoundedBox(1.36, 0.96, 0.94, 0.13, 3);

  // Left-Side Dark Electric Control Cabinet (38 x 73cm block tucked into North recess in CAD)
  const elecPanel = getRoundedBox(1.12, 1.36, 0.62, 0.1, 3);
  const louverFin = getRoundedBox(0.9, 0.07, 0.06, 0.025, 2);

  // Left-Side White Utility Cabinet / Pan (59 x 59cm yellow-framed square in CAD)
  const whiteBoxBody = getRoundedBox(0.76, 0.52, 0.76, 0.09, 3);
  const whiteBoxRim = getRoundedBox(0.8, 0.055, 0.8, 0.022, 2);

  // Direct Machine GOOD Output Box + Stand right under front-North discharge chute
  const directGoodStand = getRoundedBox(0.7, 0.12, 0.7, 0.04, 2);
  const directGoodBody = getRoundedBox(0.58, 0.44, 0.58, 0.06, 3);
  const directGoodRim = getRoundedBox(0.62, 0.055, 0.62, 0.022, 2);
  const directGoodHandle = getRoundedBox(0.04, 0.07, 0.22, 0.015, 2);

  // Wire Straightener Arm + Rollers (receiving wire from West rolling stand)
  const straightArm = getRoundedBox(1.18, 0.2, 0.32, 0.07, 2);
  const roller = new THREE.CapsuleGeometry(0.058, 0.08, 6, 10);

  // Discharge Chutes (front-North into Direct Good Output Box, South side into NG Red Box)
  const goodChute = getRoundedBox(0.62, 0.09, 0.38, 0.03, 2);
  const goodChuteSide = getRoundedBox(0.62, 0.14, 0.04, 0.015, 2);
  const ngChute = getRoundedBox(0.42, 0.1, 0.52, 0.035, 2);

  // --- Per-Machine Box Collection Area (3 Blue Boxes in Yellow Frame, circled BLUE in CAD) ---
  const goodBoxBody = getRoundedBox(0.56, 0.44, 0.76, 0.06, 3);
  const goodBoxRim = getRoundedBox(0.6, 0.055, 0.8, 0.022, 2);
  const goodTagGeo = new THREE.PlaneGeometry(0.32, 0.14);

  // --- NOT GOOD (NG) Output Box (Red Box on South side of body, circled RED in CAD) ---
  const ngBoxBody = getRoundedBox(0.82, 0.46, 0.62, 0.065, 3);
  const ngBoxRim = getRoundedBox(0.86, 0.055, 0.66, 0.022, 2);
  const ngTagGeo = new THREE.PlaneGeometry(0.36, 0.16);

  // --- West Wall Spare Blue 3-Box Row (100cm yellow-framed boxes at bottom of CAD) ---
  const wallBoxBody = getRoundedBox(0.56, 0.38, 0.42, 0.055, 2);
  const wallBoxRim = getRoundedBox(0.6, 0.05, 0.46, 0.02, 2);

  // --- Material / Rolling Stand (Green Circular 6-Spoke Reel, circled GREEN in CAD) ---
  const rollDisk = new THREE.CylinderGeometry(1.24, 1.3, 0.16, 28);
  const rollOuterRing = new THREE.TorusGeometry(1.22, 0.055, 10, 32);
  const rollSpokeBar = getRoundedBox(2.38, 0.085, 0.085, 0.03, 2);
  const rollCore = new THREE.CylinderGeometry(0.44, 0.48, 1.32, 20);
  const rollCoreCap = new THREE.SphereGeometry(0.36, 14, 10);

  // --- Rear-Right Aisle Rack / Staging Shelf (top-right yellow-framed grid in CAD) ---
  const rackPost = getRoundedBox(0.08, 0.64, 0.08, 0.03, 2);
  const rackDeck = getRoundedBox(1.24, 0.07, 0.72, 0.028, 2);
  const rackSlat = getRoundedBox(1.16, 0.04, 0.09, 0.015, 2);

  // --- Misc Details ---
  const footGeo = new THREE.CylinderGeometry(0.12, 0.15, 0.08, 12);
  const recessedBay = getRoundedBox(0.84, 0.72, 0.16, 0.05, 2);
  const andonPole = new THREE.CylinderGeometry(0.034, 0.034, 0.68, 10);
  const estopBall = new THREE.SphereGeometry(0.052, 10, 8);

  // HMI screen mounted on top-North sloped face of electrical cabinet
  const hmiPlane = new THREE.PlaneGeometry(0.56, 0.34);
  hmiPlane.rotateX(-0.55);
  const hmiScreenMerged = mergeTransformedGeometries([
    { geo: hmiPlane, pos: [1.42, 1.66, -0.96], rot: [0, Math.PI, 0] },
  ]);
  hmiPlane.dispose();

  const greenParts: GeometryPart[] = [
    { geo: bodyFront, pos: [-0.45, 1.04, -0.05] },
    { geo: bodyRear, pos: [1.95, 1.04, 0.26] },
    { geo: upperHood, pos: [1.15, 1.84, 0.18] },
    { geo: rightExtBody, pos: [2.85, 0.7, 1.52] },
    // Direct GOOD discharge chute feeding straight into the front-North GOOD output box
    { geo: goodChute, pos: [-1.62, 0.86, -0.78], rot: [0, 0, 0.42] },
    { geo: goodChuteSide, pos: [-1.62, 0.91, -0.97], rot: [0, 0, 0.42] },
    { geo: goodChuteSide, pos: [-1.62, 0.91, -0.59], rot: [0, 0, 0.42] },
  ];

  const rollGreenParts: GeometryPart[] = [
    { geo: rollDisk, pos: [-6.6, 0.08, 0] },
    { geo: rollOuterRing, pos: [-6.6, 0.17, 0], rot: [Math.PI / 2, 0, 0] },
    { geo: rollCore, pos: [-6.6, 0.68, 0] },
  ];

  const castIronParts: GeometryPart[] = [
    { geo: baseFront, pos: [-0.45, 0.24, -0.05] },
    { geo: baseRear, pos: [1.95, 0.24, 0.26] },
    { geo: rightExtBase, pos: [2.85, 0.14, 1.52] },
  ];

  const darkSteelParts: GeometryPart[] = [
    // Leveling feet under L-body
    { geo: footGeo, pos: [-1.32, 0.04, -1.04] },
    { geo: footGeo, pos: [-1.32, 0.04, 0.94] },
    { geo: footGeo, pos: [0.42, 0.04, -1.04] },
    { geo: footGeo, pos: [0.42, 0.04, 0.94] },
    { geo: footGeo, pos: [3.2, 0.04, -0.44] },
    { geo: footGeo, pos: [3.2, 0.04, 0.94] },
    // Recessed service bay on South side of front body
    { geo: recessedBay, pos: [-0.45, 0.94, 0.98] },
    // Electrical control cabinet (38x73) + cooling louvers
    { geo: elecPanel, pos: [1.42, 0.96, -0.88] },
    { geo: louverFin, pos: [2.85, 0.56, 2.0] },
    { geo: louverFin, pos: [2.85, 0.74, 2.0] },
    { geo: louverFin, pos: [2.85, 0.92, 2.0] },
    // Stand tray & rim/handles for Direct GOOD Output Box at machine discharge mouth
    { geo: directGoodStand, pos: [-1.88, 0.06, -0.78] },
    { geo: directGoodRim, pos: [-1.88, 0.555, -0.78] },
    { geo: directGoodHandle, pos: [-2.18, 0.42, -0.78] },
    { geo: directGoodHandle, pos: [-1.58, 0.42, -0.78] },
    // White box top rim
    { geo: whiteBoxRim, pos: [-0.15, 0.54, -1.68] },
    // 6-spoke bars on Material/Rolling stand (3 diametral bars at 0, 60, 120 deg)
    { geo: rollSpokeBar, pos: [-6.6, 0.19, 0], rot: [0, 0, 0] },
    { geo: rollSpokeBar, pos: [-6.6, 0.19, 0], rot: [0, Math.PI / 3, 0] },
    { geo: rollSpokeBar, pos: [-6.6, 0.19, 0], rot: [0, (2 * Math.PI) / 3, 0] },
    // Andon cap on top of pole
    { geo: GEOS.andonCap, pos: [2.32, 2.0 + 1.07, -0.32] },
    // Rear-right rack posts
    { geo: rackPost, pos: [4.38, 0.32, 0.92] },
    { geo: rackPost, pos: [5.52, 0.32, 0.92] },
    { geo: rackPost, pos: [4.38, 0.32, 1.54] },
    { geo: rackPost, pos: [5.52, 0.32, 1.54] },
  ];

  const chromeParts: GeometryPart[] = [
    // Wire feed arc from rolling stand to machine straightener
    { geo: GEOS.hdWireArc },
    // Straightener rollers
    { geo: roller, pos: [-1.25, 1.37, 0.58] },
    { geo: roller, pos: [-1.48, 1.37, 0.58] },
    { geo: roller, pos: [-1.71, 1.37, 0.58] },
    { geo: roller, pos: [-1.94, 1.37, 0.58] },
    // Mandrel top dome on rolling stand
    { geo: rollCoreCap, pos: [-6.6, 1.35, 0] },
    // Andon signal pole
    { geo: andonPole, pos: [2.32, 2.0 + 0.34, -0.32] },
  ];

  const silverParts: GeometryPart[] = [];
  const toteBlueParts: GeometryPart[] = [];
  const goodTagParts: GeometryPart[] = [];

  // Direct GOOD Output Box right under the machine discharge chute (-1.88, -0.78)
  const dgX = -1.88;
  const dgZ = -0.78;
  toteBlueParts.push({ geo: directGoodBody, pos: [dgX, 0.34, dgZ] });
  goodTagParts.push({ geo: goodTagGeo, pos: [dgX, 0.35, dgZ + 0.296] });
  goodTagParts.push({ geo: goodTagGeo, pos: [dgX, 0.35, dgZ - 0.296], rot: [0, Math.PI, 0] });
  goodTagParts.push({ geo: goodTagGeo, pos: [dgX - 0.296, 0.35, dgZ], rot: [0, -Math.PI / 2, 0] });
  pushBoltMoundParts(chromeParts, silverParts, {
    cx: dgX,
    baseY: 0.54,
    cz: dgZ,
    w: 0.5,
    d: 0.5,
    moundH: 0.16,
    boltCount: 34,
    seed: 7,
    peakOffsetX: 0.05,
    boltScale: 0.92,
  });

  // Per-Machine Box Collection Area (3 Blue Boxes in Yellow Frame, circled BLUE in CAD)
  const goodBoxXs = [-4.08, -3.45, -2.82];
  goodBoxXs.forEach((gx, gIdx) => {
    const gz = 0.08;
    toteBlueParts.push({ geo: goodBoxBody, pos: [gx, 0.24, gz] });
    darkSteelParts.push({ geo: goodBoxRim, pos: [gx, 0.455, gz] });
    goodTagParts.push({ geo: goodTagGeo, pos: [gx, 0.25, gz + 0.386] });
    goodTagParts.push({ geo: goodTagGeo, pos: [gx, 0.25, gz - 0.386], rot: [0, Math.PI, 0] });
    pushBoltMoundParts(chromeParts, silverParts, {
      cx: gx,
      baseY: 0.44,
      cz: gz,
      w: 0.48,
      d: 0.68,
      moundH: 0.14 + (gIdx % 2) * 0.025,
      boltCount: 28,
      seed: 19 + gIdx * 11,
      boltScale: 0.92,
    });
  });

  // 3 Spare Blue Boxes at aisle edge (100cm box row)
  const wallBoxZs = [-0.46, 0, 0.46];
  wallBoxZs.forEach((wz, wIdx) => {
    const wx = -9.55;
    toteBlueParts.push({ geo: wallBoxBody, pos: [wx, 0.21, wz] });
    darkSteelParts.push({ geo: wallBoxRim, pos: [wx, 0.395, wz] });
    pushBoltMoundParts(chromeParts, silverParts, {
      cx: wx,
      baseY: 0.385,
      cz: wz,
      w: 0.48,
      d: 0.34,
      moundH: 0.11,
      boltCount: 18,
      seed: 51 + wIdx * 7,
      boltScale: 0.85,
    });
  });

  // NOT GOOD (NG) Red Box on South side of machine body (circled RED in CAD)
  const ngX = 1.05;
  const ngZ = 1.55;
  const redParts: GeometryPart[] = [
    // Wire straightener arm
    { geo: straightArm, pos: [-1.62, 1.24, 0.58] },
    // E-stop button on control cabinet
    { geo: estopBall, pos: [1.82, 1.66, -0.96] },
    // Short red reject chute leading from machine body into NG Red box
    { geo: ngChute, pos: [ngX, 0.72, 1.18], rot: [0.36, 0, 0] },
    // NG Red Box body
    { geo: ngBoxBody, pos: [ngX, 0.25, ngZ] },
  ];
  darkSteelParts.push({ geo: ngBoxRim, pos: [ngX, 0.475, ngZ] });
  const ngTagParts: GeometryPart[] = [
    { geo: ngTagGeo, pos: [ngX, 0.26, ngZ + 0.316] },
    { geo: ngTagGeo, pos: [ngX - 0.416, 0.26, ngZ], rot: [0, -Math.PI / 2, 0] },
  ];
  pushBoltMoundParts(chromeParts, silverParts, {
    cx: ngX,
    baseY: 0.46,
    cz: ngZ,
    w: 0.72,
    d: 0.52,
    moundH: 0.14,
    boltCount: 30,
    seed: 83,
    peakOffsetZ: -0.06,
    boltScale: 0.92,
  });

  // White Box (59x59) + Rear-Right Rack Slats
  const whiteParts: GeometryPart[] = [
    { geo: whiteBoxBody, pos: [-0.15, 0.28, -1.68] },
    { geo: rackDeck, pos: [4.95, 0.34, 1.23] },
    { geo: rackSlat, pos: [4.95, 0.64, 0.98] },
    { geo: rackSlat, pos: [4.95, 0.64, 1.15] },
    { geo: rackSlat, pos: [4.95, 0.64, 1.32] },
    { geo: rackSlat, pos: [4.95, 0.64, 1.49] },
  ];

  // Yellow floor safety frames matching every yellow rectangle in the CAD drawing
  const yellowParts: GeometryPart[] = [];
  // Frame around 3 Good Blue Boxes
  pushYellowFloorFrame(yellowParts, -3.45, 0.08, 2.16, 1.04, 0.09);
  // Frame around Red NG Box
  pushYellowFloorFrame(yellowParts, ngX, ngZ, 1.06, 0.86, 0.085);
  // Frame around 59x59 White Box
  pushYellowFloorFrame(yellowParts, -0.15, -1.68, 0.98, 0.98, 0.085);
  // Frame around 100cm West-wall Blue Boxes
  pushYellowFloorFrame(yellowParts, -9.55, 0, 0.84, 1.66, 0.085);
  // Frame around Rear-Right Rack
  pushYellowFloorFrame(yellowParts, 4.95, 1.23, 1.44, 0.94, 0.085);

  cachedHD = {
    green: mergeTransformedGeometries(greenParts),
    rollGreen: mergeTransformedGeometries(rollGreenParts),
    castIron: mergeTransformedGeometries(castIronParts),
    darkSteel: mergeTransformedGeometries(darkSteelParts),
    chrome: mergeTransformedGeometries(chromeParts),
    silver: mergeTransformedGeometries(silverParts),
    red: mergeTransformedGeometries(redParts),
    yellow: mergeTransformedGeometries(yellowParts),
    white: mergeTransformedGeometries(whiteParts),
    toteBlue: mergeTransformedGeometries(toteBlueParts),
    goodTag: mergeTransformedGeometries(goodTagParts),
    ngTag: mergeTransformedGeometries(ngTagParts),
    hmiScreen: hmiScreenMerged,
  };

  footGeo.dispose();
  roller.dispose();
  rollDisk.dispose();
  rollOuterRing.dispose();
  rollCore.dispose();
  rollCoreCap.dispose();
  andonPole.dispose();
  estopBall.dispose();
  goodTagGeo.dispose();
  ngTagGeo.dispose();

  return cachedHD;
}

function createRlFlywheelGuardGeo(): THREE.BufferGeometry {
  // Curved green sheet-metal guard wrapping around the outer-West arc of the orange flywheel
  const shape = new THREE.Shape();
  const outerR = 0.56;
  const innerR = 0.495;
  const startA = 1.25; // ~72 deg (top)
  const endA = 4.78; // ~274 deg (bottom)
  shape.absarc(0, 0, outerR, startA, endA, false);
  shape.absarc(0, 0, innerR, endA, startA, true);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
    curveSegments: 22,
  });
  geo.translate(0, 0, -0.12);
  return geo;
}

function createRlCoolantHoseParts(): { blueGeo: THREE.BufferGeometry; nozzleGeo: THREE.BufferGeometry } {
  // Iconic arched royal-blue articulated Loc-Line coolant hose + bright orange tip nozzle aiming straight into dies
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.42, 1.5, -0.18),
    new THREE.Vector3(-0.32, 1.84, -0.14),
    new THREE.Vector3(-0.08, 2.02, -0.04),
    new THREE.Vector3(0.16, 1.94, 0.02),
    new THREE.Vector3(0.18, 1.66, 0.04),
  ]);

  const bead = new THREE.SphereGeometry(0.036, 8, 7);
  const blueParts: GeometryPart[] = [];
  const steps = 16;
  const up = new THREE.Vector3(0, 1, 0);
  const quat = new THREE.Quaternion();
  const euler = new THREE.Euler();

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const pt = curve.getPoint(t);
    const tan = curve.getTangent(t).normalize();
    quat.setFromUnitVectors(up, tan);
    euler.setFromQuaternion(quat);
    blueParts.push({
      geo: bead,
      pos: [pt.x, pt.y, pt.z],
      rot: [euler.x, euler.y, euler.z],
      scale: [0.92, 1.28, 0.92],
    });
  }

  const endPt = curve.getPoint(1);
  const endTan = curve.getTangent(1).normalize();
  quat.setFromUnitVectors(up, endTan);
  euler.setFromQuaternion(quat);
  const nozzleCone = new THREE.CylinderGeometry(0.016, 0.032, 0.11, 10);
  const nozzleGeo = mergeTransformedGeometries([
    {
      geo: nozzleCone,
      pos: [endPt.x + endTan.x * 0.06, endPt.y + endTan.y * 0.06, endPt.z + endTan.z * 0.06],
      rot: [euler.x, euler.y, euler.z],
    },
  ]);

  const blueGeo = mergeTransformedGeometries(blueParts);
  bead.dispose();
  nozzleCone.dispose();
  return { blueGeo, nozzleGeo };
}

export function getThreadRollingPrefab(): MachineStaticPrefab {
  if (cachedRL) return cachedRL;

  // --- Main Heavy Green Pedestal, Mounting Ears & Stepped Splash Guards ---
  const mainPedestal = getRoundedBox(2.38, 0.96, 1.56, 0.08, 3);
  const baseSkirt = getRoundedBox(2.44, 0.1, 1.62, 0.04, 2);
  const cornerLug = getRoundedBox(0.24, 0.14, 0.24, 0.035, 2);
  const sidePumpBox = getRoundedBox(0.32, 0.56, 0.62, 0.05, 2);
  const sideTermBox = getRoundedBox(0.2, 0.18, 0.22, 0.03, 2);

  // Stepped oil/splash guard walls around upper rolling deck (matching reference photo silhouette)
  const guardWallNW = getRoundedBox(0.62, 0.46, 0.56, 0.045, 2);
  const guardWallSW = getRoundedBox(0.62, 0.42, 0.48, 0.045, 2);
  const guardFrontLip = getRoundedBox(0.38, 0.34, 0.28, 0.04, 2);

  // Central flat-die bed, stationary die block, gib rail & clamping bolts
  const dieBedPlate = getRoundedBox(1.82, 0.14, 0.96, 0.035, 2);
  const statDieHousing = getRoundedBox(0.92, 0.36, 0.34, 0.05, 2);
  const gibRailWall = getRoundedBox(1.12, 0.34, 0.24, 0.045, 2);
  const statDieSteel = getRoundedBox(0.74, 0.2, 0.1, 0.02, 2);
  const clampBoltGeo = new THREE.CylinderGeometry(0.034, 0.034, 0.24, 8);
  const clampKnobGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.06, 6);

  // Crank drive head + curved green flywheel guard + lower belt shroud + bearing boss
  const crankHead = getRoundedBox(0.86, 0.68, 0.64, 0.08, 3);
  const flywheelGuard = createRlFlywheelGuardGeo();
  const guardBackDisk = new THREE.CylinderGeometry(0.54, 0.54, 0.045, 22);
  const beltDropShroud = getRoundedBox(0.46, 0.68, 0.24, 0.06, 2);
  const bearingCollar = new THREE.CylinderGeometry(0.12, 0.12, 0.36, 14);
  const lubePost = new THREE.CylinderGeometry(0.046, 0.046, 0.58, 12);

  // Cantilevered Vibratory Hopper Support Strut, Platform & Flared Green Catch Pan
  const bowlStrut = getRoundedBox(0.86, 0.095, 0.11, 0.025, 2);
  const bowlPlatform = getRoundedBox(0.76, 0.075, 0.72, 0.025, 2);
  const bowlStud = new THREE.CylinderGeometry(0.022, 0.022, 0.24, 8);
  const bowlBaseDrum = new THREE.CylinderGeometry(0.38, 0.4, 0.18, 20);

  // Inclined Twin Chrome Feed-Rail Slide Track (from hopper bowl down into flat-die bed)
  const railBed = getRoundedBox(1.06, 0.1, 0.24, 0.03, 2);
  const chromeRailBar = getRoundedBox(1.14, 0.052, 0.044, 0.015, 2);
  const railClamp = getRoundedBox(0.08, 0.11, 0.28, 0.02, 2);

  // Tall Rear Control Panel Box (White 4x3 Push-Button Panel with Dark Bezel) + Conduit Mast
  const panelMast = new THREE.CylinderGeometry(0.062, 0.072, 0.88, 12);
  const panelBezel = getRoundedBox(0.98, 0.74, 0.15, 0.055, 3);
  const panelFacePlane = new THREE.PlaneGeometry(0.9, 0.66);
  const andonPole = new THREE.CylinderGeometry(0.032, 0.032, 0.52, 10);

  // Front-West Output Discharge Chute + Output Finished Bolt Box (-2.65) + Input Blank Stand (+2.65)
  const outChuteFloor = getRoundedBox(1.04, 0.085, 0.48, 0.03, 2);
  const outChuteSide = getRoundedBox(1.04, 0.2, 0.048, 0.016, 2);
  const outBoxBody = getRoundedBox(0.96, 0.52, 0.96, 0.1, 3);
  const outBoxRim = getRoundedBox(1.02, 0.06, 1.02, 0.025, 2);
  const hopperStand = getRoundedBox(1.12, 0.28, 1.12, 0.08, 3);
  const liftRamp = getRoundedBox(0.84, 0.12, 0.32, 0.035, 2);
  const anchorBolt = new THREE.CylinderGeometry(0.028, 0.028, 0.06, 6);
  const oilGauge = new THREE.CylinderGeometry(0.06, 0.06, 0.18, 12);

  // Blue articulated coolant hose + orange tip nozzle
  const { blueGeo: coolantBlueGeo, nozzleGeo: coolantNozzleGeo } = createRlCoolantHoseParts();

  // Tall rear control panel transform
  const panelPos: [number, number, number] = [-0.36, 2.62, -0.78];
  const panelRot: [number, number, number] = [0.08, -0.12, 0];

  const faceGeoOffset = panelFacePlane.clone();
  faceGeoOffset.translate(0, 0, 0.078);
  const controlFaceMerged = mergeTransformedGeometries([
    { geo: faceGeoOffset, pos: panelPos, rot: panelRot },
  ]);
  faceGeoOffset.dispose();
  panelFacePlane.dispose();

  // Yellow safety frames around Input Blank Tote (+X) and Output Finished Bolt Box (-X)
  const yellowParts: GeometryPart[] = [];
  pushYellowFloorFrame(yellowParts, 2.65, 0, 1.38, 1.38, 0.085);
  pushYellowFloorFrame(yellowParts, -2.65, 0, 1.32, 1.32, 0.085);

  // --- Industrial Operator Loading Platform Stairs on North Side of Hopper (x: 1.14..2.50, z: -1.50..-0.82) ---
  const stairDeck = getRoundedBox(0.72, 0.06, 0.68, 0.02, 2);
  const stairDeckRimX = getRoundedBox(0.74, 0.066, 0.045, 0.014, 2);
  const stairDeckRimZ = getRoundedBox(0.045, 0.066, 0.68, 0.014, 2);
  const stairStep = getRoundedBox(0.28, 0.05, 0.64, 0.015, 2);
  const stairStepNose = getRoundedBox(0.04, 0.054, 0.64, 0.012, 2);
  const stairLegTall = getRoundedBox(0.062, 0.66, 0.062, 0.018, 2);
  const stairLegShort = getRoundedBox(0.062, 0.22, 0.062, 0.018, 2);
  const stairFootPad = getRoundedBox(0.11, 0.024, 0.11, 0.008, 1);
  const stairStringer = getRoundedBox(0.86, 0.07, 0.042, 0.015, 2);
  const railPostVert = new THREE.CylinderGeometry(0.022, 0.022, 0.9, 10);
  const railPostLow = new THREE.CylinderGeometry(0.022, 0.022, 0.72, 10);
  const railBarTopX = new THREE.CylinderGeometry(0.022, 0.022, 0.68, 10);
  const railBarTopZ = new THREE.CylinderGeometry(0.022, 0.022, 0.68, 10);
  const railSlopeBar = new THREE.CylinderGeometry(0.022, 0.022, 0.92, 10);
  const railCornerBall = new THREE.SphereGeometry(0.028, 8, 6);

  const stZ = -1.16;
  const stZNorth = -1.48;
  const stZSouth = -0.84;

  // Yellow safety trim on top platform + step noses + tubular safety handrails
  yellowParts.push(
    { geo: stairDeckRimX, pos: [1.48, 0.66, stZNorth] },
    { geo: stairDeckRimX, pos: [1.48, 0.66, stZSouth] },
    { geo: stairDeckRimZ, pos: [1.14, 0.66, stZ] },
    { geo: stairStepNose, pos: [2.15, 0.44, stZ] },
    { geo: stairStepNose, pos: [2.41, 0.22, stZ] },
    // Back (North) & West safety guardrail posts around top platform (y = 0.66 .. 1.56)
    { geo: railPostVert, pos: [1.15, 1.11, stZNorth] },
    { geo: railPostVert, pos: [1.81, 1.11, stZNorth] },
    { geo: railPostVert, pos: [1.15, 1.11, stZSouth] },
    { geo: railPostVert, pos: [1.81, 1.11, stZSouth] },
    // Lower stair entry posts (at East bottom step)
    { geo: railPostLow, pos: [2.44, 0.56, stZNorth] },
    { geo: railPostLow, pos: [2.44, 0.56, stZSouth] },
    // Top & mid horizontal guard rails (North back & West side; South side stays open toward hopper!)
    { geo: railBarTopX, pos: [1.48, 1.56, stZNorth], rot: [0, 0, Math.PI / 2] },
    { geo: railBarTopX, pos: [1.48, 1.14, stZNorth], rot: [0, 0, Math.PI / 2] },
    { geo: railBarTopZ, pos: [1.15, 1.56, stZ], rot: [Math.PI / 2, 0, 0] },
    { geo: railBarTopZ, pos: [1.15, 1.14, stZ], rot: [Math.PI / 2, 0, 0] },
    // Sloped stair handrails descending from top platform (1.81, 1.56) to bottom step (2.44, 0.92)
    { geo: railSlopeBar, pos: [2.125, 1.24, stZNorth], rot: [0, 0, 0.78] },
    { geo: railSlopeBar, pos: [2.125, 1.24, stZSouth], rot: [0, 0, 0.78] },
    // Smooth rounded handrail corner joints
    { geo: railCornerBall, pos: [1.15, 1.56, stZNorth] },
    { geo: railCornerBall, pos: [1.81, 1.56, stZNorth] },
    { geo: railCornerBall, pos: [1.15, 1.56, stZSouth] },
    { geo: railCornerBall, pos: [1.81, 1.56, stZSouth] },
    { geo: railCornerBall, pos: [2.44, 0.92, stZNorth] },
    { geo: railCornerBall, pos: [2.44, 0.92, stZSouth] }
  );

  const greenParts: GeometryPart[] = [
    { geo: mainPedestal, pos: [-0.22, 0.54, 0] },
    // 4 flared floor mounting lugs
    { geo: cornerLug, pos: [-1.42, 0.07, -0.76] },
    { geo: cornerLug, pos: [-1.42, 0.07, 0.76] },
    { geo: cornerLug, pos: [0.98, 0.07, -0.76] },
    { geo: cornerLug, pos: [0.98, 0.07, 0.76] },
    // Left auxiliary pump/coolant box
    { geo: sidePumpBox, pos: [-1.52, 0.44, -0.34] },
    // Stepped upper splash guard pockets around rolling zone
    { geo: guardWallNW, pos: [-1.1, 1.18, -0.5] },
    { geo: guardWallSW, pos: [-1.1, 1.16, 0.52] },
    { geo: guardFrontLip, pos: [-1.22, 1.12, 0.02] },
    // Stationary die housing & rear gib rail
    { geo: statDieHousing, pos: [0.12, 1.28, 0.34] },
    { geo: gibRailWall, pos: [-0.18, 1.28, -0.24] },
    // Eccentric crank drive head + curved green belt guard shroud + bearing collar + lube post
    { geo: crankHead, pos: [-0.46, 1.48, -0.44] },
    { geo: flywheelGuard, pos: [-0.98, 1.66, -0.46] },
    { geo: guardBackDisk, pos: [-0.98, 1.66, -0.59], rot: [Math.PI / 2, 0, 0] },
    { geo: beltDropShroud, pos: [-1.12, 1.16, -0.46], rot: [0, 0, -0.24] },
    { geo: bearingCollar, pos: [-0.98, 1.66, -0.62], rot: [Math.PI / 2, 0, 0] },
    { geo: lubePost, pos: [-0.66, 1.64, -0.34] },
    // Cantilevered vibratory hopper support arm, platform, wide saucer catch pan & drive drum
    { geo: bowlStrut, pos: [1.14, 1.12, -0.06], rot: [0, 0, 0.62] },
    { geo: bowlPlatform, pos: [1.44, 1.4, -0.06] },
    { geo: GEOS.rlCatchPan, pos: [1.44, 1.54, -0.06] },
    { geo: bowlBaseDrum, pos: [1.44, 1.6, -0.06] },
    // Inclined feed rail support bed
    { geo: railBed, pos: [0.76, 1.72, 0.0], rot: [0, 0, 0.56] },
    // Tall rear control panel conduit mast
    { geo: panelMast, pos: [-0.36, 1.98, -0.78] },
    // Front-West output discharge chute + output finished-bolt box
    { geo: outChuteFloor, pos: [-1.82, 0.88, 0], rot: [0, 0, 0.34] },
    { geo: outChuteSide, pos: [-1.82, 0.96, -0.24], rot: [0, 0, 0.34] },
    { geo: outChuteSide, pos: [-1.82, 0.96, 0.24], rot: [0, 0, 0.34] },
    { geo: outBoxBody, pos: [-2.65, 0.27, 0] },
  ];

  const darkSteelParts: GeometryPart[] = [
    { geo: baseSkirt, pos: [-0.22, 0.05, 0] },
    { geo: sideTermBox, pos: [-1.54, 0.8, -0.42] },
    { geo: dieBedPlate, pos: [-0.12, 1.07, 0.0] },
    // Rear tall control panel outer dark bezel
    { geo: panelBezel, pos: panelPos, rot: panelRot },
    // Vibratory hopper platform clamping studs
    { geo: bowlStud, pos: [1.18, 1.38, -0.3] },
    { geo: bowlStud, pos: [1.7, 1.38, -0.3] },
    { geo: bowlStud, pos: [1.18, 1.38, 0.18] },
    { geo: bowlStud, pos: [1.7, 1.38, 0.18] },
    // Rail clamp blocks along inclined feed track
    { geo: railClamp, pos: [0.56, 1.62, 0.0], rot: [0, 0, 0.56] },
    { geo: railClamp, pos: [0.96, 1.88, 0.0], rot: [0, 0, 0.56] },
    // Input hopper stand, output rim & Andon cap
    { geo: hopperStand, pos: [2.65, 0.14, 0] },
    { geo: outBoxRim, pos: [-2.65, 0.53, 0] },
    { geo: GEOS.andonCap, pos: [0.28, 3.06, -0.78] },
    // Operator Loading Platform Stairs structure (anti-slip deck, 2 ascending steps, stringers, legs & feet)
    { geo: stairDeck, pos: [1.48, 0.66, stZ] },
    { geo: stairStep, pos: [2.01, 0.44, stZ] },
    { geo: stairStep, pos: [2.27, 0.22, stZ] },
    { geo: stairStringer, pos: [2.12, 0.36, stZNorth], rot: [0, 0, -0.76] },
    { geo: stairStringer, pos: [2.12, 0.36, stZSouth], rot: [0, 0, -0.76] },
    { geo: stairLegTall, pos: [1.15, 0.33, stZNorth] },
    { geo: stairLegTall, pos: [1.15, 0.33, stZSouth] },
    { geo: stairLegTall, pos: [1.81, 0.33, stZNorth] },
    { geo: stairLegTall, pos: [1.81, 0.33, stZSouth] },
    { geo: stairLegShort, pos: [2.44, 0.11, stZNorth] },
    { geo: stairLegShort, pos: [2.44, 0.11, stZSouth] },
    { geo: stairFootPad, pos: [1.15, 0.012, stZNorth] },
    { geo: stairFootPad, pos: [1.15, 0.012, stZSouth] },
    { geo: stairFootPad, pos: [1.81, 0.012, stZNorth] },
    { geo: stairFootPad, pos: [1.81, 0.012, stZSouth] },
    { geo: stairFootPad, pos: [2.44, 0.012, stZNorth] },
    { geo: stairFootPad, pos: [2.44, 0.012, stZSouth] },
  ];

  // Precision ribbed serrations on stationary flat-die face (facing -Z toward rolling channel)
  const dieRib = getRoundedBox(0.7, 0.014, 0.018, 0.004, 1);
  for (let r = 0; r < 6; r++) {
    darkSteelParts.push({ geo: dieRib, pos: [0.12, 1.245 + r * 0.03, 0.078] });
  }

  // Row of 4 black horizontal die-clamping/adjusting bolts on South side of rolling bed
  for (const bx of [-0.18, 0.02, 0.22, 0.42]) {
    darkSteelParts.push({ geo: clampBoltGeo, pos: [bx, 1.3, 0.54], rot: [Math.PI / 2, 0, 0] });
    darkSteelParts.push({ geo: clampKnobGeo, pos: [bx, 1.3, 0.66], rot: [Math.PI / 2, 0, 0] });
  }

  const chromeParts: GeometryPart[] = [
    // Stationary flat die plate + precision machined thread-rolling groove ribs
    { geo: statDieSteel, pos: [0.12, 1.32, 0.13] },
    // Twin parallel chrome slide-rail feed bars from vibratory bowl into die channel
    { geo: chromeRailBar, pos: [0.76, 1.79, -0.065], rot: [0, 0, 0.56] },
    { geo: chromeRailBar, pos: [0.76, 1.79, 0.065], rot: [0, 0, 0.56] },
    // Auxiliary oil lubricator cup on front-left corner (matching photo)
    { geo: oilGauge, pos: [-1.18, 1.46, -0.56] },
    // Corner anchor bolt heads
    { geo: anchorBolt, pos: [-1.42, 0.16, -0.76] },
    { geo: anchorBolt, pos: [-1.42, 0.16, 0.76] },
    { geo: anchorBolt, pos: [0.98, 0.16, -0.76] },
    { geo: anchorBolt, pos: [0.98, 0.16, 0.76] },
    // Andon pole right beside tall control panel
    { geo: andonPole, pos: [0.28, 2.34, -0.78] },
    // Lift ramp from input tote up to hopper
    { geo: liftRamp, pos: [2.04, 1.34, -0.08], rot: [0, 0, -0.48] },
  ];

  const silverParts: GeometryPart[] = [];
  // Heaped 3D mound of freshly threaded & polished bolts inside Output Green Box (-2.65)
  pushBoltMoundParts(chromeParts, silverParts, {
    cx: -2.65,
    baseY: 0.51,
    cz: 0,
    w: 0.84,
    d: 0.84,
    moundH: 0.2,
    boltCount: 52,
    seed: 109,
    peakOffsetX: 0.09,
    boltScale: 1.0,
  });
  // Heaped 3D mound of blank bolts inside Input Blue Tote (+2.65)
  pushBoltMoundParts(chromeParts, silverParts, {
    cx: 2.65,
    baseY: 0.94,
    cz: 0,
    w: 0.84,
    d: 0.84,
    moundH: 0.16,
    boltCount: 44,
    seed: 137,
    boltScale: 0.96,
  });

  // Empty placeholder for castIron/hmiScreen so MachinesGrid stays clean
  const dummyTiny = new THREE.BoxGeometry(0.001, 0.001, 0.001);

  cachedRL = {
    green: mergeTransformedGeometries(greenParts),
    castIron: mergeTransformedGeometries([{ geo: dummyTiny, pos: [0, 0.05, 0] }]),
    darkSteel: mergeTransformedGeometries(darkSteelParts),
    chrome: mergeTransformedGeometries(chromeParts),
    silver: mergeTransformedGeometries(silverParts),
    orange: coolantNozzleGeo,
    coolantBlue: coolantBlueGeo,
    yellow: mergeTransformedGeometries(yellowParts),
    controlFace: controlFaceMerged,
    hmiScreen: mergeTransformedGeometries([{ geo: dummyTiny, pos: [0, 0.05, 0] }]),
  };

  clampBoltGeo.dispose();
  clampKnobGeo.dispose();
  flywheelGuard.dispose();
  guardBackDisk.dispose();
  bearingCollar.dispose();
  lubePost.dispose();
  bowlStud.dispose();
  bowlBaseDrum.dispose();
  panelMast.dispose();
  andonPole.dispose();
  anchorBolt.dispose();
  oilGauge.dispose();
  railPostVert.dispose();
  railPostLow.dispose();
  railBarTopX.dispose();
  railBarTopZ.dispose();
  railSlopeBar.dispose();
  railCornerBall.dispose();
  dummyTiny.dispose();

  return cachedRL;
}
