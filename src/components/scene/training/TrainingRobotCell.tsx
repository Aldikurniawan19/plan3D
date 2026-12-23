import { memo, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { usePlantStore } from '../../../store/usePlantStore';
import { GeometryPart, mergeTransformedGeometries } from '../../../three/geometryUtils';
import { MATS, getRoundedBox } from '../../../three/materials';
import {
  getTcDensoSkirtTexture,
  getTcRobotHmiTexture,
  getTcRobotSopSheetTexture,
  getTcWireMeshTexture,
} from '../../../three/textures';

// Industrial 6-Axis Robot Cell on the North half of the Right wing of Ruang Training Mesin
// Immediately North of the Plating Machine (Z: +2.6 .. +11.8, X: +6.8 .. +11.9)
const RC_MIN_X = 6.8;
const RC_MAX_X = 11.9;
const RC_MIN_Z = 2.6;
const RC_MAX_Z = 9.2;
const RC_W = RC_MAX_X - RC_MIN_X; // 5.1 m
const RC_D = RC_MAX_Z - RC_MIN_Z; // 6.6 m
const RC_CX = (RC_MIN_X + RC_MAX_X) / 2; // 9.35
const RC_CZ = (RC_MIN_Z + RC_MAX_Z) / 2; // 5.9
const CAGE_H = 2.34;
const MID_Y = 1.15;

// Protruding South Sloped-Roof Clear-Acrylic Conveyor / Loading Bay dimensions
const CB_MIN_X = RC_MIN_X + 0.22; // 7.02
const CB_MAX_X = RC_MAX_X - 0.22; // 11.68
const CB_W = CB_MAX_X - CB_MIN_X; // 4.66 m
const CB_CX = (CB_MIN_X + CB_MAX_X) / 2; // 9.35
const CB_FRONT_Z = RC_MAX_Z + 1.38; // 10.58
const CB_FRONT_H = 1.04;
const CB_BACK_H = 1.42;

// Left-side (North face, Z = 2.6) access door span
const DOOR_W = RC_W / 3; // 1.7 m (X: 6.8 .. 8.5)

interface RobotCellGeos {
  cageWhite: THREE.BufferGeometry;
  silverAlu: THREE.BufferGeometry;
  bronzeFrame: THREE.BufferGeometry;
  darkSteel: THREE.BufferGeometry;
  redBase: THREE.BufferGeometry;
  creamEquip: THREE.BufferGeometry;
  yellowParts: THREE.BufferGeometry;
  greenParts: THREE.BufferGeometry;
  royalBlue: THREE.BufferGeometry;
  clearGlass: THREE.BufferGeometry;
  amberShield: THREE.BufferGeometry;
  floorConduit: THREE.BufferGeometry;
  robotCables: THREE.BufferGeometry;
}

let cachedRcGeos: RobotCellGeos | null = null;

function pushCageSection(
  cageWhite: GeometryPart[],
  darkSteel: GeometryPart[],
  clearGlass: GeometryPart[],
  x1: number,
  z1: number,
  x2: number,
  z2: number
) {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  const cx = (x1 + x2) / 2;
  const cz = (z1 + z2) / 2;
  const ang = Math.atan2(dx, dz);

  for (const ry of [0.09, MID_Y, CAGE_H]) {
    cageWhite.push({
      geo: getRoundedBox(0.062, 0.062, len, 0.008, 1),
      pos: [cx, ry, cz],
      rot: [0, ang, 0],
    });
  }
  for (const [px, pz] of [
    [x1, z1],
    [x2, z2],
  ]) {
    cageWhite.push({ geo: getRoundedBox(0.068, CAGE_H, 0.068, 0.008, 1), pos: [px, CAGE_H / 2, pz] });
    // Square steel anchor foot plate under every cage post (Photo 1!)
    darkSteel.push({ geo: getRoundedBox(0.16, 0.024, 0.16, 0.004, 1), pos: [px, 0.025, pz] });
  }
  clearGlass.push({
    geo: new THREE.BoxGeometry(0.014, CAGE_H - MID_Y - 0.08, len - 0.08),
    pos: [cx, (MID_Y + CAGE_H) / 2, cz],
    rot: [0, ang, 0],
  });
}

function getRobotCellGeos(): RobotCellGeos {
  if (cachedRcGeos) return cachedRcGeos;

  const cageWhite: GeometryPart[] = [];
  const silverAlu: GeometryPart[] = [];
  const bronzeFrame: GeometryPart[] = [];
  const darkSteel: GeometryPart[] = [];
  const redBase: GeometryPart[] = [];
  const creamEquip: GeometryPart[] = [];
  const yellowParts: GeometryPart[] = [];
  const greenParts: GeometryPart[] = [];
  const royalBlue: GeometryPart[] = [];
  const clearGlass: GeometryPart[] = [];
  const amberShield: GeometryPart[] = [];

  // 1. GREEN ANTI-SLIP SAFETY FLOOR PAD + BLACK RUBBER PERIMETER TRIM (Photo 1)
  darkSteel.push({
    geo: getRoundedBox(RC_W + 0.44, 0.018, RC_D + 0.44, 0.006, 1),
    pos: [RC_CX, 0.012, RC_CZ],
  });
  greenParts.push({
    geo: getRoundedBox(RC_W + 0.24, 0.022, RC_D + 0.24, 0.005, 1),
    pos: [RC_CX, 0.015, RC_CZ],
  });

  // 2. HEAVY RAISED STEEL DIAMOND-PLATE ROBOT BASE PLINTH WITH RED "DENSO" SIDE SKIRTS (Photo 1!)
  const baseW = 3.25;
  const baseD = 2.55;
  const baseX = RC_CX + 0.08;
  const baseZ = RC_CZ - 0.15;
  redBase.push({ geo: getRoundedBox(baseW, 0.22, baseD, 0.012, 1), pos: [baseX, 0.13, baseZ] });
  silverAlu.push({ geo: getRoundedBox(baseW + 0.04, 0.045, baseD + 0.04, 0.008, 1), pos: [baseX, 0.255, baseZ] });
  for (const dz of [-0.82, 0.82]) {
    silverAlu.push({
      geo: getRoundedBox(0.055, 0.15, 0.36, 0.006, 1),
      pos: [baseX - baseW / 2 - 0.01, 0.12, baseZ + dz],
    });
  }

  // Companion Cream-White Robot Controller Cabinet & Rear Servo Box on East side of plinth
  creamEquip.push(
    { geo: getRoundedBox(1.05, 0.98, 1.38, 0.02, 2), pos: [baseX + 0.88, 0.75, baseZ + 0.42] },
    { geo: getRoundedBox(0.62, 0.82, 0.74, 0.015, 2), pos: [baseX + 1.15, 0.67, baseZ - 0.74] }
  );
  darkSteel.push(
    { geo: getRoundedBox(0.04, 0.26, 0.42, 0.005, 1), pos: [baseX + 0.34, 0.88, baseZ + 0.42] },
    { geo: getRoundedBox(0.56, 0.62, 0.48, 0.015, 2), pos: [RC_MIN_X + 0.78, 0.34, RC_MIN_Z + 0.92] }
  );

  // 3. WHITE SQUARE-TUBE SAFETY FENCE ENCLOSURE:
  // - FRONT (West face, X = RC_MIN_X): ALL 4 bays are CLOSED FIXED PANELS (NO door on front face! Photo 1!)
  const wBay = RC_D / 4; // 1.65 m per West bay
  for (let i = 0; i < 4; i++) {
    pushCageSection(cageWhite, darkSteel, clearGlass, RC_MIN_X, RC_MIN_Z + i * wBay, RC_MIN_X, RC_MIN_Z + (i + 1) * wBay);
  }
  // - LEFT SIDE (North face, Z = RC_MIN_Z): Bay 0 (West-most X: 6.8 .. 8.5) is the HINGED ACCESS DOOR (rendered in interactive group!);
  //   Bays 1 & 2 (X: 8.5 .. 11.9) are fixed closed panels + top lintel over door bay!
  const nBay = RC_W / 3; // 1.7 m
  cageWhite.push({
    geo: getRoundedBox(DOOR_W, 0.065, 0.065, 0.008, 1),
    pos: [RC_MIN_X + DOOR_W / 2, CAGE_H, RC_MIN_Z],
  });
  for (let i = 1; i < 3; i++) {
    pushCageSection(cageWhite, darkSteel, clearGlass, RC_MIN_X + i * nBay, RC_MIN_Z, RC_MIN_X + (i + 1) * nBay, RC_MIN_Z);
  }
  // - BACK (East face, X = RC_MAX_X): 3 closed fixed bays
  for (let i = 0; i < 3; i++) {
    pushCageSection(cageWhite, darkSteel, clearGlass, RC_MAX_X, RC_MIN_Z + i * (RC_D / 3), RC_MAX_X, RC_MIN_Z + (i + 1) * (RC_D / 3));
  }

  // 4. SOUTH 3-PANEL TRANSLUCENT AMBER/BROWN UPPER SAFETY SHIELD (Y: 1.42 .. 2.46)
  // Lower section (Y: 0 .. 1.42) stays completely open into the conveyor bay (Photo 2!)
  const shBotY = CB_BACK_H;
  const shTopY = 2.46;
  const shH = shTopY - shBotY;
  const shMidY = (shBotY + shTopY) / 2;
  const shBayW = CB_W / 3;

  bronzeFrame.push(
    { geo: getRoundedBox(CB_W + 0.06, 0.045, 0.045, 0.006, 1), pos: [CB_CX, shTopY, RC_MAX_Z] },
    { geo: getRoundedBox(CB_W + 0.06, 0.045, 0.045, 0.006, 1), pos: [CB_CX, shBotY, RC_MAX_Z] }
  );
  for (let i = 0; i <= 3; i++) {
    bronzeFrame.push({ geo: getRoundedBox(0.045, shH, 0.045, 0.006, 1), pos: [CB_MIN_X + i * shBayW, shMidY, RC_MAX_Z] });
  }
  for (let i = 0; i < 3; i++) {
    amberShield.push({
      geo: new THREE.BoxGeometry(shBayW - 0.05, shH - 0.05, 0.016),
      pos: [CB_MIN_X + shBayW * (i + 0.5), shMidY, RC_MAX_Z],
    });
  }
  cageWhite.push(
    { geo: getRoundedBox(0.07, CAGE_H + 0.12, 0.07, 0.008, 1), pos: [RC_MIN_X, (CAGE_H + 0.12) / 2, RC_MAX_Z] },
    { geo: getRoundedBox(0.07, CAGE_H + 0.12, 0.07, 0.008, 1), pos: [RC_MAX_X, (CAGE_H + 0.12) / 2, RC_MAX_Z] }
  );
  // Top-Left Interlock Box + Yellow Pilot Lamp + Red/White Warning Tag
  creamEquip.push(
    { geo: getRoundedBox(0.16, 0.2, 0.12, 0.01, 1), pos: [CB_MIN_X + 0.08, 2.22, RC_MAX_Z + 0.06] },
    { geo: getRoundedBox(0.16, 0.1, 0.02, 0.003, 1), pos: [CB_MIN_X + 0.12, 2.02, RC_MAX_Z + 0.04] }
  );
  redBase.push({ geo: getRoundedBox(0.16, 0.03, 0.022, 0.002, 1), pos: [CB_MIN_X + 0.12, 2.055, RC_MAX_Z + 0.042] });
  yellowParts.push({
    geo: new THREE.CylinderGeometry(0.03, 0.03, 0.05, 10),
    pos: [CB_MIN_X + 0.08, 2.24, RC_MAX_Z + 0.13],
    rot: [Math.PI / 2, 0, 0],
  });

  // 5. PROTRUDING SOUTH SLOPED-ROOF ALUMINUM-EXTRUSION CONVEYOR / LOADING BAY (Z: 9.2 .. 10.58)
  const slopeD = CB_FRONT_Z - RC_MAX_Z;
  const slopeH = CB_BACK_H - CB_FRONT_H;
  const slopeLen = Math.hypot(slopeD, slopeH);
  const slopeAng = Math.atan2(slopeH, slopeD);

  const cbPostXs = [CB_MIN_X, CB_MIN_X + CB_W / 3, CB_MIN_X + (CB_W * 2) / 3, CB_MAX_X];
  for (const px of cbPostXs) {
    silverAlu.push(
      { geo: getRoundedBox(0.048, CB_FRONT_H, 0.048, 0.005, 1), pos: [px, CB_FRONT_H / 2, CB_FRONT_Z] },
      { geo: getRoundedBox(0.048, CB_BACK_H, 0.048, 0.005, 1), pos: [px, CB_BACK_H / 2, RC_MAX_Z + 0.02] }
    );
  }
  for (const px of [CB_MIN_X, CB_MAX_X]) {
    silverAlu.push(
      {
        geo: getRoundedBox(0.048, 0.048, slopeLen, 0.005, 1),
        pos: [px, (CB_FRONT_H + CB_BACK_H) / 2, (RC_MAX_Z + CB_FRONT_Z) / 2],
        rot: [slopeAng, 0, 0],
      },
      { geo: getRoundedBox(0.042, 0.042, slopeD, 0.004, 1), pos: [px, 0.86, (RC_MAX_Z + CB_FRONT_Z) / 2] },
      { geo: getRoundedBox(0.045, 0.045, slopeD, 0.004, 1), pos: [px, 0.05, (RC_MAX_Z + CB_FRONT_Z) / 2] }
    );
    darkSteel.push({
      geo: new THREE.CylinderGeometry(0.015, 0.015, 0.62, 8),
      pos: [px + (px === CB_MIN_X ? 0.04 : -0.04), 1.15, RC_MAX_Z + 0.56],
      rot: [Math.PI / 2 - 0.52, 0, 0],
    });
  }
  silverAlu.push(
    { geo: getRoundedBox(CB_W, 0.048, 0.048, 0.005, 1), pos: [CB_CX, CB_FRONT_H, CB_FRONT_Z] },
    { geo: getRoundedBox(CB_W, 0.048, 0.048, 0.005, 1), pos: [CB_CX, 0.05, CB_FRONT_Z] },
    { geo: getRoundedBox(CB_W, 0.048, 0.048, 0.005, 1), pos: [CB_CX, CB_BACK_H, RC_MAX_Z + 0.02] }
  );

  // Clear polycarbonate Front + Sloped Top + Exact Trapezoid Side Panes
  clearGlass.push(
    { geo: new THREE.BoxGeometry(CB_W - 0.08, CB_FRONT_H - 0.08, 0.014), pos: [CB_CX, CB_FRONT_H / 2, CB_FRONT_Z] },
    {
      geo: new THREE.BoxGeometry(CB_W - 0.08, 0.014, slopeLen - 0.06),
      pos: [CB_CX, (CB_FRONT_H + CB_BACK_H) / 2, (RC_MAX_Z + CB_FRONT_Z) / 2],
      rot: [slopeAng, 0, 0],
    }
  );
  const sideTrapShape = new THREE.Shape();
  sideTrapShape.moveTo(0, 0.06);
  sideTrapShape.lineTo(slopeD - 0.04, 0.06);
  sideTrapShape.lineTo(slopeD - 0.04, CB_FRONT_H - 0.02);
  sideTrapShape.lineTo(0, CB_BACK_H - 0.02);
  sideTrapShape.closePath();
  const sideTrapGeo = new THREE.ExtrudeGeometry(sideTrapShape, { depth: 0.014, bevelEnabled: false });
  clearGlass.push(
    { geo: sideTrapGeo, pos: [CB_MIN_X, 0, RC_MAX_Z + 0.02], rot: [0, -Math.PI / 2, 0] },
    { geo: sideTrapGeo, pos: [CB_MAX_X, 0, RC_MAX_Z + 0.02], rot: [0, -Math.PI / 2, 0] }
  );

  // Internal Linear Conveyor Rails & Precision Sliding Jig Trays
  silverAlu.push(
    { geo: getRoundedBox(CB_W - 0.35, 0.06, 0.06, 0.006, 1), pos: [CB_CX, 0.84, RC_MAX_Z + 0.42] },
    { geo: getRoundedBox(CB_W - 0.35, 0.06, 0.06, 0.006, 1), pos: [CB_CX, 0.84, RC_MAX_Z + 0.84] },
    { geo: getRoundedBox(0.05, 0.82, 0.05, 0.005, 1), pos: [CB_CX - 1.55, 0.42, RC_MAX_Z + 0.62] },
    { geo: getRoundedBox(0.05, 0.82, 0.05, 0.005, 1), pos: [CB_CX, 0.42, RC_MAX_Z + 0.62] },
    { geo: getRoundedBox(0.05, 0.82, 0.05, 0.005, 1), pos: [CB_CX + 1.55, 0.42, RC_MAX_Z + 0.62] },
    { geo: getRoundedBox(0.54, 0.07, 0.44, 0.01, 1), pos: [CB_CX - 1.15, 0.91, RC_MAX_Z + 0.62] },
    { geo: getRoundedBox(0.54, 0.07, 0.44, 0.01, 1), pos: [CB_CX + 0.95, 0.91, RC_MAX_Z + 0.62] }
  );
  greenParts.push({ geo: getRoundedBox(0.78, 0.42, 0.5, 0.015, 1), pos: [CB_CX - 1.05, 0.56, RC_MAX_Z + 0.64] });
  darkSteel.push({ geo: getRoundedBox(0.46, 0.24, 0.36, 0.01, 1), pos: [CB_CX + 0.95, 0.68, RC_MAX_Z + 0.62] });

  // External S1 Emergency Stop Box, P2 White Box & Far-Right Switch Box
  creamEquip.push(
    { geo: getRoundedBox(0.14, 0.24, 0.09, 0.01, 1), pos: [CB_MIN_X + 0.14, 0.78, CB_FRONT_Z + 0.05] },
    { geo: getRoundedBox(0.16, 0.14, 0.11, 0.01, 1), pos: [CB_CX + 1.18, 0.96, CB_FRONT_Z + 0.06] },
    { geo: getRoundedBox(0.14, 0.22, 0.1, 0.01, 1), pos: [CB_MAX_X + 0.02, 0.88, CB_FRONT_Z + 0.04] }
  );
  yellowParts.push({ geo: getRoundedBox(0.12, 0.13, 0.02, 0.004, 1), pos: [CB_MIN_X + 0.14, 0.82, CB_FRONT_Z + 0.095] });
  redBase.push(
    {
      geo: new THREE.CylinderGeometry(0.028, 0.028, 0.045, 10),
      pos: [CB_MIN_X + 0.14, 0.83, CB_FRONT_Z + 0.12],
      rot: [Math.PI / 2, 0, 0],
    },
    {
      geo: new THREE.CylinderGeometry(0.022, 0.022, 0.035, 10),
      pos: [CB_MAX_X + 0.04, 0.92, CB_FRONT_Z + 0.1],
      rot: [Math.PI / 2, 0, 0],
    }
  );
  darkSteel.push(
    {
      geo: new THREE.CylinderGeometry(0.018, 0.018, 0.03, 10),
      pos: [CB_MIN_X + 0.14, 0.73, CB_FRONT_Z + 0.11],
      rot: [Math.PI / 2, 0, 0],
    },
    {
      geo: new THREE.CylinderGeometry(0.022, 0.022, 0.03, 10),
      pos: [CB_CX + 1.22, 0.96, CB_FRONT_Z + 0.12],
      rot: [Math.PI / 2, 0, 0],
    }
  );

  // 6. SMOOTH CURVED BLACK FLOOR CONDUIT ROUTED FROM HMI CONSOLE -> AROUND LEFT CORNER -> DIRECTLY INTO ROBOT BASE!
  const floorCableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(RC_CX - 0.18, 0.05, 11.42),
    new THREE.Vector3(8.45, 0.042, 11.28),
    new THREE.Vector3(7.42, 0.04, 10.82),
    new THREE.Vector3(6.92, 0.04, 10.22),
    new THREE.Vector3(6.95, 0.04, 9.15), // Passes cleanly under South-West corner post INTO the Robot Cage!
    new THREE.Vector3(7.45, 0.045, 8.15),
    new THREE.Vector3(8.55, 0.08, 6.85),
    new THREE.Vector3(9.2, 0.28, 5.75), // Enters directly into the Robot Base plinth!
  ]);
  const floorConduit = new THREE.TubeGeometry(floorCableCurve, 44, 0.038, 10, false);

  // Smooth static robot pedestal base-to-controller black power cable bundle inside cage
  const baseCableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(RC_CX - 0.15, 0.34, RC_CZ - 0.12),
    new THREE.Vector3(RC_CX + 0.22, 0.3, RC_CZ + 0.18),
    new THREE.Vector3(RC_CX + 0.55, 0.42, RC_CZ + 0.35),
  ]);
  const robotCables = new THREE.TubeGeometry(baseCableCurve, 16, 0.032, 8, false);

  // Blue identification signboard high on East outer wall behind Robot Cell
  royalBlue.push({ geo: getRoundedBox(0.04, 0.24, 1.48, 0.008, 1), pos: [13.75, 2.75, RC_CZ + 0.85] });

  cachedRcGeos = {
    cageWhite: mergeTransformedGeometries(cageWhite),
    silverAlu: mergeTransformedGeometries(silverAlu),
    bronzeFrame: mergeTransformedGeometries(bronzeFrame),
    darkSteel: mergeTransformedGeometries(darkSteel),
    redBase: mergeTransformedGeometries(redBase),
    creamEquip: mergeTransformedGeometries(creamEquip),
    yellowParts: mergeTransformedGeometries(yellowParts),
    greenParts: mergeTransformedGeometries(greenParts),
    royalBlue: mergeTransformedGeometries(royalBlue),
    clearGlass: mergeTransformedGeometries(clearGlass),
    amberShield: mergeTransformedGeometries(amberShield),
    floorConduit,
    robotCables,
  };

  return cachedRcGeos;
}

/**
 * Industrial 6-Axis Articulated Robot Cell (OPTON / DENSO style) in Ruang Training Mesin:
 * - Closed 4-bay front West wire-mesh + clear-glass fence with bolted post foot plates & SOP sheet
 * - Clickable hinged access gate door on the LEFT (North) side (Z = 2.6), matching Photo 1!
 * - Heavy steel diamond-plate plinth with crimson-red "DENSO" side skirts
 * - Smoothly animated high-detail 6-axis OPTON/DENSO robot arm (bolted cast pedestal, massive J2 shoulder
 *   drum with bolt rings & HV triangle, ribbed tapered upper arm, J3 elbow drum + rear motor, forearm,
 *   multi-component pneumatic gripper head & curved black dress-pack hose loop)
 * - 3-panel amber safety shield, sloped clear-acrylic conveyor bay with trapezoid side glass, sideways-facing
 *   pedestal HMI console, and curved black floor conduit routed cleanly INTO the robot base inside the cage
 */
export const TrainingRobotCell = memo(function TrainingRobotCell() {
  const geos = useMemo(() => getRobotCellGeos(), []);
  const wireMeshLongTex = useMemo(() => getTcWireMeshTexture(14, 4), []);
  const wireMeshSideTex = useMemo(() => getTcWireMeshTexture(10, 4), []);
  const wireMeshDoorTex = useMemo(() => getTcWireMeshTexture(5, 4), []);
  const hmiTex = useMemo(() => getTcRobotHmiTexture(), []);
  const densoSkirtTex = useMemo(() => getTcDensoSkirtTexture(), []);
  const sopSheetTex = useMemo(() => getTcRobotSopSheetTexture(), []);

  // Clickable left-side (North) cage door — starts ajar outward just like Photo 1!
  const [doorOpen, setDoorOpen] = useState(true);
  const [doorHovered, setDoorHovered] = useState(false);
  const doorPivotRef = useRef<THREE.Group>(null);
  const doorAngleRef = useRef(0.68);

  const j1Ref = useRef<THREE.Group>(null);
  const j2Ref = useRef<THREE.Group>(null);
  const j3Ref = useRef<THREE.Group>(null);
  const j5Ref = useRef<THREE.Group>(null);
  const phaseRef = useRef(0);

  // Smooth curved black dress-pack hose mounted directly on the articulated upper arm -> elbow -> gripper!
  const dressPackGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.18, 0.08, -0.05),
      new THREE.Vector3(-0.24, 0.45, -0.1),
      new THREE.Vector3(-0.26, 0.96, -0.18),
      new THREE.Vector3(-0.24, 1.18, 0.06),
      new THREE.Vector3(-0.18, 1.04, 0.34),
    ]);
    return new THREE.TubeGeometry(curve, 24, 0.024, 8, false);
  }, []);

  const mats = useMemo(
    () => ({
      cageWhite: new THREE.MeshPhysicalMaterial({
        color: 0xebeef2,
        roughness: 0.42,
        metalness: 0.14,
        clearcoat: 0.25,
      }),
      bronzeFrame: new THREE.MeshStandardMaterial({
        color: 0x6b4c28,
        roughness: 0.42,
        metalness: 0.35,
      }),
      creamRobot: new THREE.MeshPhysicalMaterial({
        color: 0xe2e4dc,
        roughness: 0.34,
        metalness: 0.18,
        clearcoat: 0.42,
      }),
      castGrey: new THREE.MeshStandardMaterial({
        color: 0xcbd0c8,
        roughness: 0.48,
        metalness: 0.26,
      }),
      redBase: new THREE.MeshPhysicalMaterial({
        color: 0x8b1a1a,
        roughness: 0.38,
        metalness: 0.24,
        clearcoat: 0.35,
      }),
      greenFloor: new THREE.MeshStandardMaterial({
        color: 0x0f7c54,
        roughness: 0.68,
        metalness: 0.02,
        envMapIntensity: 0.3,
      }),
      royalBlue: new THREE.MeshPhysicalMaterial({
        color: 0x1d4ed8,
        roughness: 0.34,
        metalness: 0.08,
        clearcoat: 0.34,
      }),
      clearGlass: new THREE.MeshPhysicalMaterial({
        color: 0xe0f2fe,
        roughness: 0.06,
        metalness: 0.06,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
      }),
      amberShield: new THREE.MeshPhysicalMaterial({
        color: 0x9a6b2f,
        roughness: 0.14,
        metalness: 0.08,
        clearcoat: 0.85,
        transparent: true,
        opacity: 0.56,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    }),
    []
  );

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);

    // Smooth left-side gate door swing animation
    const targetAng = doorOpen ? 0.72 : 0;
    doorAngleRef.current += (targetAng - doorAngleRef.current) * Math.min(1, dt * 6);
    if (doorPivotRef.current) {
      doorPivotRef.current.rotation.y = doorAngleRef.current;
    }

    if (!usePlantStore.getState().isPaused) {
      phaseRef.current = (phaseRef.current + dt * 0.28) % (Math.PI * 2);
    }
    const t = phaseRef.current;
    if (j1Ref.current) j1Ref.current.rotation.y = Math.sin(t) * 0.65 + 0.18;
    if (j2Ref.current) j2Ref.current.rotation.x = 0.18 + Math.sin(t * 2) * 0.2;
    if (j3Ref.current) j3Ref.current.rotation.x = -0.32 - Math.sin(t * 2 + 0.5) * 0.22;
    if (j5Ref.current) j5Ref.current.rotation.x = 0.18 + Math.cos(t * 2) * 0.16;
  });

  return (
    <group name="training-robot-cell" position={[1.18, 0, 1.85]} scale={0.84}>
      {/* Merged Enclosure Cage, Steel Plinth, Conveyor Bay, Conduit & Control Boxes */}
      <mesh geometry={geos.greenParts} material={mats.greenFloor} receiveShadow />
      <mesh geometry={geos.darkSteel} material={MATS.darkSteel} castShadow receiveShadow />
      <mesh geometry={geos.floorConduit} material={MATS.darkSteel} castShadow />
      <mesh geometry={geos.robotCables} material={MATS.darkSteel} castShadow />
      <mesh geometry={geos.redBase} material={mats.redBase} castShadow receiveShadow />
      <mesh geometry={geos.silverAlu} material={MATS.silverMetal} castShadow receiveShadow />
      <mesh geometry={geos.bronzeFrame} material={mats.bronzeFrame} castShadow />
      <mesh geometry={geos.cageWhite} material={mats.cageWhite} castShadow receiveShadow />
      <mesh geometry={geos.creamEquip} material={mats.creamRobot} castShadow receiveShadow />
      <mesh geometry={geos.yellowParts} material={MATS.safetyYellow} />
      <mesh geometry={geos.royalBlue} material={mats.royalBlue} />
      <mesh geometry={geos.clearGlass} material={mats.clearGlass} />
      <mesh geometry={geos.amberShield} material={mats.amberShield} />

      {/* Crimson-Red "DENSO" Lettering Plate on West Face of Steel Plinth (Photo 1!) */}
      <mesh position={[RC_CX + 0.08 - 3.25 / 2 - 0.008, 0.13, RC_CZ - 0.15]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[1.15, 0.2]} />
        <meshStandardMaterial map={densoSkirtTex} roughness={0.42} />
      </mesh>

      {/* White Laminated SOP Sheet clipped onto South-West Upper Front Glass Pane (Photo 1 far-right!) */}
      <mesh position={[RC_MIN_X - 0.015, 1.56, RC_MAX_Z - 0.42]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[0.56, 0.42]} />
        <meshStandardMaterial map={sopSheetTex} roughness={0.38} />
      </mesh>

      {/* EXPANDED-METAL DIAMOND WIRE MESH PANELS:
          - Full 4-bay West front face (closed, NO door on front!)
          - 2 East fixed bays on North face (left bay is hinged door below!)
          - Full 3-bay East back face (South stays open into conveyor bay!) */}
      <mesh position={[RC_MIN_X, 0.62, RC_CZ]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[RC_D, 1.02]} />
        <meshStandardMaterial map={wireMeshLongTex} transparent alphaTest={0.25} side={THREE.DoubleSide} roughness={0.4} />
      </mesh>
      <mesh position={[RC_MIN_X + DOOR_W + (RC_W - DOOR_W) / 2, 0.62, RC_MIN_Z]}>
        <planeGeometry args={[RC_W - DOOR_W, 1.02]} />
        <meshStandardMaterial map={wireMeshSideTex} transparent alphaTest={0.25} side={THREE.DoubleSide} roughness={0.4} />
      </mesh>
      <mesh position={[RC_MAX_X, 0.62, RC_CZ]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[RC_D, 1.02]} />
        <meshStandardMaterial map={wireMeshLongTex} transparent alphaTest={0.25} side={THREE.DoubleSide} roughness={0.4} />
      </mesh>

      {/* CLICKABLE HINGED ACCESS GATE DOOR ON THE LEFT (NORTH) SIDE (Z = 2.6, hinged at West corner X = 6.8!) */}
      <group
        ref={doorPivotRef}
        name="robot-left-access-door"
        position={[RC_MIN_X, 0, RC_MIN_Z]}
        onClick={(e) => {
          e.stopPropagation();
          setDoorOpen((o) => !o);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setDoorHovered(true);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setDoorHovered(false);
          document.body.style.cursor = 'auto';
        }}
      >
        {/* White Steel Door Frame Rails & Stiles */}
        <mesh position={[DOOR_W / 2, CAGE_H - 0.08, 0]} material={doorHovered ? MATS.safetyYellow : mats.cageWhite} castShadow>
          <boxGeometry args={[DOOR_W - 0.04, 0.06, 0.055]} />
        </mesh>
        <mesh position={[DOOR_W / 2, MID_Y, 0]} material={mats.cageWhite} castShadow>
          <boxGeometry args={[DOOR_W - 0.04, 0.06, 0.055]} />
        </mesh>
        <mesh position={[DOOR_W / 2, 0.1, 0]} material={mats.cageWhite} castShadow>
          <boxGeometry args={[DOOR_W - 0.04, 0.06, 0.055]} />
        </mesh>
        <mesh position={[0.04, CAGE_H / 2 - 0.02, 0]} material={mats.cageWhite} castShadow>
          <boxGeometry args={[0.06, CAGE_H - 0.12, 0.055]} />
        </mesh>
        <mesh position={[DOOR_W - 0.04, CAGE_H / 2 - 0.02, 0]} material={mats.cageWhite} castShadow>
          <boxGeometry args={[0.06, CAGE_H - 0.12, 0.055]} />
        </mesh>
        {/* Door Handle Latch */}
        <mesh position={[DOOR_W - 0.14, 1.12, -0.05]} material={MATS.darkSteel}>
          <boxGeometry args={[0.04, 0.18, 0.04]} />
        </mesh>
        {/* Upper Clear Polycarbonate Window + Lower Wire Mesh */}
        <mesh position={[DOOR_W / 2, (MID_Y + CAGE_H - 0.08) / 2, 0]} material={mats.clearGlass}>
          <boxGeometry args={[DOOR_W - 0.14, CAGE_H - MID_Y - 0.14, 0.014]} />
        </mesh>
        <mesh position={[DOOR_W / 2, 0.62, 0]}>
          <planeGeometry args={[DOOR_W - 0.12, 1.0]} />
          <meshStandardMaterial map={wireMeshDoorTex} transparent alphaTest={0.25} side={THREE.DoubleSide} roughness={0.4} />
        </mesh>
      </group>

      {/* DEDICATED PRECISION-BUILT ANGLED PEDESTAL HMI OPERATOR CONSOLE (facing sideways West/-X toward center aisle) */}
      <group name="robot-hmi-console" position={[RC_CX, 0, 11.42]} rotation={[0, -Math.PI / 2 + 0.14, 0]}>
        <mesh position={[0, 0.05, 0]} material={MATS.silverMetal} castShadow receiveShadow>
          <boxGeometry args={[0.72, 0.032, 0.72]} />
        </mesh>
        {[
          [-0.31, -0.31],
          [0.31, -0.31],
          [-0.31, 0.31],
          [0.31, 0.31],
        ].map(([fx, fz], i) => (
          <mesh key={`hmi-ft-${i}`} position={[fx, 0.02, fz]} material={MATS.darkSteel}>
            <cylinderGeometry args={[0.028, 0.028, 0.04, 8]} />
          </mesh>
        ))}

        {/* Coiled Black Corrugated Power Conduit wrapped cleanly around pedestal base */}
        <mesh position={[0, 0.095, 0]} rotation={[Math.PI / 2, 0, 0]} material={MATS.darkSteel} castShadow>
          <torusGeometry args={[0.21, 0.036, 10, 22]} />
        </mesh>
        <mesh position={[0, 0.145, 0]} rotation={[Math.PI / 2, 0, 0]} material={MATS.darkSteel} castShadow>
          <torusGeometry args={[0.175, 0.032, 10, 22]} />
        </mesh>

        <mesh position={[0, 0.56, 0]} material={mats.creamRobot} castShadow receiveShadow>
          <boxGeometry args={[0.16, 1.02, 0.16]} />
        </mesh>

        {/* Sloped HMI Control Head */}
        <group position={[0, 1.12, 0.05]} rotation={[0.62, 0, 0]}>
          <mesh material={mats.creamRobot} castShadow receiveShadow>
            <boxGeometry args={[0.72, 0.3, 0.66]} />
          </mesh>
          <mesh position={[0, 0.162, -0.085]} material={MATS.darkSteel}>
            <boxGeometry args={[0.64, 0.03, 0.44]} />
          </mesh>
          <mesh position={[0, 0.179, -0.085]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.6, 0.4]} />
            <meshStandardMaterial
              map={hmiTex}
              emissive="#38bdf8"
              emissiveMap={hmiTex}
              emissiveIntensity={0.48}
              roughness={0.18}
            />
          </mesh>
          <mesh position={[0, 0.156, 0.225]} material={MATS.silverMetal}>
            <boxGeometry args={[0.64, 0.018, 0.16]} />
          </mesh>
          <mesh position={[-0.24, 0.172, 0.21]} material={mats.greenFloor}>
            <boxGeometry args={[0.042, 0.022, 0.042]} />
          </mesh>
          <mesh position={[-0.24, 0.172, 0.26]} material={MATS.accentRed}>
            <boxGeometry args={[0.042, 0.022, 0.042]} />
          </mesh>
          <mesh position={[-0.14, 0.175, 0.235]} material={MATS.darkSteel}>
            <cylinderGeometry args={[0.024, 0.026, 0.032, 10]} />
          </mesh>
          <mesh position={[-0.04, 0.175, 0.235]} material={MATS.darkSteel}>
            <cylinderGeometry args={[0.024, 0.026, 0.032, 10]} />
          </mesh>
          <mesh position={[0.16, 0.17, 0.23]} material={MATS.safetyYellow}>
            <cylinderGeometry args={[0.056, 0.06, 0.016, 16]} />
          </mesh>
          <mesh position={[0.16, 0.195, 0.23]} material={MATS.accentRed}>
            <cylinderGeometry args={[0.034, 0.028, 0.04, 14]} />
          </mesh>
          {[-0.39, 0.39].map((hx, i) => (
            <group key={`hmi-handle-${i}`} position={[hx, 0.09, -0.02]}>
              <mesh material={MATS.silverMetal} castShadow>
                <boxGeometry args={[0.022, 0.022, 0.28]} />
              </mesh>
              <mesh position={[hx > 0 ? -0.02 : 0.02, 0, -0.12]} material={MATS.silverMetal}>
                <boxGeometry args={[0.045, 0.022, 0.022]} />
              </mesh>
              <mesh position={[hx > 0 ? -0.02 : 0.02, 0, 0.12]} material={MATS.silverMetal}>
                <boxGeometry args={[0.045, 0.022, 0.022]} />
              </mesh>
            </group>
          ))}
          {[0.14, -0.12].map((vz, i) => (
            <group key={`hmi-vent-${i}`} position={[0.365, -0.03, vz]}>
              <mesh material={mats.creamRobot}>
                <boxGeometry args={[0.026, 0.14, 0.14]} />
              </mesh>
              <mesh position={[0.01, 0, 0]} material={MATS.darkSteel}>
                <boxGeometry args={[0.014, 0.105, 0.105]} />
              </mesh>
            </group>
          ))}
        </group>
      </group>

      {/* HIGH-DETAIL ANIMATED 6-AXIS INDUSTRIAL ROBOT ARM (OPTON / DENSO Heavy Cast Silhouette — Photo 1!) */}
      <group name="robot-6axis-arm" position={[RC_CX - 0.15, 0.28, RC_CZ - 0.45]}>
        {/* Bolted Heavy Circular Base Anchor Flange + Ribbed Cylindrical Cast Column + Blue Side Logo Plate */}
        <mesh position={[0, 0.04, 0]} material={mats.castGrey} castShadow>
          <cylinderGeometry args={[0.45, 0.48, 0.08, 22]} />
        </mesh>
        <mesh position={[0, 0.28, 0]} material={mats.creamRobot} castShadow>
          <cylinderGeometry args={[0.34, 0.38, 0.42, 22]} />
        </mesh>
        {/* Base Ring Bolts */}
        {[0, 1, 2, 3, 4, 5, 6, 7].map((bi) => {
          const a = (bi / 8) * Math.PI * 2;
          return (
            <mesh key={`rb-bolt-${bi}`} position={[Math.cos(a) * 0.41, 0.09, Math.sin(a) * 0.41]} material={MATS.darkSteel}>
              <cylinderGeometry args={[0.022, 0.022, 0.035, 6]} />
            </mesh>
          );
        })}
        {/* Blue "OM / OPTON" Lower Base Decal Plate */}
        <mesh position={[-0.36, 0.24, 0]} rotation={[0, -Math.PI / 2, 0]} material={mats.royalBlue}>
          <boxGeometry args={[0.26, 0.14, 0.02]} />
        </mesh>
        {/* Rear Base Cable Junction Box */}
        <mesh position={[0.34, 0.24, 0.12]} material={MATS.darkSteel} castShadow>
          <boxGeometry args={[0.16, 0.22, 0.24]} />
        </mesh>

        {/* J1 Rotating Waist Turret + Massive Offset Horizontal J2 Shoulder Drum (Photo 1 signature!) */}
        <group ref={j1Ref} position={[0, 0.49, 0]}>
          {/* Swivel Turret Collar */}
          <mesh position={[0, 0.06, 0]} material={mats.castGrey}>
            <cylinderGeometry args={[0.33, 0.34, 0.12, 20]} />
          </mesh>
          {/* Sculpted Waist Fork Housing */}
          <mesh position={[0, 0.28, -0.04]} material={mats.creamRobot} castShadow>
            <boxGeometry args={[0.56, 0.38, 0.52]} />
          </mesh>

          {/* Massive Horizontal Cylindrical J2 Shoulder Drum + End Caps + Yellow HV Triangle */}
          <mesh position={[0, 0.44, 0.08]} rotation={[0, 0, Math.PI / 2]} material={mats.creamRobot} castShadow>
            <cylinderGeometry args={[0.275, 0.275, 0.64, 24]} />
          </mesh>
          <mesh position={[-0.33, 0.44, 0.08]} rotation={[0, 0, Math.PI / 2]} material={mats.castGrey}>
            <cylinderGeometry args={[0.235, 0.235, 0.03, 20]} />
          </mesh>
          <mesh position={[0.33, 0.44, 0.08]} rotation={[0, 0, Math.PI / 2]} material={mats.castGrey}>
            <cylinderGeometry args={[0.235, 0.235, 0.03, 20]} />
          </mesh>
          {/* Yellow High-Voltage Warning Triangle on West Shoulder End Cap (Photo 1!) */}
          <mesh position={[-0.35, 0.44, 0.08]} rotation={[0, -Math.PI / 2, 0]} material={MATS.safetyYellow}>
            <circleGeometry args={[0.075, 3]} />
          </mesh>

          {/* J2 Pitching Tapered Cast Upper Arm + Curved Black Dress-Pack Conduit Loop */}
          <group ref={j2Ref} position={[0, 0.44, 0.08]}>
            {/* Lower wide shoulder casting + upper sleek tapered arm casting */}
            <mesh position={[0, 0.32, 0]} material={mats.creamRobot} castShadow>
              <boxGeometry args={[0.36, 0.56, 0.38]} />
            </mesh>
            <mesh position={[0, 0.68, 0]} material={mats.creamRobot} castShadow>
              <boxGeometry args={[0.3, 0.48, 0.3]} />
            </mesh>
            {/* Recessed cast-grey side inspection plates & black rear J2 servo motor */}
            <mesh position={[-0.185, 0.48, 0]} material={mats.castGrey}>
              <boxGeometry args={[0.02, 0.58, 0.2]} />
            </mesh>
            <mesh position={[0.185, 0.48, 0]} material={mats.castGrey}>
              <boxGeometry args={[0.02, 0.58, 0.2]} />
            </mesh>
            <mesh position={[0, 0.26, -0.25]} material={MATS.darkSteel} castShadow>
              <cylinderGeometry args={[0.095, 0.095, 0.32, 14]} />
            </mesh>
            {/* Smooth Curved Black Flexible Dress-Pack Hose arching from shoulder over elbow (Photo 1!) */}
            <mesh geometry={dressPackGeo} material={MATS.darkSteel} castShadow />

            {/* J3 Pitching Elbow Housing + Rear Counterweight Servo + Forearm Casting */}
            <group ref={j3Ref} position={[0, 0.92, 0]}>
              <mesh rotation={[0, 0, Math.PI / 2]} material={mats.creamRobot} castShadow>
                <cylinderGeometry args={[0.205, 0.205, 0.44, 20]} />
              </mesh>
              <mesh position={[0, 0.04, -0.26]} rotation={[Math.PI / 2, 0, 0]} material={mats.castGrey} castShadow>
                <cylinderGeometry args={[0.12, 0.14, 0.3, 14]} />
              </mesh>
              {/* Forearm Cast Housing ("OPTON" shoulder block + tapered cylindrical wrist barrel) */}
              <mesh position={[0, 0.06, 0.28]} material={mats.creamRobot} castShadow>
                <boxGeometry args={[0.26, 0.28, 0.46]} />
              </mesh>
              <mesh position={[0, 0.05, 0.64]} rotation={[Math.PI / 2, 0, 0]} material={mats.creamRobot} castShadow>
                <cylinderGeometry args={[0.105, 0.13, 0.36, 16]} />
              </mesh>

              {/* J5/J6 Multi-Axis Wrist + Bulky Black Pneumatic/Vision End-Effector Head (Photo 1!) */}
              <group ref={j5Ref} position={[0, 0.05, 0.84]}>
                {/* Wrist Pitch Fork + Flange */}
                <mesh rotation={[0, 0, Math.PI / 2]} material={mats.castGrey} castShadow>
                  <cylinderGeometry args={[0.095, 0.095, 0.22, 14]} />
                </mesh>
                <mesh position={[0, -0.02, 0.12]} rotation={[Math.PI / 2, 0, 0]} material={MATS.darkSteel} castShadow>
                  <cylinderGeometry args={[0.09, 0.1, 0.14, 14]} />
                </mesh>
                {/* Layered Heavy Matte-Black Multi-Component Pneumatic Tool Head & Twin Clamping Fingers */}
                <mesh position={[0, -0.06, 0.24]} material={MATS.darkSteel} castShadow>
                  <boxGeometry args={[0.36, 0.16, 0.28]} />
                </mesh>
                <mesh position={[0, 0.04, 0.24]} material={MATS.darkSteel} castShadow>
                  <boxGeometry args={[0.28, 0.07, 0.34]} />
                </mesh>
                {/* Twin Pneumatic Guide Cylinders + Clamping Jaws */}
                <mesh position={[-0.14, -0.14, 0.26]} material={MATS.silverMetal} castShadow>
                  <cylinderGeometry args={[0.022, 0.022, 0.16, 10]} />
                </mesh>
                <mesh position={[0.14, -0.14, 0.26]} material={MATS.silverMetal} castShadow>
                  <cylinderGeometry args={[0.022, 0.022, 0.16, 10]} />
                </mesh>
                <mesh position={[-0.08, -0.18, 0.3]} material={MATS.darkSteel} castShadow>
                  <boxGeometry args={[0.045, 0.14, 0.08]} />
                </mesh>
                <mesh position={[0.08, -0.18, 0.3]} material={MATS.darkSteel} castShadow>
                  <boxGeometry args={[0.045, 0.14, 0.08]} />
                </mesh>
              </group>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
});
