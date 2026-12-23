import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { PLANT } from '../../constants/plantConfig';
import { simRuntime, usePlantStore } from '../../store/usePlantStore';
import { GeometryPart, mergeTransformedGeometries } from '../../three/geometryUtils';
import { GEOS, MATS, getRoundedBox } from '../../three/materials';
import { getFloorDecalTexture, getHazardStripeTexture, getSignTexture } from '../../three/textures';
import { createLightPoolMaterial } from '../../three/lightFx';
import { ShadowBoardUnit } from './ShadowBoards';
import { WallSafetyPosters } from './WallSafetyPosters';

const WIDTH = PLANT.maxX - PLANT.minX; // 44
const DEPTH = PLANT.maxZ - PLANT.minZ; // 52
const PROD_LEN = PLANT.maxZ - PLANT.fenceZ; // 38.5
const RAW_LEN = PLANT.fenceZ - PLANT.minZ; // 13.5
const MID_Z = (PLANT.minZ + PLANT.maxZ) / 2; // -4

// Raw Material Room East (right) wall truck loading door — centered cleanly in the truss bay between Z=-45.8 and Z=-54.2
const RAW_EAST_DOOR_Z = -50.5;
const RAW_EAST_DOOR_W = 5.8;
const RAW_EAST_DOOR_H = 4.8;
// Spacious drive-in truck loading lane behind the right 5x10 wire rod stacks (stops before center North door at X=0)
const TRUCK_LANE_Z = -51.8;
const TRUCK_LANE_W = 8.0;
const TRUCK_LANE_MIN_X = 2.6;
const TRUCK_LANE_MAX_X = PLANT.maxX - 0.2;

// East-West cross-road along the South side of the yellow fence (T-junction)
const CROSS_Z = -15.15;
const CROSS_W = 2.1;
const MAIN_AISLE_W = 4.4;
const AISLE_SOUTH_Z = PLANT.maxZ - 0.75; // 21.25
const CROSS_NORTH_Z = CROSS_Z - CROSS_W / 2; // -16.20
const CROSS_SOUTH_Z = CROSS_Z + CROSS_W / 2; // -14.10
const SIDE_EDGE_X = PLANT.maxX - 0.2; // 21.80
const LINE_THICK = 0.18;

// Anchored to production columns (13.0, 4.6, -3.8, -12.2) and extending cleanly North across expanded Raw Material Room
const TRUSS_Z_POSITIONS = (() => {
  const arr: number[] = [];
  for (let z = 13.0; z >= PLANT.minZ + 1.5; z -= 8.4) {
    arr.push(Number(z.toFixed(2)));
  }
  arr.reverse();
  return arr;
})();

const HIGHBAY_COORDS: [number, number][] = TRUSS_Z_POSITIONS.flatMap((z) =>
  [-12, 0, 12].map((lx): [number, number] => [lx, z])
);

const _lookVec = new THREE.Vector3();
const BULB_ON_COLOR = new THREE.Color(0xfff8e7);
const BULB_OFF_COLOR = new THREE.Color(0x475569);

export const BuildingShell = memo(function BuildingShell() {
  const labelsVisible = usePlantStore((s) => s.labelsVisible);
  const switchRoom = usePlantStore((s) => s.switchRoom);
  const { camera } = useThree();
  const [trainingDoorHovered, setTrainingDoorHovered] = useState(false);

  const roofGroupRef = useRef<THREE.Group>(null);

  const bulbsInstRef = useRef<THREE.InstancedMesh>(null);
  const poolsInstRef = useRef<THREE.InstancedMesh>(null);
  const lightLevelRef = useRef(1);

  const wallMats = useMemo(() => {
    const mk = (color: number, metalness = 0.12, roughness = 0.58, bump = true) =>
      new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness,
        bumpMap: bump ? MATS.corrugatedBumpWall : null,
        bumpScale: bump ? 0.025 : 0,
        side: THREE.DoubleSide,
      });
    return {
      west: mk(0xe1e8f2),
      east: mk(0xe1e8f2),
      north: mk(0xd8e0ec),
      south: mk(0xd8e0ec),
      northDoor: mk(0x475569, 0.32, 0.48, true),
      southDoor: mk(0x3b4859, 0.32, 0.48, true),
      westDoor: mk(0x3b4859, 0.32, 0.48, true),
      eastDoor: mk(0x3b4859, 0.32, 0.48, true),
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

  const floorDecals = useMemo(
    () => [
      {
        title: 'AREA COLD HEADING',
        x: -12.0,
        z: 20.0,
        w: 14,
        h: 2.4,
        tex: getFloorDecalTexture('AREA COLD HEADING', 'HD-1 s/d HD-6', '#15803D', '#FFFFFF'),
      },
      {
        title: 'AREA THREAD ROLLING',
        x: 12.0,
        z: 20.0,
        w: 14,
        h: 2.4,
        tex: getFloorDecalTexture('AREA THREAD ROLLING', 'RL-11 s/d RL-26', '#0F766E', '#FFFFFF'),
      },
      {
        title: 'LOADING BAY TRUK',
        x: 12.2,
        z: TRUCK_LANE_Z,
        w: 14,
        h: 2.8,
        tex: getFloorDecalTexture('LOADING BAY TRUK', 'AKSES BONGKAR MUAT MATERIAL', '#334155', '#FDE047'),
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

  const trainingDoorSignTex = useMemo(
    () => getSignTexture('TRAINING CENTER', 'KLIK PINTU UNTUK MASUK', '#1E3A8A', '#FDE047'),
    []
  );

  const highBayBulbMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: 0xfff8e7,
        emissive: new THREE.Color(1, 0.895, 0.7),
        emissiveIntensity: 1.55,
        roughness: 0.2,
        toneMapped: false,
      }),
    []
  );
  const lightPoolMat = useMemo(() => {
    const mat = createLightPoolMaterial();
    mat.opacity = 0.22;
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
    const sideDoorHeader = getRoundedBox(0.22, 0.26, 2.72, 0.06, 2);
    const rawEastDoorHeader = getRoundedBox(0.26, 0.3, RAW_EAST_DOOR_W + 0.5, 0.06, 2);
    const midDoorHeader = getRoundedBox(2.96, 0.22, 0.22, 0.05, 2);
    const bollardGeo = new THREE.CapsuleGeometry(0.14, 0.85, 6, 12);
    const sideBollardGeo = new THREE.CapsuleGeometry(0.1, 0.78, 6, 10);

    // T-junction road geometries (Production zone only: main N-S aisle + E-W cross-road at fence)
    const mainRoadLen = AISLE_SOUTH_Z - CROSS_NORTH_Z;
    const mainRoadCenterZ = (AISLE_SOUTH_Z + CROSS_NORTH_Z) / 2;
    const wingRoadLen = SIDE_EDGE_X - MAIN_AISLE_W / 2;
    const wingRoadCenterX = (SIDE_EDGE_X + MAIN_AISLE_W / 2) / 2;

    const mainRoadGeo = new THREE.PlaneGeometry(MAIN_AISLE_W, mainRoadLen);
    const wingRoadGeo = new THREE.PlaneGeometry(wingRoadLen, CROSS_W);

    // Raw Material Room East drive-in truck unloading bay road + North/South yellow boundary lines
    const truckLaneLen = TRUCK_LANE_MAX_X - TRUCK_LANE_MIN_X;
    const truckLaneCenterX = (TRUCK_LANE_MAX_X + TRUCK_LANE_MIN_X) / 2;
    const truckRoadGeo = new THREE.PlaneGeometry(truckLaneLen, TRUCK_LANE_W);
    const truckEdgeLineGeo = new THREE.PlaneGeometry(truckLaneLen, LINE_THICK);
    const truckWestLineGeo = new THREE.PlaneGeometry(LINE_THICK, TRUCK_LANE_W + LINE_THICK * 2);

    // Seamless non-overlapping yellow side edge lines around T-junction
    const northLineGeo = new THREE.PlaneGeometry(SIDE_EDGE_X * 2, LINE_THICK);
    const wingSouthLineGeo = new THREE.PlaneGeometry(wingRoadLen, LINE_THICK);
    const vertLineStartZ = CROSS_SOUTH_Z + LINE_THICK;
    const vertLineLen = AISLE_SOUTH_Z - vertLineStartZ;
    const vertLineCenterZ = (AISLE_SOUTH_Z + vertLineStartZ) / 2;
    const vertLineGeo = new THREE.PlaneGeometry(LINE_THICK, vertLineLen);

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

    const hazardParts: GeometryPart[] = [
      // Safety bollards flanking East (right) Raw Material Room truck loading door
      { geo: bollardGeo, pos: [PLANT.maxX - 0.65, 0.55, RAW_EAST_DOOR_Z - RAW_EAST_DOOR_W / 2 - 0.3] },
      { geo: bollardGeo, pos: [PLANT.maxX - 0.65, 0.55, RAW_EAST_DOOR_Z + RAW_EAST_DOOR_W / 2 + 0.3] },
      { geo: bollardGeo, pos: [-3.45, 0.55, PLANT.maxZ - 0.7] },
      { geo: bollardGeo, pos: [3.45, 0.55, PLANT.maxZ - 0.7] },
      // Safety bollards flanking West & East cross-road doors
      { geo: sideBollardGeo, pos: [PLANT.minX + 0.65, 0.49, CROSS_Z - 1.13] },
      { geo: sideBollardGeo, pos: [PLANT.minX + 0.65, 0.49, CROSS_Z + 1.13] },
      { geo: sideBollardGeo, pos: [PLANT.maxX - 0.65, 0.49, CROSS_Z - 1.13] },
      { geo: sideBollardGeo, pos: [PLANT.maxX - 0.65, 0.49, CROSS_Z + 1.13] },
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
      aisleRoad: mergeTransformedGeometries([
        { geo: mainRoadGeo, pos: [0, 0.008, mainRoadCenterZ], rot: [-Math.PI / 2, 0, 0] },
        { geo: wingRoadGeo, pos: [-wingRoadCenterX, 0.008, CROSS_Z], rot: [-Math.PI / 2, 0, 0] },
        { geo: wingRoadGeo, pos: [wingRoadCenterX, 0.008, CROSS_Z], rot: [-Math.PI / 2, 0, 0] },
        { geo: truckRoadGeo, pos: [truckLaneCenterX, 0.008, TRUCK_LANE_Z], rot: [-Math.PI / 2, 0, 0] },
      ]),
      yellowLines: mergeTransformedGeometries([
        // Full North edge line along the yellow fence
        { geo: northLineGeo, pos: [0, 0.012, CROSS_NORTH_Z - LINE_THICK / 2], rot: [-Math.PI / 2, 0, 0] },
        // South edge lines of left & right cross-road wings
        { geo: wingSouthLineGeo, pos: [-wingRoadCenterX, 0.012, CROSS_SOUTH_Z + LINE_THICK / 2], rot: [-Math.PI / 2, 0, 0] },
        { geo: wingSouthLineGeo, pos: [wingRoadCenterX, 0.012, CROSS_SOUTH_Z + LINE_THICK / 2], rot: [-Math.PI / 2, 0, 0] },
        // Left & right edge lines of main production aisle
        { geo: vertLineGeo, pos: [-(MAIN_AISLE_W / 2 + LINE_THICK / 2), 0.012, vertLineCenterZ], rot: [-Math.PI / 2, 0, 0] },
        { geo: vertLineGeo, pos: [MAIN_AISLE_W / 2 + LINE_THICK / 2, 0.012, vertLineCenterZ], rot: [-Math.PI / 2, 0, 0] },
        // Yellow boundary lines framing Raw Material Room truck loading bay
        { geo: truckEdgeLineGeo, pos: [truckLaneCenterX, 0.012, TRUCK_LANE_Z - TRUCK_LANE_W / 2 - LINE_THICK / 2], rot: [-Math.PI / 2, 0, 0] },
        { geo: truckEdgeLineGeo, pos: [truckLaneCenterX, 0.012, TRUCK_LANE_Z + TRUCK_LANE_W / 2 + LINE_THICK / 2], rot: [-Math.PI / 2, 0, 0] },
        { geo: truckWestLineGeo, pos: [TRUCK_LANE_MIN_X - LINE_THICK / 2, 0.012, TRUCK_LANE_Z], rot: [-Math.PI / 2, 0, 0] },
      ]),
      bollards: mergeTransformedGeometries(hazardParts),
      doorHeader,
      sideDoorHeader,
      rawEastDoorHeader,
      midDoorHeader,
    };

    railGeo.dispose();
    bollardGeo.dispose();
    sideBollardGeo.dispose();
    mainRoadGeo.dispose();
    wingRoadGeo.dispose();
    truckRoadGeo.dispose();
    truckEdgeLineGeo.dispose();
    truckWestLineGeo.dispose();
    northLineGeo.dispose();
    wingSouthLineGeo.dispose();
    vertLineGeo.dispose();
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

    const cy = camera.position.y;
    _lookVec.set(0, 0, -1).applyQuaternion(camera.quaternion);
    const downwardness = -_lookVec.y;

    // Only the roof can auto-hide / toggle; all 4 walls remain permanently visible
    if (roofGroupRef.current) {
      if (store.roofMode === 'open') {
        roofGroupRef.current.visible = false;
      } else if (store.roofMode === 'closed') {
        roofGroupRef.current.visible = true;
      } else {
        roofGroupRef.current.visible = !(cy > 9.4 || downwardness > 0.62);
      }
    }

    // Smoothly switch all 21 ceiling high-bay bulbs & floor light pools on/off
    const lightTarget = store.lightsOn ? 1 : 0;
    const nextLvl = lightLevelRef.current + (lightTarget - lightLevelRef.current) * Math.min(1, dt * 7);
    const lvl = Math.abs(lightTarget - nextLvl) < 0.002 ? lightTarget : nextLvl;
    lightLevelRef.current = lvl;
    highBayBulbMat.emissiveIntensity = 1.55 * lvl;
    highBayBulbMat.color.lerpColors(BULB_OFF_COLOR, BULB_ON_COLOR, lvl);
    lightPoolMat.opacity = 0.22 * lvl;
    if (poolsInstRef.current) {
      poolsInstRef.current.visible = lvl > 0.015;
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

      {/* Production & Raw Floors (Double-click anywhere to glide camera closely to that spot) */}
      <mesh
        position={[0, -0.05, (PLANT.fenceZ + PLANT.maxZ) / 2]}
        material={MATS.floorProd}
        receiveShadow
        onDoubleClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          simRuntime.cameraControlBridge.focusPoint?.([e.point.x, 0, e.point.z]);
        }}
      >
        <boxGeometry args={[WIDTH, 0.1, PROD_LEN]} />
      </mesh>
      <mesh
        position={[0, -0.05, (PLANT.minZ + PLANT.fenceZ) / 2]}
        material={MATS.floorRaw}
        receiveShadow
        onDoubleClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          simRuntime.cameraControlBridge.focusPoint?.([e.point.x, 0, e.point.z]);
        }}
      >
        <boxGeometry args={[WIDTH, 0.1, RAW_LEN]} />
      </mesh>

      {/* Production T-Junction Logistics Road & Yellow Side Edge Lines Only */}
      <mesh
        geometry={merged.aisleRoad}
        material={MATS.aisleGrey}
        receiveShadow
        onDoubleClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          simRuntime.cameraControlBridge.focusPoint?.([e.point.x, 0, e.point.z]);
        }}
      />
      <mesh geometry={merged.yellowLines} material={MATS.safetyYellow} />

      {/* Merged Concrete Curbs, Columns, Runway & Bollards */}
      <mesh geometry={merged.curbs} material={MATS.curbConcrete} receiveShadow />
      <mesh geometry={merged.structSteelBlue} material={MATS.steelBlue} castShadow />
      <mesh geometry={merged.structDark} material={MATS.darkSteel} />
      <mesh geometry={merged.structChrome} material={MATS.chromeMetal} />
      <mesh geometry={merged.bollards} material={hazardMat} castShadow />

      {/* 4-SIDED PERMANENT CORRUGATED WALLS (Never auto-hide; only roof toggles) */}
      <group name="wall-west">
        <mesh position={[PLANT.minX, wallY - 0.6, MID_Z]} material={wallMats.west}>
          <boxGeometry args={[0.22, wallH - 1.2, DEPTH]} />
        </mesh>
        <mesh position={[PLANT.minX, PLANT.wallH - 0.6, MID_Z]} material={wallMats.clerestory}>
          <boxGeometry args={[0.14, 1.15, DEPTH - 1]} />
        </mesh>
        {/* West End Cross-Road Industrial Door */}
        <mesh position={[PLANT.minX + 0.06, 1.9 + PLANT.curbH, CROSS_Z]} material={wallMats.westDoor}>
          <boxGeometry args={[0.32, 3.8, 2.45]} />
        </mesh>
        <mesh
          position={[PLANT.minX + 0.18, 3.96 + PLANT.curbH, CROSS_Z]}
          geometry={merged.sideDoorHeader}
          material={hazardMat}
        />
      </group>

      <group name="wall-east">
        <mesh position={[PLANT.maxX, wallY - 0.6, MID_Z]} material={wallMats.east}>
          <boxGeometry args={[0.22, wallH - 1.2, DEPTH]} />
        </mesh>
        <mesh position={[PLANT.maxX, PLANT.wallH - 0.6, MID_Z]} material={wallMats.clerestory}>
          <boxGeometry args={[0.14, 1.15, DEPTH - 1]} />
        </mesh>
        {/* East End Cross-Road Industrial Door */}
        <mesh position={[PLANT.maxX - 0.06, 1.9 + PLANT.curbH, CROSS_Z]} material={wallMats.eastDoor}>
          <boxGeometry args={[0.32, 3.8, 2.45]} />
        </mesh>
        <mesh
          position={[PLANT.maxX - 0.18, 3.96 + PLANT.curbH, CROSS_Z]}
          geometry={merged.sideDoorHeader}
          material={hazardMat}
        />
        {/* East Raw Material Room Truck Roll-Up Door (5.8m wide x 4.8m high) */}
        <mesh
          position={[PLANT.maxX - 0.06, RAW_EAST_DOOR_H / 2 + PLANT.curbH, RAW_EAST_DOOR_Z]}
          material={wallMats.northDoor}
        >
          <boxGeometry args={[0.32, RAW_EAST_DOOR_H, RAW_EAST_DOOR_W]} />
        </mesh>
        <mesh
          position={[PLANT.maxX - 0.18, RAW_EAST_DOOR_H + 0.18 + PLANT.curbH, RAW_EAST_DOOR_Z]}
          geometry={merged.rawEastDoorHeader}
          material={hazardMat}
        />
      </group>

      <group name="wall-north">
        <mesh position={[0, wallY, PLANT.minZ]} material={wallMats.north}>
          <boxGeometry args={[WIDTH, wallH, 0.22]} />
        </mesh>
        {/* Clickable medium connecting double door to Training Center (X = 0) */}
        <group
          position={[0, PLANT.curbH, PLANT.minZ + 0.06]}
          onClick={(e) => {
            e.stopPropagation();
            document.body.style.cursor = 'auto';
            switchRoom('training');
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            setTrainingDoorHovered(true);
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            setTrainingDoorHovered(false);
            document.body.style.cursor = 'auto';
          }}
        >
          {/* Outer steel frame */}
          <mesh position={[0, 1.32, 0]} material={trainingDoorHovered ? MATS.safetyYellow : MATS.darkSteel}>
            <boxGeometry args={[2.82, 2.64, 0.28]} />
          </mesh>
          {/* Left & right double door leaves */}
          <mesh position={[-0.65, 1.28, 0.04]} material={wallMats.northDoor}>
            <boxGeometry args={[1.26, 2.56, 0.24]} />
          </mesh>
          <mesh position={[0.65, 1.28, 0.04]} material={wallMats.northDoor}>
            <boxGeometry args={[1.26, 2.56, 0.24]} />
          </mesh>
          {/* Upper glazed vision panels */}
          <mesh position={[-0.65, 1.82, 0.17]} material={wallMats.clerestory}>
            <boxGeometry args={[0.52, 0.56, 0.03]} />
          </mesh>
          <mesh position={[0.65, 1.82, 0.17]} material={wallMats.clerestory}>
            <boxGeometry args={[0.52, 0.56, 0.03]} />
          </mesh>
          {/* Chrome push bars / vertical handles */}
          <mesh position={[-0.14, 1.12, 0.19]} material={MATS.chromeMetal}>
            <boxGeometry args={[0.06, 0.42, 0.05]} />
          </mesh>
          <mesh position={[0.14, 1.12, 0.19]} material={MATS.chromeMetal}>
            <boxGeometry args={[0.06, 0.42, 0.05]} />
          </mesh>
        </group>
        <mesh position={[0, 2.74 + PLANT.curbH, PLANT.minZ + 0.16]} geometry={merged.midDoorHeader} material={hazardMat} />
        <mesh position={[0, 3.62 + PLANT.curbH, PLANT.minZ + 0.16]}>
          <boxGeometry args={[3.2, 0.82, 0.08]} />
          <meshPhysicalMaterial map={trainingDoorSignTex} roughness={0.34} clearcoat={0.42} />
        </mesh>
      </group>

      <group name="wall-south">
        <mesh position={[0, wallY, PLANT.maxZ]} material={wallMats.south}>
          <boxGeometry args={[WIDTH, wallH, 0.22]} />
        </mesh>
        <mesh position={[0, 2.2 + PLANT.curbH, PLANT.maxZ - 0.06]} material={wallMats.southDoor}>
          <boxGeometry args={[5.6, 4.4, 0.32]} />
        </mesh>
        <mesh position={[0, 4.58 + PLANT.curbH, PLANT.maxZ - 0.18]} geometry={merged.doorHeader} material={hazardMat} />

        {/* Two large clickable 5S Shadow Boards (3.61m x 1.90m) mounted on back South wall behind each line's floor label */}
        <ShadowBoardUnit
          id="heading"
          position={[-12.0, 2.05, PLANT.maxZ - 0.16]}
          rotationY={Math.PI}
          title="5S SHADOW BOARD — LINE COLD HEADING"
        />
        <ShadowBoardUnit
          id="rolling"
          position={[12.0, 2.05, PLANT.maxZ - 0.16]}
          rotationY={Math.PI}
          title="5S SHADOW BOARD — LINE THREAD ROLLING"
        />

        {/* 3 Framed 5S & Safety Posters per Line mounted above the Shadow Boards on South wall */}
        <WallSafetyPosters />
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
