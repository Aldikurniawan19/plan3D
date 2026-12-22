import { memo, useMemo } from 'react';
import * as THREE from 'three';
import { GeometryPart, mergeTransformedGeometries } from '../../../three/geometryUtils';
import { MATS, getRoundedBox } from '../../../three/materials';
import {
  getHazardStripeTexture,
  getTcBasicSkillSignTexture,
  getTcCorporateValuesTexture,
  getTcKebijakanBannerTexture,
  getTcSafetySignsStandTexture,
  getTcSop5rWallTexture,
  getTcWorkHabitsBoardTexture,
} from '../../../three/textures';

// BASIC MENTALITY bay sits immediately North of Safety Zone on the Right wing of Ruang Tes & Kelas
// (X: +2.05 .. +13.85, Z: -16.8 .. -10.8), leaving Z: -32 .. -16.8 open for future Product Knowledge zone
const BM_MIN_X = 2.05;
const BM_MAX_X = 13.85;
const BM_MIN_Z = -16.8;
const BM_MAX_Z = -10.8;
const BM_W = BM_MAX_X - BM_MIN_X; // 11.8 m
const BM_D = BM_MAX_Z - BM_MIN_Z; // 6.0 m
const BM_CX = (BM_MIN_X + BM_MAX_X) / 2; // 7.95
const BM_CZ = (BM_MIN_Z + BM_MAX_Z) / 2; // -13.8

interface BasicMentalityGeos {
  yellowLines: THREE.BufferGeometry;
  royalBlue: THREE.BufferGeometry;
  silverPipe: THREE.BufferGeometry;
  whiteTrim: THREE.BufferGeometry;
  darkParts: THREE.BufferGeometry;
  greenPost: THREE.BufferGeometry;
}

let cachedBmGeos: BasicMentalityGeos | null = null;

function getBasicMentalityGeos(): BasicMentalityGeos {
  if (cachedBmGeos) return cachedBmGeos;

  const yellowLines: GeometryPart[] = [];
  const royalBlue: GeometryPart[] = [];
  const silverPipe: GeometryPart[] = [];
  const whiteTrim: GeometryPart[] = [];
  const darkParts: GeometryPart[] = [];
  const greenPost: GeometryPart[] = [];

  // 1. Yellow 5S Floor Border Lines framing the open cobalt-blue epoxy floor & safety sign stand box
  yellowLines.push(
    // West entrance edge bordering the green center walkway
    { geo: getRoundedBox(0.12, 0.022, BM_D, 0.005, 1), pos: [BM_MIN_X + 0.06, 0.013, BM_CZ] },
    // North inner border along the WORK HABITS board
    { geo: getRoundedBox(BM_W - 0.85, 0.022, 0.1, 0.004, 1), pos: [7.62, 0.013, -16.36] },
    // South inner border along the SOP 5R wall
    { geo: getRoundedBox(BM_W - 0.85, 0.022, 0.1, 0.004, 1), pos: [7.62, 0.013, -11.08] },
    // East inner border along the back wall
    { geo: getRoundedBox(0.1, 0.022, 5.38, 0.004, 1), pos: [13.15, 0.013, -13.72] },
    // Yellow square U-box on floor framing the center "PERHATIKAN RAMBU-RAMBU SAFETY" stand
    { geo: getRoundedBox(0.92, 0.022, 0.09, 0.004, 1), pos: [2.56, 0.013, -14.26] },
    { geo: getRoundedBox(0.92, 0.022, 0.09, 0.004, 1), pos: [2.56, 0.013, -13.34] },
    { geo: getRoundedBox(0.09, 0.022, 1.0, 0.004, 1), pos: [3.0, 0.013, -13.8] }
  );

  // 2. CENTER FOREGROUND STANDING BOARD: "PERHATIKAN RAMBU-RAMBU SAFETY" (X = 2.52, Z = -13.8)
  const sx = 2.52;
  const sz = -13.8;
  // 4-legged star X-base + center vertical silver pole protruding cleanly above board
  silverPipe.push(
    { geo: new THREE.CylinderGeometry(0.02, 0.02, 2.24, 10), pos: [sx, 1.12, sz] },
    { geo: new THREE.CylinderGeometry(0.018, 0.018, 0.72, 8), pos: [sx, 0.08, sz], rot: [Math.PI / 2, 0, Math.PI / 4] },
    { geo: new THREE.CylinderGeometry(0.018, 0.018, 0.72, 8), pos: [sx, 0.08, sz], rot: [Math.PI / 2, 0, -Math.PI / 4] }
  );
  for (const [dx, dz] of [
    [-0.25, -0.25],
    [0.25, -0.25],
    [-0.25, 0.25],
    [0.25, 0.25],
  ]) {
    silverPipe.push({ geo: new THREE.CylinderGeometry(0.015, 0.015, 0.08, 8), pos: [sx + dx, 0.05, sz + dz] });
    darkParts.push({ geo: new THREE.CylinderGeometry(0.024, 0.024, 0.026, 8), pos: [sx + dx, 0.018, sz + dz] });
  }
  // Royal-blue board body framed neatly on the vertical silver pole
  royalBlue.push({ geo: getRoundedBox(0.06, 1.84, 0.74, 0.022, 2), pos: [sx, 1.12, sz] });

  // 3. NORTH SIDE FREE-STANDING "WORK HABITS" PARTITION BOARD (Z = -16.62, extending flush to East outer wall X = 13.82)
  const wbMinX = 2.38;
  const wbMaxX = 13.82;
  const wbW = wbMaxX - wbMinX; // 11.44 m
  const wbCx = (wbMinX + wbMaxX) / 2; // 8.1
  const wbZ = -16.62;

  royalBlue.push({ geo: getRoundedBox(wbW, 1.56, 0.08, 0.012, 2), pos: [wbCx, 0.96, wbZ] });
  whiteTrim.push(
    { geo: getRoundedBox(wbW + 0.04, 0.05, 0.1, 0.008, 1), pos: [wbCx, 1.75, wbZ] },
    { geo: getRoundedBox(wbW + 0.04, 0.05, 0.1, 0.008, 1), pos: [wbCx, 0.18, wbZ] }
  );
  // Signature emerald-green front-left vertical corner pipe post (seen on left edge of Photo 2!)
  greenPost.push({ geo: new THREE.CylinderGeometry(0.028, 0.028, 1.76, 10), pos: [wbMinX - 0.03, 0.9, wbZ] });
  // Silver pipe support T-feet evenly spaced along full partition wall up to East wall
  for (const lx of [wbMinX - 0.03, 4.65, 6.95, 9.25, 11.55, 13.68]) {
    silverPipe.push(
      { geo: new THREE.CylinderGeometry(0.018, 0.018, 1.76, 8), pos: [lx, 0.9, wbZ] },
      { geo: new THREE.CylinderGeometry(0.018, 0.018, 0.56, 8), pos: [lx, 0.055, wbZ], rot: [Math.PI / 2, 0, 0] }
    );
    darkParts.push(
      { geo: new THREE.CylinderGeometry(0.026, 0.026, 0.03, 8), pos: [lx, 0.02, wbZ - 0.26] },
      { geo: new THREE.CylinderGeometry(0.026, 0.026, 0.03, 8), pos: [lx, 0.02, wbZ + 0.26] }
    );
  }

  // 4. SOUTH SIDE "SOP 5R" BOARD FRAME (lining North face of Safety Zone wall at Z = -10.75)
  const spZ = -10.76;
  for (const lx of [2.42, 4.4, 6.35, 8.3, 10.22]) {
    silverPipe.push(
      { geo: new THREE.CylinderGeometry(0.016, 0.016, 1.56, 8), pos: [lx, 0.78, spZ - 0.03] },
      { geo: new THREE.CylinderGeometry(0.016, 0.016, 0.34, 8), pos: [lx, 0.05, spZ - 0.14], rot: [Math.PI / 2, 0, 0] }
    );
    darkParts.push({ geo: new THREE.CylinderGeometry(0.024, 0.024, 0.026, 8), pos: [lx, 0.018, spZ - 0.28] });
  }

  // 5. BACK EAST OUTER WALL FIXTURES (Split AC unit + hanging banner rods — X = 13.72)
  whiteTrim.push({ geo: getRoundedBox(0.24, 0.34, 1.12, 0.04, 2), pos: [13.68, 3.55, -13.4] });
  darkParts.push({ geo: getRoundedBox(0.03, 0.06, 0.96, 0.01, 1), pos: [13.56, 3.45, -13.4] });
  // Top hanging bar for Kebijakan Perusahaan scroll banner
  silverPipe.push({
    geo: new THREE.CylinderGeometry(0.016, 0.016, 1.4, 8),
    pos: [13.72, 3.24, -14.85],
    rot: [Math.PI / 2, 0, 0],
  });

  cachedBmGeos = {
    yellowLines: mergeTransformedGeometries(yellowLines),
    royalBlue: mergeTransformedGeometries(royalBlue),
    silverPipe: mergeTransformedGeometries(silverPipe),
    whiteTrim: mergeTransformedGeometries(whiteTrim),
    darkParts: mergeTransformedGeometries(darkParts),
    greenPost: mergeTransformedGeometries(greenPost),
  };

  return cachedBmGeos;
}

/**
 * BASIC MENTALITY Zone immediately North of Safety Zone on the Right wing of Ruang Tes & Kelas:
 * - Glossy cobalt-blue epoxy floor continuation with crisp yellow 5S perimeter lines
 * - Tall double-sided "PERHATIKAN RAMBU-RAMBU SAFETY" standing board on star X-base in yellow floor box
 * - Long free-standing "WORK HABITS" (12 HABIT + HOREKA) royal-blue board along North border
 * - Continuous "SOP 5R / BUDAYAKAN 5R" card grid lining the South side (back of Safety Zone wall)
 * - Back East outer wall with "KEBIJAKAN PERUSAHAAN" scroll banner, "CORPORATE VALUES" (H-I-K-A-R-I)
 *   wide wall poster, Split AC unit, and "BASIC MENTALITY" blue header signboard
 */
export const TrainingBasicMentalityZone = memo(function TrainingBasicMentalityZone() {
  const geos = useMemo(() => getBasicMentalityGeos(), []);

  const tex = useMemo(
    () => ({
      safetyStand: getTcSafetySignsStandTexture(),
      workHabits: getTcWorkHabitsBoardTexture(),
      sop5r: getTcSop5rWallTexture(),
      kebijakan: getTcKebijakanBannerTexture(),
      corpValues: getTcCorporateValuesTexture(),
      signBasicMentality: getTcBasicSkillSignTexture('BASIC', 'MENTALITY'),
      hazardOutlet: getHazardStripeTexture(2),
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
      greenPost: new THREE.MeshPhysicalMaterial({
        color: 0x15803d,
        roughness: 0.32,
        metalness: 0.12,
        clearcoat: 0.4,
      }),
    }),
    []
  );

  return (
    <group name="training-basic-mentality-zone">
      {/* Glossy Cobalt-Blue Epoxy Floor Pad seamlessly continuing from Safety Zone */}
      <mesh position={[BM_CX, 0.012, BM_CZ]} material={mats.blueEpoxyFloor} receiveShadow>
        <boxGeometry args={[BM_W, 0.016, BM_D]} />
      </mesh>

      {/* Merged Structural & Frame Geometries */}
      <mesh geometry={geos.yellowLines} material={MATS.safetyYellow} receiveShadow />
      <mesh geometry={geos.royalBlue} material={mats.royalBlue} castShadow receiveShadow />
      <mesh geometry={geos.silverPipe} material={MATS.silverMetal} castShadow receiveShadow />
      <mesh geometry={geos.whiteTrim} material={MATS.panelWhite} castShadow receiveShadow />
      <mesh geometry={geos.darkParts} material={MATS.darkSteel} castShadow />
      <mesh geometry={geos.greenPost} material={mats.greenPost} castShadow />

      {/* CENTER FOREGROUND STANDING BOARD GRAPHICS (Double-sided: West -X & East +X) */}
      <mesh position={[2.485, 1.12, -13.8]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[0.7, 1.78]} />
        <meshStandardMaterial map={tex.safetyStand} roughness={0.3} />
      </mesh>
      <mesh position={[2.555, 1.12, -13.8]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.7, 1.78]} />
        <meshStandardMaterial map={tex.safetyStand} roughness={0.3} />
      </mesh>

      {/* NORTH SIDE "WORK HABITS" BOARD GRAPHIC (facing South +Z, spanning cleanly up to East wall) */}
      <mesh position={[8.08, 0.96, -16.572]}>
        <planeGeometry args={[11.24, 1.48]} />
        <meshStandardMaterial map={tex.workHabits} roughness={0.34} />
      </mesh>

      {/* SOUTH SIDE "SOP 5R" WALL GRAPHIC (mounted on North face of Safety Zone partition wall, facing North -Z) */}
      <mesh position={[6.32, 0.78, -10.74]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[7.84, 1.44]} />
        <meshStandardMaterial map={tex.sop5r} roughness={0.34} />
      </mesh>

      {/* BACK EAST OUTER WALL GRAPHICS (facing West -X) */}
      {/* Warm cream "KEBIJAKAN PERUSAHAAN" vertical hanging scroll banner */}
      <mesh position={[13.73, 2.46, -14.85]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[1.32, 1.54]} />
        <meshStandardMaterial map={tex.kebijakan} roughness={0.44} />
      </mesh>

      {/* Wide white "CORPORATE VALUES" (H-I-K-A-R-I) poster */}
      <mesh position={[13.73, 2.66, -12.15]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[2.76, 1.38]} />
        <meshStandardMaterial map={tex.corpValues} roughness={0.32} />
      </mesh>

      {/* Small yellow-black hazard warning square on wall below Corporate Values poster */}
      <mesh position={[13.73, 1.72, -13.15]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[0.24, 0.24]} />
        <meshStandardMaterial map={tex.hazardOutlet} roughness={0.38} />
      </mesh>

      {/* Blue "BASIC MENTALITY" Header Signboard above Split AC unit (suspended cleanly from 4.62m plafon) */}
      <group position={[13.42, 3.92, -13.4]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh position={[-0.36, 0.46, 0]} material={MATS.silverMetal}>
          <cylinderGeometry args={[0.014, 0.014, 0.48, 6]} />
        </mesh>
        <mesh position={[0.36, 0.46, 0]} material={MATS.silverMetal}>
          <cylinderGeometry args={[0.014, 0.014, 0.48, 6]} />
        </mesh>
        <mesh material={mats.royalBlue} castShadow>
          <boxGeometry args={[1.08, 0.4, 0.05]} />
        </mesh>
        <mesh position={[0, 0, 0.028]}>
          <planeGeometry args={[1.02, 0.36]} />
          <meshStandardMaterial map={tex.signBasicMentality} roughness={0.28} />
        </mesh>
      </group>
    </group>
  );
});
