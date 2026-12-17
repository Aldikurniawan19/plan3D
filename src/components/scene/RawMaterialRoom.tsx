import { memo, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { GeometryPart, mergeTransformedGeometries } from '../../three/geometryUtils';
import { GEOS, MATS, getRoundedBox } from '../../three/materials';
import { getSignTexture } from '../../three/textures';

// Left Zone (West, X < 0): Cold Heading Wire Rod — GRADE 45K
const GRADE_45K_PALLETS: [number, number][] = [
  [-17.5, -26.2],
  [-13.0, -26.2],
  [-8.5, -26.2],
  [-17.5, -22.5],
  [-13.0, -22.5],
  [-8.5, -22.5],
];

// Right Zone (East, X > 0): Cold Heading Wire Rod — GRADE 35K
const GRADE_35K_PALLETS: [number, number][] = [
  [8.5, -26.2],
  [13.0, -26.2],
  [17.5, -26.2],
  [8.5, -22.5],
  [13.0, -22.5],
  [17.5, -22.5],
];

interface CoilInstanceSpec {
  pos: [number, number, number];
  rot: [number, number, number];
  scale: [number, number, number];
}

function buildZoneCoilInstances(
  pallets: [number, number][],
  rackX: number,
  seedOffset: number
): CoilInstanceSpec[] {
  const list: CoilInstanceSpec[] = [];

  // 3 stacked multi-strand wire rod coil bundles per wooden pallet
  pallets.forEach(([x, z], pIdx) => {
    const tierYs = [0.39, 0.87, 1.35];
    tierYs.forEach((y, tier) => {
      const hash = pIdx * 7 + tier * 3 + seedOffset;
      const dx = ((hash % 5) - 2) * 0.018;
      const dz = (((hash * 3) % 5) - 2) * 0.018;
      const rotY = (hash * 0.55) % (Math.PI * 2);
      const tiltX = tier === 2 ? (((hash % 3) - 1) * 0.025) : 0;
      const tiltZ = tier === 2 ? ((((hash + 1) % 3) - 1) * 0.025) : 0;
      list.push({
        pos: [x + dx, y, z + dz],
        rot: [tiltX, rotY, tiltZ],
        scale: [1, 1, 1],
      });
    });
  });

  // Rear heavy steel rack: 2 shelf levels x 2 bays x 2 stacked compact coil bundles = 8 rack coils
  const rz = -29.1;
  for (const sy of [1.3, 2.7]) {
    for (const tx of [-1.0, 1.0]) {
      for (const stackIdx of [0, 1]) {
        const y = sy + 0.27 + stackIdx * 0.34;
        list.push({
          pos: [rackX + tx, y, rz],
          rot: [0, (sy + tx + stackIdx) * 0.9, 0],
          scale: [0.56, 0.72, 0.56],
        });
      }
    }
  }

  return list;
}

function pushFloorFrame(
  target: GeometryPart[],
  cx: number,
  cz: number,
  w: number,
  d: number,
  thick = 0.12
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
  const coil45kRef = useRef<THREE.InstancedMesh>(null);
  const strap45kRef = useRef<THREE.InstancedMesh>(null);
  const coil35kRef = useRef<THREE.InstancedMesh>(null);
  const strap35kRef = useRef<THREE.InstancedMesh>(null);

  const coils45k = useMemo(() => buildZoneCoilInstances(GRADE_45K_PALLETS, -13.0, 1), []);
  const coils35k = useMemo(() => buildZoneCoilInstances(GRADE_35K_PALLETS, 13.0, 11), []);

  const sign45kTex = useMemo(
    () => getSignTexture('GRADE 45K', 'WIRE ROD — HEADING', '#1E3A8A', '#FDE047'),
    []
  );
  const sign35kTex = useMemo(
    () => getSignTexture('GRADE 35K', 'WIRE ROD — HEADING', '#0F766E', '#A7F3D0'),
    []
  );

  const merged = useMemo(() => {
    const stringer = getRoundedBox(0.16, 0.11, 2.32, 0.04, 2);
    const slat = getRoundedBox(2.34, 0.07, 0.3, 0.025, 2);
    const dunnageBatten = getRoundedBox(1.88, 0.032, 0.12, 0.01, 2);
    const rackPost = getRoundedBox(0.14, 3.7, 0.14, 0.05, 2);
    const rackBeam = getRoundedBox(3.74, 0.14, 0.1, 0.04, 2);
    const rackDeck = getRoundedBox(3.56, 0.08, 1.08, 0.03, 2);
    const scalePad = getRoundedBox(2.24, 0.14, 2.24, 0.05, 2);
    const scalePlate = getRoundedBox(1.96, 0.04, 1.96, 0.015, 2);
    const scaleHead = getRoundedBox(0.48, 0.32, 0.18, 0.07, 3);
    const deskBody = getRoundedBox(1.84, 0.96, 0.94, 0.12, 3);
    const deskTop = getRoundedBox(1.92, 0.08, 1.02, 0.035, 2);
    const monBezel = getRoundedBox(0.66, 0.44, 0.08, 0.035, 2);
    const pjFork = getRoundedBox(0.2, 0.1, 1.3, 0.04, 2);
    const pjBody = getRoundedBox(0.8, 0.44, 0.38, 0.1, 3);
    const extBase = getRoundedBox(0.48, 0.12, 0.48, 0.05, 2);
    const signBoard = getRoundedBox(3.35, 0.88, 0.1, 0.035, 2);
    const signMountPost = getRoundedBox(0.09, 0.56, 0.09, 0.025, 2);
    const centerDivider = getRoundedBox(0.14, 0.022, 11.4, 0.008, 1);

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

    const woodParts: GeometryPart[] = [];
    const darkSteelParts: GeometryPart[] = [];
    const chromeParts: GeometryPart[] = [];
    const steelBlueParts: GeometryPart[] = [];
    const craneYellowParts: GeometryPart[] = [];
    const safetyYellowParts: GeometryPart[] = [];
    const tag45kParts: GeometryPart[] = [];
    const tag35kParts: GeometryPart[] = [];
    const band45kParts: GeometryPart[] = [];
    const band35kParts: GeometryPart[] = [];

    const addPalletWithDunnage = (px: number, pz: number) => {
      for (const sx of [-0.95, 0, 0.95]) {
        woodParts.push({ geo: stringer, pos: [px + sx, 0.055, pz] });
      }
      for (const dz of [-0.9, -0.45, 0, 0.45, 0.9]) {
        woodParts.push({ geo: slat, pos: [px, 0.135, pz + dz] });
      }
      // Wooden separator battens between stacked wire coil tiers (tiers 0->1 and 1->2)
      for (const dy of [0.632, 1.112]) {
        woodParts.push({ geo: dunnageBatten, pos: [px, dy, pz - 0.56] });
        woodParts.push({ geo: dunnageBatten, pos: [px, dy, pz + 0.56] });
      }
    };

    for (const [x, z] of GRADE_45K_PALLETS) {
      addPalletWithDunnage(x, z);
      tag45kParts.push({ geo: gradeTagGeo, pos: [x, 0.87, z + 0.96] });
    }

    for (const [x, z] of GRADE_35K_PALLETS) {
      addPalletWithDunnage(x, z);
      tag35kParts.push({ geo: gradeTagGeo, pos: [x, 0.87, z + 0.96] });
    }

    // Rear heavy steel coil racks (Left = 45K, Right = 35K)
    for (const rx of [-13.0, 13.0]) {
      const rz = -29.1;
      for (const [ux, uz] of [
        [-1.8, -0.55],
        [1.8, -0.55],
        [-1.8, 0.55],
        [1.8, 0.55],
      ]) {
        steelBlueParts.push({ geo: rackPost, pos: [rx + ux, 1.85, rz + uz] });
      }
      for (const sy of [1.3, 2.7]) {
        craneYellowParts.push({ geo: rackBeam, pos: [rx, sy, rz + 0.55] });
        craneYellowParts.push({ geo: rackBeam, pos: [rx, sy, rz - 0.55] });
        woodParts.push({ geo: rackDeck, pos: [rx, sy + 0.06, rz] });
      }
      // Overhead grade sign support posts on top of rack
      darkSteelParts.push({ geo: signMountPost, pos: [rx - 1.25, 3.88, rz + 0.52] });
      darkSteelParts.push({ geo: signMountPost, pos: [rx + 1.25, 3.88, rz + 0.52] });
    }

    // Color-coded floor bay outlines (Left Grade 45K = blue border, Right Grade 35K = emerald border)
    pushFloorFrame(band45kParts, -13.0, -24.35, 12.8, 6.8, 0.14);
    pushFloorFrame(band35kParts, 13.0, -24.35, 12.8, 6.8, 0.14);
    // Center yellow divider line separating Left 45K and Right 35K zones
    safetyYellowParts.push({ geo: centerDivider, pos: [0, 0.012, -23.1] });

    // Floor weighing scale
    darkSteelParts.push({ geo: scalePad, pos: [-4.2, 0.07, -24.5] });
    chromeParts.push({ geo: scalePlate, pos: [-4.2, 0.145, -24.5] });
    chromeParts.push({ geo: scalePoleGeo, pos: [-4.2 - 0.9, 0.72, -24.5 - 0.9] });
    darkSteelParts.push({ geo: scaleHead, pos: [-4.2 - 0.9, 1.42, -24.5 - 0.85] });

    // QC Desk & Monitors & Stool
    steelBlueParts.push({ geo: deskBody, pos: [4.4, 0.48, -25.2] });
    darkSteelParts.push({ geo: monBezel, pos: [4.4 - 0.38, 1.29, -25.2 - 0.18] });
    darkSteelParts.push({ geo: monBezel, pos: [4.4 + 0.38, 1.29, -25.2 - 0.18] });
    chromeParts.push({ geo: stoolPoleGeo, pos: [4.4, 0.34, -25.2 + 0.92] });
    darkSteelParts.push({ geo: stoolBaseGeo, pos: [4.4, 0.04, -25.2 + 0.92] });
    darkSteelParts.push({ geo: stoolSeatGeo, pos: [4.4, 0.66, -25.2 + 0.92] });

    // Standby Pallet Jack
    safetyYellowParts.push({ geo: pjFork, pos: [4.1 - 0.3, 0.09, -21.0 - 0.2] });
    safetyYellowParts.push({ geo: pjFork, pos: [4.1 + 0.3, 0.09, -21.0 - 0.2] });
    safetyYellowParts.push({ geo: pjBody, pos: [4.1, 0.3, -21.0 + 0.5] });
    darkSteelParts.push({ geo: pjHandleGeo, pos: [4.1, 0.86, -21.0 + 0.62], rot: [0.22, 0, 0] });
    darkSteelParts.push({ geo: pjWheelGeo, pos: [4.1 - 0.3, 0.055, -21.0 - 0.7], rot: [0, 0, Math.PI / 2] });
    darkSteelParts.push({ geo: pjWheelGeo, pos: [4.1 + 0.3, 0.055, -21.0 - 0.7], rot: [0, 0, Math.PI / 2] });

    // Fire extinguisher base & cap
    darkSteelParts.push({ geo: extBase, pos: [3.3, 0.06, -17.4] });
    darkSteelParts.push({ geo: extCapGeo, pos: [3.3, 0.8, -17.4] });

    const out = {
      wood: mergeTransformedGeometries(woodParts),
      darkSteel: mergeTransformedGeometries(darkSteelParts),
      chrome: mergeTransformedGeometries(chromeParts),
      steelBlue: mergeTransformedGeometries(steelBlueParts),
      craneYellow: mergeTransformedGeometries(craneYellowParts),
      safetyYellow: mergeTransformedGeometries(safetyYellowParts),
      band45k: mergeTransformedGeometries(band45kParts),
      band35k: mergeTransformedGeometries(band35kParts),
      tag45k: mergeTransformedGeometries(tag45kParts),
      tag35k: mergeTransformedGeometries(tag35kParts),
      deskTop: mergeTransformedGeometries([{ geo: deskTop, pos: [4.4, 0.98, -25.2] }]),
      extTank: mergeTransformedGeometries([{ geo: extTankGeo, pos: [3.3, 0.44, -17.4] }]),
      hmiGreen: mergeTransformedGeometries([
        { geo: scaleScreenGeo, pos: [-4.2 - 0.9, 1.42, -24.5 - 0.755] },
        { geo: monScreenGeo, pos: [4.4 - 0.38, 1.29, -25.2 - 0.138] },
      ]),
      hmiBlue: mergeTransformedGeometries([
        { geo: monScreenGeo, pos: [4.4 + 0.38, 1.29, -25.2 - 0.138] },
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

  // Populate instanced matrices for all 52 stacked multi-strand wire rod coil bundles & radial straps
  useEffect(() => {
    const dummy = new THREE.Object3D();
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
      {/* Static Pallets, Dunnage, Racks, Utility Equipment & Floor Frames */}
      <mesh geometry={merged.wood} material={MATS.woodPallet} receiveShadow />
      <mesh geometry={merged.darkSteel} material={MATS.darkSteel} />
      <mesh geometry={merged.chrome} material={MATS.chromeMetal} />
      <mesh geometry={merged.steelBlue} material={MATS.steelBlue} castShadow />
      <mesh geometry={merged.craneYellow} material={MATS.craneYellow} />
      <mesh geometry={merged.safetyYellow} material={MATS.safetyYellow} />
      <mesh geometry={merged.band45k} material={MATS.grade45kBand} />
      <mesh geometry={merged.band35k} material={MATS.grade35kBand} />
      <mesh geometry={merged.tag45k} material={MATS.grade45kTag} />
      <mesh geometry={merged.tag35k} material={MATS.grade35kTag} />
      <mesh geometry={merged.deskTop} material={MATS.panelWhite} />
      <mesh geometry={merged.extTank} material={MATS.accentRed} castShadow />
      <mesh geometry={merged.hmiGreen} material={MATS.hmiGreen} />
      <mesh geometry={merged.hmiBlue} material={MATS.hmiBlue} />

      {/* LEFT ZONE — GRADE 45K Multi-Strand Stacked Steel Wire Rod Coils (26 Bundles, 2 Draw Calls) */}
      <instancedMesh
        ref={coil45kRef}
        args={[GEOS.rawWireCoilBundle, MATS.wireCoil45k, coils45k.length]}
        castShadow
        receiveShadow
      />
      <instancedMesh
        ref={strap45kRef}
        args={[GEOS.rawWireCoilStraps, MATS.grade45kBand, coils45k.length]}
      />

      {/* RIGHT ZONE — GRADE 35K Multi-Strand Stacked Steel Wire Rod Coils (26 Bundles, 2 Draw Calls) */}
      <instancedMesh
        ref={coil35kRef}
        args={[GEOS.rawWireCoilBundle, MATS.wireCoil35k, coils35k.length]}
        castShadow
        receiveShadow
      />
      <instancedMesh
        ref={strap35kRef}
        args={[GEOS.rawWireCoilStraps, MATS.grade35kBand, coils35k.length]}
      />

      {/* Overhead Grade Identification Signboards atop West (45K) & East (35K) Racks */}
      <mesh position={[-13.0, 4.28, -28.58]} geometry={merged.signBoard}>
        <meshPhysicalMaterial map={sign45kTex} roughness={0.34} clearcoat={0.42} />
      </mesh>
      <mesh position={[13.0, 4.28, -28.58]} geometry={merged.signBoard}>
        <meshPhysicalMaterial map={sign35kTex} roughness={0.34} clearcoat={0.42} />
      </mesh>
    </group>
  );
});
