import * as THREE from 'three';
import { GeometryPart, mergeTransformedGeometries } from './geometryUtils';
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
  yellow?: THREE.BufferGeometry;
  white?: THREE.BufferGeometry;
  toteBlue?: THREE.BufferGeometry;
  goodTag?: THREE.BufferGeometry;
  ngTag?: THREE.BufferGeometry;
  hmiScreen: THREE.BufferGeometry;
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
  const directGoodPile = getRoundedBox(0.48, 0.09, 0.48, 0.03, 2);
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
  const goodBoltPile = getRoundedBox(0.46, 0.09, 0.66, 0.03, 2);
  const goodTagGeo = new THREE.PlaneGeometry(0.32, 0.14);

  // --- NOT GOOD (NG) Output Box (Red Box on South side of body, circled RED in CAD) ---
  const ngBoxBody = getRoundedBox(0.82, 0.46, 0.62, 0.065, 3);
  const ngBoxRim = getRoundedBox(0.86, 0.055, 0.66, 0.022, 2);
  const ngBoltPile = getRoundedBox(0.7, 0.085, 0.5, 0.03, 2);
  const ngTagGeo = new THREE.PlaneGeometry(0.36, 0.16);

  // --- West Wall Spare Blue 3-Box Row (100cm yellow-framed boxes at bottom of CAD) ---
  const wallBoxBody = getRoundedBox(0.56, 0.38, 0.42, 0.055, 2);
  const wallBoxRim = getRoundedBox(0.6, 0.05, 0.46, 0.02, 2);
  const wallBoltPile = getRoundedBox(0.46, 0.08, 0.32, 0.025, 2);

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
  const hexBoltHead = new THREE.CylinderGeometry(0.035, 0.035, 0.042, 6);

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
  silverParts.push({ geo: directGoodPile, pos: [dgX, 0.55, dgZ] });
  goodTagParts.push({ geo: goodTagGeo, pos: [dgX, 0.35, dgZ + 0.296] });
  goodTagParts.push({ geo: goodTagGeo, pos: [dgX, 0.35, dgZ - 0.296], rot: [0, Math.PI, 0] });
  goodTagParts.push({ geo: goodTagGeo, pos: [dgX - 0.296, 0.35, dgZ], rot: [0, -Math.PI / 2, 0] });
  for (const [bx, bz] of [
    [-0.12, -0.11],
    [0.11, -0.09],
    [-0.08, 0.11],
    [0.12, 0.1],
    [0.0, 0.0],
  ]) {
    chromeParts.push({ geo: hexBoltHead, pos: [dgX + bx, 0.605, dgZ + bz], rot: [0.2, bx * 6, 0.14] });
  }

  // Per-Machine Box Collection Area (3 Blue Boxes in Yellow Frame, circled BLUE in CAD)
  for (const gx of [-4.08, -3.45, -2.82]) {
    const gz = 0.08;
    toteBlueParts.push({ geo: goodBoxBody, pos: [gx, 0.24, gz] });
    darkSteelParts.push({ geo: goodBoxRim, pos: [gx, 0.455, gz] });
    silverParts.push({ geo: goodBoltPile, pos: [gx, 0.45, gz] });
    goodTagParts.push({ geo: goodTagGeo, pos: [gx, 0.25, gz + 0.386] });
    goodTagParts.push({ geo: goodTagGeo, pos: [gx, 0.25, gz - 0.386], rot: [0, Math.PI, 0] });
    // Shiny hex bolt heads peeking out of each Good box
    for (const [bx, bz] of [
      [-0.14, -0.18],
      [0.12, -0.12],
      [-0.08, 0.14],
      [0.14, 0.18],
    ]) {
      chromeParts.push({ geo: hexBoltHead, pos: [gx + bx, 0.505, gz + bz], rot: [0.18, bx * 5, 0.12] });
    }
  }

  // 3 Spare Blue Boxes at West wall edge (100cm box row at bottom of CAD)
  for (const wz of [-0.46, 0, 0.46]) {
    const wx = -9.55;
    toteBlueParts.push({ geo: wallBoxBody, pos: [wx, 0.21, wz] });
    darkSteelParts.push({ geo: wallBoxRim, pos: [wx, 0.395, wz] });
    silverParts.push({ geo: wallBoltPile, pos: [wx, 0.39, wz] });
  }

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
  silverParts.push({ geo: ngBoltPile, pos: [ngX, 0.465, ngZ] });
  const ngTagParts: GeometryPart[] = [
    { geo: ngTagGeo, pos: [ngX, 0.26, ngZ + 0.316] },
    { geo: ngTagGeo, pos: [ngX - 0.416, 0.26, ngZ], rot: [0, -Math.PI / 2, 0] },
  ];
  for (const [bx, bz] of [
    [-0.18, -0.08],
    [0.05, 0.1],
    [0.2, -0.06],
  ]) {
    chromeParts.push({ geo: hexBoltHead, pos: [ngX + bx, 0.515, ngZ + bz], rot: [0.25, bz * 6, 0.2] });
  }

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
  hexBoltHead.dispose();
  goodTagGeo.dispose();
  ngTagGeo.dispose();

  return cachedHD;
}

export function getThreadRollingPrefab(): MachineStaticPrefab {
  if (cachedRL) return cachedRL;

  const footGeo = new THREE.CylinderGeometry(0.12, 0.15, 0.08, 12);
  const inspDoor = getRoundedBox(1.12, 0.72, 0.08, 0.035, 2);
  const feedTrack = getRoundedBox(1.28, 0.13, 0.24, 0.05, 2);
  const hmiPod = getRoundedBox(0.78, 0.5, 0.26, 0.1, 3);
  const outChute = getRoundedBox(0.78, 0.14, 0.46, 0.05, 2);
  const hopperStand = getRoundedBox(1.12, 0.28, 1.12, 0.08, 3);
  const inFill = getRoundedBox(0.82, 0.11, 0.82, 0.04, 2);
  const outBoxBody = getRoundedBox(0.96, 0.52, 0.96, 0.1, 3);
  const outBoxRim = getRoundedBox(1.02, 0.06, 1.02, 0.025, 2);
  const outFill = getRoundedBox(0.82, 0.1, 0.82, 0.04, 2);
  const bowlDrive = new THREE.CylinderGeometry(0.4, 0.46, 0.32, 18);
  const liftRamp = getRoundedBox(0.86, 0.14, 0.34, 0.04, 2);
  const hexBoltHead = new THREE.CylinderGeometry(0.035, 0.035, 0.042, 6);

  const hmiPlane = new THREE.PlaneGeometry(0.42, 0.26);
  hmiPlane.translate(-0.08, 0.04, 0.135);
  const hmiScreenMerged = mergeTransformedGeometries([
    { geo: hmiPlane, pos: [0.22, 2.32, -0.34], rot: [0.18, 0, 0] },
  ]);
  hmiPlane.dispose();

  const andonCapGeo = GEOS.andonCap.clone();
  andonCapGeo.translate(0.24, 0.26 + 0.43, -0.02);

  const estopGeo = new THREE.SphereGeometry(0.052, 10, 8);
  estopGeo.translate(0.23, -0.06, 0.13);

  const yellowParts: GeometryPart[] = [];
  // Yellow safety frames around Input Blank Tote (+X) and Output Finished Bolt Box (-X)
  pushYellowFloorFrame(yellowParts, 2.65, 0, 1.38, 1.38, 0.085);
  pushYellowFloorFrame(yellowParts, -2.65, 0, 1.32, 1.32, 0.085);

  const chromeParts: GeometryPart[] = [
    { geo: feedTrack, pos: [0.32, 1.76, -0.06], rot: [0, 0, 0.24] },
    { geo: inFill, pos: [2.65, 0.96, 0] },
    { geo: outFill, pos: [-2.65, 0.53, 0] },
    { geo: liftRamp, pos: [1.96, 1.36, -0.1], rot: [0, 0, -0.45] },
  ];
  for (const [bx, bz] of [
    [-0.18, -0.14],
    [0.14, -0.1],
    [-0.1, 0.16],
    [0.18, 0.14],
  ]) {
    chromeParts.push({ geo: hexBoltHead, pos: [-2.65 + bx, 0.59, bz], rot: [0.2, bx * 5, 0.15] });
  }

  cachedRL = {
    green: mergeTransformedGeometries([
      { geo: GEOS.rlBody, pos: [0, 1.0, 0] },
      { geo: GEOS.rlConduit },
      { geo: outChute, pos: [-1.92, 0.84, 0.06], rot: [0, 0, 0.32] },
      { geo: outBoxBody, pos: [-2.65, 0.27, 0] },
    ]),
    castIron: mergeTransformedGeometries([{ geo: GEOS.rlBase, pos: [0, 0.25, 0] }]),
    darkSteel: mergeTransformedGeometries([
      { geo: footGeo, pos: [-1.45, 0.04, -0.68] },
      { geo: footGeo, pos: [1.45, 0.04, -0.68] },
      { geo: footGeo, pos: [-1.45, 0.04, 0.68] },
      { geo: footGeo, pos: [1.45, 0.04, 0.68] },
      { geo: inspDoor, pos: [0.35, 0.96, 0.8] },
      { geo: hopperStand, pos: [2.65, 0.14, 0] },
      { geo: outBoxRim, pos: [-2.65, 0.53, 0] },
      { geo: andonCapGeo, pos: [0.22, 2.32, -0.34], rot: [0.18, 0, 0] },
    ]),
    chrome: mergeTransformedGeometries(chromeParts),
    white: mergeTransformedGeometries([{ geo: hmiPod, pos: [0.22, 2.32, -0.34], rot: [0.18, 0, 0] }]),
    red: mergeTransformedGeometries([{ geo: estopGeo, pos: [0.22, 2.32, -0.34], rot: [0.18, 0, 0] }]),
    yellow: mergeTransformedGeometries(yellowParts),
    toteBlue: mergeTransformedGeometries([{ geo: bowlDrive, pos: [1.02, 1.7, -0.16] }]),
    hmiScreen: hmiScreenMerged,
  };
  footGeo.dispose();
  bowlDrive.dispose();
  andonCapGeo.dispose();
  estopGeo.dispose();
  hexBoltHead.dispose();

  return cachedRL;
}
