import { memo, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { usePlantStore } from '../../../store/usePlantStore';
import { GeometryPart, mergeTransformedGeometries } from '../../../three/geometryUtils';
import { MATS, getRoundedBox } from '../../../three/materials';
import {
  getTc5rPracticeSignTexture,
  getTcBasicSkillSignTexture,
  getTcBrazilianGameTexture,
  getTcElectricalTrainerTexture,
  getTcModulTrainingTexture,
  getTcSmallLabelTexture,
} from '../../../three/textures';

// Compact, true-to-photo BASIC SKILL / GAME ZONE Island wrapped cleanly around the 3 aligned interior columns
// at X = -2.26 (Z = -2.65, -10.65, -18.65), flanked by balanced East & West emerald-green walkways:
// - East Green Main Walkway: X = -0.35 .. +2.05 (2.40 m wide, in front of Dojo Zones)
// - Blue Basic Skill Island: X = -3.45 .. -0.35 (3.10 m wide), Z = -19.45 .. -1.95 (17.50 m long)
// - West Green Corridor: X = -6.75 .. -3.45 (3.30 m wide, directly outside Class Room & Office Room glass walls)
const PAD_MIN_X = -3.45;
const PAD_MAX_X = -0.35;
const PAD_MIN_Z = -19.45;
const PAD_MAX_Z = -1.95;
const PAD_CX = (PAD_MIN_X + PAD_MAX_X) / 2; // -1.90
const PAD_CZ = (PAD_MIN_Z + PAD_MAX_Z) / 2; // -10.70
const PAD_W = PAD_MAX_X - PAD_MIN_X; // 3.10
const PAD_D = PAD_MAX_Z - PAD_MIN_Z; // 17.50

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
  orangePlc: THREE.BufferGeometry;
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

  const legGeo = new THREE.CylinderGeometry(0.017, 0.017, h, 8);
  const footGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.028, 8);
  const railX = new THREE.CylinderGeometry(0.014, 0.014, w - 0.06, 8);
  const railZ = new THREE.CylinderGeometry(0.014, 0.014, d - 0.06, 8);

  for (const lx of [xL, xR]) {
    for (const lz of [zB, zF]) {
      silverPipe.push({ geo: legGeo, pos: [lx, h / 2, lz] });
      darkParts.push({ geo: footGeo, pos: [lx, 0.014, lz] });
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
  silverPipe.push(
    { geo: railX, pos: [cx, 0.16, cz], rot: [0, 0, Math.PI / 2] },
    { geo: railX, pos: [cx, h - 0.03, cz], rot: [0, 0, Math.PI / 2] }
  );

  if (whiteTop) {
    whiteTop.push({ geo: getRoundedBox(w, 0.026, d, 0.008, 2), pos: [cx, h, cz] });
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
  const orangePlc: GeometryPart[] = [];

  // 1. Yellow Perimeter Border framing the compact 3.10m x 17.50m Blue Basic Skill Island
  const borderT = 0.12;
  yellowLines.push(
    { geo: getRoundedBox(PAD_W + borderT, 0.022, borderT, 0.004, 1), pos: [PAD_CX, 0.013, PAD_MIN_Z] },
    { geo: getRoundedBox(PAD_W + borderT, 0.022, borderT, 0.004, 1), pos: [PAD_CX, 0.013, PAD_MAX_Z] },
    { geo: getRoundedBox(borderT, 0.022, PAD_D, 0.004, 1), pos: [PAD_MIN_X, 0.013, PAD_CZ] },
    { geo: getRoundedBox(borderT, 0.022, PAD_D, 0.004, 1), pos: [PAD_MAX_X, 0.013, PAD_CZ] }
  );

  // Dual rows of green-in-yellow operator standing squares along BOTH East edge (Photo 2) & West edge (Photo 3)!
  const eastStandingZs = [-3.8, -5.0, -6.7, -8.1, -9.8, -11.2, -13.2, -14.6];
  for (const sz of eastStandingZs) {
    yellowLines.push({ geo: getRoundedBox(0.46, 0.019, 0.46, 0.004, 1), pos: [-0.64, 0.014, sz] });
    greenStandingMats.push({ geo: getRoundedBox(0.36, 0.022, 0.36, 0.004, 1), pos: [-0.64, 0.016, sz] });
  }
  const westStandingZs = [-4.2, -5.4, -7.0, -8.2, -9.6, -12.1];
  for (const sz of westStandingZs) {
    yellowLines.push({ geo: getRoundedBox(0.46, 0.019, 0.46, 0.004, 1), pos: [-2.96, 0.014, sz] });
    greenStandingMats.push({ geo: getRoundedBox(0.36, 0.022, 0.36, 0.004, 1), pos: [-2.96, 0.016, sz] });
  }

  // 2. STATION 1 (Z = -4.55, North of Column N3 -2.65) — "GAME ZONE BRAZILIAN" (East) + "MODUL TRAINING" (West)
  const st1Z = -4.55;
  const bzX = -1.42;
  const legFront = new THREE.CylinderGeometry(0.016, 0.016, 0.78, 8);
  const legBack = new THREE.CylinderGeometry(0.016, 0.016, 1.48, 8);
  const barLong = new THREE.CylinderGeometry(0.016, 0.016, 2.16, 8);
  const barBrace = new THREE.CylinderGeometry(0.014, 0.014, 0.78, 8);
  for (const dz of [-1.05, 0, 1.05]) {
    silverPipe.push(
      { geo: legFront, pos: [bzX + 0.36, 0.39, st1Z + dz] },
      { geo: legBack, pos: [bzX - 0.36, 0.74, st1Z + dz] },
      { geo: barBrace, pos: [bzX, 0.22, st1Z + dz], rot: [0, 0, Math.PI / 2] }
    );
    darkParts.push(
      { geo: new THREE.CylinderGeometry(0.022, 0.022, 0.026, 8), pos: [bzX + 0.36, 0.014, st1Z + dz] },
      { geo: new THREE.CylinderGeometry(0.022, 0.022, 0.026, 8), pos: [bzX - 0.36, 0.014, st1Z + dz] }
    );
  }
  silverPipe.push(
    { geo: barLong, pos: [bzX + 0.36, 0.78, st1Z], rot: [Math.PI / 2, 0, 0] },
    { geo: barLong, pos: [bzX - 0.36, 1.48, st1Z], rot: [Math.PI / 2, 0, 0] },
    { geo: barLong, pos: [bzX, 0.22, st1Z], rot: [Math.PI / 2, 0, 0] }
  );
  royalBlue.push({
    geo: getRoundedBox(0.98, 0.034, 2.14, 0.008, 1),
    pos: [bzX, 1.13, st1Z],
    rot: [0, 0, -0.74],
  });

  // STATION 1B (West back-to-back side facing Class Room): "MODUL TRAINING" Slanted Binder Rack
  const mtX = -2.32;
  const mtTilt = 0.62;
  const mtLegFront = new THREE.CylinderGeometry(0.016, 0.016, 0.78, 8);
  const mtLegBack = new THREE.CylinderGeometry(0.016, 0.016, 1.4, 8);
  for (const dz of [-1.04, 0, 1.04]) {
    silverPipe.push(
      { geo: mtLegFront, pos: [mtX - 0.38, 0.39, st1Z + dz] },
      { geo: mtLegBack, pos: [mtX + 0.36, 0.7, st1Z + dz] },
      { geo: barBrace, pos: [mtX - 0.01, 0.24, st1Z + dz], rot: [0, 0, Math.PI / 2] }
    );
    darkParts.push(
      { geo: new THREE.CylinderGeometry(0.022, 0.022, 0.026, 8), pos: [mtX - 0.38, 0.014, st1Z + dz] },
      { geo: new THREE.CylinderGeometry(0.022, 0.022, 0.026, 8), pos: [mtX + 0.36, 0.014, st1Z + dz] }
    );
  }
  silverPipe.push(
    { geo: barLong, pos: [mtX - 0.38, 0.8, st1Z], rot: [Math.PI / 2, 0, 0] },
    { geo: barLong, pos: [mtX - 0.02, 1.1, st1Z], rot: [Math.PI / 2, 0, 0] },
    { geo: barLong, pos: [mtX + 0.36, 1.4, st1Z], rot: [Math.PI / 2, 0, 0] }
  );
  royalBlue.push({
    geo: getRoundedBox(0.96, 0.034, 2.14, 0.008, 1),
    pos: [mtX, 1.09, st1Z],
    rot: [0, 0, mtTilt],
  });
  darkParts.push(
    { geo: getRoundedBox(0.38, 0.05, 0.14, 0.005, 1), pos: [mtX + 0.14, 1.24, st1Z + 0.84], rot: [0, 0, mtTilt] },
    { geo: getRoundedBox(0.38, 0.05, 0.14, 0.005, 1), pos: [mtX + 0.14, 1.24, st1Z + 0.96], rot: [0, 0, mtTilt] }
  );
  yellowBinders.push({
    geo: getRoundedBox(0.38, 0.048, 0.08, 0.005, 1),
    pos: [mtX - 0.2, 0.98, st1Z + 0.86],
    rot: [0, 0, mtTilt],
  });
  redBinders.push({
    geo: getRoundedBox(0.38, 0.05, 0.12, 0.005, 1),
    pos: [mtX - 0.2, 0.98, st1Z + 0.96],
    rot: [0, 0, mtTilt],
  });

  // 3. STATION 2 (Z = -7.45, between Column N3 & Column N2) — Bolt/Nut Dexterity Assembly Bench
  const st2X = -1.54;
  const st2Z = -7.45;
  pushPipeTable(silverPipe, darkParts, whiteTop, st2X, st2Z, 1.04, 2.46, 0.84);
  for (const dz of [-0.76, 0, 0.76]) {
    darkParts.push(
      { geo: getRoundedBox(0.28, 0.038, 0.5, 0.008, 1), pos: [st2X + 0.22, 0.87, st2Z + dz] },
      { geo: getRoundedBox(0.24, 0.042, 0.38, 0.008, 1), pos: [st2X - 0.22, 0.87, st2Z + dz] }
    );
    silverPipe.push(
      { geo: new THREE.CylinderGeometry(0.011, 0.011, 0.15, 8), pos: [st2X + 0.18, 0.94, st2Z + dz - 0.1] },
      { geo: new THREE.CylinderGeometry(0.011, 0.011, 0.15, 8), pos: [st2X + 0.28, 0.94, st2Z + dz + 0.1] }
    );
  }

  // 4. STATION 3 (Z = -10.45, flush right beside Column N2 at X = -2.26, Z = -10.65 — EXACT Photo 2 & 3!)
  const st3X = -1.44;
  const st3Z = -10.45;
  pushPipeTable(silverPipe, darkParts, whiteTop, st3X, st3Z, 1.02, 2.62, 0.84);
  for (const dz of [-0.95, -0.32, 0.32, 0.95]) {
    purpleBins.push(
      { geo: getRoundedBox(0.26, 0.11, 0.4, 0.01, 2), pos: [st3X - 0.28, 0.91, st3Z + dz] },
      { geo: getRoundedBox(0.2, 0.075, 0.28, 0.008, 1), pos: [st3X - 0.02, 0.89, st3Z + dz] }
    );
    darkParts.push({ geo: getRoundedBox(0.22, 0.05, 0.32, 0.008, 1), pos: [st3X + 0.3, 0.88, st3Z + dz] });
    silverPipe.push(
      { geo: new THREE.CylinderGeometry(0.009, 0.009, 0.2, 6), pos: [st3X - 0.38, 1.05, st3Z + dz - 0.07], rot: [0, 0, 0.12] },
      { geo: new THREE.CylinderGeometry(0.009, 0.009, 0.2, 6), pos: [st3X - 0.38, 1.05, st3Z + dz + 0.07], rot: [0, 0, -0.1] }
    );
  }

  // 5. STATION 4 (Z = -13.95, centered cleanly between Column N2 & Column N1 — Photo 2 & 3!)
  const st4X = -1.78;
  const st4Z = -13.95;
  pushPipeTable(silverPipe, darkParts, whiteTop, st4X, st4Z, 1.34, 2.56, 0.86);
  royalBlue.push(
    // Tall central blue 5R backboard + lower skirt + header riser
    { geo: getRoundedBox(1.28, 1.14, 0.05, 0.01, 1), pos: [st4X, 1.45, st4Z] },
    { geo: getRoundedBox(1.24, 0.62, 0.03, 0.008, 1), pos: [st4X, 0.5, st4Z] },
    { geo: getRoundedBox(0.68, 0.26, 0.06, 0.008, 1), pos: [st4X, 2.15, st4Z] },
    // East side upright blue file/magazine boxes (Photo 2!)
    { geo: getRoundedBox(0.28, 0.34, 0.13, 0.008, 1), pos: [st4X + 0.34, 1.04, st4Z - 0.34] },
    { geo: getRoundedBox(0.28, 0.34, 0.13, 0.008, 1), pos: [st4X + 0.34, 1.04, st4Z - 0.5] },
    // West side row of 3 royal-blue parts organizer bins beside open black tool briefcase (Photo 3!)
    { geo: getRoundedBox(0.26, 0.14, 0.2, 0.008, 1), pos: [st4X - 0.38, 0.94, st4Z + 0.32] },
    { geo: getRoundedBox(0.26, 0.14, 0.2, 0.008, 1), pos: [st4X - 0.38, 0.94, st4Z + 0.56] },
    { geo: getRoundedBox(0.26, 0.14, 0.2, 0.008, 1), pos: [st4X - 0.38, 0.94, st4Z + 0.8] }
  );
  yellowBinders.push(
    { geo: getRoundedBox(0.05, 0.31, 0.08, 0.004, 1), pos: [st4X + 0.46, 1.04, st4Z - 0.34] },
    { geo: getRoundedBox(0.05, 0.31, 0.08, 0.004, 1), pos: [st4X + 0.46, 1.04, st4Z - 0.5] }
  );
  // Black 5S shadow-foam trays + open black socket-wrench briefcase standing upright on West side (Photo 3!)
  darkParts.push(
    { geo: getRoundedBox(0.54, 0.05, 0.72, 0.008, 1), pos: [st4X + 0.14, 0.9, st4Z - 0.78] },
    { geo: getRoundedBox(0.54, 0.05, 0.72, 0.008, 1), pos: [st4X + 0.14, 0.9, st4Z + 0.72] },
    // Open black socket-wrench case base & propped vertical lid (Photo 3 center!)
    { geo: getRoundedBox(0.36, 0.06, 0.44, 0.008, 1), pos: [st4X - 0.32, 0.9, st4Z - 0.48] },
    { geo: getRoundedBox(0.04, 0.32, 0.44, 0.008, 1), pos: [st4X - 0.16, 1.08, st4Z - 0.48], rot: [0, 0, -0.14] }
  );
  silverPipe.push(
    { geo: new THREE.CylinderGeometry(0.017, 0.017, 1.22, 8), pos: [st4X - 0.65, 1.47, st4Z] },
    { geo: new THREE.CylinderGeometry(0.017, 0.017, 1.22, 8), pos: [st4X + 0.65, 1.47, st4Z] },
    { geo: new THREE.CylinderGeometry(0.017, 0.017, 1.32, 8), pos: [st4X, 2.04, st4Z], rot: [0, 0, Math.PI / 2] }
  );

  // 6. STATION 5 (Z = -17.30, North end right beside Column N1 at X = -2.26, Z = -18.65 — Photo 1, 2 & 3!)
  // 6A: White Wheeled Electrical / PLC Modular Trainer Stand (East side, right next to Column N1 in Photo 1!)
  const st5X = -1.24;
  const st5Z = -17.65;
  const baseSide = getRoundedBox(0.84, 0.055, 0.055, 0.007, 1);
  const baseDepth = getRoundedBox(0.055, 0.055, 0.84, 0.007, 1);
  whiteSteel.push(
    { geo: baseSide, pos: [st5X, 0.095, st5Z - 0.39] },
    { geo: baseSide, pos: [st5X, 0.095, st5Z + 0.39] },
    { geo: baseDepth, pos: [st5X - 0.39, 0.095, st5Z] },
    { geo: baseDepth, pos: [st5X + 0.39, 0.095, st5Z] },
    { geo: baseSide, pos: [st5X, 0.095, st5Z] },
    { geo: getRoundedBox(0.055, 0.86, 0.055, 0.007, 1), pos: [st5X, 0.54, st5Z - 0.2] },
    { geo: getRoundedBox(0.055, 0.86, 0.055, 0.007, 1), pos: [st5X, 0.54, st5Z + 0.2] },
    { geo: getRoundedBox(0.055, 0.055, 0.52, 0.007, 1), pos: [st5X, 0.96, st5Z] }
  );
  for (const dx of [-0.38, 0.38]) {
    for (const dz of [-0.38, 0.38]) {
      darkParts.push({
        geo: new THREE.CylinderGeometry(0.034, 0.034, 0.03, 10),
        pos: [st5X + dx, 0.034, st5Z + dz],
        rot: [0, 0, Math.PI / 2],
      });
    }
  }
  const tilt = -0.44;
  trainerGreenTrim.push({
    geo: getRoundedBox(0.86, 0.2, 0.96, 0.015, 2),
    pos: [st5X, 1.12, st5Z],
    rot: [0, 0, tilt],
  });
  darkParts.push({
    geo: getRoundedBox(0.9, 0.045, 1.0, 0.01, 1),
    pos: [st5X - 0.04, 1.03, st5Z],
    rot: [0, 0, tilt],
  });
  clearLid.push({
    geo: getRoundedBox(0.84, 0.15, 0.94, 0.01, 1),
    pos: [st5X + 0.065, 1.28, st5Z],
    rot: [0, 0, tilt],
  });

  // 6B: Compact Slanted "SQUENCE CONTROL BASIC" PLC Pipe Rack on West side (Photo 3 foreground-left!)
  const rkX = -2.26;
  const rkZ = -16.82;
  pushPipeTable(silverPipe, darkParts, null, rkX, rkZ, 0.8, 1.16, 0.96);
  // Slanted electrical trainer tray with twin bright-orange pushbutton consoles & front royal-blue plaque!
  whiteTop.push({
    geo: getRoundedBox(0.76, 0.035, 1.1, 0.008, 1),
    pos: [rkX, 1.06, rkZ],
    rot: [0, 0, 0.36],
  });
  orangePlc.push(
    { geo: getRoundedBox(0.18, 0.08, 0.36, 0.01, 1), pos: [rkX - 0.22, 1.01, rkZ - 0.24], rot: [0, 0, 0.36] },
    { geo: getRoundedBox(0.18, 0.08, 0.36, 0.01, 1), pos: [rkX + 0.18, 1.16, rkZ + 0.2], rot: [0, 0, 0.36] }
  );
  royalBlue.push({
    geo: getRoundedBox(0.76, 0.42, 0.03, 0.006, 1),
    pos: [rkX, 0.72, rkZ - 0.56],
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
    orangePlc: mergeTransformedGeometries(orangePlc),
  };

  return cachedBsGeos;
}

/**
 * BASIC SKILL / GAME ZONE Island positioned tightly around & between the 3 aligned interior columns
 * at X = -2.26 (Z = -2.65, -10.65, -18.65), matching the 3 factory photos:
 * - Compact 3.10 m x 17.50 m blue epoxy pad framed in yellow with dual East & West green standing squares
 * - All 5 stations: Brazilian Game + Modul Training, Dexterity Bench, Purple Bins (flush beside Col N2),
 *   5R Ideal Dual Workstation (w/ open tool case & bins), and Electrical/PLC Modular Trainers (beside Col N1)
 */
export const TrainingBasicSkillZone = memo(function TrainingBasicSkillZone() {
  const geos = useMemo(() => getBasicSkillGeos(), []);
  const signGroupRef = useRef<THREE.Group>(null);

  const brazilianTex = useMemo(() => getTcBrazilianGameTexture(), []);
  const practice5rTex = useMemo(() => getTc5rPracticeSignTexture(), []);
  const elecTrainerTex = useMemo(() => getTcElectricalTrainerTexture(), []);
  const basicSkillSignTex = useMemo(() => getTcBasicSkillSignTexture('BASIC SKILL'), []);
  const gameZoneSignTex = useMemo(() => getTcBasicSkillSignTexture('GAME ZONE', 'BRAZILIAN'), []);
  const modulTrainingTex = useMemo(() => getTcModulTrainingTexture(), []);
  const modulHeaderTex = useMemo(() => getTcBasicSkillSignTexture('MODUL TRAINING'), []);
  const seqControlTex = useMemo(
    () => getTcSmallLabelTexture('SQUENCE CONTROL', 'BASIC', '#f8fafc', '#1e3a8a', '#1d4ed8'),
    []
  );

  const mats = useMemo(
    () => ({
      blueEpoxyFloor: new THREE.MeshStandardMaterial({
        color: 0x1e6bb8,
        roughness: 0.66,
        metalness: 0.02,
        envMapIntensity: 0.32,
      }),
      greenMat: new THREE.MeshStandardMaterial({
        color: 0x127a46,
        roughness: 0.7,
        metalness: 0.02,
        envMapIntensity: 0.3,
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
        clearcoat: 0.45,
      }),
      trainerGreen: new THREE.MeshPhysicalMaterial({
        color: 0x114f32,
        roughness: 0.36,
        metalness: 0.22,
        clearcoat: 0.4,
      }),
      orangePlc: new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        roughness: 0.36,
        metalness: 0.1,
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

  useFrame(({ camera }) => {
    if (signGroupRef.current) {
      const { roofMode } = usePlantStore.getState();
      signGroupRef.current.visible = roofMode !== 'open' && camera.position.y < 4.45;
    }
  });

  return (
    <group name="training-basic-skill-zone">
      {/* Compact Cobalt-Blue Epoxy Floor Pad for Basic Skill / Game Zone Island */}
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
      <mesh geometry={geos.orangePlc} material={mats.orangePlc} />
      <mesh geometry={geos.clearLid} material={mats.clearAcrylic} />

      {/* Station 1 Graphic: Slanted 3-Panel "GAME ZONE BRAZILIAN" facing East (+X) */}
      <group position={[-1.405, 1.148, -4.55]} rotation={[0, Math.PI / 2, 0]}>
        <mesh rotation={[-(Math.PI / 2 - 0.74), 0, 0]}>
          <planeGeometry args={[2.08, 0.94]} />
          <meshStandardMaterial map={brazilianTex} roughness={0.34} />
        </mesh>
      </group>
      <mesh position={[-1.78, 1.66, -4.55]} rotation={[0, Math.PI / 2, 0]}>
        <boxGeometry args={[0.58, 0.2, 0.035]} />
        <meshStandardMaterial map={gameZoneSignTex} roughness={0.3} />
      </mesh>

      {/* Station 1B Graphic: Slanted "MODUL TRAINING" Rack facing West (-X) toward Class Room */}
      <group position={[-2.335, 1.11, -4.55]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh rotation={[-(Math.PI / 2 - 0.62), 0, 0]}>
          <planeGeometry args={[2.08, 0.92]} />
          <meshStandardMaterial map={modulTrainingTex} roughness={0.32} />
        </mesh>
      </group>
      <mesh position={[-1.96, 1.52, -4.55]} rotation={[0, -Math.PI / 2, 0]}>
        <boxGeometry args={[0.66, 0.19, 0.035]} />
        <meshStandardMaterial map={modulHeaderTex} roughness={0.28} />
      </mesh>

      {/* Station 4 Graphic: "AREA PRAKTEK 5R (KONDISI IDEAL)" on BOTH faces of vertical blue backboard */}
      <mesh position={[-1.78, 1.54, -13.915]}>
        <planeGeometry args={[0.84, 0.58]} />
        <meshStandardMaterial map={practice5rTex} roughness={0.34} />
      </mesh>
      <mesh position={[-1.78, 1.54, -13.985]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[0.84, 0.58]} />
        <meshStandardMaterial map={practice5rTex} roughness={0.34} />
      </mesh>

      {/* Station 5A Graphic: Internal DIN-Rail Electrical Control Trainer Backplate inside Clear Acrylic Cover */}
      <group position={[-1.2, 1.22, -17.65]} rotation={[0, Math.PI / 2, 0]}>
        <mesh rotation={[-(Math.PI / 2 - 0.44), 0, 0]}>
          <planeGeometry args={[0.88, 0.78]} />
          <meshStandardMaterial map={elecTrainerTex} roughness={0.32} />
        </mesh>
      </group>

      {/* Station 5B Front Plaque: "SQUENCE CONTROL BASIC" facing North (-Z, Photo 3!) */}
      <mesh position={[-2.26, 0.72, -17.398]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[0.64, 0.34]} />
        <meshStandardMaterial map={seqControlTex} roughness={0.34} />
      </mesh>

      {/* Hanging Overhead Blue Zone Signboard "BASIC SKILL" suspended cleanly from plafon (auto-hides from above) */}
      <group ref={signGroupRef} position={[-1.85, 3.88, -2.65]}>
        <mesh position={[-0.44, 0.48, 0]} material={MATS.silverMetal}>
          <cylinderGeometry args={[0.014, 0.014, 0.64, 6]} />
        </mesh>
        <mesh position={[0.44, 0.48, 0]} material={MATS.silverMetal}>
          <cylinderGeometry args={[0.014, 0.014, 0.64, 6]} />
        </mesh>
        <mesh material={mats.royalBlue}>
          <boxGeometry args={[1.28, 0.38, 0.055]} />
        </mesh>
        <mesh position={[0, 0, 0.032]}>
          <planeGeometry args={[1.22, 0.34]} />
          <meshStandardMaterial map={basicSkillSignTex} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0, -0.032]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[1.22, 0.34]} />
          <meshStandardMaterial map={basicSkillSignTex} roughness={0.3} />
        </mesh>
      </group>
    </group>
  );
});
