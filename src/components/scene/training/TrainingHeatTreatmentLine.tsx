import { memo, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { usePlantStore } from '../../../store/usePlantStore';
import { GeometryPart, mergeTransformedGeometries } from '../../../three/geometryUtils';
import { MATS, getRoundedBox } from '../../../three/materials';
import {
  getTcDumpFeederPlateTexture,
  getTcHeatTreatPanelTexture,
  getTcHeatTreatPosterTexture,
  getTcHtTagTexture,
  getTcSmallLabelTexture,
  getTcYellowPerforatedTexture,
} from '../../../three/textures';

// Miniature Heat Treatment Simulator Line (Quenching + Tempering + 3-Cabinet Control Panel Bank)
// Situated in front of the Shoe Rack & across the center aisle from the Robot Cell
// (North-Left Wing of Ruang Training Mesin, X: -12.6 .. -5.8, Z: +3.2 .. +18.2)
const LINE_X = -9.6; // Long simulator platform centerline (facing East +X toward Robot Cell!)
const LINE_Z_START = 6.9; // North end (Dump Feeder)
const LINE_Z_END = 18.1; // South end (Tempering discharge)
const LINE_LEN = LINE_Z_END - LINE_Z_START; // 11.2 m
const LINE_CZ = (LINE_Z_START + LINE_Z_END) / 2; // 12.5
const DECK_Y = 0.44;

interface HeatTreatGeos {
  silverPipe: THREE.BufferGeometry;
  charcoalSteel: THREE.BufferGeometry;
  deckGrey: THREE.BufferGeometry;
  whiteParts: THREE.BufferGeometry;
  greenCrates: THREE.BufferGeometry;
  greenTape: THREE.BufferGeometry;
  limeTruck: THREE.BufferGeometry;
  redCrate: THREE.BufferGeometry;
  royalBlue: THREE.BufferGeometry;
  cartonBrown: THREE.BufferGeometry;
  darkBlack: THREE.BufferGeometry;
  clearGlass: THREE.BufferGeometry;
}

let cachedHtGeos: HeatTreatGeos | null = null;

function pushGreenTapeRect(
  greenTape: GeometryPart[],
  cx: number,
  cz: number,
  w: number,
  d: number,
  t = 0.085
) {
  greenTape.push(
    { geo: getRoundedBox(w + t, 0.016, t, 0.003, 1), pos: [cx, 0.012, cz - d / 2] },
    { geo: getRoundedBox(w + t, 0.016, t, 0.003, 1), pos: [cx, 0.012, cz + d / 2] },
    { geo: getRoundedBox(t, 0.016, d, 0.003, 1), pos: [cx - w / 2, 0.012, cz] },
    { geo: getRoundedBox(t, 0.016, d, 0.003, 1), pos: [cx + w / 2, 0.012, cz] }
  );
}

function getHeatTreatGeos(): HeatTreatGeos {
  if (cachedHtGeos) return cachedHtGeos;

  const silverPipe: GeometryPart[] = [];
  const charcoalSteel: GeometryPart[] = [];
  const deckGrey: GeometryPart[] = [];
  const whiteParts: GeometryPart[] = [];
  const greenCrates: GeometryPart[] = [];
  const greenTape: GeometryPart[] = [];
  const limeTruck: GeometryPart[] = [];
  const redCrate: GeometryPart[] = [];
  const royalBlue: GeometryPart[] = [];
  const cartonBrown: GeometryPart[] = [];
  const darkBlack: GeometryPart[] = [];
  const clearGlass: GeometryPart[] = [];

  // 1. DARK-GREEN 5S FLOOR BOUNDARY TAPE LINES + FLOOR CONDUIT PIPE FROM CABINETS TO PLATFORM
  pushGreenTapeRect(greenTape, -11.35, 3.35, 1.55, 1.15); // Mini green box truck bay
  pushGreenTapeRect(greenTape, -8.85, 12.5, 4.4, 12.4); // Main Heat Treatment simulator staging border
  // Low white/silver floor power trunking conduit running from Control Cabinets to TV & Platform (Photo 1 bottom-right!)
  silverPipe.push(
    { geo: getRoundedBox(4.3, 0.04, 0.06, 0.006, 1), pos: [-8.1, 0.025, 4.45] },
    { geo: getRoundedBox(0.06, 0.04, 2.55, 0.006, 1), pos: [-10.22, 0.025, 5.72] }
  );

  // 2. 3-CABINET DARK-CHARCOAL HEAT TREATMENT CONTROL PANEL BANK (in front of Shoe Rack, Z = 3.55, facing South +Z!)
  const cabZ = 3.55;
  const cabXs = [-9.05, -7.95, -6.85];
  cabXs.forEach((cx) => {
    charcoalSteel.push({ geo: getRoundedBox(1.04, 1.5, 0.48, 0.015, 2), pos: [cx, 1.23, cabZ] });
    for (const dx of [-0.46, 0.46]) {
      for (const dz of [-0.18, 0.18]) {
        silverPipe.push({ geo: new THREE.CylinderGeometry(0.018, 0.018, 0.48, 8), pos: [cx + dx, 0.24, cabZ + dz] });
        darkBlack.push({ geo: new THREE.CylinderGeometry(0.025, 0.025, 0.024, 8), pos: [cx + dx, 0.016, cabZ + dz] });
      }
    }
    whiteParts.push({ geo: getRoundedBox(0.28, 0.28, 0.04, 0.008, 1), pos: [cx, 0.72, cabZ + 0.248] });
    darkBlack.push(
      { geo: getRoundedBox(0.18, 0.18, 0.02, 0.004, 1), pos: [cx, 0.72, cabZ + 0.265] },
      { geo: getRoundedBox(0.035, 0.14, 0.05, 0.006, 1), pos: [cx - 0.45, 1.18, cabZ + 0.26] }
    );
    for (const hy of [0.76, 1.24, 1.72]) {
      silverPipe.push({ geo: getRoundedBox(0.022, 0.08, 0.03, 0.004, 1), pos: [cx + 0.51, hy, cabZ + 0.24] });
    }
  });
  whiteParts.push({ geo: getRoundedBox(0.32, 0.04, 0.09, 0.006, 1), pos: [-9.25, 0.03, cabZ + 0.06] });

  // 3. MINIATURE LIME-GREEN BOX DELIVERY TRUCK (Photo 1 bottom-right!)
  const tx = -11.35;
  const tz = 3.35;
  limeTruck.push(
    { geo: getRoundedBox(0.64, 0.34, 0.32, 0.015, 2), pos: [tx - 0.12, 0.26, tz] },
    { geo: getRoundedBox(0.26, 0.26, 0.3, 0.02, 2), pos: [tx + 0.34, 0.21, tz] }
  );
  darkBlack.push(
    { geo: getRoundedBox(0.88, 0.04, 0.28, 0.006, 1), pos: [tx + 0.02, 0.08, tz] },
    { geo: new THREE.CylinderGeometry(0.055, 0.055, 0.04, 12), pos: [tx + 0.32, 0.055, tz - 0.15], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.055, 0.055, 0.04, 12), pos: [tx + 0.32, 0.055, tz + 0.15], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.055, 0.055, 0.04, 12), pos: [tx - 0.26, 0.055, tz - 0.15], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.055, 0.055, 0.04, 12), pos: [tx - 0.26, 0.055, tz + 0.15], rot: [Math.PI / 2, 0, 0] }
  );

  // 4. STANDING BLACK DISPLAY TV + 8-CRATE GREEN DOLLY (3+3+2) + GREY TOTES + CLEANING CABINET + CARTON RACK (Photo 1!)
  // Standing Black TV facing East (+X) at X = -10.75, Z = 5.55
  const tvX = -10.75;
  const tvZ = 5.55;
  darkBlack.push(
    { geo: getRoundedBox(0.56, 0.04, 0.92, 0.01, 1), pos: [tvX, 0.04, tvZ] },
    { geo: getRoundedBox(0.08, 1.48, 0.12, 0.01, 1), pos: [tvX, 0.78, tvZ] },
    { geo: getRoundedBox(0.42, 0.03, 0.68, 0.008, 1), pos: [tvX + 0.08, 0.68, tvZ] },
    { geo: getRoundedBox(0.06, 0.86, 1.44, 0.02, 2), pos: [tvX + 0.04, 1.56, tvZ] }
  );

  // Stacked Grey Plastic Totes resting on a low blue-deck shelf right under/behind TV (Photo 1!)
  royalBlue.push({ geo: getRoundedBox(0.76, 0.04, 0.94, 0.006, 1), pos: [-11.35, 0.26, 5.65] });
  for (const dz of [-0.22, 0.22]) {
    for (let st = 0; st < 2; st++) {
      deckGrey.push({ geo: getRoundedBox(0.48, 0.22, 0.36, 0.012, 1), pos: [-11.35, 0.39 + st * 0.23, 5.65 + dz] });
    }
  }

  // Blue-and-White Glass-Fronted "LEMARI ALAT KEBERSIHAN" Cabinet behind TV (X = -12.15, Z = 5.45 — Photo 1 & 2!)
  const clX = -12.15;
  const clZ = 5.45;
  royalBlue.push(
    { geo: getRoundedBox(0.48, 1.88, 0.96, 0.015, 2), pos: [clX, 0.94, clZ] }
  );
  whiteParts.push(
    { geo: getRoundedBox(0.05, 1.88, 0.06, 0.006, 1), pos: [clX + 0.24, 0.94, clZ - 0.45] },
    { geo: getRoundedBox(0.05, 1.88, 0.06, 0.006, 1), pos: [clX + 0.24, 0.94, clZ] },
    { geo: getRoundedBox(0.05, 1.88, 0.06, 0.006, 1), pos: [clX + 0.24, 0.94, clZ + 0.45] },
    { geo: getRoundedBox(0.05, 0.06, 0.96, 0.006, 1), pos: [clX + 0.24, 1.86, clZ] },
    { geo: getRoundedBox(0.05, 0.06, 0.96, 0.006, 1), pos: [clX + 0.24, 0.04, clZ] }
  );
  clearGlass.push({ geo: new THREE.BoxGeometry(0.016, 1.76, 0.86), pos: [clX + 0.25, 0.95, clZ] });
  // Broom & mop handles visible inside glass cleaning cabinet
  silverPipe.push(
    { geo: new THREE.CylinderGeometry(0.014, 0.014, 1.32, 6), pos: [clX + 0.08, 0.78, clZ - 0.18], rot: [0.06, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.014, 0.014, 1.32, 6), pos: [clX + 0.08, 0.78, clZ + 0.18], rot: [-0.08, 0, 0] }
  );

  // 8-Crate Green Industrial Crate Dolly (3+3+2 columns with white label pockets! Photo 1 foreground-right!)
  const gcX = -9.65;
  const gcZ = 5.95;
  silverPipe.push({ geo: getRoundedBox(1.38, 0.04, 0.56, 0.008, 1), pos: [gcX, 0.12, gcZ] });
  for (const dx of [-0.62, 0.62]) {
    for (const dz of [-0.22, 0.22]) {
      darkBlack.push({ geo: new THREE.CylinderGeometry(0.036, 0.036, 0.032, 10), pos: [gcX + dx, 0.04, gcZ + dz], rot: [0, 0, Math.PI / 2] });
    }
  }
  const crateCols: Array<[number, number]> = [
    [-0.44, 2],
    [0.0, 3],
    [0.44, 3],
  ];
  for (const [dx, stacks] of crateCols) {
    for (let st = 0; st < stacks; st++) {
      const cy = 0.27 + st * 0.265;
      greenCrates.push({ geo: getRoundedBox(0.39, 0.25, 0.44, 0.015, 2), pos: [gcX + dx, cy, gcZ] });
      // White label card pocket on front of each green crate
      whiteParts.push({ geo: getRoundedBox(0.11, 0.075, 0.014, 0.002, 1), pos: [gcX + dx, cy, gcZ + 0.222] });
    }
  }

  // 2-Tier Carton Box Rack "RAK FINISH GOOD" behind North Dump Feeder (X = -11.45, Z = 7.75 — Photo 1 & 2!)
  const crX = -11.45;
  const crZ = 7.75;
  for (const dx of [-0.36, 0.36]) {
    for (const dz of [-0.88, 0.88]) {
      silverPipe.push({ geo: new THREE.CylinderGeometry(0.016, 0.016, 1.24, 8), pos: [crX + dx, 0.62, crZ + dz] });
    }
  }
  royalBlue.push(
    { geo: getRoundedBox(0.74, 0.035, 1.82, 0.006, 1), pos: [crX, 1.24, crZ] },
    { geo: getRoundedBox(0.74, 0.035, 1.82, 0.006, 1), pos: [crX, 0.68, crZ] },
    { geo: getRoundedBox(0.74, 0.035, 1.82, 0.006, 1), pos: [crX, 0.16, crZ] }
  );
  for (const yOff of [0.33, 0.85]) {
    for (let b = 0; b < 5; b++) {
      cartonBrown.push({ geo: getRoundedBox(0.56, 0.28, 0.3, 0.008, 1), pos: [crX, yOff, crZ - 0.66 + b * 0.33] });
    }
  }

  // 5. CONTINUOUS RAISED DUAL-RAIL SILVER-ALUMINUM-PIPE PLATFORM DECK (11.2 m long, Z: 6.9 .. 18.1, X = LINE_X)
  const platW = 1.48;
  deckGrey.push({ geo: getRoundedBox(platW, 0.045, LINE_LEN, 0.01, 1), pos: [LINE_X, DECK_Y, LINE_CZ] });
  // Upper + lower twin brushed-aluminum extrusion skirt rails (matching Photo 1 & 2!)
  for (const ry of [DECK_Y, DECK_Y - 0.075]) {
    silverPipe.push(
      { geo: getRoundedBox(0.042, 0.036, LINE_LEN + 0.04, 0.005, 1), pos: [LINE_X - platW / 2, ry, LINE_CZ] },
      { geo: getRoundedBox(0.042, 0.036, LINE_LEN + 0.04, 0.005, 1), pos: [LINE_X + platW / 2, ry, LINE_CZ] },
      { geo: getRoundedBox(platW + 0.04, 0.036, 0.042, 0.005, 1), pos: [LINE_X, ry, LINE_Z_START] },
      { geo: getRoundedBox(platW + 0.04, 0.036, 0.042, 0.005, 1), pos: [LINE_X, ry, LINE_Z_END] }
    );
  }
  for (let i = 0; i < 10; i++) {
    const lz = LINE_Z_START + 0.14 + i * ((LINE_LEN - 0.28) / 9);
    for (const dx of [-platW / 2 + 0.06, platW / 2 - 0.06]) {
      silverPipe.push({ geo: new THREE.CylinderGeometry(0.018, 0.018, DECK_Y, 8), pos: [LINE_X + dx, DECK_Y / 2, lz] });
      darkBlack.push(
        { geo: new THREE.CylinderGeometry(0.026, 0.026, 0.024, 8), pos: [LINE_X + dx, 0.016, lz] },
        // Small black pipe joint clamp collar right below platform rail
        { geo: getRoundedBox(0.052, 0.052, 0.052, 0.006, 1), pos: [LINE_X + dx, DECK_Y - 0.04, lz] }
      );
    }
  }
  // Miniature 4-legged silver aluminum pipe trolley stand holding the red crate on the yellow floor (Photo 3 foreground-left!)
  const rcX = LINE_X + 1.08;
  const rcZ = 16.55;
  silverPipe.push(
    { geo: getRoundedBox(0.46, 0.025, 0.36, 0.005, 1), pos: [rcX, 0.16, rcZ] },
    { geo: getRoundedBox(0.44, 0.02, 0.34, 0.004, 1), pos: [rcX, 0.055, rcZ] }
  );
  for (const dx of [-0.19, 0.19]) {
    for (const dz of [-0.14, 0.14]) {
      silverPipe.push({ geo: new THREE.CylinderGeometry(0.013, 0.013, 0.16, 8), pos: [rcX + dx, 0.08, rcZ + dz] });
      darkBlack.push({ geo: new THREE.CylinderGeometry(0.022, 0.022, 0.024, 8), pos: [rcX + dx, 0.014, rcZ + dz] });
    }
  }
  redCrate.push({ geo: getRoundedBox(0.42, 0.24, 0.32, 0.012, 2), pos: [rcX, 0.295, rcZ] });
  // White front label card on the red crate
  whiteParts.push({ geo: getRoundedBox(0.014, 0.07, 0.12, 0.002, 1), pos: [rcX + 0.212, 0.31, rcZ] });

  // 6. HIGH-DETAIL SCULPTED HEAT TREATMENT SIMULATOR MODULES (matching Close-Up Photo 2 right-to-left!)
  const y0 = DECK_Y + 0.02;

  // MODULE 1 (Z = 7.45): OPEN-CRADLE "DUMP FEEDER" ON TALL SILVER PIPE A-FRAMES + 2 TILTED GREEN BINS (Photo 2 right!)
  const m1Z = 7.45;
  for (const dx of [-0.52, 0.52]) {
    for (const dz of [-0.44, 0.44]) {
      silverPipe.push({ geo: new THREE.CylinderGeometry(0.018, 0.018, 0.68, 8), pos: [LINE_X + dx, y0 + 0.34, m1Z + dz] });
    }
    // Horizontal pipe frame supporting tilted cradle
    silverPipe.push(
      { geo: new THREE.CylinderGeometry(0.016, 0.016, 0.92, 8), pos: [LINE_X + dx, y0 + 0.64, m1Z], rot: [Math.PI / 2, 0, 0] },
      { geo: new THREE.CylinderGeometry(0.016, 0.016, 0.86, 8), pos: [LINE_X + dx, y0 + 0.14, m1Z], rot: [Math.PI / 2, 0, 0] }
    );
  }
  // Tall rear silver vertical lift-frame posts on South side of Dump Feeder
  for (const dx of [-0.46, 0.46]) {
    silverPipe.push({ geo: new THREE.CylinderGeometry(0.018, 0.018, 1.24, 8), pos: [LINE_X + dx, y0 + 0.62, m1Z + 0.42] });
  }
  // Open-front slanted trapezoidal charcoal cradle (back plate, bottom tray, left/right cheek plates!)
  charcoalSteel.push(
    // Slanted chute back panel leaning toward South
    { geo: getRoundedBox(1.06, 0.04, 0.98, 0.008, 1), pos: [LINE_X, y0 + 0.94, m1Z + 0.24], rot: [0.85, 0, 0] },
    // Bottom horizontal cradle deck
    { geo: getRoundedBox(1.06, 0.04, 0.72, 0.008, 1), pos: [LINE_X, y0 + 0.66, m1Z - 0.05] },
    // East & West side cheek walls (leaving North end OPEN so green bins show clearly like Photo 1!)
    { geo: getRoundedBox(0.04, 0.64, 0.76, 0.008, 1), pos: [LINE_X + 0.52, y0 + 0.96, m1Z - 0.02] },
    { geo: getRoundedBox(0.04, 0.64, 0.76, 0.008, 1), pos: [LINE_X - 0.52, y0 + 0.96, m1Z - 0.02] },
    // Top rear rim bar
    { geo: getRoundedBox(1.08, 0.08, 0.16, 0.008, 1), pos: [LINE_X, y0 + 1.28, m1Z + 0.38] }
  );
  // 2 dark-green plastic bins nestled side-by-side inside the open Dump Feeder cradle (Photo 1!)
  greenCrates.push(
    { geo: getRoundedBox(0.38, 0.24, 0.4, 0.012, 1), pos: [LINE_X - 0.22, y0 + 0.81, m1Z - 0.12] },
    { geo: getRoundedBox(0.38, 0.24, 0.4, 0.012, 1), pos: [LINE_X + 0.22, y0 + 0.81, m1Z - 0.12] }
  );

  // MODULE 1B (Z = 8.35): TILTED OPEN-TOP VIBRATING HOPPER CHUTE ON PIPE LEGS (Photo 2 mid-right!)
  const m1bZ = 8.35;
  for (const dx of [-0.36, 0.36]) {
    silverPipe.push(
      { geo: new THREE.CylinderGeometry(0.016, 0.016, 0.52, 8), pos: [LINE_X + dx, y0 + 0.26, m1bZ - 0.16] },
      { geo: new THREE.CylinderGeometry(0.016, 0.016, 0.52, 8), pos: [LINE_X + dx, y0 + 0.26, m1bZ + 0.16] }
    );
  }
  charcoalSteel.push(
    { geo: getRoundedBox(0.76, 0.36, 0.66, 0.01, 1), pos: [LINE_X + 0.08, y0 + 0.64, m1bZ], rot: [0.16, 0, 0] },
    { geo: getRoundedBox(0.64, 0.24, 0.54, 0.008, 1), pos: [LINE_X - 0.14, y0 + 0.78, m1bZ + 0.06], rot: [-0.22, 0, 0] }
  );

  // MODULE 2 (Z = 9.05): TALL SLENDER LEANING "MAGHNETIK FEEDER" ELEVATOR SHAFT IN SILVER PIPE CAGE (Photo 2 center!)
  const m2Z = 9.05;
  // Tall leaning charcoal magnetic elevator column + South protruding upper discharge flap!
  charcoalSteel.push(
    { geo: getRoundedBox(0.86, 1.32, 0.42, 0.012, 2), pos: [LINE_X, y0 + 0.74, m2Z], rot: [-0.07, 0, 0] },
    // Upper South discharge chute flap overhanging Skimmer (Photo 2!)
    { geo: getRoundedBox(0.72, 0.3, 0.42, 0.01, 1), pos: [LINE_X + 0.04, y0 + 1.24, m2Z + 0.34], rot: [0.18, 0, 0] }
  );
  // Crisp silver aluminum pipe support cage flanking Magnetic Feeder
  for (const dx of [-0.48, 0.48]) {
    silverPipe.push(
      { geo: new THREE.CylinderGeometry(0.016, 0.016, 0.96, 8), pos: [LINE_X + dx, y0 + 0.48, m2Z + 0.32] },
      { geo: new THREE.CylinderGeometry(0.016, 0.016, 0.96, 8), pos: [LINE_X + dx, y0 + 0.48, m2Z - 0.34] },
      { geo: new THREE.CylinderGeometry(0.015, 0.015, 0.68, 8), pos: [LINE_X + dx, y0 + 0.14, m2Z], rot: [Math.PI / 2, 0, 0] }
    );
  }

  // MODULE 3 (Z = 9.95 .. 10.68): "TANGKI AIR WASHER" + STEPPED CUT-OUT "SKIMMER" + ELEVATED "WASHER" BOX (Photo 2 left!)
  // Lower large cubic charcoal tank "TANGKI AIR WASHER" sitting flush on deck
  charcoalSteel.push(
    { geo: getRoundedBox(0.96, 0.82, 0.78, 0.015, 2), pos: [LINE_X + 0.02, y0 + 0.41, 9.92] },
    // Stepped upper L-cutout "SKIMMER" box resting atop Tangki Air Washer (tall South back, low North trough!)
    { geo: getRoundedBox(0.76, 0.44, 0.34, 0.01, 1), pos: [LINE_X + 0.02, y0 + 1.04, 10.08] },
    { geo: getRoundedBox(0.76, 0.22, 0.4, 0.01, 1), pos: [LINE_X + 0.02, y0 + 0.93, 9.76] },
    // Elevated "WASHER" chamber lifted on 4 slender silver pipe legs (Z = 10.68, Photo 2 far-left!)
    { geo: getRoundedBox(0.96, 0.62, 0.64, 0.012, 2), pos: [LINE_X, y0 + 1.12, 10.68] },
    // Lower Washer-to-Quench transfer shoulder box carrying the WASHER nameplate & first amber beacon (Photo 2 far-left!)
    { geo: getRoundedBox(1.02, 0.54, 0.42, 0.012, 1), pos: [LINE_X, y0 + 0.92, 11.18] }
  );
  for (const dx of [-0.44, 0.44]) {
    for (const dz of [-0.26, 0.26]) {
      silverPipe.push({ geo: new THREE.CylinderGeometry(0.015, 0.015, 0.84, 8), pos: [LINE_X + dx, y0 + 0.42, 10.68 + dz] });
    }
  }

  // MODULE 4 (Z = 12.22, 2.18 m long): ELEVATED 3-ZONE QUENCHING FURNACE ON 6 SLENDER SILVER PIPE LEGS (Photo 3 right!)
  const qZ = 12.22;
  // Dark recessed oil-drip catch slot on deck directly beneath Quenching furnace
  darkBlack.push({ geo: getRoundedBox(0.92, 0.018, 1.56, 0.004, 1), pos: [LINE_X, y0 + 0.008, qZ + 0.06] });
  // 6 slender silver pipe legs giving authentic open clearance below the furnace body
  for (const dx of [-0.48, 0.48]) {
    for (const dz of [-0.94, 0, 0.94]) {
      silverPipe.push({ geo: new THREE.CylinderGeometry(0.016, 0.016, 0.36, 8), pos: [LINE_X + dx, y0 + 0.18, qZ + dz] });
    }
  }
  // Elevated charcoal furnace tunnel body + 2 recessed inner baffle dividers + 2 black L-brackets for hanging beacons
  charcoalSteel.push(
    { geo: getRoundedBox(1.14, 0.84, 2.18, 0.018, 2), pos: [LINE_X, y0 + 0.78, qZ] },
    // Lower baffle fins poking cleanly beneath the 3 heating zones (visible in Photo 3!)
    { geo: getRoundedBox(0.98, 0.14, 0.05, 0.005, 1), pos: [LINE_X, y0 + 0.31, qZ - 0.36] },
    { geo: getRoundedBox(0.98, 0.14, 0.05, 0.005, 1), pos: [LINE_X, y0 + 0.31, qZ + 0.36] }
  );
  // Black L-shaped roof brackets holding the hanging/hooded rotary beacons (Photo 3 top-right!)
  for (const [bx, bz] of [
    [LINE_X + 0.24, qZ - 0.62],
    [LINE_X - 0.14, qZ + 0.14],
  ]) {
    darkBlack.push(
      { geo: getRoundedBox(0.18, 0.22, 0.04, 0.006, 1), pos: [bx, y0 + 1.31, bz - 0.08] },
      { geo: getRoundedBox(0.18, 0.04, 0.22, 0.006, 1), pos: [bx, y0 + 1.42, bz + 0.01] }
    );
  }

  // MODULE 5 (Z = 13.52 .. 14.52): OIL QUENCH TANK & STEEP ~52° INCLINED SILVER-TRIMMED ELEVATOR CHUTE (Photo 3 center!)
  // Low flush charcoal oil bath base + dark oil pit slot
  charcoalSteel.push({ geo: getRoundedBox(1.06, 0.12, 1.02, 0.01, 1), pos: [LINE_X, y0 + 0.06, 13.94] });
  darkBlack.push({ geo: getRoundedBox(0.86, 0.02, 0.56, 0.004, 1), pos: [LINE_X, y0 + 0.125, 13.68] });
  // Hollow-mouthed steep inclined elevator chute (two cheek walls + sloped floor + flat top cap lip!)
  const chZ = 14.02;
  const chTilt = -0.66; // Steep upward rise from North (Z=13.55) to South (Z=14.48)!
  charcoalSteel.push(
    // Sloped ramp bottom plate
    { geo: getRoundedBox(0.88, 0.06, 1.36, 0.008, 1), pos: [LINE_X, y0 + 0.56, chZ], rot: [chTilt, 0, 0] },
    // East & West sloped side cheek walls (offset cleanly along ramp normal +Y = (0, +0.79, -0.61))
    { geo: getRoundedBox(0.05, 0.34, 1.38, 0.008, 1), pos: [LINE_X + 0.44, y0 + 0.68, chZ - 0.09], rot: [chTilt, 0, 0] },
    { geo: getRoundedBox(0.05, 0.34, 1.38, 0.008, 1), pos: [LINE_X - 0.44, y0 + 0.68, chZ - 0.09], rot: [chTilt, 0, 0] },
    // Flat horizontal top hood cap at South crest (holds the center amber beacon!)
    { geo: getRoundedBox(0.94, 0.06, 0.46, 0.008, 1), pos: [LINE_X, y0 + 1.15, 14.36] },
    // Dark recessed mouth interior shadow
    { geo: getRoundedBox(0.82, 0.22, 0.18, 0.005, 1), pos: [LINE_X, y0 + 1.02, 14.26] }
  );
  // Bright silver aluminum angle-trim rails along exposed sloped chute front edges + South silver pipe support frame!
  for (const dx of [-0.46, 0.46]) {
    silverPipe.push(
      { geo: getRoundedBox(0.036, 0.036, 1.4, 0.004, 1), pos: [LINE_X + dx, y0 + 0.805, chZ - 0.19], rot: [chTilt, 0, 0] },
      { geo: getRoundedBox(0.036, 0.036, 1.36, 0.004, 1), pos: [LINE_X + dx, y0 + 0.56, chZ + 0.01], rot: [chTilt, 0, 0] },
      { geo: new THREE.CylinderGeometry(0.016, 0.016, 1.04, 8), pos: [LINE_X + dx, y0 + 0.52, 14.48] },
      { geo: new THREE.CylinderGeometry(0.015, 0.015, 0.48, 8), pos: [LINE_X + dx, y0 + 0.22, 14.24], rot: [Math.PI / 2, 0, 0] }
    );
  }
  silverPipe.push({ geo: getRoundedBox(0.96, 0.036, 0.036, 0.004, 1), pos: [LINE_X, y0 + 1.16, 14.14] });

  // MODULE 6 (Z = 14.68 .. 15.76): SCULPTED 3-TIER POST-WASHER / QUENCH OIL SKIMMER ASSEMBLY (Photo 3 center-left!)
  // Middle stepped grey housing (North side, Z = 14.95) lifted on silver legs
  deckGrey.push(
    { geo: getRoundedBox(0.96, 0.44, 0.56, 0.012, 2), pos: [LINE_X - 0.02, y0 + 0.94, 14.94] },
    { geo: getRoundedBox(0.96, 0.42, 0.52, 0.012, 2), pos: [LINE_X - 0.02, y0 + 0.56, 15.06] },
    // Tall slender South post-washer vertical cabinet (Z = 15.52) with top amber beacon!
    { geo: getRoundedBox(0.94, 0.88, 0.44, 0.012, 2), pos: [LINE_X - 0.02, y0 + 0.72, 15.54] }
  );
  // Foreground protruding dark-charcoal oil/water sump tank sitting flush on deck (East side, Z = 15.32, Photo 3!)
  charcoalSteel.push({ geo: getRoundedBox(0.46, 0.54, 0.52, 0.012, 2), pos: [LINE_X + 0.32, y0 + 0.27, 15.32] });
  // Supporting slender silver legs beneath elevated post-washer housings
  for (const dx of [-0.42, 0.42]) {
    for (const dz of [14.74, 15.66]) {
      silverPipe.push({ geo: new THREE.CylinderGeometry(0.015, 0.015, 0.72, 8), pos: [LINE_X + dx, y0 + 0.36, dz] });
    }
  }

  // MODULE 7 (Z = 16.05 .. 17.65, 1.66 m long): ELEVATED 3-ZONE TEMPERING FURNACE ON 6 SILVER PIPE LEGS (Photo 3 left!)
  const tZ = 16.84;
  darkBlack.push({ geo: getRoundedBox(0.88, 0.018, 1.24, 0.004, 1), pos: [LINE_X, y0 + 0.008, tZ] });
  for (const dx of [-0.48, 0.48]) {
    for (const dz of [-0.72, 0, 0.72]) {
      silverPipe.push({ geo: new THREE.CylinderGeometry(0.016, 0.016, 0.36, 8), pos: [LINE_X + dx, y0 + 0.18, tZ + dz] });
    }
  }
  charcoalSteel.push(
    { geo: getRoundedBox(1.12, 0.84, 1.68, 0.018, 2), pos: [LINE_X, y0 + 0.78, tZ] },
    { geo: getRoundedBox(0.96, 0.14, 0.05, 0.005, 1), pos: [LINE_X, y0 + 0.31, tZ - 0.28] },
    { geo: getRoundedBox(0.96, 0.14, 0.05, 0.005, 1), pos: [LINE_X, y0 + 0.31, tZ + 0.28] }
  );
  // Black roof L-brackets for Tempering beacons
  for (const [bx, bz] of [
    [LINE_X + 0.22, tZ - 0.46],
    [LINE_X - 0.14, tZ + 0.26],
  ]) {
    darkBlack.push(
      { geo: getRoundedBox(0.16, 0.22, 0.04, 0.006, 1), pos: [bx, y0 + 1.31, bz - 0.07] },
      { geo: getRoundedBox(0.16, 0.04, 0.2, 0.006, 1), pos: [bx, y0 + 1.42, bz + 0.01] }
    );
  }

  // MODULE 8 (Z = 17.9): COMPACT SLOPED SILVER-FRAMED COOLING & DISCHARGE CHUTE ON PIPE LEGS (Photo 3 far-left!)
  for (const dx of [-0.36, 0.36]) {
    for (const dz of [-0.14, 0.14]) {
      silverPipe.push({ geo: new THREE.CylinderGeometry(0.014, 0.014, 0.42, 8), pos: [LINE_X + dx, y0 + 0.21, 17.88 + dz] });
    }
  }
  deckGrey.push({ geo: getRoundedBox(0.84, 0.36, 0.36, 0.012, 1), pos: [LINE_X, y0 + 0.56, 17.88], rot: [0.18, 0, 0] });

  // 2 Tall Vertical Silver Poles for the 3-Color Andon Signal Towers (Photo 1 & 2!)
  silverPipe.push(
    { geo: new THREE.CylinderGeometry(0.018, 0.018, 1.16, 8), pos: [LINE_X + 0.54, y0 + 1.12, 6.98] },
    { geo: new THREE.CylinderGeometry(0.018, 0.018, 0.92, 8), pos: [LINE_X - 0.16, y0 + 1.66, 10.48] }
  );

  // Wall-mounted Black Oscillating Industrial Fan high on West outer wall
  darkBlack.push(
    { geo: getRoundedBox(0.36, 0.08, 0.14, 0.01, 1), pos: [-21.65, 3.35, 12.2] },
    { geo: new THREE.TorusGeometry(0.34, 0.025, 8, 20), pos: [-21.42, 3.52, 12.2], rot: [0, Math.PI / 2, 0] },
    { geo: new THREE.CylinderGeometry(0.09, 0.09, 0.16, 12), pos: [-21.48, 3.52, 12.2], rot: [0, 0, Math.PI / 2] }
  );

  cachedHtGeos = {
    silverPipe: mergeTransformedGeometries(silverPipe),
    charcoalSteel: mergeTransformedGeometries(charcoalSteel),
    deckGrey: mergeTransformedGeometries(deckGrey),
    whiteParts: mergeTransformedGeometries(whiteParts),
    greenCrates: mergeTransformedGeometries(greenCrates),
    greenTape: mergeTransformedGeometries(greenTape),
    limeTruck: mergeTransformedGeometries(limeTruck),
    redCrate: mergeTransformedGeometries(redCrate),
    royalBlue: mergeTransformedGeometries(royalBlue),
    cartonBrown: mergeTransformedGeometries(cartonBrown),
    darkBlack: mergeTransformedGeometries(darkBlack),
    clearGlass: mergeTransformedGeometries(clearGlass),
  };

  return cachedHtGeos;
}

/**
 * Polished Miniature Heat Treatment Simulator Line (Quenching + Tempering + 3-Cabinet Control Bank):
 * - Faithfully sculpted North modules matching close-up factory photos: open-cradle DUMP FEEDER on silver
 *   pipe A-frames with 2 green feed bins & SHTS badge, tilted vibrating hopper chute, tall leaning MAGHNETIK
 *   FEEDER in silver cage with overhang chute, TANGKI AIR WASHER + stepped L-notched SKIMMER + pipe-legged
 *   WASHER box — all featuring authentic white machine nameplates & teal-green directional flow arrows
 * - Quenching & Tempering furnaces with perforated golden-yellow side guards & pulsing amber warning beacons
 * - 8 green slatted crates (3+3+2) on dolly, grey tote pallet, glass-fronted "LEMARI ALAT KEBERSIHAN" cabinet,
 *   "RAK FINISH GOOD" carton rack, standing black TV, 3-cabinet Quenching/Tempering control bank, mini green truck,
 *   2 tall 3-color Andon signal towers, wall oscillating fan & framed motivational posters
 */
export const TrainingHeatTreatmentLine = memo(function TrainingHeatTreatmentLine() {
  const geos = useMemo(() => getHeatTreatGeos(), []);

  const tex = useMemo(
    () => ({
      cab1: getTcHeatTreatPanelTexture(1),
      cab2: getTcHeatTreatPanelTexture(2),
      cab3: getTcHeatTreatPanelTexture(3),
      yellowQuench: getTcYellowPerforatedTexture('quenching'),
      yellowTemper: getTcYellowPerforatedTexture('tempering'),
      dumpFeederPlate: getTcDumpFeederPlateTexture(),
      arrowTeal: getTcHtTagTexture('arrow', true),
      lblMaghnetik: getTcHtTagTexture('MAGHNETIK FEEDER'),
      lblSkimmer: getTcHtTagTexture('SKIMMER'),
      lblTangkiWasher: getTcHtTagTexture('TANGKI AIR WASHER'),
      lblWasher: getTcHtTagTexture('WASHER'),
      lblOilTank: getTcHtTagTexture('TANGKI OIL'),
      lblPostWasher: getTcHtTagTexture('POST WASHER'),
      lblRakFg: getTcSmallLabelTexture('RAK FINISH GOOD', '', '#f8fafc', '#1e3a8a', '#2563eb'),
      lblLemari: getTcSmallLabelTexture('LEMARI ALAT', 'KEBERSIHAN', '#f8fafc', '#1e293b', '#64748b'),
      posterBangga: getTcHeatTreatPosterTexture('bangga'),
      posterMalas: getTcHeatTreatPosterTexture('malas'),
      posterSabar: getTcHeatTreatPosterTexture('sabar'),
    }),
    []
  );

  const mats = useMemo(
    () => ({
      charcoalSteel: new THREE.MeshPhysicalMaterial({
        color: 0x3b4144,
        roughness: 0.44,
        metalness: 0.28,
        clearcoat: 0.22,
      }),
      deckGrey: new THREE.MeshStandardMaterial({
        color: 0x6b7280,
        roughness: 0.5,
        metalness: 0.25,
      }),
      greenCrate: new THREE.MeshPhysicalMaterial({
        color: 0x15803d,
        roughness: 0.36,
        metalness: 0.04,
        clearcoat: 0.35,
      }),
      greenTape: new THREE.MeshStandardMaterial({
        color: 0x14532d,
        roughness: 0.42,
      }),
      limeTruck: new THREE.MeshPhysicalMaterial({
        color: 0xa3c940,
        roughness: 0.34,
        clearcoat: 0.45,
      }),
      royalBlue: new THREE.MeshPhysicalMaterial({
        color: 0x1d4ed8,
        roughness: 0.34,
        metalness: 0.08,
        clearcoat: 0.34,
      }),
      cartonBrown: new THREE.MeshStandardMaterial({
        color: 0x9c8265,
        roughness: 0.78,
      }),
      clearGlass: new THREE.MeshPhysicalMaterial({
        color: 0xe0f2fe,
        roughness: 0.08,
        metalness: 0.06,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.26,
        depthWrite: false,
      }),
      andonRed: new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.5, roughness: 0.2 }),
      andonYellow: new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xeab308, emissiveIntensity: 1.5, roughness: 0.2 }),
      andonGreen: new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 1.8, roughness: 0.2 }),
      amberBeacon: new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.8,
        roughness: 0.18,
        toneMapped: false,
      }),
    }),
    []
  );

  useFrame(({ clock }) => {
    if (!usePlantStore.getState().isPaused) {
      mats.amberBeacon.emissiveIntensity = 1.4 + 0.9 * Math.sin(clock.getElapsedTime() * 4.5);
    }
  });

  const y0 = DECK_Y + 0.02;

  return (
    <group name="training-heat-treatment-line">
      {/* Merged Platform, Control Cabinets, Sculpted Heat Treatment Modules, Crates, Cabinets & Mini Truck */}
      <mesh geometry={geos.greenTape} material={mats.greenTape} receiveShadow />
      <mesh geometry={geos.deckGrey} material={mats.deckGrey} castShadow receiveShadow />
      <mesh geometry={geos.charcoalSteel} material={mats.charcoalSteel} castShadow receiveShadow />
      <mesh geometry={geos.silverPipe} material={MATS.silverMetal} castShadow receiveShadow />
      <mesh geometry={geos.whiteParts} material={MATS.panelWhite} castShadow />
      <mesh geometry={geos.greenCrates} material={mats.greenCrate} castShadow />
      <mesh geometry={geos.limeTruck} material={mats.limeTruck} castShadow />
      <mesh geometry={geos.redCrate} material={MATS.accentRed} castShadow />
      <mesh geometry={geos.royalBlue} material={mats.royalBlue} castShadow />
      <mesh geometry={geos.cartonBrown} material={mats.cartonBrown} castShadow />
      <mesh geometry={geos.darkBlack} material={MATS.darkSteel} castShadow />
      <mesh geometry={geos.clearGlass} material={mats.clearGlass} />

      {/* 3 DETAILED CONTROL CABINET FACES (facing South +Z) */}
      {[
        { x: -9.05, t: tex.cab1 },
        { x: -7.95, t: tex.cab2 },
        { x: -6.85, t: tex.cab3 },
      ].map((c, i) => (
        <mesh key={`ht-cab-face-${i}`} position={[c.x, 1.32, 3.798]}>
          <planeGeometry args={[0.98, 1.38]} />
          <meshStandardMaterial map={c.t} roughness={0.34} />
        </mesh>
      ))}

      {/* AUTHENTIC MACHINE NAMEPLATES & TEAL FLOW ARROWS ON EAST FACE OF MODULES 1–3 (Close-Up Photo 2!) */}
      {/* Module 1: DUMP FEEDER cheek plate with SHTS emblem & Flow Proses Material arrow */}
      <mesh position={[LINE_X + 0.545, y0 + 0.96, 7.43]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.72, 0.6]} />
        <meshStandardMaterial map={tex.dumpFeederPlate} roughness={0.36} />
      </mesh>
      {/* Module 1B: Vibrating Hopper teal directional flow arrow */}
      <mesh position={[LINE_X + 0.468, y0 + 0.66, 8.35]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.24, 0.1]} />
        <meshStandardMaterial map={tex.arrowTeal} transparent alphaTest={0.2} roughness={0.35} />
      </mesh>
      {/* Module 2: MAGHNETIK FEEDER white nameplate + teal directional flow arrow */}
      <mesh position={[LINE_X + 0.438, y0 + 1.24, 9.02]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.36, 0.1]} />
        <meshStandardMaterial map={tex.lblMaghnetik} roughness={0.32} />
      </mesh>
      <mesh position={[LINE_X + 0.438, y0 + 0.72, 9.06]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.24, 0.1]} />
        <meshStandardMaterial map={tex.arrowTeal} transparent alphaTest={0.2} roughness={0.35} />
      </mesh>
      {/* Module 3: SKIMMER, TANGKI AIR WASHER & WASHER nameplates + teal directional flow arrows */}
      <mesh position={[LINE_X + 0.408, y0 + 1.15, 10.08]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.28, 0.085]} />
        <meshStandardMaterial map={tex.lblSkimmer} roughness={0.32} />
      </mesh>
      <mesh position={[LINE_X + 0.408, y0 + 0.95, 9.88]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.22, 0.09]} />
        <meshStandardMaterial map={tex.arrowTeal} transparent alphaTest={0.2} roughness={0.35} />
      </mesh>
      <mesh position={[LINE_X + 0.508, y0 + 0.68, 9.92]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.42, 0.1]} />
        <meshStandardMaterial map={tex.lblTangkiWasher} roughness={0.32} />
      </mesh>
      <mesh position={[LINE_X + 0.518, y0 + 1.12, 11.18]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.3, 0.09]} />
        <meshStandardMaterial map={tex.lblWasher} roughness={0.32} />
      </mesh>
      <mesh position={[LINE_X + 0.488, y0 + 1.12, 10.68]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.24, 0.1]} />
        <meshStandardMaterial map={tex.arrowTeal} transparent alphaTest={0.2} roughness={0.35} />
      </mesh>

      {/* RAK FINISH GOOD & LEMARI ALAT KEBERSIHAN SIGN LABELS (Photo 1 & 2 background!) */}
      <mesh position={[-11.06, 1.18, 7.75]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.56, 0.18]} />
        <meshStandardMaterial map={tex.lblRakFg} roughness={0.34} />
      </mesh>
      <mesh position={[-11.88, 1.56, 5.45]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.42, 0.2]} />
        <meshStandardMaterial map={tex.lblLemari} roughness={0.34} />
      </mesh>

      {/* INCLINED OIL-QUENCH ELEVATOR CHUTE TEAL FLOW ARROW & POST-WASHER / TANGKI OIL NAMEPLATES (Photo 3!) */}
      <mesh position={[LINE_X + 0.472, y0 + 0.68, 13.93]} rotation={[0, Math.PI / 2, -0.58]}>
        <planeGeometry args={[0.22, 0.095]} />
        <meshStandardMaterial map={tex.arrowTeal} transparent alphaTest={0.2} roughness={0.35} />
      </mesh>
      <mesh position={[LINE_X + 0.468, y0 + 1.06, 14.92]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.3, 0.085]} />
        <meshStandardMaterial map={tex.lblPostWasher} roughness={0.32} />
      </mesh>
      <mesh position={[LINE_X + 0.468, y0 + 0.68, 15.04]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.26, 0.08]} />
        <meshStandardMaterial map={tex.lblSkimmer} roughness={0.32} />
      </mesh>
      <mesh position={[LINE_X + 0.558, y0 + 0.46, 15.32]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.28, 0.08]} />
        <meshStandardMaterial map={tex.lblOilTank} roughness={0.32} />
      </mesh>
      <mesh position={[LINE_X + 0.458, y0 + 1.02, 15.54]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.26, 0.085]} />
        <meshStandardMaterial map={tex.lblWasher} roughness={0.32} />
      </mesh>

      {/* 3-BAY BLACK + GOLDEN-YELLOW PERFORATED FURNACE FASCIAS (Quenching & Tempering, Photo 3!) */}
      <mesh position={[LINE_X + 0.578, y0 + 0.78, 12.22]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[2.12, 0.82]} />
        <meshStandardMaterial map={tex.yellowQuench} roughness={0.34} metalness={0.16} />
      </mesh>
      <mesh position={[LINE_X - 0.578, y0 + 0.78, 12.22]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[2.12, 0.82]} />
        <meshStandardMaterial map={tex.yellowQuench} roughness={0.34} metalness={0.16} />
      </mesh>
      <mesh position={[LINE_X + 0.568, y0 + 0.78, 16.84]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[1.64, 0.82]} />
        <meshStandardMaterial map={tex.yellowTemper} roughness={0.34} metalness={0.16} />
      </mesh>
      <mesh position={[LINE_X - 0.568, y0 + 0.78, 16.84]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[1.64, 0.82]} />
        <meshStandardMaterial map={tex.yellowTemper} roughness={0.34} metalness={0.16} />
      </mesh>

      {/* PULSING GOLDEN-AMBER ROTARY BEACONS (Quenching 4x, Inclined Chute 1x, Post-Washer 1x, Tempering 4x — Photo 3!) */}
      {[
        // Washer shoulder beacon
        [LINE_X + 0.24, y0 + 1.26, 11.18],
        // Quenching Furnace: 2 bracket-mounted + 2 upright rotary beacons
        [LINE_X + 0.24, y0 + 1.32, 11.6],
        [LINE_X + 0.24, y0 + 1.28, 12.16],
        [LINE_X - 0.14, y0 + 1.32, 12.36],
        [LINE_X + 0.22, y0 + 1.28, 12.74],
        // Inclined Oil-Quench Elevator top lip beacon
        [LINE_X + 0.04, y0 + 1.26, 14.42],
        // Post-Washer tall vertical cabinet beacon
        [LINE_X + 0.08, y0 + 1.24, 15.54],
        // Tempering Furnace: 4 clustered rotary beacons
        [LINE_X + 0.22, y0 + 1.32, 16.38],
        [LINE_X + 0.22, y0 + 1.28, 16.76],
        [LINE_X - 0.14, y0 + 1.32, 17.1],
        [LINE_X + 0.18, y0 + 1.28, 17.36],
      ].map(([bx, by, bz], i) => (
        <mesh key={`ht-amber-${i}`} position={[bx, by, bz]} material={mats.amberBeacon}>
          <cylinderGeometry args={[0.064, 0.072, 0.15, 14]} />
        </mesh>
      ))}

      {/* 2 TALL 3-TIER RED / YELLOW / GREEN ANDON SIGNAL TOWERS */}
      {[
        [LINE_X + 0.54, y0 + 1.82, 6.98],
        [LINE_X - 0.16, y0 + 2.22, 10.48],
      ].map(([ax, ay, az], idx) => (
        <group key={`ht-andon-${idx}`} position={[ax, ay, az]}>
          <mesh position={[0, 0.14, 0]} material={mats.andonRed}>
            <cylinderGeometry args={[0.052, 0.052, 0.11, 12]} />
          </mesh>
          <mesh position={[0, 0.03, 0]} material={mats.andonYellow}>
            <cylinderGeometry args={[0.052, 0.052, 0.11, 12]} />
          </mesh>
          <mesh position={[0, -0.08, 0]} material={mats.andonGreen}>
            <cylinderGeometry args={[0.052, 0.052, 0.11, 12]} />
          </mesh>
        </group>
      ))}

      {/* FRAMED MOTIVATIONAL POSTERS */}
      <group position={[-9.35, 2.48, 0.155]}>
        <mesh material={MATS.silverMetal} castShadow>
          <boxGeometry args={[0.78, 1.06, 0.04]} />
        </mesh>
        <mesh position={[0, 0, 0.024]}>
          <planeGeometry args={[0.72, 1.0]} />
          <meshStandardMaterial map={tex.posterBangga} roughness={0.28} />
        </mesh>
      </group>
      <group position={[-21.74, 2.48, 9.4]} rotation={[0, Math.PI / 2, 0]}>
        <mesh material={MATS.silverMetal} castShadow>
          <boxGeometry args={[0.88, 1.18, 0.04]} />
        </mesh>
        <mesh position={[0, 0, 0.024]}>
          <planeGeometry args={[0.82, 1.12]} />
          <meshStandardMaterial map={tex.posterMalas} roughness={0.28} />
        </mesh>
      </group>
      <group position={[-21.74, 2.52, 6.2]} rotation={[0, Math.PI / 2, 0]}>
        <mesh material={MATS.silverMetal} castShadow>
          <boxGeometry args={[1.38, 0.92, 0.04]} />
        </mesh>
        <mesh position={[0, 0, 0.024]}>
          <planeGeometry args={[1.32, 0.86]} />
          <meshStandardMaterial map={tex.posterSabar} roughness={0.28} />
        </mesh>
      </group>
    </group>
  );
});
