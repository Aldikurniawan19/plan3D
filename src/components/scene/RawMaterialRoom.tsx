import { memo, useMemo } from 'react';
import * as THREE from 'three';
import { GeometryPart, mergeTransformedGeometries } from '../../three/geometryUtils';
import { GEOS, MATS, getRoundedBox } from '../../three/materials';

const WIRE_POSITIONS: [number, number][] = [
  [-17.5, -26.5],
  [-13.0, -26.5],
  [-8.5, -26.5],
  [-17.5, -22.8],
  [-13.0, -22.8],
  [-8.5, -22.8],
];

const BLANK_POSITIONS: [number, number][] = [
  [8.5, -26.5],
  [13.0, -26.5],
  [17.5, -26.5],
  [8.5, -22.8],
  [13.0, -22.8],
  [17.5, -22.8],
];

export const RawMaterialRoom = memo(function RawMaterialRoom() {
  const merged = useMemo(() => {
    const stringer = getRoundedBox(0.16, 0.11, 2.32, 0.04, 2);
    const slat = getRoundedBox(2.34, 0.07, 0.3, 0.025, 2);
    const coilStrap = getRoundedBox(2.26, 0.07, 0.07, 0.028, 2);
    const tote = getRoundedBox(1.58, 0.98, 1.38, 0.14, 3);
    const toteCollar = getRoundedBox(1.64, 0.1, 1.44, 0.04, 2);
    const toteFill = getRoundedBox(1.38, 0.12, 1.18, 0.05, 2);
    const rackPost = getRoundedBox(0.14, 3.7, 0.14, 0.05, 2);
    const rackBeam = getRoundedBox(3.74, 0.14, 0.1, 0.04, 2);
    const rackDeck = getRoundedBox(3.56, 0.08, 1.08, 0.03, 2);
    const rackTote = getRoundedBox(1.14, 0.68, 0.88, 0.11, 3);
    const scalePad = getRoundedBox(2.24, 0.14, 2.24, 0.05, 2);
    const scalePlate = getRoundedBox(1.96, 0.04, 1.96, 0.015, 2);
    const scaleHead = getRoundedBox(0.48, 0.32, 0.18, 0.07, 3);
    const deskBody = getRoundedBox(1.84, 0.96, 0.94, 0.12, 3);
    const deskTop = getRoundedBox(1.92, 0.08, 1.02, 0.035, 2);
    const monBezel = getRoundedBox(0.66, 0.44, 0.08, 0.035, 2);
    const pjFork = getRoundedBox(0.2, 0.1, 1.3, 0.04, 2);
    const pjBody = getRoundedBox(0.8, 0.44, 0.38, 0.1, 3);
    const extBase = getRoundedBox(0.48, 0.12, 0.48, 0.05, 2);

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

    const woodParts: GeometryPart[] = [];
    const wireCoilParts: GeometryPart[] = [];
    const darkSteelParts: GeometryPart[] = [];
    const toteBlueParts: GeometryPart[] = [];
    const silverParts: GeometryPart[] = [];
    const chromeParts: GeometryPart[] = [];
    const steelBlueParts: GeometryPart[] = [];
    const craneYellowParts: GeometryPart[] = [];
    const safetyYellowParts: GeometryPart[] = [];

    const addPallet = (px: number, pz: number) => {
      for (const sx of [-0.95, 0, 0.95]) {
        woodParts.push({ geo: stringer, pos: [px + sx, 0.055, pz] });
      }
      for (const dz of [-0.9, -0.45, 0, 0.45, 0.9]) {
        woodParts.push({ geo: slat, pos: [px, 0.135, pz + dz] });
      }
    };

    for (const [x, z] of WIRE_POSITIONS) {
      addPallet(x, z);
      for (let layer = 0; layer < 3; layer++) {
        const y = 0.41 + layer * 0.45;
        wireCoilParts.push({ geo: GEOS.rawWireCoilTorus, pos: [x, y, z], rot: [Math.PI / 2, 0, 0] });
        darkSteelParts.push({ geo: coilStrap, pos: [x, y, z] });
        darkSteelParts.push({ geo: coilStrap, pos: [x, y, z], rot: [0, Math.PI / 2, 0] });
      }
    }

    for (const [x, z] of BLANK_POSITIONS) {
      addPallet(x, z);
      toteBlueParts.push({ geo: tote, pos: [x, 0.65, z] });
      darkSteelParts.push({ geo: toteCollar, pos: [x, 1.13, z] });
      silverParts.push({ geo: toteFill, pos: [x, 1.18, z] });
    }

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
        for (const tx of [-1.0, 1.0]) {
          toteBlueParts.push({ geo: rackTote, pos: [rx + tx, sy + 0.43, rz] });
        }
      }
    }

    // Floor scale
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

    // Pallet Jack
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
      wireCoil: mergeTransformedGeometries(wireCoilParts),
      darkSteel: mergeTransformedGeometries(darkSteelParts),
      toteBlue: mergeTransformedGeometries(toteBlueParts),
      silver: mergeTransformedGeometries(silverParts),
      chrome: mergeTransformedGeometries(chromeParts),
      steelBlue: mergeTransformedGeometries(steelBlueParts),
      craneYellow: mergeTransformedGeometries(craneYellowParts),
      safetyYellow: mergeTransformedGeometries(safetyYellowParts),
      deskTop: mergeTransformedGeometries([{ geo: deskTop, pos: [4.4, 0.98, -25.2] }]),
      extTank: mergeTransformedGeometries([{ geo: extTankGeo, pos: [3.3, 0.44, -17.4] }]),
      hmiGreen: mergeTransformedGeometries([
        { geo: scaleScreenGeo, pos: [-4.2 - 0.9, 1.42, -24.5 - 0.755] },
        { geo: monScreenGeo, pos: [4.4 - 0.38, 1.29, -25.2 - 0.138] },
      ]),
      hmiBlue: mergeTransformedGeometries([
        { geo: monScreenGeo, pos: [4.4 + 0.38, 1.29, -25.2 - 0.138] },
      ]),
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

    return out;
  }, []);

  return (
    <group name="raw-material-room">
      <mesh geometry={merged.wood} material={MATS.woodPallet} receiveShadow />
      <mesh geometry={merged.wireCoil} material={MATS.wireCoil} castShadow />
      <mesh geometry={merged.darkSteel} material={MATS.darkSteel} />
      <mesh geometry={merged.toteBlue} material={MATS.toteBlue} castShadow />
      <mesh geometry={merged.silver} material={MATS.silverMetal} />
      <mesh geometry={merged.chrome} material={MATS.chromeMetal} />
      <mesh geometry={merged.steelBlue} material={MATS.steelBlue} castShadow />
      <mesh geometry={merged.craneYellow} material={MATS.craneYellow} />
      <mesh geometry={merged.safetyYellow} material={MATS.safetyYellow} />
      <mesh geometry={merged.deskTop} material={MATS.panelWhite} />
      <mesh geometry={merged.extTank} material={MATS.accentRed} castShadow />
      <mesh geometry={merged.hmiGreen} material={MATS.hmiGreen} />
      <mesh geometry={merged.hmiBlue} material={MATS.hmiBlue} />
    </group>
  );
});
