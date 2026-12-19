import { memo, useMemo } from 'react';
import * as THREE from 'three';
import { PLANT } from '../../constants/plantConfig';
import { MATS, getRoundedBox } from '../../three/materials';
import { getWallPosterTexture } from '../../three/textures';

const POSTER_W = 3.8;
const POSTER_H = 2.68;
const POSTER_Y = 5.45; // Mounted cleanly above the 5S Shadow Boards (top edge at y = 3.00)
const POSTER_Z = PLANT.maxZ - 0.14;

interface PosterSpec {
  id: string;
  x: number;
  variant: 'safetyFirst' | 'fiveS';
}

// 2 framed posters per line (SAFETY FIRST ALWAYS + 5R) symmetrically centered above each line's Shadow Board
const POSTER_LAYOUT: PosterSpec[] = [
  // Line Cold Heading back wall (West side, centered around X = -12.0)
  { id: 'hd-safety-first', x: -15.2, variant: 'safetyFirst' },
  { id: 'hd-5r', x: -8.8, variant: 'fiveS' },

  // Line Thread Rolling back wall (East side, centered around X = +12.0)
  { id: 'rl-5r', x: 8.8, variant: 'fiveS' },
  { id: 'rl-safety-first', x: 15.2, variant: 'safetyFirst' },
];

export const WallSafetyPosters = memo(function WallSafetyPosters() {
  const geos = useMemo(() => {
    const backing = getRoundedBox(POSTER_W + 0.08, POSTER_H + 0.08, 0.05, 0.02, 2);
    const face = new THREE.PlaneGeometry(POSTER_W, POSTER_H);
    return { backing, face };
  }, []);

  const textures = useMemo(
    () => ({
      safetyFirst: getWallPosterTexture('safetyFirst'),
      fiveS: getWallPosterTexture('fiveS'),
    }),
    []
  );

  return (
    <group name="wall-safety-posters">
      {POSTER_LAYOUT.map((p) => (
        <group key={p.id} position={[p.x, POSTER_Y, POSTER_Z]} rotation={[0, Math.PI, 0]}>
          {/* Solid clean backing board mounted flush on the South wall */}
          <mesh geometry={geos.backing} material={MATS.panelWhite} castShadow />

          {/* Crisp high-resolution 5S / Safety First / K3 graphic face */}
          <mesh position={[0, 0, 0.028]} geometry={geos.face}>
            <meshPhysicalMaterial
              map={textures[p.variant]}
              transparent
              alphaTest={0.05}
              roughness={0.32}
              metalness={0.04}
              clearcoat={0.28}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
});
