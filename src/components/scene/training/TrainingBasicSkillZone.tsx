import { memo, useMemo } from 'react';
import * as THREE from 'three';
import { GeometryPart, mergeTransformedGeometries } from '../../../three/geometryUtils';
import { MATS, getRoundedBox } from '../../../three/materials';
import {
  getTc5rPracticeSignTexture,
  getTcBasicSkillSignTexture,
  getTcBrazilianGameTexture,
  getTcElectricalTrainerTexture,
  getTcModulTrainingTexture,
} from '../../../three/textures';

// Basic Skill Zone sits cleanly in the open front space between Class/Office Rooms (X = -11.65)
// and the center walkway (X = -1.8), matching Photos 1 & 2
const PAD_MIN_X = -8.7;
const PAD_MAX_X = -2.05;
const PAD_MIN_Z = -19.4;
const PAD_MAX_Z = -1.5;
const PAD_CX = (PAD_MIN_X + PAD_MAX_X) / 2; // -5.375
const PAD_CZ = (PAD_MIN_Z + PAD_MAX_Z) / 2; // -10.45
const PAD_W = PAD_MAX_X - PAD_MIN_X; // 6.65
const PAD_D = PAD_MAX_Z - PAD_MIN_Z; // 17.9

const LINE_X = -5.55; // Main center line of the 5 Basic Skill training benches

interface BasicSkillGeos {
  silverPipe: THREE.BufferGeometry;
  whiteTop: THREE.BufferGeometry;
  whiteSteel: THREE.BufferGeometry;
  royalBlue: THREE.BufferGeometry;
  purpleBins: THREE.BufferGeometry;
  darkParts: THREE.BufferGeometry;
  yellowLines: THREE.BufferGeometry;
  greenStandingMats: THREE.BufferGeometry;
  trainerGreenTrim: THREE.BufferGeometry;
  clearLid: THREE.BufferGeometry;
  yellowBinders: THREE.BufferGeometry;
  redBinders: THREE.BufferGeometry;
}

let cachedBsGeos: BasicSkillGeos | null = null;

function pushPipeTable(
  silverPipe: GeometryPart[],
  darkParts: GeometryPart[],
  whiteTop: GeometryPart[] | null,
  cx: number,
  cz: number,
  w: number,
  d: number,
  h: number
) {
  const xL = cx - w / 2 + 0.03;
  const xR = cx + w / 2 - 0.03;
  const zB = cz - d / 2 + 0.03;
  const zF = cz + d / 2 - 0.03;

  const legGeo = new THREE.CylinderGeometry(0.018, 0.018, h, 8);
  const footGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.03, 8);
  const railX = new THREE.CylinderGeometry(0.015, 0.015, w - 0.06, 8);
  const railZ = new THREE.CylinderGeometry(0.015, 0.015, d - 0.06, 8);

  for (const lx of [xL, xR]) {
    for (const lz of [zB, zF]) {
      silverPipe.push({ geo: legGeo, pos: [lx, h / 2, lz] });
      darkParts.push({ geo: footGeo, pos: [lx, 0.015, lz] });
    }
  }
  for (const ry of [0.16, h - 0.03]) {
    silverPipe.push(
      { geo: railX, pos: [cx, ry, zB], rot: [0, 0, Math.PI / 2] },
      { geo: railX, pos: [cx, ry, zF], rot: [0, 0, Math.PI / 2] },
      { geo: railZ, pos: [xL, ry, cz], rot: [Math.PI / 2, 0, 0] },
      { geo: railZ, pos: [xR, ry, cz], rot: [Math.PI / 2, 0, 0] }
    );
  }
  // Center cross-brace along bottom & top
  silverPipe.push(
    { geo: railX, pos: [cx, 0.16, cz], rot: [0, 0, Math.PI / 2] },
    { geo: railX, pos: [cx, h - 0.03, cz], rot: [0, 0, Math.PI / 2] }
  );

  if (whiteTop) {
    whiteTop.push({ geo: getRoundedBox(w, 0.028, d, 0.008, 2), pos: [cx, h, cz] });
  }
}

function getBasicSkillGeos(): BasicSkillGeos {
  if (cachedBsGeos) return cachedBsGeos;

  const silverPipe: GeometryPart[] = [];
  const whiteTop: GeometryPart[] = [];
  const whiteSteel: GeometryPart[] = [];
  const royalBlue: GeometryPart[] = [];
  const purpleBins: GeometryPart[] = [];
  const darkParts: GeometryPart[] = [];
  const yellowLines: GeometryPart[] = [];
  const greenStandingMats: GeometryPart[] = [];
  const trainerGreenTrim: GeometryPart[] = [];
  const clearLid: GeometryPart[] = [];
  const yellowBinders: GeometryPart[] = [];
  const redBinders: GeometryPart[] = [];

  // 1. Yellow Perimeter Border framing the Blue Basic Skill Pad + 8 Green Operator Standing Squares along East Edge
  const borderT = 0.12;
  yellowLines.push(
    { geo: getRoundedBox(PAD_W + borderT, 0.024, borderT, 0.006, 1), pos: [PAD_CX, 0.014, PAD_MIN_Z] },
    { geo: getRoundedBox(PAD_W + borderT, 0.024, borderT, 0.006, 1), pos: [PAD_CX, 0.014, PAD_MAX_Z] },
    { geo: getRoundedBox(borderT, 0.024, PAD_D, 0.006, 1), pos: [PAD_MIN_X, 0.014, PAD_CZ] },
    { geo: getRoundedBox(borderT, 0.024, PAD_D, 0.006, 1), pos: [PAD_MAX_X, 0.014, PAD_CZ] }
  );

  // Row of green operator standing pads framed in yellow along East edge (like Photos 1 & 2)
  const standingZs = [-2.8, -4.1, -5.8, -7.1, -8.9, -10.3, -12.6, -13.9];
  const matX = PAD_MAX_X - 0.72;
  for (const sz of standingZs) {
    yellowLines.push({ geo: getRoundedBox(0.58, 0.02, 0.58, 0.005, 1), pos: [matX, 0.015, sz] });
    greenStandingMats.push({ geo: getRoundedBox(0.46, 0.023, 0.46, 0.005, 1), pos: [matX, 0.017, sz] });
  }

  // 2. STATION 1 (Z = -3.35) — "GAME ZONE BRAZILIAN" Slanted 3-Panel Number Board (Photo 2)
  const bzZ = -3.35;
  const bzX = LINE_X + 0.15;
  const legFront = new THREE.CylinderGeometry(0.018, 0.018, 0.78, 8);
  const legBack = new THREE.CylinderGeometry(0.018, 0.018, 1.54, 8);
  const barLong = new THREE.CylinderGeometry(0.018, 0.018, 2.38, 8);
  const barBrace = new THREE.CylinderGeometry(0.016, 0.016, 0.96, 8);
  for (const dz of [-1.16, 0, 1.16]) {
    silverPipe.push(
      { geo: legFront, pos: [bzX + 0.44, 0.39, bzZ + dz] },
      { geo: legBack, pos: [bzX - 0.44, 0.77, bzZ + dz] },
      { geo: barBrace, pos: [bzX, 0.22, bzZ + dz], rot: [0, 0, Math.PI / 2] }
    );
    darkParts.push(
      { geo: new THREE.CylinderGeometry(0.024, 0.024, 0.03, 8), pos: [bzX + 0.44, 0.015, bzZ + dz] },
      { geo: new THREE.CylinderGeometry(0.024, 0.024, 0.03, 8), pos: [bzX - 0.44, 0.015, bzZ + dz] }
    );
  }
  silverPipe.push(
    { geo: barLong, pos: [bzX + 0.44, 0.78, bzZ], rot: [Math.PI / 2, 0, 0] },
    { geo: barLong, pos: [bzX - 0.44, 1.54, bzZ], rot: [Math.PI / 2, 0, 0] },
    { geo: barLong, pos: [bzX, 0.22, bzZ], rot: [Math.PI / 2, 0, 0] }
  );
  // Slanted royal-blue backing board behind Brazilian Game graphic
  royalBlue.push({
    geo: getRoundedBox(1.16, 0.036, 2.36, 0.008, 1),
    pos: [bzX, 1.16, bzZ],
    rot: [0, 0, -0.71],
  });

  // STATION 1B (West back-to-back side, facing Class Room -X): "MODUL TRAINING" Slanted Binder & Manual Rack (Photo!)
  const mtX = LINE_X - 1.24;
  const mtZ = bzZ;
  const mtTilt = 0.58; // Slanted toward West (-X) facing Class Room
  const mtLegFront = new THREE.CylinderGeometry(0.018, 0.018, 0.8, 8);
  const mtLegBack = new THREE.CylinderGeometry(0.018, 0.018, 1.44, 8);
  const mtLongBar = new THREE.CylinderGeometry(0.017, 0.017, 2.38, 8);
  const mtBrace = new THREE.CylinderGeometry(0.015, 0.015, 0.96, 8);
  for (const dz of [-1.14, 0, 1.14]) {
    silverPipe.push(
      { geo: mtLegFront, pos: [mtX - 0.48, 0.4, mtZ + dz] },
      { geo: mtLegBack, pos: [mtX + 0.44, 0.72, mtZ + dz] },
      { geo: mtBrace, pos: [mtX - 0.02, 0.24, mtZ + dz], rot: [0, 0, Math.PI / 2] }
    );
    darkParts.push(
      { geo: new THREE.CylinderGeometry(0.024, 0.024, 0.03, 8), pos: [mtX - 0.48, 0.015, mtZ + dz] },
      { geo: new THREE.CylinderGeometry(0.024, 0.024, 0.03, 8), pos: [mtX + 0.44, 0.015, mtZ + dz] }
    );
  }
  // Top, bottom, and mid-tier horizontal silver retaining rails holding the 2 rows of training modules
  silverPipe.push(
    { geo: mtLongBar, pos: [mtX - 0.48, 0.82, mtZ], rot: [Math.PI / 2, 0, 0] },
    { geo: mtLongBar, pos: [mtX - 0.06, 1.14, mtZ], rot: [Math.PI / 2, 0, 0] },
    { geo: mtLongBar, pos: [mtX + 0.44, 1.44, mtZ], rot: [Math.PI / 2, 0, 0] }
  );
  // Slanted royal-blue backing board + raised 3D binders at right-hand (+Z) end (black top, yellow & red bottom)
  royalBlue.push({
    geo: getRoundedBox(1.16, 0.036, 2.36, 0.008, 1),
    pos: [mtX, 1.12, mtZ],
    rot: [0, 0, mtTilt],
  });
  darkParts.push(
    { geo: getRoundedBox(0.46, 0.055, 0.16, 0.006, 1), pos: [mtX + 0.16, 1.28, mtZ + 0.94], rot: [0, 0, mtTilt] },
    { geo: getRoundedBox(0.46, 0.055, 0.16, 0.006, 1), pos: [mtX + 0.16, 1.28, mtZ + 1.08], rot: [0, 0, mtTilt] }
  );
  yellowBinders.push({
    geo: getRoundedBox(0.46, 0.052, 0.09, 0.006, 1),
    pos: [mtX - 0.25, 1.0, mtZ + 0.97],
    rot: [0, 0, mtTilt],
  });
  redBinders.push({
    geo: getRoundedBox(0.46, 0.055, 0.14, 0.006, 1),
    pos: [mtX - 0.25, 1.0, mtZ + 1.08],
    rot: [0, 0, mtTilt],
  });

  // 3. STATION 2 (Z = -6.45) — Bolt/Nut Dexterity Assembly Bench (White Top + Aluminum Pipe Frame)
  const st2Z = -6.45;
  pushPipeTable(silverPipe, darkParts, whiteTop, LINE_X, st2Z, 1.48, 2.65, 0.84);
  for (const dz of [-0.82, 0, 0.82]) {
    darkParts.push(
      { geo: getRoundedBox(0.38, 0.04, 0.56, 0.008, 1), pos: [LINE_X + 0.28, 0.87, st2Z + dz] },
      { geo: getRoundedBox(0.32, 0.045, 0.42, 0.008, 1), pos: [LINE_X - 0.28, 0.87, st2Z + dz] }
    );
    silverPipe.push(
      { geo: new THREE.CylinderGeometry(0.012, 0.012, 0.16, 8), pos: [LINE_X + 0.22, 0.94, st2Z + dz - 0.12] },
      { geo: new THREE.CylinderGeometry(0.012, 0.012, 0.16, 8), pos: [LINE_X + 0.34, 0.94, st2Z + dz + 0.12] }
    );
  }

  // 4. STATION 3 (Z = -9.65) — Purple Parts-Sorting & Measurement Table (Photo 1 middle)
  const st3Z = -9.65;
  pushPipeTable(silverPipe, darkParts, whiteTop, LINE_X, st3Z, 1.54, 2.9, 0.84);
  // Row of bright purple angled sorting trays along West edge + dark gauge trays along East edge
  for (const dz of [-1.05, -0.35, 0.35, 1.05]) {
    purpleBins.push(
      { geo: getRoundedBox(0.32, 0.12, 0.44, 0.012, 2), pos: [LINE_X - 0.42, 0.91, st3Z + dz] },
      { geo: getRoundedBox(0.24, 0.08, 0.32, 0.01, 1), pos: [LINE_X - 0.08, 0.89, st3Z + dz] }
    );
    darkParts.push(
      { geo: getRoundedBox(0.26, 0.055, 0.34, 0.008, 1), pos: [LINE_X + 0.42, 0.88, st3Z + dz] }
    );
    // Small upright measurement pins/rods behind purple bins
    silverPipe.push(
      { geo: new THREE.CylinderGeometry(0.009, 0.009, 0.22, 6), pos: [LINE_X - 0.52, 1.06, st3Z + dz - 0.08], rot: [0, 0, 0.12] },
      { geo: new THREE.CylinderGeometry(0.009, 0.009, 0.22, 6), pos: [LINE_X - 0.52, 1.06, st3Z + dz + 0.08], rot: [0, 0, -0.1] }
    );
  }

  // 5. STATION 4 (Z = -13.25) — "AREA PRAKTEK 5R (KONDISI IDEAL)" Tall Blue Dual Workstation (Photo 1)
  const st4Z = -13.25;
  pushPipeTable(silverPipe, darkParts, whiteTop, LINE_X, st4Z, 1.54, 2.7, 0.86);
  // Tall vertical royal-blue central backboard + lower privacy skirt panels
  royalBlue.push(
    { geo: getRoundedBox(1.48, 1.16, 0.05, 0.01, 1), pos: [LINE_X, 1.46, st4Z] },
    { geo: getRoundedBox(1.44, 0.62, 0.03, 0.008, 1), pos: [LINE_X, 0.5, st4Z] },
    // Top blue small header riser box above 5R backboard
    { geo: getRoundedBox(0.76, 0.28, 0.06, 0.008, 1), pos: [LINE_X, 2.18, st4Z] },
    // Vertical blue file/magazine boxes on tabletop (seen clearly in Photo 1!)
    { geo: getRoundedBox(0.32, 0.34, 0.14, 0.008, 1), pos: [LINE_X + 0.38, 1.04, st4Z - 0.36] },
    { geo: getRoundedBox(0.32, 0.34, 0.14, 0.008, 1), pos: [LINE_X + 0.38, 1.04, st4Z - 0.54] },
    { geo: getRoundedBox(0.24, 0.16, 0.24, 0.008, 1), pos: [LINE_X - 0.44, 0.95, st4Z - 0.42] }
  );
  // Bright yellow SOP binder spines tucked inside blue file boxes
  yellowBinders.push(
    { geo: getRoundedBox(0.05, 0.31, 0.08, 0.004, 1), pos: [LINE_X + 0.52, 1.04, st4Z - 0.36] },
    { geo: getRoundedBox(0.05, 0.31, 0.08, 0.004, 1), pos: [LINE_X + 0.52, 1.04, st4Z - 0.54] }
  );
  // Black 5S shadow-foam tool tray on tabletop
  darkParts.push(
    { geo: getRoundedBox(0.62, 0.055, 0.78, 0.008, 1), pos: [LINE_X + 0.14, 0.9, st4Z - 0.85] },
    { geo: getRoundedBox(0.62, 0.055, 0.78, 0.008, 1), pos: [LINE_X + 0.14, 0.9, st4Z + 0.78] }
  );
  // Vertical silver pipe uprights framing the blue 5R backboard
  silverPipe.push(
    { geo: new THREE.CylinderGeometry(0.018, 0.018, 1.24, 8), pos: [LINE_X - 0.74, 1.48, st4Z] },
    { geo: new THREE.CylinderGeometry(0.018, 0.018, 1.24, 8), pos: [LINE_X + 0.74, 1.48, st4Z] },
    { geo: new THREE.CylinderGeometry(0.018, 0.018, 1.5, 8), pos: [LINE_X, 2.06, st4Z], rot: [0, 0, Math.PI / 2] }
  );

  // 6. STATION 5 (Z = -17.15) — White Wheeled Electrical / PLC Modular Trainer Stand (Photo 1 foreground!)
  const st5X = LINE_X + 0.55;
  const st5Z = -17.15;
  // White square-tube wheeled H-frame base + twin vertical pedestal posts
  const baseSide = getRoundedBox(0.98, 0.06, 0.06, 0.008, 1);
  const baseDepth = getRoundedBox(0.06, 0.06, 0.98, 0.008, 1);
  whiteSteel.push(
    { geo: baseSide, pos: [st5X, 0.1, st5Z - 0.46] },
    { geo: baseSide, pos: [st5X, 0.1, st5Z + 0.46] },
    { geo: baseDepth, pos: [st5X - 0.46, 0.1, st5Z] },
    { geo: baseDepth, pos: [st5X + 0.46, 0.1, st5Z] },
    { geo: baseSide, pos: [st5X, 0.1, st5Z] },
    // Twin vertical white square support posts rising to slanted trainer cabinet
    { geo: getRoundedBox(0.06, 0.88, 0.06, 0.008, 1), pos: [st5X, 0.56, st5Z - 0.24] },
    { geo: getRoundedBox(0.06, 0.88, 0.06, 0.008, 1), pos: [st5X, 0.56, st5Z + 0.24] },
    { geo: getRoundedBox(0.06, 0.06, 0.62, 0.008, 1), pos: [st5X, 0.98, st5Z] }
  );
  // 4 black swivel caster wheels at corners of white stand base
  for (const dx of [-0.44, 0.44]) {
    for (const dz of [-0.44, 0.44]) {
      darkParts.push({
        geo: new THREE.CylinderGeometry(0.036, 0.036, 0.034, 10),
        pos: [st5X + dx, 0.036, st5Z + dz],
        rot: [0, 0, Math.PI / 2],
      });
    }
  }
  // Slanted electrical trainer enclosure (dark green/black side cheeks + angled clear glass display cover!)
  const tilt = -0.44; // Slanted toward East (+X) facing walkway
  trainerGreenTrim.push({
    geo: getRoundedBox(0.96, 0.22, 1.08, 0.016, 2),
    pos: [st5X, 1.14, st5Z],
    rot: [0, 0, tilt],
  });
  darkParts.push({
    geo: getRoundedBox(1.0, 0.05, 1.12, 0.01, 1),
    pos: [st5X - 0.04, 1.05, st5Z],
    rot: [0, 0, tilt],
  });
  clearLid.push({
    geo: getRoundedBox(0.94, 0.16, 1.06, 0.01, 1),
    pos: [st5X + 0.07, 1.31, st5Z],
    rot: [0, 0, tilt],
  });

  // Auxiliary compact slanted pipe rack behind the Electrical Trainer (West side, seen right behind stand in Photo 1)
  pushPipeTable(silverPipe, darkParts, null, LINE_X - 1.05, st5Z, 0.88, 1.35, 1.05);
  whiteTop.push({
    geo: getRoundedBox(0.86, 0.03, 1.28, 0.008, 1),
    pos: [LINE_X - 1.05, 1.12, st5Z],
    rot: [0, 0, -0.35],
  });

  cachedBsGeos = {
    silverPipe: mergeTransformedGeometries(silverPipe),
    whiteTop: mergeTransformedGeometries(whiteTop),
    whiteSteel: mergeTransformedGeometries(whiteSteel),
    royalBlue: mergeTransformedGeometries(royalBlue),
    purpleBins: mergeTransformedGeometries(purpleBins),
    darkParts: mergeTransformedGeometries(darkParts),
    yellowLines: mergeTransformedGeometries(yellowLines),
    greenStandingMats: mergeTransformedGeometries(greenStandingMats),
    trainerGreenTrim: mergeTransformedGeometries(trainerGreenTrim),
    clearLid: mergeTransformedGeometries(clearLid),
    yellowBinders: mergeTransformedGeometries(yellowBinders),
    redBinders: mergeTransformedGeometries(redBinders),
  };

  return cachedBsGeos;
}

/**
 * BASIC SKILL Training Zone placed cleanly in the open front space between Class Room / Office Room
 * and the central walkway, faithfully matching the 2 uploaded factory photos:
 * - Glossy cobalt-blue epoxy pad with yellow border & row of green operator standing squares
 * - Overhead "BASIC SKILL" hanging sign
 * - 5 training stations: Game Zone Brazilian (3-panel 1-50 board), Bolt/Nut Assembly bench,
 *   Purple Parts-Sorting table, "AREA PRAKTEK 5R (KONDISI IDEAL)" blue dual workstation,
 *   and the white wheeled clear-lid Electrical/PLC Modular Control Trainer stand
 */
export const TrainingBasicSkillZone = memo(function TrainingBasicSkillZone() {
  const geos = useMemo(() => getBasicSkillGeos(), []);
  const brazilianTex = useMemo(() => getTcBrazilianGameTexture(), []);
  const practice5rTex = useMemo(() => getTc5rPracticeSignTexture(), []);
  const elecTrainerTex = useMemo(() => getTcElectricalTrainerTexture(), []);
  const basicSkillSignTex = useMemo(() => getTcBasicSkillSignTexture('BASIC SKILL'), []);
  const gameZoneSignTex = useMemo(() => getTcBasicSkillSignTexture('GAME ZONE', 'BRAZILIAN'), []);
  const modulTrainingTex = useMemo(() => getTcModulTrainingTexture(), []);
  const modulHeaderTex = useMemo(() => getTcBasicSkillSignTexture('MODUL TRAINING'), []);

  const mats = useMemo(
    () => ({
      blueEpoxyFloor: new THREE.MeshPhysicalMaterial({
        color: 0x1e6bb8,
        roughness: 0.2,
        metalness: 0.05,
        clearcoat: 0.78,
        clearcoatRoughness: 0.16,
      }),
      greenMat: new THREE.MeshPhysicalMaterial({
        color: 0x127a46,
        roughness: 0.28,
        metalness: 0.04,
        clearcoat: 0.55,
      }),
      royalBlue: new THREE.MeshPhysicalMaterial({
        color: 0x1d4ed8,
        roughness: 0.36,
        metalness: 0.08,
        clearcoat: 0.32,
      }),
      purpleBin: new THREE.MeshPhysicalMaterial({
        color: 0x6d28d9,
        roughness: 0.32,
        metalness: 0.06,
        clearcoat: 0.5,
      }),
      trainerGreen: new THREE.MeshPhysicalMaterial({
        color: 0x114f32,
        roughness: 0.36,
        metalness: 0.22,
        clearcoat: 0.45,
      }),
      clearAcrylic: new THREE.MeshPhysicalMaterial({
        color: 0xe0f2fe,
        roughness: 0.06,
        metalness: 0.08,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      }),
    }),
    []
  );

  return (
    <group name="training-basic-skill-zone" position={[0, 0, -2.2]}>
      {/* Glossy Cobalt-Blue Epoxy Floor Pad for Basic Skill Area */}
      <mesh position={[PAD_CX, 0.012, PAD_CZ]} material={mats.blueEpoxyFloor} receiveShadow>
        <boxGeometry args={[PAD_W, 0.016, PAD_D]} />
      </mesh>

      {/* Merged Structural & Station Geometries */}
      <mesh geometry={geos.yellowLines} material={MATS.safetyYellow} receiveShadow />
      <mesh geometry={geos.greenStandingMats} material={mats.greenMat} receiveShadow />
      <mesh geometry={geos.silverPipe} material={MATS.silverMetal} castShadow receiveShadow />
      <mesh geometry={geos.whiteTop} material={MATS.panelWhite} castShadow receiveShadow />
      <mesh geometry={geos.whiteSteel} material={MATS.panelWhite} castShadow receiveShadow />
      <mesh geometry={geos.royalBlue} material={mats.royalBlue} castShadow receiveShadow />
      <mesh geometry={geos.purpleBins} material={mats.purpleBin} castShadow />
      <mesh geometry={geos.darkParts} material={MATS.darkSteel} castShadow />
      <mesh geometry={geos.trainerGreenTrim} material={mats.trainerGreen} castShadow />
      <mesh geometry={geos.yellowBinders} material={MATS.safetyYellow} />
      <mesh geometry={geos.redBinders} material={MATS.accentRed} />
      <mesh geometry={geos.clearLid} material={mats.clearAcrylic} />

      {/* Station 1 Graphic: Slanted 3-Panel "GAME ZONE BRAZILIAN" (1-50 Number Sheets, upright facing East +X) */}
      <group position={[LINE_X + 0.165, 1.178, -3.35]} rotation={[0, Math.PI / 2, 0]}>
        <mesh rotation={[-(Math.PI / 2 - 0.71), 0, 0]}>
          <planeGeometry args={[2.3, 1.1]} />
          <meshStandardMaterial map={brazilianTex} roughness={0.34} />
        </mesh>
      </group>
      {/* Top Placard "GAME ZONE BRAZILIAN" atop Station 1 */}
      <mesh position={[LINE_X - 0.28, 1.72, -3.35]} rotation={[0, Math.PI / 2, 0]}>
        <boxGeometry args={[0.62, 0.22, 0.035]} />
        <meshStandardMaterial map={gameZoneSignTex} roughness={0.3} />
      </mesh>

      {/* Station 1B Graphic: Slanted "MODUL TRAINING" Rack facing West (-X) toward Class Room */}
      <group position={[LINE_X - 1.255, 1.14, -3.35]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh rotation={[-(Math.PI / 2 - 0.58), 0, 0]}>
          <planeGeometry args={[2.3, 1.1]} />
          <meshStandardMaterial map={modulTrainingTex} roughness={0.32} />
        </mesh>
      </group>
      {/* Top Placard "MODUL TRAINING" atop Station 1B facing West (-X) */}
      <mesh position={[LINE_X - 0.84, 1.56, -3.35]} rotation={[0, -Math.PI / 2, 0]}>
        <boxGeometry args={[0.72, 0.2, 0.035]} />
        <meshStandardMaterial map={modulHeaderTex} roughness={0.28} />
      </mesh>

      {/* Station 4 Graphic: "AREA PRAKTEK 5R (KONDISI IDEAL)" on BOTH faces of vertical blue backboard */}
      <mesh position={[LINE_X, 1.56, -13.215]}>
        <planeGeometry args={[0.92, 0.64]} />
        <meshStandardMaterial map={practice5rTex} roughness={0.34} />
      </mesh>
      <mesh position={[LINE_X, 1.56, -13.285]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[0.92, 0.64]} />
        <meshStandardMaterial map={practice5rTex} roughness={0.34} />
      </mesh>

      {/* Station 5 Graphic: Internal DIN-Rail Electrical Control Trainer Backplate inside Clear Acrylic Cover */}
      <group position={[LINE_X + 0.6, 1.245, -17.15]} rotation={[0, Math.PI / 2, 0]}>
        <mesh rotation={[-(Math.PI / 2 - 0.44), 0, 0]}>
          <planeGeometry args={[0.98, 0.86]} />
          <meshStandardMaterial map={elecTrainerTex} roughness={0.32} />
        </mesh>
      </group>

      {/* Hanging Overhead Blue Zone Signboard "BASIC SKILL" suspended cleanly from Ruang Tes plafon (Y = 4.62) */}
      <group position={[LINE_X + 0.2, 3.65, -2.0]}>
        <mesh position={[-0.48, 0.59, 0]} material={MATS.silverMetal}>
          <cylinderGeometry args={[0.016, 0.016, 0.78, 6]} />
        </mesh>
        <mesh position={[0.48, 0.59, 0]} material={MATS.silverMetal}>
          <cylinderGeometry args={[0.016, 0.016, 0.78, 6]} />
        </mesh>
        <mesh material={mats.royalBlue} castShadow>
          <boxGeometry args={[1.38, 0.44, 0.06]} />
        </mesh>
        <mesh position={[0, 0, 0.034]}>
          <planeGeometry args={[1.32, 0.4]} />
          <meshStandardMaterial map={basicSkillSignTex} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0, -0.034]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[1.32, 0.4]} />
          <meshStandardMaterial map={basicSkillSignTex} roughness={0.3} />
        </mesh>
      </group>
    </group>
  );
});
