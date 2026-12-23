import { memo, useMemo } from 'react';
import * as THREE from 'three';
import { TRAINING_CENTER } from '../../../constants/trainingCenterConfig';
import { GeometryPart, mergeTransformedGeometries } from '../../../three/geometryUtils';
import { MATS, getRoundedBox } from '../../../three/materials';
import {
  getTcAktivitasTrainingBoardTexture,
  getTcHdTrainingBannerTexture,
  getTcPocketOrganizerTexture,
  getTcSetupDieBoardTexture,
  getTcSmallLabelTexture,
  getTcWhiteboardNotesTexture,
} from '../../../three/textures';

// West Wing behind Heat Treatment Simulator Line (X: -17.85 .. -10.25, Z: 3.4 .. 19.30):
// 1) Full-height White South-West Partition Wall at Z = 19.30 closing seamlessly into Warehouse Simulator wall (X = -10.25)
// 2) Parallel West Packing & QC Inspection Line (X = -13.15, Z = 4.4 .. 17.8, facing West -X):
//    - Mini lime-green truck & "AREA PARKING TRUCK" grey tote rack
//    - 3-tier blue "RAK FINISH GOOD" carton shelf + red hand-trolley
//    - "FQ-PACKING" silver-pipe workstation (blue backboard, clamp lamp, LCD monitor, keyboard tray, label printer, cartons, red scrap bin)
//    - Stacked lidded grey totes bridge
//    - "QC INSPECTION / BOX NG SCRAP" workstation (blue backboard, LCD monitor, 2 clamp lamps, folded laptop, blue bin, lidded red scrap crate)
//    - "SAGA PLATING" grey tote rack
// 3) South-West Partition Wall Training Area (Z = 19.30, facing North -Z):
//    - Wall TV + Euro pallet with royal-blue polybox stacks
//    - Long silver-pipe Die-Setup showcase table w/ mechanical fixtures, 4-panel "TR DAN SETUP DIE ROLLING" board & 12-pocket sample organizer above
//    - Large dry-erase whiteboard + 2-tier storage rack w/ 2 black backpacks, books & green crates
// 4) West Outer Wall (X = -17.85, facing East +X):
//    - Blue glass-fronted "LEMARI ALAT KEBERSIHAN" in yellow floor box right South of Side Door
//    - High "HUMAN DEVELOPMENT TRAINING CENTER" banner, 2 large "Aktivitas Training" photo boards & 3 black folding tablet-arm chairs

const WALL_Z = 19.3;
const PACKING_X = -13.15;

interface WestPackingGeos {
  wallWhite: THREE.BufferGeometry;
  silverPipe: THREE.BufferGeometry;
  darkSteel: THREE.BufferGeometry;
  whiteParts: THREE.BufferGeometry;
  royalBlue: THREE.BufferGeometry;
  greyTotes: THREE.BufferGeometry;
  lightLid: THREE.BufferGeometry;
  cartonBrown: THREE.BufferGeometry;
  redParts: THREE.BufferGeometry;
  greenCrates: THREE.BufferGeometry;
  limeTruck: THREE.BufferGeometry;
  greenTape: THREE.BufferGeometry;
  yellowTape: THREE.BufferGeometry;
  warmWood: THREE.BufferGeometry;
  clearGlass: THREE.BufferGeometry;
}

let cachedWpGeos: WestPackingGeos | null = null;

function pushTapeBox(
  target: GeometryPart[],
  cx: number,
  cz: number,
  w: number,
  d: number,
  t = 0.08
) {
  target.push(
    { geo: getRoundedBox(w + t, 0.015, t, 0.002, 1), pos: [cx, 0.012, cz - d / 2] },
    { geo: getRoundedBox(w + t, 0.015, t, 0.002, 1), pos: [cx, 0.012, cz + d / 2] },
    { geo: getRoundedBox(t, 0.015, d, 0.002, 1), pos: [cx - w / 2, 0.012, cz] },
    { geo: getRoundedBox(t, 0.015, d, 0.002, 1), pos: [cx + w / 2, 0.012, cz] }
  );
}

function pushPipeBench(
  silverPipe: GeometryPart[],
  darkSteel: GeometryPart[],
  cx: number,
  cz: number,
  w: number,
  d: number,
  h: number,
  lowerShelfY = 0.2
) {
  const hw = w / 2 - 0.03;
  const hd = d / 2 - 0.03;
  for (const dx of [-hw, hw]) {
    for (const dz of [-hd, hd]) {
      silverPipe.push({ geo: new THREE.CylinderGeometry(0.016, 0.016, h, 8), pos: [cx + dx, h / 2, cz + dz] });
      darkSteel.push({ geo: new THREE.CylinderGeometry(0.022, 0.022, 0.02, 8), pos: [cx + dx, 0.013, cz + dz] });
    }
  }
  for (const ry of [lowerShelfY, h - 0.025]) {
    silverPipe.push(
      { geo: new THREE.CylinderGeometry(0.014, 0.014, w, 8), pos: [cx, ry, cz - hd], rot: [0, 0, Math.PI / 2] },
      { geo: new THREE.CylinderGeometry(0.014, 0.014, w, 8), pos: [cx, ry, cz + hd], rot: [0, 0, Math.PI / 2] },
      { geo: new THREE.CylinderGeometry(0.014, 0.014, d, 8), pos: [cx - hw, ry, cz], rot: [Math.PI / 2, 0, 0] },
      { geo: new THREE.CylinderGeometry(0.014, 0.014, d, 8), pos: [cx + hw, ry, cz], rot: [Math.PI / 2, 0, 0] }
    );
  }
}

function pushLowBlueToteRack(
  silverPipe: GeometryPart[],
  darkSteel: GeometryPart[],
  royalBlue: GeometryPart[],
  greyTotes: GeometryPart[],
  cx: number,
  cz: number,
  w: number,
  d: number,
  cols: number,
  rows: number,
  stackH: number
) {
  pushPipeBench(silverPipe, darkSteel, cx, cz, w, d, 0.24, 0.1);
  royalBlue.push({ geo: getRoundedBox(w - 0.02, 0.028, d - 0.02, 0.005, 1), pos: [cx, 0.245, cz] });
  const cellW = (w - 0.08) / cols;
  const cellD = (d - 0.08) / rows;
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const tx = cx - (w - 0.08) / 2 + cellW * (c + 0.5);
      const tz = cz - (d - 0.08) / 2 + cellD * (r + 0.5);
      for (let st = 0; st < stackH; st++) {
        greyTotes.push({
          geo: getRoundedBox(cellW - 0.04, 0.21, cellD - 0.04, 0.012, 1),
          pos: [tx, 0.365 + st * 0.22, tz],
        });
      }
    }
  }
}

function pushTabletArmChair(
  darkSteel: GeometryPart[],
  lightLid: GeometryPart[],
  x: number,
  z: number
) {
  // Black steel folding chair facing East (+X) with attached cream writing tablet arm (Photo 4 far-right!)
  darkSteel.push(
    { geo: getRoundedBox(0.42, 0.04, 0.42, 0.015, 1), pos: [x, 0.45, z] },
    { geo: getRoundedBox(0.04, 0.28, 0.4, 0.014, 1), pos: [x - 0.19, 0.72, z], rot: [0, 0, 0.1] },
    // 4 slim angled legs + under-seat wire book rack
    { geo: new THREE.CylinderGeometry(0.012, 0.012, 0.48, 6), pos: [x - 0.18, 0.23, z - 0.18], rot: [0, 0, -0.14] },
    { geo: new THREE.CylinderGeometry(0.012, 0.012, 0.48, 6), pos: [x - 0.18, 0.23, z + 0.18], rot: [0, 0, -0.14] },
    { geo: new THREE.CylinderGeometry(0.012, 0.012, 0.48, 6), pos: [x + 0.18, 0.23, z - 0.18], rot: [0, 0, 0.14] },
    { geo: new THREE.CylinderGeometry(0.012, 0.012, 0.48, 6), pos: [x + 0.18, 0.23, z + 0.18], rot: [0, 0, 0.14] },
    { geo: getRoundedBox(0.32, 0.02, 0.34, 0.004, 1), pos: [x, 0.22, z] },
    // Upright tablet arm support bar on right (+Z) side
    { geo: new THREE.CylinderGeometry(0.011, 0.011, 0.3, 6), pos: [x + 0.14, 0.58, z + 0.22] }
  );
  // Cream curved writing tablet arm resting at y = 0.72
  lightLid.push({ geo: getRoundedBox(0.38, 0.022, 0.28, 0.012, 1), pos: [x + 0.18, 0.72, z + 0.14] });
}

function getWestPackingGeos(): WestPackingGeos {
  if (cachedWpGeos) return cachedWpGeos;

  const wallWhite: GeometryPart[] = [];
  const silverPipe: GeometryPart[] = [];
  const darkSteel: GeometryPart[] = [];
  const whiteParts: GeometryPart[] = [];
  const royalBlue: GeometryPart[] = [];
  const greyTotes: GeometryPart[] = [];
  const lightLid: GeometryPart[] = [];
  const cartonBrown: GeometryPart[] = [];
  const redParts: GeometryPart[] = [];
  const greenCrates: GeometryPart[] = [];
  const limeTruck: GeometryPart[] = [];
  const greenTape: GeometryPart[] = [];
  const yellowTape: GeometryPart[] = [];
  const warmWood: GeometryPart[] = [];
  const clearGlass: GeometryPart[] = [];

  // =========================================================================
  // 1. NEW FULL-HEIGHT WHITE SOUTH-WEST PARTITION WALL (Z = 19.30, X: -17.85 .. -10.25)
  // Joins seamlessly with Warehouse Simulator's existing West wall (X = -10.25) & West outer wall (-17.85) (Photo 1 & 4!)
  // =========================================================================
  const wallW = 7.72;
  const wallCx = (-17.85 + -10.25) / 2; // -14.05
  const wallH = TRAINING_CENTER.wallH;
  wallWhite.push(
    { geo: getRoundedBox(wallW, wallH, 0.22, 0.01, 1), pos: [wallCx, wallH / 2, WALL_Z] },
    // Structural concrete pilasters along West outer wall (near Side Door & near Chairs — Photo 1 & 4 right!)
    { geo: getRoundedBox(0.36, 1.05, 0.42, 0.015, 1), pos: [-17.66, 0.525, 3.35] },
    { geo: getRoundedBox(0.36, 1.05, 0.42, 0.015, 1), pos: [-17.66, 0.525, 15.55] }
  );

  // =========================================================================
  // 2. 5S FLOOR TAPE BOUNDARIES (Photo 1 & Photo 4!)
  // =========================================================================
  pushTapeBox(greenTape, PACKING_X, 11.4, 1.9, 13.7); // Continuous West Packing & QC corridor tape
  pushTapeBox(greenTape, PACKING_X, 4.45, 1.45, 1.25); // Foreground mini-truck bay
  pushTapeBox(greenTape, -15.48, 16.4, 2.1, 2.35); // Open discussion floor square in front of South wall (Photo 4!)
  pushTapeBox(yellowTape, -17.22, 4.38, 1.18, 1.72); // Yellow box framing Blue Cleaning Cabinet (Photo 1 bottom-right!)

  // =========================================================================
  // 3. PARALLEL WEST PACKING & QC INSPECTION LINE (X = -13.15, Z = 4.4 .. 17.8, facing West -X — Photos 1, 2 & 3!)
  // =========================================================================
  const px = PACKING_X;

  // 3A. Miniature Lime-Green Delivery Box Truck in "AREA PARKING TRUCK" (Z = 4.45 — Photo 1 bottom-left!)
  limeTruck.push(
    { geo: getRoundedBox(0.34, 0.34, 0.64, 0.015, 2), pos: [px, 0.26, 4.32] },
    { geo: getRoundedBox(0.32, 0.26, 0.26, 0.02, 2), pos: [px, 0.21, 4.78] }
  );
  darkSteel.push(
    { geo: getRoundedBox(0.3, 0.04, 0.88, 0.006, 1), pos: [px, 0.08, 4.46] },
    { geo: new THREE.CylinderGeometry(0.055, 0.055, 0.04, 10), pos: [px - 0.16, 0.055, 4.76], rot: [0, 0, Math.PI / 2] },
    { geo: new THREE.CylinderGeometry(0.055, 0.055, 0.04, 10), pos: [px + 0.16, 0.055, 4.76], rot: [0, 0, Math.PI / 2] },
    { geo: new THREE.CylinderGeometry(0.055, 0.055, 0.04, 10), pos: [px - 0.16, 0.055, 4.18], rot: [0, 0, Math.PI / 2] },
    { geo: new THREE.CylinderGeometry(0.055, 0.055, 0.04, 10), pos: [px + 0.16, 0.055, 4.18], rot: [0, 0, Math.PI / 2] }
  );

  // 3B. Low Blue-Deck Tote Stand + 4x2 Stacked Dark-Grey SHTS Totes + Standing Sign "AREA PARKING TRUCK" (Z = 5.75 — Photo 1!)
  pushLowBlueToteRack(silverPipe, darkSteel, royalBlue, greyTotes, px, 5.75, 0.88, 1.04, 2, 2, 2);
  silverPipe.push({ geo: new THREE.CylinderGeometry(0.014, 0.014, 0.56, 8), pos: [px, 0.28, 5.14] });
  whiteParts.push({ geo: getRoundedBox(0.48, 0.22, 0.025, 0.005, 1), pos: [px, 0.44, 5.14] });

  // 3C. Tall 3-Tier Blue-Shelf "RAK FINISH GOOD" Carton Rack (Z = 7.55 — Photo 1!)
  pushPipeBench(silverPipe, darkSteel, px, 7.55, 0.86, 1.66, 1.32, 0.22);
  for (const sy of [0.22, 0.76, 1.31]) {
    royalBlue.push({ geo: getRoundedBox(0.82, 0.03, 1.62, 0.005, 1), pos: [px, sy, 7.55] });
  }
  for (const yOff of [0.39, 0.93]) {
    for (let b = 0; b < 4; b++) {
      cartonBrown.push({ geo: getRoundedBox(0.62, 0.28, 0.34, 0.008, 1), pos: [px, yOff, 6.98 + b * 0.38] });
    }
  }

  // 3D. Red Tubular Hand-Trolley parked beside small grey-tote pallet (Z = 9.05 — Photo 1!)
  const htZ = 9.05;
  redParts.push(
    { geo: new THREE.CylinderGeometry(0.016, 0.016, 1.08, 8), pos: [px - 0.36, 0.56, htZ - 0.18], rot: [0, 0, -0.14] },
    { geo: new THREE.CylinderGeometry(0.016, 0.016, 1.08, 8), pos: [px - 0.36, 0.56, htZ + 0.18], rot: [0, 0, -0.14] },
    { geo: new THREE.CylinderGeometry(0.016, 0.016, 0.4, 8), pos: [px - 0.44, 1.08, htZ], rot: [Math.PI / 2, 0, 0] },
    { geo: getRoundedBox(0.32, 0.028, 0.42, 0.005, 1), pos: [px - 0.16, 0.1, htZ] }
  );
  darkSteel.push(
    { geo: new THREE.CylinderGeometry(0.085, 0.085, 0.04, 12), pos: [px - 0.36, 0.085, htZ - 0.23], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.085, 0.085, 0.04, 12), pos: [px - 0.36, 0.085, htZ + 0.23], rot: [Math.PI / 2, 0, 0] }
  );

  // 3E. North Side of FQ-PACKING: Low Blue-Deck Grey Tote Rack (Z = 10.05) + 2-Tier Carton/Weathered-Tote Shelf (Z = 10.95 — Photo 2 left!)
  pushLowBlueToteRack(silverPipe, darkSteel, royalBlue, greyTotes, px, 10.0, 0.84, 0.94, 2, 2, 2);
  // Tilted blue partition tags behind totes (Photo 2 far-left!)
  royalBlue.push(
    { geo: getRoundedBox(0.025, 0.16, 0.32, 0.004, 1), pos: [px + 0.36, 0.82, 9.76], rot: [0, 0, -0.22] },
    { geo: getRoundedBox(0.025, 0.16, 0.32, 0.004, 1), pos: [px + 0.36, 0.82, 10.22], rot: [0, 0, -0.22] }
  );

  // 2-tier silver-pipe side shelf with 3 printed brown cartons on top & 2 stacked off-white weathered totes below (Photo 2!)
  pushPipeBench(silverPipe, darkSteel, px, 10.95, 0.78, 0.86, 0.86, 0.16);
  cartonBrown.push(
    { geo: getRoundedBox(0.42, 0.26, 0.36, 0.008, 1), pos: [px - 0.04, 1.0, 10.74] },
    { geo: getRoundedBox(0.42, 0.24, 0.36, 0.008, 1), pos: [px - 0.04, 0.99, 11.14] },
    { geo: getRoundedBox(0.42, 0.24, 0.36, 0.008, 1), pos: [px - 0.04, 1.24, 11.14] }
  );
  lightLid.push(
    { geo: getRoundedBox(0.56, 0.22, 0.44, 0.012, 1), pos: [px, 0.29, 10.95] },
    { geo: getRoundedBox(0.56, 0.22, 0.44, 0.012, 1), pos: [px, 0.52, 10.95] }
  );

  // 3F. MAIN "FQ-PACKING" SILVER-PIPE WORKBENCH (Z = 12.15, facing West -X — Photo 2 center!)
  const fqZ = 12.15;
  pushPipeBench(silverPipe, darkSteel, px, fqZ, 0.78, 1.46, 0.86, 0.22);
  whiteParts.push({ geo: getRoundedBox(0.74, 0.028, 1.42, 0.006, 1), pos: [px, 0.865, fqZ] });
  // Tall royal-blue backboard rising along East (+X) rear of desk + vertical silver side posts
  royalBlue.push({ geo: getRoundedBox(0.04, 0.86, 1.42, 0.008, 1), pos: [px + 0.36, 1.3, fqZ] });
  silverPipe.push(
    { geo: new THREE.CylinderGeometry(0.016, 0.016, 0.92, 8), pos: [px + 0.36, 1.32, fqZ - 0.7] },
    { geo: new THREE.CylinderGeometry(0.016, 0.016, 0.92, 8), pos: [px + 0.36, 1.32, fqZ + 0.7] },
    { geo: new THREE.CylinderGeometry(0.015, 0.015, 1.42, 8), pos: [px + 0.36, 1.75, fqZ], rot: [Math.PI / 2, 0, 0] }
  );
  // Desktop accessories: Black LCD Monitor + grey keyboard tray (South), white clamp gooseneck lamp (Center), thermal label printer & tape dispenser!
  darkSteel.push(
    { geo: getRoundedBox(0.05, 0.44, 0.56, 0.012, 1), pos: [px + 0.22, 1.62, fqZ + 0.38] },
    { geo: getRoundedBox(0.24, 0.045, 0.58, 0.01, 1), pos: [px + 0.16, 1.28, fqZ + 0.38] },
    // Thermal barcode label printer + stapler + dark tape tray on desktop
    { geo: getRoundedBox(0.26, 0.22, 0.24, 0.015, 1), pos: [px + 0.14, 0.98, fqZ + 0.42] },
    { geo: getRoundedBox(0.18, 0.12, 0.28, 0.01, 1), pos: [px + 0.16, 0.93, fqZ + 0.02] },
    { geo: getRoundedBox(0.24, 0.14, 0.12, 0.01, 1), pos: [px + 0.14, 0.94, fqZ - 0.52] }
  );
  whiteParts.push(
    // White cone clamp lamp + tape roll on desktop
    { geo: new THREE.ConeGeometry(0.085, 0.16, 12), pos: [px + 0.24, 1.54, fqZ - 0.12], rot: [0, 0, -0.35] },
    { geo: new THREE.CylinderGeometry(0.055, 0.055, 0.06, 12), pos: [px + 0.16, 0.94, fqZ - 0.06], rot: [0, 0, Math.PI / 2] }
  );
  // Lower under-desk frame: front blue step tray (North) & Red slatted scrap crate "AREA BOX NG SCRAP" (South)
  pushPipeBench(silverPipe, darkSteel, px - 0.36, fqZ - 0.38, 0.34, 0.52, 0.64, 0.14);
  royalBlue.push({ geo: getRoundedBox(0.3, 0.028, 0.48, 0.005, 1), pos: [px - 0.36, 0.15, fqZ - 0.38] });
  redParts.push({ geo: getRoundedBox(0.46, 0.24, 0.48, 0.012, 1), pos: [px - 0.06, 0.34, fqZ + 0.36] });

  // 3G. SHARED BRIDGE RACK WITH STACKED LIDDED GREY/CHARCOAL TOTES (Z = 13.55 — Photo 2 right & Photo 3 left!)
  pushPipeBench(silverPipe, darkSteel, px, 13.55, 0.82, 1.24, 0.86, 0.16);
  for (const dz of [-0.3, 0.3]) {
    for (let st = 0; st < 2; st++) {
      darkSteel.push({ geo: getRoundedBox(0.58, 0.22, 0.48, 0.012, 1), pos: [px, 0.28 + st * 0.25, 13.55 + dz] });
      lightLid.push({ geo: getRoundedBox(0.61, 0.04, 0.51, 0.008, 1), pos: [px, 0.405 + st * 0.25, 13.55 + dz] });
    }
  }
  // Upper lidded tote resting atop bridge rack
  darkSteel.push({ geo: getRoundedBox(0.58, 0.22, 0.5, 0.012, 1), pos: [px, 0.99, 13.38] });
  lightLid.push({ geo: getRoundedBox(0.61, 0.04, 0.53, 0.008, 1), pos: [px, 1.115, 13.38] });

  // 3H. MAIN "QC INSPECTION / BOX NG SCRAP" SILVER-PIPE WORKBENCH (Z = 14.95, facing West -X — Photo 3 center!)
  const qcZ = 14.95;
  pushPipeBench(silverPipe, darkSteel, px, qcZ, 0.78, 1.46, 0.86, 0.22);
  whiteParts.push({ geo: getRoundedBox(0.74, 0.028, 1.42, 0.006, 1), pos: [px, 0.865, qcZ] });
  royalBlue.push({ geo: getRoundedBox(0.04, 0.86, 1.42, 0.008, 1), pos: [px + 0.36, 1.3, qcZ] });
  silverPipe.push(
    { geo: new THREE.CylinderGeometry(0.016, 0.016, 0.92, 8), pos: [px + 0.36, 1.32, qcZ - 0.7] },
    { geo: new THREE.CylinderGeometry(0.016, 0.016, 0.92, 8), pos: [px + 0.36, 1.32, qcZ + 0.7] },
    { geo: new THREE.CylinderGeometry(0.015, 0.015, 1.42, 8), pos: [px + 0.36, 1.75, qcZ], rot: [Math.PI / 2, 0, 0] }
  );
  // Desktop accessories: Black LCD Monitor + keyboard tray + folded white laptop + 2 white clamp desk lamps!
  darkSteel.push(
    { geo: getRoundedBox(0.05, 0.44, 0.56, 0.012, 1), pos: [px + 0.22, 1.62, qcZ + 0.22] },
    { geo: getRoundedBox(0.24, 0.045, 0.58, 0.01, 1), pos: [px + 0.16, 1.28, qcZ + 0.22] }
  );
  whiteParts.push(
    { geo: getRoundedBox(0.32, 0.032, 0.42, 0.006, 1), pos: [px + 0.14, 0.9, qcZ + 0.22] },
    { geo: new THREE.ConeGeometry(0.085, 0.16, 12), pos: [px + 0.24, 1.56, qcZ - 0.48], rot: [0, 0, -0.3] },
    { geo: new THREE.ConeGeometry(0.075, 0.14, 12), pos: [px + 0.22, 1.18, qcZ + 0.64], rot: [0.35, 0, -0.3] }
  );
  // Under-desk: tall royal-blue scrap bin (North) + red scrap crate topped with weathered grey lid (South)
  royalBlue.push({ geo: getRoundedBox(0.42, 0.56, 0.44, 0.012, 1), pos: [px - 0.12, 0.34, qcZ - 0.42] });
  redParts.push({ geo: getRoundedBox(0.48, 0.24, 0.46, 0.012, 1), pos: [px - 0.04, 0.35, qcZ + 0.24] });
  lightLid.push({ geo: getRoundedBox(0.51, 0.04, 0.49, 0.008, 1), pos: [px - 0.04, 0.485, qcZ + 0.24] });

  // Side silver-pipe shelf holding 1 weathered white lidded tote (Z = 16.08 — Photo 3 right-center!)
  pushPipeBench(silverPipe, darkSteel, px, 16.08, 0.72, 0.72, 0.86, 0.22);
  lightLid.push({ geo: getRoundedBox(0.54, 0.24, 0.48, 0.012, 1), pos: [px, 0.99, 16.08] });

  // 3I. Low Blue-Deck Stand holding 6 stacks of dark-grey "SAGA PLATING" totes (Z = 17.42 — Photo 3 far-right!)
  pushLowBlueToteRack(silverPipe, darkSteel, royalBlue, greyTotes, px, 17.42, 0.88, 1.38, 2, 3, 2);

  // =========================================================================
  // 4. SOUTH-WEST PARTITION WALL TRAINING ZONE (Z = 19.30, X = -17.85 .. -10.25, facing North -Z — Photo 4!)
  // =========================================================================
  // 4A. Left: Wall-Mounted Black Flatscreen TV (X = -11.08) + Euro Wood Pallet w/ Royal-Blue Polybox Stacks (Photo 4 left!)
  darkSteel.push({ geo: getRoundedBox(1.06, 0.64, 0.06, 0.015, 2), pos: [-11.08, 2.08, WALL_Z - 0.15] });
  warmWood.push({ geo: getRoundedBox(1.28, 0.11, 0.72, 0.01, 1), pos: [-11.15, 0.06, 18.68] });
  for (const bx of [-11.58, -10.72]) {
    for (let st = 0; st < 4; st++) {
      royalBlue.push({ geo: getRoundedBox(0.38, 0.24, 0.54, 0.012, 1), pos: [bx, 0.24 + st * 0.25, 18.68] });
    }
    lightLid.push({ geo: getRoundedBox(0.4, 0.035, 0.56, 0.006, 1), pos: [bx, 1.135, 18.68] });
  }
  for (let st = 0; st < 2; st++) {
    royalBlue.push({ geo: getRoundedBox(0.38, 0.24, 0.5, 0.012, 1), pos: [-11.15, 0.24 + st * 0.25, 18.68] });
  }
  lightLid.push({ geo: getRoundedBox(0.4, 0.035, 0.52, 0.006, 1), pos: [-11.15, 0.635, 18.68] });

  // 4B. Center-Left: Slim Silver-Pipe Die-Setup Showcase Table + 2 Mechanical Fixtures + Royal-Blue 4-Panel Board + 12-Pocket Organizer (X = -13.15 — Photo 4!)
  const dsX = -13.15;
  const dsZ = 18.74;
  pushPipeBench(silverPipe, darkSteel, dsX, dsZ, 2.08, 0.64, 0.86, 0.14);
  silverPipe.push(
    { geo: new THREE.CylinderGeometry(0.016, 0.016, 0.86, 8), pos: [dsX, 0.43, dsZ - 0.29] },
    { geo: new THREE.CylinderGeometry(0.016, 0.016, 0.86, 8), pos: [dsX, 0.43, dsZ + 0.29] }
  );
  whiteParts.push({ geo: getRoundedBox(2.04, 0.028, 0.6, 0.006, 1), pos: [dsX, 0.865, dsZ] });
  darkSteel.push(
    { geo: getRoundedBox(0.56, 0.1, 0.36, 0.008, 1), pos: [dsX + 0.55, 0.93, dsZ - 0.04] },
    { geo: getRoundedBox(0.22, 0.22, 0.2, 0.01, 1), pos: [dsX + 0.6, 1.07, dsZ - 0.04] },
    { geo: getRoundedBox(0.48, 0.12, 0.34, 0.008, 1), pos: [dsX - 0.1, 0.94, dsZ - 0.04] },
    { geo: getRoundedBox(0.16, 0.18, 0.18, 0.008, 1), pos: [dsX - 0.06, 1.07, dsZ - 0.04] }
  );
  silverPipe.push(
    { geo: new THREE.CylinderGeometry(0.02, 0.02, 0.46, 10), pos: [dsX + 0.48, 1.04, dsZ - 0.04], rot: [0, 0, Math.PI / 2] },
    { geo: new THREE.CylinderGeometry(0.016, 0.016, 0.26, 8), pos: [dsX + 0.72, 1.11, dsZ - 0.04] }
  );
  royalBlue.push(
    { geo: getRoundedBox(0.42, 0.12, 0.32, 0.008, 1), pos: [dsX - 0.72, 0.94, dsZ - 0.04] },
    { geo: getRoundedBox(2.04, 0.78, 0.045, 0.008, 1), pos: [dsX, 1.26, dsZ + 0.31] },
    { geo: getRoundedBox(0.96, 0.72, 0.035, 0.008, 1), pos: [dsX - 0.1, 2.08, WALL_Z - 0.13] }
  );

  // 4C. Center-Right: Large Wall-Mounted Whiteboard Frame + Low 2-Tier Bag/Book/Green-Crate Rack underneath (X = -15.48 — Photo 4!)
  const wbX = -15.48;
  silverPipe.push({ geo: getRoundedBox(2.16, 1.36, 0.04, 0.008, 1), pos: [wbX, 1.88, WALL_Z - 0.13] });
  pushPipeBench(silverPipe, darkSteel, wbX, 18.78, 1.76, 0.56, 0.78, 0.14);
  whiteParts.push(
    { geo: getRoundedBox(1.72, 0.026, 0.52, 0.005, 1), pos: [wbX, 0.785, 18.78] },
    { geo: getRoundedBox(1.72, 0.026, 0.52, 0.005, 1), pos: [wbX, 0.145, 18.78] }
  );
  darkSteel.push(
    { geo: getRoundedBox(0.34, 0.42, 0.24, 0.05, 2), pos: [wbX + 0.44, 1.0, 18.8] },
    { geo: getRoundedBox(0.34, 0.42, 0.24, 0.05, 2), pos: [wbX + 0.08, 1.0, 18.8] }
  );
  lightLid.push(
    { geo: getRoundedBox(0.38, 0.12, 0.3, 0.008, 1), pos: [wbX - 0.34, 0.86, 18.78] },
    { geo: getRoundedBox(0.34, 0.1, 0.28, 0.008, 1), pos: [wbX - 0.66, 0.85, 18.78] }
  );
  greenCrates.push(
    { geo: getRoundedBox(0.38, 0.28, 0.38, 0.012, 1), pos: [wbX + 0.56, 0.3, 18.78] },
    { geo: getRoundedBox(0.38, 0.28, 0.38, 0.012, 1), pos: [wbX + 0.14, 0.3, 18.78] }
  );
  greyTotes.push({ geo: getRoundedBox(0.4, 0.24, 0.36, 0.012, 1), pos: [wbX - 0.42, 0.28, 18.78] });

  // =========================================================================
  // 5. WEST OUTER WALL PROPS (X = -17.85, facing East +X — Photo 1 right & Photo 4 far-right!)
  // =========================================================================
  // 5A. Royal-Blue & Glass-Fronted "LEMARI ALAT KEBERSIHAN" Cabinet flush on West Wall inside Yellow Box (Z = 4.38 — Photo 1!)
  const clX = -17.34;
  const clZ = 4.38;
  royalBlue.push({ geo: getRoundedBox(0.56, 1.88, 1.02, 0.015, 2), pos: [clX, 0.94, clZ] });
  whiteParts.push(
    { geo: getRoundedBox(0.05, 1.88, 0.06, 0.006, 1), pos: [clX + 0.28, 0.94, clZ - 0.48] },
    { geo: getRoundedBox(0.05, 1.88, 0.06, 0.006, 1), pos: [clX + 0.28, 0.94, clZ] },
    { geo: getRoundedBox(0.05, 1.88, 0.06, 0.006, 1), pos: [clX + 0.28, 0.94, clZ + 0.48] },
    { geo: getRoundedBox(0.05, 0.06, 1.02, 0.006, 1), pos: [clX + 0.28, 1.86, clZ] },
    { geo: getRoundedBox(0.05, 0.06, 1.02, 0.006, 1), pos: [clX + 0.28, 0.04, clZ] }
  );
  clearGlass.push({ geo: new THREE.BoxGeometry(0.018, 1.76, 0.9), pos: [clX + 0.29, 0.95, clZ] });
  // Internal mop & broom handles + twin black door handles
  silverPipe.push(
    { geo: new THREE.CylinderGeometry(0.014, 0.014, 1.38, 6), pos: [clX + 0.08, 0.78, clZ - 0.2], rot: [0.06, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.014, 0.014, 1.38, 6), pos: [clX + 0.08, 0.78, clZ + 0.2], rot: [-0.07, 0, 0] }
  );
  darkSteel.push(
    { geo: getRoundedBox(0.04, 0.16, 0.03, 0.005, 1), pos: [clX + 0.31, 0.96, clZ - 0.06] },
    { geo: getRoundedBox(0.04, 0.16, 0.03, 0.005, 1), pos: [clX + 0.31, 0.96, clZ + 0.06] }
  );

  // 5B. 3 Black Folding Classroom Chairs with Cream Writing Tablet Arms along West Wall (Z = 16.5, 17.4, 18.3 — Photo 4 far-right!)
  for (const cz of [16.5, 17.4, 18.3]) {
    pushTabletArmChair(darkSteel, lightLid, -16.95, cz);
  }
  // White papers resting on middle chair's tablet arm
  whiteParts.push({ geo: getRoundedBox(0.28, 0.012, 0.22, 0.002, 1), pos: [-16.77, 0.738, 17.54], rot: [0, 0.14, 0] });

  cachedWpGeos = {
    wallWhite: mergeTransformedGeometries(wallWhite),
    silverPipe: mergeTransformedGeometries(silverPipe),
    darkSteel: mergeTransformedGeometries(darkSteel),
    whiteParts: mergeTransformedGeometries(whiteParts),
    royalBlue: mergeTransformedGeometries(royalBlue),
    greyTotes: mergeTransformedGeometries(greyTotes),
    lightLid: mergeTransformedGeometries(lightLid),
    cartonBrown: mergeTransformedGeometries(cartonBrown),
    redParts: mergeTransformedGeometries(redParts),
    greenCrates: mergeTransformedGeometries(greenCrates),
    limeTruck: mergeTransformedGeometries(limeTruck),
    greenTape: mergeTransformedGeometries(greenTape),
    yellowTape: mergeTransformedGeometries(yellowTape),
    warmWood: mergeTransformedGeometries(warmWood),
    clearGlass: mergeTransformedGeometries(clearGlass),
  };
  return cachedWpGeos;
}

export const TrainingWestPackingAndWallZone = memo(function TrainingWestPackingAndWallZone() {
  const geos = useMemo(() => getWestPackingGeos(), []);

  const tex = useMemo(
    () => ({
      aktivitas1: getTcAktivitasTrainingBoardTexture(1),
      aktivitas2: getTcAktivitasTrainingBoardTexture(2),
      setupDie: getTcSetupDieBoardTexture(),
      pocketOrg: getTcPocketOrganizerTexture(),
      hdBanner: getTcHdTrainingBannerTexture(),
      whiteboard: getTcWhiteboardNotesTexture(),
      lblParking: getTcSmallLabelTexture('AREA PARKING TRUCK', '', '#f8fafc', '#1e293b', '#94a3b8'),
      lblFqPacking: getTcSmallLabelTexture('FQ-PACKING', '', '#f8fafc', '#0f172a', '#cbd5e1'),
      lblTempatAtk: getTcSmallLabelTexture('TEMPAT ATK', '', '#facc15', '#0f172a', '#ca8a04'),
      lblAreaNg: getTcSmallLabelTexture('AREA BOX NG', 'SCRAP', '#f8fafc', '#dc2626', '#cbd5e1'),
      lblBoxNg: getTcSmallLabelTexture('BOX NG SCRAP', '', '#f8fafc', '#dc2626', '#cbd5e1'),
      lblLemari: getTcSmallLabelTexture('LEMARI ALAT', 'KEBERSIHAN', '#f8fafc', '#1e293b', '#64748b'),
    }),
    []
  );

  const mats = useMemo(
    () => ({
      wallWhite: new THREE.MeshStandardMaterial({ color: 0xf1f4f8, roughness: 0.62, metalness: 0.04 }),
      royalBlue: new THREE.MeshPhysicalMaterial({ color: 0x1d4ed8, roughness: 0.34, clearcoat: 0.3 }),
      greyTotes: new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.52, metalness: 0.08 }),
      lightLid: new THREE.MeshStandardMaterial({ color: 0xd6d3c9, roughness: 0.56 }),
      cartonBrown: new THREE.MeshStandardMaterial({ color: 0x9c8265, roughness: 0.78 }),
      greenCrates: new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.44 }),
      limeTruck: new THREE.MeshPhysicalMaterial({ color: 0xa3c940, roughness: 0.36, clearcoat: 0.35 }),
      greenTape: new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.46 }),
      warmWood: new THREE.MeshStandardMaterial({ color: 0x946b42, roughness: 0.72 }),
      clearGlass: new THREE.MeshPhysicalMaterial({
        color: 0xe0f2fe,
        roughness: 0.08,
        metalness: 0.06,
        clearcoat: 0.9,
        transparent: true,
        opacity: 0.25,
        depthWrite: false,
      }),
      tvScreen: new THREE.MeshPhysicalMaterial({
        color: 0x11161d,
        roughness: 0.14,
        metalness: 0.16,
        clearcoat: 0.85,
      }),
    }),
    []
  );

  return (
    <group name="training-west-packing-and-wall-zone">
      {/* Merged Static Geometry Meshes (lean draw calls) */}
      <mesh geometry={geos.wallWhite} material={mats.wallWhite} castShadow receiveShadow />
      <mesh geometry={geos.greenTape} material={mats.greenTape} receiveShadow />
      <mesh geometry={geos.yellowTape} material={MATS.safetyYellow} receiveShadow />
      <mesh geometry={geos.silverPipe} material={MATS.silverMetal} />
      <mesh geometry={geos.darkSteel} material={MATS.darkSteel} castShadow receiveShadow />
      <mesh geometry={geos.whiteParts} material={MATS.panelWhite} receiveShadow />
      <mesh geometry={geos.royalBlue} material={mats.royalBlue} castShadow receiveShadow />
      <mesh geometry={geos.greyTotes} material={mats.greyTotes} receiveShadow />
      <mesh geometry={geos.lightLid} material={mats.lightLid} />
      <mesh geometry={geos.cartonBrown} material={mats.cartonBrown} receiveShadow />
      <mesh geometry={geos.redParts} material={MATS.accentRed} />
      <mesh geometry={geos.greenCrates} material={mats.greenCrates} />
      <mesh geometry={geos.limeTruck} material={mats.limeTruck} />
      <mesh geometry={geos.warmWood} material={mats.warmWood} receiveShadow />
      <mesh geometry={geos.clearGlass} material={mats.clearGlass} />

      {/* LABELS ALONG WEST PACKING & QC INSPECTION LINE */}
      {/* "AREA PARKING TRUCK" sign facing North (-Z) toward Side Door corridor (Photo 1!) */}
      <mesh position={[PACKING_X, 0.44, 5.125]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[0.44, 0.18]} />
        <meshStandardMaterial map={tex.lblParking} roughness={0.34} />
      </mesh>
      {/* FQ-PACKING hanging banner + TEMPAT ATK + AREA BOX NG SCRAP facing West (-X, Photo 2!) */}
      <mesh position={[PACKING_X + 0.325, 1.5, 11.75]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[0.42, 0.34]} />
        <meshStandardMaterial map={tex.lblFqPacking} roughness={0.34} />
      </mesh>
      <mesh position={[PACKING_X - 0.4, 0.62, 12.42]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[0.32, 0.085]} />
        <meshStandardMaterial map={tex.lblTempatAtk} roughness={0.34} />
      </mesh>
      <mesh position={[PACKING_X - 0.4, 0.16, 12.5]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[0.32, 0.13]} />
        <meshStandardMaterial map={tex.lblAreaNg} roughness={0.34} />
      </mesh>
      {/* QC INSPECTION "BOX NG SCRAP" facing West (-X, Photo 3!) */}
      <mesh position={[PACKING_X - 0.4, 0.79, 15.22]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[0.36, 0.12]} />
        <meshStandardMaterial map={tex.lblBoxNg} roughness={0.34} />
      </mesh>

      {/* SOUTH-WEST PARTITION WALL GRAPHICS (Z = 19.30, facing North -Z — Photo 4!) */}
      {/* Wall-Mounted TV Screen */}
      <mesh position={[-11.08, 2.08, WALL_Z - 0.185]} rotation={[0, Math.PI, 0]} material={mats.tvScreen}>
        <planeGeometry args={[0.98, 0.56]} />
      </mesh>
      {/* 4-Panel "TR DAN SETUP DIE ROLLING" Board on Showcase Table */}
      <mesh position={[-13.15, 1.26, 19.02]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[1.98, 0.72]} />
        <meshStandardMaterial map={tex.setupDie} roughness={0.32} />
      </mesh>
      {/* 12-Pocket Hanging Parts Organizer Board above Showcase Table */}
      <mesh position={[-13.25, 2.08, WALL_Z - 0.15]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[0.9, 0.66]} />
        <meshStandardMaterial map={tex.pocketOrg} roughness={0.34} />
      </mesh>
      {/* Large Wall-Mounted Whiteboard with Technical Notes & Sketches */}
      <mesh position={[-15.48, 1.88, WALL_Z - 0.155]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[2.08, 1.28]} />
        <meshStandardMaterial map={tex.whiteboard} roughness={0.36} />
      </mesh>

      {/* WEST OUTER WALL GRAPHICS (X = -17.85, facing East +X — Photo 1 & 4 right!) */}
      {/* Checklist paper taped onto Cleaning Cabinet glass door */}
      <mesh position={[-17.04, 1.54, 4.38]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.36, 0.24]} />
        <meshStandardMaterial map={tex.lblLemari} roughness={0.36} />
      </mesh>
      {/* High Horizontal "HUMAN DEVELOPMENT TRAINING CENTER" Banner */}
      <mesh position={[-17.74, 3.65, 11.4]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[3.9, 1.06]} />
        <meshStandardMaterial map={tex.hdBanner} roughness={0.34} />
      </mesh>
      {/* 2 Large Royal-Blue "Aktivitas Training" Wall Photo Gallery Boards */}
      <mesh position={[-17.74, 2.02, 13.7]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[2.55, 1.62]} />
        <meshStandardMaterial map={tex.aktivitas2} roughness={0.32} />
      </mesh>
      <mesh position={[-17.74, 2.02, 17.3]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[2.65, 1.62]} />
        <meshStandardMaterial map={tex.aktivitas1} roughness={0.32} />
      </mesh>
    </group>
  );
});
