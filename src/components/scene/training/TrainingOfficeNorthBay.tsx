import { memo, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { usePlantStore } from '../../../store/usePlantStore';
import { GeometryPart, mergeTransformedGeometries } from '../../../three/geometryUtils';
import { MATS, getRoundedBox } from '../../../three/materials';
import {
  getHazardStripeTexture,
  getTc5rHandPosterTexture,
  getTcCarbonNeutralBannerTexture,
  getTcDarkQuotePosterTexture,
  getTcEvacuationSignTexture,
  getTcFoundingPlaqueTexture,
  getTcSagaTempoDoeloeTexture,
  getTcSmallLabelTexture,
  getTcToolLicenseBoardTexture,
} from '../../../three/textures';

// North-West Heritage Gallery, Tool License & Study/Test Bay directly beside (North of) Office Room
// Occupies Ruang Tes & Kelas North-West corner (X: -21.85 .. -1.85, Z: -35.85 .. -21.65):
// - Green walkway strip along Office Room North glass wall (Z: -25.15 .. -21.65) with 3D Printer Workbench & Motivational Poster
// - Glossy Sky-Blue Epoxy Bay (X: -21.82 .. -1.96, Z: -35.82 .. -25.25) framed in bright yellow lines:
//   1) West Study/Test Zone: "Terapkan 5R" poster, silver pipe guardrail w/ 3 hanging clipboards, 2x2 paired student desks & 4 chairs, 2 seated trainees, laptop, backpacks, blue reference board & mobile standing TV
//   2) North-West Tool License Showcase: "HARUS ADA YANG DIKORBANKAN" poster, twin slim silver showcase tables (tool trays + angled stands + laptop) & huge wall-mounted royal-blue "TOOL LICENSE" 18-card board
//   3) Heritage Centerpiece: "Mari kita berHEMAT & beRUBAH" vertical banner + Vintage Forest-Green "Heading CH4" machine on green carpet with TWO animated bright-orange 5-spoke flywheels, pushbutton mast & tripod "SAGA TEMPO DOELOE" placard
//   4) East Gallery: Wall-mounted black TV + Commemorative Founding Plaque & Gold-Framed Awards Stand ("TRAINING CENTER SAGA WISH KEY") w/ crimson ribbon bow & potted ornamental plant on green carpet + East silver pipe handrail + sunlit North daylight window + hanging "JALUR EVAKUASI" sign

interface OfficeNorthBayGeos {
  silverPipe: THREE.BufferGeometry;
  darkSteel: THREE.BufferGeometry;
  whiteParts: THREE.BufferGeometry;
  creamDesk: THREE.BufferGeometry;
  warmWood: THREE.BufferGeometry;
  greyChair: THREE.BufferGeometry;
  royalBlue: THREE.BufferGeometry;
  navyToolCase: THREE.BufferGeometry;
  forestGreen: THREE.BufferGeometry;
  carpetGreen: THREE.BufferGeometry;
  goldFrame: THREE.BufferGeometry;
  crimsonAccent: THREE.BufferGeometry;
  plantLeaf: THREE.BufferGeometry;
  yellowAccent: THREE.BufferGeometry;
  skinTone: THREE.BufferGeometry;
}

let cachedOnbGeos: OfficeNorthBayGeos | null = null;

function pushSilverGuardrail(
  silverPipe: GeometryPart[],
  darkSteel: GeometryPart[],
  x: number,
  zStart: number,
  zEnd: number,
  postCount = 6,
  height = 1.06
) {
  const len = Math.abs(zEnd - zStart);
  const cz = (zStart + zEnd) / 2;
  // Top & bottom horizontal rails
  silverPipe.push(
    { geo: new THREE.CylinderGeometry(0.018, 0.018, len, 8), pos: [x, height, cz], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.016, 0.016, len, 8), pos: [x, 0.16, cz], rot: [Math.PI / 2, 0, 0] }
  );
  for (let i = 0; i < postCount; i++) {
    const t = postCount === 1 ? 0.5 : i / (postCount - 1);
    const pz = zStart + (zEnd - zStart) * t;
    const isEnd = i === 0 || i === postCount - 1;
    silverPipe.push({
      geo: new THREE.CylinderGeometry(0.017, 0.017, isEnd ? height - 0.1 : height - 0.16, 8),
      pos: [x, isEnd ? height / 2 + 0.05 : (height + 0.16) / 2, pz],
    });
    if (isEnd) {
      // Twin-foot stabilizing cross T-base at guardrail ends (exact match to Photos 1, 3 & 4!)
      silverPipe.push(
        { geo: new THREE.CylinderGeometry(0.017, 0.017, 0.34, 8), pos: [x, 0.1, pz], rot: [0, 0, Math.PI / 2] },
        { geo: new THREE.CylinderGeometry(0.016, 0.016, 0.1, 8), pos: [x - 0.16, 0.05, pz] },
        { geo: new THREE.CylinderGeometry(0.016, 0.016, 0.1, 8), pos: [x + 0.16, 0.05, pz] }
      );
      darkSteel.push(
        { geo: new THREE.CylinderGeometry(0.028, 0.028, 0.018, 8), pos: [x - 0.16, 0.01, pz] },
        { geo: new THREE.CylinderGeometry(0.028, 0.028, 0.018, 8), pos: [x + 0.16, 0.01, pz] }
      );
    } else if (i === Math.floor(postCount / 2)) {
      silverPipe.push({ geo: new THREE.CylinderGeometry(0.016, 0.016, 0.16, 8), pos: [x, 0.08, pz] });
      darkSteel.push({ geo: new THREE.CylinderGeometry(0.025, 0.025, 0.018, 8), pos: [x, 0.01, pz] });
    }
  }
}

function pushSlimShowcaseTable(
  silverPipe: GeometryPart[],
  darkSteel: GeometryPart[],
  cx: number,
  cz: number,
  w: number,
  d: number,
  h = 0.8
) {
  const hw = w / 2 - 0.04;
  const hd = d / 2 - 0.04;
  const xLegs = w > 2.6 ? [-hw, 0, hw] : [-hw, hw];
  for (const dx of xLegs) {
    for (const dz of [-hd, hd]) {
      silverPipe.push({ geo: new THREE.CylinderGeometry(0.016, 0.016, h, 8), pos: [cx + dx, h / 2, cz + dz] });
      darkSteel.push({ geo: new THREE.CylinderGeometry(0.022, 0.022, 0.02, 8), pos: [cx + dx, 0.012, cz + dz] });
    }
    silverPipe.push({
      geo: new THREE.CylinderGeometry(0.014, 0.014, d - 0.06, 8),
      pos: [cx + dx, 0.18, cz],
      rot: [Math.PI / 2, 0, 0],
    });
  }
  for (const ry of [0.18, h - 0.03]) {
    silverPipe.push(
      { geo: new THREE.CylinderGeometry(0.015, 0.015, w - 0.04, 8), pos: [cx, ry, cz - hd], rot: [0, 0, Math.PI / 2] },
      { geo: new THREE.CylinderGeometry(0.015, 0.015, w - 0.04, 8), pos: [cx, ry, cz + hd], rot: [0, 0, Math.PI / 2] }
    );
  }
  // Brushed metallic grey tabletop
  darkSteel.push({ geo: getRoundedBox(w, 0.032, d, 0.008, 1), pos: [cx, h, cz] });
}

function pushStudyChair(
  greyChair: GeometryPart[],
  whiteParts: GeometryPart[],
  royalBlue: GeometryPart[],
  x: number,
  z: number,
  facingEast: boolean
) {
  const dir = facingEast ? 1 : -1;
  // Molded grey ergonomic seat & curved backrest (Photo 4!)
  greyChair.push(
    { geo: getRoundedBox(0.42, 0.045, 0.42, 0.018, 2), pos: [x, 0.44, z] },
    { geo: getRoundedBox(0.045, 0.3, 0.4, 0.016, 2), pos: [x - dir * 0.19, 0.69, z], rot: [0, 0, dir * 0.08] }
  );
  // White steel square-tube side frame legs with blue plastic foot caps (Photo 4!)
  for (const dz of [-0.18, 0.18]) {
    whiteParts.push(
      { geo: getRoundedBox(0.035, 0.44, 0.035, 0.005, 1), pos: [x, 0.22, z + dz] },
      { geo: getRoundedBox(0.38, 0.035, 0.035, 0.005, 1), pos: [x, 0.025, z + dz] },
      { geo: getRoundedBox(0.028, 0.26, 0.028, 0.004, 1), pos: [x - dir * 0.18, 0.56, z + dz] }
    );
    royalBlue.push(
      { geo: getRoundedBox(0.045, 0.04, 0.042, 0.005, 1), pos: [x - 0.19, 0.025, z + dz] },
      { geo: getRoundedBox(0.045, 0.04, 0.042, 0.005, 1), pos: [x + 0.19, 0.025, z + dz] }
    );
  }
}

function pushSeatedTrainee(
  whiteParts: GeometryPart[],
  darkSteel: GeometryPart[],
  skinTone: GeometryPart[],
  x: number,
  z: number
) {
  // Seated black trousers & shoes (facing East +X toward table)
  darkSteel.push(
    { geo: getRoundedBox(0.34, 0.12, 0.34, 0.045, 2), pos: [x + 0.08, 0.51, z] },
    { geo: getRoundedBox(0.11, 0.42, 0.11, 0.035, 1), pos: [x + 0.22, 0.25, z - 0.09] },
    { geo: getRoundedBox(0.11, 0.42, 0.11, 0.035, 1), pos: [x + 0.22, 0.25, z + 0.09] },
    // Dark hair cap
    { geo: new THREE.SphereGeometry(0.105, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), pos: [x + 0.02, 1.14, z] }
  );
  // Crisp white short-sleeve shirt torso leaning gently over desk
  whiteParts.push(
    { geo: getRoundedBox(0.24, 0.42, 0.36, 0.075, 2), pos: [x + 0.04, 0.77, z], rot: [0, 0, -0.14] },
    { geo: getRoundedBox(0.22, 0.11, 0.1, 0.04, 1), pos: [x + 0.18, 0.84, z - 0.2], rot: [0, 0, -0.25] },
    { geo: getRoundedBox(0.22, 0.11, 0.1, 0.04, 1), pos: [x + 0.18, 0.84, z + 0.2], rot: [0, 0, -0.25] }
  );
  // Head, neck & forearms resting on desk
  skinTone.push(
    { geo: new THREE.SphereGeometry(0.098, 12, 10), pos: [x + 0.04, 1.11, z] },
    { geo: new THREE.CylinderGeometry(0.042, 0.048, 0.08, 8), pos: [x + 0.04, 1.0, z] },
    { geo: getRoundedBox(0.24, 0.075, 0.075, 0.025, 1), pos: [x + 0.35, 0.78, z - 0.15] },
    { geo: getRoundedBox(0.24, 0.075, 0.075, 0.025, 1), pos: [x + 0.35, 0.78, z + 0.15] }
  );
}

function getOfficeNorthBayGeos(): OfficeNorthBayGeos {
  if (cachedOnbGeos) return cachedOnbGeos;

  const silverPipe: GeometryPart[] = [];
  const darkSteel: GeometryPart[] = [];
  const whiteParts: GeometryPart[] = [];
  const creamDesk: GeometryPart[] = [];
  const warmWood: GeometryPart[] = [];
  const greyChair: GeometryPart[] = [];
  const royalBlue: GeometryPart[] = [];
  const navyToolCase: GeometryPart[] = [];
  const forestGreen: GeometryPart[] = [];
  const carpetGreen: GeometryPart[] = [];
  const goldFrame: GeometryPart[] = [];
  const crimsonAccent: GeometryPart[] = [];
  const plantLeaf: GeometryPart[] = [];
  const yellowAccent: GeometryPart[] = [];
  const skinTone: GeometryPart[] = [];

  // =========================================================================
  // 1. WEST WALL — SOUTH HALF (INSIDE GREEN CORRIDOR BESIDE OFFICE ROOM): 3D PRINTER WORKBENCH (Photo 1 & 2 left!)
  // =========================================================================
  const tbX = -21.35;
  const tbZ = -23.55;
  warmWood.push({ geo: getRoundedBox(0.76, 0.04, 2.02, 0.01, 1), pos: [tbX, 0.85, tbZ] });
  darkSteel.push(
    // Black modesty backplate & 4 steel legs
    { geo: getRoundedBox(0.04, 0.72, 1.88, 0.005, 1), pos: [tbX - 0.32, 0.48, tbZ] },
    { geo: getRoundedBox(0.045, 0.84, 0.045, 0.005, 1), pos: [tbX - 0.34, 0.42, tbZ - 0.94] },
    { geo: getRoundedBox(0.045, 0.84, 0.045, 0.005, 1), pos: [tbX - 0.34, 0.42, tbZ + 0.94] },
    { geo: getRoundedBox(0.045, 0.84, 0.045, 0.005, 1), pos: [tbX + 0.34, 0.42, tbZ - 0.94] },
    { geo: getRoundedBox(0.045, 0.84, 0.045, 0.005, 1), pos: [tbX + 0.34, 0.42, tbZ + 0.94] }
  );
  // White dust-covered equipment block tucked neatly under the North half of the table (Photo 2!)
  whiteParts.push({ geo: getRoundedBox(0.64, 0.78, 0.86, 0.035, 2), pos: [tbX + 0.04, 0.4, tbZ - 0.36] });

  // Black Aluminum-Extrusion Cube 3D Printer sitting on the South half of the workbench (Photo 2!)
  const prX = tbX + 0.04;
  const prZ = tbZ + 0.44;
  const prW = 0.54;
  const prH = 0.62;
  darkSteel.push(
    // Printer base electronics box & build bed
    { geo: getRoundedBox(prW, 0.08, prW, 0.01, 1), pos: [prX, 0.91, prZ] },
    { geo: getRoundedBox(0.36, 0.025, 0.36, 0.004, 1), pos: [prX, 1.02, prZ] },
    // 4 vertical corner extrusions + 4 top perimeter frame rails + X-gantry bar + extruder head
    { geo: getRoundedBox(0.028, prH, 0.028, 0.003, 1), pos: [prX - prW / 2, 0.87 + prH / 2, prZ - prW / 2] },
    { geo: getRoundedBox(0.028, prH, 0.028, 0.003, 1), pos: [prX + prW / 2, 0.87 + prH / 2, prZ - prW / 2] },
    { geo: getRoundedBox(0.028, prH, 0.028, 0.003, 1), pos: [prX - prW / 2, 0.87 + prH / 2, prZ + prW / 2] },
    { geo: getRoundedBox(0.028, prH, 0.028, 0.003, 1), pos: [prX + prW / 2, 0.87 + prH / 2, prZ + prW / 2] },
    { geo: getRoundedBox(prW + 0.02, 0.028, 0.028, 0.003, 1), pos: [prX, 0.87 + prH, prZ - prW / 2] },
    { geo: getRoundedBox(prW + 0.02, 0.028, 0.028, 0.003, 1), pos: [prX, 0.87 + prH, prZ + prW / 2] },
    { geo: getRoundedBox(0.028, 0.028, prW + 0.02, 0.003, 1), pos: [prX - prW / 2, 0.87 + prH, prZ] },
    { geo: getRoundedBox(0.028, 0.028, prW + 0.02, 0.003, 1), pos: [prX + prW / 2, 0.87 + prH, prZ] },
    { geo: getRoundedBox(0.028, 0.032, prW, 0.003, 1), pos: [prX, 1.32, prZ] },
    { geo: getRoundedBox(0.09, 0.11, 0.09, 0.008, 1), pos: [prX, 1.28, prZ + 0.04] }
  );
  // White desktop calibration box & spare container on right half of workbench
  whiteParts.push(
    { geo: getRoundedBox(0.38, 0.24, 0.36, 0.012, 1), pos: [tbX + 0.02, 0.99, tbZ - 0.24] },
    { geo: getRoundedBox(0.32, 0.16, 0.26, 0.01, 1), pos: [tbX, 0.95, tbZ - 0.68] }
  );

  // =========================================================================
  // 2. WEST FENCED STUDY / TEST DESK ZONE (X: -21.6 .. -17.65, Z: -34.5 .. -26.2 — Photos 1, 2 & 4!)
  // =========================================================================
  // Silver aluminum-pipe partition guardrail in front (East) of study tables with 3 hanging white clipboards
  pushSilverGuardrail(silverPipe, darkSteel, -17.65, -26.25, -32.75, 6, 1.08);
  for (const cz of [-28.55, -29.45, -30.35]) {
    whiteParts.push({ geo: getRoundedBox(0.025, 0.56, 0.44, 0.006, 1), pos: [-17.61, 0.78, cz] });
    royalBlue.push({ geo: getRoundedBox(0.032, 0.06, 0.44, 0.004, 1), pos: [-17.61, 1.04, cz] });
  }
  // Draped navy & yellow hi-vis safety vest hanging inside the guardrail (Photo 4 right!)
  navyToolCase.push({ geo: getRoundedBox(0.06, 0.34, 0.36, 0.015, 1), pos: [-17.71, 0.88, -28.95] });
  yellowAccent.push({ geo: getRoundedBox(0.065, 0.08, 0.36, 0.006, 1), pos: [-17.71, 0.88, -28.95] });

  // 2x2 Paired Cream-Topped Student Desks (white steel frames + blue foot caps — Photo 4!)
  const dCx = -19.85;
  const dCz = -29.75;
  for (const dx of [-0.34, 0.34]) {
    for (const dz of [-0.46, 0.46]) {
      const tx = dCx + dx;
      const tz = dCz + dz;
      creamDesk.push({ geo: getRoundedBox(0.64, 0.032, 0.88, 0.01, 1), pos: [tx, 0.74, tz] });
      // Under-desk metal book basket
      whiteParts.push({ geo: getRoundedBox(0.46, 0.11, 0.66, 0.008, 1), pos: [tx, 0.65, tz] });
      for (const lz of [-0.36, 0.36]) {
        whiteParts.push(
          { geo: getRoundedBox(0.045, 0.72, 0.045, 0.005, 1), pos: [tx, 0.36, tz + lz] },
          { geo: getRoundedBox(0.56, 0.042, 0.045, 0.005, 1), pos: [tx, 0.03, tz + lz] }
        );
        royalBlue.push(
          { geo: getRoundedBox(0.055, 0.048, 0.052, 0.006, 1), pos: [tx - 0.27, 0.03, tz + lz] },
          { geo: getRoundedBox(0.055, 0.048, 0.052, 0.006, 1), pos: [tx + 0.27, 0.03, tz + lz] }
        );
      }
    }
  }

  // 4 Molded Grey Student Chairs (2 West facing East, 2 East facing West) + 2 Seated Trainees (Photo 4!)
  pushStudyChair(greyChair, whiteParts, royalBlue, dCx - 0.72, dCz - 0.42, true);
  pushStudyChair(greyChair, whiteParts, royalBlue, dCx - 0.72, dCz + 0.42, true);
  pushStudyChair(greyChair, whiteParts, royalBlue, dCx + 0.72, dCz - 0.42, false);
  pushStudyChair(greyChair, whiteParts, royalBlue, dCx + 0.72, dCz + 0.42, false);
  pushSeatedTrainee(whiteParts, darkSteel, skinTone, dCx - 0.72, dCz - 0.42);
  pushSeatedTrainee(whiteParts, darkSteel, skinTone, dCx - 0.72, dCz + 0.42);

  // Open White Laptop on North-West desk + 2 Black Student Backpacks on floor + Clear Water Bottle (Photo 4!)
  whiteParts.push(
    { geo: getRoundedBox(0.32, 0.018, 0.42, 0.004, 1), pos: [dCx + 0.06, 0.768, dCz - 0.56] },
    { geo: getRoundedBox(0.016, 0.26, 0.42, 0.004, 1), pos: [dCx + 0.21, 0.89, dCz - 0.56], rot: [0, 0, -0.22] }
  );
  darkSteel.push(
    { geo: getRoundedBox(0.24, 0.38, 0.32, 0.045, 2), pos: [dCx - 0.92, 0.19, dCz + 0.92] },
    { geo: getRoundedBox(0.22, 0.34, 0.28, 0.04, 2), pos: [dCx - 0.28, 0.17, dCz + 0.96] }
  );
  royalBlue.push({ geo: new THREE.CylinderGeometry(0.032, 0.032, 0.22, 10), pos: [dCx - 0.45, 0.11, dCz + 1.05] });

  // Royal-Blue Corner Information Board behind West end of Study Desk (X = -21.2, Z = -32.6 — Photo 4 back-left!)
  royalBlue.push({ geo: getRoundedBox(0.05, 1.56, 1.18, 0.01, 1), pos: [-21.15, 1.08, -32.6], rot: [0, 0.38, 0] });
  whiteParts.push(
    { geo: getRoundedBox(0.06, 0.46, 0.36, 0.004, 1), pos: [-21.13, 1.38, -32.85], rot: [0, 0.38, 0] },
    { geo: getRoundedBox(0.06, 0.46, 0.36, 0.004, 1), pos: [-21.13, 1.38, -32.35], rot: [0, 0.38, 0] },
    { geo: getRoundedBox(0.06, 0.46, 0.36, 0.004, 1), pos: [-21.13, 0.82, -32.85], rot: [0, 0.38, 0] },
    { geo: getRoundedBox(0.06, 0.46, 0.36, 0.004, 1), pos: [-21.13, 0.82, -32.35], rot: [0, 0.38, 0] }
  );

  // Mobile Rolling Standing Black 50" Display TV facing South (+Z) toward Trainees (X = -19.8, Z = -34.25 — Photo 4!)
  const stvX = -19.8;
  const stvZ = -34.25;
  darkSteel.push(
    { geo: getRoundedBox(0.92, 0.045, 0.56, 0.01, 1), pos: [stvX, 0.06, stvZ] },
    { geo: getRoundedBox(0.05, 1.48, 0.06, 0.008, 1), pos: [stvX - 0.16, 0.8, stvZ] },
    { geo: getRoundedBox(0.05, 1.48, 0.06, 0.008, 1), pos: [stvX + 0.16, 0.8, stvZ] },
    { geo: getRoundedBox(1.28, 0.74, 0.06, 0.015, 2), pos: [stvX, 1.62, stvZ + 0.04] }
  );

  // =========================================================================
  // 3. NORTH-WEST WALL: TWIN SLIM SILVER SHOWCASE TABLES + TOOL TRAYS & LAPTOP (X: -17.05 .. -11.45, Z = -35.30 — Photos 1 & 2!)
  // =========================================================================
  // Left table (5 dark-blue molded tool cases) & Right table (3 angled black tool stands + open laptop)
  pushSlimShowcaseTable(silverPipe, darkSteel, -15.98, -35.3, 2.15, 0.62, 0.8);
  pushSlimShowcaseTable(silverPipe, darkSteel, -13.15, -35.3, 3.4, 0.62, 0.8);
  for (let i = 0; i < 5; i++) {
    navyToolCase.push({ geo: getRoundedBox(0.32, 0.075, 0.24, 0.01, 1), pos: [-16.72 + i * 0.37, 0.855, -35.3] });
  }
  for (let i = 0; i < 3; i++) {
    darkSteel.push(
      { geo: getRoundedBox(0.28, 0.03, 0.26, 0.005, 1), pos: [-14.25 + i * 0.62, 0.835, -35.3] },
      { geo: getRoundedBox(0.24, 0.22, 0.025, 0.005, 1), pos: [-14.25 + i * 0.62, 0.93, -35.36], rot: [-0.36, 0, 0] }
    );
  }
  // Open dark-blue laptop at far-right end of showcase table (Photo 1 & 2!)
  navyToolCase.push(
    { geo: getRoundedBox(0.38, 0.022, 0.28, 0.005, 1), pos: [-12.05, 0.83, -35.25] },
    { geo: getRoundedBox(0.38, 0.27, 0.02, 0.005, 1), pos: [-12.05, 0.96, -35.39], rot: [-0.24, 0, 0] }
  );

  // Subtle yellow floor line separating Tool License tables from Heritage Machine carpet (Photo 3 far-left!)
  yellowAccent.push({ geo: getRoundedBox(0.08, 0.015, 2.6, 0.002, 1), pos: [-11.15, 0.012, -34.55] });

  // =========================================================================
  // 4. HERITAGE VINTAGE MACHINE "SAGA TEMPO DOELOE" (HEADING CH4) ON GREEN CARPET (X = -9.65, Z = -34.05 — Photo 3 left!)
  // =========================================================================
  const hx = -9.65;
  const hz = -34.18;
  // Dark-trimmed emerald-green exhibition carpet
  darkSteel.push({ geo: getRoundedBox(2.16, 0.014, 2.58, 0.003, 1), pos: [hx, 0.011, -34.05] });
  carpetGreen.push({ geo: getRoundedBox(2.04, 0.018, 2.46, 0.003, 1), pos: [hx, 0.014, -34.05] });

  // Vintage green cast-iron elevated legs, deep rectangular oil sump pan, mechanical crank/die head & control mast
  forestGreen.push(
    // 4 heavy cast-iron pedestal corner feet
    { geo: getRoundedBox(0.22, 0.3, 0.24, 0.015, 1), pos: [hx - 0.44, 0.16, hz - 0.62] },
    { geo: getRoundedBox(0.22, 0.3, 0.24, 0.015, 1), pos: [hx + 0.44, 0.16, hz - 0.62] },
    { geo: getRoundedBox(0.22, 0.3, 0.24, 0.015, 1), pos: [hx - 0.44, 0.16, hz + 0.62] },
    { geo: getRoundedBox(0.22, 0.3, 0.24, 0.015, 1), pos: [hx + 0.44, 0.16, hz + 0.62] },
    // Deep rectangular oil sump bed + flared drip rim
    { geo: getRoundedBox(1.12, 0.36, 1.54, 0.02, 2), pos: [hx, 0.48, hz] },
    { geo: getRoundedBox(1.18, 0.06, 1.6, 0.01, 1), pos: [hx, 0.65, hz] },
    // Heavy sculpted cast-iron mechanical cold-heading crank & die body
    { geo: getRoundedBox(0.84, 0.56, 1.24, 0.022, 2), pos: [hx, 0.94, hz - 0.06] },
    { geo: getRoundedBox(0.62, 0.28, 0.72, 0.016, 1), pos: [hx, 1.32, hz - 0.14] },
    // Front crank slide & side mechanical feed arm housings
    { geo: getRoundedBox(0.46, 0.34, 0.34, 0.014, 1), pos: [hx, 0.92, hz + 0.56] },
    // Tall slender vertical green control column & 6-button industrial pushbutton enclosure (Photo 3!)
    { geo: new THREE.CylinderGeometry(0.028, 0.032, 0.78, 10), pos: [hx, 1.62, hz - 0.52] },
    { geo: getRoundedBox(0.38, 0.24, 0.16, 0.014, 1), pos: [hx, 1.9, hz - 0.48] }
  );
  // Blue recessed sump inspection plate + "Heading CH4" upper header plate
  royalBlue.push(
    { geo: getRoundedBox(0.28, 0.02, 0.34, 0.004, 1), pos: [hx + 0.28, 0.675, hz + 0.52] },
    { geo: getRoundedBox(0.32, 0.16, 0.05, 0.008, 1), pos: [hx, 2.1, hz - 0.48] }
  );
  // 6 colorful control pushbuttons (red E-stop + green/amber pilot buttons) on green control box front
  crimsonAccent.push(
    { geo: new THREE.CylinderGeometry(0.026, 0.026, 0.03, 10), pos: [hx - 0.12, 1.88, hz - 0.39], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.018, 0.018, 0.025, 10), pos: [hx - 0.03, 1.85, hz - 0.39], rot: [Math.PI / 2, 0, 0] }
  );
  yellowAccent.push(
    { geo: new THREE.CylinderGeometry(0.018, 0.018, 0.025, 10), pos: [hx + 0.04, 1.94, hz - 0.39], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.018, 0.018, 0.025, 10), pos: [hx + 0.12, 1.85, hz - 0.39], rot: [Math.PI / 2, 0, 0] }
  );
  carpetGreen.push(
    { geo: new THREE.CylinderGeometry(0.018, 0.018, 0.025, 10), pos: [hx - 0.03, 1.94, hz - 0.39], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.018, 0.018, 0.025, 10), pos: [hx + 0.12, 1.94, hz - 0.39], rot: [Math.PI / 2, 0, 0] }
  );
  // Chrome drive shafts, linkage rods & dark mechanical details on Heading CH4
  silverPipe.push(
    { geo: new THREE.CylinderGeometry(0.032, 0.032, 1.18, 12), pos: [hx, 1.15, hz - 0.18], rot: [0, 0, Math.PI / 2] },
    { geo: new THREE.CylinderGeometry(0.018, 0.018, 0.68, 8), pos: [hx - 0.24, 1.12, hz + 0.24], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.018, 0.018, 0.68, 8), pos: [hx + 0.24, 1.12, hz + 0.24], rot: [Math.PI / 2, 0, 0] }
  );

  // Freestanding Silver 3-Legged Tripod Easel holding "SAGA TEMPO DOELOE" placard (X = -10.02, Z = -32.95 — Photo 3 front-left!)
  const tpX = -10.02;
  const tpZ = -32.95;
  silverPipe.push({ geo: new THREE.CylinderGeometry(0.018, 0.018, 0.86, 10), pos: [tpX, 0.56, tpZ] });
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3 + 0.35;
    const lx = tpX + Math.cos(a) * 0.13;
    const lz = tpZ + Math.sin(a) * 0.13;
    const fx = tpX + Math.cos(a) * 0.24;
    const fz = tpZ + Math.sin(a) * 0.24;
    silverPipe.push(
      { geo: new THREE.CylinderGeometry(0.016, 0.016, 0.24, 8), pos: [lx, 0.15, lz], rot: [0, -a, Math.PI / 2 - 0.32] },
      { geo: new THREE.CylinderGeometry(0.016, 0.016, 0.11, 8), pos: [fx, 0.06, fz] }
    );
    darkSteel.push({ geo: new THREE.CylinderGeometry(0.024, 0.024, 0.02, 8), pos: [fx, 0.015, fz] });
  }
  // Black beveled frame backing the slanted "SAGA TEMPO DOELOE" historical plaque
  darkSteel.push({
    geo: getRoundedBox(0.72, 0.54, 0.032, 0.008, 1),
    pos: [tpX, 1.04, tpZ + 0.03],
    rot: [-0.54, 0, 0],
  });

  // =========================================================================
  // 5. WALL-MOUNTED BLACK FLATSCREEN TV (X = -6.75, y = 2.52, Z = -35.75 — Photo 1 & 3 center!)
  // =========================================================================
  darkSteel.push({ geo: getRoundedBox(1.56, 0.92, 0.06, 0.018, 2), pos: [-6.75, 2.52, -35.74] });
  whiteParts.push({ geo: getRoundedBox(0.045, 2.1, 0.028, 0.004, 1), pos: [-6.12, 1.15, -35.79] });

  // =========================================================================
  // 6. FOUNDING PLAQUE & GOLD-FRAMED AWARD STAND + POTTED PLANT ON GREEN CARPET (X = -4.25, Z = -34.15 — Photo 1 & 3 right!)
  // =========================================================================
  const ax = -4.25;
  const az = -34.3;
  // Dark-trimmed emerald-green exhibition carpet
  darkSteel.push({ geo: getRoundedBox(2.56, 0.014, 2.36, 0.003, 1), pos: [ax, 0.011, -34.15] });
  carpetGreen.push({ geo: getRoundedBox(2.44, 0.018, 2.24, 0.003, 1), pos: [ax, 0.014, -34.15] });

  // 2-Tier Slanted Silver Aluminum-Pipe Showcase Table
  const aw = 1.84;
  const ad = 0.72;
  for (const dx of [-aw / 2 + 0.06, aw / 2 - 0.06]) {
    silverPipe.push(
      { geo: new THREE.CylinderGeometry(0.017, 0.017, 1.0, 8), pos: [ax + dx, 0.5, az + ad / 2] },
      { geo: new THREE.CylinderGeometry(0.017, 0.017, 1.24, 8), pos: [ax + dx, 0.62, az - ad / 2] },
      { geo: new THREE.CylinderGeometry(0.015, 0.015, ad, 8), pos: [ax + dx, 0.16, az], rot: [Math.PI / 2, 0, 0] },
      { geo: new THREE.CylinderGeometry(0.015, 0.015, ad + 0.08, 8), pos: [ax + dx, 1.12, az], rot: [Math.PI / 2 + 0.34, 0, 0] }
    );
    darkSteel.push(
      { geo: new THREE.CylinderGeometry(0.024, 0.024, 0.02, 8), pos: [ax + dx, 0.015, az + ad / 2] },
      { geo: new THREE.CylinderGeometry(0.024, 0.024, 0.02, 8), pos: [ax + dx, 0.015, az - ad / 2] }
    );
  }
  silverPipe.push(
    { geo: new THREE.CylinderGeometry(0.015, 0.015, aw, 8), pos: [ax, 0.16, az + ad / 2], rot: [0, 0, Math.PI / 2] },
    { geo: new THREE.CylinderGeometry(0.015, 0.015, aw, 8), pos: [ax, 0.16, az - ad / 2], rot: [0, 0, Math.PI / 2] },
    { geo: new THREE.CylinderGeometry(0.016, 0.016, aw + 0.08, 8), pos: [ax, 1.0, az + ad / 2], rot: [0, 0, Math.PI / 2] },
    { geo: new THREE.CylinderGeometry(0.016, 0.016, aw + 0.08, 8), pos: [ax, 1.24, az - ad / 2], rot: [0, 0, Math.PI / 2] }
  );

  // Upper Tier: Large center metallic founding plaque backing + 2 flanking gold-framed certificates + Crimson Ribbon Bow!
  silverPipe.push({
    geo: getRoundedBox(0.96, 0.56, 0.036, 0.008, 1),
    pos: [ax, 1.37, az - 0.16],
    rot: [-0.42, 0, 0],
  });
  crimsonAccent.push(
    // Decorative crimson-red ribbon bow pinned flush at lower-right corner of the founding plaque (Photo 3!)
    { geo: new THREE.SphereGeometry(0.04, 10, 8), pos: [ax + 0.26, 1.255, az - 0.075] },
    { geo: getRoundedBox(0.11, 0.052, 0.024, 0.01, 1), pos: [ax + 0.26, 1.255, az - 0.072], rot: [-0.42, 0, 0.35] },
    { geo: getRoundedBox(0.11, 0.052, 0.024, 0.01, 1), pos: [ax + 0.26, 1.255, az - 0.072], rot: [-0.42, 0, -0.35] }
  );
  for (const sx of [-0.72, 0.72]) {
    goldFrame.push({
      geo: getRoundedBox(0.4, 0.46, 0.034, 0.008, 1),
      pos: [ax + sx, 1.34, az - 0.14],
      rot: [-0.42, 0, 0],
    });
  }
  // Lower Tier: 3 horizontal ornate gold-framed historical photos side-by-side (Photo 3!)
  for (const sx of [-0.6, 0, 0.6]) {
    goldFrame.push({
      geo: getRoundedBox(0.55, 0.36, 0.032, 0.008, 1),
      pos: [ax + sx, 1.05, az + 0.28],
      rot: [-0.52, 0, 0],
    });
  }

  // Potted Green Leafy Ornamental Plant sitting in front of the Award Stand on the green carpet (Photo 3!)
  const plX = ax;
  const plZ = -33.36;
  whiteParts.push({ geo: new THREE.CylinderGeometry(0.145, 0.1, 0.26, 14), pos: [plX, 0.145, plZ] });
  darkSteel.push({ geo: new THREE.CylinderGeometry(0.132, 0.12, 0.02, 12), pos: [plX, 0.265, plZ] });
  // Cluster of layered ornamental stems & broad vibrant green leaves
  const leafAngles = [0, 0.75, 1.55, 2.35, 3.15, 3.95, 4.75, 5.5, 0.35, 1.95, 3.55, 5.15];
  leafAngles.forEach((ang, idx) => {
    const tier = idx < 8 ? 0 : 1;
    const rad = tier === 0 ? 0.18 : 0.11;
    const ly = tier === 0 ? 0.44 + (idx % 3) * 0.06 : 0.62 + (idx % 2) * 0.07;
    const tilt = tier === 0 ? 0.68 : 0.36;
    plantLeaf.push(
      {
        geo: new THREE.CylinderGeometry(0.008, 0.01, 0.24 + tier * 0.1, 6),
        pos: [plX + Math.cos(ang) * rad * 0.45, 0.34 + tier * 0.08, plZ + Math.sin(ang) * rad * 0.45],
        rot: [Math.sin(ang) * 0.35, 0, -Math.cos(ang) * 0.35],
      },
      {
        geo: new THREE.SphereGeometry(0.095, 8, 6),
        pos: [plX + Math.cos(ang) * rad, ly, plZ + Math.sin(ang) * rad],
        rot: [Math.sin(ang) * tilt, -ang, -Math.cos(ang) * tilt],
        scale: [1.25, 0.18, 0.85],
      }
    );
  });

  // =========================================================================
  // 7. EAST-EDGE SILVER PIPE HANDRAIL GUARD + NORTH WALL SUNLIT DAYLIGHT WINDOW FRAME (Photo 1 & 3 far-right!)
  // =========================================================================
  pushSilverGuardrail(silverPipe, darkSteel, -2.18, -35.55, -30.75, 7, 1.06);

  // Brushed aluminum frame for bright exterior sunlit window on North wall right beside handrail (X: -1.65 .. +1.65)
  const winCx = 0;
  const winZ = -35.82;
  silverPipe.push(
    { geo: getRoundedBox(3.36, 0.09, 0.12, 0.008, 1), pos: [winCx, 1.06, winZ] },
    { geo: getRoundedBox(3.36, 0.09, 0.12, 0.008, 1), pos: [winCx, 3.22, winZ] },
    { geo: getRoundedBox(0.09, 2.24, 0.12, 0.008, 1), pos: [winCx - 1.64, 2.14, winZ] },
    { geo: getRoundedBox(0.09, 2.24, 0.12, 0.008, 1), pos: [winCx + 1.64, 2.14, winZ] },
    { geo: getRoundedBox(0.06, 2.12, 0.09, 0.006, 1), pos: [winCx, 2.14, winZ] }
  );

  cachedOnbGeos = {
    silverPipe: mergeTransformedGeometries(silverPipe),
    darkSteel: mergeTransformedGeometries(darkSteel),
    whiteParts: mergeTransformedGeometries(whiteParts),
    creamDesk: mergeTransformedGeometries(creamDesk),
    warmWood: mergeTransformedGeometries(warmWood),
    greyChair: mergeTransformedGeometries(greyChair),
    royalBlue: mergeTransformedGeometries(royalBlue),
    navyToolCase: mergeTransformedGeometries(navyToolCase),
    forestGreen: mergeTransformedGeometries(forestGreen),
    carpetGreen: mergeTransformedGeometries(carpetGreen),
    goldFrame: mergeTransformedGeometries(goldFrame),
    crimsonAccent: mergeTransformedGeometries(crimsonAccent),
    plantLeaf: mergeTransformedGeometries(plantLeaf),
    yellowAccent: mergeTransformedGeometries(yellowAccent),
    skinTone: mergeTransformedGeometries(skinTone),
  };
  return cachedOnbGeos;
}

export const TrainingOfficeNorthBay = memo(function TrainingOfficeNorthBay() {
  const geos = useMemo(() => getOfficeNorthBayGeos(), []);
  const westWheelRef = useRef<THREE.Group>(null);
  const eastWheelRef = useRef<THREE.Group>(null);
  const evacGroupRef = useRef<THREE.Group>(null);

  const tex = useMemo(
    () => ({
      poster5r: getTc5rHandPosterTexture(),
      quotePendapatan: getTcDarkQuotePosterTexture('pendapatan'),
      quoteKorbankan: getTcDarkQuotePosterTexture('korbankan'),
      toolLicense: getTcToolLicenseBoardTexture(),
      carbonNeutral: getTcCarbonNeutralBannerTexture(),
      sagaTempo: getTcSagaTempoDoeloeTexture(),
      plaqueMain: getTcFoundingPlaqueTexture('main'),
      plaqueCert: getTcFoundingPlaqueTexture('cert'),
      plaquePhoto1: getTcFoundingPlaqueTexture('photo1'),
      plaquePhoto2: getTcFoundingPlaqueTexture('photo2'),
      plaquePhoto3: getTcFoundingPlaqueTexture('photo3'),
      evacSign: getTcEvacuationSignTexture(),
      hazardBox: getHazardStripeTexture(2),
      lblCh4: getTcSmallLabelTexture('Heading', 'CH4', '#ea580c', '#ffffff', '#1d4ed8'),
      lblToolSub: getTcSmallLabelTexture('TOOL LICENSE', 'AREA', '#1d4ed8', '#ffffff', '#93c5fd'),
    }),
    []
  );

  const mats = useMemo(
    () => ({
      skyBlueFloor: new THREE.MeshPhysicalMaterial({
        color: 0x3b8dc4,
        roughness: 0.2,
        metalness: 0.05,
        clearcoat: 0.82,
        clearcoatRoughness: 0.14,
      }),
      creamDesk: new THREE.MeshStandardMaterial({ color: 0xe7dcc6, roughness: 0.42 }),
      warmWood: new THREE.MeshStandardMaterial({ color: 0x9a6b43, roughness: 0.52 }),
      greyChair: new THREE.MeshStandardMaterial({ color: 0x8b95a5, roughness: 0.5 }),
      royalBlue: new THREE.MeshPhysicalMaterial({ color: 0x1d4ed8, roughness: 0.34, clearcoat: 0.32 }),
      navyToolCase: new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.42 }),
      forestGreen: new THREE.MeshPhysicalMaterial({
        color: 0x1b6633,
        roughness: 0.34,
        metalness: 0.22,
        clearcoat: 0.34,
      }),
      carpetGreen: new THREE.MeshStandardMaterial({ color: 0x0e8b52, roughness: 0.84 }),
      goldFrame: new THREE.MeshStandardMaterial({ color: 0xc9963e, roughness: 0.28, metalness: 0.72 }),
      crimsonAccent: new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.38 }),
      plantLeaf: new THREE.MeshStandardMaterial({ color: 0x228b3b, roughness: 0.52 }),
      skinTone: new THREE.MeshStandardMaterial({ color: 0xd9a782, roughness: 0.58 }),
      orangeWheel: new THREE.MeshPhysicalMaterial({
        color: 0xea580c,
        roughness: 0.3,
        metalness: 0.26,
        clearcoat: 0.38,
      }),
      tvScreen: new THREE.MeshPhysicalMaterial({
        color: 0x141920,
        roughness: 0.12,
        metalness: 0.18,
        clearcoat: 0.9,
      }),
      sunlitWindow: new THREE.MeshStandardMaterial({
        color: 0xf0fdf4,
        emissive: new THREE.Color(0xdcfce7),
        emissiveIntensity: 0.85,
        roughness: 0.14,
      }),
    }),
    []
  );

  // Merged bright-orange 5-spoke heritage flywheel geometry (shared by West & East sides of Heading CH4!)
  const orangeFlywheelGeo = useMemo(() => {
    const parts: GeometryPart[] = [
      { geo: new THREE.TorusGeometry(0.34, 0.036, 10, 24) },
      { geo: new THREE.CylinderGeometry(0.068, 0.068, 0.08, 12), rot: [Math.PI / 2, 0, 0] },
    ];
    for (let i = 0; i < 5; i++) {
      parts.push({
        geo: new THREE.BoxGeometry(0.044, 0.62, 0.028),
        rot: [0, 0, (i * Math.PI * 2) / 5],
      });
    }
    return mergeTransformedGeometries(parts);
  }, []);

  useFrame(({ camera }, delta) => {
    const { isPaused, roofMode } = usePlantStore.getState();
    if (evacGroupRef.current) {
      evacGroupRef.current.visible = roofMode !== 'open' && camera.position.y < 4.45;
    }
    if (isPaused) return;
    const dt = Math.min(delta, 0.05);
    if (westWheelRef.current) westWheelRef.current.rotation.z -= dt * 0.95;
    if (eastWheelRef.current) eastWheelRef.current.rotation.z -= dt * 0.95;
  });

  return (
    <group name="training-office-north-bay">
      {/* Glossy Sky-Blue Epoxy Floor Pad filling North-West Bay (X: -21.82 .. -1.96, Z: -35.82 .. -25.25) */}
      <mesh position={[-11.89, 0.009, -30.535]} rotation={[-Math.PI / 2, 0, 0]} material={mats.skyBlueFloor} receiveShadow>
        <planeGeometry args={[19.86, 10.57]} />
      </mesh>

      {/* Merged Static Geometry Meshes */}
      <mesh geometry={geos.silverPipe} material={MATS.silverMetal} />
      <mesh geometry={geos.darkSteel} material={MATS.darkSteel} receiveShadow />
      <mesh geometry={geos.whiteParts} material={MATS.panelWhite} receiveShadow />
      <mesh geometry={geos.creamDesk} material={mats.creamDesk} castShadow receiveShadow />
      <mesh geometry={geos.warmWood} material={mats.warmWood} castShadow receiveShadow />
      <mesh geometry={geos.greyChair} material={mats.greyChair} />
      <mesh geometry={geos.royalBlue} material={mats.royalBlue} />
      <mesh geometry={geos.navyToolCase} material={mats.navyToolCase} />
      <mesh geometry={geos.forestGreen} material={mats.forestGreen} castShadow receiveShadow />
      <mesh geometry={geos.carpetGreen} material={mats.carpetGreen} receiveShadow />
      <mesh geometry={geos.goldFrame} material={mats.goldFrame} />
      <mesh geometry={geos.crimsonAccent} material={mats.crimsonAccent} />
      <mesh geometry={geos.plantLeaf} material={mats.plantLeaf} />
      <mesh geometry={geos.yellowAccent} material={MATS.safetyYellow} />
      <mesh geometry={geos.skinTone} material={mats.skinTone} />

      {/* TWO Animated Bright-Orange 5-Spoke Flywheels flanking Vintage "Heading CH4" Machine (Photo 1 & 3!) */}
      <group position={[-10.19, 1.15, -34.36]} rotation={[0, Math.PI / 2, 0]}>
        <group ref={westWheelRef}>
          <mesh geometry={orangeFlywheelGeo} material={mats.orangeWheel} />
        </group>
      </group>
      <group position={[-9.11, 1.15, -34.36]} rotation={[0, Math.PI / 2, 0]}>
        <group ref={eastWheelRef}>
          <mesh geometry={orangeFlywheelGeo} material={mats.orangeWheel} />
        </group>
      </group>

      {/* WEST WALL POSTERS: "PENDAPATAN BESAR KECIL" (Green Corridor) & "Terapkan 5R" (Study Area) */}
      <mesh position={[-21.74, 2.02, -23.55]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.88, 1.18]} />
        <meshStandardMaterial map={tex.quotePendapatan} roughness={0.34} />
      </mesh>
      <mesh position={[-21.74, 2.55, -28.15]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[1.48, 1.88]} />
        <meshStandardMaterial map={tex.poster5r} roughness={0.34} />
      </mesh>

      {/* STUDY ZONE STANDING MOBILE TV SCREEN */}
      <mesh position={[-19.8, 1.62, -34.178]} material={mats.tvScreen}>
        <planeGeometry args={[1.2, 0.66]} />
      </mesh>

      {/* NORTH WALL GRAPHICS (West -> East): Quote Poster, Tool License 18-Card Board, Carbon Neutral Banner, Wall TV, Hazard Switch & Sunlit Daylight Window */}
      <mesh position={[-18.2, 2.25, -35.75]}>
        <planeGeometry args={[0.84, 1.12]} />
        <meshStandardMaterial map={tex.quoteKorbankan} roughness={0.34} />
      </mesh>
      <mesh position={[-16.65, 2.15, -35.75]}>
        <planeGeometry args={[0.48, 0.14]} />
        <meshStandardMaterial map={tex.lblToolSub} roughness={0.34} />
      </mesh>
      <mesh position={[-13.55, 2.08, -35.75]}>
        <planeGeometry args={[3.78, 1.4]} />
        <meshStandardMaterial map={tex.toolLicense} roughness={0.3} />
      </mesh>
      <mesh position={[-9.65, 2.68, -35.75]}>
        <planeGeometry args={[1.18, 2.14]} />
        <meshStandardMaterial map={tex.carbonNeutral} roughness={0.34} />
      </mesh>

      {/* Heading CH4 Control Box Header Badge & Tripod "SAGA TEMPO DOELOE" Historical Placard */}
      <mesh position={[-9.65, 2.1, -34.632]}>
        <planeGeometry args={[0.28, 0.13]} />
        <meshStandardMaterial map={tex.lblCh4} roughness={0.32} />
      </mesh>
      <mesh position={[-10.02, 1.055, -32.905]} rotation={[-0.54, 0, 0]}>
        <planeGeometry args={[0.64, 0.46]} />
        <meshStandardMaterial map={tex.sagaTempo} roughness={0.36} />
      </mesh>

      {/* Wall-Mounted Black Flatscreen TV Reflective Panel */}
      <mesh position={[-6.75, 2.52, -35.706]} material={mats.tvScreen}>
        <planeGeometry args={[1.48, 0.84]} />
      </mesh>

      {/* Award & Founding Plaque Showcase Stand Textures (Upper Center Plaque + 2 Flanking Certs + 3 Lower Historical Photos) */}
      <mesh position={[-4.25, 1.38, -34.438]} rotation={[-0.42, 0, 0]}>
        <planeGeometry args={[0.9, 0.5]} />
        <meshStandardMaterial map={tex.plaqueMain} roughness={0.28} metalness={0.18} />
      </mesh>
      <mesh position={[-4.97, 1.35, -34.42]} rotation={[-0.42, 0, 0]}>
        <planeGeometry args={[0.33, 0.4]} />
        <meshStandardMaterial map={tex.plaqueCert} roughness={0.34} />
      </mesh>
      <mesh position={[-3.53, 1.35, -34.42]} rotation={[-0.42, 0, 0]}>
        <planeGeometry args={[0.33, 0.4]} />
        <meshStandardMaterial map={tex.plaqueCert} roughness={0.34} />
      </mesh>
      <mesh position={[-4.85, 1.06, -33.998]} rotation={[-0.52, 0, 0]}>
        <planeGeometry args={[0.48, 0.3]} />
        <meshStandardMaterial map={tex.plaquePhoto1} roughness={0.34} />
      </mesh>
      <mesh position={[-4.25, 1.06, -33.998]} rotation={[-0.52, 0, 0]}>
        <planeGeometry args={[0.48, 0.3]} />
        <meshStandardMaterial map={tex.plaquePhoto2} roughness={0.34} />
      </mesh>
      <mesh position={[-3.65, 1.06, -33.998]} rotation={[-0.52, 0, 0]}>
        <planeGeometry args={[0.48, 0.3]} />
        <meshStandardMaterial map={tex.plaquePhoto3} roughness={0.34} />
      </mesh>

      {/* Square Yellow-Black Hazard Electrical Outlet Marker Right of Award Stand (Photo 1 & 3!) */}
      <mesh position={[-2.62, 2.24, -35.75]}>
        <planeGeometry args={[0.28, 0.28]} />
        <meshStandardMaterial map={tex.hazardBox} roughness={0.38} />
      </mesh>

      {/* Bright Sunlit Daylight Window on North Outer Wall at End of Center Walkway (Photo 1 & 3 right edge!) */}
      <mesh position={[0, 2.14, -35.81]} material={mats.sunlitWindow}>
        <planeGeometry args={[3.18, 2.06]} />
      </mesh>

      {/* Overhead Hanging Green "JALUR EVAKUASI" Illuminated Exit Sign (auto-hides with drop ceiling from above) */}
      <group ref={evacGroupRef} position={[-13.2, 4.18, -25.2]}>
        <mesh position={[-0.25, 0.26, 0]} material={MATS.silverMetal}>
          <cylinderGeometry args={[0.008, 0.008, 0.36, 6]} />
        </mesh>
        <mesh position={[0.25, 0.26, 0]} material={MATS.silverMetal}>
          <cylinderGeometry args={[0.008, 0.008, 0.36, 6]} />
        </mesh>
        <mesh material={MATS.darkSteel}>
          <boxGeometry args={[0.74, 0.28, 0.05]} />
        </mesh>
        <mesh position={[0, 0, 0.028]}>
          <planeGeometry args={[0.7, 0.24]} />
          <meshStandardMaterial map={tex.evacSign} emissive={0x10b981} emissiveIntensity={0.28} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0, -0.028]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[0.7, 0.24]} />
          <meshStandardMaterial map={tex.evacSign} emissive={0x10b981} emissiveIntensity={0.28} roughness={0.3} />
        </mesh>
      </group>
    </group>
  );
});
