import { memo, useMemo } from 'react';
import * as THREE from 'three';
import { GeometryPart, mergeTransformedGeometries } from '../../../three/geometryUtils';
import { MATS, getRoundedBox } from '../../../three/materials';
import {
  getTcDividerQuotePosterTexture,
  getTcShoeRulePlacardTexture,
} from '../../../three/textures';

interface ShoeRackGeos {
  silverPipe: THREE.BufferGeometry;
  royalBlue: THREE.BufferGeometry;
  yellowLines: THREE.BufferGeometry;
  sandalBeige: THREE.BufferGeometry;
  shoeBlack: THREE.BufferGeometry;
  shoeBrown: THREE.BufferGeometry;
  whitePot: THREE.BufferGeometry;
  pebbles: THREE.BufferGeometry;
  grassMat: THREE.BufferGeometry;
  greenLeaf: THREE.BufferGeometry;
  pinkLeaf: THREE.BufferGeometry;
}

let cachedSrGeos: ShoeRackGeos | null = null;

function pushPottedPlant(
  whitePot: GeometryPart[],
  pebbles: GeometryPart[],
  leafTarget: GeometryPart[],
  cx: number,
  cz: number,
  scale = 1
) {
  whitePot.push({
    geo: new THREE.CylinderGeometry(0.145 * scale, 0.11 * scale, 0.25 * scale, 12),
    pos: [cx, 0.14 * scale, cz],
  });
  pebbles.push({
    geo: new THREE.CylinderGeometry(0.132 * scale, 0.132 * scale, 0.03 * scale, 12),
    pos: [cx, 0.255 * scale, cz],
  });
  const leafAngles = [0, 0.9, 1.8, 2.7, 3.6, 4.5, 5.4];
  leafAngles.forEach((a, idx) => {
    const r = (0.1 + (idx % 2) * 0.055) * scale;
    const h = (0.4 + (idx % 3) * 0.09) * scale;
    leafTarget.push({
      geo: getRoundedBox(0.13 * scale, 0.018 * scale, 0.18 * scale, 0.008 * scale, 1),
      pos: [cx + Math.cos(a) * r, h, cz + Math.sin(a) * r],
      rot: [0.42 * Math.sin(a), -a, -0.42 * Math.cos(a)],
    });
  });
}

function getShoeRackGeos(): ShoeRackGeos {
  if (cachedSrGeos) return cachedSrGeos;

  const silverPipe: GeometryPart[] = [];
  const royalBlue: GeometryPart[] = [];
  const yellowLines: GeometryPart[] = [];
  const sandalBeige: GeometryPart[] = [];
  const shoeBlack: GeometryPart[] = [];
  const shoeBrown: GeometryPart[] = [];
  const whitePot: GeometryPart[] = [];
  const pebbles: GeometryPart[] = [];
  const grassMat: GeometryPart[] = [];
  const greenLeaf: GeometryPart[] = [];
  const pinkLeaf: GeometryPart[] = [];

  // 3-Bay Silver Aluminum-Pipe Shoe & Sandal Rack immediately West of Center Portal (X: -7.12 .. -2.96, Z = +0.16 .. +0.66)
  const rkMinX = -7.12;
  const rkMaxX = -2.96;
  const rkW = rkMaxX - rkMinX; // 4.16 m
  const rkCx = (rkMinX + rkMaxX) / 2; // -5.04
  const zBack = 0.22;
  const zFront = 0.64;
  const zMid = (zBack + zFront) / 2; // 0.43

  // Royal-Blue Backboard Panel flush on the white dividing wall behind the rack
  royalBlue.push({ geo: getRoundedBox(rkW + 0.06, 1.12, 0.035, 0.008, 1), pos: [rkCx, 0.64, 0.155] });

  // Yellow 5S Floor Tape Perimeter framing the Shoe Rack bay (matching Photo!)
  yellowLines.push(
    { geo: getRoundedBox(rkW + 0.24, 0.018, 0.075, 0.003, 1), pos: [rkCx, 0.012, 0.82] },
    { geo: getRoundedBox(0.075, 0.018, 0.72, 0.003, 1), pos: [rkMinX - 0.1, 0.012, 0.48] },
    { geo: getRoundedBox(0.075, 0.018, 0.72, 0.003, 1), pos: [rkMaxX + 0.1, 0.012, 0.48] }
  );

  // 4 Vertical Pipe Leg Pairs (creating 3 equal bays) + Horizontal Support Rails for 2 Tiers
  const legH = 0.74;
  const legGeo = new THREE.CylinderGeometry(0.015, 0.015, legH, 8);
  const footGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.026, 8);
  const depthBar = new THREE.CylinderGeometry(0.014, 0.014, zFront - zBack, 8);
  const longBar = new THREE.CylinderGeometry(0.014, 0.014, rkW, 8);

  const postXs = [rkMinX, rkMinX + rkW / 3, rkMinX + (rkW * 2) / 3, rkMaxX];
  for (const px of postXs) {
    for (const pz of [zBack, zFront]) {
      silverPipe.push({ geo: legGeo, pos: [px, legH / 2, pz] });
      shoeBlack.push({ geo: footGeo, pos: [px, 0.016, pz] });
    }
    for (const ry of [0.22, 0.42, 0.68]) {
      silverPipe.push({ geo: depthBar, pos: [px, ry, zMid], rot: [Math.PI / 2, 0, 0] });
    }
  }
  // Twin parallel shelf bars on Lower Tier (y = 0.28) and Upper Tier (y = 0.64) + Front rim rail
  for (const ry of [0.28, 0.64]) {
    silverPipe.push(
      { geo: longBar, pos: [rkCx, ry, zBack + 0.09], rot: [0, 0, Math.PI / 2] },
      { geo: longBar, pos: [rkCx, ry, zFront - 0.09], rot: [0, 0, Math.PI / 2] }
    );
  }
  silverPipe.push(
    { geo: longBar, pos: [rkCx, 0.72, zBack], rot: [0, 0, Math.PI / 2] },
    { geo: longBar, pos: [rkCx, 0.16, zBack], rot: [0, 0, Math.PI / 2] }
  );

  // UPPER TIER (y = 0.67): Neat row of light-grey/beige indoor slippers/sandals lined up in pairs!
  const sandalPairXs = [-6.82, -6.42, -6.02, -5.52, -5.12, -4.72, -4.18, -3.78, -3.32];
  for (const sx of sandalPairXs) {
    for (const dx of [-0.075, 0.075]) {
      // Sole + arched forefoot strap
      sandalBeige.push(
        { geo: getRoundedBox(0.095, 0.028, 0.25, 0.01, 1), pos: [sx + dx, 0.672, zMid + 0.02] },
        { geo: getRoundedBox(0.096, 0.05, 0.095, 0.018, 2), pos: [sx + dx, 0.702, zMid + 0.05] }
      );
    }
  }

  // LOWER TIER (y = 0.31): Neat row of Black & Brown Safety Shoes/Boots in pairs!
  const shoeSlots: Array<{ x: number; brown?: boolean }> = [
    { x: -6.78 },
    { x: -6.34 },
    { x: -5.45, brown: true },
    { x: -4.92 },
    { x: -4.15 },
    { x: -3.55 },
  ];
  for (const slot of shoeSlots) {
    const target = slot.brown ? shoeBrown : shoeBlack;
    for (const dx of [-0.085, 0.085]) {
      target.push(
        { geo: getRoundedBox(0.105, 0.085, 0.27, 0.024, 2), pos: [slot.x + dx, 0.34, zMid + 0.02] },
        { geo: getRoundedBox(0.098, 0.1, 0.12, 0.022, 2), pos: [slot.x + dx, 0.405, zMid - 0.05] }
      );
    }
  }

  // POTTED ORNAMENTAL PLANTS (Photo left & right of shoe rack!)
  // 1 Pink/Red-Leaf Caladium plant right beside the left green portal pillar (X = -2.62)
  grassMat.push({ geo: getRoundedBox(0.46, 0.016, 0.46, 0.004, 1), pos: [-2.62, 0.014, 0.44] });
  pushPottedPlant(whitePot, pebbles, pinkLeaf, -2.62, 0.44, 1.0);

  // 3 Green-Leaf Ornamental Plants on green grass mat immediately West of Shoe Rack (X = -7.62, -8.22, -8.82)
  grassMat.push({ geo: getRoundedBox(1.86, 0.016, 0.56, 0.005, 1), pos: [-8.22, 0.014, 0.44] });
  pushPottedPlant(whitePot, pebbles, greenLeaf, -7.62, 0.44, 1.02);
  pushPottedPlant(whitePot, pebbles, greenLeaf, -8.22, 0.44, 0.94);
  pushPottedPlant(whitePot, pebbles, greenLeaf, -8.82, 0.44, 0.98);

  cachedSrGeos = {
    silverPipe: mergeTransformedGeometries(silverPipe),
    royalBlue: mergeTransformedGeometries(royalBlue),
    yellowLines: mergeTransformedGeometries(yellowLines),
    sandalBeige: mergeTransformedGeometries(sandalBeige),
    shoeBlack: mergeTransformedGeometries(shoeBlack),
    shoeBrown: mergeTransformedGeometries(shoeBrown),
    whitePot: mergeTransformedGeometries(whitePot),
    pebbles: mergeTransformedGeometries(pebbles),
    grassMat: mergeTransformedGeometries(grassMat),
    greenLeaf: mergeTransformedGeometries(greenLeaf),
    pinkLeaf: mergeTransformedGeometries(pinkLeaf),
  };

  return cachedSrGeos;
}

/**
 * Shoe & Sandal Rack, Potted Plants, and Framed Motivational Quote Posters mounted on the South face
 * of the center dividing wall immediately West of the green Training Center portal (matching Photo).
 */
export const TrainingDividerShoeRack = memo(function TrainingDividerShoeRack() {
  const geos = useMemo(() => getShoeRackGeos(), []);

  const tex = useMemo(
    () => ({
      quoteIlmu: getTcDividerQuotePosterTexture('ilmu'),
      quoteEinstein: getTcDividerQuotePosterTexture('einstein'),
      shoeRule: getTcShoeRulePlacardTexture(),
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
      sandalBeige: new THREE.MeshStandardMaterial({
        color: 0x9ca3af,
        roughness: 0.72,
      }),
      shoeBrown: new THREE.MeshStandardMaterial({
        color: 0x452c1e,
        roughness: 0.68,
      }),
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
    }),
    []
  );

  return (
    <group name="tc-divider-shoe-rack">
      {/* Merged Shoe Rack, Slippers, Safety Shoes & Ornamental Potted Plants */}
      <mesh geometry={geos.yellowLines} material={MATS.safetyYellow} receiveShadow />
      <mesh geometry={geos.grassMat} material={mats.grassMat} receiveShadow />
      <mesh geometry={geos.royalBlue} material={mats.royalBlue} castShadow receiveShadow />
      <mesh geometry={geos.silverPipe} material={MATS.silverMetal} castShadow receiveShadow />
      <mesh geometry={geos.sandalBeige} material={mats.sandalBeige} castShadow />
      <mesh geometry={geos.shoeBlack} material={MATS.darkSteel} castShadow />
      <mesh geometry={geos.shoeBrown} material={mats.shoeBrown} castShadow />
      <mesh geometry={geos.whitePot} material={MATS.panelWhite} castShadow receiveShadow />
      <mesh geometry={geos.pebbles} material={MATS.silverMetal} />
      <mesh geometry={geos.greenLeaf} material={mats.greenLeaf} castShadow />
      <mesh geometry={geos.pinkLeaf} material={mats.pinkLeaf} castShadow />

      {/* 3 White "ATURAN PENEMPATAN SANDAL & SEPATU" Instruction Placards along top of blue backboard */}
      {[-6.42, -5.04, -3.66].map((px, i) => (
        <mesh key={`shoe-rule-${i}`} position={[px, 1.0, 0.178]}>
          <planeGeometry args={[0.42, 0.28]} />
          <meshStandardMaterial map={tex.shoeRule} roughness={0.32} />
        </mesh>
      ))}

      {/* 2 Framed Motivational Quote Posters high on White Dividing Wall (facing South +Z) */}
      {/* Left Poster: Imam Syafi'i "ILMU ITU BUKAN APA YANG DIHAFAL..." */}
      <group position={[-6.72, 2.48, 0.155]}>
        <mesh material={MATS.silverMetal} castShadow>
          <boxGeometry args={[0.88, 1.18, 0.04]} />
        </mesh>
        <mesh position={[0, 0, 0.024]}>
          <planeGeometry args={[0.82, 1.12]} />
          <meshStandardMaterial map={tex.quoteIlmu} roughness={0.22} metalness={0.08} />
        </mesh>
      </group>

      {/* Right Poster: Albert Einstein "Tidak penting untuk menjadi orang yg sukses..." */}
      <group position={[-4.42, 2.48, 0.155]}>
        <mesh material={MATS.silverMetal} castShadow>
          <boxGeometry args={[0.78, 1.08, 0.04]} />
        </mesh>
        <mesh position={[0, 0, 0.024]}>
          <planeGeometry args={[0.72, 1.02]} />
          <meshStandardMaterial map={tex.quoteEinstein} roughness={0.22} metalness={0.08} />
        </mesh>
      </group>
    </group>
  );
});
