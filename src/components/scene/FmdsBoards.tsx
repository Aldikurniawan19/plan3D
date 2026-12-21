import { memo, useMemo, useState } from 'react';
import { ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { usePlantStore } from '../../store/usePlantStore';
import { GeometryPart, mergeTransformedGeometries } from '../../three/geometryUtils';
import { MATS, getRoundedBox } from '../../three/materials';
import { getFmdsBoardTexture } from '../../three/textures';

const BOARD_W = 3.2;
const BOARD_H = 1.8;
const BOARD_DEPTH = 0.065;
const LEG_H = 0.72;
const BOARD_CENTER_Y = LEG_H + BOARD_H / 2;

interface FmdsBoardGeos {
  panelBacking: THREE.BufferGeometry;
  silverFrame: THREE.BufferGeometry;
  darkHardware: THREE.BufferGeometry;
  facePlane: THREE.BufferGeometry;
  highlightFrame: THREE.BufferGeometry;
}

let cachedFmdsGeos: FmdsBoardGeos | null = null;

function getFmdsBoardGeos(): FmdsBoardGeos {
  if (cachedFmdsGeos) return cachedFmdsGeos;

  const legXPositions = [-BOARD_W / 2 + 0.14, 0, BOARD_W / 2 - 0.14];

  const silverParts: GeometryPart[] = [];
  const darkParts: GeometryPart[] = [];

  // 3 sturdy vertical metallic stand legs (left, center, right) matching reference image
  const legPost = getRoundedBox(0.11, LEG_H + 0.06, 0.09, 0.018, 2);
  const footBar = getRoundedBox(0.12, 0.045, 0.56, 0.012, 2);
  const footPad = getRoundedBox(0.14, 0.022, 0.14, 0.006, 1);

  for (const lx of legXPositions) {
    silverParts.push(
      { geo: legPost, pos: [lx, LEG_H / 2 + 0.01, 0] },
      { geo: footBar, pos: [lx, 0.035, 0] }
    );
    darkParts.push(
      { geo: footPad, pos: [lx, 0.011, -0.22] },
      { geo: footPad, pos: [lx, 0.011, 0.22] }
    );
  }

  // Thin brushed aluminum outer perimeter frame hugging the blue board
  const sideBar = getRoundedBox(0.055, BOARD_H + 0.07, BOARD_DEPTH + 0.022, 0.012, 2);
  const horizBar = getRoundedBox(BOARD_W + 0.09, 0.055, BOARD_DEPTH + 0.022, 0.012, 2);
  silverParts.push(
    { geo: sideBar, pos: [-BOARD_W / 2 - 0.018, BOARD_CENTER_Y, 0] },
    { geo: sideBar, pos: [BOARD_W / 2 + 0.018, BOARD_CENTER_Y, 0] },
    { geo: horizBar, pos: [0, BOARD_CENTER_Y + BOARD_H / 2 + 0.018, 0] },
    { geo: horizBar, pos: [0, BOARD_CENTER_Y - BOARD_H / 2 - 0.018, 0] }
  );

  // Rear structural stiffener bar across back of the board
  const rearBar = getRoundedBox(BOARD_W - 0.14, 0.06, 0.045, 0.01, 1);
  darkParts.push(
    { geo: rearBar, pos: [0, LEG_H + 0.25, -BOARD_DEPTH / 2 - 0.02] },
    { geo: rearBar, pos: [0, LEG_H + BOARD_H - 0.25, -BOARD_DEPTH / 2 - 0.02] }
  );

  // Subtle hover/active glowing outline border wrapping the outer perimeter of the board
  const hlSide = getRoundedBox(0.048, BOARD_H + 0.16, BOARD_DEPTH + 0.04, 0.01, 1);
  const hlHoriz = getRoundedBox(BOARD_W + 0.2, 0.048, BOARD_DEPTH + 0.04, 0.01, 1);
  const highlightFrame = mergeTransformedGeometries([
    { geo: hlSide, pos: [-BOARD_W / 2 - 0.076, BOARD_CENTER_Y, 0] },
    { geo: hlSide, pos: [BOARD_W / 2 + 0.076, BOARD_CENTER_Y, 0] },
    { geo: hlHoriz, pos: [0, BOARD_CENTER_Y + BOARD_H / 2 + 0.072, 0] },
    { geo: hlHoriz, pos: [0, BOARD_CENTER_Y - BOARD_H / 2 - 0.072, 0] },
  ]);

  const panelBacking = getRoundedBox(BOARD_W + 0.02, BOARD_H + 0.02, BOARD_DEPTH, 0.01, 2);
  panelBacking.translate(0, BOARD_CENTER_Y, 0);

  const facePlane = new THREE.PlaneGeometry(BOARD_W, BOARD_H);
  facePlane.translate(0, BOARD_CENTER_Y, BOARD_DEPTH / 2 + 0.004);

  cachedFmdsGeos = {
    panelBacking,
    silverFrame: mergeTransformedGeometries(silverParts),
    darkHardware: mergeTransformedGeometries(darkParts),
    facePlane,
    highlightFrame,
  };

  return cachedFmdsGeos;
}

const FMDS_BOARD_BLUE_MAT = new THREE.MeshPhysicalMaterial({
  color: 0x0062a6,
  roughness: 0.42,
  metalness: 0.08,
  clearcoat: 0.28,
  clearcoatRoughness: 0.34,
});

interface SingleFmdsBoardProps {
  id: 'heading' | 'rolling';
  position: [number, number, number];
  rotationY: number;
  deptLine: string;
}

const FmdsBoardUnit = memo(function FmdsBoardUnit({
  id,
  position,
  rotationY,
  deptLine,
}: SingleFmdsBoardProps) {
  const [hovered, setHovered] = useState(false);
  const isActive = usePlantStore((s) => s.fmdsBoardId === id);
  const openFmdsBoard = usePlantStore((s) => s.openFmdsBoard);

  const geos = useMemo(() => getFmdsBoardGeos(), []);
  const faceTex = useMemo(() => getFmdsBoardTexture(deptLine), [deptLine]);

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    openFmdsBoard(id);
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
      {/* Solid blue steel panel body (finished on both front & rear sides) */}
      <mesh geometry={geos.panelBacking} material={FMDS_BOARD_BLUE_MAT} castShadow receiveShadow />

      {/* 3 vertical silver stand legs, stability feet & aluminum perimeter trim */}
      <mesh geometry={geos.silverFrame} material={MATS.silverMetal} castShadow receiveShadow />

      {/* Rubber foot pads & rear stiffener rails */}
      <mesh geometry={geos.darkHardware} material={MATS.darkSteel} castShadow receiveShadow />

      {/* Subtle hover / active highlight border */}
      {(hovered || isActive) && (
        <mesh geometry={geos.highlightFrame}>
          <meshBasicMaterial color={isActive ? 0xf59e0b : 0x38bdf8} />
        </mesh>
      )}

      {/* Crisp printed FMDS / Mieruka Board front graphic */}
      <mesh geometry={geos.facePlane}>
        <meshStandardMaterial map={faceTex} roughness={0.34} metalness={0.04} />
      </mesh>

      {/* Generous invisible hitbox for effortless clicking */}
      <mesh position={[0, BOARD_CENTER_Y, 0.04]}>
        <boxGeometry args={[BOARD_W + 0.16, BOARD_H + 0.16, 0.16]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
});

/**
 * Interactive Freestanding FMDS / Mieruka Boards placed beside the rear-door empty polybox stacks,
 * standing cleanly over the "AREA COLD HEADING" and "AREA THREAD ROLLING" floor labels
 * and facing North (-Z) directly toward the production machines.
 */
export const FmdsBoards = memo(function FmdsBoards() {
  return (
    <group name="fmds-mieruka-boards">
      {/* Cold Heading Line — right beside Polybox - HD (biru) at [-3.68, 0, 19.92], facing North toward HD-1..HD-6 */}
      <FmdsBoardUnit
        id="heading"
        position={[-6.75, 0, 19.92]}
        rotationY={Math.PI}
        deptLine="Cold Heading"
      />

      {/* Thread Rolling Line — right beside Polybox - RL (hijau) at [3.68, 0, 19.92], facing North toward RL-11..RL-26 */}
      <FmdsBoardUnit
        id="rolling"
        position={[6.75, 0, 19.92]}
        rotationY={Math.PI}
        deptLine="Thread Rolling"
      />
    </group>
  );
});
