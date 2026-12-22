import { memo, useMemo } from 'react';
import * as THREE from 'three';
import { TRAINING_CENTER } from '../../../constants/trainingCenterConfig';
import { GeometryPart, mergeTransformedGeometries } from '../../../three/geometryUtils';
import { MATS, getRoundedBox } from '../../../three/materials';
import {
  getTcMdpPanelTexture,
  getTcPostKanbanBoardTexture,
  getTcSmallLabelTexture,
  getTcWarehouseToolBoardTexture,
  getTcWireStandardChartTexture,
} from '../../../three/textures';

// Simulator Warehouse Wire & Tool Zone across the center aisle near the South Exit Door
// Occupies the South-East corner of the Left Wing of Ruang Training Mesin (X: -10.25 .. -2.1, Z: 19.3 .. 25.85)
const WH_WEST_WALL_X = -10.25;

interface WarehouseSimGeos {
  silverPipe: THREE.BufferGeometry;
  royalBlue: THREE.BufferGeometry;
  darkSteel: THREE.BufferGeometry;
  blackMat: THREE.BufferGeometry;
  greenTape: THREE.BufferGeometry;
  whiteCoils: THREE.BufferGeometry;
  redCrates: THREE.BufferGeometry;
  orangeTruck: THREE.BufferGeometry;
  yellowTags: THREE.BufferGeometry;
  panelGrey: THREE.BufferGeometry;
  wallWhite: THREE.BufferGeometry;
}

let cachedWhGeos: WarehouseSimGeos | null = null;

function pushGreenFloorBox(
  greenTape: GeometryPart[],
  cx: number,
  cz: number,
  w: number,
  d: number,
  t = 0.085
) {
  greenTape.push(
    { geo: getRoundedBox(w + t, 0.016, t, 0.003, 1), pos: [cx, 0.012, cz - d / 2] },
    { geo: getRoundedBox(w + t, 0.016, t, 0.003, 1), pos: [cx, 0.012, cz + d / 2] },
    { geo: getRoundedBox(t, 0.016, d, 0.003, 1), pos: [cx - w / 2, 0.012, cz] },
    { geo: getRoundedBox(t, 0.016, d, 0.003, 1), pos: [cx + w / 2, 0.012, cz] }
  );
}

function getWarehouseSimGeos(): WarehouseSimGeos {
  if (cachedWhGeos) return cachedWhGeos;

  const silverPipe: GeometryPart[] = [];
  const royalBlue: GeometryPart[] = [];
  const darkSteel: GeometryPart[] = [];
  const blackMat: GeometryPart[] = [];
  const greenTape: GeometryPart[] = [];
  const whiteCoils: GeometryPart[] = [];
  const redCrates: GeometryPart[] = [];
  const orangeTruck: GeometryPart[] = [];
  const yellowTags: GeometryPart[] = [];
  const panelGrey: GeometryPart[] = [];
  const wallWhite: GeometryPart[] = [];

  // 1. WEST CORNER PARTITION WALL (X = -10.25, Z: 19.3 .. 25.9) framing the Warehouse Simulator alcove like Photo!
  const partH = TRAINING_CENTER.wallH;
  wallWhite.push({ geo: getRoundedBox(0.22, partH, 6.6, 0.01, 1), pos: [WH_WEST_WALL_X, partH / 2, 22.6] });

  // 2. SOUTH WALL ELECTRICAL PANEL "MDP 2-2 P3" + CONCRETE PILASTER + VERTICAL CONDUIT (X = -2.85, Z = 25.8)
  wallWhite.push({ geo: getRoundedBox(0.62, 1.85, 0.34, 0.015, 1), pos: [-2.85, 0.92, 25.72] });
  panelGrey.push({ geo: getRoundedBox(0.92, 1.18, 0.34, 0.02, 2), pos: [-2.85, 2.38, 25.68] });
  darkSteel.push(
    { geo: new THREE.CylinderGeometry(0.055, 0.055, 4.4, 10), pos: [-2.85, 5.15, 25.75] },
    { geo: new THREE.CylinderGeometry(0.035, 0.035, 4.4, 8), pos: [-2.72, 5.15, 25.75] }
  );

  // 3. "POST KANBAN" + "SIMULATOR WAREHOUSE WIRE" BOARD & PIPE WORKBENCH ALONG SOUTH WALL (X: -4.2 .. -7.9, Z = 25.25)
  const kbCx = -5.95;
  const kbZ = 25.32;
  royalBlue.push({ geo: getRoundedBox(3.48, 1.48, 0.06, 0.012, 1), pos: [kbCx, 1.24, kbZ] });
  // Silver pipe legs & feet holding the Kanban & Warehouse Wire board
  for (const lx of [-7.68, -5.75, -4.22]) {
    silverPipe.push(
      { geo: new THREE.CylinderGeometry(0.018, 0.018, 1.98, 8), pos: [lx, 0.99, kbZ] },
      { geo: new THREE.CylinderGeometry(0.018, 0.018, 0.56, 8), pos: [lx, 0.055, kbZ], rot: [Math.PI / 2, 0, 0] }
    );
    darkSteel.push(
      { geo: new THREE.CylinderGeometry(0.025, 0.025, 0.026, 8), pos: [lx, 0.018, kbZ - 0.26] },
      { geo: new THREE.CylinderGeometry(0.025, 0.025, 0.026, 8), pos: [lx, 0.018, kbZ + 0.26] }
    );
  }
  silverPipe.push({ geo: new THREE.CylinderGeometry(0.018, 0.018, 3.52, 8), pos: [kbCx, 1.98, kbZ], rot: [0, 0, Math.PI / 2] });

  // 3 Raised 3D Kanban Chute Rails protruding from front of POST KANBAN board
  royalBlue.push(
    { geo: getRoundedBox(1.85, 0.14, 0.14, 0.01, 1), pos: [-5.1, 1.56, kbZ - 0.08] },
    { geo: getRoundedBox(1.85, 0.14, 0.14, 0.01, 1), pos: [-5.1, 1.22, kbZ - 0.08] },
    { geo: getRoundedBox(1.88, 0.14, 0.14, 0.01, 1), pos: [-5.1, 0.78, kbZ - 0.08], rot: [0, 0, 0.2] }
  );

  // Compact Silver-Pipe Wire Staging Table directly in front of Simulator Warehouse Wire right half (X = -7.05, Z = 24.68)
  const wtX = -7.05;
  const wtZ = 24.68;
  const wtW = 1.42;
  const wtD = 0.76;
  const wtH = 0.84;
  for (const dx of [-wtW / 2 + 0.04, wtW / 2 - 0.04]) {
    for (const dz of [-wtD / 2 + 0.04, wtD / 2 - 0.04]) {
      silverPipe.push({ geo: new THREE.CylinderGeometry(0.016, 0.016, wtH, 8), pos: [wtX + dx, wtH / 2, wtZ + dz] });
      darkSteel.push({ geo: new THREE.CylinderGeometry(0.024, 0.024, 0.024, 8), pos: [wtX + dx, 0.016, wtZ + dz] });
    }
  }
  for (const ry of [0.22, wtH - 0.04]) {
    silverPipe.push(
      { geo: new THREE.CylinderGeometry(0.015, 0.015, wtW, 8), pos: [wtX, ry, wtZ - wtD / 2 + 0.04], rot: [0, 0, Math.PI / 2] },
      { geo: new THREE.CylinderGeometry(0.015, 0.015, wtW, 8), pos: [wtX, ry, wtZ + wtD / 2 - 0.04], rot: [0, 0, Math.PI / 2] },
      { geo: new THREE.CylinderGeometry(0.015, 0.015, wtD, 8), pos: [wtX - wtW / 2 + 0.04, ry, wtZ], rot: [Math.PI / 2, 0, 0] },
      { geo: new THREE.CylinderGeometry(0.015, 0.015, wtD, 8), pos: [wtX + wtW / 2 - 0.04, ry, wtZ], rot: [Math.PI / 2, 0, 0] }
    );
  }
  panelGrey.push({ geo: getRoundedBox(wtW - 0.04, 0.03, wtD - 0.04, 0.006, 1), pos: [wtX, wtH, wtZ] });

  // 4. DARK-GREEN 5S FLOOR STAGING BOXES + ADORABLE MINIATURE ORANGE DELIVERY TRUCK (Photo bottom-left!)
  pushGreenFloorBox(greenTape, -3.75, 23.95, 1.65, 1.25); // AREA PARKIR TRUCK
  pushGreenFloorBox(greenTape, -3.75, 22.35, 1.65, 1.35); // AREA INCOMING WIRE
  pushGreenFloorBox(greenTape, -3.75, 20.75, 1.65, 1.25); // AREA WIRE NG
  pushGreenFloorBox(greenTape, -6.75, 21.85, 3.35, 2.25); // FIFO WIRE RACK OUTER ZONE

  // Miniature Orange-and-Black Delivery Truck Model parked inside "AREA PARKIR TRUCK" (X = -3.85, Z = 23.95)
  const trX = -3.85;
  const trZ = 23.95;
  orangeTruck.push(
    // Cab front + side cargo box panels
    { geo: getRoundedBox(0.32, 0.24, 0.28, 0.025, 2), pos: [trX + 0.34, 0.19, trZ] },
    { geo: getRoundedBox(0.62, 0.16, 0.28, 0.012, 1), pos: [trX - 0.14, 0.16, trZ] }
  );
  darkSteel.push(
    // Dark truck bed interior + chassis + 4 miniature wheels
    { geo: getRoundedBox(0.56, 0.14, 0.22, 0.008, 1), pos: [trX - 0.14, 0.19, trZ] },
    { geo: getRoundedBox(0.92, 0.045, 0.26, 0.008, 1), pos: [trX + 0.02, 0.06, trZ] },
    { geo: new THREE.CylinderGeometry(0.055, 0.055, 0.04, 12), pos: [trX + 0.32, 0.055, trZ - 0.14], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.055, 0.055, 0.04, 12), pos: [trX + 0.32, 0.055, trZ + 0.14], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.055, 0.055, 0.04, 12), pos: [trX - 0.28, 0.055, trZ - 0.14], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.055, 0.055, 0.04, 12), pos: [trX - 0.28, 0.055, trZ + 0.14], rot: [Math.PI / 2, 0, 0] }
  );
  whiteCoils.push({ geo: getRoundedBox(0.03, 0.12, 0.22, 0.005, 1), pos: [trX + 0.49, 0.22, trZ] });

  // 5. CENTERPIECE: "IN FIFO WIRE -> OUT FIFO WIRE" MINIATURE WIRE-COIL FIFO RACK SIMULATOR (X = -6.75, Z = 21.85)
  const fx = -6.75;
  const fz = 21.85;
  const fw = 2.95; // along X (4 lanes across X)
  const fd = 1.85; // along Z (IN at South +Z, OUT at North -Z)
  const fh = 0.78;
  // Dark black rubber mat underneath FIFO wire coils
  blackMat.push({ geo: getRoundedBox(fw - 0.14, 0.024, fd - 0.16, 0.006, 1), pos: [fx, 0.018, fz] });

  // Silver Aluminum-Pipe Guardrail Cage framing 4 parallel FIFO wire-coil channels
  const xPosts = [fx - fw / 2, fx - fw / 6, fx + fw / 6, fx + fw / 2];
  const zPosts = [fz - fd / 2, fz, fz + fd / 2];
  for (const px of xPosts) {
    for (const pz of zPosts) {
      if (pz === fz && px !== fx - fw / 2 && px !== fx + fw / 2) continue;
      silverPipe.push({ geo: new THREE.CylinderGeometry(0.017, 0.017, fh, 8), pos: [px, fh / 2, pz] });
      darkSteel.push({ geo: new THREE.CylinderGeometry(0.024, 0.024, 0.024, 8), pos: [px, 0.016, pz] });
    }
    // Overhead longitudinal guide bar for each lane
    silverPipe.push({ geo: new THREE.CylinderGeometry(0.015, 0.015, fd, 8), pos: [px, fh - 0.04, fz], rot: [Math.PI / 2, 0, 0] });
  }
  for (const ry of [0.22, fh - 0.04]) {
    silverPipe.push(
      { geo: new THREE.CylinderGeometry(0.016, 0.016, fw, 8), pos: [fx, ry, fz - fd / 2], rot: [0, 0, Math.PI / 2] },
      { geo: new THREE.CylinderGeometry(0.016, 0.016, fw, 8), pos: [fx, ry, fz + fd / 2], rot: [0, 0, Math.PI / 2] }
    );
  }
  silverPipe.push(
    { geo: new THREE.CylinderGeometry(0.016, 0.016, fd, 8), pos: [fx - fw / 2, 0.22, fz], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.016, 0.016, fd, 8), pos: [fx + fw / 2, 0.22, fz], rot: [Math.PI / 2, 0, 0] }
  );

  // 8 Miniature White-Wrapped Wire Rod Coils resting neatly on the black mat + vertical grade marker plaques
  const laneXs = [fx - 1.05, fx - 0.35, fx + 0.35, fx + 1.05];
  const coilZs = [fz - 0.44, fz + 0.44];
  laneXs.forEach((lx, li) => {
    coilZs.forEach((cz, ci) => {
      whiteCoils.push({
        geo: new THREE.TorusGeometry(0.22, 0.072, 10, 18),
        pos: [lx, 0.1, cz],
        rot: [Math.PI / 2, 0, 0],
      });
      // Vertical hanging label plate perched on top of each lane coil
      const tagTarget = (li + ci) % 2 === 0 ? yellowTags : royalBlue;
      tagTarget.push({ geo: getRoundedBox(0.18, 0.26, 0.025, 0.005, 1), pos: [lx, 0.64, cz] });
    });
    // Side royal-blue grade boards mounted on North (OUT) end face of FIFO rack (Photo right!)
    royalBlue.push({ geo: getRoundedBox(0.46, 0.38, 0.03, 0.006, 1), pos: [lx, 0.46, fz - fd / 2 - 0.02] });
  });

  // 6. WEST CORNER WALL: 2 TALL BLACK SLOTTED-ANGLE PARTS RACKS WITH BLUE BINS (X = -9.78, Z = 24.75 & 23.68)
  for (const rz of [24.75, 23.68]) {
    const rx = -9.78;
    const rw = 0.56;
    const rd = 0.98;
    const rh = 1.98;
    // 4 black corner posts
    for (const dx of [-rw / 2, rw / 2]) {
      for (const dz of [-rd / 2, rd / 2]) {
        darkSteel.push({ geo: getRoundedBox(0.04, rh, 0.04, 0.004, 1), pos: [rx + dx, rh / 2, rz + dz] });
      }
    }
    // 5 shelf decks + neat rows of royal-blue small parts organizer bins
    for (let s = 0; s < 5; s++) {
      const sy = 0.14 + s * 0.44;
      darkSteel.push({ geo: getRoundedBox(rw, 0.03, rd, 0.004, 1), pos: [rx, sy, rz] });
      if (s < 4) {
        for (let b = 0; b < 3; b++) {
          royalBlue.push({
            geo: getRoundedBox(0.42, 0.16, 0.25, 0.01, 1),
            pos: [rx + 0.02, sy + 0.1, rz - 0.3 + b * 0.3],
          });
        }
      }
    }
  }

  // 7. WEST CORNER WALL: 2 "SIMULATOR WAREHOUSE TOOL" PIPE WORKSTATIONS WITH TALL BLUE BOARDS (Z = 22.05 & 20.55)
  for (const [idx, sz] of [
    [0, 22.05],
    [1, 20.55],
  ] as const) {
    const sx = -9.62;
    const sw = 0.68;
    const sd = 1.04;
    const sh = 0.88;
    for (const dx of [-sw / 2 + 0.04, sw / 2 - 0.04]) {
      for (const dz of [-sd / 2 + 0.04, sd / 2 - 0.04]) {
        silverPipe.push({ geo: new THREE.CylinderGeometry(0.016, 0.016, sh, 8), pos: [sx + dx, sh / 2, sz + dz] });
        darkSteel.push({ geo: new THREE.CylinderGeometry(0.024, 0.024, 0.024, 8), pos: [sx + dx, 0.016, sz + dz] });
      }
    }
    for (const ry of [0.22, sh - 0.04]) {
      silverPipe.push(
        { geo: new THREE.CylinderGeometry(0.015, 0.015, sw, 8), pos: [sx, ry, sz - sd / 2 + 0.04], rot: [0, 0, Math.PI / 2] },
        { geo: new THREE.CylinderGeometry(0.015, 0.015, sw, 8), pos: [sx, ry, sz + sd / 2 - 0.04], rot: [0, 0, Math.PI / 2] },
        { geo: new THREE.CylinderGeometry(0.015, 0.015, sd, 8), pos: [sx - sw / 2 + 0.04, ry, sz], rot: [Math.PI / 2, 0, 0] },
        { geo: new THREE.CylinderGeometry(0.015, 0.015, sd, 8), pos: [sx + sw / 2 - 0.04, ry, sz], rot: [Math.PI / 2, 0, 0] }
      );
    }
    panelGrey.push({ geo: getRoundedBox(sw - 0.04, 0.03, sd - 0.04, 0.006, 1), pos: [sx, sh, sz] });
    // Tall royal-blue vertical tool checklist backboard rising directly behind each table
    royalBlue.push({ geo: getRoundedBox(0.06, 1.48, 0.96, 0.01, 1), pos: [sx - sw / 2 + 0.04, 1.66, sz] });
    if (idx === 0) {
      // 2 bright red parts crates on lower shelf of Workstation 1 (Photo!)
      redCrates.push(
        { geo: getRoundedBox(0.46, 0.24, 0.38, 0.012, 1), pos: [sx, 0.36, sz - 0.22] },
        { geo: getRoundedBox(0.46, 0.24, 0.38, 0.012, 1), pos: [sx, 0.36, sz + 0.22] }
      );
    } else {
      // Royal-blue lower shelf plate on Workstation 2
      royalBlue.push({ geo: getRoundedBox(sw - 0.06, 0.03, sd - 0.06, 0.005, 1), pos: [sx, 0.24, sz] });
    }
  }

  cachedWhGeos = {
    silverPipe: mergeTransformedGeometries(silverPipe),
    royalBlue: mergeTransformedGeometries(royalBlue),
    darkSteel: mergeTransformedGeometries(darkSteel),
    blackMat: mergeTransformedGeometries(blackMat),
    greenTape: mergeTransformedGeometries(greenTape),
    whiteCoils: mergeTransformedGeometries(whiteCoils),
    redCrates: mergeTransformedGeometries(redCrates),
    orangeTruck: mergeTransformedGeometries(orangeTruck),
    yellowTags: mergeTransformedGeometries(yellowTags),
    panelGrey: mergeTransformedGeometries(panelGrey),
    wallWhite: mergeTransformedGeometries(wallWhite),
  };

  return cachedWhGeos;
}

/**
 * Simulator Warehouse Wire & Tool Training Zone across the center aisle near the South Exit Door
 * (South-East corner of Ruang Training Mesin Left Wing, X: -10.25 .. -2.1, Z: 19.3 .. 25.86):
 * - South Wall: Industrial MDP 2-2 P3 electrical panel, "STANDAR FIFO LABEL WIRE" & "LABEL IDENTITAS WIRE"
 *   color-code charts, "POST KANBAN" 3-chute board + "Simulator Warehouse Wire" workbench
 * - Floor: Dark-green 5S staging lanes ("AREA PARKIR TRUCK" with miniature orange/black delivery truck,
 *   "AREA INCOMING WIRE", "AREA WIRE NG") & centerpiece "IN / OUT FIFO WIRE" miniature wire-coil rack
 * - West Corner Wall: 2 tall black steel racks filled with blue bins & 2 "Simulator Warehouse Tool"
 *   workstations with red crates and tall royal-blue checklist boards
 */
export const TrainingWarehouseSimulator = memo(function TrainingWarehouseSimulator() {
  const geos = useMemo(() => getWarehouseSimGeos(), []);

  const tex = useMemo(
    () => ({
      mdpPanel: getTcMdpPanelTexture(),
      fifoChart: getTcWireStandardChartTexture('fifo'),
      identityChart: getTcWireStandardChartTexture('identity'),
      postKanban: getTcPostKanbanBoardTexture(),
      toolBoard1: getTcWarehouseToolBoardTexture(1),
      toolBoard2: getTcWarehouseToolBoardTexture(2),
      lblSimTool: getTcSmallLabelTexture('Simulator', 'Warehouse Tool', '#f8fafc', '#1e293b', '#94a3b8'),
      lblInFifo: getTcSmallLabelTexture('IN >', 'FIFO WIRE', '#f8fafc', '#1d4ed8', '#2563eb'),
      lblOutFifo: getTcSmallLabelTexture('OUT >', 'FIFO WIRE', '#f8fafc', '#dc2626', '#2563eb'),
      lblParkir: getTcSmallLabelTexture('AREA PARKIR TRUCK', '', '#f8fafc', '#1e293b', '#166534'),
      lblIncoming: getTcSmallLabelTexture('AREA INCOMING WIRE', '', '#f8fafc', '#1e293b', '#166534'),
      lblNg: getTcSmallLabelTexture('AREA WIRE NG', '', '#f8fafc', '#b91c1c', '#166534'),
    }),
    []
  );

  const mats = useMemo(
    () => ({
      royalBlue: new THREE.MeshPhysicalMaterial({
        color: 0x1d4ed8,
        roughness: 0.34,
        metalness: 0.08,
        clearcoat: 0.34,
      }),
      greenTape: new THREE.MeshStandardMaterial({
        color: 0x14532d,
        roughness: 0.42,
      }),
      blackMat: new THREE.MeshStandardMaterial({
        color: 0x1f2937,
        roughness: 0.88,
      }),
      whiteCoil: new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.46,
        metalness: 0.08,
      }),
      orangeTruck: new THREE.MeshPhysicalMaterial({
        color: 0xd97736,
        roughness: 0.38,
        clearcoat: 0.4,
      }),
      panelGrey: new THREE.MeshStandardMaterial({
        color: 0xcbd5c9,
        roughness: 0.52,
        metalness: 0.22,
      }),
      wallWhite: new THREE.MeshStandardMaterial({
        color: 0xf4f6f9,
        roughness: 0.56,
        metalness: 0.04,
      }),
    }),
    []
  );

  return (
    <group name="training-warehouse-simulator">
      {/* Merged Partition Wall, Racks, FIFO Simulator, Mini Truck & Workbenches */}
      <mesh geometry={geos.wallWhite} material={mats.wallWhite} castShadow receiveShadow />
      <mesh geometry={geos.greenTape} material={mats.greenTape} receiveShadow />
      <mesh geometry={geos.blackMat} material={mats.blackMat} receiveShadow />
      <mesh geometry={geos.panelGrey} material={mats.panelGrey} castShadow receiveShadow />
      <mesh geometry={geos.royalBlue} material={mats.royalBlue} castShadow receiveShadow />
      <mesh geometry={geos.silverPipe} material={MATS.silverMetal} castShadow receiveShadow />
      <mesh geometry={geos.darkSteel} material={MATS.darkSteel} castShadow receiveShadow />
      <mesh geometry={geos.whiteCoils} material={mats.whiteCoil} castShadow />
      <mesh geometry={geos.redCrates} material={MATS.accentRed} castShadow />
      <mesh geometry={geos.orangeTruck} material={mats.orangeTruck} castShadow />
      <mesh geometry={geos.yellowTags} material={MATS.safetyYellow} />

      {/* SOUTH OUTER WALL GRAPHICS (facing North -Z into Ruang Training Mesin!) */}
      {/* MDP 2-2 P3 Electrical Panel Face */}
      <mesh position={[-2.85, 2.38, 25.505]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[0.86, 1.12]} />
        <meshStandardMaterial map={tex.mdpPanel} roughness={0.4} />
      </mesh>
      {/* Wall Charts: "STANDAR FIFO LABEL WIRE" & "LABEL IDENTITAS WIRE" */}
      <mesh position={[-5.18, 2.66, 25.84]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[1.48, 1.18]} />
        <meshStandardMaterial map={tex.fifoChart} roughness={0.34} />
      </mesh>
      <mesh position={[-6.88, 2.66, 25.84]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[1.48, 1.18]} />
        <meshStandardMaterial map={tex.identityChart} roughness={0.34} />
      </mesh>
      {/* Combined "POST KANBAN" + "Simulator Warehouse Wire" Board Graphic */}
      <mesh position={[-5.95, 1.24, 25.285]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[3.4, 1.4]} />
        <meshStandardMaterial map={tex.postKanban} roughness={0.34} />
      </mesh>

      {/* FIFO WIRE RACK SIGNS ("IN > FIFO WIRE" & "OUT > FIFO WIRE") */}
      <mesh position={[-5.26, 0.78, 22.76]} rotation={[0, Math.PI / 2, 0]}>
        <boxGeometry args={[0.38, 0.2, 0.02]} />
        <meshStandardMaterial map={tex.lblInFifo} roughness={0.3} />
      </mesh>
      <mesh position={[-5.26, 0.78, 20.94]} rotation={[0, Math.PI / 2, 0]}>
        <boxGeometry args={[0.38, 0.2, 0.02]} />
        <meshStandardMaterial map={tex.lblOutFifo} roughness={0.3} />
      </mesh>

      {/* FLOOR STAGING ZONE LABELS ("AREA PARKIR TRUCK", "AREA INCOMING WIRE", "AREA WIRE NG") */}
      <mesh position={[-3.05, 0.022, 23.95]} rotation={[-Math.PI / 2, 0, Math.PI / 2]}>
        <planeGeometry args={[0.68, 0.24]} />
        <meshStandardMaterial map={tex.lblParkir} roughness={0.38} />
      </mesh>
      <mesh position={[-3.05, 0.022, 22.35]} rotation={[-Math.PI / 2, 0, Math.PI / 2]}>
        <planeGeometry args={[0.72, 0.24]} />
        <meshStandardMaterial map={tex.lblIncoming} roughness={0.38} />
      </mesh>
      <mesh position={[-3.05, 0.022, 20.75]} rotation={[-Math.PI / 2, 0, Math.PI / 2]}>
        <planeGeometry args={[0.62, 0.24]} />
        <meshStandardMaterial map={tex.lblNg} roughness={0.38} />
      </mesh>

      {/* WEST CORNER WALL GRAPHICS (facing East +X toward Center Walkway!) */}
      {/* Wall Header Sign: "Simulator Warehouse Tool" */}
      <mesh position={[-10.12, 2.95, 22.05]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.88, 0.44]} />
        <meshStandardMaterial map={tex.lblSimTool} roughness={0.34} />
      </mesh>
      {/* Tall Royal-Blue Tool Checklist Boards on Workstations 1 & 2 */}
      <mesh position={[-9.88, 1.66, 22.05]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.9, 1.4]} />
        <meshStandardMaterial map={tex.toolBoard1} roughness={0.34} />
      </mesh>
      <mesh position={[-9.88, 1.66, 20.55]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.9, 1.4]} />
        <meshStandardMaterial map={tex.toolBoard2} roughness={0.34} />
      </mesh>
    </group>
  );
});
