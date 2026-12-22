import { memo, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { usePlantStore } from '../../../store/usePlantStore';
import { GeometryPart, mergeTransformedGeometries } from '../../../three/geometryUtils';
import { MATS, getRoundedBox } from '../../../three/materials';
import {
  getTcComicSafetyPosterTexture,
  getTcEdmControlPanelTexture,
  getTcEdmDroTexture,
  getTcEdmTankDecalTexture,
  getTcSmallLabelTexture,
} from '../../../three/textures';

// South-East Machine Bay of Ruang Training Mesin (immediately South of Plating Machine & Blue Partition,
// aligned sejajar along the Right side of the center aisle X = 6.90 .. 13.6, Z = 20.5 .. 25.85):
// 1) Cyan Die-Sinking EDM SF-230 + Cyan Control Cabinet (X: 6.95 .. 9.45, Z: 20.65 .. 21.95)
// 2) Beige/Black Automatic Vibratory-Bowl Optical Sorting Machine (X: 10.1 .. 12.85, Z: 21.35 .. 22.75)
// 3) Emerald-Green Partition Screen (X = 6.90, Z: 23.15 .. 25.70) hiding:
// 4) Green Mechanical Thread-Rolling / Slotting Machine with Spinning Orange 5-Spoke Flywheel (X = 10.55, Z = 24.45)

interface EdmCornerGeos {
  offWhite: THREE.BufferGeometry;
  edmCyan: THREE.BufferGeometry;
  darkSteel: THREE.BufferGeometry;
  silverMetal: THREE.BufferGeometry;
  copperMetal: THREE.BufferGeometry;
  emeraldScreen: THREE.BufferGeometry;
  forestGreen: THREE.BufferGeometry;
  rubberBlack: THREE.BufferGeometry;
  amberGlass: THREE.BufferGeometry;
  royalBlue: THREE.BufferGeometry;
  fanTeal: THREE.BufferGeometry;
}

let cachedEcGeos: EdmCornerGeos | null = null;

function getEdmCornerGeos(): EdmCornerGeos {
  if (cachedEcGeos) return cachedEcGeos;

  const offWhite: GeometryPart[] = [];
  const edmCyan: GeometryPart[] = [];
  const darkSteel: GeometryPart[] = [];
  const silverMetal: GeometryPart[] = [];
  const copperMetal: GeometryPart[] = [];
  const emeraldScreen: GeometryPart[] = [];
  const forestGreen: GeometryPart[] = [];
  const rubberBlack: GeometryPart[] = [];
  const amberGlass: GeometryPart[] = [];
  const royalBlue: GeometryPart[] = [];
  const fanTeal: GeometryPart[] = [];

  // =========================================================================
  // 1. TURQUOISE / CYAN DIE-SINKING EDM MACHINE "SF-230" + CONTROL CABINET (Photos 1 & 2)
  // Positioned right beside the blue partition & sejajar with Robot Cell (West face X = 6.95)
  // =========================================================================
  const ex = 7.62;
  const ez = 21.32;

  // Heavy off-white cast-iron base pedestal (X: 6.95 .. 8.30, Z: 20.72 .. 21.92, Y: 0 .. 0.78)
  offWhite.push(
    { geo: getRoundedBox(1.34, 0.78, 1.18, 0.02, 2), pos: [ex, 0.39, ez] },
    // West front recessed ventilation cover plate
    { geo: getRoundedBox(0.04, 0.62, 0.78, 0.01, 1), pos: [ex - 0.68, 0.37, ez] },
    // South circular flywheel/access cover disc on pedestal side
    { geo: new THREE.CylinderGeometry(0.16, 0.16, 0.06, 16), pos: [ex + 0.18, 0.38, ez + 0.61], rot: [Math.PI / 2, 0, 0] },
    // Precision X-Y cross-slide compound saddle & bed rails atop pedestal (Y: 0.78 .. 1.02)
    { geo: getRoundedBox(1.18, 0.12, 0.96, 0.012, 1), pos: [ex - 0.02, 0.84, ez] },
    { geo: getRoundedBox(0.96, 0.12, 0.86, 0.012, 1), pos: [ex - 0.04, 0.96, ez] },
    // Tall rear vertical white C-frame machine column rising at East back of base (Y: 0.78 .. 2.38)
    { geo: getRoundedBox(0.46, 1.62, 0.56, 0.02, 2), pos: [ex + 0.42, 1.58, ez - 0.18] },
    { geo: getRoundedBox(0.54, 0.52, 0.42, 0.018, 1), pos: [ex + 0.16, 2.08, ez - 0.14] }
  );

  // Louver ventilation slots on West base door
  for (let r = 0; r < 8; r++) {
    darkSteel.push(
      { geo: getRoundedBox(0.016, 0.02, 0.28, 0.002, 1), pos: [ex - 0.705, 0.18 + r * 0.056, ez - 0.18] },
      { geo: getRoundedBox(0.016, 0.02, 0.28, 0.002, 1), pos: [ex - 0.705, 0.18 + r * 0.056, ez + 0.18] }
    );
  }

  // Two spoked black manual crank handwheels (West front X-axis + South Y-axis, Photo 2!)
  darkSteel.push(
    { geo: new THREE.CylinderGeometry(0.11, 0.11, 0.045, 16), pos: [ex - 0.72, 0.94, ez - 0.06], rot: [0, 0, Math.PI / 2] },
    { geo: new THREE.CylinderGeometry(0.02, 0.02, 0.1, 8), pos: [ex - 0.78, 0.99, ez - 0.06], rot: [0, 0, Math.PI / 2] },
    { geo: new THREE.CylinderGeometry(0.11, 0.11, 0.045, 16), pos: [ex - 0.12, 0.92, ez + 0.54], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.02, 0.02, 0.1, 8), pos: [ex - 0.12, 0.97, ez + 0.6], rot: [Math.PI / 2, 0, 0] },
    // Small handwheel mounted high on column side
    { geo: new THREE.CylinderGeometry(0.08, 0.08, 0.035, 14), pos: [ex + 0.18, 1.88, ez - 0.36], rot: [Math.PI / 2, 0, 0] }
  );

  // Iconic Vibrant Cyan/Turquoise Dielectric Work Tank "SF-230" (open-top 4-wall basin with latches!)
  const tkY = 1.24;
  edmCyan.push(
    // Tank bottom & 4 side walls
    { geo: getRoundedBox(0.98, 0.06, 0.86, 0.01, 1), pos: [ex - 0.06, tkY - 0.18, ez + 0.04] },
    { geo: getRoundedBox(0.06, 0.42, 0.86, 0.01, 1), pos: [ex - 0.52, tkY, ez + 0.04] }, // West front drop door
    { geo: getRoundedBox(0.06, 0.42, 0.86, 0.01, 1), pos: [ex + 0.4, tkY, ez + 0.04] }, // East back wall
    { geo: getRoundedBox(0.96, 0.42, 0.06, 0.01, 1), pos: [ex - 0.06, tkY, ez - 0.36] }, // North wall
    { geo: getRoundedBox(0.96, 0.42, 0.06, 0.01, 1), pos: [ex - 0.06, tkY, ez + 0.44] }, // South wall
    // Tall Cyan Vertical Ram Head Housing (iconic signature silhouette in Photos 1 & 2!)
    { geo: getRoundedBox(0.32, 0.82, 0.34, 0.018, 2), pos: [ex - 0.08, 2.26, ez - 0.02] }
  );
  // Blue oval logo badge at top of Cyan ram head
  royalBlue.push({ geo: getRoundedBox(0.02, 0.075, 0.12, 0.01, 1), pos: [ex - 0.245, 2.52, ez - 0.02] });
  // Amber dielectric oil level sight window on front-right of cyan tank
  amberGlass.push({ geo: getRoundedBox(0.03, 0.12, 0.14, 0.006, 1), pos: [ex - 0.555, 1.18, ez + 0.24] });
  // Black rubber accordion ram bellows + copper electrode chuck descending into cyan tank
  darkSteel.push(
    { geo: new THREE.CylinderGeometry(0.095, 0.105, 0.32, 14), pos: [ex - 0.08, 1.72, ez - 0.02] },
    // Overhead looping black flex conduit into top of cyan ram head
    { geo: new THREE.TorusGeometry(0.24, 0.024, 8, 16, Math.PI), pos: [ex + 0.16, 2.54, ez - 0.12], rot: [0, 0.2, 0] }
  );
  copperMetal.push(
    { geo: new THREE.CylinderGeometry(0.075, 0.075, 0.09, 14), pos: [ex - 0.08, 1.52, ez - 0.02] },
    { geo: new THREE.CylinderGeometry(0.028, 0.028, 0.18, 10), pos: [ex - 0.08, 1.38, ez - 0.02] }
  );
  // Swivel-Arm Digital DRO Box on North-West side of column (Photo 2!)
  silverMetal.push(
    { geo: new THREE.CylinderGeometry(0.018, 0.018, 0.44, 8), pos: [ex - 0.22, 1.66, ez - 0.34], rot: [0, 0, Math.PI / 2] }
  );
  darkSteel.push({ geo: getRoundedBox(0.14, 0.26, 0.34, 0.012, 1), pos: [ex - 0.46, 1.66, ez - 0.36], rot: [0, 0.24, 0] });

  // Matching Tall Off-White & Cyan-Framed EDM Electrical Power Cabinet immediately East/behind column (X = 8.92, Z = 21.05)
  const cx = 8.95;
  const cz = 21.05;
  offWhite.push({ geo: getRoundedBox(0.76, 1.82, 0.92, 0.02, 2), pos: [cx, 0.91, cz] });
  // Signature Cyan/Turquoise wrap-around front control bezel frame (Photo 2!)
  edmCyan.push(
    { geo: getRoundedBox(0.8, 1.86, 0.08, 0.015, 1), pos: [cx, 0.93, cz + 0.44] },
    { geo: getRoundedBox(0.8, 0.08, 0.94, 0.01, 1), pos: [cx, 1.84, cz] }
  );
  // Side cabinet cooling louvers
  for (let r = 0; r < 7; r++) {
    darkSteel.push({ geo: getRoundedBox(0.016, 0.022, 0.34, 0.002, 1), pos: [cx - 0.388, 0.26 + r * 0.07, cz + 0.05] });
  }

  // =========================================================================
  // 2. BEIGE / BLACK AUTOMATIC VIBRATORY-BOWL OPTICAL SORTING MACHINE (Photos 1 & 2!)
  // Positioned deeper East right South of the Black Water Tank (X: 10.15 .. 12.85, Z: 21.4 .. 22.7)
  // =========================================================================
  const sx = 11.48;
  const sz = 22.02;
  // Rectangular off-white/beige industrial cabinet base (2.55 m along X × 1.16 m along Z × 0.94 m tall)
  offWhite.push(
    { geo: getRoundedBox(2.55, 0.92, 1.16, 0.02, 2), pos: [sx, 0.48, sz] },
    // Upper rear arched housing on East half (toward East wall)
    { geo: getRoundedBox(1.26, 0.86, 1.12, 0.06, 2), pos: [sx + 0.56, 1.35, sz] },
    // Sloped South operator control wing
    { geo: getRoundedBox(0.68, 0.24, 0.34, 0.02, 1), pos: [sx + 0.72, 1.04, sz + 0.64], rot: [0.48, 0, 0] }
  );
  // Glossy dark-black curved inspection hood shroud covering East top chamber (Photo 1 & 2!)
  darkSteel.push(
    { geo: getRoundedBox(1.12, 0.78, 0.92, 0.08, 2), pos: [sx + 0.62, 1.38, sz + 0.08], rot: [0.18, 0, 0] },
    // Flat black monitor display mounted near center between bowl and hood
    { geo: getRoundedBox(0.06, 0.34, 0.46, 0.01, 1), pos: [sx - 0.06, 1.48, sz - 0.16], rot: [0, 0.35, 0] },
    // Leveling caster feet under base
    { geo: new THREE.CylinderGeometry(0.04, 0.04, 0.06, 8), pos: [sx - 1.15, 0.03, sz - 0.48] },
    { geo: new THREE.CylinderGeometry(0.04, 0.04, 0.06, 8), pos: [sx - 1.15, 0.03, sz + 0.48] },
    { geo: new THREE.CylinderGeometry(0.04, 0.04, 0.06, 8), pos: [sx + 1.15, 0.03, sz - 0.48] },
    { geo: new THREE.CylinderGeometry(0.04, 0.04, 0.06, 8), pos: [sx + 1.15, 0.03, sz + 0.48] }
  );
  // Twin Dark-Green Vibratory Mounting Blocks + Brushed Stainless Cylindrical Vibratory Bowl Feeder on West tabletop!
  forestGreen.push(
    { geo: getRoundedBox(0.76, 0.14, 0.24, 0.01, 1), pos: [sx - 0.68, 1.01, sz - 0.22] },
    { geo: getRoundedBox(0.76, 0.14, 0.24, 0.01, 1), pos: [sx - 0.68, 1.01, sz + 0.22] }
  );
  silverMetal.push(
    // Stainless vibratory bowl body + flared upper rim + linear exit feeder track
    { geo: new THREE.CylinderGeometry(0.28, 0.25, 0.36, 18), pos: [sx - 0.68, 1.26, sz] },
    { geo: new THREE.CylinderGeometry(0.35, 0.28, 0.09, 18), pos: [sx - 0.68, 1.46, sz] },
    { geo: getRoundedBox(0.62, 0.09, 0.14, 0.01, 1), pos: [sx - 0.22, 1.24, sz + 0.14] },
    // Exposed dual pneumatic FRL air-filter regulators on lower West front base (Photo 2!)
    { geo: new THREE.CylinderGeometry(0.038, 0.034, 0.18, 10), pos: [sx - 1.3, 0.26, sz + 0.12] },
    { geo: new THREE.CylinderGeometry(0.038, 0.034, 0.18, 10), pos: [sx - 1.3, 0.26, sz + 0.24] },
    { geo: getRoundedBox(0.05, 0.05, 0.24, 0.005, 1), pos: [sx - 1.3, 0.36, sz + 0.18] }
  );

  // =========================================================================
  // 3. EMERALD-GREEN FABRIC PARTITION SCREEN + EXIT DOORMAT (Photo 1 right foreground!)
  // Standing DEAD-FLUSH SEJAJAR at X = 6.90, Z = 23.15 .. 25.70 (hiding the Green Flywheel Machine behind it)
  // =========================================================================
  const scrX = 6.9;
  const scrZ = 24.42;
  const scrLen = 2.58;
  const scrH = 1.34;
  emeraldScreen.push({ geo: getRoundedBox(0.065, scrH, scrLen, 0.012, 1), pos: [scrX, 0.14 + scrH / 2, scrZ] });
  // Crisp white top header rail & corner gusset brackets (exact match to Photo 1!)
  offWhite.push(
    { geo: getRoundedBox(0.085, 0.075, scrLen + 0.04, 0.008, 1), pos: [scrX, 0.14 + scrH + 0.02, scrZ] },
    { geo: getRoundedBox(0.085, 0.22, 0.06, 0.006, 1), pos: [scrX, 0.14 + scrH - 0.07, scrZ - scrLen / 2] },
    { geo: getRoundedBox(0.085, 0.22, 0.06, 0.006, 1), pos: [scrX, 0.14 + scrH - 0.07, scrZ + scrLen / 2] }
  );
  // Slim silver metal support feet lifting screen 14 cm off yellow floor
  for (const dz of [-scrLen / 2 + 0.06, scrLen / 2 - 0.06]) {
    silverMetal.push(
      { geo: new THREE.CylinderGeometry(0.018, 0.018, 0.16, 8), pos: [scrX, 0.08, scrZ + dz] },
      { geo: getRoundedBox(0.28, 0.022, 0.05, 0.004, 1), pos: [scrX, 0.018, scrZ + dz] }
    );
  }
  // Dark-charcoal entrance floor mat in front of South exit corridor (bottom-right of Photo 1!)
  rubberBlack.push({ geo: getRoundedBox(1.45, 0.014, 0.72, 0.004, 1), pos: [4.65, 0.014, 25.15] });

  // =========================================================================
  // 4. GREEN MECHANICAL THREAD-ROLLING / SLOTTING MACHINE WITH ORANGE FLYWHEEL (Photo 3!)
  // Tucked cleanly behind the Emerald-Green Partition Screen at X = 10.55, Z = 24.45
  // =========================================================================
  const gx = 10.55;
  const gz = 24.45;

  // Large matte-black rubber anti-fatigue mat extending West/South beside oil drip pan (Photo 3!)
  rubberBlack.push({ geo: getRoundedBox(2.25, 0.016, 1.55, 0.004, 1), pos: [gx - 1.55, 0.014, gz + 0.15] });

  // Forest-Green Welded Steel Oil Drip-Pan Containment Tray (1.82 m × 1.24 m, 18 cm lip walls)
  const panW = 1.82;
  const panD = 1.24;
  const panH = 0.18;
  forestGreen.push(
    { geo: getRoundedBox(panW, 0.025, panD, 0.004, 1), pos: [gx, 0.02, gz] },
    { geo: getRoundedBox(panW, panH, 0.035, 0.004, 1), pos: [gx, panH / 2 + 0.01, gz - panD / 2] },
    { geo: getRoundedBox(panW, panH, 0.035, 0.004, 1), pos: [gx, panH / 2 + 0.01, gz + panD / 2] },
    { geo: getRoundedBox(0.035, panH, panD, 0.004, 1), pos: [gx - panW / 2, panH / 2 + 0.01, gz] },
    { geo: getRoundedBox(0.035, panH, panD, 0.004, 1), pos: [gx + panW / 2, panH / 2 + 0.01, gz] }
  );
  // Dark oily steel pan interior deck
  rubberBlack.push({ geo: getRoundedBox(panW - 0.08, 0.018, panD - 0.08, 0.002, 1), pos: [gx, 0.04, gz] });

  // Forest-Green Cast-Iron Mechanical Machine Base & Slanted Working Head (Photo 3!)
  forestGreen.push(
    { geo: getRoundedBox(1.16, 0.56, 0.72, 0.02, 2), pos: [gx + 0.08, 0.32, gz] },
    // Sloped main mechanical head casting
    { geo: getRoundedBox(0.58, 0.64, 0.66, 0.02, 2), pos: [gx + 0.14, 0.84, gz - 0.04], rot: [0, 0, 0.22] },
    // Side output slide chute arm
    { geo: getRoundedBox(0.46, 0.18, 0.22, 0.01, 1), pos: [gx - 0.26, 0.82, gz + 0.02], rot: [0, 0, -0.32] }
  );

  // Rear Off-White Motor Cover + Lower Motor Pulley + Wide Dark Flat Drive Belt running up to Flywheel!
  offWhite.push({ geo: getRoundedBox(0.42, 0.58, 0.44, 0.015, 1), pos: [gx + 0.62, 0.72, gz - 0.14] });
  darkSteel.push(
    { geo: new THREE.CylinderGeometry(0.12, 0.12, 0.11, 14), pos: [gx + 0.62, 0.34, gz + 0.36], rot: [Math.PI / 2, 0, 0] },
    // Upper dark steel gear wheel behind orange flywheel
    { geo: new THREE.CylinderGeometry(0.18, 0.18, 0.06, 18), pos: [gx + 0.42, 0.96, gz + 0.22], rot: [Math.PI / 2, 0, 0] },
    // Dark flat belt tangent strips linking lower pulley to big orange flywheel
    { geo: getRoundedBox(0.02, 0.58, 0.09, 0.004, 1), pos: [gx + 0.64, 0.58, gz + 0.38], rot: [0, 0, 0.24] },
    { geo: getRoundedBox(0.02, 0.54, 0.09, 0.004, 1), pos: [gx + 0.36, 0.48, gz + 0.38], rot: [0, 0, -0.52] },
    // Electrical switch junction box mounted on front-West corner of green tray (Photo 3!)
    { geo: getRoundedBox(0.24, 0.24, 0.2, 0.012, 1), pos: [gx - 0.62, 0.46, gz - 0.32] }
  );
  offWhite.push({ geo: getRoundedBox(0.18, 0.16, 0.18, 0.01, 1), pos: [gx - 0.62, 0.64, gz - 0.32] });

  // Elevated Stainless-Steel Cylindrical Vibratory Bowl Feeder perched high atop the Green Machine + Inclined Rail!
  silverMetal.push(
    { geo: new THREE.CylinderGeometry(0.24, 0.22, 0.26, 18), pos: [gx + 0.08, 1.44, gz - 0.02] },
    { geo: new THREE.CylinderGeometry(0.29, 0.24, 0.06, 18), pos: [gx + 0.08, 1.58, gz - 0.02] },
    // Support posts under bowl
    { geo: new THREE.CylinderGeometry(0.022, 0.022, 0.28, 8), pos: [gx - 0.06, 1.22, gz - 0.12] },
    { geo: new THREE.CylinderGeometry(0.022, 0.022, 0.28, 8), pos: [gx + 0.22, 1.22, gz + 0.08] },
    // Inclined linear gravity feed chute running from top bowl down into green working die
    { geo: getRoundedBox(0.12, 0.06, 0.54, 0.006, 1), pos: [gx - 0.06, 1.12, gz + 0.14], rot: [0.68, 0.25, 0] }
  );

  // Cute authentic detail from Photo 3: Teal-Blue 4-Blade Plastic Fan Propeller resting on floor near South wall!
  const fx = gx - 1.05;
  const fz = 25.45;
  fanTeal.push({ geo: new THREE.CylinderGeometry(0.045, 0.045, 0.04, 10), pos: [fx, 0.03, fz] });
  for (let b = 0; b < 4; b++) {
    const a = (b / 4) * Math.PI * 2 + 0.35;
    fanTeal.push({
      geo: getRoundedBox(0.14, 0.014, 0.075, 0.006, 1),
      pos: [fx + Math.cos(a) * 0.09, 0.028, fz + Math.sin(a) * 0.09],
      rot: [0.18, -a, 0],
    });
  }

  cachedEcGeos = {
    offWhite: mergeTransformedGeometries(offWhite),
    edmCyan: mergeTransformedGeometries(edmCyan),
    darkSteel: mergeTransformedGeometries(darkSteel),
    silverMetal: mergeTransformedGeometries(silverMetal),
    copperMetal: mergeTransformedGeometries(copperMetal),
    emeraldScreen: mergeTransformedGeometries(emeraldScreen),
    forestGreen: mergeTransformedGeometries(forestGreen),
    rubberBlack: mergeTransformedGeometries(rubberBlack),
    amberGlass: mergeTransformedGeometries(amberGlass),
    royalBlue: mergeTransformedGeometries(royalBlue),
    fanTeal: mergeTransformedGeometries(fanTeal),
  };

  return cachedEcGeos;
}

/**
 * South-East Machine Bay of Ruang Training Mesin (aligned sejajar with Robot Cell & Plating Machine
 * on the Right side of the center aisle, matching all 3 uploaded factory photos):
 * - Cyan Die-Sinking EDM Machine "SF-230" + Digital DRO + Cyan-Trimmed Electrical Control Cabinet
 * - Automatic Beige/Black Vibratory-Bowl Optical Sorting Machine (right South of Black Water Tank)
 * - Emerald-Green Fabric Partition Screen with white top trim + South exit doormat
 * - Green Mechanical Thread-Rolling / Slotting Machine with rotating Orange 5-Spoke Cast-Iron Flywheel,
 *   elevated stainless vibratory bowl, oil drip tray, black rubber mat, floor fan propeller & 6-panel Safety Comic Poster
 */
export const TrainingEdmAndCornerMachines = memo(function TrainingEdmAndCornerMachines() {
  const geos = useMemo(() => getEdmCornerGeos(), []);
  const flywheelRef = useRef<THREE.Group>(null);

  const tex = useMemo(
    () => ({
      edmTank: getTcEdmTankDecalTexture(),
      edmPanel: getTcEdmControlPanelTexture(),
      edmDro: getTcEdmDroTexture(),
      comicPoster: getTcComicSafetyPosterTexture(),
      bowlNotice: getTcSmallLabelTexture('MESIN SORTIR OPTIK', 'PERHATIAN: AREA SENSOR', '#f8fafc', '#991b1b', '#dc2626'),
    }),
    []
  );

  const mats = useMemo(
    () => ({
      offWhite: new THREE.MeshStandardMaterial({
        color: 0xe2e6ec,
        roughness: 0.42,
        metalness: 0.14,
      }),
      edmCyan: new THREE.MeshStandardMaterial({
        color: 0x06b6d4,
        roughness: 0.28,
        metalness: 0.12,
      }),
      copper: new THREE.MeshStandardMaterial({
        color: 0xb45309,
        roughness: 0.34,
        metalness: 0.72,
      }),
      emeraldScreen: new THREE.MeshStandardMaterial({
        color: 0x0f8a5f,
        roughness: 0.86,
        metalness: 0.02,
      }),
      forestGreen: new THREE.MeshStandardMaterial({
        color: 0x166534,
        roughness: 0.46,
        metalness: 0.22,
      }),
      rubberBlack: new THREE.MeshStandardMaterial({
        color: 0x1e2228,
        roughness: 0.9,
      }),
      amberGlass: new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: new THREE.Color(0xb45309),
        emissiveIntensity: 0.3,
        roughness: 0.2,
      }),
      royalBlue: new THREE.MeshStandardMaterial({
        color: 0x1d4ed8,
        roughness: 0.36,
      }),
      orangeFlywheel: new THREE.MeshStandardMaterial({
        color: 0xea580c,
        roughness: 0.42,
        metalness: 0.28,
      }),
      fanTeal: new THREE.MeshStandardMaterial({
        color: 0x0284c7,
        roughness: 0.44,
      }),
    }),
    []
  );

  useFrame((_, rawDelta) => {
    if (flywheelRef.current && !usePlantStore.getState().isPaused) {
      flywheelRef.current.rotation.z -= Math.min(rawDelta, 0.05) * 1.65;
    }
  });

  return (
    <group name="training-edm-corner-machines">
      {/* Merged Static Structural & Equipment Geometries (ultra-low draw calls!) */}
      <mesh geometry={geos.rubberBlack} material={mats.rubberBlack} receiveShadow />
      <mesh geometry={geos.offWhite} material={mats.offWhite} castShadow receiveShadow />
      <mesh geometry={geos.edmCyan} material={mats.edmCyan} castShadow receiveShadow />
      <mesh geometry={geos.darkSteel} material={MATS.darkSteel} castShadow receiveShadow />
      <mesh geometry={geos.silverMetal} material={MATS.silverMetal} castShadow />
      <mesh geometry={geos.copperMetal} material={mats.copper} />
      <mesh geometry={geos.emeraldScreen} material={mats.emeraldScreen} castShadow receiveShadow />
      <mesh geometry={geos.forestGreen} material={mats.forestGreen} castShadow receiveShadow />
      <mesh geometry={geos.amberGlass} material={mats.amberGlass} />
      <mesh geometry={geos.royalBlue} material={mats.royalBlue} />
      <mesh geometry={geos.fanTeal} material={mats.fanTeal} />

      {/* CYAN EDM "SF-230" GRAPHICS: Tank Decal, DRO Screen & Electrical Control Cabinet Face */}
      <mesh position={[7.56, 1.24, 21.796]}>
        <planeGeometry args={[0.88, 0.34]} />
        <meshStandardMaterial map={tex.edmTank} roughness={0.32} />
      </mesh>
      <mesh position={[7.08, 1.66, 20.96]} rotation={[0, -Math.PI / 2 + 0.24, 0]}>
        <planeGeometry args={[0.31, 0.22]} />
        <meshStandardMaterial map={tex.edmDro} roughness={0.28} />
      </mesh>
      <mesh position={[8.95, 1.18, 21.525]}>
        <planeGeometry args={[0.62, 1.18]} />
        <meshStandardMaterial map={tex.edmPanel} roughness={0.32} />
      </mesh>

      {/* OPTICAL SORTING MACHINE VIBRATORY BOWL NOTICE STICKER */}
      <mesh position={[10.52, 1.38, 22.02]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[0.26, 0.14]} />
        <meshStandardMaterial map={tex.bowlNotice} roughness={0.34} />
      </mesh>

      {/* ICONIC SPINNING BRIGHT-ORANGE 5-SPOKE CAST-IRON FLYWHEEL ON GREEN MACHINE (Photo 3!) */}
      <group ref={flywheelRef} position={[10.88, 0.78, 24.85]}>
        {/* Outer cast-iron dark belt rim + inner bright-orange rim */}
        <mesh rotation={[Math.PI / 2, 0, 0]} material={MATS.darkSteel}>
          <cylinderGeometry args={[0.355, 0.355, 0.115, 24, 1, true]} />
        </mesh>
        <mesh material={mats.orangeFlywheel} castShadow>
          <torusGeometry args={[0.325, 0.042, 10, 24]} />
        </mesh>
        {/* Center hub & axle cap */}
        <mesh rotation={[Math.PI / 2, 0, 0]} material={mats.orangeFlywheel}>
          <cylinderGeometry args={[0.078, 0.078, 0.11, 14]} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} material={MATS.darkSteel}>
          <cylinderGeometry args={[0.036, 0.036, 0.13, 10]} />
        </mesh>
        {/* 5 Classic Tapered Radial Orange Spokes */}
        {[0, 1, 2, 3, 4].map((i) => {
          const ang = (i / 5) * Math.PI * 2;
          return (
            <mesh
              key={`fw-spoke-${i}`}
              position={[Math.cos(ang) * 0.17, Math.sin(ang) * 0.17, 0]}
              rotation={[0, 0, ang]}
              material={mats.orangeFlywheel}
            >
              <boxGeometry args={[0.28, 0.052, 0.044]} />
            </mesh>
          );
        })}
      </group>

      {/* 6-PANEL BLUE-FRAMED SAFETY / 5S COMIC STRIP POSTER ON SOUTH WALL BEHIND GREEN MACHINE (Photo 3!) */}
      <group position={[10.25, 2.08, 25.84]} rotation={[0, Math.PI, 0]}>
        <mesh material={MATS.silverMetal}>
          <boxGeometry args={[1.66, 1.24, 0.035]} />
        </mesh>
        <mesh position={[0, 0, 0.022]}>
          <planeGeometry args={[1.6, 1.18]} />
          <meshStandardMaterial map={tex.comicPoster} roughness={0.34} />
        </mesh>
      </group>
    </group>
  );
});
