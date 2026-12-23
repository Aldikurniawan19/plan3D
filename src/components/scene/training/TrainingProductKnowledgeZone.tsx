import { Suspense, memo, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { GeometryPart, mergeTransformedGeometries } from '../../../three/geometryUtils';
import { MATS, getRoundedBox } from '../../../three/materials';
import {
  getHazardStripeTexture,
  getTcBasicSkillSignTexture,
  getTcEngineeringBlueprintTexture,
  getTcFastenerBoardTexture,
  getTcScwPosterTexture,
  getTcVehiclePartsPosterTexture,
} from '../../../three/textures';

const AEROX_MODEL_URL = `${import.meta.env.BASE_URL}models/yamaha-aerox-alpha-cybercity.glb`;

function AeroxCyberCityDisplayModel() {
  const { scene } = useGLTF(AEROX_MODEL_URL);

  const model = useMemo(() => {
    const cloned = scene.clone(true);
    cloned.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    return cloned;
  }, [scene]);

  // Blender front (-Y) exports as glTF +Z; rotating -90 deg around Y points front West (-X) toward the center aisle
  return <primitive object={model} rotation={[0, -Math.PI / 2, 0]} />;
}

useGLTF.preload(AEROX_MODEL_URL);

// PRODUCT KNOWLEDGE bay sits immediately North of BASIC MENTALITY with the EXACT same 6.0 m span
// (X: +2.05 .. +13.85, Z: -22.8 .. -16.8), leaving Z: -32 .. -22.8 open for future Quality Awareness bay
const PK_MIN_X = 2.05;
const PK_MAX_X = 13.85;
const PK_MIN_Z = -22.8;
const PK_MAX_Z = -16.8;
const PK_W = PK_MAX_X - PK_MIN_X; // 11.8 m
const PK_D = PK_MAX_Z - PK_MIN_Z; // 6.0 m
const PK_CX = (PK_MIN_X + PK_MAX_X) / 2; // 7.95
const PK_CZ = (PK_MIN_Z + PK_MAX_Z) / 2; // -19.8

interface ProductKnowledgeGeos {
  yellowLines: THREE.BufferGeometry;
  royalBlue: THREE.BufferGeometry;
  silverPipe: THREE.BufferGeometry;
  whiteTrim: THREE.BufferGeometry;
  darkParts: THREE.BufferGeometry;
  darkWood: THREE.BufferGeometry;
  greenMat: THREE.BufferGeometry;
  clearGlass: THREE.BufferGeometry;
}

let cachedPkGeos: ProductKnowledgeGeos | null = null;

function pushFastenerTable(
  silverPipe: GeometryPart[],
  darkParts: GeometryPart[],
  whiteTrim: GeometryPart[],
  royalBlue: GeometryPart[],
  cx: number,
  cz: number,
  w: number,
  d: number
) {
  const h = 0.86;
  const x0 = cx - w / 2 + 0.04;
  const x1 = cx + w / 2 - 0.04;
  const xMid = cx;
  const z0 = cz - d / 2 + 0.04;
  const z1 = cz + d / 2 - 0.04;

  const legGeo = new THREE.CylinderGeometry(0.017, 0.017, h, 8);
  const footGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.028, 8);
  const railX = new THREE.CylinderGeometry(0.015, 0.015, w - 0.08, 8);
  const railZ = new THREE.CylinderGeometry(0.015, 0.015, d - 0.08, 8);

  for (const lx of [x0, xMid, x1]) {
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
  // White tabletop + neatly arrayed blue/silver bolt & fastener sample trays
  whiteTrim.push({ geo: getRoundedBox(w, 0.032, d, 0.008, 1), pos: [cx, h, cz] });
  const trayCount = 7;
  const step = (w - 0.4) / trayCount;
  for (let i = 0; i < trayCount; i++) {
    const tx = cx - (w - 0.4) / 2 + step * (i + 0.5);
    royalBlue.push({ geo: getRoundedBox(step - 0.12, 0.035, d - 0.18, 0.006, 1), pos: [tx, h + 0.028, cz] });
    silverPipe.push(
      { geo: getRoundedBox(0.08, 0.028, 0.08, 0.004, 1), pos: [tx - 0.12, h + 0.052, cz - 0.08] },
      { geo: getRoundedBox(0.08, 0.028, 0.08, 0.004, 1), pos: [tx + 0.1, h + 0.052, cz + 0.08] }
    );
  }
}

function getProductKnowledgeGeos(): ProductKnowledgeGeos {
  if (cachedPkGeos) return cachedPkGeos;

  const yellowLines: GeometryPart[] = [];
  const royalBlue: GeometryPart[] = [];
  const silverPipe: GeometryPart[] = [];
  const whiteTrim: GeometryPart[] = [];
  const darkParts: GeometryPart[] = [];
  const darkWood: GeometryPart[] = [];
  const greenMat: GeometryPart[] = [];
  const clearGlass: GeometryPart[] = [];

  // 1. Yellow 5S Floor Border Lines framing the glossy cobalt-blue epoxy floor
  yellowLines.push(
    { geo: getRoundedBox(0.12, 0.022, PK_D, 0.005, 1), pos: [PK_MIN_X + 0.06, 0.013, PK_CZ] },
    { geo: getRoundedBox(PK_W - 0.85, 0.022, 0.1, 0.004, 1), pos: [7.62, 0.013, -22.26] },
    { geo: getRoundedBox(PK_W - 0.85, 0.022, 0.1, 0.004, 1), pos: [7.62, 0.013, -17.28] },
    { geo: getRoundedBox(0.1, 0.022, 5.08, 0.004, 1), pos: [13.05, 0.013, -19.77] }
  );

  // Dark-green protective showcase mat beneath the 3 dark-wood glass display cabinets along East wall
  greenMat.push(
    { geo: getRoundedBox(1.35, 0.02, 4.35, 0.006, 1), pos: [13.08, 0.016, -19.75] },
    // Small green protective pad under the motorcycle stand
    { geo: getRoundedBox(0.54, 0.018, 0.42, 0.005, 1), pos: [7.55, 0.015, -19.75] }
  );

  // 2. NORTH PARTITION WALL (Z = -22.66, extending flush to East outer wall X = 13.82)
  const pMinX = 2.38;
  const pMaxX = 13.82;
  const pW = pMaxX - pMinX; // 11.44 m
  const pCx = (pMinX + pMaxX) / 2; // 8.1
  const pZ = -22.66;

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

  // 3. LONG ALUMINUM-PIPE BOLT & FASTENER SAMPLE DISPLAY TABLES (North & South sides, Photo left & right!)
  pushFastenerTable(silverPipe, darkParts, whiteTrim, royalBlue, 9.05, -22.18, 7.0, 0.72);
  pushFastenerTable(silverPipe, darkParts, whiteTrim, royalBlue, 9.05, -17.18, 7.0, 0.72);

  // 4. 3 DARK-WOOD GLASS-FRONTED PRODUCT SHOWCASE CABINETS ALONG EAST OUTER WALL (X = 13.26)
  for (const cz of [-21.05, -19.75, -18.45]) {
    const cx = 13.26;
    // Lower solid espresso-wood storage base (Y: 0 .. 0.68)
    darkWood.push({ geo: getRoundedBox(0.64, 0.68, 0.92, 0.015, 2), pos: [cx, 0.34, cz] });
    // Upper showcase back, top, and side pillars framing the glass display window (Y: 0.68 .. 1.44)
    darkWood.push(
      { geo: getRoundedBox(0.08, 0.76, 0.92, 0.01, 1), pos: [cx + 0.28, 1.06, cz] },
      { geo: getRoundedBox(0.68, 0.07, 0.96, 0.012, 1), pos: [cx, 1.44, cz] },
      { geo: getRoundedBox(0.64, 0.76, 0.08, 0.01, 1), pos: [cx, 1.06, cz - 0.42] },
      { geo: getRoundedBox(0.64, 0.76, 0.08, 0.01, 1), pos: [cx, 1.06, cz + 0.42] }
    );
    // White interior back liner + blue velvet fastener display shelf + metallic sample parts inside cabinet
    whiteTrim.push({ geo: getRoundedBox(0.03, 0.66, 0.76, 0.005, 1), pos: [cx + 0.22, 1.06, cz] });
    royalBlue.push({ geo: getRoundedBox(0.46, 0.04, 0.74, 0.006, 1), pos: [cx - 0.02, 0.72, cz] });
    for (const dz of [-0.22, 0, 0.22]) {
      silverPipe.push({
        geo: new THREE.CylinderGeometry(0.024, 0.024, 0.14, 8),
        pos: [cx - 0.04, 0.81, cz + dz],
      });
    }
    // Clear glass front showcase pane & silver cabinet knob
    clearGlass.push({ geo: getRoundedBox(0.018, 0.68, 0.76, 0.003, 1), pos: [cx - 0.3, 1.06, cz] });
    silverPipe.push({ geo: getRoundedBox(0.03, 0.12, 0.03, 0.005, 1), pos: [cx - 0.33, 0.46, cz + 0.28] });
  }

  // White slanted tabletop fastener display frame resting atop the leftmost showcase cabinet (Z = -21.05)
  whiteTrim.push({
    geo: getRoundedBox(0.05, 0.42, 0.56, 0.01, 1),
    pos: [13.18, 1.66, -21.05],
    rot: [0, 0, 0.26],
  });
  darkParts.push({
    geo: getRoundedBox(0.055, 0.3, 0.44, 0.006, 1),
    pos: [13.16, 1.66, -21.05],
    rot: [0, 0, 0.26],
  });

  // 5. WALL-MOUNTED BLACK PRODUCT KNOWLEDGE TV MONITOR ON EAST WALL (X = 13.72, Y = 2.08, Z = -19.25)
  darkParts.push({ geo: getRoundedBox(0.07, 0.7, 1.18, 0.02, 2), pos: [13.72, 2.08, -19.25] });

  cachedPkGeos = {
    yellowLines: mergeTransformedGeometries(yellowLines),
    royalBlue: mergeTransformedGeometries(royalBlue),
    silverPipe: mergeTransformedGeometries(silverPipe),
    whiteTrim: mergeTransformedGeometries(whiteTrim),
    darkParts: mergeTransformedGeometries(darkParts),
    darkWood: mergeTransformedGeometries(darkWood),
    greenMat: mergeTransformedGeometries(greenMat),
    clearGlass: mergeTransformedGeometries(clearGlass),
  };

  return cachedPkGeos;
}

/**
 * PRODUCT KNOWLEDGE Zone immediately North of BASIC MENTALITY (same 6.0 m width, Z: -22.8 .. -16.8):
 * - Glossy cobalt-blue epoxy floor with yellow 5S border lines
 * - Hero centerpiece: Sporty Chameleon Purple-Teal Motorcycle ("SAGA HIKARI" plate, bright red-orange alloy wheels)
 * - 3 Espresso-Wood Glass Showcase Cabinets along East outer wall with bolt/fastener displays + wall TV monitor
 * - Technical 4W/2W Vehicle Application Chart, Engineering CAD Blueprint & hanging "PRODUCT KNOWLEDGE" sign
 * - North partition wall ("SAFETY RULE — STOP CALL WAIT (SCW)" + Product Knowledge charts) & dual Bolt Display Tables
 */
export const TrainingProductKnowledgeZone = memo(function TrainingProductKnowledgeZone() {
  const geos = useMemo(() => getProductKnowledgeGeos(), []);

  const tex = useMemo(
    () => ({
      scwPoster: getTcScwPosterTexture(),
      vehicleParts: getTcVehiclePartsPosterTexture(),
      blueprint: getTcEngineeringBlueprintTexture(),
      fastenerBoard: getTcFastenerBoardTexture(),
      signProductKnowledge: getTcBasicSkillSignTexture('PRODUCT', 'KNOWLEDGE'),
      hazardOutlet: getHazardStripeTexture(2),
    }),
    []
  );

  const mats = useMemo(
    () => ({
      blueEpoxyFloor: new THREE.MeshStandardMaterial({
        color: 0x1e6bb8,
        roughness: 0.66,
        metalness: 0.02,
        envMapIntensity: 0.32,
      }),
      royalBlue: new THREE.MeshPhysicalMaterial({
        color: 0x1d4ed8,
        roughness: 0.34,
        metalness: 0.08,
        clearcoat: 0.34,
      }),
      darkWood: new THREE.MeshPhysicalMaterial({
        color: 0x3b2316,
        roughness: 0.42,
        metalness: 0.06,
        clearcoat: 0.38,
      }),
      greenMat: new THREE.MeshStandardMaterial({
        color: 0x0f6b3e,
        roughness: 0.72,
        metalness: 0.02,
      }),
      clearGlass: new THREE.MeshPhysicalMaterial({
        color: 0xe0f2fe,
        roughness: 0.06,
        metalness: 0.08,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.26,
        depthWrite: false,
      }),
    }),
    []
  );

  return (
    <group name="training-product-knowledge-zone">
      {/* Glossy Cobalt-Blue Epoxy Floor Pad seamlessly continuing North from Basic Mentality */}
      <mesh position={[PK_CX, 0.012, PK_CZ]} material={mats.blueEpoxyFloor} receiveShadow>
        <boxGeometry args={[PK_W, 0.016, PK_D]} />
      </mesh>

      {/* Merged Structural, Cabinet & Table Geometries */}
      <mesh geometry={geos.yellowLines} material={MATS.safetyYellow} receiveShadow />
      <mesh geometry={geos.greenMat} material={mats.greenMat} receiveShadow />
      <mesh geometry={geos.royalBlue} material={mats.royalBlue} castShadow receiveShadow />
      <mesh geometry={geos.silverPipe} material={MATS.silverMetal} castShadow receiveShadow />
      <mesh geometry={geos.whiteTrim} material={MATS.panelWhite} castShadow receiveShadow />
      <mesh geometry={geos.darkParts} material={MATS.darkSteel} castShadow receiveShadow />
      <mesh geometry={geos.darkWood} material={mats.darkWood} castShadow receiveShadow />
      <mesh geometry={geos.clearGlass} material={mats.clearGlass} />

      {/* HERO CENTERPIECE: HIGH-DETAIL BLENDER 3D YAMAHA AEROX ALPHA CYBERCITY */}
      <group name="pk-display-motorcycle" position={[7.5, 0.021, -19.75]} rotation={[0, 0.26, 0]} scale={1.28}>
        <Suspense fallback={null}>
          <AeroxCyberCityDisplayModel />
        </Suspense>
      </group>

      {/* NORTH PARTITION WALL GRAPHICS (facing South +Z into Product Knowledge bay) */}
      {/* West Section: Green/Yellow/Red "SAFETY RULE — STOP CALL WAIT (SCW)" */}
      <mesh position={[3.82, 0.96, -22.612]}>
        <planeGeometry args={[2.76, 1.48]} />
        <meshStandardMaterial map={tex.scwPoster} roughness={0.34} />
      </mesh>
      {/* East Section: Royal-Blue "PRODUCT KNOWLEDGE" 4-Chart Board extending flush to East outer wall */}
      <mesh position={[9.52, 0.96, -22.612]}>
        <planeGeometry args={[8.42, 1.48]} />
        <meshStandardMaterial map={tex.fastenerBoard} roughness={0.34} />
      </mesh>

      {/* SOUTH SIDE GRAPHIC (North back face of WORK HABITS board extending flush to East outer wall) */}
      <mesh position={[9.52, 0.96, -16.668]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[8.42, 1.46]} />
        <meshStandardMaterial map={tex.fastenerBoard} roughness={0.34} />
      </mesh>

      {/* BACK EAST OUTER WALL GRAPHICS (facing West -X) */}
      {/* Left Poster: 4W & 2W Vehicle Fastener Application Diagram */}
      <mesh position={[13.73, 2.66, -21.05]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[1.24, 1.52]} />
        <meshStandardMaterial map={tex.vehicleParts} roughness={0.34} />
      </mesh>
      {/* Right Wide Poster: Green-Framed Engineering CAD Blueprint above TV */}
      <mesh position={[13.73, 2.9, -18.92]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[2.22, 1.18]} />
        <meshStandardMaterial map={tex.blueprint} roughness={0.32} />
      </mesh>
      {/* Small yellow-black hazard socket square right beside TV monitor */}
      <mesh position={[13.73, 1.94, -18.35]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[0.24, 0.24]} />
        <meshStandardMaterial map={tex.hazardOutlet} roughness={0.38} />
      </mesh>

      {/* Overhead Hanging Blue Signboard "PRODUCT KNOWLEDGE" (suspended cleanly from 4.62m plafon) */}
      <group position={[13.28, 3.92, -19.55]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh position={[-0.4, 0.46, 0]} material={MATS.silverMetal}>
          <cylinderGeometry args={[0.014, 0.014, 0.48, 6]} />
        </mesh>
        <mesh position={[0.4, 0.46, 0]} material={MATS.silverMetal}>
          <cylinderGeometry args={[0.014, 0.014, 0.48, 6]} />
        </mesh>
        <mesh material={mats.royalBlue} castShadow>
          <boxGeometry args={[1.18, 0.4, 0.05]} />
        </mesh>
        <mesh position={[0, 0, 0.028]}>
          <planeGeometry args={[1.12, 0.36]} />
          <meshStandardMaterial map={tex.signProductKnowledge} roughness={0.28} />
        </mesh>
      </group>
    </group>
  );
});
