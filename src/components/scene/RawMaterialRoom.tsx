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

const GRADE_45K_PALLETS: [number, number][] = RAW_ROWS_Z.flatMap((z) =>
  COLS_45K.map((x): [number, number] => [x, z])
);

const GRADE_35K_PALLETS: [number, number][] = RAW_ROWS_Z.flatMap((z) =>
  COLS_35K.map((x): [number, number] => [x, z])
);

const ALL_PALLETS: [number, number][] = [...GRADE_45K_PALLETS, ...GRADE_35K_PALLETS];

interface CoilInstanceSpec {
  pos: [number, number, number];
  rot: [number, number, number];
  scale: [number, number, number];
}

function buildZoneCoilInstances(
  pallets: [number, number][],
  seedOffset: number
): CoilInstanceSpec[] {
  const list: CoilInstanceSpec[] = [];

  // 3 stacked multi-strand wire rod coil bundles per wooden pallet (5 x 10 x 3 = 150 bundles per grade)
  pallets.forEach(([x, z], pIdx) => {
    const tierYs = [0.39, 0.87, 1.35];
    tierYs.forEach((y, tier) => {
      const hash = pIdx * 7 + tier * 3 + seedOffset;
      const dx = ((hash % 5) - 2) * 0.016;
      const dz = (((hash * 3) % 5) - 2) * 0.016;
      const rotY = (hash * 0.55) % (Math.PI * 2);
      const tiltX = tier === 2 ? (((hash % 3) - 1) * 0.022) : 0;
      const tiltZ = tier === 2 ? ((((hash + 1) % 3) - 1) * 0.022) : 0;
      list.push({
        pos: [x + dx, y, z + dz],
        rot: [tiltX, rotY, tiltZ],
        scale: [1, 1, 1],
      });
    });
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
  const palletInstRef = useRef<THREE.InstancedMesh>(null);
  const coil45kRef = useRef<THREE.InstancedMesh>(null);
  const strap45kRef = useRef<THREE.InstancedMesh>(null);
  const coil35kRef = useRef<THREE.InstancedMesh>(null);
  const strap35kRef = useRef<THREE.InstancedMesh>(null);

  const coils45k = useMemo(() => buildZoneCoilInstances(GRADE_45K_PALLETS, 1), []);
  const coils35k = useMemo(() => buildZoneCoilInstances(GRADE_35K_PALLETS, 11), []);

  const sign45kTex = useMemo(
    () => getSignTexture('GRADE 45K', 'WIRE ROD — HEADING', '#1E3A8A', '#FDE047'),
    []
  );
  const sign35kTex = useMemo(
    () => getSignTexture('GRADE 35K', 'WIRE ROD — HEADING', '#0F766E', '#A7F3D0'),
    []
  );

  // Single instanced wooden pallet + separator dunnage battens geometry (shared across all 100 stacks)
  const singlePalletGeo = useMemo(() => {
    const stringer = getRoundedBox(0.15, 0.11, 2.2, 0.03, 1);
    const slat = getRoundedBox(2.22, 0.065, 0.28, 0.02, 1);
    const dunnageBatten = getRoundedBox(1.86, 0.032, 0.12, 0.01, 1);
    const parts: GeometryPart[] = [];

    for (const sx of [-0.9, 0, 0.9]) {
      parts.push({ geo: stringer, pos: [sx, 0.055, 0] });
    }
    for (const dz of [-0.86, -0.43, 0, 0.43, 0.86]) {
      parts.push({ geo: slat, pos: [0, 0.135, dz] });
    }
    for (const dy of [0.632, 1.112]) {
      parts.push({ geo: dunnageBatten, pos: [0, dy, -0.56] });
      parts.push({ geo: dunnageBatten, pos: [0, dy, 0.56] });
    }
    return mergeTransformedGeometries(parts);
  }, []);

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
    const gradeTagGeo = new THREE.PlaneGeometry(0.46, 0.22);

    const darkSteelParts: GeometryPart[] = [];
    const chromeParts: GeometryPart[] = [];
    const steelBlueParts: GeometryPart[] = [];
    const safetyYellowParts: GeometryPart[] = [];
    const tag45kParts: GeometryPart[] = [];
    const tag35kParts: GeometryPart[] = [];
    const band45kParts: GeometryPart[] = [];
    const band35kParts: GeometryPart[] = [];

    // Grade identification tags on front row and center-aisle-facing columns of both 5x10 storage blocks
    for (const x of COLS_45K) {
      tag45kParts.push({ geo: gradeTagGeo, pos: [x, 0.87, RAW_ROWS_Z[0] + 0.96] });
    }
    for (const z of RAW_ROWS_Z) {
      tag45kParts.push({
        geo: gradeTagGeo,
        pos: [COLS_45K[COLS_45K.length - 1] + 0.96, 0.87, z],
        rot: [0, Math.PI / 2, 0],
      });
    }

    for (const x of COLS_35K) {
      tag35kParts.push({ geo: gradeTagGeo, pos: [x, 0.87, RAW_ROWS_Z[0] + 0.96] });
    }
    for (const z of RAW_ROWS_Z) {
      tag35kParts.push({
        geo: gradeTagGeo,
        pos: [COLS_35K[0] - 0.96, 0.87, z],
        rot: [0, -Math.PI / 2, 0],
      });
    }

    // Color-coded floor bay outlines enclosing full 5x10 wire rod grids (Left 45K = blue, Right 35K = emerald)
    const gridCenterZ = (RAW_ROWS_Z[0] + RAW_ROWS_Z[RAW_ROWS_Z.length - 1]) / 2; // -34.125
    pushFloorFrame(band45kParts, -13.5, gridCenterZ, 13.4, 26.8, 0.14);
    pushFloorFrame(band35kParts, 13.5, gridCenterZ, 13.4, 26.8, 0.14);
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
      band45k: mergeTransformedGeometries(band45kParts),
      band35k: mergeTransformedGeometries(band35kParts),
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
    gradeTagGeo.dispose();

    return out;
  }, []);

  // Populate instanced matrices for all 100 pallets + 300 stacked multi-strand wire rod coil bundles & radial straps
  useEffect(() => {
    const dummy = new THREE.Object3D();

    if (palletInstRef.current) {
      ALL_PALLETS.forEach(([x, z], idx) => {
        dummy.position.set(x, 0, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        palletInstRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      palletInstRef.current.instanceMatrix.needsUpdate = true;
    }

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

    fillInst(coil45kRef.current, coils45k);
    fillInst(strap45kRef.current, coils45k);
    fillInst(coil35kRef.current, coils35k);
    fillInst(strap35kRef.current, coils35k);
  }, [coils45k, coils35k]);

  return (
    <group name="raw-material-room">
      {/* Instanced Dark Wooden Pallets + Dunnage Battens (100 Stacks, 1 Draw Call) */}
      <instancedMesh
        ref={palletInstRef}
        args={[singlePalletGeo, MATS.palletWoodDark, ALL_PALLETS.length]}
        receiveShadow
      />

      {/* Utility Equipment, Grade Tags & Color-Coded Floor Frames */}
      <mesh geometry={merged.darkSteel} material={MATS.darkSteel} />
      <mesh geometry={merged.chrome} material={MATS.chromeMetal} />
      <mesh geometry={merged.steelBlue} material={MATS.steelBlue} castShadow />
      <mesh geometry={merged.safetyYellow} material={MATS.safetyYellow} />
      <mesh geometry={merged.band45k} material={MATS.grade45kBand} />
      <mesh geometry={merged.band35k} material={MATS.grade35kBand} />
      <mesh geometry={merged.tag45k} material={MATS.grade45kTag} />
      <mesh geometry={merged.tag35k} material={MATS.grade35kTag} />
      <mesh geometry={merged.deskTop} material={MATS.panelWhite} />
      <mesh geometry={merged.extTank} material={MATS.accentRed} castShadow />
      <mesh geometry={merged.hmiGreen} material={MATS.hmiGreen} />
      <mesh geometry={merged.hmiBlue} material={MATS.hmiBlue} />

      {/* LEFT ZONE — GRADE 45K Wire Rod Coils: 5 Wide x 10 Deep x 3 High = 150 Bundles (2 Draw Calls) */}
      <instancedMesh
        ref={coil45kRef}
        args={[GEOS.rawWireCoilBundle, MATS.wireCoil45k, coils45k.length]}
        receiveShadow
      />
      <instancedMesh
        ref={strap45kRef}
        args={[GEOS.rawWireCoilStraps, MATS.grade45kBand, coils45k.length]}
      />

      {/* RIGHT ZONE — GRADE 35K Wire Rod Coils: 5 Wide x 10 Deep x 3 High = 150 Bundles (2 Draw Calls) */}
      <instancedMesh
        ref={coil35kRef}
        args={[GEOS.rawWireCoilBundle, MATS.wireCoil35k, coils35k.length]}
        receiveShadow
      />
      <instancedMesh
        ref={strap35kRef}
        args={[GEOS.rawWireCoilStraps, MATS.grade35kBand, coils35k.length]}
      />

      {/* Wall-Mounted Grade Identification Signboards on Expanded North Wall (no racks) */}
      <mesh position={[-13.5, 4.3, PLANT.minZ + 0.18]} geometry={merged.signBoard}>
        <meshPhysicalMaterial map={sign45kTex} roughness={0.34} clearcoat={0.42} />
      </mesh>
      <mesh position={[13.5, 4.3, PLANT.minZ + 0.18]} geometry={merged.signBoard}>
        <meshPhysicalMaterial map={sign35kTex} roughness={0.34} clearcoat={0.42} />
      </mesh>
    </group>
  );
});
