import { memo, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { PLANT } from '../../constants/plantConfig';
import { GeometryPart, mergeTransformedGeometries } from '../../three/geometryUtils';
import { GEOS, MATS, getRoundedBox } from '../../three/materials';
import { getSignTexture } from '../../three/textures';

// 5 columns wide x 10 rows deep per grade zone (pitch 2.65m x 2.65m)
const COLS_45K = [-18.8, -16.15, -13.5, -10.85, -8.2] as const;
const COLS_35K = [8.2, 10.85, 13.5, 16.15, 18.8] as const;
const RAW_ROWS_Z = Array.from({ length: 10 }, (_, r) => Number((-22.2 - r * 2.65).toFixed(2)));

const GRADE_45K_SPOTS: [number, number][] = RAW_ROWS_Z.flatMap((z) =>
  COLS_45K.map((x): [number, number] => [x, z])
);

const GRADE_35K_SPOTS: [number, number][] = RAW_ROWS_Z.flatMap((z) =>
  COLS_35K.map((x): [number, number] => [x, z])
);

const ALL_CARRIERS: [number, number][] = [...GRADE_45K_SPOTS, ...GRADE_35K_SPOTS];

// Realistic hand-curated stock counts (row 0 = front aisle side -> row 9 = rear wall)
// Shows full stacks alongside partially depleted, low (1-2), and a few empty carriers
const STOCK_COUNTS_45K: number[] = [
  // row 0 (front corridor view — clear contrast between full, low, and half-used)
  4, 2, 5, 1, 3,
  // row 1
  3, 5, 0, 4, 2,
  // row 2
  5, 3, 2, 5, 1,
  // row 3
  2, 4, 3, 2, 4,
  // row 4
  4, 1, 5, 3, 5,
  // row 5
  1, 5, 4, 0, 3,
  // row 6
  5, 2, 3, 4, 2,
  // row 7
  3, 4, 1, 5, 4,
  // row 8
  2, 5, 4, 3, 1,
  // row 9 (rear wall)
  5, 3, 5, 2, 4,
];

const STOCK_COUNTS_35K: number[] = [
  // row 0 (front corridor — hero full 7-coil wrapped stack beside 5, 2, 4, 1 like reference photo)
  7, 5, 2, 6, 3,
  // row 1
  4, 2, 7, 1, 5,
  // row 2
  6, 0, 5, 3, 7,
  // row 3
  2, 6, 4, 7, 4,
  // row 4
  5, 3, 6, 2, 6,
  // row 5
  7, 4, 1, 5, 3,
  // row 6
  3, 7, 5, 0, 6,
  // row 7
  6, 2, 7, 4, 5,
  // row 8
  4, 6, 3, 7, 2,
  // row 9 (rear wall)
  7, 5, 6, 4, 7,
];

interface CoilInstanceSpec {
  pos: [number, number, number];
  rot: [number, number, number];
  scale: [number, number, number];
}

function detHash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/**
 * Unwrapped multi-strand steel wire rod bundles (Grade 45K, left zone) stacked inside carriers.
 * Max 5 bundles per carrier; bottom rests on carrier spoke top at y = 0.088 m.
 */
function buildRaw45kCoilInstances(spots: [number, number][], counts: number[]): CoilInstanceSpec[] {
  const list: CoilInstanceSpec[] = [];
  spots.forEach(([x, z], sIdx) => {
    const count = counts[sIdx] ?? 3;
    for (let tier = 0; tier < count; tier++) {
      const h1 = detHash(sIdx * 13 + tier * 7 + 1);
      const h2 = detHash(sIdx * 13 + tier * 7 + 2);
      const h3 = detHash(sIdx * 13 + tier * 7 + 3);
      const dx = (h1 - 0.5) * 0.036;
      const dz = (h2 - 0.5) * 0.036;
      const rotY = h3 * Math.PI * 2;
      const tiltX = tier > 0 ? (h1 - 0.5) * 0.024 : 0;
      const tiltZ = tier > 0 ? (h2 - 0.5) * 0.024 : 0;
      const y = 0.283 + tier * 0.388;
      list.push({
        pos: [x + dx, y, z + dz],
        rot: [tiltX, rotY, tiltZ],
        scale: [1, 1, 1],
      });
    }
  });
  return list;
}

/**
 * Wrapped white-crepe + kraft-brown-tape Grade 35K wire rod coils (right zone) stacked inside carriers.
 * Max 7 plump wrapped coils per carrier matching the factory photo; top coil on full stacks is slightly slimmer.
 */
function buildWrapped35kCoilInstances(spots: [number, number][], counts: number[]): CoilInstanceSpec[] {
  const list: CoilInstanceSpec[] = [];
  spots.forEach(([x, z], sIdx) => {
    const count = counts[sIdx] ?? 4;
    let curTopY = 0.088; // rests flush atop carrier base ring spokes
    for (let tier = 0; tier < count; tier++) {
      const h1 = detHash(sIdx * 17 + tier * 11 + 51);
      const h2 = detHash(sIdx * 17 + tier * 11 + 52);
      const h3 = detHash(sIdx * 17 + tier * 11 + 53);
      const isSlimTop = count === 7 && tier === 6;
      const scaleY = isSlimTop ? 0.78 : 0.94 + h3 * 0.1;
      const scaleXZ = isSlimTop ? 0.96 : 0.98 + h1 * 0.035;
      const coilH = 0.3 * scaleY;
      const dx = (h1 - 0.5) * 0.038;
      const dz = (h2 - 0.5) * 0.038;
      // Gently align shipping labels generally outward toward the center aisle/corridor with natural variation
      const rotY = -Math.PI * 0.5 + (h3 - 0.5) * 0.65;
      const tiltX = tier > 0 ? (h1 - 0.5) * 0.018 : 0;
      const tiltZ = tier > 0 ? (h2 - 0.5) * 0.018 : 0;

      list.push({
        pos: [x + dx, curTopY + coilH * 0.5, z + dz],
        rot: [tiltX, rotY, tiltZ],
        scale: [scaleXZ, scaleY, scaleXZ],
      });
      curTopY += coilH - 0.008;
    }
  });
  return list;
}

function pushFloorFrame(
  target: GeometryPart[],
  cx: number,
  cz: number,
  w: number,
  d: number,
  thick = 0.14
) {
  const barX = getRoundedBox(w, 0.024, thick, 0.008, 1);
  const barZ = getRoundedBox(thick, 0.024, d - thick * 2, 0.008, 1);
  const y = 0.012;
  target.push({ geo: barX, pos: [cx, y, cz - d / 2 + thick / 2] });
  target.push({ geo: barX, pos: [cx, y, cz + d / 2 - thick / 2] });
  target.push({ geo: barZ, pos: [cx - w / 2 + thick / 2, y, cz] });
  target.push({ geo: barZ, pos: [cx + w / 2 - thick / 2, y, cz] });
}

export const RawMaterialRoom = memo(function RawMaterialRoom() {
  const carrier45kRef = useRef<THREE.InstancedMesh>(null);
  const carrier35kRef = useRef<THREE.InstancedMesh>(null);
  const archCapRef = useRef<THREE.InstancedMesh>(null);
  const coil45kRef = useRef<THREE.InstancedMesh>(null);
  const strap45kRef = useRef<THREE.InstancedMesh>(null);
  const coil35kRef = useRef<THREE.InstancedMesh>(null);

  const coils45k = useMemo(() => buildRaw45kCoilInstances(GRADE_45K_SPOTS, STOCK_COUNTS_45K), []);
  const coils35k = useMemo(() => buildWrapped35kCoilInstances(GRADE_35K_SPOTS, STOCK_COUNTS_35K), []);

  const sign45kTex = useMemo(
    () => getSignTexture('GRADE 45K', 'WIRE ROD — HEADING', '#1E3A8A', '#FDE047'),
    []
  );
  const sign35kTex = useMemo(
    () => getSignTexture('GRADE 35K', 'WIRE ROD — HEADING', '#0F766E', '#A7F3D0'),
    []
  );

  const merged = useMemo(() => {
    const scalePad = getRoundedBox(2.24, 0.14, 2.24, 0.05, 2);
    const scalePlate = getRoundedBox(1.96, 0.04, 1.96, 0.015, 2);
    const scaleHead = getRoundedBox(0.48, 0.32, 0.18, 0.07, 3);
    const deskBody = getRoundedBox(1.84, 0.96, 0.94, 0.12, 3);
    const deskTop = getRoundedBox(1.92, 0.08, 1.02, 0.035, 2);
    const monBezel = getRoundedBox(0.66, 0.44, 0.08, 0.035, 2);
    const pjFork = getRoundedBox(0.2, 0.1, 1.3, 0.04, 2);
    const pjBody = getRoundedBox(0.8, 0.44, 0.38, 0.1, 3);
    const extBase = getRoundedBox(0.48, 0.12, 0.48, 0.05, 2);
    const signBoard = getRoundedBox(4.2, 1.05, 0.1, 0.035, 2);
    const centerDivider = getRoundedBox(0.14, 0.022, 30.8, 0.008, 1);

    const scalePoleGeo = new THREE.CapsuleGeometry(0.05, 1.28, 6, 10);
    const stoolPoleGeo = new THREE.CylinderGeometry(0.04, 0.05, 0.62, 12);
    const stoolBaseGeo = new THREE.CylinderGeometry(0.26, 0.28, 0.06, 16);
    const stoolSeatGeo = new THREE.CapsuleGeometry(0.22, 0.02, 6, 14);
    const pjHandleGeo = new THREE.CapsuleGeometry(0.036, 1.08, 6, 10);
    const pjWheelGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.1, 12);
    const extTankGeo = new THREE.CapsuleGeometry(0.13, 0.52, 8, 14);
    const extCapGeo = new THREE.SphereGeometry(0.055, 10, 8);
    const scaleScreenGeo = new THREE.PlaneGeometry(0.34, 0.18);
    const monScreenGeo = new THREE.PlaneGeometry(0.52, 0.3);
    // Hanging ID tag card attached right under each carrier's top lifting arch (never floats even on empty carriers)
    const carrierTagGeo = new THREE.PlaneGeometry(0.32, 0.15);

    const darkSteelParts: GeometryPart[] = [];
    const chromeParts: GeometryPart[] = [];
    const steelBlueParts: GeometryPart[] = [];
    const safetyYellowParts: GeometryPart[] = [];
    const tag45kParts: GeometryPart[] = [];
    const tag35kParts: GeometryPart[] = [];

    for (const [x, z] of GRADE_45K_SPOTS) {
      tag45kParts.push(
        { geo: carrierTagGeo, pos: [x, 2.33, z + 0.375] },
        { geo: carrierTagGeo, pos: [x + 0.375, 2.33, z], rot: [0, Math.PI / 2, 0] }
      );
    }

    for (const [x, z] of GRADE_35K_SPOTS) {
      tag35kParts.push(
        { geo: carrierTagGeo, pos: [x, 2.33, z + 0.375] },
        { geo: carrierTagGeo, pos: [x - 0.375, 2.33, z], rot: [0, -Math.PI / 2, 0] }
      );
    }

    // Yellow floor marking lines enclosing both 5x10 wire rod zones with 5 equal lengthwise lane partitions each
    const gridCenterZ = (RAW_ROWS_Z[0] + RAW_ROWS_Z[RAW_ROWS_Z.length - 1]) / 2;
    const zoneW = 5 * 2.65; // 13.25 m (5 equal 2.65 m lengthwise bays)
    const zoneD = 26.8;
    const lineThick = 0.14;
    const laneDividerGeo = getRoundedBox(lineThick, 0.024, zoneD - lineThick * 2, 0.008, 1);

    // Left Zone (Grade 45K): outer yellow frame + 4 inner lengthwise lane dividers
    pushFloorFrame(safetyYellowParts, -13.5, gridCenterZ, zoneW, zoneD, lineThick);
    for (let i = 0; i < COLS_45K.length - 1; i++) {
      const divX = (COLS_45K[i] + COLS_45K[i + 1]) / 2;
      safetyYellowParts.push({ geo: laneDividerGeo, pos: [divX, 0.012, gridCenterZ] });
    }

    // Right Zone (Grade 35K): outer yellow frame + 4 inner lengthwise lane dividers
    pushFloorFrame(safetyYellowParts, 13.5, gridCenterZ, zoneW, zoneD, lineThick);
    for (let i = 0; i < COLS_35K.length - 1; i++) {
      const divX = (COLS_35K[i] + COLS_35K[i + 1]) / 2;
      safetyYellowParts.push({ geo: laneDividerGeo, pos: [divX, 0.012, gridCenterZ] });
    }

    // Center yellow divider line separating Left 45K and Right 35K zones
    safetyYellowParts.push({ geo: centerDivider, pos: [0, 0.012, -33.2] });

    // Floor weighing scale (central corridor West side)
    darkSteelParts.push({ geo: scalePad, pos: [-3.9, 0.07, -24.5] });
    chromeParts.push({ geo: scalePlate, pos: [-3.9, 0.145, -24.5] });
    chromeParts.push({ geo: scalePoleGeo, pos: [-3.9 - 0.9, 0.72, -24.5 - 0.9] });
    darkSteelParts.push({ geo: scaleHead, pos: [-3.9 - 0.9, 1.42, -24.5 - 0.85] });

    // QC Desk & Monitors & Stool (central corridor East side)
    steelBlueParts.push({ geo: deskBody, pos: [4.1, 0.48, -25.2] });
    darkSteelParts.push({ geo: monBezel, pos: [4.1 - 0.38, 1.29, -25.2 - 0.18] });
    darkSteelParts.push({ geo: monBezel, pos: [4.1 + 0.38, 1.29, -25.2 - 0.18] });
    chromeParts.push({ geo: stoolPoleGeo, pos: [4.1, 0.34, -25.2 + 0.92] });
    darkSteelParts.push({ geo: stoolBaseGeo, pos: [4.1, 0.04, -25.2 + 0.92] });
    darkSteelParts.push({ geo: stoolSeatGeo, pos: [4.1, 0.66, -25.2 + 0.92] });

    // Standby Pallet Jack
    safetyYellowParts.push({ geo: pjFork, pos: [3.9 - 0.3, 0.09, -21.0 - 0.2] });
    safetyYellowParts.push({ geo: pjFork, pos: [3.9 + 0.3, 0.09, -21.0 - 0.2] });
    safetyYellowParts.push({ geo: pjBody, pos: [3.9, 0.3, -21.0 + 0.5] });
    darkSteelParts.push({ geo: pjHandleGeo, pos: [3.9, 0.86, -21.0 + 0.62], rot: [0.22, 0, 0] });
    darkSteelParts.push({ geo: pjWheelGeo, pos: [3.9 - 0.3, 0.055, -21.0 - 0.7], rot: [0, 0, Math.PI / 2] });
    darkSteelParts.push({ geo: pjWheelGeo, pos: [3.9 + 0.3, 0.055, -21.0 - 0.7], rot: [0, 0, Math.PI / 2] });

    // Fire extinguisher base & cap
    darkSteelParts.push({ geo: extBase, pos: [3.3, 0.06, -17.4] });
    darkSteelParts.push({ geo: extCapGeo, pos: [3.3, 0.8, -17.4] });

    const out = {
      darkSteel: mergeTransformedGeometries(darkSteelParts),
      chrome: mergeTransformedGeometries(chromeParts),
      steelBlue: mergeTransformedGeometries(steelBlueParts),
      safetyYellow: mergeTransformedGeometries(safetyYellowParts),
      tag45k: mergeTransformedGeometries(tag45kParts),
      tag35k: mergeTransformedGeometries(tag35kParts),
      deskTop: mergeTransformedGeometries([{ geo: deskTop, pos: [4.1, 0.98, -25.2] }]),
      extTank: mergeTransformedGeometries([{ geo: extTankGeo, pos: [3.3, 0.44, -17.4] }]),
      hmiGreen: mergeTransformedGeometries([
        { geo: scaleScreenGeo, pos: [-3.9 - 0.9, 1.42, -24.5 - 0.755] },
        { geo: monScreenGeo, pos: [4.1 - 0.38, 1.29, -25.2 - 0.138] },
      ]),
      hmiBlue: mergeTransformedGeometries([
        { geo: monScreenGeo, pos: [4.1 + 0.38, 1.29, -25.2 - 0.138] },
      ]),
      signBoard,
    };

    scalePoleGeo.dispose();
    stoolPoleGeo.dispose();
    stoolBaseGeo.dispose();
    stoolSeatGeo.dispose();
    pjHandleGeo.dispose();
    pjWheelGeo.dispose();
    extTankGeo.dispose();
    extCapGeo.dispose();
    scaleScreenGeo.dispose();
    monScreenGeo.dispose();
    carrierTagGeo.dispose();

    return out;
  }, []);

  // Populate instanced matrices for all 100 tubular coil carriers & realistically varied coils
  useEffect(() => {
    const dummy = new THREE.Object3D();

    const fillSpots = (mesh: THREE.InstancedMesh | null, spots: [number, number][]) => {
      if (!mesh) return;
      spots.forEach(([x, z], idx) => {
        // Keep arches aligned strictly with X/Z (0 or 90 deg) so hanging ID tags sit flush on the stem pipes
        const yaw = (idx % 2) * (Math.PI / 2);
        dummy.position.set(x, 0, z);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(idx, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    };

    const fillInst = (mesh: THREE.InstancedMesh | null, items: CoilInstanceSpec[]) => {
      if (!mesh) return;
      items.forEach((it, idx) => {
        dummy.position.set(it.pos[0], it.pos[1], it.pos[2]);
        dummy.rotation.set(it.rot[0], it.rot[1], it.rot[2]);
        dummy.scale.set(it.scale[0], it.scale[1], it.scale[2]);
        dummy.updateMatrix();
        mesh.setMatrixAt(idx, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    };

    fillSpots(carrier45kRef.current, GRADE_45K_SPOTS);
    fillSpots(carrier35kRef.current, GRADE_35K_SPOTS);
    fillSpots(archCapRef.current, ALL_CARRIERS);
    fillInst(coil45kRef.current, coils45k);
    fillInst(strap45kRef.current, coils45k);
    fillInst(coil35kRef.current, coils35k);
  }, [coils45k, coils35k]);

  return (
    <group name="raw-material-room">
      {/* Utility Equipment, Grade Tags & Yellow Lengthwise Lane Floor Markings */}
      <mesh geometry={merged.darkSteel} material={MATS.darkSteel} />
      <mesh geometry={merged.chrome} material={MATS.chromeMetal} />
      <mesh geometry={merged.steelBlue} material={MATS.steelBlue} castShadow />
      <mesh geometry={merged.safetyYellow} material={MATS.safetyYellow} />
      <mesh geometry={merged.tag45k} material={MATS.grade45kTag} />
      <mesh geometry={merged.tag35k} material={MATS.grade35kTag} />
      <mesh geometry={merged.deskTop} material={MATS.panelWhite} />
      <mesh geometry={merged.extTank} material={MATS.accentRed} castShadow />
      <mesh geometry={merged.hmiGreen} material={MATS.hmiGreen} />
      <mesh geometry={merged.hmiBlue} material={MATS.hmiBlue} />

      {/* Tubular Steel Coil Carriers ("Kerir") — Yellow for 45K, Industrial Green for 35K */}
      <instancedMesh
        ref={carrier45kRef}
        args={[GEOS.coilCarrier, MATS.carrierYellow, GRADE_45K_SPOTS.length]}
        castShadow
        receiveShadow
      />
      <instancedMesh
        ref={carrier35kRef}
        args={[GEOS.coilCarrier, MATS.carrierGreen, GRADE_35K_SPOTS.length]}
        castShadow
        receiveShadow
      />
      {/* Dark Crane-Hook Wear Cap Sleeves on Top Arches of All 100 Carriers */}
      <instancedMesh
        ref={archCapRef}
        args={[GEOS.carrierArchCap, MATS.carrierTopArch, ALL_CARRIERS.length]}
      />

      {/* LEFT ZONE — GRADE 45K Unwrapped Wire Rod Bundles (varied 0-5 tiers inside yellow carriers) */}
      <instancedMesh
        ref={coil45kRef}
        args={[GEOS.rawWireCoilBundle, MATS.wireCoil45k, coils45k.length]}
        receiveShadow
      />
      <instancedMesh
        ref={strap45kRef}
        args={[GEOS.rawWireCoilStraps, MATS.grade45kBand, coils45k.length]}
      />

      {/* RIGHT ZONE — GRADE 35K Wrapped Coils (white crepe wrap + kraft tape + red 35K label, varied 0-7 tiers) */}
      <instancedMesh
        ref={coil35kRef}
        args={[GEOS.wrappedCoil35k, MATS.wrappedCoil35k, coils35k.length]}
        castShadow
        receiveShadow
      />

      {/* Wall-Mounted Grade Identification Signboards on Expanded North Wall */}
      <mesh position={[-13.5, 4.3, PLANT.minZ + 0.18]} geometry={merged.signBoard}>
        <meshPhysicalMaterial map={sign45kTex} roughness={0.34} clearcoat={0.42} />
      </mesh>
      <mesh position={[13.5, 4.3, PLANT.minZ + 0.18]} geometry={merged.signBoard}>
        <meshPhysicalMaterial map={sign35kTex} roughness={0.34} clearcoat={0.42} />
      </mesh>
    </group>
  );
});
