import { memo, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { usePlantStore } from '../../../store/usePlantStore';
import { GeometryPart, mergeTransformedGeometries } from '../../../three/geometryUtils';
import { MATS, getRoundedBox } from '../../../three/materials';
import {
  getTcPlatingKaizenBoardTexture,
  getTcPlatingWallPosterTexture,
} from '../../../three/textures';

// Automated 6-Tank Surface Treatment / Plating / Washing Dip-Line Machine + Black Water Tank
// Compactly proportioned between Robot Cell (North) and Cyan EDM / Corner Machines (South) with generous aisle spacing
const MACH_X = 8.45;
const MACH_Z = 15.85; // 4.6 m long along Z (Z: 13.55 .. 18.15)
const MACH_L = 4.6;
const MACH_D = 1.38;

interface PlatingMachineGeos {
  bodyWhite: THREE.BufferGeometry;
  darkSteel: THREE.BufferGeometry;
  silverMetal: THREE.BufferGeometry;
  royalBlue: THREE.BufferGeometry;
  pvcWhite: THREE.BufferGeometry;
  redValves: THREE.BufferGeometry;
  greenCrate: THREE.BufferGeometry;
  amberFilter: THREE.BufferGeometry;
  jerrycanWhite: THREE.BufferGeometry;
  yellowWarning: THREE.BufferGeometry;
  tankLiquid: THREE.BufferGeometry;
}

let cachedPmGeos: PlatingMachineGeos | null = null;

function getPlatingMachineGeos(): PlatingMachineGeos {
  if (cachedPmGeos) return cachedPmGeos;

  const bodyWhite: GeometryPart[] = [];
  const darkSteel: GeometryPart[] = [];
  const silverMetal: GeometryPart[] = [];
  const royalBlue: GeometryPart[] = [];
  const pvcWhite: GeometryPart[] = [];
  const redValves: GeometryPart[] = [];
  const greenCrate: GeometryPart[] = [];
  const amberFilter: GeometryPart[] = [];
  const jerrycanWhite: GeometryPart[] = [];
  const yellowWarning: GeometryPart[] = [];
  const tankLiquid: GeometryPart[] = [];

  const zMin = MACH_Z - MACH_L / 2; // 15.8
  const zMax = MACH_Z + MACH_L / 2; // 22.6
  const xFront = MACH_X - MACH_D / 2; // 10.64 (facing West -X)

  // 1. MAIN 6-TANK WHITE POWDER-COATED MACHINE BODY
  // 6 angled tapered support feet lifting chassis cleanly off floor (y: 0 .. 0.18)
  for (let i = 0; i < 6; i++) {
    const fz = zMin + 0.34 + i * ((MACH_L - 0.68) / 5);
    bodyWhite.push({ geo: getRoundedBox(MACH_D - 0.04, 0.2, 0.42, 0.02, 1), pos: [MACH_X, 0.1, fz] });
  }
  // Lower enclosed base cabinet (y: 0.18 .. 1.06)
  bodyWhite.push({ geo: getRoundedBox(MACH_D, 0.9, MACH_L, 0.025, 2), pos: [MACH_X, 0.63, MACH_Z] });

  // 6 Front Bolted Inspection Doors with Vertical Dark Ventilation Louvers along West face (xFront)
  const doorCount = 6;
  const doorPitch = (MACH_L - 0.2) / doorCount;
  const doorW = doorPitch - 0.08;
  for (let i = 0; i < doorCount; i++) {
    const dz = zMin + 0.1 + doorPitch * (i + 0.5);
    bodyWhite.push({
      geo: getRoundedBox(0.042, 0.66, doorW, 0.01, 1),
      pos: [xFront - 0.02, 0.59, dz],
    });
    // Vertical ventilation louver slots proportionally spaced inside each door
    const louverCount = 7;
    const louverSpan = doorW * 0.68;
    for (let s = 0; s < louverCount; s++) {
      const sz = dz - louverSpan / 2 + (s / (louverCount - 1)) * louverSpan;
      darkSteel.push({ geo: getRoundedBox(0.016, 0.11, 0.016, 0.002, 1), pos: [xFront - 0.04, 0.4, sz] });
    }
    // Small bolt dots at door corners
    const bOff = doorW * 0.42;
    for (const [by, bzOff] of [
      [0.86, -bOff],
      [0.86, bOff],
      [0.32, -bOff],
      [0.32, bOff],
    ]) {
      silverMetal.push({ geo: getRoundedBox(0.018, 0.018, 0.018, 0.003, 1), pos: [xFront - 0.042, by, dz + bzOff] });
    }
  }

  // Upper Open 5-Bay Partitioned Tank Hood (y: 1.02 .. 1.56)
  bodyWhite.push(
    { geo: getRoundedBox(0.12, 0.56, MACH_L, 0.015, 1), pos: [MACH_X + MACH_D / 2 - 0.06, 1.31, MACH_Z] },
    { geo: getRoundedBox(0.12, 0.14, MACH_L - 0.44, 0.012, 1), pos: [xFront + 0.06, 1.52, MACH_Z - 0.22] },
    // Curved white fume-hood / dryer shroud at far South end bay
    { geo: getRoundedBox(1.02, 0.42, 0.54, 0.07, 2), pos: [MACH_X + 0.06, 1.24, zMax - 0.32] }
  );

  const bayCount = 5;
  const baySpan = (MACH_L - 0.62) / bayCount;
  for (let b = 0; b <= bayCount; b++) {
    const bz = zMin + 0.06 + b * baySpan;
    bodyWhite.push({ geo: getRoundedBox(MACH_D, 0.54, 0.085, 0.012, 1), pos: [MACH_X, 1.3, bz] });
  }
  // Inside each of the 5 open dip bays: interior viewing plate, dark liquid tank bath, and valve handles
  for (let b = 0; b < bayCount; b++) {
    const bz = zMin + 0.06 + baySpan * (b + 0.5);
    tankLiquid.push({ geo: getRoundedBox(0.96, 0.05, baySpan - 0.12, 0.008, 1), pos: [MACH_X, 1.08, bz] });
    silverMetal.push({ geo: getRoundedBox(0.036, 0.22, 0.24, 0.006, 1), pos: [MACH_X + 0.48, 1.32, bz] });
    redValves.push({ geo: getRoundedBox(0.1, 0.036, 0.045, 0.006, 1), pos: [xFront + 0.28, 1.12, bz + 0.18] });
  }

  // South End Exhaust Manifold Port & External White PVC Supply/Drain Plumbing with Red Ball Valves
  darkSteel.push({
    geo: new THREE.CylinderGeometry(0.2, 0.2, 0.08, 16),
    pos: [MACH_X + 0.06, 0.62, zMax + 0.02],
    rot: [Math.PI / 2, 0, 0],
  });
  pvcWhite.push(
    { geo: new THREE.CylinderGeometry(0.028, 0.028, 1.18, 10), pos: [MACH_X, 0.62, zMax + 0.12], rot: [0, 0, Math.PI / 2] },
    { geo: new THREE.CylinderGeometry(0.026, 0.026, 0.72, 10), pos: [xFront + 0.12, 0.39, zMax + 0.12] },
    { geo: new THREE.CylinderGeometry(0.026, 0.026, 0.58, 10), pos: [xFront + 0.36, 0.15, zMax + 0.12], rot: [0, 0, Math.PI / 2] }
  );
  redValves.push(
    { geo: getRoundedBox(0.1, 0.04, 0.04, 0.006, 1), pos: [xFront + 0.18, 0.62, zMax + 0.14] },
    { geo: getRoundedBox(0.1, 0.04, 0.04, 0.006, 1), pos: [MACH_X + 0.36, 0.62, zMax + 0.14] }
  );

  // Rear Linear Guide Rail along East top side of tanks (for animated hoist carriage)
  silverMetal.push({
    geo: getRoundedBox(0.07, 0.07, MACH_L - 0.5, 0.008, 1),
    pos: [MACH_X + 0.52, 1.62, MACH_Z - 0.08],
  });
  // Horizontal Cable Drag Chain Tray resting along back edge of tanks
  darkSteel.push({
    geo: getRoundedBox(0.14, 0.08, MACH_L - 1.0, 0.01, 1),
    pos: [MACH_X + 0.28, 1.62, MACH_Z - 0.2],
  });

  // 2. NORTH-WEST PEDESTAL HMI CONTROL PANEL & BLUE OVERHEAD CABLE-TRAY COLUMN
  pvcWhite.push(
    { geo: new THREE.CylinderGeometry(0.038, 0.038, 1.16, 10), pos: [xFront - 0.28, 0.58, zMin - 0.46] },
    { geo: new THREE.CylinderGeometry(0.032, 0.032, 0.48, 10), pos: [xFront - 0.28, 0.26, zMin - 0.22], rot: [Math.PI / 2, 0, 0] }
  );
  bodyWhite.push({ geo: getRoundedBox(0.22, 0.32, 0.46, 0.02, 2), pos: [xFront - 0.28, 1.24, zMin - 0.46] });
  yellowWarning.push({ geo: getRoundedBox(0.02, 0.1, 0.1, 0.004, 1), pos: [xFront - 0.395, 1.28, zMin - 0.46] });

  // Tall Royal-Blue Vertical Steel Post + Overhead Galvanized Cable Ladder running all the way to East outer wall
  const postX = xFront - 0.16;
  const traySpan = 13.82 - postX;
  const trayCx = (postX + 13.82) / 2;
  royalBlue.push(
    { geo: getRoundedBox(0.1, 3.75, 0.1, 0.015, 1), pos: [postX, 1.875, zMin - 0.1] },
    { geo: getRoundedBox(0.32, 0.04, 0.32, 0.008, 1), pos: [postX, 0.025, zMin - 0.1] }
  );
  silverMetal.push(
    { geo: getRoundedBox(traySpan, 0.06, 0.32, 0.008, 1), pos: [trayCx, 3.66, zMin - 0.1] },
    { geo: getRoundedBox(traySpan, 0.11, 0.03, 0.004, 1), pos: [trayCx, 3.7, zMin - 0.25] },
    { geo: getRoundedBox(traySpan, 0.11, 0.03, 0.004, 1), pos: [trayCx, 3.7, zMin + 0.05] }
  );

  // 3. BLACK RIBBED WATER STORAGE TANK ("TOREN HITAM") ON TALL BLACK STEEL STAND (X = 11.85, Z = 19.35)
  // Spaciously separated from Plating South end (Z = 18.15), Blue Partition (Z = 20.15) & Sorting Machine (Z = 21.44)!
  const tx = 11.85;
  const tz = 19.35;
  const stW = 1.28;
  const stH = 1.28;
  const legG = new THREE.BoxGeometry(0.05, stH, 0.05);
  const railX = new THREE.BoxGeometry(stW, 0.045, 0.045);
  const railZ = new THREE.BoxGeometry(0.045, 0.045, stW);
  const braceG = new THREE.BoxGeometry(0.032, 1.62, 0.032);
  for (const dx of [-stW / 2, stW / 2]) {
    for (const dz of [-stW / 2, stW / 2]) {
      darkSteel.push({ geo: legG, pos: [tx + dx, stH / 2, tz + dz] });
      darkSteel.push({ geo: new THREE.BoxGeometry(0.04, 0.3, 0.04), pos: [tx + dx, stH + 0.15, tz + dz] });
    }
  }
  for (const ry of [stH, stH + 0.28]) {
    darkSteel.push(
      { geo: railX, pos: [tx, ry, tz - stW / 2] },
      { geo: railX, pos: [tx, ry, tz + stW / 2] },
      { geo: railZ, pos: [tx - stW / 2, ry, tz] },
      { geo: railZ, pos: [tx + stW / 2, ry, tz] }
    );
  }
  darkSteel.push(
    { geo: braceG, pos: [tx - stW / 2, stH / 2, tz], rot: [0.76, 0, 0] },
    { geo: braceG, pos: [tx - stW / 2, stH / 2, tz], rot: [-0.76, 0, 0] },
    { geo: braceG, pos: [tx, stH / 2, tz - stW / 2], rot: [0, 0, 0.76] },
    { geo: braceG, pos: [tx, stH / 2, tz - stW / 2], rot: [0, 0, -0.76] }
  );

  // Compact Black Ribbed Cylindrical Water Storage Tank (y: 1.30 .. 2.86)
  darkSteel.push(
    { geo: new THREE.CylinderGeometry(0.58, 0.6, 1.44, 20), pos: [tx, 2.02, tz] },
    { geo: new THREE.CylinderGeometry(0.4, 0.58, 0.12, 20), pos: [tx, 2.78, tz] },
    { geo: new THREE.CylinderGeometry(0.22, 0.24, 0.1, 14), pos: [tx, 2.88, tz] }
  );
  for (let r = 0; r < 7; r++) {
    darkSteel.push({
      geo: new THREE.TorusGeometry(0.595, 0.02, 8, 20),
      pos: [tx, 1.44 + r * 0.18, tz],
      rot: [Math.PI / 2, 0, 0],
    });
  }

  // White PVC Water Supply Pipe connecting Black Tank Outlet -> Plating Machine South Manifold
  pvcWhite.push(
    { geo: new THREE.CylinderGeometry(0.028, 0.028, 0.58, 10), pos: [tx - 0.5, 1.0, tz - 0.22] },
    { geo: new THREE.CylinderGeometry(0.028, 0.028, 0.92, 10), pos: [tx - 0.5, 0.72, zMax + 0.56], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.028, 0.028, 2.32, 10), pos: [10.18, 0.66, zMax + 0.14], rot: [0, 0, Math.PI / 2] }
  );
  redValves.push({ geo: getRoundedBox(0.085, 0.036, 0.036, 0.005, 1), pos: [tx - 0.5, 1.24, tz - 0.22] });

  // 2 Translucent White Industrial Chemical Jerrycans + 1 Small Green Parts Crate in generous South service bay
  jerrycanWhite.push(
    { geo: getRoundedBox(0.3, 0.42, 0.2, 0.03, 2), pos: [10.45, 0.21, 19.35] },
    { geo: getRoundedBox(0.3, 0.42, 0.2, 0.03, 2), pos: [10.45, 0.21, 19.6] },
    { geo: getRoundedBox(0.3, 0.42, 0.2, 0.03, 2), pos: [11.85, 0.21, 19.35] }
  );
  greenCrate.push({ geo: getRoundedBox(0.44, 0.22, 0.32, 0.015, 2), pos: [MACH_X + 0.45, 0.11, 18.62] });

  // Low Royal-Blue Partition Barrier with White Top Trim extending continuously from front (X = 6.90)
  // past the Black Water Tank all the way to the East outer wall (X = 13.82), matching Photos 1 & 2!
  royalBlue.push({ geo: getRoundedBox(6.92, 1.12, 0.08, 0.015, 2), pos: [10.36, 0.62, 20.15] });
  bodyWhite.push(
    { geo: getRoundedBox(6.96, 0.06, 0.1, 0.008, 1), pos: [10.36, 1.19, 20.15] },
    { geo: getRoundedBox(0.06, 1.16, 0.1, 0.006, 1), pos: [6.91, 0.62, 20.15] }
  );
  for (const px of [6.96, 10.36, 13.68]) {
    silverMetal.push({ geo: new THREE.CylinderGeometry(0.018, 0.018, 0.1, 8), pos: [px, 0.05, 20.15] });
  }

  // 3B. LONG HINGED TWIN-WING ROYAL-BLUE KAIZEN & ACTIVITY DISPLAY BOARD ALONG CENTER AISLE YELLOW LINE (Photo!)
  // Stands cleanly right behind the yellow walkway edge (X = 2.42, Z: 12.6 .. 18.8, H = 1.38 m lifted 0.15 m on pipe feet)
  const kbX = 2.42;
  const kbZ1 = 14.12; // North wing center (Z: 12.60 .. 15.64)
  const kbZ2 = 17.24; // South wing center (Z: 15.72 .. 18.76)
  const kbW = 3.04;
  const kbH = 1.38;
  const kbY = 0.15 + kbH / 2; // 0.84 (top at Y = 1.53 m so blue post, drag chain & wall filter peek above!)
  royalBlue.push(
    { geo: getRoundedBox(0.065, kbH, kbW, 0.01, 1), pos: [kbX, kbY, kbZ1] },
    { geo: getRoundedBox(0.065, kbH, kbW, 0.01, 1), pos: [kbX, kbY, kbZ2] }
  );
  // Center vertical hinge post joining the two wings
  darkSteel.push({ geo: getRoundedBox(0.055, kbH + 0.02, 0.055, 0.006, 1), pos: [kbX, kbY, 15.68] });
  // 3 pairs of sleek splayed tubular silver-aluminum stand feet (North end, Center hinge, South end)
  for (const fz of [12.68, 15.68, 18.68]) {
    silverMetal.push(
      { geo: new THREE.CylinderGeometry(0.016, 0.016, 0.16, 8), pos: [kbX, 0.09, fz] },
      { geo: getRoundedBox(0.38, 0.028, 0.036, 0.006, 1), pos: [kbX, 0.11, fz] },
      { geo: new THREE.CylinderGeometry(0.015, 0.015, 0.11, 8), pos: [kbX - 0.18, 0.058, fz] },
      { geo: new THREE.CylinderGeometry(0.015, 0.015, 0.11, 8), pos: [kbX + 0.18, 0.058, fz] }
    );
    darkSteel.push(
      { geo: new THREE.CylinderGeometry(0.022, 0.022, 0.022, 8), pos: [kbX - 0.18, 0.012, fz] },
      { geo: new THREE.CylinderGeometry(0.022, 0.022, 0.022, 8), pos: [kbX + 0.18, 0.012, fz] }
    );
  }

  // 4. EAST OUTER WALL 3-STAGE WATER FILTER UNIT (Z = 17.65)
  const fx = 13.66;
  const fz = 17.65;
  silverMetal.push({ geo: getRoundedBox(0.18, 0.82, 0.72, 0.015, 1), pos: [fx + 0.04, 1.88, fz] });
  bodyWhite.push(
    { geo: getRoundedBox(0.18, 0.12, 0.64, 0.01, 1), pos: [fx - 0.04, 2.2, fz] },
    { geo: getRoundedBox(0.18, 0.08, 0.64, 0.01, 1), pos: [fx - 0.04, 1.52, fz] }
  );
  royalBlue.push(
    { geo: new THREE.CylinderGeometry(0.075, 0.072, 0.56, 14), pos: [fx - 0.05, 1.86, fz - 0.2] },
    { geo: new THREE.CylinderGeometry(0.075, 0.072, 0.56, 14), pos: [fx - 0.05, 1.86, fz] }
  );
  amberFilter.push({
    geo: new THREE.CylinderGeometry(0.075, 0.072, 0.56, 14),
    pos: [fx - 0.05, 1.86, fz + 0.2],
  });

  cachedPmGeos = {
    bodyWhite: mergeTransformedGeometries(bodyWhite),
    darkSteel: mergeTransformedGeometries(darkSteel),
    silverMetal: mergeTransformedGeometries(silverMetal),
    royalBlue: mergeTransformedGeometries(royalBlue),
    pvcWhite: mergeTransformedGeometries(pvcWhite),
    redValves: mergeTransformedGeometries(redValves),
    greenCrate: mergeTransformedGeometries(greenCrate),
    amberFilter: mergeTransformedGeometries(amberFilter),
    jerrycanWhite: mergeTransformedGeometries(jerrycanWhite),
    yellowWarning: mergeTransformedGeometries(yellowWarning),
    tankLiquid: mergeTransformedGeometries(tankLiquid),
  };

  return cachedPmGeos;
}

/**
 * Automated 6-Tank Surface Treatment / Plating / Washing Dip-Line Machine + Companion Equipment
 * in the South-East corner of Ruang Training Mesin (matching uploaded factory photo):
 * - 6-bay white powder-coated tank line with louvered inspection doors & open viewing bays
 * - Gently animated overhead linear hoist gantry with twin black servo motors & black/orange drag chain
 * - North-West pedestal HMI control box & tall blue vertical post carrying overhead galvanized cable tray
 * - Wall-mounted 3-stage blue/amber cartridge water filter & 3-panel safety/ergonomics chart on East wall
 * - South-East tall black steel stand holding ribbed black water storage tank ("toren hitam") plumbed via PVC
 *   with red valves, translucent white chemical jerrycans, green crate, and low blue side barrier
 */
export const TrainingPlatingMachine = memo(function TrainingPlatingMachine() {
  const geos = useMemo(() => getPlatingMachineGeos(), []);
  const wallPosterTex = useMemo(() => getTcPlatingWallPosterTexture(), []);
  const kaizenLeftTex = useMemo(() => getTcPlatingKaizenBoardTexture('left'), []);
  const kaizenRightTex = useMemo(() => getTcPlatingKaizenBoardTexture('right'), []);

  const hoistGroupRef = useRef<THREE.Group>(null);
  const dipArmRef = useRef<THREE.Group>(null);
  const phaseRef = useRef(0);

  const mats = useMemo(
    () => ({
      bodyWhite: new THREE.MeshPhysicalMaterial({
        color: 0xe8edf4,
        roughness: 0.34,
        metalness: 0.12,
        clearcoat: 0.38,
      }),
      royalBlue: new THREE.MeshPhysicalMaterial({
        color: 0x1d4ed8,
        roughness: 0.34,
        metalness: 0.12,
        clearcoat: 0.36,
      }),
      pvcWhite: new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        roughness: 0.42,
        metalness: 0.04,
      }),
      greenCrate: new THREE.MeshStandardMaterial({
        color: 0x15803d,
        roughness: 0.48,
      }),
      amberFilter: new THREE.MeshPhysicalMaterial({
        color: 0x92623a,
        roughness: 0.25,
        metalness: 0.08,
        clearcoat: 0.65,
      }),
      jerrycan: new THREE.MeshPhysicalMaterial({
        color: 0xe2e8f0,
        roughness: 0.32,
        metalness: 0.02,
        transparent: true,
        opacity: 0.84,
      }),
      tankLiquid: new THREE.MeshPhysicalMaterial({
        color: 0x1e3a5f,
        roughness: 0.12,
        metalness: 0.1,
        clearcoat: 0.9,
      }),
      dragChainOrange: new THREE.MeshStandardMaterial({
        color: 0xea580c,
        roughness: 0.48,
      }),
    }),
    []
  );

  // Subtle realistic automated dip-hoist cycle gliding between the 5 treatment bays
  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    if (!usePlantStore.getState().isPaused) {
      phaseRef.current = (phaseRef.current + dt * 0.18) % 1;
    }
    const p = phaseRef.current;
    // Smooth back-and-forth Z traversal across compact 5 bays (Z: 14.0 .. 17.2)
    const travel = 0.5 - 0.5 * Math.cos(p * Math.PI * 2);
    if (hoistGroupRef.current) {
      hoistGroupRef.current.position.z = 14.05 + travel * 3.15;
    }
    // Gentle dip oscillation at bay positions
    if (dipArmRef.current) {
      const dip = Math.max(0, Math.sin(p * Math.PI * 10)) * 0.28;
      dipArmRef.current.position.y = -dip;
    }
  });

  return (
    <group name="training-plating-machine">
      {/* Merged Machine Body, Tank Stand, Plumbing, Filter & Accessories */}
      <mesh geometry={geos.bodyWhite} material={mats.bodyWhite} castShadow receiveShadow />
      <mesh geometry={geos.darkSteel} material={MATS.darkSteel} castShadow receiveShadow />
      <mesh geometry={geos.silverMetal} material={MATS.silverMetal} castShadow receiveShadow />
      <mesh geometry={geos.royalBlue} material={mats.royalBlue} castShadow receiveShadow />
      <mesh geometry={geos.pvcWhite} material={mats.pvcWhite} castShadow />
      <mesh geometry={geos.redValves} material={MATS.accentRed} />
      <mesh geometry={geos.greenCrate} material={mats.greenCrate} castShadow />
      <mesh geometry={geos.amberFilter} material={mats.amberFilter} castShadow />
      <mesh geometry={geos.jerrycanWhite} material={mats.jerrycan} castShadow />
      <mesh geometry={geos.yellowWarning} material={MATS.safetyYellow} />
      <mesh geometry={geos.tankLiquid} material={mats.tankLiquid} />

      {/* ANIMATED OVERHEAD LINEAR GANTRY HOIST CARRIAGE + BLACK/ORANGE CABLE DRAG CHAIN */}
      <group ref={hoistGroupRef} position={[MACH_X + 0.18, 1.62, 14.05]} scale={0.86}>
        {/* Main White Slotted Vertical Hoist Carriage Plate + Twin Black Servo Motors */}
        <mesh position={[0.22, 0.34, 0]} material={mats.bodyWhite} castShadow>
          <boxGeometry args={[0.16, 0.66, 1.08]} />
        </mesh>
        {/* Dark vertical guide slots on white carriage face */}
        {[-0.34, -0.14, 0.06, 0.26, 0.42].map((sz, i) => (
          <mesh key={`slot-${i}`} position={[0.135, 0.34, sz]} material={MATS.darkSteel}>
            <boxGeometry args={[0.02, 0.44, 0.045]} />
          </mesh>
        ))}
        {/* Twin Black Servo Drive Motors mounted on top of carriage */}
        <mesh position={[0.24, 0.82, -0.36]} material={MATS.darkSteel} castShadow>
          <boxGeometry args={[0.18, 0.32, 0.18]} />
        </mesh>
        <mesh position={[0.24, 0.78, 0.36]} material={MATS.darkSteel} castShadow>
          <boxGeometry args={[0.16, 0.26, 0.16]} />
        </mesh>

        {/* Tall Vertical U-Loop Black-and-Orange Articulated Cable Drag Chain rising above carriage */}
        <mesh position={[0.06, 0.68, -0.02]} material={MATS.darkSteel} castShadow>
          <boxGeometry args={[0.09, 1.24, 0.14]} />
        </mesh>
        <mesh position={[0.06, 0.68, 0.18]} material={MATS.darkSteel} castShadow>
          <boxGeometry args={[0.09, 1.24, 0.12]} />
        </mesh>
        <mesh position={[0.06, 1.32, 0.08]} rotation={[0, Math.PI / 2, 0]} material={MATS.darkSteel} castShadow>
          <torusGeometry args={[0.11, 0.055, 8, 14, Math.PI]} />
        </mesh>
        {/* Signature Orange Drag-Chain Crossbars / Flexible Hose Accents */}
        {[0.24, 0.44, 0.64, 0.84, 1.04, 1.22].map((cy, i) => (
          <mesh key={`chain-o-${i}`} position={[0.01, cy, -0.02]} material={mats.dragChainOrange}>
            <boxGeometry args={[0.02, 0.04, 0.1]} />
          </mesh>
        ))}

        {/* Vertically Dipping Horizontal Basket Arm + Sweeping Curved Hose */}
        <group ref={dipArmRef}>
          <mesh position={[-0.24, 0.18, 0]} material={MATS.darkSteel} castShadow>
            <boxGeometry args={[0.78, 0.08, 0.14]} />
          </mesh>
          <mesh position={[-0.52, -0.08, 0]} material={MATS.silverMetal} castShadow>
            <cylinderGeometry args={[0.032, 0.032, 0.48, 10]} />
          </mesh>
          <mesh position={[-0.18, 0.26, -0.22]} rotation={[0.45, 0, -0.45]} material={MATS.darkSteel}>
            <cylinderGeometry args={[0.036, 0.036, 0.68, 10]} />
          </mesh>
        </group>
      </group>

      {/* 3-Panel Framed Safety / Ergonomics / Chemical Wall Chart on East Outer Wall (facing West -X) */}
      <group position={[13.74, 2.48, 15.6]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh material={MATS.silverMetal} castShadow>
          <boxGeometry args={[1.92, 1.12, 0.035]} />
        </mesh>
        <mesh position={[0, 0, 0.022]}>
          <planeGeometry args={[1.86, 1.06]} />
          <meshStandardMaterial map={wallPosterTex} roughness={0.34} />
        </mesh>
      </group>

      {/* FRONT TWIN-WING ROYAL-BLUE KAIZEN & ACTIVITY PHOTO GALLERY GRAPHICS (facing West -X toward Center Aisle) */}
      <mesh position={[2.382, 0.84, 14.12]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[2.98, 1.34]} />
        <meshStandardMaterial map={kaizenLeftTex} roughness={0.34} />
      </mesh>
      <mesh position={[2.382, 0.84, 17.24]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[2.98, 1.34]} />
        <meshStandardMaterial map={kaizenRightTex} roughness={0.34} />
      </mesh>
    </group>
  );
});
