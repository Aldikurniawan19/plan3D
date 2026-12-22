import { memo, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { usePlantStore } from '../../../store/usePlantStore';
import { GeometryPart, mergeTransformedGeometries } from '../../../three/geometryUtils';
import { MATS, getRoundedBox } from '../../../three/materials';
import { getTcPostKanbanStandingTexture, getTcSmallLabelTexture } from '../../../three/textures';

// Row of 5 Forest-Green Industrial Training Machines + Standing "POST KANBAN HEADING & ROLLING" + Polybox Dollies
// Situated directly East (in front) of the Heat Treatment Simulator Line (X: -6.65 .. -2.06, Z: 7.30 .. 18.90),
// facing East (+X) toward the central walkway, cleanly North of Simulator Warehouse (Z = 19.30):
// 1) MESIN BARREL (X = -4.95, Z = 8.45) — conical vibratory finishing tub + black rubber rim + hose
// 2) MESIN WASHING (X = -4.95, Z = 10.45) — vertical centrifugal drum + lower motor box + top clamp lid
// 3) MESIN CUTTING (X = -4.95, Z = 12.60) — rectangular oil-pan base + press head + spinning golden-yellow 5-spoke flywheel
// 4) THREAD ROLLING MACHINE (X = -5.18, Z = 15.10) — diagonal teardrop green belt guard, red flywheel, stainless bowl, Andon tower, green & red crate dollies & empty silver pallet stand
// 5) COLD HEADING MACHINE (X = -5.30, Z = 17.75) — sloped trapezoidal green acoustic hood, Andon tower, 2 red bins, freestanding royal-blue POST KANBAN stand & 2x4 royal-blue polybox stacks with white lids

interface GreenMachinesGeos {
  forestGreen: THREE.BufferGeometry;
  darkGreenCrate: THREE.BufferGeometry;
  greenTape: THREE.BufferGeometry;
  silverPipe: THREE.BufferGeometry;
  stainlessBowl: THREE.BufferGeometry;
  darkBlack: THREE.BufferGeometry;
  royalBlue: THREE.BufferGeometry;
  blueCrate: THREE.BufferGeometry;
  redCrate: THREE.BufferGeometry;
  whiteParts: THREE.BufferGeometry;
  copperAccent: THREE.BufferGeometry;
}

let cachedGmGeos: GreenMachinesGeos | null = null;

function pushTapeLine(
  target: GeometryPart[],
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  t = 0.08
) {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  const cx = (x1 + x2) / 2;
  const cz = (z1 + z2) / 2;
  if (Math.abs(dx) >= Math.abs(dz)) {
    target.push({ geo: getRoundedBox(len + t, 0.015, t, 0.002, 1), pos: [cx, 0.012, cz] });
  } else {
    target.push({ geo: getRoundedBox(t, 0.015, len + t, 0.002, 1), pos: [cx, 0.012, cz] });
  }
}

function pushMiniDolly(
  silverPipe: GeometryPart[],
  darkBlack: GeometryPart[],
  cx: number,
  cz: number,
  w: number,
  d: number,
  h = 0.14
) {
  const hw = w / 2 - 0.03;
  const hd = d / 2 - 0.03;
  // Perimeter silver frame pipes
  silverPipe.push(
    { geo: new THREE.CylinderGeometry(0.013, 0.013, w, 8), pos: [cx, h, cz - hd], rot: [0, 0, Math.PI / 2] },
    { geo: new THREE.CylinderGeometry(0.013, 0.013, w, 8), pos: [cx, h, cz + hd], rot: [0, 0, Math.PI / 2] },
    { geo: new THREE.CylinderGeometry(0.013, 0.013, d, 8), pos: [cx - hw, h, cz], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.013, 0.013, d, 8), pos: [cx + hw, h, cz], rot: [Math.PI / 2, 0, 0] }
  );
  // 4 short legs + rubber feet
  for (const sx of [-hw, hw]) {
    for (const sz of [-hd, hd]) {
      silverPipe.push({ geo: new THREE.CylinderGeometry(0.013, 0.013, h, 8), pos: [cx + sx, h / 2, cz + sz] });
      darkBlack.push({ geo: new THREE.CylinderGeometry(0.02, 0.02, 0.022, 8), pos: [cx + sx, 0.013, cz + sz] });
    }
  }
}

function pushSlattedCrate(
  crateTarget: GeometryPart[],
  ribTarget: GeometryPart[],
  cx: number,
  cy: number,
  cz: number,
  w: number,
  h: number,
  d: number
) {
  crateTarget.push({ geo: getRoundedBox(w, h, d, 0.012, 1), pos: [cx, cy, cz] });
  // Top rim collar + horizontal structural ribs for authentic industrial slatted polybox silhouette
  ribTarget.push(
    { geo: getRoundedBox(w + 0.014, 0.026, d + 0.014, 0.004, 1), pos: [cx, cy + h / 2 - 0.016, cz] },
    { geo: getRoundedBox(w + 0.01, 0.016, d + 0.01, 0.003, 1), pos: [cx, cy - h / 2 + 0.016, cz] }
  );
}

function buildTeardropBeltGuardGeo(): THREE.BufferGeometry {
  // Exact tangent stadium/teardrop between large upper North pulley & small lower South motor pulley
  const u1 = 0.24;
  const v1 = 0.9;
  const r1 = 0.34;
  const u2 = -0.34;
  const v2 = 0.42;
  const r2 = 0.165;

  const du = u2 - u1;
  const dv = v2 - v1;
  const dist = Math.hypot(du, dv);
  const phi = Math.atan2(dv, du);
  const alpha = Math.acos((r1 - r2) / dist);

  const a1 = phi + alpha;
  const a2 = phi - alpha + Math.PI * 2;

  const shape = new THREE.Shape();
  shape.absarc(u1, v1, r1, a1, a2, false);
  shape.absarc(u2, v2, r2, a2, a1 + Math.PI * 2, false);
  shape.closePath();

  const depth = 0.13;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.016,
    bevelSegments: 2,
    curveSegments: 16,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

function buildTrapezoidHeadingHoodGeo(): THREE.BufferGeometry {
  // Iconic sloped trapezoidal acoustic enclosure for Cold Heading training machine (Photo 2 left!)
  const shape = new THREE.Shape();
  shape.moveTo(-0.78, 0.03);
  shape.lineTo(0.78, 0.03);
  shape.lineTo(0.78, 0.15);
  shape.lineTo(0.35, 1.4);
  shape.lineTo(-0.35, 1.4);
  shape.lineTo(-0.78, 0.15);
  shape.closePath();

  const depth = 1.24;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.018,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

function getGreenMachinesGeos(): GreenMachinesGeos {
  if (cachedGmGeos) return cachedGmGeos;

  const forestGreen: GeometryPart[] = [];
  const darkGreenCrate: GeometryPart[] = [];
  const greenTape: GeometryPart[] = [];
  const silverPipe: GeometryPart[] = [];
  const stainlessBowl: GeometryPart[] = [];
  const darkBlack: GeometryPart[] = [];
  const royalBlue: GeometryPart[] = [];
  const blueCrate: GeometryPart[] = [];
  const redCrate: GeometryPart[] = [];
  const whiteParts: GeometryPart[] = [];
  const copperAccent: GeometryPart[] = [];

  // =========================================================================
  // 0. DARK-GREEN 5S FLOOR TAPE BOUNDARY GRID (X: -6.65 .. -2.06, Z: 7.30 .. 18.90)
  // Connects seamlessly to Heat Treatment's East tape at X = -6.65 & runs right alongside center walkway
  // =========================================================================
  pushTapeLine(greenTape, -6.65, 7.3, -2.06, 7.3); // North border
  pushTapeLine(greenTape, -6.65, 18.9, -2.06, 18.9); // South border (0.4m clear of Warehouse Sim)
  pushTapeLine(greenTape, -2.06, 7.3, -2.06, 18.9); // East border parallel to yellow walkway stripe
  pushTapeLine(greenTape, -6.65, 13.65, -2.06, 13.65); // Transverse bay divider (Barrel/Wash/Cut vs Rolling/Heading)
  pushTapeLine(greenTape, -3.55, 7.3, -3.55, 13.65); // Front staging lane divider in North bay (Photo 1 & 3)
  pushTapeLine(greenTape, -6.65, 16.55, -3.45, 16.55); // Subtle divider between Rolling & Heading

  // =========================================================================
  // 1. MESIN BARREL (X = -4.95, Z = 8.45 — Photo 3 right)
  // Conical vibratory finishing barrel with black rubber rim, angled chute & looping black hose
  // =========================================================================
  const bx = -4.95;
  const bz = 8.45;
  forestGreen.push(
    // Circular flanged base plate + cylindrical lower motor pedestal
    { geo: new THREE.CylinderGeometry(0.31, 0.32, 0.036, 18), pos: [bx, 0.018, bz] },
    { geo: new THREE.CylinderGeometry(0.255, 0.255, 0.44, 18), pos: [bx, 0.256, bz] },
    // Mid clamping collar band
    { geo: new THREE.CylinderGeometry(0.29, 0.285, 0.11, 18), pos: [bx, 0.525, bz] },
    // Flared conical upper vibratory barrel tub
    { geo: new THREE.CylinderGeometry(0.355, 0.27, 0.29, 20), pos: [bx, 0.725, bz] },
    // Angled South side vibratory motor / discharge chute
    { geo: getRoundedBox(0.18, 0.18, 0.28, 0.02, 1), pos: [bx + 0.04, 0.62, bz + 0.34], rot: [0.58, 0, 0] }
  );
  // Black rubber top lip torus, recessed dark interior tub cavity & central vibratory cone hub
  darkBlack.push(
    { geo: new THREE.TorusGeometry(0.34, 0.034, 10, 22), pos: [bx, 0.875, bz], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.32, 0.26, 0.05, 18), pos: [bx, 0.84, bz] },
    { geo: new THREE.CylinderGeometry(0.068, 0.13, 0.19, 14), pos: [bx, 0.83, bz] },
    // Looping black drain hose curving down South-East side to pedestal base
    { geo: new THREE.TorusGeometry(0.14, 0.02, 8, 14, Math.PI * 1.15), pos: [bx + 0.1, 0.3, bz + 0.24], rot: [0, 0.6, Math.PI * 0.65] }
  );
  silverPipe.push({
    geo: new THREE.CylinderGeometry(0.028, 0.028, 0.14, 8),
    pos: [bx + 0.06, 0.56, bz + 0.44],
    rot: [0.58, 0, 0],
  });

  // =========================================================================
  // 2. MESIN WASHING (X = -4.95, Z = 10.45 — Photo 3 center)
  // Vertical cylindrical centrifugal washing drum + boxy side housings + hinged clamp top
  // =========================================================================
  const wx = -4.95;
  const wz = 10.45;
  forestGreen.push(
    // Wide flanged circular steel base
    { geo: new THREE.CylinderGeometry(0.365, 0.375, 0.042, 20), pos: [wx, 0.021, wz] },
    // Main vertical cylindrical spinner drum + top/bottom rolled beads
    { geo: new THREE.CylinderGeometry(0.285, 0.285, 0.89, 20), pos: [wx, 0.485, wz] },
    { geo: new THREE.CylinderGeometry(0.3, 0.3, 0.045, 20), pos: [wx, 0.92, wz] },
    // South (+Z) lower boxy motor drive cover enclosure
    { geo: getRoundedBox(0.34, 0.44, 0.3, 0.02, 2), pos: [wx + 0.04, 0.27, wz + 0.32] },
    // North (-Z) upper electrical / switch housing
    { geo: getRoundedBox(0.24, 0.42, 0.24, 0.015, 1), pos: [wx + 0.02, 0.66, wz - 0.29] },
    // South-West upper smaller actuator housing
    { geo: getRoundedBox(0.2, 0.28, 0.2, 0.012, 1), pos: [wx - 0.14, 0.78, wz + 0.27] },
    // Protruding front-East cylindrical drain spout below nameplate
    { geo: new THREE.CylinderGeometry(0.032, 0.032, 0.13, 10), pos: [wx + 0.32, 0.3, wz - 0.04], rot: [0, 0, Math.PI / 2] },
    // Top circular lid dome & clamp bridge
    { geo: new THREE.CylinderGeometry(0.26, 0.28, 0.055, 18), pos: [wx, 0.96, wz] }
  );
  // Top vertical steel screw-clamp frame & locking bar
  silverPipe.push(
    { geo: getRoundedBox(0.05, 0.17, 0.04, 0.005, 1), pos: [wx, 1.05, wz - 0.13] },
    { geo: getRoundedBox(0.05, 0.17, 0.04, 0.005, 1), pos: [wx, 1.05, wz + 0.13] },
    { geo: getRoundedBox(0.06, 0.045, 0.32, 0.006, 1), pos: [wx, 1.13, wz] },
    { geo: new THREE.CylinderGeometry(0.018, 0.018, 0.18, 8), pos: [wx, 1.08, wz] }
  );
  darkBlack.push({
    geo: new THREE.CylinderGeometry(0.022, 0.022, 0.02, 8),
    pos: [wx + 0.38, 0.3, wz - 0.04],
    rot: [0, 0, Math.PI / 2],
  });

  // =========================================================================
  // 3. MESIN CUTTING (X = -4.95, Z = 12.60 — Photo 2 far-right & Photo 3 left)
  // Rectangular green oil-pan base + upright press frame + side pedal + animated yellow flywheel
  // =========================================================================
  const cx = -4.95;
  const cz = 12.6;
  forestGreen.push(
    // Heavy rectangular green oil-pan pedestal base
    { geo: getRoundedBox(0.7, 0.45, 0.96, 0.016, 2), pos: [cx, 0.225, cz] },
    // Raised drip-tray rim walls atop oil pan
    { geo: getRoundedBox(0.7, 0.05, 0.04, 0.006, 1), pos: [cx, 0.47, cz - 0.46] },
    { geo: getRoundedBox(0.7, 0.05, 0.04, 0.006, 1), pos: [cx, 0.47, cz + 0.46] },
    { geo: getRoundedBox(0.04, 0.05, 0.92, 0.006, 1), pos: [cx + 0.33, 0.47, cz] },
    { geo: getRoundedBox(0.04, 0.05, 0.92, 0.006, 1), pos: [cx - 0.33, 0.47, cz] },
    // Upright cast-iron vertical cutting press frame
    { geo: getRoundedBox(0.48, 0.72, 0.44, 0.016, 2), pos: [cx - 0.06, 0.81, cz - 0.1] },
    // Upper sloped cutter head housing
    { geo: getRoundedBox(0.56, 0.22, 0.38, 0.014, 1), pos: [cx, 1.18, cz - 0.04], rot: [0.35, 0, 0] },
    // Angled South lower side lever / tensioner motor bracket
    { geo: getRoundedBox(0.24, 0.12, 0.34, 0.012, 1), pos: [cx + 0.06, 0.24, cz + 0.62], rot: [0.68, 0, 0] }
  );
  darkBlack.push(
    // Recessed oily tray bottom + cutting die blocks + floor pedal disc
    { geo: getRoundedBox(0.62, 0.02, 0.86, 0.004, 1), pos: [cx, 0.452, cz] },
    { geo: getRoundedBox(0.28, 0.16, 0.22, 0.008, 1), pos: [cx + 0.12, 1.06, cz + 0.08] },
    { geo: new THREE.CylinderGeometry(0.08, 0.09, 0.03, 12), pos: [cx + 0.06, 0.02, cz + 0.74] }
  );
  // Subtle copper coolant tube curving from head down into pan
  copperAccent.push({
    geo: new THREE.TorusGeometry(0.18, 0.012, 6, 12, Math.PI * 0.7),
    pos: [cx + 0.16, 0.72, cz - 0.02],
    rot: [0, Math.PI / 2, -0.4],
  });

  // =========================================================================
  // 4. THREAD ROLLING TRAINING MACHINE + CRATE DOLLIES & SILVER PALLET (X = -5.18, Z = 15.10 — Photo 2 right-center)
  // =========================================================================
  const rx = -5.18;
  const rz = 15.1;
  // Black anti-slip rubber mat beneath Thread Rolling machine
  darkBlack.push({ geo: getRoundedBox(1.66, 0.02, 1.66, 0.004, 1), pos: [rx + 0.08, 0.014, rz] });

  // Heavy cast-iron forest-green Thread Rolling bed, pedestal, upper die head & rear motor housing
  forestGreen.push(
    { geo: getRoundedBox(1.26, 0.66, 1.18, 0.02, 2), pos: [rx - 0.06, 0.35, rz] },
    { geo: getRoundedBox(0.94, 0.44, 0.88, 0.018, 2), pos: [rx - 0.12, 0.86, rz - 0.06] },
    // South feeder support console bracket
    { geo: getRoundedBox(0.54, 0.56, 0.44, 0.015, 1), pos: [rx + 0.12, 0.82, rz + 0.56] },
    // Iconic diagonal teardrop green belt guard on East (+X) side!
    { geo: buildTeardropBeltGuardGeo(), pos: [rx + 0.68, 0, rz], rot: [0, Math.PI / 2, 0] },
    // Tall curved green tubular mast holding white control box & Andon tower on North-East side
    { geo: new THREE.CylinderGeometry(0.026, 0.026, 1.56, 10), pos: [rx + 0.68, 1.24, rz - 0.54] },
    { geo: new THREE.CylinderGeometry(0.026, 0.026, 0.28, 10), pos: [rx + 0.56, 2.0, rz - 0.54], rot: [0, 0, Math.PI / 2] }
  );
  // Off-white electrical control box mounted midway up the green mast (Photo 2!)
  whiteParts.push({ geo: getRoundedBox(0.24, 0.32, 0.24, 0.012, 1), pos: [rx + 0.68, 1.5, rz - 0.54] });

  // Stainless-steel cylindrical vibratory bowl feeder + stacked spiral track rings + angled chute
  const bowlX = rx + 0.16;
  const bowlZ = rz + 0.56;
  stainlessBowl.push(
    { geo: new THREE.CylinderGeometry(0.265, 0.245, 0.25, 20), pos: [bowlX, 1.24, bowlZ] },
    { geo: new THREE.TorusGeometry(0.272, 0.018, 8, 20), pos: [bowlX, 1.34, bowlZ], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.TorusGeometry(0.266, 0.015, 8, 20), pos: [bowlX, 1.25, bowlZ], rot: [Math.PI / 2, 0, 0] },
    // Feed track chute running North from vibratory bowl into rolling dies
    { geo: getRoundedBox(0.08, 0.05, 0.52, 0.006, 1), pos: [bowlX - 0.12, 1.18, bowlZ - 0.32], rot: [-0.22, 0.25, 0] }
  );
  darkBlack.push(
    { geo: new THREE.CylinderGeometry(0.22, 0.22, 0.06, 16), pos: [bowlX, 1.1, bowlZ] },
    { geo: new THREE.CylinderGeometry(0.15, 0.15, 0.12, 14), pos: [rx + 0.64, 0.42, rz + 0.36], rot: [0, 0, Math.PI / 2] }
  );

  // 2 Red Plastic Bins on mini silver pipe dolly right East of Thread Rolling belt guard (Photo 2!)
  const rRedX = -4.08;
  const rRedZ = 14.66;
  pushMiniDolly(silverPipe, darkBlack, rRedX, rRedZ, 0.36, 0.68, 0.14);
  pushSlattedCrate(redCrate, redCrate, rRedX, 0.26, rRedZ - 0.16, 0.32, 0.22, 0.28);
  pushSlattedCrate(redCrate, redCrate, rRedX, 0.26, rRedZ + 0.16, 0.32, 0.22, 0.28);

  // 3-High Dark-Green Slatted Crate Stack with White Lid on silver pipe dolly (X = -3.96, Z = 13.96 — Photo 2!)
  const gStkX = -3.96;
  const gStkZ = 13.96;
  pushMiniDolly(silverPipe, darkBlack, gStkX, gStkZ, 0.46, 0.56, 0.14);
  for (let i = 0; i < 3; i++) {
    pushSlattedCrate(darkGreenCrate, darkGreenCrate, gStkX, 0.27 + i * 0.24, gStkZ, 0.42, 0.23, 0.52);
  }
  whiteParts.push({ geo: getRoundedBox(0.45, 0.045, 0.55, 0.008, 1), pos: [gStkX, 0.895, gStkZ] });

  // Empty Low Silver Aluminum-Pipe Pallet Stand near aisle (X = -2.85, Z = 14.25 — Photo 2 bottom-right!)
  const epX = -2.85;
  const epZ = 14.25;
  pushMiniDolly(silverPipe, darkBlack, epX, epZ, 0.76, 0.64, 0.14);
  // 2 interior longitudinal silver cross-pipes
  silverPipe.push(
    { geo: new THREE.CylinderGeometry(0.013, 0.013, 0.74, 8), pos: [epX, 0.14, epZ - 0.11], rot: [0, 0, Math.PI / 2] },
    { geo: new THREE.CylinderGeometry(0.013, 0.013, 0.74, 8), pos: [epX, 0.14, epZ + 0.11], rot: [0, 0, Math.PI / 2] }
  );

  // Subtle background details in gap between Rolling & Heading (Photo 2 behind POST KANBAN):
  // Small 2-high green crate stack + black round-base standing fan
  pushMiniDolly(silverPipe, darkBlack, -5.55, 16.35, 0.42, 0.48, 0.14);
  pushSlattedCrate(darkGreenCrate, darkGreenCrate, -5.55, 0.26, 16.35, 0.38, 0.22, 0.44);
  pushSlattedCrate(darkGreenCrate, darkGreenCrate, -5.55, 0.49, 16.35, 0.38, 0.22, 0.44);
  darkBlack.push(
    { geo: new THREE.CylinderGeometry(0.22, 0.24, 0.035, 16), pos: [-4.52, 0.02, 16.35] },
    { geo: new THREE.CylinderGeometry(0.018, 0.024, 1.02, 8), pos: [-4.52, 0.54, 16.35] },
    { geo: new THREE.TorusGeometry(0.19, 0.012, 6, 16), pos: [-4.52, 1.12, 16.35], rot: [0, Math.PI / 2, 0] }
  );

  // =========================================================================
  // 5. COLD HEADING TRAINING MACHINE (X = -5.30, Z = 17.75 — Photo 2 left-center)
  // Large sloped trapezoidal green acoustic enclosure + service doors + wire feeder + Andon tower
  // =========================================================================
  const hx = -5.3;
  const hz = 17.75;
  // Black anti-slip rubber mat beneath Cold Heading machine
  darkBlack.push({ geo: getRoundedBox(1.66, 0.02, 1.66, 0.004, 1), pos: [hx + 0.08, 0.014, hz] });

  // Main sloped trapezoidal forest-green acoustic enclosure
  forestGreen.push(
    { geo: buildTrapezoidHeadingHoodGeo(), pos: [hx, 0, hz], rot: [0, Math.PI / 2, 0] },
    // South (+Z) protruding wire-feed straightening & cutoff mechanism
    { geo: getRoundedBox(0.56, 0.58, 0.44, 0.015, 1), pos: [hx - 0.14, 0.44, hz + 0.88] },
    { geo: getRoundedBox(0.32, 0.26, 0.24, 0.01, 1), pos: [hx + 0.02, 0.86, hz + 0.84] },
    // Rear-North green mast & upper control housing carrying 3-color Andon signal tower (Photo 2!)
    { geo: new THREE.CylinderGeometry(0.026, 0.026, 0.92, 10), pos: [hx + 0.12, 1.68, hz - 0.44] },
    { geo: getRoundedBox(0.28, 0.34, 0.32, 0.014, 1), pos: [hx + 0.14, 1.82, hz - 0.44] }
  );
  // East access door seam lines, 6 chrome barrel hinges & dark pull handle on trapezoid front
  darkBlack.push(
    { geo: getRoundedBox(0.016, 1.16, 0.016, 0.002, 1), pos: [hx + 0.645, 0.64, hz] },
    { geo: getRoundedBox(0.016, 1.16, 0.016, 0.002, 1), pos: [hx + 0.645, 0.64, hz - 0.34] },
    { geo: getRoundedBox(0.016, 1.16, 0.016, 0.002, 1), pos: [hx + 0.645, 0.64, hz + 0.34] },
    { geo: getRoundedBox(0.04, 0.18, 0.024, 0.004, 1), pos: [hx + 0.66, 0.64, hz - 0.06] },
    // Small dark wire-entry guide block on South side
    { geo: getRoundedBox(0.26, 0.12, 0.22, 0.008, 1), pos: [hx + 0.22, 0.72, hz + 0.94] }
  );
  for (const hy of [0.28, 0.68, 1.06]) {
    silverPipe.push(
      { geo: getRoundedBox(0.028, 0.055, 0.026, 0.004, 1), pos: [hx + 0.645, hy, hz - 0.34] },
      { geo: getRoundedBox(0.028, 0.055, 0.026, 0.004, 1), pos: [hx + 0.645, hy, hz + 0.34] }
    );
  }
  // 2 Red Plastic Bins on mini silver pipe dolly right East of Cold Heading hood (Photo 2!)
  const hRedX = -4.16;
  const hRedZ = 17.32;
  pushMiniDolly(silverPipe, darkBlack, hRedX, hRedZ, 0.36, 0.68, 0.14);
  pushSlattedCrate(redCrate, redCrate, hRedX, 0.26, hRedZ - 0.16, 0.32, 0.22, 0.28);
  pushSlattedCrate(redCrate, redCrate, hRedX, 0.26, hRedZ + 0.16, 0.32, 0.22, 0.28);

  // =========================================================================
  // 6. FREESTANDING ROYAL-BLUE "POST KANBAN — HEADING & ROLLING" STAND (X = -2.95, Z = 16.55 — Photo 2 foreground!)
  // =========================================================================
  const pkX = -2.95;
  const pkZ = 16.55;
  const pkD = 0.42;
  const pkW = 0.86;
  const pkH = 1.96;
  // 4 tall slender silver pipe legs + bottom H-frame + top tie bars
  for (const dx of [-pkD / 2, pkD / 2]) {
    for (const dz of [-pkW / 2, pkW / 2]) {
      silverPipe.push({ geo: new THREE.CylinderGeometry(0.017, 0.017, pkH, 8), pos: [pkX + dx, pkH / 2, pkZ + dz] });
      darkBlack.push({ geo: new THREE.CylinderGeometry(0.024, 0.024, 0.026, 8), pos: [pkX + dx, 0.016, pkZ + dz] });
    }
    silverPipe.push({
      geo: new THREE.CylinderGeometry(0.016, 0.016, pkW, 8),
      pos: [pkX + dx, 0.06, pkZ],
      rot: [Math.PI / 2, 0, 0],
    });
  }
  for (const dz of [-pkW / 2, pkW / 2]) {
    silverPipe.push(
      { geo: new THREE.CylinderGeometry(0.016, 0.016, pkD, 8), pos: [pkX, 0.06, pkZ + dz], rot: [0, 0, Math.PI / 2] },
      { geo: new THREE.CylinderGeometry(0.015, 0.015, pkD, 8), pos: [pkX, pkH - 0.04, pkZ + dz], rot: [0, 0, Math.PI / 2] }
    );
  }
  // Upper royal-blue steel board housing mounted cleanly on East face of pipe frame (Y: 0.94 .. 1.94)
  royalBlue.push(
    { geo: getRoundedBox(0.075, 1.0, pkW + 0.04, 0.012, 1), pos: [pkX + pkD / 2, 1.44, pkZ] },
    // Small top & bottom protruding rim caps around the recessed card rack slot
    { geo: getRoundedBox(0.11, 0.026, pkW - 0.06, 0.004, 1), pos: [pkX + pkD / 2 + 0.028, 1.48, pkZ] },
    { geo: getRoundedBox(0.11, 0.026, pkW - 0.06, 0.004, 1), pos: [pkX + pkD / 2 + 0.028, 1.28, pkZ] }
  );

  // =========================================================================
  // 7. 2 TALL 4-HIGH STACKS OF ROYAL-BLUE SLATTED POLYBOXES WITH WHITE LIDS + 1 LOOSE BLUE CRATE (Photo 2 left!)
  // =========================================================================
  const pbX = -2.95;
  const pbZCols = [17.78, 18.34];
  // Low pallet base under both 4-high blue stacks
  pushMiniDolly(silverPipe, darkBlack, pbX, 18.06, 0.56, 1.12, 0.1);
  for (const colZ of pbZCols) {
    for (let st = 0; st < 4; st++) {
      pushSlattedCrate(blueCrate, blueCrate, pbX, 0.24 + st * 0.255, colZ, 0.52, 0.245, 0.48);
    }
    // Thick translucent white snap-on plastic lid topping each 4-high stack!
    whiteParts.push({ geo: getRoundedBox(0.55, 0.05, 0.51, 0.01, 1), pos: [pbX, 1.155, colZ] });
  }
  // Single open royal-blue polybox on its own mini silver pipe dolly right behind/South-West of the stacks
  const lbX = -4.02;
  const lbZ = 18.42;
  pushMiniDolly(silverPipe, darkBlack, lbX, lbZ, 0.48, 0.4, 0.13);
  pushSlattedCrate(blueCrate, blueCrate, lbX, 0.25, lbZ, 0.46, 0.22, 0.36);

  cachedGmGeos = {
    forestGreen: mergeTransformedGeometries(forestGreen),
    darkGreenCrate: mergeTransformedGeometries(darkGreenCrate),
    greenTape: mergeTransformedGeometries(greenTape),
    silverPipe: mergeTransformedGeometries(silverPipe),
    stainlessBowl: mergeTransformedGeometries(stainlessBowl),
    darkBlack: mergeTransformedGeometries(darkBlack),
    royalBlue: mergeTransformedGeometries(royalBlue),
    blueCrate: mergeTransformedGeometries(blueCrate),
    redCrate: mergeTransformedGeometries(redCrate),
    whiteParts: mergeTransformedGeometries(whiteParts),
    copperAccent: mergeTransformedGeometries(copperAccent),
  };
  return cachedGmGeos;
}

/**
 * Row of 5 Forest-Green Industrial Training Machines + Standing POST KANBAN + Blue Polybox Stacks:
 * - MESIN BARREL, MESIN WASHING, MESIN CUTTING (with animated yellow 5-spoke flywheel)
 * - Thread Rolling Training Machine (diagonal teardrop belt guard, red flywheel, stainless vibratory bowl, Andon tower, green/red crate dollies & empty silver pallet stand)
 * - Cold Heading Training Machine (sloped trapezoidal green acoustic hood, Andon tower, 2 red bins)
 * - Freestanding Royal-Blue "POST KANBAN — HEADING & ROLLING" Stand & 2×4 Royal-Blue Polyboxes with White Lids
 */
export const TrainingGreenMachinesRow = memo(function TrainingGreenMachinesRow() {
  const geos = useMemo(() => getGreenMachinesGeos(), []);
  const cuttingWheelRef = useRef<THREE.Group>(null);
  const rollingWheelRef = useRef<THREE.Group>(null);

  const tex = useMemo(
    () => ({
      postKanban: getTcPostKanbanStandingTexture(),
      lblBarrel: getTcSmallLabelTexture('MESIN', 'BARREL', '#f8fafc', '#0f172a', '#cbd5e1'),
      lblWashing: getTcSmallLabelTexture('MESIN', 'WASHING', '#f8fafc', '#0f172a', '#cbd5e1'),
      lblCutting: getTcSmallLabelTexture('MESIN', 'CUTTING', '#f8fafc', '#0f172a', '#cbd5e1'),
    }),
    []
  );

  const mats = useMemo(
    () => ({
      forestGreen: new THREE.MeshPhysicalMaterial({
        color: 0x1e6b34,
        roughness: 0.36,
        metalness: 0.2,
        clearcoat: 0.32,
        clearcoatRoughness: 0.3,
      }),
      darkGreenCrate: new THREE.MeshPhysicalMaterial({
        color: 0x15803d,
        roughness: 0.38,
        metalness: 0.04,
        clearcoat: 0.32,
      }),
      greenTape: new THREE.MeshStandardMaterial({
        color: 0x14532d,
        roughness: 0.42,
      }),
      stainlessBowl: new THREE.MeshStandardMaterial({
        color: 0xd1d5db,
        roughness: 0.24,
        metalness: 0.78,
      }),
      royalBlue: new THREE.MeshPhysicalMaterial({
        color: 0x0284c7,
        roughness: 0.34,
        metalness: 0.1,
        clearcoat: 0.36,
      }),
      blueCrate: new THREE.MeshPhysicalMaterial({
        color: 0x1d4ed8,
        roughness: 0.34,
        metalness: 0.04,
        clearcoat: 0.35,
      }),
      redCrate: new THREE.MeshPhysicalMaterial({
        color: 0xdc2626,
        roughness: 0.36,
        metalness: 0.05,
        clearcoat: 0.35,
      }),
      yellowWheel: new THREE.MeshPhysicalMaterial({
        color: 0xeab308,
        roughness: 0.3,
        metalness: 0.28,
        clearcoat: 0.4,
      }),
      redWheel: new THREE.MeshPhysicalMaterial({
        color: 0xb91c1c,
        roughness: 0.34,
        metalness: 0.25,
        clearcoat: 0.3,
      }),
      copperAccent: new THREE.MeshStandardMaterial({
        color: 0xb45309,
        roughness: 0.32,
        metalness: 0.65,
      }),
      andonRed: new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.45, roughness: 0.2 }),
      andonYellow: new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xeab308, emissiveIntensity: 1.45, roughness: 0.2 }),
      andonGreen: new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 1.7, roughness: 0.2 }),
    }),
    []
  );

  // Merged 5-spoke yellow flywheel geometry for MESIN CUTTING (1 draw call!)
  const yellowFlywheelGeo = useMemo(() => {
    const parts: GeometryPart[] = [
      { geo: new THREE.TorusGeometry(0.24, 0.026, 10, 22) },
      { geo: new THREE.CylinderGeometry(0.048, 0.048, 0.055, 12), rot: [Math.PI / 2, 0, 0] },
    ];
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      parts.push({
        geo: new THREE.BoxGeometry(0.032, 0.44, 0.022),
        rot: [0, 0, a],
      });
    }
    return mergeTransformedGeometries(parts);
  }, []);

  // Merged crimson-red flywheel rim peeking behind Thread Rolling's green teardrop belt guard (1 draw call!)
  const redFlywheelGeo = useMemo(() => {
    const parts: GeometryPart[] = [
      { geo: new THREE.TorusGeometry(0.305, 0.032, 10, 20) },
      { geo: new THREE.CylinderGeometry(0.055, 0.055, 0.06, 10), rot: [Math.PI / 2, 0, 0] },
    ];
    for (let i = 0; i < 4; i++) {
      parts.push({
        geo: new THREE.BoxGeometry(0.036, 0.56, 0.024),
        rot: [0, 0, (i * Math.PI) / 4],
      });
    }
    return mergeTransformedGeometries(parts);
  }, []);

  useFrame((_, delta) => {
    if (usePlantStore.getState().isPaused) return;
    const dt = Math.min(delta, 0.05);
    if (cuttingWheelRef.current) {
      cuttingWheelRef.current.rotation.z -= dt * 1.45;
    }
    if (rollingWheelRef.current) {
      rollingWheelRef.current.rotation.z -= dt * 1.15;
    }
  });

  return (
    <group name="training-green-machines-row">
      {/* Merged Static Geometry Meshes (lean GPU draw-call budget) */}
      <mesh geometry={geos.greenTape} material={mats.greenTape} receiveShadow />
      <mesh geometry={geos.forestGreen} material={mats.forestGreen} castShadow receiveShadow />
      <mesh geometry={geos.darkGreenCrate} material={mats.darkGreenCrate} receiveShadow />
      <mesh geometry={geos.silverPipe} material={MATS.silverMetal} />
      <mesh geometry={geos.stainlessBowl} material={mats.stainlessBowl} />
      <mesh geometry={geos.darkBlack} material={MATS.darkSteel} receiveShadow />
      <mesh geometry={geos.royalBlue} material={mats.royalBlue} castShadow />
      <mesh geometry={geos.blueCrate} material={mats.blueCrate} castShadow receiveShadow />
      <mesh geometry={geos.redCrate} material={mats.redCrate} receiveShadow />
      <mesh geometry={geos.whiteParts} material={MATS.panelWhite} />
      <mesh geometry={geos.copperAccent} material={mats.copperAccent} />

      {/* Animated Golden-Yellow 5-Spoke Flywheel on MESIN CUTTING (Photo 2 & 3!) */}
      <group position={[-4.65, 1.01, 12.76]} rotation={[0, Math.PI / 2 - 0.14, 0]}>
        <group ref={cuttingWheelRef}>
          <mesh geometry={yellowFlywheelGeo} material={mats.yellowWheel} />
        </group>
      </group>

      {/* Animated Crimson-Red Flywheel peeking behind Thread Rolling's green teardrop belt guard (Photo 2!) */}
      <group position={[-4.63, 0.94, 14.86]} rotation={[0, Math.PI / 2, 0]}>
        <group ref={rollingWheelRef}>
          <mesh geometry={redFlywheelGeo} material={mats.redWheel} />
        </group>
      </group>

      {/* Crisp White Nameplates wrapping MESIN BARREL & MESIN WASHING drums + flat MESIN CUTTING panel */}
      <mesh position={[-4.95, 0.26, 8.45]}>
        <cylinderGeometry args={[0.262, 0.262, 0.23, 14, 1, true, Math.PI / 2 - 0.55, 1.1]} />
        <meshStandardMaterial map={tex.lblBarrel} roughness={0.34} />
      </mesh>
      <mesh position={[-4.95, 0.56, 10.45]}>
        <cylinderGeometry args={[0.292, 0.292, 0.26, 14, 1, true, Math.PI / 2 - 0.52, 1.04]} />
        <meshStandardMaterial map={tex.lblWashing} roughness={0.34} />
      </mesh>
      <mesh position={[-4.594, 0.24, 12.6]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.34, 0.24]} />
        <meshStandardMaterial map={tex.lblCutting} roughness={0.34} />
      </mesh>

      {/* Standing "POST KANBAN — HEADING & ROLLING" Front Graphic (facing East +X toward center walkway) */}
      <mesh position={[-2.698, 1.44, 16.55]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.84, 0.98]} />
        <meshStandardMaterial map={tex.postKanban} roughness={0.3} metalness={0.08} />
      </mesh>

      {/* 2 Tall 3-Color Red / Yellow / Green Andon Signal Towers (Thread Rolling & Cold Heading — Photo 2!) */}
      {[
        [-4.5, 2.08, 14.56],
        [-5.16, 2.28, 17.31],
      ].map(([ax, ay, az], idx) => (
        <group key={`gm-andon-${idx}`} position={[ax, ay, az]}>
          <mesh position={[0, 0.14, 0]} material={mats.andonRed}>
            <cylinderGeometry args={[0.044, 0.044, 0.095, 10]} />
          </mesh>
          <mesh position={[0, 0.04, 0]} material={mats.andonYellow}>
            <cylinderGeometry args={[0.044, 0.044, 0.095, 10]} />
          </mesh>
          <mesh position={[0, -0.06, 0]} material={mats.andonGreen}>
            <cylinderGeometry args={[0.044, 0.044, 0.095, 10]} />
          </mesh>
        </group>
      ))}
    </group>
  );
});
