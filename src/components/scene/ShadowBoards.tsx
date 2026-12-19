import { memo, useMemo, useState } from 'react';
import { ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { usePlantStore } from '../../store/usePlantStore';
import { GeometryPart, mergeTransformedGeometries } from '../../three/geometryUtils';
import { MATS, getRoundedBox } from '../../three/materials';
import { getShadowBoardTexture } from '../../three/textures';

const S = 1.9;
const BOARD_W = 1.9 * S; // 3.61 m wide
const BOARD_H = 1.0 * S; // 1.90 m tall (clearly legible across the production hall)
const BOARD_DEPTH = 0.036 * S;

// Maps canvas texture coordinates (1024 x 540) directly to local 3D board coordinates
const pxX = (px: number) => (px / 1024 - 0.5) * BOARD_W;
const pxY = (py: number) => (0.5 - py / 540) * BOARD_H;
const pxW = (w: number) => (w / 1024) * BOARD_W;
const pxH = (h: number) => (h / 540) * BOARD_H;

interface ShadowBoardGeos {
  backingWhite: THREE.BufferGeometry;
  facePlane: THREE.BufferGeometry;
  highlightFrame: THREE.BufferGeometry;
  toolsChrome: THREE.BufferGeometry;
  toolsDark: THREE.BufferGeometry;
  toolsRed: THREE.BufferGeometry;
  toolsYellow: THREE.BufferGeometry;
  toolsWood: THREE.BufferGeometry;
}

let cachedBoardGeos: ShadowBoardGeos | null = null;

function getShadowBoardGeos(): ShadowBoardGeos {
  if (cachedBoardGeos) return cachedBoardGeos;

  const chromeParts: GeometryPart[] = [];
  const darkParts: GeometryPart[] = [];
  const redParts: GeometryPart[] = [];
  const yellowParts: GeometryPart[] = [];
  const woodParts: GeometryPart[] = [];

  const faceZ = BOARD_DEPTH * 0.5;
  const toolZ = faceZ + 0.018 * S;
  const pegGeo = new THREE.CylinderGeometry(0.004 * S, 0.004 * S, 0.026 * S, 6);

  // 1. TOP ROW: 11 Chrome Combination Wrenches (descending/metric sizes matching photo)
  const wrenchLens = [118, 96, 86, 80, 76, 108, 102, 92, 82, 74, 68];
  const wrenchHeadGeo = new THREE.TorusGeometry(0.014 * S, 0.0042 * S, 6, 12);
  wrenchLens.forEach((lenPx, idx) => {
    const cx = pxX(68 + idx * 54);
    const topPy = 94;
    const midY = pxY(topPy + lenPx * 0.5);
    const shaftH = pxH(lenPx);
    const shaftGeo = getRoundedBox(0.012 * S, shaftH, 0.007 * S, 0.003 * S, 1);

    // Chrome peg hook + wrench shaft + ring & open heads
    chromeParts.push(
      { geo: pegGeo, pos: [cx, pxY(topPy - 4), faceZ + 0.012 * S], rot: [Math.PI / 2, 0, 0] },
      { geo: shaftGeo, pos: [cx, midY, toolZ] },
      { geo: wrenchHeadGeo, pos: [cx, pxY(topPy + 3), toolZ] },
      { geo: wrenchHeadGeo, pos: [cx, pxY(topPy + lenPx - 2), toolZ], scale: [1.15, 1.0, 1.0] }
    );
  });

  // Top-right 6 T-Handle Hex / Allen Keys (alternating dark & red handles)
  const tHandleGeo = getRoundedBox(0.044 * S, 0.015 * S, 0.014 * S, 0.005 * S, 1);
  for (let i = 0; i < 6; i++) {
    const cx = pxX(682 + i * 44);
    const shaftH = pxH(66 - (i % 3) * 10);
    const shaftGeo = getRoundedBox(0.007 * S, shaftH, 0.007 * S, 0.002 * S, 1);
    const handleTarget = i === 2 || i === 3 ? redParts : darkParts;
    handleTarget.push({ geo: tHandleGeo, pos: [cx, pxY(102), toolZ + 0.002 * S] });
    chromeParts.push(
      { geo: pegGeo, pos: [cx, pxY(94), faceZ + 0.012 * S], rot: [Math.PI / 2, 0, 0] },
      { geo: shaftGeo, pos: [cx, pxY(106) - shaftH * 0.5, toolZ] }
    );
  }

  // 2. MIDDLE ROW: Torque Wrench (far left), Red Hacksaw, Ball-Peen Hammer, Wood Mallet, Tape Dispenser, Screwdrivers, Yellow Clamps
  const torqueBody = getRoundedBox(0.026 * S, pxH(210), 0.018 * S, 0.006 * S, 1);
  const torqueHead = new THREE.CylinderGeometry(0.018 * S, 0.018 * S, 0.022 * S, 12);
  chromeParts.push(
    { geo: torqueBody, pos: [pxX(67), pxY(350), toolZ + 0.004 * S] },
    { geo: torqueHead, pos: [pxX(67), pxY(252), toolZ + 0.008 * S], rot: [Math.PI / 2, 0, 0] }
  );
  darkParts.push({
    geo: getRoundedBox(0.028 * S, 0.09 * S, 0.02 * S, 0.006 * S, 1),
    pos: [pxX(67), pxY(428), toolZ + 0.005 * S],
  });

  // Iconic Red-Framed Hacksaw (Gergaji Besi)
  const sawFrameL = getRoundedBox(0.024 * S, pxH(154), 0.02 * S, 0.007 * S, 1);
  const sawFrameTop = getRoundedBox(pxW(84), 0.024 * S, 0.02 * S, 0.007 * S, 1);
  const sawBlade = getRoundedBox(0.012 * S, pxH(146), 0.004 * S, 0.001 * S, 1);
  redParts.push(
    { geo: sawFrameL, pos: [pxX(126), pxY(321), toolZ + 0.005 * S] },
    { geo: sawFrameTop, pos: [pxX(164), pxY(248), toolZ + 0.005 * S] },
    { geo: sawFrameTop, pos: [pxX(164), pxY(394), toolZ + 0.005 * S] }
  );
  darkParts.push({
    geo: getRoundedBox(0.028 * S, 0.075 * S, 0.022 * S, 0.006 * S, 1),
    pos: [pxX(142), pxY(270), toolZ + 0.006 * S],
  });
  chromeParts.push({ geo: sawBlade, pos: [pxX(202), pxY(321), toolZ + 0.003 * S] });

  // Ball-Peen Machinist Hammer (Dark grip, chrome neck, dark steel head)
  darkParts.push(
    { geo: getRoundedBox(pxW(58), 0.032 * S, 0.03 * S, 0.008 * S, 1), pos: [pxX(278), pxY(257), toolZ + 0.008 * S] },
    { geo: getRoundedBox(0.026 * S, 0.12 * S, 0.024 * S, 0.008 * S, 1), pos: [pxX(278), pxY(356), toolZ + 0.005 * S] }
  );
  chromeParts.push({
    geo: getRoundedBox(0.016 * S, 0.11 * S, 0.014 * S, 0.004 * S, 1),
    pos: [pxX(278), pxY(298), toolZ + 0.003 * S],
  });

  // Wooden-Handle Hammer
  darkParts.push({
    geo: getRoundedBox(pxW(52), 0.028 * S, 0.028 * S, 0.007 * S, 1),
    pos: [pxX(362), pxY(258), toolZ + 0.008 * S],
  });
  woodParts.push({
    geo: getRoundedBox(0.022 * S, 0.22 * S, 0.02 * S, 0.007 * S, 1),
    pos: [pxX(362), pxY(325), toolZ + 0.005 * S],
  });

  // Tape Dispenser / Gauge Reel (between hammers & screwdrivers, matching photo)
  const tapeRoll = new THREE.TorusGeometry(0.036 * S, 0.014 * S, 8, 16);
  chromeParts.push({ geo: tapeRoll, pos: [pxX(432), pxY(282), toolZ + 0.01 * S] });
  redParts.push({
    geo: getRoundedBox(0.056 * S, 0.044 * S, 0.032 * S, 0.008 * S, 1),
    pos: [pxX(458), pxY(282), toolZ + 0.012 * S],
  });
  darkParts.push({
    geo: getRoundedBox(0.024 * S, 0.08 * S, 0.024 * S, 0.007 * S, 1),
    pos: [pxX(446), pxY(328), toolZ + 0.008 * S],
    rot: [0, 0, 0.25],
  });

  // 4 Screwdrivers (Red/Black handles + thin chrome shafts)
  const sdHandleRed = getRoundedBox(0.022 * S, 0.072 * S, 0.022 * S, 0.008 * S, 1);
  const sdCollarDark = getRoundedBox(0.024 * S, 0.026 * S, 0.024 * S, 0.006 * S, 1);
  const sdShaft = new THREE.CylinderGeometry(0.0035 * S, 0.0035 * S, 0.145 * S, 6);
  for (let s = 0; s < 4; s++) {
    const sx = pxX(508 + s * 36);
    if (s < 3) {
      redParts.push({ geo: sdHandleRed, pos: [sx, pxY(264), toolZ + 0.006 * S] });
      darkParts.push({ geo: sdCollarDark, pos: [sx, pxY(284), toolZ + 0.006 * S] });
    } else {
      darkParts.push({ geo: sdHandleRed, pos: [sx, pxY(268), toolZ + 0.006 * S] });
    }
    chromeParts.push({ geo: sdShaft, pos: [sx, pxY(336), toolZ + 0.002 * S] });
  }

  // Right-side Yellow Lifting Clamp & Alignment Gauge (distinct yellow accents from photo!)
  yellowParts.push(
    { geo: getRoundedBox(pxW(74), 0.072 * S, 0.026 * S, 0.01 * S, 1), pos: [pxX(726), pxY(242), toolZ + 0.01 * S] },
    { geo: getRoundedBox(pxW(36), pxH(142), 0.024 * S, 0.008 * S, 1), pos: [pxX(840), pxY(294), toolZ + 0.01 * S] }
  );
  darkParts.push(
    { geo: getRoundedBox(0.05 * S, 0.04 * S, 0.028 * S, 0.006 * S, 1), pos: [pxX(726), pxY(248), toolZ + 0.016 * S] },
    { geo: getRoundedBox(0.02 * S, 0.09 * S, 0.02 * S, 0.005 * S, 1), pos: [pxX(822), pxY(270), toolZ + 0.012 * S] }
  );

  // 3. BOTTOM ROW: Red-Handled Pliers/Cutters, Snips, Scraper, Horizontal Extension/Breaker/Red Pry Bar
  const plierHandle = getRoundedBox(0.013 * S, 0.078 * S, 0.013 * S, 0.005 * S, 1);
  const plierJaw = getRoundedBox(0.014 * S, 0.052 * S, 0.012 * S, 0.004 * S, 1);
  for (let p = 0; p < 5; p++) {
    const px = pxX(116 + p * 54);
    const gripTarget = p < 3 ? redParts : darkParts;
    gripTarget.push(
      { geo: plierHandle, pos: [px - 0.014 * S, pxY(474), toolZ + 0.004 * S], rot: [0, 0, -0.22] },
      { geo: plierHandle, pos: [px + 0.014 * S, pxY(474), toolZ + 0.004 * S], rot: [0, 0, 0.22] }
    );
    darkParts.push(
      { geo: plierJaw, pos: [px - 0.005 * S, pxY(436), toolZ + 0.004 * S], rot: [0, 0, 0.08] },
      { geo: plierJaw, pos: [px + 0.005 * S, pxY(436), toolZ + 0.004 * S], rot: [0, 0, -0.08] }
    );
  }
  // Putty Scraper
  darkParts.push({
    geo: getRoundedBox(0.022 * S, 0.068 * S, 0.016 * S, 0.006 * S, 1),
    pos: [pxX(430), pxY(442), toolZ + 0.005 * S],
  });
  chromeParts.push({
    geo: getRoundedBox(0.052 * S, 0.058 * S, 0.005 * S, 0.002 * S, 1),
    pos: [pxX(430), pxY(478), toolZ + 0.003 * S],
  });

  // Horizontal Extension Bar (Chrome), Breaker Bar (Black/Wood), and Red Pry Bar (Bottom-Right)
  const extBarGeo = new THREE.CylinderGeometry(0.009 * S, 0.009 * S, pxW(178), 8);
  chromeParts.push({
    geo: extBarGeo,
    pos: [pxX(700), pxY(356), toolZ + 0.004 * S],
    rot: [0, 0, Math.PI / 2],
  });
  darkParts.push({
    geo: getRoundedBox(pxW(184), 0.022 * S, 0.02 * S, 0.006 * S, 1),
    pos: [pxX(700), pxY(400), toolZ + 0.006 * S],
  });
  woodParts.push({
    geo: getRoundedBox(0.09 * S, 0.026 * S, 0.024 * S, 0.007 * S, 1),
    pos: [pxX(732), pxY(400), toolZ + 0.008 * S],
  });
  redParts.push({
    geo: getRoundedBox(pxW(204), 0.02 * S, 0.016 * S, 0.005 * S, 1),
    pos: [pxX(702), pxY(452), toolZ + 0.006 * S],
    rot: [0, 0, 0.07],
  });

  // 4. Clean White Board Backing + Front Graphic Face Plane + Hover/Active Frame
  const backingBox = getRoundedBox(BOARD_W, BOARD_H, BOARD_DEPTH, 0.014 * S, 2);
  const rawFacePlane = new THREE.PlaneGeometry(BOARD_W - 0.02, BOARD_H - 0.02);
  const fThick = 0.055;
  const fBarH = getRoundedBox(BOARD_W + fThick * 2, fThick, 0.022, 0.008, 1);
  const fBarV = getRoundedBox(fThick, BOARD_H, 0.022, 0.008, 1);
  const highlightFrame = mergeTransformedGeometries([
    { geo: fBarH, pos: [0, BOARD_H / 2 + fThick / 2, faceZ + 0.004] },
    { geo: fBarH, pos: [0, -(BOARD_H / 2 + fThick / 2), faceZ + 0.004] },
    { geo: fBarV, pos: [-(BOARD_W / 2 + fThick / 2), 0, faceZ + 0.004] },
    { geo: fBarV, pos: [BOARD_W / 2 + fThick / 2, 0, faceZ + 0.004] },
  ]);

  cachedBoardGeos = {
    backingWhite: mergeTransformedGeometries([{ geo: backingBox }]),
    facePlane: mergeTransformedGeometries([{ geo: rawFacePlane, pos: [0, 0, faceZ + 0.0025] }]),
    highlightFrame,
    toolsChrome: mergeTransformedGeometries(chromeParts),
    toolsDark: mergeTransformedGeometries(darkParts),
    toolsRed: mergeTransformedGeometries(redParts),
    toolsYellow: mergeTransformedGeometries(yellowParts),
    toolsWood: mergeTransformedGeometries(woodParts),
  };

  pegGeo.dispose();
  wrenchHeadGeo.dispose();
  torqueHead.dispose();
  tapeRoll.dispose();
  sdShaft.dispose();
  extBarGeo.dispose();
  rawFacePlane.dispose();

  return cachedBoardGeos;
}

interface SingleShadowBoardProps {
  id: 'heading' | 'rolling';
  position: [number, number, number];
  rotationY?: number;
  title: string;
}

export const ShadowBoardUnit = memo(function ShadowBoardUnit({
  id,
  position,
  rotationY = Math.PI,
  title,
}: SingleShadowBoardProps) {
  const [hovered, setHovered] = useState(false);
  const isActive = usePlantStore((s) => s.shadowBoardId === id);
  const openShadowBoard = usePlantStore((s) => s.openShadowBoard);

  const geos = useMemo(() => getShadowBoardGeos(), []);
  const faceTex = useMemo(() => getShadowBoardTexture(title), [title]);

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    openShadowBoard(id);
  };

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHovered(true);
    document.body.style.cursor = 'pointer';
  };

  const handlePointerOut = () => {
    setHovered(false);
    document.body.style.cursor = 'auto';
  };

  return (
    <group
      position={position}
      rotation={[0, rotationY, 0]}
      onClick={handleClick}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
    >
      {/* Solid white board chassis mounted cleanly against wall */}
      <mesh geometry={geos.backingWhite} material={MATS.panelWhite} castShadow receiveShadow />

      {/* Crisp printed 5S Shadow Board graphic (white header + steel-blue tool silhouettes & sizes) */}
      <mesh geometry={geos.facePlane}>
        <meshStandardMaterial map={faceTex} roughness={0.34} metalness={0.04} />
      </mesh>

      {/* Subtle hover / active outline border */}
      {(hovered || isActive) && (
        <mesh geometry={geos.highlightFrame}>
          <meshBasicMaterial color={isActive ? 0xf59e0b : 0x38bdf8} transparent opacity={0.95} />
        </mesh>
      )}

      {/* 3D Sculpted Tools hanging directly over their painted silhouettes */}
      <mesh geometry={geos.toolsChrome} material={MATS.chromeMetal} castShadow />
      <mesh geometry={geos.toolsDark} material={MATS.darkSteel} castShadow />
      <mesh geometry={geos.toolsRed} material={MATS.accentRed} castShadow />
      <mesh geometry={geos.toolsYellow} material={MATS.safetyYellow} castShadow />
      <mesh geometry={geos.toolsWood} material={MATS.woodPallet} castShadow />

      {/* Generous invisible hitbox so clicking any part of the board or tools opens smoothly */}
      <mesh position={[0, 0, BOARD_DEPTH * 0.5 + 0.04]}>
        <boxGeometry args={[BOARD_W + 0.14, BOARD_H + 0.14, 0.14]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
});
