import { memo, useMemo } from 'react';
import * as THREE from 'three';
import { GeometryPart, mergeTransformedGeometries } from '../../../three/geometryUtils';
import { MATS, getRoundedBox } from '../../../three/materials';
import {
  getTcCoiNoticeTexture,
  getTcMachiningBoardTexture,
  getTcMachiningSignTexture,
  getTcMotivationQuoteTexture,
  getTcPartsBoardTexture,
  getTcPcScreenTexture,
} from '../../../three/textures';

// AREA MACHINING (- INSPECTION / - PRODUCTION) sits directly against the North outer wall (Z = -36)
// with NO North divider partition — open straight to the North outer wall (X: +2.05 .. +13.85, Z: -35.85 .. -28.8)
const MC_MIN_X = 2.05;
const MC_MAX_X = 13.85;
const MC_MIN_Z = -35.85;
const MC_MAX_Z = -28.8;
const MC_W = MC_MAX_X - MC_MIN_X; // 11.8 m
const MC_D = MC_MAX_Z - MC_MIN_Z; // 7.05 m (flush to North outer wall!)
const MC_CX = (MC_MIN_X + MC_MAX_X) / 2; // 7.95
const MC_CZ = (MC_MIN_Z + MC_MAX_Z) / 2; // -32.325

interface MachiningZoneGeos {
  yellowLines: THREE.BufferGeometry;
  royalBlue: THREE.BufferGeometry;
  silverPipe: THREE.BufferGeometry;
  whiteTrim: THREE.BufferGeometry;
  darkParts: THREE.BufferGeometry;
  greenParts: THREE.BufferGeometry;
  redParts: THREE.BufferGeometry;
  machineGrey: THREE.BufferGeometry;
  navyUniform: THREE.BufferGeometry;
  skinParts: THREE.BufferGeometry;
  hairDark: THREE.BufferGeometry;
}

let cachedMcGeos: MachiningZoneGeos | null = null;

function pushPipeTable(
  silverPipe: GeometryPart[],
  darkParts: GeometryPart[],
  whiteTrim: GeometryPart[],
  cx: number,
  cz: number,
  w: number,
  d: number,
  h = 0.78,
  darkTop = false
) {
  const x0 = cx - w / 2 + 0.04;
  const x1 = cx + w / 2 - 0.04;
  const z0 = cz - d / 2 + 0.04;
  const z1 = cz + d / 2 - 0.04;
  const legGeo = new THREE.CylinderGeometry(0.017, 0.017, h, 8);
  const footGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.026, 8);
  const railX = new THREE.CylinderGeometry(0.015, 0.015, w - 0.08, 8);
  const railZ = new THREE.CylinderGeometry(0.015, 0.015, d - 0.08, 8);

  const legXs = w > 2.2 ? [x0, cx, x1] : [x0, x1];
  const legZs = d > 2.2 ? [z0, cz, z1] : [z0, z1];
  for (const lx of legXs) {
    for (const lz of legZs) {
      silverPipe.push({ geo: legGeo, pos: [lx, h / 2, lz] });
      darkParts.push({ geo: footGeo, pos: [lx, 0.016, lz] });
    }
  }
  for (const ry of [0.16, h - 0.04]) {
    silverPipe.push(
      { geo: railX, pos: [cx, ry, z0], rot: [0, 0, Math.PI / 2] },
      { geo: railX, pos: [cx, ry, z1], rot: [0, 0, Math.PI / 2] },
      { geo: railZ, pos: [x0, ry, cz], rot: [Math.PI / 2, 0, 0] },
      { geo: railZ, pos: [x1, ry, cz], rot: [Math.PI / 2, 0, 0] }
    );
  }
  const topTarget = darkTop ? darkParts : whiteTrim;
  topTarget.push({ geo: getRoundedBox(w, 0.032, d, 0.008, 1), pos: [cx, h, cz] });
}

function pushBlueChair(
  royalBlue: GeometryPart[],
  silverPipe: GeometryPart[],
  cx: number,
  cz: number,
  rotY: number
) {
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  const toW = (lx: number, ly: number, lz: number): [number, number, number] => [
    cx + lx * cos + lz * sin,
    ly,
    cz - lx * sin + lz * cos,
  ];
  royalBlue.push(
    { geo: getRoundedBox(0.44, 0.055, 0.42, 0.015, 2), pos: toW(0, 0.46, 0), rot: [0, rotY, 0] },
    { geo: getRoundedBox(0.42, 0.38, 0.055, 0.015, 2), pos: toW(0, 0.74, -0.2), rot: [-0.08, rotY, 0] }
  );
  const leg = new THREE.CylinderGeometry(0.012, 0.012, 0.46, 8);
  const post = new THREE.CylinderGeometry(0.012, 0.012, 0.34, 8);
  for (const [dx, dz] of [
    [-0.19, -0.18],
    [0.19, -0.18],
    [-0.19, 0.18],
    [0.19, 0.18],
  ]) {
    silverPipe.push({ geo: leg, pos: toW(dx, 0.23, dz) });
  }
  silverPipe.push(
    { geo: post, pos: toW(-0.18, 0.62, -0.19) },
    { geo: post, pos: toW(0.18, 0.62, -0.19) }
  );
}

function pushSeatedTrainee(
  navyUniform: GeometryPart[],
  redParts: GeometryPart[],
  darkParts: GeometryPart[],
  skinParts: GeometryPart[],
  hairDark: GeometryPart[],
  cx: number,
  cz: number,
  rotY: number
) {
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  const toW = (lx: number, ly: number, lz: number): [number, number, number] => [
    cx + lx * cos + lz * sin,
    ly,
    cz - lx * sin + lz * cos,
  ];
  // Seated dark trousers & thighs + lower legs & shoes
  darkParts.push(
    { geo: getRoundedBox(0.38, 0.14, 0.36, 0.04, 2), pos: toW(0, 0.54, 0.06), rot: [0, rotY, 0] },
    { geo: new THREE.CylinderGeometry(0.072, 0.062, 0.42, 10), pos: toW(-0.11, 0.27, 0.2), rot: [0.1, rotY, 0] },
    { geo: new THREE.CylinderGeometry(0.072, 0.062, 0.42, 10), pos: toW(0.11, 0.27, 0.2), rot: [0.1, rotY, 0] },
    { geo: getRoundedBox(0.11, 0.08, 0.2, 0.02, 1), pos: toW(-0.11, 0.06, 0.24), rot: [0, rotY, 0] },
    { geo: getRoundedBox(0.11, 0.08, 0.2, 0.02, 1), pos: toW(0.11, 0.06, 0.24), rot: [0, rotY, 0] }
  );
  // SHTS Navy-Blue Polo Shirt torso + signature Red Shoulder / Sleeve panels (visible clearly in Photo!)
  navyUniform.push({
    geo: getRoundedBox(0.42, 0.5, 0.24, 0.05, 2),
    pos: toW(0, 0.85, -0.02),
    rot: [0.06, rotY, 0],
  });
  redParts.push(
    { geo: getRoundedBox(0.44, 0.14, 0.25, 0.04, 2), pos: toW(0, 1.05, -0.01), rot: [0.06, rotY, 0] },
    { geo: new THREE.CylinderGeometry(0.068, 0.058, 0.24, 10), pos: toW(-0.24, 0.96, 0.06), rot: [0.45, rotY, 0.12] },
    { geo: new THREE.CylinderGeometry(0.068, 0.058, 0.24, 10), pos: toW(0.24, 0.96, 0.06), rot: [0.45, rotY, -0.12] }
  );
  // Forearms reaching forward to keyboard + Neck + Head + Hair
  skinParts.push(
    { geo: new THREE.CylinderGeometry(0.048, 0.042, 0.26, 8), pos: toW(-0.18, 0.84, 0.2), rot: [1.3, rotY, 0] },
    { geo: new THREE.CylinderGeometry(0.048, 0.042, 0.26, 8), pos: toW(0.18, 0.84, 0.2), rot: [1.3, rotY, 0] },
    { geo: new THREE.CylinderGeometry(0.052, 0.058, 0.1, 10), pos: toW(0, 1.15, 0.01) },
    { geo: new THREE.SphereGeometry(0.115, 14, 12), pos: toW(0, 1.28, 0.02) }
  );
  hairDark.push({
    geo: new THREE.SphereGeometry(0.12, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
    pos: toW(0, 1.3, 0.01),
    rot: [-0.22, rotY, 0],
  });
}

function getMachiningZoneGeos(): MachiningZoneGeos {
  if (cachedMcGeos) return cachedMcGeos;

  const yellowLines: GeometryPart[] = [];
  const royalBlue: GeometryPart[] = [];
  const silverPipe: GeometryPart[] = [];
  const whiteTrim: GeometryPart[] = [];
  const darkParts: GeometryPart[] = [];
  const greenParts: GeometryPart[] = [];
  const redParts: GeometryPart[] = [];
  const machineGrey: GeometryPart[] = [];
  const navyUniform: GeometryPart[] = [];
  const skinParts: GeometryPart[] = [];
  const hairDark: GeometryPart[] = [];

  // 1. Yellow 5S Floor Border Lines (West edge, South inspection bench edge, and floor dolly square!)
  yellowLines.push(
    { geo: getRoundedBox(0.12, 0.022, MC_D, 0.005, 1), pos: [MC_MIN_X + 0.06, 0.013, MC_CZ] },
    { geo: getRoundedBox(MC_W - 0.85, 0.022, 0.1, 0.004, 1), pos: [7.62, 0.013, -29.78] },
    // Small yellow square around the green parts bin dolly in front of North-East PC desk (Photo!)
    { geo: getRoundedBox(0.68, 0.022, 0.06, 0.003, 1), pos: [8.62, 0.013, -34.05] },
    { geo: getRoundedBox(0.68, 0.022, 0.06, 0.003, 1), pos: [8.62, 0.013, -34.65] },
    { geo: getRoundedBox(0.06, 0.022, 0.64, 0.003, 1), pos: [8.3, 0.013, -34.35] },
    { geo: getRoundedBox(0.06, 0.022, 0.64, 0.003, 1), pos: [8.94, 0.013, -34.35] }
  );

  // 2. NORTH OUTER WALL (Z = -35.85, NO partition wall!) — Left-to-Right matching real photo:
  // A. Far-Left Small Silver-Pipe Computer Table + Monitor (X = 3.25, Z = -35.22)
  pushPipeTable(silverPipe, darkParts, whiteTrim, 3.25, -35.22, 1.05, 0.68, 0.76, false);
  darkParts.push(
    { geo: getRoundedBox(0.56, 0.38, 0.04, 0.008, 1), pos: [3.25, 1.04, -35.34] },
    { geo: getRoundedBox(0.16, 0.12, 0.12, 0.006, 1), pos: [3.25, 0.84, -35.34] }
  );

  // B. Optical / Contour Profile Measuring Machine Desk (X = 5.45, Z = -35.18) + Blue Chair
  pushPipeTable(silverPipe, darkParts, whiteTrim, 5.45, -35.18, 1.85, 0.86, 0.78, true);
  // Twin-Hood Light-Grey Optical / Shadowgraph Contour Measuring Machine (Photo foreground-left!)
  machineGrey.push(
    // Base stage bridging left & right optical hoods
    { geo: getRoundedBox(1.52, 0.18, 0.56, 0.02, 2), pos: [5.45, 0.9, -35.24] },
    // Left chamfered hood housing
    { geo: getRoundedBox(0.58, 0.5, 0.54, 0.06, 2), pos: [4.95, 1.18, -35.24] },
    // Right optical viewer hood housing
    { geo: getRoundedBox(0.54, 0.48, 0.52, 0.05, 2), pos: [5.94, 1.17, -35.24] }
  );
  // Horizontal dark accent band + dark viewing screen + red logo emblem + keyboard
  darkParts.push(
    { geo: getRoundedBox(0.6, 0.03, 0.56, 0.005, 1), pos: [4.95, 1.14, -35.24] },
    { geo: getRoundedBox(0.56, 0.03, 0.54, 0.005, 1), pos: [5.94, 1.14, -35.24] },
    { geo: getRoundedBox(0.24, 0.24, 0.04, 0.02, 1), pos: [5.72, 1.2, -34.97] },
    { geo: getRoundedBox(0.46, 0.025, 0.16, 0.005, 1), pos: [5.38, 0.81, -34.86] }
  );
  redParts.push({ geo: new THREE.CylinderGeometry(0.032, 0.032, 0.02, 10), pos: [5.45, 0.91, -34.95], rot: [Math.PI / 2, 0, 0] });
  pushBlueChair(royalBlue, silverPipe, 5.55, -34.45, Math.PI - 0.22);

  // C. Large Cobalt-Blue Recessed Window/Curtain Panel on North Wall (X = 8.45, Y = 1.98, Z = -35.86)
  royalBlue.push({ geo: getRoundedBox(2.26, 1.66, 0.06, 0.015, 1), pos: [8.45, 1.98, -35.86] });
  darkParts.push({ geo: getRoundedBox(2.34, 1.74, 0.04, 0.01, 1), pos: [8.45, 1.98, -35.88] });

  // D. Dark Computer Desk + Amber-Screen Monitor + Green Bin on Dolly + Seated Trainee (X = 9.45, Z = -35.22)
  darkParts.push(
    { geo: getRoundedBox(1.24, 0.74, 0.72, 0.015, 2), pos: [9.45, 0.37, -35.22] },
    { geo: getRoundedBox(0.54, 0.38, 0.04, 0.008, 1), pos: [9.35, 1.0, -35.42] },
    { geo: getRoundedBox(0.14, 0.12, 0.12, 0.005, 1), pos: [9.35, 0.8, -35.42] }
  );
  // Small green bin sitting on low silver dolly inside the yellow floor square
  silverPipe.push({ geo: getRoundedBox(0.42, 0.05, 0.36, 0.006, 1), pos: [8.62, 0.06, -34.35] });
  greenParts.push({ geo: getRoundedBox(0.36, 0.24, 0.3, 0.015, 2), pos: [8.62, 0.2, -34.35] });
  // Blue chair + seated SHTS trainee facing North (-Z) at PC
  pushBlueChair(royalBlue, silverPipe, 9.75, -34.55, Math.PI + 0.16);
  pushSeatedTrainee(navyUniform, redParts, darkParts, skinParts, hairDark, 9.72, -34.62, Math.PI + 0.16);

  // 3. BACK EAST OUTER WALL WORKSTATION: Long White-Topped Pipe Desk + 2 Seated Trainees (X = 13.18, Z = -32.35)
  pushPipeTable(silverPipe, darkParts, whiteTrim, 13.22, -32.35, 0.82, 3.25, 0.78, false);
  // Desktop PC Monitor (right side, white screen) + PC Tower on floor beside desk
  darkParts.push(
    { geo: getRoundedBox(0.04, 0.38, 0.56, 0.008, 1), pos: [13.42, 1.04, -31.52] },
    { geo: getRoundedBox(0.14, 0.12, 0.14, 0.005, 1), pos: [13.42, 0.84, -31.52] },
    // Desktop PC Tower on floor right beside desk (Photo right!)
    { geo: getRoundedBox(0.42, 0.44, 0.2, 0.012, 1), pos: [13.25, 0.24, -30.52] }
  );
  // Trainee #2 (North-East, seated on blue steel chair facing East +X)
  pushBlueChair(royalBlue, silverPipe, 12.35, -33.05, Math.PI / 2);
  pushSeatedTrainee(navyUniform, redParts, darkParts, skinParts, hairDark, 12.42, -33.05, Math.PI / 2);

  // Trainee #3 (Center-East, seated on black wheeled swivel office chair facing East +X)
  darkParts.push(
    { geo: new THREE.CylinderGeometry(0.28, 0.28, 0.05, 12), pos: [12.35, 0.06, -31.55] },
    { geo: new THREE.CylinderGeometry(0.032, 0.032, 0.38, 10), pos: [12.35, 0.26, -31.55] },
    { geo: getRoundedBox(0.48, 0.065, 0.46, 0.02, 2), pos: [12.35, 0.47, -31.55] },
    { geo: getRoundedBox(0.07, 0.44, 0.44, 0.02, 2), pos: [12.14, 0.76, -31.55] }
  );
  pushSeatedTrainee(navyUniform, redParts, darkParts, skinParts, hairDark, 12.42, -31.55, Math.PI / 2);

  // 4. SOUTH SIDE: DARK-TOPPED INSPECTION WORKBENCH (along back of Quality Awareness partition, Z = -29.22 — Photo bottom-right!)
  pushPipeTable(silverPipe, darkParts, whiteTrim, 8.2, -29.22, 8.4, 0.82, 0.84, true);
  // Subtle white divider lines on dark inspection tabletop + blue organizer box + green box + white bottle
  for (let d = 0; d < 5; d++) {
    whiteTrim.push({ geo: getRoundedBox(0.02, 0.038, 0.78, 0.002, 1), pos: [4.8 + d * 1.68, 0.845, -29.22] });
  }
  royalBlue.push({ geo: getRoundedBox(0.56, 0.26, 0.42, 0.012, 1), pos: [11.85, 0.99, -29.18] });
  greenParts.push({ geo: getRoundedBox(0.32, 0.14, 0.24, 0.01, 1), pos: [11.95, 1.18, -29.18] });
  whiteTrim.push({ geo: new THREE.CylinderGeometry(0.036, 0.038, 0.18, 10), pos: [10.65, 0.94, -29.25] });

  cachedMcGeos = {
    yellowLines: mergeTransformedGeometries(yellowLines),
    royalBlue: mergeTransformedGeometries(royalBlue),
    silverPipe: mergeTransformedGeometries(silverPipe),
    whiteTrim: mergeTransformedGeometries(whiteTrim),
    darkParts: mergeTransformedGeometries(darkParts),
    greenParts: mergeTransformedGeometries(greenParts),
    redParts: mergeTransformedGeometries(redParts),
    machineGrey: mergeTransformedGeometries(machineGrey),
    navyUniform: mergeTransformedGeometries(navyUniform),
    skinParts: mergeTransformedGeometries(skinParts),
    hairDark: mergeTransformedGeometries(hairDark),
  };

  return cachedMcGeos;
}

/**
 * AREA MACHINING (- INSPECTION / - PRODUCTION) faithfully matching the real factory photo:
 * - Extends directly flush to the white North outer wall (Z = -36) with NO North partition divider
 * - Glossy cobalt-blue epoxy floor with spacious open center and yellow 5S border lines
 * - North Wall: "PART HEADING & ROLLING MACHINE" sample board, twin-hood grey Optical Contour Measuring Machine,
 *   cobalt-blue recessed wall window panel, dark PC workstation + amber screen + green dolly bin + seated trainee
 * - East Wall: "AREA MACHINING : - INSPECTION - PRODUCTION" blue signboard, "C.O.I." sheet, framed motivational
 *   quote poster, long white-topped pipe workstation with 2 seated SHTS trainees (navy/red polo shirts) & desktop PC
 * - South Side: Long dark-topped aluminum-pipe Inspection Workbench along the back of the Quality Awareness wall
 */
export const TrainingMachiningZone = memo(function TrainingMachiningZone() {
  const geos = useMemo(() => getMachiningZoneGeos(), []);

  const tex = useMemo(
    () => ({
      signMachining: getTcMachiningSignTexture(),
      quotePoster: getTcMotivationQuoteTexture(),
      coiNotice: getTcCoiNoticeTexture(),
      partsBoard: getTcPartsBoardTexture(),
      boardInspection: getTcMachiningBoardTexture('inspection'),
      screenAmber: getTcPcScreenTexture('amber'),
      screenLight: getTcPcScreenTexture('light'),
    }),
    []
  );

  const mats = useMemo(
    () => ({
      blueEpoxyFloor: new THREE.MeshPhysicalMaterial({
        color: 0x1e6bb8,
        roughness: 0.2,
        metalness: 0.05,
        clearcoat: 0.78,
        clearcoatRoughness: 0.16,
      }),
      royalBlue: new THREE.MeshPhysicalMaterial({
        color: 0x1d4ed8,
        roughness: 0.34,
        metalness: 0.08,
        clearcoat: 0.34,
      }),
      greenBin: new THREE.MeshPhysicalMaterial({
        color: 0x15803d,
        roughness: 0.36,
        metalness: 0.04,
        clearcoat: 0.35,
      }),
      machineGrey: new THREE.MeshPhysicalMaterial({
        color: 0xd1d5db,
        roughness: 0.32,
        metalness: 0.22,
        clearcoat: 0.45,
      }),
      navyUniform: new THREE.MeshStandardMaterial({
        color: 0x172554,
        roughness: 0.72,
      }),
      hairDark: new THREE.MeshStandardMaterial({
        color: 0x111827,
        roughness: 0.85,
      }),
    }),
    []
  );

  return (
    <group name="training-machining-zone">
      {/* Glossy Cobalt-Blue Epoxy Floor Pad seamlessly flush to the North outer wall (Z = -35.85) */}
      <mesh position={[MC_CX, 0.012, MC_CZ]} material={mats.blueEpoxyFloor} receiveShadow>
        <boxGeometry args={[MC_W, 0.016, MC_D]} />
      </mesh>

      {/* Merged Structural, Optical Instrument, Desks, Chairs & Seated Trainees */}
      <mesh geometry={geos.yellowLines} material={MATS.safetyYellow} receiveShadow />
      <mesh geometry={geos.royalBlue} material={mats.royalBlue} castShadow receiveShadow />
      <mesh geometry={geos.silverPipe} material={MATS.silverMetal} castShadow receiveShadow />
      <mesh geometry={geos.whiteTrim} material={MATS.panelWhite} castShadow receiveShadow />
      <mesh geometry={geos.darkParts} material={MATS.darkSteel} castShadow receiveShadow />
      <mesh geometry={geos.greenParts} material={mats.greenBin} castShadow receiveShadow />
      <mesh geometry={geos.redParts} material={MATS.accentRed} castShadow />
      <mesh geometry={geos.machineGrey} material={mats.machineGrey} castShadow receiveShadow />
      <mesh geometry={geos.navyUniform} material={mats.navyUniform} castShadow />
      <mesh geometry={geos.skinParts} material={MATS.operatorSkin} castShadow />
      <mesh geometry={geos.hairDark} material={mats.hairDark} castShadow />

      {/* NORTH OUTER WALL GRAPHIC: Silver-Framed "PART HEADING & ROLLING MACHINE" Sample Board (Photo left!) */}
      <mesh position={[5.35, 2.15, -35.84]}>
        <planeGeometry args={[2.15, 1.48]} />
        <meshStandardMaterial map={tex.partsBoard} roughness={0.34} />
      </mesh>

      {/* Glowing PC Monitor Screens (Amber screen at North desk, Light screen at East desk) */}
      <mesh position={[9.35, 1.0, -35.395]}>
        <planeGeometry args={[0.48, 0.32]} />
        <meshStandardMaterial
          map={tex.screenAmber}
          emissive="#f59e0b"
          emissiveMap={tex.screenAmber}
          emissiveIntensity={0.45}
          roughness={0.2}
        />
      </mesh>
      <mesh position={[13.395, 1.04, -31.52]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[0.5, 0.32]} />
        <meshStandardMaterial
          map={tex.screenLight}
          emissive="#ffffff"
          emissiveMap={tex.screenLight}
          emissiveIntensity={0.65}
          roughness={0.18}
        />
      </mesh>

      {/* SOUTH SIDE GRAPHIC (North back face of Quality Awareness partition wall) */}
      <mesh position={[8.1, 0.96, -28.712]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[11.18, 1.46]} />
        <meshStandardMaterial map={tex.boardInspection} roughness={0.34} />
      </mesh>

      {/* BACK EAST OUTER WALL GRAPHICS (facing West -X — matching real Photo!) */}
      {/* Crisp White "C.O.I. — Certificate Of Inspection" sheet on left of Quote */}
      <mesh position={[13.73, 2.18, -33.25]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[0.58, 0.44]} />
        <meshStandardMaterial map={tex.coiNotice} roughness={0.34} />
      </mesh>
      {/* Framed Motivational Quote Board ("Jika kau tak sanggup menahan lelahnya belajar...") */}
      <mesh position={[13.73, 2.32, -31.85]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[1.42, 0.98]} />
        <meshStandardMaterial map={tex.quotePoster} roughness={0.28} />
      </mesh>

      {/* Overhead Hanging Blue Signboard "AREA MACHINING : / - INSPECTION / - PRODUCTION" */}
      <group position={[13.38, 3.92, -32.2]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh position={[-0.42, 0.46, 0]} material={MATS.silverMetal}>
          <cylinderGeometry args={[0.014, 0.014, 0.48, 6]} />
        </mesh>
        <mesh position={[0.42, 0.46, 0]} material={MATS.silverMetal}>
          <cylinderGeometry args={[0.014, 0.014, 0.48, 6]} />
        </mesh>
        <mesh material={mats.royalBlue} castShadow>
          <boxGeometry args={[1.28, 0.48, 0.05]} />
        </mesh>
        <mesh position={[0, 0, 0.028]}>
          <planeGeometry args={[1.22, 0.44]} />
          <meshStandardMaterial map={tex.signMachining} roughness={0.28} />
        </mesh>
      </group>
    </group>
  );
});
