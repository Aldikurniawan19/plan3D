import { memo, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GeometryPart, mergeTransformedGeometries } from '../../../three/geometryUtils';
import { MATS, getRoundedBox } from '../../../three/materials';
import {
  getTcBasicSkillSignTexture,
  getTcSafetyApdStripTexture,
  getTcSafetyArchHeaderTexture,
  getTcSafetyDistractedStandeeTexture,
  getTcSafetyFootprintTexture,
  getTcSafetyFrontLeftWallTexture,
  getTcSafetyFrontRightWallTexture,
  getTcSafetyMiniCardTexture,
  getTcSafetyPillarTexture,
  getTcSafetyPosterTexture,
  getTcSim5rMatikanListrikSignTexture,
  getTcSim5rRapihkanSignTexture,
} from '../../../three/textures';
import { TrainingSafetyMannequin } from './TrainingSafetyMannequin';
import { TrainingSafetyWalker } from './TrainingSafetyWalker';

// Safety Dojo / Safety Zone occupies strictly the South portion of the Right wing of Ruang Tes & Kelas
// (X: +2.05 .. +13.85, Z: -10.8 .. -0.22), leaving the North portion (Z: -10.8 .. -32) open for future stations
const SZ_MIN_X = 2.05;
const SZ_MAX_X = 13.85;
const SZ_MIN_Z = -10.8;
const SZ_MAX_Z = -0.22;
const SZ_W = SZ_MAX_X - SZ_MIN_X; // 11.8 m
const SZ_D = SZ_MAX_Z - SZ_MIN_Z; // 10.58 m
const SZ_CX = (SZ_MIN_X + SZ_MAX_X) / 2; // 7.95
const SZ_CZ = (SZ_MIN_Z + SZ_MAX_Z) / 2; // -5.51

interface SafetyZoneGeos {
  forestGreen: THREE.BufferGeometry;
  royalBlue: THREE.BufferGeometry;
  whiteTrim: THREE.BufferGeometry;
  silverPipe: THREE.BufferGeometry;
  darkSteel: THREE.BufferGeometry;
  yellowAccent: THREE.BufferGeometry;
  greenTrack: THREE.BufferGeometry;
  whiteFloorLines: THREE.BufferGeometry;
  redParts: THREE.BufferGeometry;
  clearPvc: THREE.BufferGeometry;
  mirrorGlass: THREE.BufferGeometry;
}

let cachedSzGeos: SafetyZoneGeos | null = null;

function pushBin(
  target: GeometryPart[],
  darkSteel: GeometryPart[],
  whiteTrim: GeometryPart[],
  cx: number,
  cz: number
) {
  // Tapered rectangular pedal waste bin facing South (+Z) with hinged dome lid,
  // black foot pedal, white top sorting sticker & front black "KEEP CLEAN" label (Photo!)
  target.push(
    { geo: getRoundedBox(0.46, 0.58, 0.42, 0.03, 2), pos: [cx, 0.31, cz] },
    { geo: getRoundedBox(0.5, 0.14, 0.46, 0.035, 2), pos: [cx, 0.66, cz] }
  );
  darkSteel.push(
    // Foot pedal on front (+Z) face & rear hinge on (-Z) face
    { geo: getRoundedBox(0.16, 0.05, 0.14, 0.01, 1), pos: [cx, 0.06, cz + 0.22] },
    { geo: getRoundedBox(0.36, 0.07, 0.06, 0.01, 1), pos: [cx, 0.62, cz - 0.22] },
    // Front black "KEEP CLEAN" waste icon sticker on +Z face
    { geo: getRoundedBox(0.14, 0.17, 0.01, 0.002, 1), pos: [cx, 0.43, cz + 0.214] }
  );
  // White instruction label sticker centered on top lid
  whiteTrim.push(
    { geo: getRoundedBox(0.28, 0.012, 0.26, 0.002, 1), pos: [cx, 0.735, cz] },
    { geo: getRoundedBox(0.09, 0.025, 0.012, 0.001, 1), pos: [cx, 0.49, cz + 0.218] }
  );
}

function getSafetyZoneGeos(): SafetyZoneGeos {
  if (cachedSzGeos) return cachedSzGeos;

  const forestGreen: GeometryPart[] = [];
  const royalBlue: GeometryPart[] = [];
  const whiteTrim: GeometryPart[] = [];
  const silverPipe: GeometryPart[] = [];
  const darkSteel: GeometryPart[] = [];
  const yellowAccent: GeometryPart[] = [];
  const greenTrack: GeometryPart[] = [];
  const whiteFloorLines: GeometryPart[] = [];
  const redParts: GeometryPart[] = [];
  const clearPvc: GeometryPart[] = [];
  const mirrorGlass: GeometryPart[] = [];

  // 1. FLOOR MARKINGS: Yellow West edge + Connected White-Framed Emerald-Green Epoxy Walkways,
  //    3 Individual Bin Bays, Bold Red Danger Zones & 2 Crisp Zebra Crossings (exact match to Photo!)
  yellowAccent.push({
    geo: getRoundedBox(0.12, 0.022, SZ_D, 0.005, 1),
    pos: [SZ_MIN_X + 0.06, 0.013, SZ_CZ],
  });

  // Helper to push crisp 6.5 cm white 5S floor border lines
  const pushWhiteLine = (x1: number, z1: number, x2: number, z2: number, y = 0.0185, t = 0.065) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const cx = (x1 + x2) / 2;
    const cz = (z1 + z2) / 2;
    if (Math.abs(dx) >= Math.abs(dz)) {
      whiteFloorLines.push({ geo: getRoundedBox(len + t, 0.014, t, 0.002, 1), pos: [cx, y, cz] });
    } else {
      whiteFloorLines.push({ geo: getRoundedBox(t, 0.014, len + t, 0.002, 1), pos: [cx, y, cz] });
    }
  };

  // Connected Emerald-Green Glossy Safety Walkways (y = 0.015):
  // ONLY the GREEN walkway (Z: -10.45 .. -9.23) aligns with the Simulator 5R "IN" doorway (Z: -10.45 .. -9.23);
  // the cobalt-blue non-walkway strip sits cleanly SOUTH of the doorway (Z: -9.23 .. -8.62) against the solid blue wall!
  greenTrack.push(
    // A. West Archway entry corridor straight North to Zebra Crossing #1 (X: 2.38 .. 3.80, Z: -10.45 .. -4.95)
    { geo: getRoundedBox(1.42, 0.018, 5.5, 0.003, 1), pos: [3.09, 0.015, -7.7] },
    // B. Full-width North entry corridor (Z: -10.45 .. -9.23, 1.22 m wide) running DEAD-STRAIGHT from Zebra #1
    //    -> Practice Stairs -> entire Simulator 5R "IN" doorway (zero blue in front of the door!)
    { geo: getRoundedBox(6.56, 0.018, 1.22, 0.003, 1), pos: [7.08, 0.015, -9.84] },
    // C. Complete Emerald-Green Loop surrounding ALL 4 sides of the 3 waste bins (Z: -8.62 .. -5.18,
    //    leaving the crisp cobalt-blue strip Z: -9.23 .. -8.62 strictly South of the IN doorway!):
    //    - West leg of bin loop (X: 5.20 .. 6.24, Z: -8.62 .. -5.18)
    { geo: getRoundedBox(1.04, 0.018, 3.44, 0.003, 1), pos: [5.72, 0.015, -6.9] },
    //    - North (back) leg behind the 3 waste bins (X: 6.24 .. 8.84, Z: -8.62 .. -7.44)
    { geo: getRoundedBox(2.6, 0.018, 1.18, 0.003, 1), pos: [7.54, 0.015, -8.03] },
    //    - South (front) leg in front of the 3 waste bins (X: 6.24 .. 8.84, Z: -6.48 .. -5.18)
    { geo: getRoundedBox(2.6, 0.018, 1.3, 0.003, 1), pos: [7.54, 0.015, -5.83] },
    //    - East leg along Simulator 5R West solid wall + full-width 1.22m walkway under Simulator 5R "OUT" PVC doorway (Z: -8.62 .. -4.23)
    { geo: getRoundedBox(1.52, 0.018, 4.39, 0.003, 1), pos: [9.6, 0.015, -6.425] },
    { geo: getRoundedBox(1.36, 0.018, 1.22, 0.003, 1), pos: [11.04, 0.015, -4.84] }, // X: 10.36 .. 11.72, Z: -5.45 .. -4.23 (1.22m matching other paths!)
    // D. Center vertical crossing approach straight down to Zebra Crossing #2 (with STOP/YOSHI stencil!)
    { geo: getRoundedBox(1.48, 0.018, 1.46, 0.003, 1), pos: [8.1, 0.015, -4.45] } // X: 7.36 .. 8.84, Z: -5.18 .. -3.72
  );

  // Crisp White Perimeter Lines framing every Green-to-Blue boundary cleanly
  pushWhiteLine(2.38, -10.45, 10.36, -10.45); // North edge flush with blue partition wall & IN door North edge
  pushWhiteLine(2.38, -4.95, 3.8, -4.95); // South edge of West entry strip
  pushWhiteLine(3.8, -9.23, 3.8, -4.95); // East edge of West entry strip
  pushWhiteLine(3.8, -9.23, 10.36, -9.23); // Straight South edge of North green walkway straight to IN door South jamb!
  pushWhiteLine(5.2, -8.62, 10.36, -8.62); // North edge of green bin loop (South of the cobalt-blue strip!)
  pushWhiteLine(5.2, -8.62, 5.2, -5.18); // West outer edge of green bin loop
  pushWhiteLine(5.2, -5.18, 7.36, -5.18); // South edge of bin loop above Polybox blue island
  pushWhiteLine(7.36, -5.18, 7.36, -3.72); // West edge of center crossing approach
  pushWhiteLine(8.84, -6.48, 8.84, -3.72); // East edge of center crossing approach
  pushWhiteLine(8.84, -4.23, 11.72, -4.23); // South edge of full-width 1.22m Simulator 5R OUT green walkway
  pushWhiteLine(11.72, -5.45, 11.72, -4.23); // East end cap of Simulator 5R OUT green walkway (aligned with OUT door jamb!)
  pushWhiteLine(10.36, -8.62, 10.36, -5.45); // Along Simulator 5R West solid wall base

  // 3 Individual White-Outlined Cobalt-Blue Square Bays holding the 3 Pedal Waste Bins (Red, Yellow, Green)
  const binRowZ = -6.96;
  pushWhiteLine(6.24, -7.44, 8.8, -7.44); // North edge of bin bays
  pushWhiteLine(6.24, -6.48, 8.8, -6.48); // South edge of bin bays
  pushWhiteLine(6.24, -7.44, 6.24, -6.48); // West outer edge
  pushWhiteLine(7.1, -7.44, 7.1, -6.48); // Divider between Red & Yellow bins
  pushWhiteLine(7.94, -7.44, 7.94, -6.48); // Divider between Yellow & Green bins
  pushWhiteLine(8.8, -7.44, 8.8, -6.48); // East outer edge

  // Zebra Crossing #1 (Flush against North wall, aligned cleanly with 1.22 m green walkway & IN door!)
  whiteFloorLines.push({ geo: getRoundedBox(1.36, 0.017, 1.2, 0.003, 1), pos: [4.48, 0.017, -9.84] });
  for (let i = 0; i < 3; i++) {
    darkSteel.push({
      geo: getRoundedBox(0.22, 0.019, 1.12, 0.002, 1),
      pos: [4.08 + i * 0.4, 0.0185, -9.84],
    });
  }

  // FOREGROUND RED DANGER ZONES + CENTER WHITE-AND-BLACK ZEBRA CROSSING #2 (shifted slightly South to Z: -3.72 .. -2.12!)
  // West Glossy Red Danger Zone (X: 4.10 .. 7.36, Z: -3.72 .. -2.12)
  redParts.push({ geo: getRoundedBox(3.26, 0.016, 1.6, 0.003, 1), pos: [5.73, 0.0145, -2.92] });
  // East Glossy Red Danger Zone (X: 8.84 .. 13.45, Z: -3.72 .. -2.12)
  redParts.push({ geo: getRoundedBox(4.61, 0.016, 1.6, 0.003, 1), pos: [11.145, 0.0145, -2.92] });

  // Center White-and-Black Zebra Crossing #2 (X: 7.36 .. 8.84, Z: -3.72 .. -2.12) with 2 bold horizontal black bars!
  whiteFloorLines.push({ geo: getRoundedBox(1.48, 0.017, 1.6, 0.003, 1), pos: [8.1, 0.016, -2.92] });
  darkSteel.push(
    { geo: getRoundedBox(1.4, 0.019, 0.32, 0.002, 1), pos: [8.1, 0.0185, -3.18] },
    { geo: getRoundedBox(1.4, 0.019, 0.32, 0.002, 1), pos: [8.1, 0.0185, -2.6] }
  );

  // Crisp White Borders framing both Red Danger Zones & Zebra Crossing #2
  pushWhiteLine(4.1, -3.72, 13.45, -3.72); // North border of Red Zones + Zebra #2
  pushWhiteLine(4.1, -2.12, 13.45, -2.12); // South border of Red Zones + Zebra #2
  pushWhiteLine(4.1, -3.72, 4.1, -2.12); // West border of West Red Zone
  pushWhiteLine(7.36, -3.72, 7.36, -2.12); // Left edge of Zebra #2
  pushWhiteLine(8.84, -3.72, 8.84, -2.12); // Right edge of Zebra #2
  pushWhiteLine(13.45, -3.72, 13.45, -2.12); // East border of East Red Zone

  // 2. WEST FRONT FACADE (X = 2.18, facing West -X toward Center Green Walkway — Photo 1)
  // Left Low Wall (Z: -10.6 .. -7.5, H = 1.42 m)
  whiteTrim.push({ geo: getRoundedBox(0.16, 1.44, 3.12, 0.015, 2), pos: [2.18, 0.72, -9.05] });
  // Right Low Wall (Z: -4.4 .. -0.24, H = 1.42 m, flush to center dividing wall Z = 0)
  whiteTrim.push({ geo: getRoundedBox(0.16, 1.44, 4.18, 0.015, 2), pos: [2.18, 0.72, -2.32] });

  // Forest-Green Safety Archway Gate (Z: -7.5 .. -4.4, H = 3.16 m)
  // Left Pillar (Z = -7.25) & Right Pillar (Z = -4.65) + Top Header Beam
  forestGreen.push(
    { geo: getRoundedBox(0.32, 3.16, 0.5, 0.02, 2), pos: [2.22, 1.58, -7.25] },
    { geo: getRoundedBox(0.32, 3.16, 0.5, 0.02, 2), pos: [2.22, 1.58, -4.65] },
    { geo: getRoundedBox(0.34, 0.62, 3.16, 0.02, 2), pos: [2.22, 2.86, -5.95] }
  );
  // Crisp white aluminum edge trims framing the archway
  whiteTrim.push(
    { geo: getRoundedBox(0.36, 0.06, 3.22, 0.01, 1), pos: [2.22, 3.18, -5.95] },
    { geo: getRoundedBox(0.35, 0.05, 2.2, 0.01, 1), pos: [2.22, 2.54, -5.95] }
  );

  // 5 Angled Mini Display Stand Frames along the top ledge of the Right Low Wall
  for (let i = 0; i < 5; i++) {
    const cz = -3.92 + i * 0.8;
    royalBlue.push({
      geo: getRoundedBox(0.04, 0.44, 0.36, 0.008, 1),
      pos: [2.18, 1.66, cz],
      rot: [0, 0, -0.14],
    });
    darkSteel.push({
      geo: getRoundedBox(0.14, 0.025, 0.24, 0.005, 1),
      pos: [2.22, 1.45, cz],
    });
  }

  // 3. NORTH LOW ROYAL-BLUE PARTITION WALL (Z = -10.65, H = 1.56 m, separating Safety Zone from open North bay)
  royalBlue.push({ geo: getRoundedBox(11.66, 1.52, 0.14, 0.015, 2), pos: [8.0, 0.76, -10.65] });
  whiteTrim.push({ geo: getRoundedBox(11.72, 0.06, 0.18, 0.01, 1), pos: [8.0, 1.54, -10.65] });

  // Tall Standing APD Check Mirror ("SUDAHKAH ANDA RAPI HARI INI?") at West end of North partition wall (Photo 3)
  royalBlue.push({ geo: getRoundedBox(1.42, 2.18, 0.09, 0.015, 2), pos: [3.28, 1.24, -10.5] });
  whiteTrim.push({ geo: getRoundedBox(1.46, 0.06, 0.11, 0.01, 1), pos: [3.28, 2.34, -10.5] });
  darkSteel.push({ geo: getRoundedBox(0.62, 1.98, 0.05, 0.01, 1), pos: [3.28, 1.18, -10.45] });
  mirrorGlass.push({ geo: getRoundedBox(0.56, 1.92, 0.02, 0.005, 1), pos: [3.28, 1.18, -10.42] });

  // 4. 2-STEP HANDRAIL PRACTICE STAIRS (1.18 m wide, centered at Z = -9.84 — 100% aligned with GREEN walkway & IN door!)
  const stX = 6.35;
  const stZ = -9.84;
  const stHalfD = 0.59;
  // Ascending Step 1 (West), Top Platform (Center), Descending Step 2 (East)
  const addStairTread = (tx: number, ty: number, tw: number, td: number) => {
    whiteTrim.push({ geo: getRoundedBox(tw + 0.04, 0.055, td + 0.04, 0.01, 1), pos: [tx, ty, stZ] });
    greenTrack.push({ geo: getRoundedBox(tw - 0.02, 0.062, td - 0.02, 0.006, 1), pos: [tx, ty + 0.006, stZ] });
    yellowAccent.push({ geo: getRoundedBox(tw - 0.02, 0.066, 0.055, 0.003, 1), pos: [tx, ty + 0.008, stZ] });
    // Black-and-yellow directional arrow stickers on North & South lanes of each tread
    for (const laneZ of [-0.28, 0.28]) {
      darkSteel.push({ geo: getRoundedBox(0.14, 0.068, 0.075, 0.002, 1), pos: [tx, ty + 0.008, stZ + laneZ] });
      yellowAccent.push({ geo: getRoundedBox(0.08, 0.07, 0.024, 0.001, 1), pos: [tx, ty + 0.009, stZ + laneZ] });
    }
  };
  addStairTread(stX - 0.62, 0.25, 0.42, 1.12);
  addStairTread(stX, 0.5, 0.82, 1.12);
  addStairTread(stX + 0.62, 0.25, 0.42, 1.12);

  // Exact trapezoid handrail geometry: outer posts (stX ± 0.83, h=1.06) -> inner posts (stX ± 0.41, h=1.38)
  const outerH = 1.06;
  const innerH = 1.38;
  const dxSlope = 0.42;
  const dySlope = innerH - outerH; // 0.32
  const slopeLen = Math.hypot(dxSlope, dySlope); // 0.528
  const slopeAngle = Math.atan2(dxSlope, dySlope); // 0.9197 rad from +Y toward ±X

  const postHigh = new THREE.CylinderGeometry(0.018, 0.018, innerH, 8);
  const postLow = new THREE.CylinderGeometry(0.018, 0.018, outerH, 8);
  const railTop = new THREE.CylinderGeometry(0.018, 0.018, 0.84, 8);
  const railSlope = new THREE.CylinderGeometry(0.018, 0.018, slopeLen, 8);
  const sideRunnerLong = new THREE.CylinderGeometry(0.016, 0.016, 1.66, 8);
  const sideRunnerTop = new THREE.CylinderGeometry(0.016, 0.016, 0.82, 8);
  const crossPipe = new THREE.CylinderGeometry(0.016, 0.016, stHalfD * 2, 8);
  const jointBox = getRoundedBox(0.052, 0.052, 0.052, 0.01, 1);
  const footCap = new THREE.CylinderGeometry(0.026, 0.026, 0.032, 8);

  for (const dz of [-stHalfD, stHalfD]) {
    silverPipe.push(
      // 4 vertical handrail & structural support posts on this side
      { geo: postLow, pos: [stX - 0.83, outerH / 2, stZ + dz] },
      { geo: postHigh, pos: [stX - 0.41, innerH / 2, stZ + dz] },
      { geo: postHigh, pos: [stX + 0.41, innerH / 2, stZ + dz] },
      { geo: postLow, pos: [stX + 0.83, outerH / 2, stZ + dz] },
      // Flat top horizontal handrail over center platform + properly angled sloped rails connecting post tops
      { geo: railTop, pos: [stX, innerH, stZ + dz], rot: [0, 0, Math.PI / 2] },
      { geo: railSlope, pos: [stX - 0.62, (outerH + innerH) / 2, stZ + dz], rot: [0, 0, -slopeAngle] },
      { geo: railSlope, pos: [stX + 0.62, (outerH + innerH) / 2, stZ + dz], rot: [0, 0, slopeAngle] },
      // Under-tread longitudinal structural support pipes connecting all 4 posts cleanly
      { geo: sideRunnerLong, pos: [stX, 0.21, stZ + dz], rot: [0, 0, Math.PI / 2] },
      { geo: sideRunnerTop, pos: [stX, 0.46, stZ + dz], rot: [0, 0, Math.PI / 2] }
    );
    // Pipe-joint elbows at top corners & rubber floor caps on all 4 legs
    for (const [jx, jy] of [
      [stX - 0.83, outerH],
      [stX - 0.41, innerH],
      [stX + 0.41, innerH],
      [stX + 0.83, outerH],
    ]) {
      darkSteel.push({ geo: jointBox, pos: [jx, jy, stZ + dz] });
    }
    for (const fx of [stX - 0.83, stX - 0.41, stX + 0.41, stX + 0.83]) {
      darkSteel.push({ geo: footCap, pos: [fx, 0.018, stZ + dz] });
    }
  }
  // Transverse cross-bars connecting North & South frames underneath every step
  silverPipe.push(
    { geo: crossPipe, pos: [stX - 0.83, 0.21, stZ], rot: [Math.PI / 2, 0, 0] },
    { geo: crossPipe, pos: [stX - 0.41, 0.21, stZ], rot: [Math.PI / 2, 0, 0] },
    { geo: crossPipe, pos: [stX + 0.41, 0.21, stZ], rot: [Math.PI / 2, 0, 0] },
    { geo: crossPipe, pos: [stX + 0.83, 0.21, stZ], rot: [Math.PI / 2, 0, 0] },
    { geo: crossPipe, pos: [stX - 0.41, 0.46, stZ], rot: [Math.PI / 2, 0, 0] },
    { geo: crossPipe, pos: [stX + 0.41, 0.46, stZ], rot: [Math.PI / 2, 0, 0] }
  );

  // 5. 3 COLOR-CODED PEDAL WASTE BINS LINED WEST-TO-EAST IN INDIVIDUAL BLUE BAYS (Red, Yellow, Green — Photo!)
  pushBin(redParts, darkSteel, whiteTrim, 6.67, binRowZ);
  pushBin(yellowAccent, darkSteel, whiteTrim, 7.52, binRowZ);
  pushBin(forestGreen, darkSteel, whiteTrim, 8.37, binRowZ);

  // 6. "SIMULATOR 5R" ROYAL-BLUE ENCLOSED CUBICLE BOOTH (North-East corner, X: 10.45 .. 13.75, Z: -10.45 .. -5.45)
  const bMinX = 10.45;
  const bMaxX = 13.75;
  const bMinZ = -10.45;
  const bMaxZ = -5.45;
  const bH = 2.88;
  const bW = bMaxX - bMinX;
  const bD = bMaxZ - bMinZ;
  const bCx = (bMinX + bMaxX) / 2;
  const bCz = (bMinZ + bMaxZ) / 2;

  // Solid back, North, split South (with West PVC Exit Doorway X: 10.45 .. 11.67, 1.22m matching stair width!),
  // roof panels + West South-half front wall (with North PVC Entrance Doorway Z: -10.45 .. -9.23, 1.22m matching stair width!)
  const inDoorEndZ = -9.23; // 1.22 m wide entrance straight in line with Practice Stairs (Z: -10.52 .. -9.38)
  const inDoorW = inDoorEndZ - bMinZ; // 1.22 m
  const inDoorCz = (bMinZ + inDoorEndZ) / 2; // -9.84
  const westSolidD = bMaxZ - inDoorEndZ; // 3.78 m
  const westSolidCz = (inDoorEndZ + bMaxZ) / 2; // -7.34

  const exitDoorMaxX = 11.67; // 1.22 m wide exit matching entrance & stair width
  const southSolidW = bMaxX - exitDoorMaxX; // 2.08 m (East solid section beside 3-tier bin rack)
  const exitDoorW = exitDoorMaxX - bMinX; // 1.22 m
  const exitDoorCx = (bMinX + exitDoorMaxX) / 2; // 11.06

  royalBlue.push(
    { geo: getRoundedBox(0.12, bH, bD, 0.01, 1), pos: [bMaxX - 0.06, bH / 2, bCz] },
    { geo: getRoundedBox(bW, bH, 0.12, 0.01, 1), pos: [bCx, bH / 2, bMinZ + 0.06] },
    // South wall split: solid East panel (X: 11.67 .. 13.75) + transom above West PVC Exit Doorway (X: 10.45 .. 11.67)
    { geo: getRoundedBox(southSolidW, bH, 0.12, 0.01, 1), pos: [exitDoorMaxX + southSolidW / 2, bH / 2, bMaxZ - 0.06] },
    { geo: getRoundedBox(exitDoorW, 0.48, 0.12, 0.01, 1), pos: [exitDoorCx, bH - 0.24, bMaxZ - 0.06] },
    { geo: getRoundedBox(bW, 0.12, bD, 0.01, 1), pos: [bCx, bH - 0.06, bCz] },
    // West front wall: solid South panel (Z: -9.23 .. -5.45) + transom above North PVC Entrance Doorway (Z: -10.45 .. -9.23)
    { geo: getRoundedBox(0.12, bH, westSolidD, 0.01, 1), pos: [bMinX, bH / 2, westSolidCz] },
    { geo: getRoundedBox(0.12, 0.48, inDoorW, 0.01, 1), pos: [bMinX, bH - 0.24, inDoorCz] }
  );
  // Cream-white corner frame posts around Simulator 5R booth & both compact stair-width PVC doorways
  whiteTrim.push(
    { geo: getRoundedBox(0.16, bH + 0.04, 0.16, 0.01, 1), pos: [bMinX, bH / 2, bMinZ] },
    { geo: getRoundedBox(0.16, bH + 0.04, 0.16, 0.01, 1), pos: [bMinX, bH / 2, bMaxZ] },
    { geo: getRoundedBox(0.16, bH + 0.04, 0.14, 0.01, 1), pos: [bMinX, bH / 2, inDoorEndZ] },
    { geo: getRoundedBox(0.14, bH + 0.04, 0.16, 0.01, 1), pos: [exitDoorMaxX, bH / 2, bMaxZ] },
    { geo: getRoundedBox(0.16, 0.08, bD + 0.04, 0.01, 1), pos: [bMinX, bH + 0.02, bCz] },
    { geo: getRoundedBox(bW + 0.04, 0.08, 0.16, 0.01, 1), pos: [bCx, bH + 0.02, bMaxZ] }
  );

  // Translucent PVC Strip Curtain hanging in Simulator 5R West Entrance doorway (4 overlapping strips, 1.22m wide!)
  for (let s = 0; s < 4; s++) {
    clearPvc.push({
      geo: getRoundedBox(0.015, 2.34, 0.3, 0.003, 1),
      pos: [bMinX + (s % 2 === 0 ? -0.012 : 0.012), 1.2, bMinZ + 0.21 + s * 0.27],
    });
  }
  // Translucent PVC Strip Curtain hanging in Simulator 5R South Exit doorway (4 overlapping strips, 1.22m wide!)
  for (let s = 0; s < 4; s++) {
    clearPvc.push({
      geo: getRoundedBox(0.3, 2.34, 0.015, 0.003, 1),
      pos: [bMinX + 0.21 + s * 0.27, 1.2, bMaxZ - 0.06 + (s % 2 === 0 ? -0.012 : 0.012)],
    });
  }

  // 3D White "KOTAK P3K" (First Aid Cabinet) mounted on Simulator 5R front wall (Z = -6.18, Y = 1.84)
  whiteTrim.push({ geo: getRoundedBox(0.18, 0.56, 0.44, 0.015, 2), pos: [bMinX - 0.12, 1.84, -6.18] });
  clearPvc.push({ geo: getRoundedBox(0.02, 0.42, 0.32, 0.004, 1), pos: [bMinX - 0.21, 1.84, -6.18] });
  forestGreen.push(
    { geo: getRoundedBox(0.03, 0.22, 0.07, 0.004, 1), pos: [bMinX - 0.22, 1.84, -6.18] },
    { geo: getRoundedBox(0.03, 0.07, 0.22, 0.004, 1), pos: [bMinX - 0.22, 1.84, -6.18] }
  );

  // 6B. SIMULATOR 5R INTERIOR: NORTH-EAST CORNER SILVER-PIPE PC WORKSTATION FACING WEST (-X) TOWARD PVC DOORWAY (Photo!)
  const pcWallX = bMaxX - 0.14; // 13.61 (inner East blue wall face)
  const pcWallZ = bMinZ + 0.14; // -10.31 (inner North blue wall face)
  const shelfY = 1.04;
  const shelfMinX = 13.1;
  const shelfMaxX = pcWallX; // 0.51 m deep
  const shelfMinZ = pcWallZ;
  const shelfMaxZ = -9.56; // 0.75 m wide
  const shelfCx = (shelfMinX + shelfMaxX) / 2; // 13.355
  const shelfCz = (shelfMinZ + shelfMaxZ) / 2; // -9.935
  const shelfW = shelfMaxX - shelfMinX;
  const shelfD = shelfMaxZ - shelfMinZ;

  // Interior silver aluminum pipe wall framing rails + vertical corner posts inside Simulator 5R
  silverPipe.push(
    // Vertical corner pipe & front-South desk support leg + mid-wall East vertical post
    { geo: new THREE.CylinderGeometry(0.016, 0.016, 2.65, 8), pos: [pcWallX - 0.02, 1.34, pcWallZ + 0.02] },
    { geo: new THREE.CylinderGeometry(0.016, 0.016, shelfY, 8), pos: [shelfMinX + 0.03, shelfY / 2, shelfMaxZ - 0.03] },
    { geo: new THREE.CylinderGeometry(0.016, 0.016, shelfY, 8), pos: [pcWallX - 0.02, shelfY / 2, shelfMaxZ - 0.03] },
    // Angled diagonal knee-brace under South-West corner of PC shelf (Photo!)
    {
      geo: new THREE.CylinderGeometry(0.014, 0.014, 0.28, 8),
      pos: [shelfMinX + 0.06, shelfY - 0.12, shelfMaxZ - 0.03],
      rot: [0, 0, -0.52],
    },
    // Horizontal silver pipe rails along East inner wall (bottom, desk level & upper rail)
    { geo: new THREE.CylinderGeometry(0.015, 0.015, bD - 0.34, 8), pos: [pcWallX - 0.02, 0.08, bCz], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.015, 0.015, bD - 0.34, 8), pos: [pcWallX - 0.02, shelfY, bCz], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.015, 0.015, bD - 0.34, 8), pos: [pcWallX - 0.02, 1.66, bCz], rot: [Math.PI / 2, 0, 0] },
    // Horizontal silver pipe rails along North inner wall (bottom, mid, desk level & upper rail)
    { geo: new THREE.CylinderGeometry(0.015, 0.015, bW - 0.34, 8), pos: [bCx, 0.08, pcWallZ + 0.02], rot: [0, 0, Math.PI / 2] },
    { geo: new THREE.CylinderGeometry(0.015, 0.015, bW - 0.34, 8), pos: [bCx, 0.56, pcWallZ + 0.02], rot: [0, 0, Math.PI / 2] },
    { geo: new THREE.CylinderGeometry(0.015, 0.015, bW - 0.34, 8), pos: [bCx, shelfY, pcWallZ + 0.02], rot: [0, 0, Math.PI / 2] },
    { geo: new THREE.CylinderGeometry(0.015, 0.015, bW - 0.34, 8), pos: [bCx, 1.66, pcWallZ + 0.02], rot: [0, 0, Math.PI / 2] },
    // Perimeter edge pipes framing the PC shelf tabletop
    { geo: new THREE.CylinderGeometry(0.015, 0.015, shelfD, 8), pos: [shelfMinX + 0.02, shelfY, shelfCz], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.015, 0.015, shelfW, 8), pos: [shelfCx, shelfY, shelfMaxZ - 0.02], rot: [0, 0, Math.PI / 2] }
  );
  // Signature cream/white pipe mounting clamps at joints (Photo!)
  for (const [cx, cy, cz] of [
    [pcWallX - 0.02, 1.66, pcWallZ + 0.04],
    [pcWallX - 0.02, 1.66, -9.58],
    [pcWallX - 0.02, 1.18, pcWallZ + 0.04],
    [shelfMinX + 0.03, 0.58, shelfMaxZ - 0.03],
    [shelfMinX + 0.02, shelfY, shelfCz],
    [pcWallX - 0.02, 0.09, -9.85],
  ] as const) {
    whiteTrim.push({ geo: getRoundedBox(0.055, 0.065, 0.065, 0.008, 1), pos: [cx, cy, cz] });
  }

  // Grey metallic laminated PC shelf tabletop
  darkSteel.push({ geo: getRoundedBox(shelfW - 0.03, 0.026, shelfD - 0.03, 0.008, 1), pos: [shelfCx, shelfY + 0.012, shelfCz] });

  // Black LG Flatron Widescreen LCD Monitor facing West (-X) straight toward the PVC curtain entrance!
  const monX = 13.48;
  const monZ = -9.96;
  darkSteel.push(
    // Monitor oval pedestal base & vertical stand neck
    { geo: new THREE.CylinderGeometry(0.095, 0.105, 0.022, 14), pos: [monX - 0.01, shelfY + 0.032, monZ] },
    { geo: getRoundedBox(0.045, 0.1, 0.065, 0.008, 1), pos: [monX + 0.01, shelfY + 0.085, monZ] },
    // Widescreen black LCD monitor bezel & rear housing
    { geo: getRoundedBox(0.042, 0.34, 0.54, 0.012, 2), pos: [monX, shelfY + 0.295, monZ] },
    // Full-size black keyboard & black optical mouse resting in front of monitor
    { geo: getRoundedBox(0.145, 0.022, 0.44, 0.006, 1), pos: [13.24, shelfY + 0.036, -9.99], rot: [0, 0, -0.06] },
    { geo: getRoundedBox(0.095, 0.032, 0.062, 0.018, 2), pos: [13.26, shelfY + 0.038, -9.69] }
  );
  // Subtle white bezel corner sticker on monitor (Photo!)
  whiteTrim.push({ geo: getRoundedBox(0.008, 0.08, 0.016, 0.002, 1), pos: [monX - 0.022, shelfY + 0.36, monZ + 0.255] });

  // Black Desktop PC Tower (Simbadda / SIM-X style) standing on cobalt-blue floor directly under shelf (Photo!)
  const pcX = 13.38;
  const pcZ = -10.08;
  darkSteel.push(
    { geo: getRoundedBox(0.42, 0.44, 0.19, 0.012, 2), pos: [pcX, 0.23, pcZ] },
    // Front DVD-ROM drive bezel detail facing West (-X)
    { geo: getRoundedBox(0.018, 0.055, 0.15, 0.003, 1), pos: [pcX - 0.212, 0.35, pcZ] }
  );
  // Signature thin red accent bar near bottom of PC tower front & small white asset sticker at top (Photo!)
  redParts.push({ geo: getRoundedBox(0.014, 0.016, 0.16, 0.002, 1), pos: [pcX - 0.214, 0.11, pcZ] });
  whiteTrim.push({ geo: getRoundedBox(0.012, 0.024, 0.045, 0.002, 1), pos: [pcX - 0.214, 0.41, pcZ + 0.01] });

  // Crisp yellow 5S floor tape stripe running right beside the PC tower along the cobalt-blue floor (Photo!)
  yellowAccent.push({ geo: getRoundedBox(2.96, 0.018, 0.075, 0.003, 1), pos: [12.12, 0.014, -9.82] });

  // 6C. SIMULATOR 5R INTERIOR (SOUTH-EAST CORNER, SPACED FROM PC DESK):
  //     3-TIER SILVER-PIPE PARTS BIN RACK + TILTED BLACK TOOL SHADOW BOARD + CHECKLIST (Photo!)
  const rkMinX = 13.15;
  const rkMaxX = pcWallX; // 13.61 (0.46 m deep)
  const rkMinZ = -7.24;
  const rkMaxZ = bMaxZ - 0.14; // -5.59 (1.65 m wide, flush into South-East corner!)
  const rkCx = (rkMinX + rkMaxX) / 2; // 13.38
  const rkCz = (rkMinZ + rkMaxZ) / 2; // -6.415
  const rkW = rkMaxX - rkMinX;
  const rkD = rkMaxZ - rkMinZ;

  // Vertical silver pipe rack posts + South wall interior pipe rails & mid-post
  silverPipe.push(
    { geo: new THREE.CylinderGeometry(0.016, 0.016, 1.66, 8), pos: [rkMinX + 0.02, 0.83, rkMinZ + 0.02] },
    { geo: new THREE.CylinderGeometry(0.016, 0.016, 1.66, 8), pos: [pcWallX - 0.02, 0.83, rkMinZ + 0.02] },
    { geo: new THREE.CylinderGeometry(0.016, 0.016, 2.65, 8), pos: [pcWallX - 0.02, 1.34, rkMaxZ - 0.02] },
    { geo: new THREE.CylinderGeometry(0.016, 0.016, 1.04, 8), pos: [rkMinX + 0.02, 0.52, rkMaxZ - 0.02] },
    // Interior South wall horizontal silver pipe rails (strictly on solid East panel X: 11.72 .. 13.60, keeping Exit Doorway clear!)
    { geo: new THREE.CylinderGeometry(0.015, 0.015, 1.88, 8), pos: [12.66, 0.08, rkMaxZ - 0.02], rot: [0, 0, Math.PI / 2] },
    { geo: new THREE.CylinderGeometry(0.015, 0.015, 1.88, 8), pos: [12.66, shelfY, rkMaxZ - 0.02], rot: [0, 0, Math.PI / 2] },
    { geo: new THREE.CylinderGeometry(0.015, 0.015, 1.88, 8), pos: [12.66, 1.66, rkMaxZ - 0.02], rot: [0, 0, Math.PI / 2] },
    { geo: new THREE.CylinderGeometry(0.015, 0.015, 0.96, 8), pos: [12.35, 0.56, rkMaxZ - 0.02] }
  );

  // 3 Shelf Decks (Top Work Shelf y = 1.04, Middle Small-Bins Shelf y = 0.68, Lower Large-Bins Shelf y = 0.34)
  for (const sy of [0.34, 0.68, shelfY]) {
    silverPipe.push(
      { geo: new THREE.CylinderGeometry(0.015, 0.015, rkD, 8), pos: [rkMinX + 0.02, sy, rkCz], rot: [Math.PI / 2, 0, 0] },
      { geo: new THREE.CylinderGeometry(0.015, 0.015, rkW, 8), pos: [rkCx, sy, rkMinZ + 0.02], rot: [0, 0, Math.PI / 2] },
      { geo: new THREE.CylinderGeometry(0.015, 0.015, rkW, 8), pos: [rkCx, sy, rkMaxZ - 0.02], rot: [0, 0, Math.PI / 2] }
    );
    darkSteel.push({
      geo: getRoundedBox(rkW - 0.04, 0.024, rkD - 0.04, 0.006, 1),
      pos: [rkCx, sy + 0.01, rkCz],
    });
  }

  // Cream/white pipe joint clamps along the rack & South wall (Photo!)
  for (const [cx, cy, cz] of [
    [pcWallX - 0.02, 2.38, rkMaxZ - 0.02],
    [pcWallX - 0.02, 2.02, rkMaxZ - 0.02],
    [12.35, 0.56, rkMaxZ - 0.02],
    [12.6, 1.66, rkMaxZ - 0.02],
    [13.42, shelfY + 0.04, -6.58],
  ] as const) {
    whiteTrim.push({ geo: getRoundedBox(0.055, 0.065, 0.065, 0.008, 1), pos: [cx, cy, cz] });
  }

  // Top Shelf Left/North: White 5R Checklist Paper Sheet + Black/Blue Marker Pen (Photo!)
  whiteTrim.push({ geo: getRoundedBox(0.28, 0.008, 0.38, 0.002, 1), pos: [13.34, shelfY + 0.028, -6.88] });
  darkSteel.push({ geo: getRoundedBox(0.18, 0.02, 0.05, 0.005, 1), pos: [13.36, shelfY + 0.036, -6.62] });

  // Under-rail slim white LED light strip + small black power plug under y=1.66 rail (Photo top-left!)
  whiteTrim.push({ geo: getRoundedBox(0.035, 0.025, 0.34, 0.004, 1), pos: [pcWallX - 0.04, 1.6, -6.92] });
  darkSteel.push({ geo: getRoundedBox(0.055, 0.085, 0.045, 0.008, 1), pos: [pcWallX - 0.06, 1.52, -6.72], rot: [0.22, 0, 0] });

  // Top Shelf Right/South: TILTED BLACK FOAM TOOL SHADOW BOARD ON SILVER PIPE FRAME (Photo!)
  const sbX = 13.4;
  const sbY = 1.36;
  const sbZ = -6.0;
  const sbTilt = 0.2; // leaning slightly back against East wall, facing West (-X)
  // Pipe support frame holding the tilted shadow board
  silverPipe.push(
    { geo: new THREE.CylinderGeometry(0.016, 0.016, 0.66, 8), pos: [sbX - 0.02, sbY, sbZ - 0.35], rot: [0, 0, sbTilt] },
    { geo: new THREE.CylinderGeometry(0.016, 0.016, 0.66, 8), pos: [sbX - 0.02, sbY, sbZ + 0.35], rot: [0, 0, sbTilt] },
    { geo: new THREE.CylinderGeometry(0.015, 0.015, 0.72, 8), pos: [sbX - 0.08, 1.67, sbZ], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.015, 0.015, 0.72, 8), pos: [sbX + 0.05, 1.06, sbZ], rot: [Math.PI / 2, 0, 0] }
  );
  // Black matte foam shadow board panel
  darkSteel.push({
    geo: getRoundedBox(0.045, 0.64, 0.66, 0.01, 1),
    pos: [sbX, sbY, sbZ],
    rot: [0, 0, sbTilt],
  });
  // 5 Stepped Chrome Open-End Wrenches (diagonal row on left/North side of shadow board) + Yellow Size Tags!
  for (let w = 0; w < 5; w++) {
    const wy = 1.54 - w * 0.068;
    const wz = -6.18 + w * 0.052;
    const wLen = 0.21 - w * 0.018;
    const wx = sbX - 0.028 - (wy - sbY) * Math.sin(sbTilt);
    silverPipe.push({
      geo: getRoundedBox(0.012, 0.022, wLen, 0.004, 1),
      pos: [wx, wy, wz],
      rot: [0.68, 0, sbTilt],
    });
    yellowAccent.push({
      geo: getRoundedBox(0.006, 0.016, 0.052, 0.001, 1),
      pos: [wx + 0.003, wy + 0.036, wz - 0.025],
      rot: [0.68, 0, sbTilt],
    });
  }
  // 2 Long Vertical Chrome Ring Wrenches hanging on right/South side of shadow board (Photo!)
  for (const dz of [0.16, 0.23]) {
    silverPipe.push({
      geo: getRoundedBox(0.012, 0.34, 0.024, 0.004, 1),
      pos: [sbX - 0.034, sbY + 0.05, sbZ + dz],
      rot: [0, 0, sbTilt],
    });
  }
  // 1 Horizontal Screwdriver clipped along the bottom of the shadow board (Photo!)
  silverPipe.push({
    geo: new THREE.CylinderGeometry(0.008, 0.008, 0.22, 6),
    pos: [sbX + 0.022, 1.11, sbZ + 0.06],
    rot: [Math.PI / 2, 0, 0],
  });
  redParts.push({
    geo: new THREE.CylinderGeometry(0.016, 0.014, 0.09, 8),
    pos: [sbX + 0.022, 1.11, sbZ + 0.2],
    rot: [Math.PI / 2, 0, 0],
  });
  whiteTrim.push({
    geo: getRoundedBox(0.035, 0.06, 0.04, 0.005, 1),
    pos: [sbX + 0.02, 1.12, sbZ + 0.12],
  });

  // MIDDLE SHELF (y = 0.68): 6 Royal-Blue Open-Front Small Parts Bins + White Front Label Tags (Photo!)
  for (let i = 0; i < 6; i++) {
    const bz = -7.08 + i * 0.265;
    royalBlue.push(
      { geo: getRoundedBox(0.32, 0.14, 0.22, 0.01, 1), pos: [13.38, 0.77, bz] },
      { geo: getRoundedBox(0.04, 0.08, 0.22, 0.006, 1), pos: [13.21, 0.74, bz] }
    );
    // White front label tag ("Flange Nut", "Hex Nut", etc.) + tiny metallic nuts inside
    whiteTrim.push({ geo: getRoundedBox(0.008, 0.038, 0.11, 0.002, 1), pos: [13.188, 0.735, bz] });
    silverPipe.push({ geo: getRoundedBox(0.14, 0.03, 0.14, 0.005, 1), pos: [13.32, 0.74, bz] });
  }

  // LOWER SHELF (y = 0.34): 4 Larger Royal-Blue / Forest-Green-Lip Parts Bins + Pipe Fittings Inside (Photo!)
  for (let i = 0; i < 4; i++) {
    const bz = -6.98 + i * 0.38;
    royalBlue.push({ geo: getRoundedBox(0.36, 0.18, 0.31, 0.012, 1), pos: [13.38, 0.45, bz] });
    forestGreen.push({ geo: getRoundedBox(0.04, 0.09, 0.31, 0.006, 1), pos: [13.19, 0.405, bz] });
    whiteTrim.push({ geo: getRoundedBox(0.008, 0.042, 0.14, 0.002, 1), pos: [13.168, 0.405, bz] });
    // Metallic pipe elbow fittings resting inside the first bin
    if (i === 0) {
      silverPipe.push(
        { geo: new THREE.CylinderGeometry(0.022, 0.022, 0.12, 8), pos: [13.28, 0.43, bz - 0.04], rot: [0, 0, Math.PI / 2] },
        { geo: new THREE.CylinderGeometry(0.022, 0.022, 0.1, 8), pos: [13.32, 0.44, bz + 0.04], rot: [Math.PI / 2, 0, 0] }
      );
    }
  }

  // 7. (PPE Safety Mannequin rendered as a dedicated detailed angled group at [3.55, 0, -0.76], close beside the Heading simulator table)

  // 8. (Distracted-Walking Standee rendered as a dedicated angled diagonal group at [4.55, 0, -2.65])

  // 9. STACK OF 3 BLUE PT.SHTS POLYBOXES WITH WHITE LID ON PIPE DOLLY (sitting cleanly on blue island left of Zebra #2 — Photo!)
  const bx = 6.32;
  const bz = -4.68;
  silverPipe.push(
    { geo: getRoundedBox(0.68, 0.035, 0.54, 0.008, 1), pos: [bx, 0.14, bz] },
    { geo: new THREE.CylinderGeometry(0.018, 0.018, 0.52, 8), pos: [bx - 0.34, 0.38, bz - 0.25] },
    { geo: new THREE.CylinderGeometry(0.018, 0.018, 0.52, 8), pos: [bx - 0.34, 0.38, bz + 0.25] },
    { geo: new THREE.CylinderGeometry(0.018, 0.018, 0.52, 8), pos: [bx + 0.34, 0.38, bz - 0.25] },
    { geo: new THREE.CylinderGeometry(0.018, 0.018, 0.52, 8), pos: [bx + 0.34, 0.38, bz + 0.25] }
  );
  for (let s = 0; s < 3; s++) {
    royalBlue.push({
      geo: getRoundedBox(0.62, 0.22, 0.48, 0.015, 2),
      pos: [bx, 0.27 + s * 0.23, bz],
    });
  }
  whiteTrim.push({ geo: getRoundedBox(0.64, 0.04, 0.5, 0.012, 2), pos: [bx, 0.86, bz] });

  // Slanted Pedestal Sign Stand directly in front of Polybox Stack ("Tumpukan Box Maksimal 4")
  silverPipe.push({ geo: new THREE.CylinderGeometry(0.02, 0.02, 0.96, 8), pos: [6.32, 0.48, -4.3] });
  royalBlue.push({
    geo: getRoundedBox(0.56, 0.03, 0.38, 0.008, 1),
    pos: [6.32, 0.98, -4.3],
    rot: [0.58, 0, 0],
  });

  // 10. "MACHINE HEADING" SAFETY SIMULATOR BENCH (grouped closely beside PPE Mannequin — Photo 4)
  const hx = 5.65;
  const hz = -1.02;
  royalBlue.push({ geo: getRoundedBox(2.08, 0.86, 0.88, 0.02, 2), pos: [hx, 0.44, hz] });
  silverPipe.push({ geo: getRoundedBox(2.12, 0.05, 0.92, 0.01, 1), pos: [hx, 0.89, hz] });
  // Mini green heading press simulator + 3-tier red/yellow/green signal tower lamp + control box
  forestGreen.push({ geo: getRoundedBox(0.66, 0.38, 0.46, 0.02, 2), pos: [hx - 0.52, 1.1, hz] });
  whiteTrim.push({ geo: getRoundedBox(0.32, 0.28, 0.26, 0.015, 2), pos: [hx + 0.05, 1.05, hz - 0.12] });
  silverPipe.push({ geo: new THREE.CylinderGeometry(0.014, 0.014, 0.42, 8), pos: [hx - 0.32, 1.48, hz - 0.08] });
  redParts.push({ geo: new THREE.CylinderGeometry(0.036, 0.036, 0.09, 10), pos: [hx - 0.32, 1.76, hz - 0.08] });
  yellowAccent.push({ geo: new THREE.CylinderGeometry(0.036, 0.036, 0.09, 10), pos: [hx - 0.32, 1.67, hz - 0.08] });
  forestGreen.push({ geo: new THREE.CylinderGeometry(0.036, 0.036, 0.09, 10), pos: [hx - 0.32, 1.58, hz - 0.08] });
  // Two raised blue-framed SOP boards behind the Heading simulator bench
  for (const dx of [-0.52, 0.38]) {
    silverPipe.push({ geo: new THREE.CylinderGeometry(0.016, 0.016, 0.95, 8), pos: [hx + dx, 1.38, hz + 0.36] });
    royalBlue.push({ geo: getRoundedBox(0.68, 0.78, 0.04, 0.012, 1), pos: [hx + dx, 1.78, hz + 0.36] });
    whiteTrim.push({ geo: getRoundedBox(0.6, 0.68, 0.048, 0.008, 1), pos: [hx + dx, 1.78, hz + 0.36] });
  }

  // 11. DROP-CAGE, CHUTE SIMULATOR, ELECTRICAL PANEL & SAFETY TV (grouped right beside Heading Table — Photo 4)
  darkSteel.push(
    // Black rubber anti-fatigue mat under impact/chute simulators
    { geo: getRoundedBox(3.15, 0.026, 2.05, 0.01, 1), pos: [8.85, 0.022, -1.32] },
    // Steel Drop-Impact Cage Box
    { geo: getRoundedBox(0.88, 0.56, 0.74, 0.02, 1), pos: [8.05, 0.3, -1.48] },
    // Wall-mounted Safety TV Monitor on South dividing wall
    { geo: getRoundedBox(1.14, 0.68, 0.07, 0.02, 2), pos: [9.35, 2.04, -0.34] }
  );
  // Inclined Gravity Roller Chute Simulator beside Drop Cage
  silverPipe.push(
    { geo: new THREE.CylinderGeometry(0.018, 0.018, 1.15, 8), pos: [9.05, 0.58, -1.1] },
    { geo: new THREE.CylinderGeometry(0.018, 0.018, 1.15, 8), pos: [9.05, 0.58, -1.66] },
    { geo: new THREE.CylinderGeometry(0.018, 0.018, 0.92, 8), pos: [10.05, 0.46, -1.1] },
    { geo: new THREE.CylinderGeometry(0.018, 0.018, 0.92, 8), pos: [10.05, 0.46, -1.66] },
    { geo: getRoundedBox(1.18, 0.07, 0.62, 0.01, 1), pos: [9.55, 1.02, -1.38], rot: [0, 0, -0.22] }
  );
  yellowAccent.push({
    geo: getRoundedBox(1.12, 0.04, 0.44, 0.005, 1),
    pos: [9.55, 1.06, -1.38],
    rot: [0, 0, -0.22],
  });
  // Grey Wall Electrical Panel ("PANEL LISTRIK") + Yellow High-Voltage Warning Triangle
  silverPipe.push({ geo: getRoundedBox(0.56, 0.64, 0.24, 0.015, 2), pos: [7.35, 1.98, -0.38] });
  yellowAccent.push({ geo: getRoundedBox(0.22, 0.2, 0.02, 0.004, 1), pos: [7.35, 1.98, -0.51] });

  cachedSzGeos = {
    forestGreen: mergeTransformedGeometries(forestGreen),
    royalBlue: mergeTransformedGeometries(royalBlue),
    whiteTrim: mergeTransformedGeometries(whiteTrim),
    silverPipe: mergeTransformedGeometries(silverPipe),
    darkSteel: mergeTransformedGeometries(darkSteel),
    yellowAccent: mergeTransformedGeometries(yellowAccent),
    greenTrack: mergeTransformedGeometries(greenTrack),
    whiteFloorLines: mergeTransformedGeometries(whiteFloorLines),
    redParts: mergeTransformedGeometries(redParts),
    clearPvc: mergeTransformedGeometries(clearPvc),
    mirrorGlass: mergeTransformedGeometries(mirrorGlass),
  };

  return cachedSzGeos;
}

/**
 * SAFETY DOJO / SAFETY ZONE occupying the South portion of the Right wing of Ruang Tes & Kelas:
 * - Forest-green "KESELAMATAN KERJA ADALAH YANG UTAMA" entrance archway with glowing red safety beacon
 * - Low front safety walls ("STOP & THINK", "Utamakan Safety", "5R", "5S" + 5 mini display cards)
 * - Interior cobalt-blue epoxy floor with emerald-green white-bordered walking loops & 2 Zebra Crossings
 * - 2-Step Handrail Practice Stairs, 3 Color-Coded Pedal Waste Bins (Red/Yellow/Green),
 *   APD Check Mirror ("SUDAHKAH ANDA RAPI HARI INI?"), Royal-Blue "SIMULATOR 5R" Booth with PVC Curtain
 *   & "KOTAK P3K", PPE Safety Mannequin, Distracted-Walking Standee, Polybox Stack & Heading Safety Simulators
 */
export const TrainingSafetyZone = memo(function TrainingSafetyZone() {
  const geos = useMemo(() => getSafetyZoneGeos(), []);
  const beaconRef = useRef<THREE.MeshStandardMaterial>(null);

  const tex = useMemo(
    () => ({
      archHeader: getTcSafetyArchHeaderTexture(),
      pillarLeft: getTcSafetyPillarTexture('left'),
      pillarRight: getTcSafetyPillarTexture('right'),
      frontLeft: getTcSafetyFrontLeftWallTexture(),
      frontRight: getTcSafetyFrontRightWallTexture(),
      miniCards: [0, 1, 2, 3, 4].map((i) => getTcSafetyMiniCardTexture(i)),
      apdLeft: getTcSafetyApdStripTexture('left'),
      apdRight: getTcSafetyApdStripTexture('right'),
      apdTitle: getTcBasicSkillSignTexture('SUDAHKAH ANDA RAPI HARI INI?'),
      budaya5r: getTcSafetyPosterTexture('budaya5r'),
      handrail: getTcSafetyPosterTexture('handrail'),
      wheel5s: getTcSafetyPosterTexture('wheel5s'),
      apdCommit: getTcSafetyPosterTexture('apdCommit'),
      abnormal: getTcSafetyPosterTexture('abnormal'),
      boxRule: getTcSafetyPosterTexture('boxRule'),
      standee: getTcSafetyDistractedStandeeTexture(),
      footprint: getTcSafetyFootprintTexture(),
      signSafetyZone: getTcBasicSkillSignTexture('SAFETY', 'ZONE'),
      signSim5r: getTcBasicSkillSignTexture('SIMULATOR 5R'),
      signP3k: getTcBasicSkillSignTexture('KOTAK P3K'),
      signIn: getTcBasicSkillSignTexture('IN'),
      signOut: getTcBasicSkillSignTexture('OUT'),
      signRapihkan: getTcSim5rRapihkanSignTexture(),
      signMatikanListrik: getTcSim5rMatikanListrikSignTexture(),
    }),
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
      forestGreen: new THREE.MeshPhysicalMaterial({
        color: 0x0c6838,
        roughness: 0.36,
        metalness: 0.06,
        clearcoat: 0.35,
      }),
      greenTrack: new THREE.MeshStandardMaterial({
        color: 0x0d7a46,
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
      clearPvc: new THREE.MeshPhysicalMaterial({
        color: 0xe0f2fe,
        roughness: 0.08,
        metalness: 0.05,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
      }),
      mirrorGlass: new THREE.MeshPhysicalMaterial({
        color: 0xcbd5e1,
        roughness: 0.05,
        metalness: 0.92,
        clearcoat: 1.0,
      }),
    }),
    []
  );

  useFrame(({ clock }) => {
    if (beaconRef.current) {
      const pulse = 0.5 + 0.5 * Math.sin(clock.getElapsedTime() * 5.2);
      beaconRef.current.emissiveIntensity = 1.4 + pulse * 2.4;
    }
  });

  return (
    <group name="training-safety-zone">
      {/* Glossy Cobalt-Blue Epoxy Base Pad for Safety Zone */}
      <mesh position={[SZ_CX, 0.012, SZ_CZ]} material={mats.blueEpoxyFloor} receiveShadow>
        <boxGeometry args={[SZ_W, 0.016, SZ_D]} />
      </mesh>

      {/* Merged Structural, Track & Equipment Geometries */}
      <mesh geometry={geos.whiteFloorLines} material={MATS.panelWhite} receiveShadow />
      <mesh geometry={geos.greenTrack} material={mats.greenTrack} receiveShadow />
      <mesh geometry={geos.yellowAccent} material={MATS.safetyYellow} castShadow receiveShadow />
      <mesh geometry={geos.forestGreen} material={mats.forestGreen} castShadow receiveShadow />
      <mesh geometry={geos.royalBlue} material={mats.royalBlue} castShadow receiveShadow />
      <mesh geometry={geos.whiteTrim} material={MATS.panelWhite} castShadow receiveShadow />
      <mesh geometry={geos.silverPipe} material={MATS.silverMetal} castShadow receiveShadow />
      <mesh geometry={geos.darkSteel} material={MATS.darkSteel} castShadow receiveShadow />
      <mesh geometry={geos.redParts} material={MATS.accentRed} castShadow />
      <mesh geometry={geos.mirrorGlass} material={mats.mirrorGlass} />
      <mesh geometry={geos.clearPvc} material={mats.clearPvc} />

      {/* INTERACTIVE FULL-HEIGHT PPE SAFETY MANNEQUIN (Click to focus & customize APD gear!) */}
      <TrainingSafetyMannequin />

      {/* ANIMATED SAFETY TRAINEE WALKING THE GREEN SAFETY COURSE & PERFORMING YOSHI POINTING */}
      <TrainingSafetyWalker />

      {/* Rotating/Pulsing Red Safety Beacon Lamp at top-right corner of green archway */}
      <mesh position={[2.12, 3.16, -4.46]}>
        <cylinderGeometry args={[0.085, 0.095, 0.16, 14]} />
        <meshStandardMaterial
          ref={beaconRef}
          color="#ef4444"
          emissive="#ef4444"
          emissiveIntensity={2.6}
          roughness={0.2}
          toneMapped={false}
        />
      </mesh>

      {/* WEST FRONT FACADE GRAPHICS (facing West -X toward Center Walkway & Basic Skill Zone) */}
      {/* Top Archway Header: "KESELAMATAN KERJA ADALAH YANG UTAMA" */}
      <mesh position={[2.045, 2.86, -5.95]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[3.1, 0.56]} />
        <meshStandardMaterial map={tex.archHeader} roughness={0.3} />
      </mesh>
      {/* Left Pillar ("BERDOA SEBELUM BEKERJA") & Right Pillar ("RAIH ZERO ACCIDENT") */}
      <mesh position={[2.055, 1.56, -7.25]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[0.46, 2.95]} />
        <meshStandardMaterial map={tex.pillarLeft} roughness={0.32} />
      </mesh>
      <mesh position={[2.055, 1.56, -4.65]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[0.46, 2.95]} />
        <meshStandardMaterial map={tex.pillarRight} roughness={0.32} />
      </mesh>
      {/* Left Low Wall Poster ("STOP & THINK" + "Utamakan Safety") */}
      <mesh position={[2.095, 0.72, -9.05]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[3.04, 1.36]} />
        <meshStandardMaterial map={tex.frontLeft} roughness={0.34} />
      </mesh>
      {/* Right Low Wall Poster ("5R" + "MARI KITA BUDAYAKAN 5S") */}
      <mesh position={[2.095, 0.72, -2.32]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[4.1, 1.36]} />
        <meshStandardMaterial map={tex.frontRight} roughness={0.34} />
      </mesh>
      {/* 5 Mini Cartoon 5S Desktop Placards perched on top of Right Low Wall */}
      {tex.miniCards.map((cardTex, i) => (
        <group key={`sz-mini-${i}`} position={[2.155, 1.66, -3.92 + i * 0.8]} rotation={[0, -Math.PI / 2, 0]}>
          <mesh rotation={[-0.14, 0, 0]}>
            <planeGeometry args={[0.32, 0.4]} />
            <meshStandardMaterial map={cardTex} roughness={0.32} />
          </mesh>
        </group>
      ))}

      {/* INTERIOR FLOOR FOOTPRINT STENCILS AT ZEBRA CROSSINGS */}
      <mesh position={[3.35, 0.027, -9.84]} rotation={[-Math.PI / 2, 0, -Math.PI / 2]}>
        <planeGeometry args={[0.84, 0.72]} />
        <meshStandardMaterial map={tex.footprint} roughness={0.35} />
      </mesh>
      <mesh position={[8.1, 0.027, -3.76]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.76, 0.68]} />
        <meshStandardMaterial map={tex.footprint} roughness={0.35} />
      </mesh>

      {/* NORTH PARTITION WALL GRAPHICS (facing South +Z inside Safety Zone) */}
      {/* Tall APD Check Mirror Side Strips & Top Header */}
      <mesh position={[2.79, 1.18, -10.445]}>
        <planeGeometry args={[0.36, 1.92]} />
        <meshStandardMaterial map={tex.apdLeft} roughness={0.32} />
      </mesh>
      <mesh position={[3.77, 1.18, -10.445]}>
        <planeGeometry args={[0.36, 1.92]} />
        <meshStandardMaterial map={tex.apdRight} roughness={0.32} />
      </mesh>
      <mesh position={[3.28, 2.24, -10.445]}>
        <planeGeometry args={[1.34, 0.16]} />
        <meshStandardMaterial map={tex.apdTitle} roughness={0.28} />
      </mesh>
      {/* Wall Posters: APD Commitment, Handrail Safety, and 5S Wheel */}
      <mesh position={[4.68, 1.02, -10.57]}>
        <planeGeometry args={[0.92, 0.68]} />
        <meshStandardMaterial map={tex.apdCommit} roughness={0.34} />
      </mesh>
      <mesh position={[6.05, 1.14, -10.57]}>
        <planeGeometry args={[0.56, 0.72]} />
        <meshStandardMaterial map={tex.handrail} roughness={0.34} />
      </mesh>
      <mesh position={[7.82, 1.14, -10.57]}>
        <planeGeometry args={[0.96, 0.68]} />
        <meshStandardMaterial map={tex.wheel5s} roughness={0.34} />
      </mesh>

      {/* "SIMULATOR 5R" BOOTH FRONT & EXIT GRAPHICS */}
      <mesh position={[10.38, 2.68, -9.84]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[0.42, 0.2]} />
        <meshStandardMaterial map={tex.signIn} roughness={0.3} />
      </mesh>
      {/* Matching "OUT" signs above South PVC Exit Doorway (both inside & outside faces) */}
      <mesh position={[11.06, 2.68, -5.58]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[0.46, 0.2]} />
        <meshStandardMaterial map={tex.signOut} roughness={0.3} />
      </mesh>
      <mesh position={[11.06, 2.68, -5.38]}>
        <planeGeometry args={[0.46, 0.2]} />
        <meshStandardMaterial map={tex.signOut} roughness={0.3} />
      </mesh>
      <mesh position={[10.38, 2.52, -7.45]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[0.88, 0.24]} />
        <meshStandardMaterial map={tex.signSim5r} roughness={0.3} />
      </mesh>
      <mesh position={[10.38, 1.68, -7.45]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[0.88, 1.18]} />
        <meshStandardMaterial map={tex.budaya5r} roughness={0.32} />
      </mesh>
      <mesh position={[10.38, 2.52, -6.18]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[0.68, 0.24]} />
        <meshStandardMaterial map={tex.signP3k} roughness={0.3} />
      </mesh>

      {/* "SIMULATOR 5R" INTERIOR WALL SIGNS ("RAPIHKAN BENDA..." & "MATIKAN LISTRIK...") & OVERHEAD LED TUBE */}
      <mesh position={[13.61, 1.98, -9.66]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[0.56, 0.4]} />
        <meshStandardMaterial map={tex.signRapihkan} roughness={0.3} />
      </mesh>
      <mesh position={[13.61, 1.96, -6.88]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[0.58, 0.42]} />
        <meshStandardMaterial map={tex.signMatikanListrik} roughness={0.3} />
      </mesh>
      {/* Slim white interior ceiling LED tube inside Simulator 5R booth */}
      <mesh position={[12.1, 2.79, -7.95]}>
        <boxGeometry args={[0.09, 0.04, 1.35]} />
        <meshStandardMaterial color="#ffffff" emissive="#eef6ff" emissiveIntensity={1.1} roughness={0.2} toneMapped={false} />
      </mesh>

      {/* SOUTH SIDE GRAPHICS: Angled Diagonal Distracted-Walking Standee, Box Stacking Plaque & Abnormal Safety Board */}
      <group name="safety-hp-standee" position={[4.55, 0, -2.65]} rotation={[0, Math.PI * 0.74, 0]}>
        {/* Base Plate & Vertical Support Pole */}
        <mesh position={[0, 0.03, 0]} material={MATS.silverMetal} castShadow receiveShadow>
          <boxGeometry args={[0.84, 0.04, 0.56]} />
        </mesh>
        <mesh position={[0, 1.04, 0]} material={MATS.silverMetal} castShadow>
          <cylinderGeometry args={[0.022, 0.022, 2.08, 8]} />
        </mesh>
        {/* Royal-Blue Rounded Standee Frame */}
        <mesh position={[0, 0.96, 0]} material={mats.royalBlue} castShadow>
          <boxGeometry args={[0.84, 1.88, 0.08]} />
        </mesh>
        {/* Front Distracted-Walking Graphic facing diagonally North-East into Safety Zone */}
        <mesh position={[0, 0.96, 0.044]}>
          <planeGeometry args={[0.78, 1.82]} />
          <meshStandardMaterial map={tex.standee} roughness={0.32} />
        </mesh>
      </group>
      <group position={[6.32, 1.005, -4.3]}>
        <mesh rotation={[-Math.PI / 2 + 0.58, 0, 0]}>
          <planeGeometry args={[0.52, 0.34]} />
          <meshStandardMaterial map={tex.boxRule} roughness={0.3} />
        </mesh>
      </group>
      <mesh position={[4.88, 0.98, -1.49]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[0.58, 0.76]} />
        <meshStandardMaterial map={tex.abnormal} roughness={0.32} />
      </mesh>

      {/* OVERHEAD HANGING BLUE ZONE SIGNBOARD "SAFETY ZONE" (suspended cleanly from 4.62m plafon) */}
      <group position={[4.8, 3.98, -9.2]}>
        <mesh position={[-0.4, 0.42, 0]} material={MATS.silverMetal}>
          <cylinderGeometry args={[0.015, 0.015, 0.46, 6]} />
        </mesh>
        <mesh position={[0.4, 0.42, 0]} material={MATS.silverMetal}>
          <cylinderGeometry args={[0.015, 0.015, 0.46, 6]} />
        </mesh>
        <mesh material={mats.royalBlue} castShadow>
          <boxGeometry args={[1.22, 0.4, 0.055]} />
        </mesh>
        <mesh position={[0, 0, 0.032]}>
          <planeGeometry args={[1.16, 0.36]} />
          <meshStandardMaterial map={tex.signSafetyZone} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0, -0.032]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[1.16, 0.36]} />
          <meshStandardMaterial map={tex.signSafetyZone} roughness={0.3} />
        </mesh>
      </group>
    </group>
  );
});
