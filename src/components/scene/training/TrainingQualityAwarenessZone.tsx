import { memo, useMemo } from 'react';
import * as THREE from 'three';
import { GeometryPart, mergeTransformedGeometries } from '../../../three/geometryUtils';
import { MATS, getRoundedBox } from '../../../three/materials';
import {
  getHazardStripeTexture,
  getTcBasicSkillSignTexture,
  getTcNgCriteriaBoardTexture,
  getTcQualityControlBannerTexture,
  getTcSagaPlateTexture,
} from '../../../three/textures';

// QUALITY AWARENESS bay sits immediately North of PRODUCT KNOWLEDGE with the EXACT same 6.0 m span
// (X: +2.05 .. +13.85, Z: -28.8 .. -22.8)
const QA_MIN_X = 2.05;
const QA_MAX_X = 13.85;
const QA_MIN_Z = -28.8;
const QA_MAX_Z = -22.8;
const QA_W = QA_MAX_X - QA_MIN_X; // 11.8 m
const QA_D = QA_MAX_Z - QA_MIN_Z; // 6.0 m
const QA_CX = (QA_MIN_X + QA_MAX_X) / 2; // 7.95
const QA_CZ = (QA_MIN_Z + QA_MAX_Z) / 2; // -25.8

interface QualityAwarenessGeos {
  yellowLines: THREE.BufferGeometry;
  royalBlue: THREE.BufferGeometry;
  silverPipe: THREE.BufferGeometry;
  whiteTrim: THREE.BufferGeometry;
  darkParts: THREE.BufferGeometry;
  greenMat: THREE.BufferGeometry;
  clearAcrylic: THREE.BufferGeometry;
}

let cachedQaGeos: QualityAwarenessGeos | null = null;

function pushInspectionTable(
  silverPipe: GeometryPart[],
  darkParts: GeometryPart[],
  whiteTrim: GeometryPart[],
  clearAcrylic: GeometryPart[],
  cx: number,
  cz: number,
  w: number,
  d: number,
  style: 'acrylicBoxes' | 'cylinders' | 'longBolts'
) {
  const h = 0.86;
  const x0 = cx - w / 2 + 0.04;
  const x1 = cx + w / 2 - 0.04;
  const z0 = cz - d / 2 + 0.04;
  const z1 = cz + d / 2 - 0.04;

  const legGeo = new THREE.CylinderGeometry(0.017, 0.017, h, 8);
  const footGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.028, 8);
  const railX = new THREE.CylinderGeometry(0.015, 0.015, w - 0.08, 8);
  const railZ = new THREE.CylinderGeometry(0.015, 0.015, d - 0.08, 8);

  const legXs = w > 3.2 ? [x0, cx, x1] : [x0, x1];
  for (const lx of legXs) {
    for (const lz of [z0, z1]) {
      silverPipe.push({ geo: legGeo, pos: [lx, h / 2, lz] });
      darkParts.push({ geo: footGeo, pos: [lx, 0.018, lz] });
    }
    silverPipe.push(
      { geo: railZ, pos: [lx, 0.16, cz], rot: [Math.PI / 2, 0, 0] },
      { geo: railZ, pos: [lx, h - 0.04, cz], rot: [Math.PI / 2, 0, 0] }
    );
  }
  for (const ry of [0.16, h - 0.04]) {
    silverPipe.push(
      { geo: railX, pos: [cx, ry, z0], rot: [0, 0, Math.PI / 2] },
      { geo: railX, pos: [cx, ry, z1], rot: [0, 0, Math.PI / 2] }
    );
  }

  whiteTrim.push({ geo: getRoundedBox(w, 0.032, d, 0.008, 1), pos: [cx, h, cz] });

  if (style === 'acrylicBoxes') {
    const cnt = 5;
    const step = (w - 0.34) / cnt;
    for (let i = 0; i < cnt; i++) {
      const tx = cx - (w - 0.34) / 2 + step * (i + 0.5);
      clearAcrylic.push({ geo: getRoundedBox(step - 0.08, 0.1, d - 0.24, 0.006, 1), pos: [tx, h + 0.065, cz] });
      silverPipe.push({ geo: getRoundedBox(step - 0.16, 0.035, d - 0.34, 0.004, 1), pos: [tx, h + 0.035, cz] });
    }
  } else if (style === 'cylinders') {
    darkParts.push({ geo: getRoundedBox(w - 0.14, 0.02, d - 0.14, 0.004, 1), pos: [cx, h + 0.022, cz] });
    const cnt = 7;
    const step = (w - 0.4) / cnt;
    for (let i = 0; i < cnt; i++) {
      const tx = cx - (w - 0.4) / 2 + step * (i + 0.5);
      const cylH = i % 2 === 0 ? 0.18 : 0.11;
      const cylR = i % 3 === 0 ? 0.06 : 0.036;
      silverPipe.push({
        geo: new THREE.CylinderGeometry(cylR, cylR, cylH, 12),
        pos: [tx, h + 0.03 + cylH / 2, cz - 0.08],
      });
      darkParts.push({
        geo: new THREE.CylinderGeometry(0.028, 0.028, 0.07, 10),
        pos: [tx + 0.12, h + 0.065, cz + 0.12],
      });
    }
  } else {
    // 'longBolts' tactile shaft/bolt defect check table
    darkParts.push({ geo: getRoundedBox(w - 0.14, 0.022, d - 0.14, 0.004, 1), pos: [cx, h + 0.022, cz] });
    for (let i = 0; i < 10; i++) {
      const tx = cx - (w - 0.44) / 2 + i * ((w - 0.44) / 9);
      silverPipe.push({
        geo: new THREE.CylinderGeometry(0.012, 0.012, d - 0.28, 8),
        pos: [tx, h + 0.044, cz],
        rot: [Math.PI / 2, 0, 0],
      });
    }
  }
}

function getQualityAwarenessGeos(): QualityAwarenessGeos {
  if (cachedQaGeos) return cachedQaGeos;

  const yellowLines: GeometryPart[] = [];
  const royalBlue: GeometryPart[] = [];
  const silverPipe: GeometryPart[] = [];
  const whiteTrim: GeometryPart[] = [];
  const darkParts: GeometryPart[] = [];
  const greenMat: GeometryPart[] = [];
  const clearAcrylic: GeometryPart[] = [];

  // 1. Yellow 5S Floor Border Lines framing the glossy cobalt-blue epoxy floor
  yellowLines.push(
    { geo: getRoundedBox(0.12, 0.022, QA_D, 0.005, 1), pos: [QA_MIN_X + 0.06, 0.013, QA_CZ] },
    { geo: getRoundedBox(QA_W - 0.85, 0.022, 0.1, 0.004, 1), pos: [7.62, 0.013, -28.26] },
    { geo: getRoundedBox(QA_W - 0.85, 0.022, 0.1, 0.004, 1), pos: [7.62, 0.013, -23.34] },
    { geo: getRoundedBox(0.1, 0.022, 5.02, 0.004, 1), pos: [13.05, 0.013, -25.8] }
  );

  // Small green protective pad beneath the classic white Vespa stand
  greenMat.push({ geo: getRoundedBox(0.46, 0.018, 0.36, 0.005, 1), pos: [8.48, 0.015, -25.84] });

  // 2. NORTH PARTITION WALL (Z = -28.66, extending flush to East outer wall X = 13.82, H = 1.74 m)
  const pMinX = 2.38;
  const pMaxX = 13.82;
  const pW = pMaxX - pMinX; // 11.44 m
  const pCx = (pMinX + pMaxX) / 2; // 8.1
  const pZ = -28.66;

  royalBlue.push({ geo: getRoundedBox(pW, 1.56, 0.08, 0.012, 2), pos: [pCx, 0.96, pZ] });
  whiteTrim.push(
    { geo: getRoundedBox(pW + 0.04, 0.05, 0.1, 0.008, 1), pos: [pCx, 1.75, pZ] },
    { geo: getRoundedBox(pW + 0.04, 0.05, 0.1, 0.008, 1), pos: [pCx, 0.18, pZ] }
  );
  for (const lx of [pMinX, 4.65, 6.95, 9.25, 11.55, 13.68]) {
    silverPipe.push(
      { geo: new THREE.CylinderGeometry(0.018, 0.018, 1.76, 8), pos: [lx, 0.9, pZ] },
      { geo: new THREE.CylinderGeometry(0.018, 0.018, 0.52, 8), pos: [lx, 0.055, pZ], rot: [Math.PI / 2, 0, 0] }
    );
    darkParts.push(
      { geo: new THREE.CylinderGeometry(0.025, 0.025, 0.028, 8), pos: [lx, 0.02, pZ - 0.24] },
      { geo: new THREE.CylinderGeometry(0.025, 0.025, 0.028, 8), pos: [lx, 0.02, pZ + 0.24] }
    );
  }

  // Articulated black inspection desk lamp peeking over back-left partition (seen in Photo!)
  royalBlue.push({ geo: getRoundedBox(0.28, 0.16, 0.2, 0.01, 1), pos: [10.65, 1.84, pZ - 0.05] });
  darkParts.push(
    { geo: new THREE.CylinderGeometry(0.014, 0.014, 0.42, 8), pos: [10.52, 2.04, pZ - 0.05], rot: [0, 0, 0.52] },
    { geo: new THREE.ConeGeometry(0.085, 0.16, 12), pos: [10.34, 2.16, pZ - 0.05], rot: [0, 0, -0.7] }
  );

  // 3. 4 ALUMINUM-PIPE QUALITY INSPECTION SAMPLE TABLES (2 North + 2 South, matching Photo!)
  pushInspectionTable(silverPipe, darkParts, whiteTrim, clearAcrylic, 4.35, -28.14, 2.95, 0.72, 'acrylicBoxes');
  pushInspectionTable(silverPipe, darkParts, whiteTrim, clearAcrylic, 10.65, -28.14, 3.85, 0.72, 'cylinders');
  pushInspectionTable(silverPipe, darkParts, whiteTrim, clearAcrylic, 4.75, -23.2, 3.15, 0.72, 'longBolts');
  pushInspectionTable(silverPipe, darkParts, whiteTrim, clearAcrylic, 10.75, -23.2, 3.45, 0.72, 'cylinders');

  // 4. 3-TIER ANDON SIGNAL TOWER BASE ON SOUTH PARTITION WALL (X = 6.55, Z = -22.66)
  darkParts.push({ geo: getRoundedBox(0.32, 0.18, 0.24, 0.015, 1), pos: [6.55, 1.86, -22.66] });
  silverPipe.push({ geo: new THREE.CylinderGeometry(0.022, 0.022, 0.42, 10), pos: [6.55, 2.16, -22.66] });

  // 5. BACK EAST OUTER WALL FIXTURES (Split AC Unit, Black TV Monitor & White Cable Trunking Column)
  whiteTrim.push(
    { geo: getRoundedBox(0.24, 0.34, 1.12, 0.04, 2), pos: [13.68, 3.66, -26.2] },
    { geo: getRoundedBox(0.18, 1.65, 0.42, 0.02, 1), pos: [13.72, 0.84, -25.2] }
  );
  darkParts.push(
    { geo: getRoundedBox(0.03, 0.06, 0.96, 0.01, 1), pos: [13.56, 3.56, -26.2] },
    { geo: getRoundedBox(0.07, 0.7, 1.18, 0.02, 2), pos: [13.72, 2.15, -25.62] }
  );

  cachedQaGeos = {
    yellowLines: mergeTransformedGeometries(yellowLines),
    royalBlue: mergeTransformedGeometries(royalBlue),
    silverPipe: mergeTransformedGeometries(silverPipe),
    whiteTrim: mergeTransformedGeometries(whiteTrim),
    darkParts: mergeTransformedGeometries(darkParts),
    greenMat: mergeTransformedGeometries(greenMat),
    clearAcrylic: mergeTransformedGeometries(clearAcrylic),
  };

  return cachedQaGeos;
}

/**
 * QUALITY AWARENESS Zone immediately North of PRODUCT KNOWLEDGE (same 6.0 m width, Z: -28.8 .. -22.8):
 * - Glossy cobalt-blue epoxy floor with yellow 5S border lines
 * - Hero centerpiece: Classic Pure-White Vespa PX-style Scooter ("SAGA HIKARI" plate, square headlight, amber blinkers)
 * - Full-length North partition wall ("QUALITY CONTROL — TIDAK Menerima/Membuat/Mengirim PRODUK NG" + OK/NG criteria)
 * - 4 Aluminum-Pipe Inspection Tables (OK/NG acrylic sample boxes, upright dies/gauges, tactile long-bolt tables)
 * - Tall 3-Tier Red/Yellow/Green Andon Signal Tower Lamp mounted on South partition
 * - East back wall with Split AC, "QUALITY AWARENESS" blue signboard, Black TV Monitor & hazard outlet
 */
export const TrainingQualityAwarenessZone = memo(function TrainingQualityAwarenessZone() {
  const geos = useMemo(() => getQualityAwarenessGeos(), []);

  const tex = useMemo(
    () => ({
      qcBanner: getTcQualityControlBannerTexture(),
      ngCriteria: getTcNgCriteriaBoardTexture(),
      sagaPlate: getTcSagaPlateTexture(),
      signQuality: getTcBasicSkillSignTexture('QUALITY', 'AWARENESS'),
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
      greenMat: new THREE.MeshStandardMaterial({
        color: 0x0f6b3e,
        roughness: 0.72,
        metalness: 0.02,
      }),
      clearAcrylic: new THREE.MeshPhysicalMaterial({
        color: 0xe0f2fe,
        roughness: 0.06,
        metalness: 0.06,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
      }),
      // Classic Pure-White Vespa Gloss Paint
      vespaWhite: new THREE.MeshPhysicalMaterial({
        color: 0xf8fafc,
        roughness: 0.16,
        metalness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      }),
      vespaRubber: new THREE.MeshStandardMaterial({
        color: 0x111827,
        roughness: 0.88,
        metalness: 0.04,
      }),
      vespaSeat: new THREE.MeshStandardMaterial({
        color: 0x18181b,
        roughness: 0.72,
        metalness: 0.06,
      }),
      vespaAmber: new THREE.MeshPhysicalMaterial({
        color: 0xd97706,
        emissive: new THREE.Color(0xb45309),
        emissiveIntensity: 0.35,
        roughness: 0.2,
        clearcoat: 0.9,
      }),
      vespaHeadlight: new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        emissive: new THREE.Color(0xe0f2fe),
        emissiveIntensity: 0.95,
        roughness: 0.15,
      }),
      andonRed: new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: new THREE.Color(0xef4444),
        emissiveIntensity: 1.4,
        roughness: 0.22,
      }),
      andonYellow: new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: new THREE.Color(0xeab308),
        emissiveIntensity: 1.4,
        roughness: 0.22,
      }),
      andonGreen: new THREE.MeshStandardMaterial({
        color: 0x22c55e,
        emissive: new THREE.Color(0x16a34a),
        emissiveIntensity: 1.8,
        roughness: 0.22,
      }),
    }),
    []
  );

  return (
    <group name="training-quality-awareness-zone">
      {/* Glossy Cobalt-Blue Epoxy Floor Pad seamlessly continuing North from Product Knowledge */}
      <mesh position={[QA_CX, 0.012, QA_CZ]} material={mats.blueEpoxyFloor} receiveShadow>
        <boxGeometry args={[QA_W, 0.016, QA_D]} />
      </mesh>

      {/* Merged Structural, Partition & Inspection Table Geometries */}
      <mesh geometry={geos.yellowLines} material={MATS.safetyYellow} receiveShadow />
      <mesh geometry={geos.greenMat} material={mats.greenMat} receiveShadow />
      <mesh geometry={geos.royalBlue} material={mats.royalBlue} castShadow receiveShadow />
      <mesh geometry={geos.silverPipe} material={MATS.silverMetal} castShadow receiveShadow />
      <mesh geometry={geos.whiteTrim} material={MATS.panelWhite} castShadow receiveShadow />
      <mesh geometry={geos.darkParts} material={MATS.darkSteel} castShadow receiveShadow />
      <mesh geometry={geos.clearAcrylic} material={mats.clearAcrylic} />

      {/* 3-TIER GLOWING ANDON SIGNAL TOWER LAMP (Red / Yellow / Green) atop South Partition */}
      <group position={[6.55, 2.52, -22.66]}>
        <mesh position={[0, 0.16, 0]} material={mats.andonRed}>
          <cylinderGeometry args={[0.056, 0.056, 0.12, 14]} />
        </mesh>
        <mesh position={[0, 0.04, 0]} material={mats.andonYellow}>
          <cylinderGeometry args={[0.056, 0.056, 0.12, 14]} />
        </mesh>
        <mesh position={[0, -0.08, 0]} material={mats.andonGreen}>
          <cylinderGeometry args={[0.056, 0.056, 0.12, 14]} />
        </mesh>
      </group>

      {/* HERO CENTERPIECE: CLASSIC PURE-WHITE VESPA PX SCOOTER ("SAGA HIKARI") */}
      <group name="qa-display-vespa" position={[8.35, 0, -25.82]} rotation={[0, -0.18, 0]}>
        {/* Classic 10-inch Front Wheel (Black Tire + Silver Steel Rim + Trailing-Link Fork) */}
        <group position={[-0.6, 0.24, 0]}>
          <mesh material={mats.vespaRubber} castShadow>
            <torusGeometry args={[0.17, 0.068, 12, 22]} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={MATS.silverMetal} castShadow>
            <cylinderGeometry args={[0.125, 0.125, 0.085, 16]} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={MATS.chromeMetal}>
            <cylinderGeometry args={[0.052, 0.052, 0.105, 12]} />
          </mesh>
        </group>

        {/* Classic 10-inch Rear Wheel */}
        <group position={[0.58, 0.24, 0]}>
          <mesh material={mats.vespaRubber} castShadow>
            <torusGeometry args={[0.17, 0.072, 12, 22]} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={MATS.silverMetal} castShadow>
            <cylinderGeometry args={[0.125, 0.125, 0.09, 16]} />
          </mesh>
        </group>

        {/* Front Steering Column & Iconic Rounded Pure-White Vespa Tear-Drop Mudguard */}
        <mesh position={[-0.5, 0.56, 0]} rotation={[0, 0, -0.22]} material={MATS.silverMetal} castShadow>
          <cylinderGeometry args={[0.028, 0.028, 0.68, 10]} />
        </mesh>
        <mesh position={[-0.6, 0.43, 0]} material={mats.vespaWhite} castShadow>
          <sphereGeometry args={[0.21, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
        </mesh>
        <mesh position={[-0.65, 0.52, 0]} material={MATS.chromeMetal}>
          <boxGeometry args={[0.14, 0.028, 0.022]} />
        </mesh>

        {/* Iconic Wide Curved Pure-White Vespa Legshield + Black Perimeter Beading Trim */}
        <mesh position={[-0.4, 0.66, 0]} rotation={[0, 0, -0.18]} material={mats.vespaWhite} castShadow>
          <boxGeometry args={[0.14, 0.72, 0.54]} />
        </mesh>
        <mesh position={[-0.46, 0.68, 0]} rotation={[0, 0, -0.18]} material={mats.vespaWhite} castShadow>
          <boxGeometry args={[0.08, 0.56, 0.14]} />
        </mesh>
        {/* Black Horncast Grille + Twin Lower Amber Rectangular Blinker Indicators */}
        <mesh position={[-0.51, 0.72, 0]} rotation={[0, 0, -0.18]} material={MATS.darkSteel}>
          <boxGeometry args={[0.02, 0.11, 0.09]} />
        </mesh>
        <mesh position={[-0.45, 0.52, 0.23]} rotation={[0, 0, -0.18]} material={mats.vespaAmber}>
          <boxGeometry args={[0.04, 0.12, 0.065]} />
        </mesh>
        <mesh position={[-0.45, 0.52, -0.23]} rotation={[0, 0, -0.18]} material={mats.vespaAmber}>
          <boxGeometry args={[0.04, 0.12, 0.065]} />
        </mesh>

        {/* Crisp White Front License Plate "SAGA HIKARI" centered on Vespa Legshield */}
        <group position={[-0.51, 0.62, 0]} rotation={[0, -Math.PI / 2, 0]}>
          <mesh rotation={[-0.18, 0, 0]}>
            <boxGeometry args={[0.32, 0.12, 0.016]} />
            <meshStandardMaterial map={tex.sagaPlate} roughness={0.28} />
          </mesh>
        </group>

        {/* White Handlebar Headset, Square Chrome-Bezel Headlight, Handgrips & Dual Chrome Mirrors */}
        <mesh position={[-0.38, 1.04, 0]} material={mats.vespaWhite} castShadow>
          <boxGeometry args={[0.18, 0.14, 0.24]} />
        </mesh>
        <mesh position={[-0.48, 1.04, 0]} material={MATS.chromeMetal}>
          <boxGeometry args={[0.03, 0.12, 0.16]} />
        </mesh>
        <mesh position={[-0.495, 1.04, 0]} material={mats.vespaHeadlight}>
          <boxGeometry args={[0.014, 0.095, 0.135]} />
        </mesh>
        {/* Left & Right Handlebar Tubes + Black Rubber Grips */}
        <mesh position={[-0.36, 1.04, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.vespaWhite} castShadow>
          <cylinderGeometry args={[0.024, 0.024, 0.58, 10]} />
        </mesh>
        <mesh position={[-0.36, 1.04, 0.3]} rotation={[Math.PI / 2, 0, 0]} material={mats.vespaRubber}>
          <cylinderGeometry args={[0.026, 0.026, 0.14, 10]} />
        </mesh>
        <mesh position={[-0.36, 1.04, -0.3]} rotation={[Math.PI / 2, 0, 0]} material={mats.vespaRubber}>
          <cylinderGeometry args={[0.026, 0.026, 0.14, 10]} />
        </mesh>
        {/* Tall Angled Chrome Mirror Stalks + Chrome/Blue-Tinted Mirror Heads */}
        <mesh position={[-0.37, 1.2, 0.18]} rotation={[0.38, 0, 0]} material={MATS.chromeMetal}>
          <cylinderGeometry args={[0.008, 0.008, 0.28, 6]} />
        </mesh>
        <mesh position={[-0.37, 1.2, -0.18]} rotation={[-0.38, 0, 0]} material={MATS.chromeMetal}>
          <cylinderGeometry args={[0.008, 0.008, 0.28, 6]} />
        </mesh>
        <mesh position={[-0.37, 1.32, 0.26]} rotation={[0, 0.15, 0]} material={MATS.chromeMetal} castShadow>
          <boxGeometry args={[0.04, 0.085, 0.13]} />
        </mesh>
        <mesh position={[-0.37, 1.32, -0.26]} rotation={[0, -0.15, 0]} material={MATS.chromeMetal} castShadow>
          <boxGeometry args={[0.04, 0.085, 0.13]} />
        </mesh>

        {/* Floorboard Step-Through Deck + Ribbed Center Tunnel */}
        <mesh position={[-0.02, 0.28, 0]} material={mats.vespaWhite} castShadow>
          <boxGeometry args={[0.72, 0.06, 0.44]} />
        </mesh>
        <mesh position={[-0.02, 0.34, 0]} material={MATS.darkSteel}>
          <boxGeometry args={[0.64, 0.08, 0.14]} />
        </mesh>

        {/* Iconic Bulbous White Rear Body Frame + Twin Rounded Side Cowls (Engine & Spare Wheel Cheeks) */}
        <mesh position={[0.42, 0.56, 0]} material={mats.vespaWhite} castShadow>
          <boxGeometry args={[0.78, 0.4, 0.38]} />
        </mesh>
        <mesh position={[0.46, 0.52, 0.2]} scale={[1.35, 0.78, 0.55]} material={mats.vespaWhite} castShadow>
          <sphereGeometry args={[0.26, 16, 12]} />
        </mesh>
        <mesh position={[0.46, 0.52, -0.2]} scale={[1.35, 0.78, 0.55]} material={mats.vespaWhite} castShadow>
          <sphereGeometry args={[0.26, 16, 12]} />
        </mesh>

        {/* Classic Plush Matte-Black Single-Piece Vespa Bench Saddle */}
        <mesh position={[0.38, 0.82, 0]} material={mats.vespaSeat} castShadow>
          <boxGeometry args={[0.68, 0.15, 0.34]} />
        </mesh>
        {/* Rear Tail Lamp + Black Center Stand resting on Green Pad */}
        <mesh position={[0.82, 0.62, 0]} material={MATS.accentRed}>
          <boxGeometry args={[0.05, 0.1, 0.12]} />
        </mesh>
        <mesh position={[0.12, 0.14, 0.15]} rotation={[0.15, 0, 0.12]} material={MATS.darkSteel}>
          <cylinderGeometry args={[0.014, 0.014, 0.28, 8]} />
        </mesh>
        <mesh position={[0.12, 0.14, -0.15]} rotation={[-0.15, 0, 0.12]} material={MATS.darkSteel}>
          <cylinderGeometry args={[0.014, 0.014, 0.28, 8]} />
        </mesh>
      </group>

      {/* NORTH PARTITION WALL GRAPHICS (facing South +Z into Quality Awareness bay) */}
      {/* Front-Left OK/NG Criteria Board */}
      <mesh position={[4.28, 0.96, -28.612]}>
        <planeGeometry args={[3.55, 1.48]} />
        <meshStandardMaterial map={tex.ngCriteria} roughness={0.34} />
      </mesh>
      {/* Prominent Center "QUALITY CONTROL" Banner ("TIDAK Menerima/Membuat/Mengirim PRODUK NG") */}
      <mesh position={[6.95, 0.96, -28.605]}>
        <planeGeometry args={[1.54, 1.54]} />
        <meshStandardMaterial map={tex.qcBanner} roughness={0.32} />
      </mesh>
      {/* Back-Left OK/NG Inspection Criteria Board */}
      <mesh position={[10.78, 0.96, -28.612]}>
        <planeGeometry args={[5.8, 1.48]} />
        <meshStandardMaterial map={tex.ngCriteria} roughness={0.34} />
      </mesh>

      {/* SOUTH SIDE GRAPHIC (North back face of Product Knowledge partition facing North -Z into Quality Awareness) */}
      <mesh position={[10.68, 0.96, -22.712]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[5.6, 1.46]} />
        <meshStandardMaterial map={tex.ngCriteria} roughness={0.34} />
      </mesh>
      <mesh position={[4.75, 0.96, -22.712]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[4.4, 1.46]} />
        <meshStandardMaterial map={tex.ngCriteria} roughness={0.34} />
      </mesh>

      {/* BACK EAST OUTER WALL GRAPHICS (facing West -X) */}
      {/* Small yellow-black hazard socket square right of TV */}
      <mesh position={[13.73, 1.98, -23.85]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[0.24, 0.24]} />
        <meshStandardMaterial map={tex.hazardOutlet} roughness={0.38} />
      </mesh>

      {/* Overhead Blue Signboard "QUALITY AWARENESS" directly in front/over Split AC (suspended cleanly from 4.62m plafon) */}
      <group position={[13.38, 3.92, -26.05]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh position={[-0.38, 0.46, 0]} material={MATS.silverMetal}>
          <cylinderGeometry args={[0.014, 0.014, 0.48, 6]} />
        </mesh>
        <mesh position={[0.38, 0.46, 0]} material={MATS.silverMetal}>
          <cylinderGeometry args={[0.014, 0.014, 0.48, 6]} />
        </mesh>
        <mesh material={mats.royalBlue} castShadow>
          <boxGeometry args={[1.14, 0.4, 0.05]} />
        </mesh>
        <mesh position={[0, 0, 0.028]}>
          <planeGeometry args={[1.08, 0.36]} />
          <meshStandardMaterial map={tex.signQuality} roughness={0.28} />
        </mesh>
      </group>
    </group>
  );
});
