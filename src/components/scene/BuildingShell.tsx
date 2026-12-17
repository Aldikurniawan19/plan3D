import { memo, useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { PLANT } from '../../constants/plantConfig';
import { usePlantStore } from '../../store/usePlantStore';
import { GeometryPart, mergeTransformedGeometries } from '../../three/geometryUtils';
import { GEOS, MATS, getRoundedBox } from '../../three/materials';
import { getFloorDecalTexture, getHazardStripeTexture } from '../../three/textures';
import { createLightPoolMaterial } from '../../three/lightFx';

const WIDTH = PLANT.maxX - PLANT.minX; // 44
const DEPTH = PLANT.maxZ - PLANT.minZ; // 52
const PROD_LEN = PLANT.maxZ - PLANT.fenceZ; // 38.5
const RAW_LEN = PLANT.fenceZ - PLANT.minZ; // 13.5
const MID_Z = (PLANT.minZ + PLANT.maxZ) / 2; // -4

const TRUSS_Z_POSITIONS = (() => {
  const arr: number[] = [];
  for (let z = PLANT.minZ + 1; z <= PLANT.maxZ - 1; z += 8.4) {
    arr.push(Number(z.toFixed(2)));
  }
  return arr;
})();

const HIGHBAY_COORDS: [number, number][] = TRUSS_Z_POSITIONS.flatMap((z) =>
  [-12, 0, 12].map((lx): [number, number] => [lx, z])
);

const _lookVec = new THREE.Vector3();

interface WallEntry {
  key: 'west' | 'east' | 'north' | 'south';
  label: string;
  opacity: number;
  groupRef: React.RefObject<THREE.Group>;
  mats: THREE.MeshStandardMaterial[];
}

export const BuildingShell = memo(function BuildingShell() {
  const labelsVisible = usePlantStore((s) => s.labelsVisible);
  const { camera } = useThree();

  const roofGroupRef = useRef<THREE.Group>(null);
  const westGroupRef = useRef<THREE.Group>(null);
  const eastGroupRef = useRef<THREE.Group>(null);
  const northGroupRef = useRef<THREE.Group>(null);
  const southGroupRef = useRef<THREE.Group>(null);

  const bulbsInstRef = useRef<THREE.InstancedMesh>(null);
  const poolsInstRef = useRef<THREE.InstancedMesh>(null);

  const wallMats = useMemo(() => {
    const mk = (color: number, metalness = 0.12, roughness = 0.58, bump = true) =>
      new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness,
        bumpMap: bump ? MATS.corrugatedBumpWall : null,
        bumpScale: bump ? 0.025 : 0,
        transparent: true,
        opacity: 1,
        side: THREE.DoubleSide,
      });
    return {
      west: mk(0xe1e8f2),
      east: mk(0xe1e8f2),
      north: mk(0xd8e0ec),
      south: mk(0xd8e0ec),
      northDoor: mk(0x475569, 0.32, 0.48, true),
      southDoor: mk(0x3b4859, 0.32, 0.48, true),
      clerestory: new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        emissive: 0x93c5fd,
        emissiveIntensity: 0.25,
        roughness: 0.2,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
      }),
    };
  }, []);

  const wallStatesRef = useRef<WallEntry[]>([
    { key: 'west', label: 'Barat', opacity: 1, groupRef: westGroupRef, mats: [wallMats.west] },
    { key: 'east', label: 'Timur', opacity: 1, groupRef: eastGroupRef, mats: [wallMats.east] },
    { key: 'north', label: 'Utara', opacity: 1, groupRef: northGroupRef, mats: [wallMats.north, wallMats.northDoor] },
    { key: 'south', label: 'Selatan', opacity: 1, groupRef: southGroupRef, mats: [wallMats.south, wallMats.southDoor] },
  ]);

  const floorDecals = useMemo(
    () => [
      {
        title: 'ZONA WIRE ROD (KAWAT BAJA)',
        x: -12.0,
        z: -19.0,
        w: 12,
        h: 2.3,
        tex: getFloorDecalTexture('ZONA WIRE ROD (KAWAT BAJA)', 'Suplai Cold Heading', '#1E293B', '#F8FAFC'),
      },
      {
        title: 'ZONA BLANK BAUT',
        x: 12.0,
        z: -19.0,
        w: 12,
        h: 2.3,
        tex: getFloorDecalTexture('ZONA BLANK BAUT', 'Suplai Thread Rolling', '#1E3A8A', '#F8FAFC'),
      },
      {
        title: 'AREA COLD HEADING',
        x: -12.0,
        z: 20.0,
        w: 14,
        h: 2.4,
        tex: getFloorDecalTexture('AREA COLD HEADING (HD-11 s/d HD-36)', '18 Unit Mesin Tengfeng', '#15803D', '#FFFFFF'),
      },
      {
        title: 'AREA THREAD ROLLING',
        x: 12.0,
        z: 20.0,
        w: 14,
        h: 2.4,
        tex: getFloorDecalTexture('AREA THREAD ROLLING (RL-41 s/d RL-66)', '18 Unit Vibratory Bowl', '#0F766E', '#FFFFFF'),
      },
    ],
    []
  );

  const hazardMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        map: getHazardStripeTexture(3),
        roughness: 0.42,
        metalness: 0.08,
        clearcoat: 0.35,
      }),
    []
  );

  const highBayBulbMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: 0xfff8e7,
        emissive: new THREE.Color(1, 0.895, 0.7),
        emissiveIntensity: 4.2,
        roughness: 0.2,
        toneMapped: false,
      }),
    []
  );
  const lightPoolMat = useMemo(() => {
    const mat = createLightPoolMaterial();
    mat.opacity = 0.56;
    return mat;
  }, []);

  const eaveY = PLANT.wallH;
  const ridgeY = PLANT.wallH + 3.4;
  const halfSpan = WIDTH / 2;
  const slopeLen = Math.hypot(halfSpan, ridgeY - eaveY);
  const slopeAngle = Math.atan2(ridgeY - eaveY, halfSpan);
  const wallH = PLANT.wallH - PLANT.curbH;
  const wallY = PLANT.curbH + wallH / 2;

  // Pre-merge static architectural steel, floor markings, curbs, roof deck & trusses
  const merged = useMemo(() => {
    const curbNS = getRoundedBox(WIDTH + 0.45, PLANT.curbH, 0.38, 0.08, 2);
    const curbEW = getRoundedBox(0.38, PLANT.curbH, DEPTH + 0.45, 0.08, 2);
    const runwayWeb = getRoundedBox(0.44, 0.66, DEPTH - 0.8, 0.08, 2);
    const runwayFlange = getRoundedBox(0.64, 0.1, DEPTH - 0.8, 0.04, 2);
    const railGeo = new THREE.BoxGeometry(0.16, 0.08, DEPTH - 0.8);
    const col = getRoundedBox(0.46, PLANT.wallH, 0.46, 0.1, 3);
    const colBase = getRoundedBox(0.7, 0.16, 0.7, 0.05, 2);
    const corbel = getRoundedBox(0.52, 0.46, 0.4, 0.09, 2);
    const tieBeam = getRoundedBox(WIDTH, 0.28, 0.24, 0.07, 2);
    const rafter = getRoundedBox(slopeLen, 0.28, 0.24, 0.07, 2);
    const kingPost = getRoundedBox(0.2, ridgeY - eaveY, 0.2, 0.05, 2);
    const purlin = getRoundedBox(0.18, 0.18, DEPTH, 0.05, 2);
    const ridgeCap = getRoundedBox(0.92, 0.32, DEPTH + 0.8, 0.12, 3);
    const doorHeader = getRoundedBox(6.6, 0.28, 0.2, 0.06, 2);
    const bollardGeo = new THREE.CapsuleGeometry(0.14, 0.85, 6, 12);
    const dashGeo = new THREE.PlaneGeometry(0.12, 1.35);
    const zebraGeo = new THREE.PlaneGeometry(0.36, 1.4);
    const lineGeo = new THREE.PlaneGeometry(0.18, DEPTH - 1.5);
    const roofSlopeGeo = new THREE.PlaneGeometry(slopeLen + 0.8, DEPTH + 0.8);
    const skylightGeo = new THREE.PlaneGeometry(2.2, DEPTH - 3);

    const structSteelBlueParts: GeometryPart[] = [];
    const structDarkParts: GeometryPart[] = [];
    const structChromeParts: GeometryPart[] = [];

    for (const xBeam of [-21.2, 21.2]) {
      const yBase = PLANT.craneY - 0.45;
      structSteelBlueParts.push({ geo: runwayWeb, pos: [xBeam, yBase, MID_Z] });
      structDarkParts.push({ geo: runwayFlange, pos: [xBeam, yBase + 0.34, MID_Z] });
      structChromeParts.push({ geo: railGeo, pos: [xBeam, yBase + 0.42, MID_Z] });
      structSteelBlueParts.push({ geo: runwayFlange, pos: [xBeam, yBase - 0.34, MID_Z] });
    }

    for (const z of TRUSS_Z_POSITIONS) {
      for (const xCol of [-21.65, 21.65]) {
        structSteelBlueParts.push({ geo: col, pos: [xCol, PLANT.wallH / 2, z] });
        structDarkParts.push({ geo: colBase, pos: [xCol, 0.16, z] });
        structSteelBlueParts.push({
          geo: corbel,
          pos: [xCol + (xCol < 0 ? 0.38 : -0.38), PLANT.craneY - 0.95, z],
        });
      }
    }

    // Trusses + high-bay shades + purlins + ridge cap (inside roofGroup so auto-hide hides all!)
    const roofSteelBlueParts: GeometryPart[] = [];
    const roofShadeParts: GeometryPart[] = [];
    for (const z of TRUSS_Z_POSITIONS) {
      roofSteelBlueParts.push({ geo: tieBeam, pos: [0, eaveY, z] });
      roofSteelBlueParts.push({ geo: rafter, pos: [-halfSpan / 2, (eaveY + ridgeY) / 2, z], rot: [0, 0, slopeAngle] });
      roofSteelBlueParts.push({ geo: rafter, pos: [halfSpan / 2, (eaveY + ridgeY) / 2, z], rot: [0, 0, -slopeAngle] });
      roofSteelBlueParts.push({ geo: kingPost, pos: [0, eaveY + (ridgeY - eaveY) / 2, z] });
      for (const px of [-11, -5.5, 5.5, 11]) {
        const postH = (1 - Math.abs(px) / halfSpan) * (ridgeY - eaveY);
        const webGeo = new THREE.BoxGeometry(0.12, postH, 0.14);
        roofSteelBlueParts.push({ geo: webGeo, pos: [px, eaveY + postH / 2, z] });
      }
      for (const lx of [-12, 0, 12]) {
        roofShadeParts.push({ geo: GEOS.bellShade, pos: [lx, eaveY - 0.36, z] });
      }
    }
    for (const px of [-15, -7.5, 0, 7.5, 15]) {
      const py = eaveY + (1 - Math.abs(px) / halfSpan) * (ridgeY - eaveY);
      roofSteelBlueParts.push({ geo: purlin, pos: [px, py + 0.08, MID_Z] });
    }
    roofSteelBlueParts.push({ geo: ridgeCap, pos: [0, ridgeY + 0.26, MID_Z] });

    // Floor markings
    const whiteMarkParts: GeometryPart[] = [];
    for (let i = 0; i < 16; i++) {
      whiteMarkParts.push({ geo: dashGeo, pos: [0, 0.013, PLANT.minZ + 2.4 + i * 3.1], rot: [-Math.PI / 2, 0, 0] });
    }
    for (const zCross of [-14.2, 18.5]) {
      for (let i = -3; i <= 3; i++) {
        whiteMarkParts.push({ geo: zebraGeo, pos: [i * 0.62, 0.014, zCross], rot: [-Math.PI / 2, 0, 0] });
      }
    }

    const hazardParts: GeometryPart[] = [
      { geo: bollardGeo, pos: [-3.45, 0.55, PLANT.minZ + 0.7] },
      { geo: bollardGeo, pos: [3.45, 0.55, PLANT.minZ + 0.7] },
      { geo: bollardGeo, pos: [-3.45, 0.55, PLANT.maxZ - 0.7] },
      { geo: bollardGeo, pos: [3.45, 0.55, PLANT.maxZ - 0.7] },
    ];

    const out = {
      curbs: mergeTransformedGeometries([
        { geo: curbNS, pos: [0, PLANT.curbH / 2, PLANT.minZ] },
        { geo: curbNS, pos: [0, PLANT.curbH / 2, PLANT.maxZ] },
        { geo: curbEW, pos: [PLANT.minX, PLANT.curbH / 2, MID_Z] },
        { geo: curbEW, pos: [PLANT.maxX, PLANT.curbH / 2, MID_Z] },
      ]),
      structSteelBlue: mergeTransformedGeometries(structSteelBlueParts),
      structDark: mergeTransformedGeometries(structDarkParts),
      structChrome: mergeTransformedGeometries(structChromeParts),
      roofSteelBlue: mergeTransformedGeometries(roofSteelBlueParts),
      roofShades: mergeTransformedGeometries(roofShadeParts),
      roofDeck: mergeTransformedGeometries([
        { geo: roofSlopeGeo, pos: [-halfSpan / 2, (eaveY + ridgeY) / 2 + 0.18, MID_Z], rot: [Math.PI / 2, slopeAngle, 0] },
        { geo: roofSlopeGeo, pos: [halfSpan / 2, (eaveY + ridgeY) / 2 + 0.18, MID_Z], rot: [Math.PI / 2, -slopeAngle, 0] },
      ]),
      roofSkylights: mergeTransformedGeometries([
        {
          geo: skylightGeo,
          pos: [-8, eaveY + (1 - 8 / halfSpan) * (ridgeY - eaveY) + 0.22, MID_Z],
          rot: [Math.PI / 2, slopeAngle, 0],
        },
        {
          geo: skylightGeo,
          pos: [8, eaveY + (1 - 8 / halfSpan) * (ridgeY - eaveY) + 0.22, MID_Z],
          rot: [Math.PI / 2, -slopeAngle, 0],
        },
      ]),
      whiteMarks: mergeTransformedGeometries(whiteMarkParts),
      yellowLines: mergeTransformedGeometries([
        { geo: lineGeo, pos: [-2.25, 0.012, MID_Z], rot: [-Math.PI / 2, 0, 0] },
        { geo: lineGeo, pos: [2.25, 0.012, MID_Z], rot: [-Math.PI / 2, 0, 0] },
      ]),
      bollards: mergeTransformedGeometries(hazardParts),
      doorHeader,
    };

    railGeo.dispose();
    bollardGeo.dispose();
    dashGeo.dispose();
    zebraGeo.dispose();
    lineGeo.dispose();
    roofSlopeGeo.dispose();
    skylightGeo.dispose();

    return out;
  }, [eaveY, ridgeY, halfSpan, slopeLen, slopeAngle]);

  // Populate InstancedMeshes for 21 high-bay bulbs, beams & floor light pools
  useEffect(() => {
    const dummy = new THREE.Object3D();

    if (bulbsInstRef.current) {
      HIGHBAY_COORDS.forEach(([lx, z], i) => {
        dummy.position.set(lx, eaveY - 0.46, z);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        bulbsInstRef.current!.setMatrixAt(i, dummy.matrix);
      });
      bulbsInstRef.current.instanceMatrix.needsUpdate = true;
    }

    if (poolsInstRef.current) {
      HIGHBAY_COORDS.forEach(([lx, z], i) => {
        dummy.position.set(lx, 0.022, z);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.updateMatrix();
        poolsInstRef.current!.setMatrixAt(i, dummy.matrix);
      });
      poolsInstRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [eaveY]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const store = usePlantStore.getState();

    const cx = camera.position.x;
    const cy = camera.position.y;
    const cz = camera.position.z;

    _lookVec.set(0, 0, -1).applyQuaternion(camera.quaternion);
    const downwardness = -_lookVec.y;
    const openNames: string[] = [];

    for (const w of wallStatesRef.current) {
      let shouldHide = false;
      if (store.wallMode === 'open') {
        shouldHide = true;
      } else if (store.wallMode === 'closed') {
        shouldHide = false;
      } else {
        if (w.key === 'west' && cx < PLANT.minX + 10.0) shouldHide = true;
        if (w.key === 'east' && cx > PLANT.maxX - 10.0) shouldHide = true;
        if (w.key === 'north' && cz < PLANT.minZ + 10.0) shouldHide = true;
        if (w.key === 'south' && cz > PLANT.maxZ - 10.0) shouldHide = true;
        if (cy > 11.5) {
          if (w.key === 'west' && cx < 0) shouldHide = true;
          if (w.key === 'east' && cx > 0) shouldHide = true;
          if (w.key === 'north' && cz < -4) shouldHide = true;
          if (w.key === 'south' && cz > -4) shouldHide = true;
        }
        if (downwardness > 0.92) shouldHide = true;
      }

      const targetOpacity = shouldHide ? 0.0 : 1.0;
      w.opacity += (targetOpacity - w.opacity) * Math.min(1, dt * 10);
      if (Math.abs(w.opacity - targetOpacity) < 0.02) w.opacity = targetOpacity;

      if (w.groupRef.current) {
        w.groupRef.current.visible = w.opacity > 0.03;
      }
      for (const m of w.mats) {
        m.opacity = w.opacity;
        m.depthWrite = w.opacity > 0.85;
      }

      if (shouldHide) openNames.push(w.label);
    }

    const badgeText =
      store.wallMode === 'closed'
        ? 'Sisi Terbuka: Tertutup'
        : openNames.length === 4
          ? 'Sisi Terbuka: Semua'
          : openNames.length > 0
            ? `Sisi Terbuka: ${openNames.join(', ')}`
            : 'Sisi Terbuka: Dalam';
    store.setWallCutawayLabel(badgeText);

    if (roofGroupRef.current) {
      if (store.roofMode === 'open') {
        roofGroupRef.current.visible = false;
      } else if (store.roofMode === 'closed') {
        roofGroupRef.current.visible = true;
      } else {
        roofGroupRef.current.visible = !(cy > 9.4 || downwardness > 0.62);
      }
    }
  });

  return (
    <group name="building-shell">
      {/* Outer Ground Yard */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.08, -4]} receiveShadow>
        <planeGeometry args={[220, 220]} />
        <meshStandardMaterial color={0x111a2e} roughness={0.92} />
      </mesh>

      {/* Exterior Concrete Apron */}
      <mesh position={[0, -0.055, MID_Z]} receiveShadow>
        <boxGeometry args={[WIDTH + 5.0, 0.08, DEPTH + 6.0]} />
        <meshStandardMaterial color={0x1e293b} roughness={0.86} />
      </mesh>

      {/* Production & Raw Floors */}
      <mesh position={[0, -0.05, (PLANT.fenceZ + PLANT.maxZ) / 2]} material={MATS.floorProd} receiveShadow>
        <boxGeometry args={[WIDTH, 0.1, PROD_LEN]} />
      </mesh>
      <mesh position={[0, -0.05, (PLANT.minZ + PLANT.fenceZ) / 2]} material={MATS.floorRaw} receiveShadow>
        <boxGeometry args={[WIDTH, 0.1, RAW_LEN]} />
      </mesh>

      {/* Central Logistics Aisle & Merged Markings */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, MID_Z]} material={MATS.aisleGrey} receiveShadow>
        <planeGeometry args={[4.4, DEPTH - 1.5]} />
      </mesh>
      <mesh geometry={merged.yellowLines} material={MATS.safetyYellow} />
      <mesh geometry={merged.whiteMarks} material={MATS.panelWhite} />

      {/* Merged Concrete Curbs, Columns, Runway & Bollards */}
      <mesh geometry={merged.curbs} material={MATS.curbConcrete} receiveShadow />
      <mesh geometry={merged.structSteelBlue} material={MATS.steelBlue} castShadow />
      <mesh geometry={merged.structDark} material={MATS.darkSteel} />
      <mesh geometry={merged.structChrome} material={MATS.chromeMetal} />
      <mesh geometry={merged.bollards} material={hazardMat} castShadow />

      {/* 4-SIDED AUTO-CUTAWAY CORRUGATED WALLS */}
      <group ref={westGroupRef}>
        <mesh position={[PLANT.minX, wallY - 0.6, MID_Z]} material={wallMats.west}>
          <boxGeometry args={[0.22, wallH - 1.2, DEPTH]} />
        </mesh>
        <mesh position={[PLANT.minX, PLANT.wallH - 0.6, MID_Z]} material={wallMats.clerestory}>
          <boxGeometry args={[0.14, 1.15, DEPTH - 1]} />
        </mesh>
      </group>

      <group ref={eastGroupRef}>
        <mesh position={[PLANT.maxX, wallY - 0.6, MID_Z]} material={wallMats.east}>
          <boxGeometry args={[0.22, wallH - 1.2, DEPTH]} />
        </mesh>
        <mesh position={[PLANT.maxX, PLANT.wallH - 0.6, MID_Z]} material={wallMats.clerestory}>
          <boxGeometry args={[0.14, 1.15, DEPTH - 1]} />
        </mesh>
      </group>

      <group ref={northGroupRef}>
        <mesh position={[0, wallY, PLANT.minZ]} material={wallMats.north}>
          <boxGeometry args={[WIDTH, wallH, 0.22]} />
        </mesh>
        <mesh position={[0, 2.3 + PLANT.curbH, PLANT.minZ + 0.06]} material={wallMats.northDoor}>
          <boxGeometry args={[6.2, 4.6, 0.32]} />
        </mesh>
        <mesh position={[0, 4.78 + PLANT.curbH, PLANT.minZ + 0.18]} geometry={merged.doorHeader} material={hazardMat} />
      </group>

      <group ref={southGroupRef}>
        <mesh position={[0, wallY, PLANT.maxZ]} material={wallMats.south}>
          <boxGeometry args={[WIDTH, wallH, 0.22]} />
        </mesh>
        <mesh position={[0, 2.2 + PLANT.curbH, PLANT.maxZ - 0.06]} material={wallMats.southDoor}>
          <boxGeometry args={[5.6, 4.4, 0.32]} />
        </mesh>
        <mesh position={[0, 4.58 + PLANT.curbH, PLANT.maxZ - 0.18]} geometry={merged.doorHeader} material={hazardMat} />
      </group>

      {/* MERGED ROOF, TRUSSES & INSTANCED HIGH-BAY FIXTURES */}
      <group ref={roofGroupRef}>
        <mesh geometry={merged.roofSteelBlue} material={MATS.steelBlue} />
        <mesh geometry={merged.roofShades} material={MATS.darkSteel} />
        <mesh geometry={merged.roofDeck} material={MATS.roofPanel} />
        <mesh geometry={merged.roofSkylights} material={MATS.skylight} />

        <instancedMesh
          ref={bulbsInstRef}
          args={[undefined, undefined, HIGHBAY_COORDS.length]}
          material={highBayBulbMat}
        >
          <sphereGeometry args={[0.32, 14, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
        </instancedMesh>
      </group>

      {/* INSTANCED FLOOR LIGHT POOLS (Always visible even when roof auto-hides) */}
      <instancedMesh
        ref={poolsInstRef}
        args={[undefined, undefined, HIGHBAY_COORDS.length]}
        material={lightPoolMat}
        renderOrder={1}
      >
        <planeGeometry args={[7.5, 7.5]} />
      </instancedMesh>

      {/* FLOOR ZONE DECALS */}
      <group visible={labelsVisible}>
        {floorDecals.map((d) => (
          <mesh key={d.title} rotation={[-Math.PI / 2, 0, 0]} position={[d.x, 0.018, d.z]}>
            <planeGeometry args={[d.w, d.h]} />
            <meshBasicMaterial map={d.tex} transparent opacity={0.93} />
          </mesh>
        ))}
      </group>
    </group>
  );
});
