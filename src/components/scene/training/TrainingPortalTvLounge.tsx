import { memo, useMemo, useState } from 'react';
import * as THREE from 'three';
import { GeometryPart, mergeTransformedGeometries } from '../../../three/geometryUtils';
import { MATS, getRoundedBox } from '../../../three/materials';
import {
  getTcBigTvWelcomeTexture,
  getTcBlueGalleryBoardTexture,
} from '../../../three/textures';

interface TvLoungeGeos {
  grassMat: THREE.BufferGeometry;
  whitePot: THREE.BufferGeometry;
  pebbles: THREE.BufferGeometry;
  greenLeaf: THREE.BufferGeometry;
  pinkLeaf: THREE.BufferGeometry;
}

let cachedTlGeos: TvLoungeGeos | null = null;

function pushPot(
  whitePot: GeometryPart[],
  pebbles: GeometryPart[],
  leafTarget: GeometryPart[],
  cx: number,
  cz: number,
  scale = 1
) {
  whitePot.push({
    geo: new THREE.CylinderGeometry(0.145 * scale, 0.11 * scale, 0.25 * scale, 12),
    pos: [cx, 0.135 * scale, cz],
  });
  pebbles.push({
    geo: new THREE.CylinderGeometry(0.132 * scale, 0.132 * scale, 0.03 * scale, 12),
    pos: [cx, 0.25 * scale, cz],
  });
  const angles = [0, 0.85, 1.7, 2.55, 3.4, 4.25, 5.1, 5.85];
  angles.forEach((a, idx) => {
    const r = (0.1 + (idx % 2) * 0.06) * scale;
    const h = (0.39 + (idx % 3) * 0.095) * scale;
    leafTarget.push({
      geo: getRoundedBox(0.13 * scale, 0.018 * scale, 0.18 * scale, 0.008 * scale, 1),
      pos: [cx + Math.cos(a) * r, h, cz + Math.sin(a) * r],
      rot: [0.4 * Math.sin(a), -a, -0.4 * Math.cos(a)],
    });
  });
}

function getTvLoungeGeos(): TvLoungeGeos {
  if (cachedTlGeos) return cachedTlGeos;

  const grassMat: GeometryPart[] = [];
  const whitePot: GeometryPart[] = [];
  const pebbles: GeometryPart[] = [];
  const greenLeaf: GeometryPart[] = [];
  const pinkLeaf: GeometryPart[] = [];

  // 1. CONTINUOUS L-SHAPED GREEN ARTIFICIAL GRASS MAT ALONG NORTH DIVIDING WALL & EAST OUTER WALL (Photo!)
  grassMat.push(
    // North leg: from right green portal pillar (X = 2.32) all the way to East corner (X = 13.78)
    { geo: getRoundedBox(11.46, 0.018, 0.62, 0.004, 1), pos: [8.05, 0.014, 0.44] },
    // East leg: turning South from corner (Z = 0.44) along East wall up to Robot Cell back (Z = 4.35)
    { geo: getRoundedBox(0.62, 0.018, 3.92, 0.004, 1), pos: [13.47, 0.014, 2.38] }
  );

  // 2. LUSH L-SHAPED ROW OF POTTED ORNAMENTAL PLANTS (White pots with pebbles, large & small alternating — Photo!)
  // Pink/Red Caladium tucked right behind the big rolling TV stand
  pushPot(whitePot, pebbles, pinkLeaf, 5.15, 0.46, 1.08);
  // Row of green ornamental plants along the North dividing wall (X = 6.0 .. 13.35)
  const northPots: Array<[number, number, number]> = [
    [5.85, 0.46, 0.65],
    [6.35, 0.46, 1.05],
    [6.92, 0.46, 0.96],
    [7.48, 0.46, 1.08],
    [8.08, 0.46, 0.92],
    [8.68, 0.46, 1.06],
    [9.35, 0.46, 0.98],
    [10.02, 0.46, 1.04],
    [10.72, 0.46, 0.94],
    [11.42, 0.46, 1.06],
    [12.15, 0.46, 0.96],
    [12.88, 0.46, 1.02],
  ];
  for (const [px, pz, sc] of northPots) {
    pushPot(whitePot, pebbles, greenLeaf, px, pz, sc);
  }
  // Row of green ornamental plants turning South along the East outer wall beneath "About SAGA Wish Key" board
  const eastPots: Array<[number, number, number]> = [
    [13.42, 0.95, 1.04],
    [13.42, 1.55, 0.56],
    [13.42, 2.15, 1.02],
    [13.42, 2.82, 0.6],
    [13.42, 3.45, 1.06],
    [13.42, 4.05, 0.98],
  ];
  for (const [px, pz, sc] of eastPots) {
    pushPot(whitePot, pebbles, greenLeaf, px, pz, sc);
  }

  cachedTlGeos = {
    grassMat: mergeTransformedGeometries(grassMat),
    whitePot: mergeTransformedGeometries(whitePot),
    pebbles: mergeTransformedGeometries(pebbles),
    greenLeaf: mergeTransformedGeometries(greenLeaf),
    pinkLeaf: mergeTransformedGeometries(pinkLeaf),
  };

  return cachedTlGeos;
}

/**
 * Large 85" Rolling Presentation TV Stand, Viewing Window, Blue Gallery Boards ("Training Activity" &
 * "About SAGA Wish Key"), and L-Shaped Potted Plant Border situated right beside the East green portal
 * pillar ("SHARE COMMENT") between the center dividing wall and the Robot Cell (matching Photo).
 */
export const TrainingPortalTvLounge = memo(function TrainingPortalTvLounge() {
  const geos = useMemo(() => getTvLoungeGeos(), []);
  const [tvOn, setTvOn] = useState(false);
  const [tvHovered, setTvHovered] = useState(false);

  const tex = useMemo(
    () => ({
      boardActivity: getTcBlueGalleryBoardTexture('activity'),
      boardAbout: getTcBlueGalleryBoardTexture('about'),
      tvWelcome: getTcBigTvWelcomeTexture(),
    }),
    []
  );

  const mats = useMemo(
    () => ({
      grassMat: new THREE.MeshStandardMaterial({
        color: 0x14532d,
        roughness: 0.92,
      }),
      greenLeaf: new THREE.MeshStandardMaterial({
        color: 0x166534,
        roughness: 0.48,
      }),
      pinkLeaf: new THREE.MeshStandardMaterial({
        color: 0xbe6472,
        roughness: 0.48,
      }),
      standGlossBlack: new THREE.MeshPhysicalMaterial({
        color: 0x0f172a,
        roughness: 0.18,
        metalness: 0.35,
        clearcoat: 0.85,
        clearcoatRoughness: 0.14,
      }),
      tvScreenOff: new THREE.MeshPhysicalMaterial({
        color: 0x1c2128,
        roughness: 0.24,
        metalness: 0.15,
        clearcoat: 0.65,
        clearcoatRoughness: 0.22,
      }),
    }),
    []
  );

  return (
    <group name="tc-portal-tv-lounge">
      {/* Merged L-Shaped Artificial Grass Mat & Potted Plants */}
      <mesh geometry={geos.grassMat} material={mats.grassMat} receiveShadow />
      <mesh geometry={geos.whitePot} material={MATS.panelWhite} castShadow receiveShadow />
      <mesh geometry={geos.pebbles} material={MATS.silverMetal} />
      <mesh geometry={geos.greenLeaf} material={mats.greenLeaf} castShadow />
      <mesh geometry={geos.pinkLeaf} material={mats.pinkLeaf} castShadow />

      {/* LARGE 85" PRESENTATION TV ON ROLLING GLOSSY-BLACK WHEELED STAND (Right beside green SHARE COMMENT pillar!) */}
      <group
        name="tc-big-rolling-tv"
        position={[4.05, 0, 1.02]}
        rotation={[0, -0.14, 0]}
        onClick={(e) => {
          e.stopPropagation();
          setTvOn((on) => !on);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setTvHovered(true);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setTvHovered(false);
          document.body.style.cursor = 'auto';
        }}
      >
        {/* Base Glossy-Black Steel Shelf + 4 Red-Rimmed Swivel Caster Wheels */}
        <mesh position={[0, 0.12, 0]} material={mats.standGlossBlack} castShadow receiveShadow>
          <boxGeometry args={[1.48, 0.055, 0.78]} />
        </mesh>
        {[
          [-0.66, -0.32],
          [0.66, -0.32],
          [-0.66, 0.32],
          [0.66, 0.32],
        ].map(([wx, wz], i) => (
          <group key={`tv-wheel-${i}`} position={[wx, 0.048, wz]}>
            <mesh rotation={[0, 0, Math.PI / 2]} material={MATS.accentRed} castShadow>
              <cylinderGeometry args={[0.045, 0.045, 0.032, 12]} />
            </mesh>
            <mesh position={[0, 0.042, 0]} material={MATS.silverMetal}>
              <boxGeometry args={[0.048, 0.036, 0.048]} />
            </mesh>
          </group>
        ))}

        {/* White 4-Socket Power Strip resting on lower stand shelf (Photo!) */}
        <mesh position={[0.16, 0.17, 0.16]} rotation={[0, 0.18, 0]} material={MATS.panelWhite}>
          <boxGeometry args={[0.32, 0.04, 0.09]} />
        </mesh>

        {/* Twin Heavy Angled A-Frame Black Vertical Support Columns */}
        {[-0.44, 0.44].map((cx, i) => (
          <group key={`tv-col-${i}`}>
            {/* Main vertical back post supporting TV mount */}
            <mesh position={[cx, 0.96, -0.1]} material={mats.standGlossBlack} castShadow>
              <boxGeometry args={[0.08, 1.66, 0.09]} />
            </mesh>
            {/* Front angled support leg rising to middle AV equipment shelf */}
            <mesh position={[cx, 0.44, 0.14]} rotation={[-0.22, 0, 0]} material={mats.standGlossBlack} castShadow>
              <boxGeometry args={[0.065, 0.66, 0.065]} />
            </mesh>
          </group>
        ))}

        {/* Middle Glossy-Black AV Shelf + Black Mini-PC / Media Box on top (Photo!) */}
        <mesh position={[0, 0.76, 0.06]} material={mats.standGlossBlack} castShadow receiveShadow>
          <boxGeometry args={[1.18, 0.04, 0.44]} />
        </mesh>
        <mesh position={[-0.14, 0.815, 0.08]} material={MATS.darkSteel} castShadow>
          <boxGeometry args={[0.34, 0.065, 0.24]} />
        </mesh>

        {/* HUGE 85" SLIM-BEZEL MATTE-BLACK TV MONITOR (2.14 m wide x 1.24 m tall) */}
        <group position={[0, 1.66, -0.02]}>
          {/* Outer TV Cabinet Bezel */}
          <mesh material={tvHovered ? MATS.steelBlue : mats.standGlossBlack} castShadow>
            <boxGeometry args={[2.16, 1.26, 0.075]} />
          </mesh>
          {/* Matte-Black Screen Surface (Click TV to power ON/OFF welcome slide!) */}
          {tvOn ? (
            <mesh position={[0, 0, 0.042]}>
              <planeGeometry args={[2.06, 1.16]} />
              <meshStandardMaterial
                map={tex.tvWelcome}
                emissive="#ffffff"
                emissiveMap={tex.tvWelcome}
                emissiveIntensity={0.62}
                roughness={0.18}
              />
            </mesh>
          ) : (
            <mesh position={[0, 0, 0.042]} material={mats.tvScreenOff}>
              <planeGeometry args={[2.06, 1.16]} />
            </mesh>
          )}
          {/* Tiny Standby/Power Indicator LED dot on bottom-right bezel */}
          <mesh position={[0.96, -0.6, 0.042]}>
            <sphereGeometry args={[0.012, 8, 8]} />
            <meshStandardMaterial
              color={tvOn ? '#22c55e' : '#ef4444'}
              emissive={tvOn ? '#22c55e' : '#ef4444'}
              emissiveIntensity={2.2}
              toneMapped={false}
            />
          </mesh>
        </group>
      </group>

      {/* BLUE GALLERY BOARDS WRAPPED AROUND NORTH-EAST CORNER (Facing into Training Mesin Alcove — Photo!) */}
      {/* Board 1 on North Dividing Wall: "Training Activity" (4x4 photo grid) */}
      <mesh position={[10.45, 1.88, 0.145]}>
        <planeGeometry args={[2.38, 1.54]} />
        <meshStandardMaterial map={tex.boardActivity} roughness={0.34} />
      </mesh>

      {/* Board 2 on East Outer Wall: "About SAGA Wish Key" (4x6 wide gallery & org chart board) */}
      <mesh position={[13.75, 1.88, 2.48]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[3.68, 1.44]} />
        <meshStandardMaterial map={tex.boardAbout} roughness={0.34} />
      </mesh>
    </group>
  );
});
