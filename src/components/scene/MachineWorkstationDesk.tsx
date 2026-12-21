import { memo, useMemo } from 'react';
import * as THREE from 'three';
import { GeometryPart, mergeTransformedGeometries } from '../../three/geometryUtils';
import { MATS, getRoundedBox } from '../../three/materials';
import {
  getWorkstationAtkSignTexture,
  getWorkstationBackboardTexture,
  getWorkstationChecksheetTexture,
  getWorkstationMonitorTexture,
} from '../../three/textures';

interface WorkstationDeskGeos {
  silverPipe: THREE.BufferGeometry;
  darkFrame: THREE.BufferGeometry;
  yellowFloor: THREE.BufferGeometry;
  blueBin: THREE.BufferGeometry;
  toolboxTeal: THREE.BufferGeometry;
  aluminumTray: THREE.BufferGeometry;
  orangeScanner: THREE.BufferGeometry;
  whitePaper: THREE.BufferGeometry;
  glassGuard: THREE.BufferGeometry;
  backboardPlane: THREE.BufferGeometry;
  monitorPlane: THREE.BufferGeometry;
  atkSignPlane: THREE.BufferGeometry;
  checksheetPlane: THREE.BufferGeometry;
}

const TOOLBOX_TEAL_MAT = new THREE.MeshPhysicalMaterial({
  color: 0x0f749c,
  roughness: 0.34,
  metalness: 0.32,
  clearcoat: 0.55,
  clearcoatRoughness: 0.24,
});

const BACKBOARD_BLUE_MAT = new THREE.MeshPhysicalMaterial({
  color: 0x1d4ed8,
  roughness: 0.42,
  metalness: 0.08,
  clearcoat: 0.25,
  clearcoatRoughness: 0.36,
});

let cachedDeskGeos: WorkstationDeskGeos | null = null;

function pushFloorFrame(
  target: GeometryPart[],
  cx: number,
  cz: number,
  w: number,
  d: number,
  thick = 0.055
) {
  const barX = getRoundedBox(w, 0.022, thick, 0.008, 1);
  const barZ = getRoundedBox(thick, 0.022, d - thick * 2, 0.008, 1);
  const y = 0.012;
  target.push({ geo: barX, pos: [cx, y, cz - d / 2 + thick / 2] });
  target.push({ geo: barX, pos: [cx, y, cz + d / 2 - thick / 2] });
  target.push({ geo: barZ, pos: [cx - w / 2 + thick / 2, y, cz] });
  target.push({ geo: barZ, pos: [cx + w / 2 - thick / 2, y, cz] });
}

function pushOpenStationeryBin(
  blueParts: GeometryPart[],
  yellowParts: GeometryPart[],
  cx: number,
  bottomY: number,
  cz: number
) {
  const w = 0.19;
  const h = 0.16;
  const d = 0.26;
  const t = 0.014;
  const base = getRoundedBox(w, t, d, 0.004, 1);
  const side = getRoundedBox(t, h, d, 0.004, 1);
  const back = getRoundedBox(w, h, t, 0.004, 1);
  const frontLip = getRoundedBox(w, h * 0.46, t, 0.004, 1);
  const label = getRoundedBox(0.08, 0.022, 0.008, 0.002, 1);

  blueParts.push(
    { geo: base, pos: [cx, bottomY + t / 2, cz] },
    { geo: side, pos: [cx - w / 2 + t / 2, bottomY + h / 2, cz] },
    { geo: side, pos: [cx + w / 2 - t / 2, bottomY + h / 2, cz] },
    { geo: back, pos: [cx, bottomY + h / 2, cz - d / 2 + t / 2] },
    { geo: frontLip, pos: [cx, bottomY + h * 0.23, cz + d / 2 - t / 2] }
  );
  yellowParts.push({ geo: label, pos: [cx, bottomY + h * 0.23, cz + d / 2 + 0.004] });
}

function getWorkstationDeskGeos(): WorkstationDeskGeos {
  if (cachedDeskGeos) return cachedDeskGeos;

  const W = 0.76;
  const D = 0.56;
  const H_TOP = 1.0;
  const H_MID = 0.56;
  const H_BOT = 0.14;
  const xL = -W / 2 + 0.022;
  const xR = W / 2 - 0.022;
  const zB = -D / 2 + 0.022;
  const zF = D / 2 - 0.022;

  const silverParts: GeometryPart[] = [];
  const darkParts: GeometryPart[] = [];
  const yellowParts: GeometryPart[] = [];
  const blueBinParts: GeometryPart[] = [];
  const tealParts: GeometryPart[] = [];
  const aluParts: GeometryPart[] = [];
  const orangeParts: GeometryPart[] = [];
  const whitePaperParts: GeometryPart[] = [];
  const glassParts: GeometryPart[] = [];

  // 1. Yellow 5S floor border around desk footprint
  pushFloorFrame(yellowParts, 0, 0, W + 0.18, D + 0.18, 0.052);

  // 2. Tubular aluminum pipe frame (4 legs + feet + collars + 3 tiers of double rails)
  const legGeo = new THREE.CylinderGeometry(0.019, 0.019, H_TOP, 10);
  const footGeo = new THREE.CylinderGeometry(0.025, 0.028, 0.032, 10);
  const jointCollar = new THREE.CylinderGeometry(0.026, 0.026, 0.044, 10);
  const railXGeo = new THREE.CylinderGeometry(0.016, 0.016, W - 0.04, 10);
  const railZGeo = new THREE.CylinderGeometry(0.016, 0.016, D - 0.04, 10);

  for (const lx of [xL, xR]) {
    for (const lz of [zB, zF]) {
      silverParts.push({ geo: legGeo, pos: [lx, H_TOP / 2, lz] });
      darkParts.push({ geo: footGeo, pos: [lx, 0.016, lz] });
      for (const ry of [H_BOT, H_MID, H_TOP - 0.02]) {
        darkParts.push({ geo: jointCollar, pos: [lx, ry, lz] });
      }
    }
  }

  for (const ry of [H_BOT, H_MID, H_TOP - 0.02]) {
    silverParts.push(
      { geo: railXGeo, pos: [0, ry, zF], rot: [0, 0, Math.PI / 2] },
      { geo: railXGeo, pos: [0, ry, zB], rot: [0, 0, Math.PI / 2] },
      { geo: railZGeo, pos: [xL, ry, 0], rot: [Math.PI / 2, 0, 0] },
      { geo: railZGeo, pos: [xR, ry, 0], rot: [Math.PI / 2, 0, 0] }
    );
  }

  // Dark horizontal shelf boards on bottom, middle, and top tiers
  const shelfBoard = getRoundedBox(W - 0.02, 0.022, D - 0.02, 0.008, 2);
  darkParts.push(
    { geo: shelfBoard, pos: [0, H_BOT, 0] },
    { geo: shelfBoard, pos: [0, H_MID, 0] },
    { geo: shelfBoard, pos: [0, H_TOP - 0.01, 0] }
  );

  // 3. Bottom shelf: blue/teal 2-tier cantilever metal toolbox + stainless drip tray behind it
  const tbBase = getRoundedBox(0.46, 0.11, 0.22, 0.012, 2);
  const tbTop = getRoundedBox(0.45, 0.09, 0.2, 0.012, 2);
  const tbLatch = getRoundedBox(0.032, 0.055, 0.02, 0.005, 1);
  const tbHandle = getRoundedBox(0.18, 0.02, 0.026, 0.008, 1);
  const trayBase = getRoundedBox(0.46, 0.018, 0.26, 0.005, 1);
  const trayWallX = getRoundedBox(0.46, 0.055, 0.014, 0.004, 1);
  const trayWallZ = getRoundedBox(0.014, 0.055, 0.26, 0.004, 1);

  tealParts.push(
    { geo: tbBase, pos: [0, H_BOT + 0.066, 0.09] },
    { geo: tbTop, pos: [0, H_BOT + 0.165, 0.09] }
  );
  silverParts.push(
    { geo: tbLatch, pos: [-0.12, H_BOT + 0.115, 0.2] },
    { geo: tbLatch, pos: [0.12, H_BOT + 0.115, 0.2] }
  );
  darkParts.push({ geo: tbHandle, pos: [0, H_BOT + 0.22, 0.09] });
  aluParts.push(
    { geo: trayBase, pos: [0.02, H_BOT + 0.02, -0.11] },
    { geo: trayWallX, pos: [0.02, H_BOT + 0.04, -0.235] },
    { geo: trayWallX, pos: [0.02, H_BOT + 0.04, 0.015] },
    { geo: trayWallZ, pos: [-0.205, H_BOT + 0.04, -0.11] },
    { geo: trayWallZ, pos: [0.245, H_BOT + 0.04, -0.11] }
  );

  // 4. Middle shelf: 3 blue open-front stationery bins + 1 rear bin + "ATK, ALAT BANTU, DLL" sign bracket
  pushOpenStationeryBin(blueBinParts, yellowParts, -0.22, H_MID + 0.011, 0.09);
  pushOpenStationeryBin(blueBinParts, yellowParts, 0.0, H_MID + 0.011, 0.09);
  pushOpenStationeryBin(blueBinParts, yellowParts, 0.22, H_MID + 0.011, 0.09);
  pushOpenStationeryBin(blueBinParts, yellowParts, 0.14, H_MID + 0.011, -0.14);

  const paperTiny = getRoundedBox(0.11, 0.018, 0.14, 0.004, 1);
  whitePaperParts.push(
    { geo: paperTiny, pos: [0, H_MID + 0.04, 0.1], rot: [0.08, 0.12, 0] },
    { geo: paperTiny, pos: [0.22, H_MID + 0.048, 0.1], rot: [0.25, -0.08, 0] }
  );

  // Sign backing panel directly beneath the middle front rail
  const signBack = getRoundedBox(0.36, 0.09, 0.014, 0.004, 1);
  darkParts.push({ geo: signBack, pos: [0, H_MID - 0.068, zF + 0.02] });

  // 5. Top tabletop: handheld barcode scanner on right side
  const scanBase = getRoundedBox(0.085, 0.032, 0.12, 0.008, 2);
  const scanHandle = getRoundedBox(0.038, 0.12, 0.044, 0.012, 2);
  const scanHead = getRoundedBox(0.062, 0.062, 0.135, 0.016, 2);
  const scanNose = getRoundedBox(0.068, 0.056, 0.034, 0.01, 2);
  darkParts.push(
    { geo: scanBase, pos: [0.24, H_TOP + 0.018, 0.12] },
    { geo: scanHandle, pos: [0.24, H_TOP + 0.068, 0.11], rot: [-0.36, 0, 0] },
    { geo: scanHead, pos: [0.24, H_TOP + 0.115, 0.145], rot: [0.18, 0, 0] }
  );
  orangeParts.push({ geo: scanNose, pos: [0.24, H_TOP + 0.122, 0.205], rot: [0.18, 0, 0] });

  // 6. Tall blue impraboard backboard (y = 1.00 .. 2.06) + silver aluminum perimeter frame
  const BB_H = 1.06;
  const BB_W = W - 0.02;
  const bbZ = -D / 2 + 0.032;
  const bbBody = getRoundedBox(BB_W, BB_H, 0.022, 0.006, 2);
  const bbSidePost = getRoundedBox(0.026, BB_H + 0.03, 0.036, 0.008, 2);
  const bbTopBar = getRoundedBox(BB_W + 0.03, 0.026, 0.036, 0.008, 2);

  blueBinParts.push({ geo: bbBody, pos: [0, H_TOP + BB_H / 2, bbZ] });
  silverParts.push(
    { geo: bbSidePost, pos: [-BB_W / 2, H_TOP + BB_H / 2, bbZ] },
    { geo: bbSidePost, pos: [BB_W / 2, H_TOP + BB_H / 2, bbZ] },
    { geo: bbTopBar, pos: [0, H_TOP + BB_H, bbZ] }
  );

  // Upper-left 3D Kanban card pocket (blue box with yellow frame & peeking white card)
  const kbBack = getRoundedBox(0.18, 0.17, 0.034, 0.006, 2);
  const kbTrimX = getRoundedBox(0.196, 0.016, 0.042, 0.004, 1);
  const kbTrimY = getRoundedBox(0.016, 0.178, 0.042, 0.004, 1);
  const kbPaper = getRoundedBox(0.15, 0.08, 0.008, 0.002, 1);
  blueBinParts.push({ geo: kbBack, pos: [-0.21, H_TOP + 0.68, bbZ + 0.028] });
  yellowParts.push(
    { geo: kbTrimX, pos: [-0.21, H_TOP + 0.595, bbZ + 0.028] },
    { geo: kbTrimY, pos: [-0.30, H_TOP + 0.68, bbZ + 0.028] },
    { geo: kbTrimY, pos: [-0.12, H_TOP + 0.68, bbZ + 0.028] }
  );
  whitePaperParts.push({ geo: kbPaper, pos: [-0.21, H_TOP + 0.775, bbZ + 0.036], rot: [0.22, 0, 0.03] });

  // Lower-left portrait monitor/tablet silver bezel + clear acrylic protective side splash guard
  const monX = -0.155;
  const monY = H_TOP + 0.27;
  const monW = 0.29;
  const monH = 0.45;
  const monSideBar = getRoundedBox(0.026, monH + 0.028, 0.048, 0.006, 2);
  const monTopBar = getRoundedBox(monW + 0.038, 0.024, 0.048, 0.006, 2);
  silverParts.push(
    { geo: monSideBar, pos: [monX - monW / 2 - 0.012, monY, bbZ + 0.036] },
    { geo: monSideBar, pos: [monX + monW / 2 + 0.012, monY, bbZ + 0.036] },
    { geo: monTopBar, pos: [monX, monY + monH / 2 + 0.01, bbZ + 0.036] },
    { geo: monTopBar, pos: [monX, monY - monH / 2 - 0.01, bbZ + 0.036] }
  );
  darkParts.push({ geo: getRoundedBox(monW + 0.01, monH + 0.01, 0.022, 0.004, 1), pos: [monX, monY, bbZ + 0.024] });

  // Translucent protective acrylic side wing on left edge of monitor
  const shieldSide = getRoundedBox(0.012, 0.48, 0.24, 0.004, 1);
  glassParts.push({ geo: shieldSide, pos: [-W / 2 + 0.025, H_TOP + 0.27, bbZ + 0.14] });

  // Textured flat planes
  const backboardPlane = new THREE.PlaneGeometry(BB_W - 0.02, BB_H - 0.02);
  backboardPlane.translate(0, H_TOP + BB_H / 2, bbZ + 0.013);

  const monitorPlane = new THREE.PlaneGeometry(monW - 0.018, monH - 0.018);
  monitorPlane.translate(monX, monY, bbZ + 0.038);

  const atkSignPlane = new THREE.PlaneGeometry(0.35, 0.086);
  atkSignPlane.translate(0, H_MID - 0.068, zF + 0.029);

  const checksheetPlane = new THREE.PlaneGeometry(W - 0.04, D - 0.09);
  checksheetPlane.rotateX(-Math.PI / 2);
  checksheetPlane.translate(0, H_TOP + 0.003, 0.025);

  cachedDeskGeos = {
    silverPipe: mergeTransformedGeometries(silverParts),
    darkFrame: mergeTransformedGeometries(darkParts),
    yellowFloor: mergeTransformedGeometries(yellowParts),
    blueBin: mergeTransformedGeometries(blueBinParts),
    toolboxTeal: mergeTransformedGeometries(tealParts),
    aluminumTray: mergeTransformedGeometries(aluParts),
    orangeScanner: mergeTransformedGeometries(orangeParts),
    whitePaper: mergeTransformedGeometries(whitePaperParts),
    glassGuard: mergeTransformedGeometries(glassParts),
    backboardPlane,
    monitorPlane,
    atkSignPlane,
    checksheetPlane,
  };

  legGeo.dispose();
  footGeo.dispose();
  jointCollar.dispose();
  railXGeo.dispose();
  railZGeo.dispose();
  return cachedDeskGeos;
}

interface Props {
  position: [number, number, number];
  rotationY?: number;
}

export const MachineWorkstationDesk = memo(function MachineWorkstationDesk({
  position,
  rotationY = 0,
}: Props) {
  const geos = useMemo(() => getWorkstationDeskGeos(), []);
  const backboardTex = useMemo(() => getWorkstationBackboardTexture(), []);
  const monitorTex = useMemo(() => getWorkstationMonitorTexture(), []);
  const atkSignTex = useMemo(() => getWorkstationAtkSignTexture(), []);
  const checksheetTex = useMemo(() => getWorkstationChecksheetTexture(), []);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Yellow 5S Floor Border, Bin Labels & Kanban Pocket Trim */}
      <mesh geometry={geos.yellowFloor} material={MATS.safetyYellow} receiveShadow />

      {/* Tubular Aluminum Pipe Frame & Silver Monitor Bezel */}
      <mesh geometry={geos.silverPipe} material={MATS.silverMetal} castShadow receiveShadow />

      {/* Dark Steel Shelves, Feet, Pipe Joint Collars, Scanner Body & Sign Backing */}
      <mesh geometry={geos.darkFrame} material={MATS.darkSteel} castShadow receiveShadow />

      {/* Blue Backboard, Kanban Pocket & Open-Front Stationery Bins */}
      <mesh geometry={geos.blueBin} material={BACKBOARD_BLUE_MAT} castShadow receiveShadow />

      {/* Teal-Blue Cantilever 2-Tier Metal Toolbox */}
      <mesh geometry={geos.toolboxTeal} material={TOOLBOX_TEAL_MAT} castShadow receiveShadow />

      {/* Stainless Drip/Oil Tray behind Toolbox */}
      <mesh geometry={geos.aluminumTray} material={MATS.aluminumBox} castShadow receiveShadow />

      {/* Orange Barcode Scanner Tip */}
      <mesh geometry={geos.orangeScanner} material={MATS.rlFlywheelOrange} castShadow />

      {/* Peeking Kanban Card & Bin Notes */}
      <mesh geometry={geos.whitePaper} material={MATS.panelWhite} />

      {/* Protective Acrylic Side Guard */}
      <mesh geometry={geos.glassGuard} material={MATS.glassPane} />

      {/* Crisp Textured Backboard (KANBAN / PIC / LABEL WIRE) */}
      <mesh geometry={geos.backboardPlane}>
        <meshStandardMaterial map={backboardTex} roughness={0.42} metalness={0.04} />
      </mesh>

      {/* Portrait Operator Log / MES Screen */}
      <mesh geometry={geos.monitorPlane}>
        <meshStandardMaterial
          map={monitorTex}
          emissive="#dbeafe"
          emissiveMap={monitorTex}
          emissiveIntensity={0.38}
          roughness={0.18}
          metalness={0.06}
        />
      </mesh>

      {/* Middle-Shelf Front Plate: "ATK, ALAT BANTU, DLL" */}
      <mesh geometry={geos.atkSignPlane}>
        <meshStandardMaterial map={atkSignTex} roughness={0.32} metalness={0.04} />
      </mesh>

      {/* Top Tabletop Mat: Checksheets & Sample Strip */}
      <mesh geometry={geos.checksheetPlane} receiveShadow>
        <meshStandardMaterial map={checksheetTex} roughness={0.62} metalness={0.04} />
      </mesh>
    </group>
  );
});
