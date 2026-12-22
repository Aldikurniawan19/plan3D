import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { TRAINING_CENTER } from '../../../constants/trainingCenterConfig';
import { simRuntime, usePlantStore } from '../../../store/usePlantStore';
import { GeometryPart, mergeTransformedGeometries } from '../../../three/geometryUtils';
import { createLightPoolMaterial } from '../../../three/lightFx';
import { GEOS, MATS, getRoundedBox } from '../../../three/materials';
import {
  getFloorDecalTexture,
  getHazardStripeTexture,
  getSignTexture,
  getTcAwasKacaStickerTexture,
  getTcPillarPosterTexture,
  getTcPortalFasciaTexture,
  getTcWelcomeBannerTexture,
} from '../../../three/textures';
import { TrainingBasicMentalityZone } from './TrainingBasicMentalityZone';
import { TrainingBasicSkillZone } from './TrainingBasicSkillZone';
import { TrainingClassroom } from './TrainingClassroom';
import { TrainingDividerShoeRack } from './TrainingDividerShoeRack';
import { TrainingEdmAndCornerMachines } from './TrainingEdmAndCornerMachines';
import { TrainingGreenMachinesRow } from './TrainingGreenMachinesRow';
import { TrainingHeatTreatmentLine } from './TrainingHeatTreatmentLine';
import { TrainingMachiningZone } from './TrainingMachiningZone';
import { TrainingOfficeNorthBay } from './TrainingOfficeNorthBay';
import { TrainingOfficeRoom } from './TrainingOfficeRoom';
import { TrainingPlatingMachine } from './TrainingPlatingMachine';
import { TrainingPortalTvLounge } from './TrainingPortalTvLounge';
import { TrainingProductKnowledgeZone } from './TrainingProductKnowledgeZone';
import { TrainingQualityAwarenessZone } from './TrainingQualityAwarenessZone';
import { TrainingRobotCell } from './TrainingRobotCell';
import { TrainingSafetyZone } from './TrainingSafetyZone';
import { TrainingWarehouseSimulator } from './TrainingWarehouseSimulator';

const WIDTH = TRAINING_CENTER.maxX - TRAINING_CENTER.minX; // 36 (X: -22 .. +14)
const DEPTH = TRAINING_CENTER.maxZ - TRAINING_CENTER.minZ; // 58 (Z: -32 .. +26)
const MID_X = (TRAINING_CENTER.minX + TRAINING_CENTER.maxX) / 2; // -4
const MID_Z = (TRAINING_CENTER.minZ + TRAINING_CENTER.maxZ) / 2; // -3
const SOUTH_LEN = TRAINING_CENTER.maxZ - TRAINING_CENTER.dividerZ; // 26 (Training Mesin)
const NORTH_LEN = TRAINING_CENTER.dividerZ - TRAINING_CENTER.minZ; // 32 (Ruang Tes & Kelas)
const AISLE_W = TRAINING_CENTER.aisleWidth; // 3.6 (centered at X = 0)
const LINE_THICK = 0.16;
const TEST_PLAFON_Y = 4.62; // Flat acoustic drop ceiling height inside Ruang Tes & Kelas only

// 9 structural truss bays spanning Z = -36 .. +26 (centered truss aligned with dividing wall Z = 0)
const TRUSS_Z_POSITIONS = [-34.5, -28.5, -22.5, -15, -7.5, 0, 7.5, 15, 22.5] as const;
// High-bay hanging bell lamps belong ONLY to Ruang Training Mesin (z > 0);
// Ruang Tes & Kelas (z < 0) uses its recessed plafon LED tubes which hide together with the plafon
const HIGHBAY_X_POSITIONS = [-16, -8.5, 0, 7.5] as const;
const HIGHBAY_COORDS: [number, number][] = TRUSS_Z_POSITIONS.filter((z) => z > 0).flatMap((z) =>
  HIGHBAY_X_POSITIONS.map((lx): [number, number] => [lx, z])
);
const LIGHT_POOL_COORDS: [number, number][] = TRUSS_Z_POSITIONS.filter((z) => z !== 0).flatMap((z) =>
  HIGHBAY_X_POSITIONS.map((lx): [number, number] => [lx, z])
);

const _lookVec = new THREE.Vector3();
const BULB_ON_COLOR = new THREE.Color(0xfff8e7);
const BULB_OFF_COLOR = new THREE.Color(0x475569);

function pushCornerBrackets(
  target: GeometryPart[],
  cx: number,
  cz: number,
  w: number,
  d: number,
  arm = 1.25,
  thick = 0.13
) {
  const barX = getRoundedBox(arm, 0.02, thick, 0.006, 1);
  const barZ = getRoundedBox(thick, 0.02, arm - thick, 0.006, 1);
  const y = 0.013;
  const signs: [number, number][] = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];
  for (const [sx, sz] of signs) {
    target.push(
      { geo: barX, pos: [cx + sx * (w / 2 - arm / 2), y, cz + sz * (d / 2 - thick / 2)] },
      { geo: barZ, pos: [cx + sx * (w / 2 - thick / 2), y, cz + sz * (d / 2 - thick - (arm - thick) / 2)] }
    );
  }
}

/**
 * Training Center 3D Shell (strictly mounted only when activeRoom === 'training'):
 * - Rectangular 36 m x 52 m hall widened to the Left (-X) and elongated along Z, styled consistently with Plan 2
 * - Divided into 2 large 26 m rooms by a full-height center wall (Z = 0) with a wide open connecting doorway:
 *   1) South (Z: 0..+26): Ruang Training Mesin (wide Left wing + Right wing split by center walkway at X=0)
 *   2) North (Z: -26..0): Ruang Tes & Kelas (wide Left wing + Right wing split by center walkway at X=0)
 * - Clickable South exit double door returns directly to Plan 2
 */
export const TrainingCenterScene = memo(function TrainingCenterScene() {
  const labelsVisible = usePlantStore((s) => s.labelsVisible);
  const switchRoom = usePlantStore((s) => s.switchRoom);
  const activateTrainingPreset = usePlantStore((s) => s.activateTrainingPreset);
  const { camera } = useThree();

  const [exitHovered, setExitHovered] = useState(false);
  const [midDoorHovered, setMidDoorHovered] = useState(false);
  const [midDoorOpen, setMidDoorOpen] = useState(false);
  const [sideDoorHovered, setSideDoorHovered] = useState(false);
  const [sideDoorOpen, setSideDoorOpen] = useState(false);

  const roofGroupRef = useRef<THREE.Group>(null);
  const testPlafonGroupRef = useRef<THREE.Group>(null);
  const bulbsInstRef = useRef<THREE.InstancedMesh>(null);
  const poolsInstRef = useRef<THREE.InstancedMesh>(null);
  const leftSlideLeafRef = useRef<THREE.Group>(null);
  const rightSlideLeafRef = useRef<THREE.Group>(null);
  const slideProgressRef = useRef(0);
  const sideDoorLeafRef = useRef<THREE.Group>(null);
  const sideSlideProgressRef = useRef(0);
  const lightLevelRef = useRef(1);

  const mats = useMemo(() => {
    const mkWall = (color: number, metalness = 0.12, roughness = 0.58, bump = true) =>
      new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness,
        bumpMap: bump ? MATS.corrugatedBumpWall : null,
        bumpScale: bump ? 0.024 : 0,
        side: THREE.DoubleSide,
      });

    return {
      west: mkWall(0xe1e8f2),
      east: mkWall(0xe1e8f2),
      north: mkWall(0xd8e0ec),
      south: mkWall(0xd8e0ec),
      divider: mkWall(0xf4f6f9, 0.05, 0.55, false),
      doorLeaf: mkWall(0x3b4859, 0.3, 0.46, true),
      portalGreen: new THREE.MeshPhysicalMaterial({
        color: 0x0b6b3a,
        roughness: 0.42,
        metalness: 0.06,
        clearcoat: 0.22,
        clearcoatRoughness: 0.38,
      }),
      portalMatGreen: new THREE.MeshStandardMaterial({
        color: 0x0d5c33,
        roughness: 0.88,
        metalness: 0.02,
      }),
      slidingGlass: new THREE.MeshPhysicalMaterial({
        color: 0xdbeafe,
        roughness: 0.05,
        metalness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      }),
      floorMachineYellow: new THREE.MeshPhysicalMaterial({
        color: 0xdcc866,
        roughness: 0.24,
        metalness: 0.04,
        clearcoat: 0.72,
        clearcoatRoughness: 0.18,
      }),
      floorTest: new THREE.MeshStandardMaterial({
        color: 0xdbe3ee,
        roughness: 0.46,
        metalness: 0.04,
      }),
      walkwayGreen: new THREE.MeshPhysicalMaterial({
        color: 0x0d7244,
        roughness: 0.22,
        metalness: 0.05,
        clearcoat: 0.78,
        clearcoatRoughness: 0.16,
      }),
      clerestory: new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        emissive: 0x93c5fd,
        emissiveIntensity: 0.26,
        roughness: 0.2,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
      }),
      hazard: new THREE.MeshPhysicalMaterial({
        map: getHazardStripeTexture(3),
        roughness: 0.42,
        metalness: 0.08,
        clearcoat: 0.35,
      }),
      bulb: new THREE.MeshStandardMaterial({
        color: 0xfff8e7,
        emissive: new THREE.Color(1, 0.895, 0.7),
        emissiveIntensity: 4.0,
        roughness: 0.2,
        toneMapped: false,
      }),
      testPlafon: new THREE.MeshStandardMaterial({
        color: 0xf4f7fb,
        emissive: new THREE.Color(0xe2e8f0),
        emissiveIntensity: 0.24,
        roughness: 0.72,
        metalness: 0.02,
      }),
      testPlafonGrid: new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        roughness: 0.52,
        metalness: 0.15,
      }),
      testPlafonLed: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: new THREE.Color(0xf0f7ff),
        emissiveIntensity: 3.1,
        roughness: 0.15,
        toneMapped: false,
      }),
      lightPool: (() => {
        const m = createLightPoolMaterial();
        m.opacity = 0.52;
        return m;
      })(),
    };
  }, []);

  const signTex = useMemo(
    () => ({
      portalFascia: getTcPortalFasciaTexture(),
      welcomeBanner: getTcWelcomeBannerTexture(),
      shareIdea: getTcPillarPosterTexture('idea'),
      shareComment: getTcPillarPosterTexture('comment'),
      toMachineRoom: getSignTexture('TRAINING MESIN', 'AREA PRAKTIK MESIN', '#15803D', '#FEF08A'),
      backToPlan2: getSignTexture('KEMBALI KE PLAN 2', 'KLIK PINTU UNTUK PINDAH', '#1E3A8A', '#FDE047'),
      awasKaca: getTcAwasKacaStickerTexture(),
      sideDoorSign: getSignTexture('PINTU SAMPING', 'JALUR AKSES SAMPING', '#0F766E', '#FEF08A'),
    }),
    []
  );

  const floorDecals = useMemo(
    () => [
      {
        title: 'RUANG TRAINING MESIN',
        x: MID_X,
        z: 22.8,
        w: 11.4,
        h: 2.1,
        tex: getFloorDecalTexture('TRAINING MESIN', 'SISI KIRI & KANAN JALUR', '#15803D', '#FFFFFF'),
      },
      {
        title: 'RUANG TES & KELAS',
        x: -15.5,
        z: -23.4,
        w: 6.4,
        h: 1.35,
        tex: getFloorDecalTexture('RUANG TES & KELAS', 'KELAS • TES • OFFICE', '#0F766E', '#FFFFFF'),
      },
    ],
    []
  );

  const eaveY = TRAINING_CENTER.wallH;
  const ridgeY = TRAINING_CENTER.wallH + 2.8;
  const halfSpan = WIDTH / 2; // 18
  const slopeLen = Math.hypot(halfSpan, ridgeY - eaveY);
  const slopeAngle = Math.atan2(ridgeY - eaveY, halfSpan);
  const wallH = TRAINING_CENTER.wallH - TRAINING_CENTER.curbH;
  const wallY = TRAINING_CENTER.curbH + wallH / 2;

  // Asymmetric left & right dividing-wall segments flanking the central X=0 doorway
  const doorHalfW = TRAINING_CENTER.dividerDoorW / 2; // 1.7
  const leftWallW = Math.abs(TRAINING_CENTER.minX) - doorHalfW; // 20.3 m (X: -22 .. -1.7)
  const leftWallCenterX = TRAINING_CENTER.minX + leftWallW / 2; // -11.85
  const rightWallW = TRAINING_CENTER.maxX - doorHalfW; // 12.3 m (X: +1.7 .. +14)
  const rightWallCenterX = doorHalfW + rightWallW / 2; // +7.85

  const merged = useMemo(() => {
    const curbNS = getRoundedBox(WIDTH + 0.4, TRAINING_CENTER.curbH, 0.36, 0.07, 2);
    const curbEW = getRoundedBox(0.36, TRAINING_CENTER.curbH, DEPTH + 0.4, 0.07, 2);
    // Split West curb cleanly around the sliding glass Side Door threshold (Z: 0.65 .. 2.95)
    const westCurbNorthLen = 0.65 - (TRAINING_CENTER.minZ - 0.2); // 36.85
    const westCurbSouthLen = TRAINING_CENTER.maxZ + 0.2 - 2.95; // 23.25
    const westCurbNorth = getRoundedBox(0.36, TRAINING_CENTER.curbH, westCurbNorthLen, 0.07, 2);
    const westCurbSouth = getRoundedBox(0.36, TRAINING_CENTER.curbH, westCurbSouthLen, 0.07, 2);
    const leftDivCurb = getRoundedBox(leftWallW, TRAINING_CENTER.curbH, 0.34, 0.06, 2);
    const rightDivCurb = getRoundedBox(rightWallW, TRAINING_CENTER.curbH, 0.34, 0.06, 2);
    const tieBeam = getRoundedBox(WIDTH, 0.26, 0.22, 0.06, 2);
    const rafter = getRoundedBox(slopeLen, 0.26, 0.22, 0.06, 2);
    const kingPost = getRoundedBox(0.18, ridgeY - eaveY, 0.18, 0.04, 2);
    const purlin = getRoundedBox(0.16, 0.16, DEPTH, 0.04, 2);
    const ridgeCap = getRoundedBox(0.84, 0.3, DEPTH + 0.6, 0.1, 2);
    const midHeader = getRoundedBox(TRAINING_CENTER.dividerDoorW + 0.48, 0.24, 0.34, 0.05, 2);
    const exitHeader = getRoundedBox(TRAINING_CENTER.southExitDoorW + 0.42, 0.22, 0.24, 0.05, 2);
    const bollardGeo = new THREE.CapsuleGeometry(0.11, 0.72, 6, 10);

    const roofSlopeGeo = new THREE.PlaneGeometry(slopeLen + 0.7, DEPTH + 0.7);
    const skylightGeo = new THREE.PlaneGeometry(1.9, DEPTH - 3);

    // Split North-South center aisle at dividerZ (0):
    // - South (Ruang Training Mesin): Plan 2 industrial grey walkway
    // - North (Ruang Tes & Kelas): glossy emerald-green epoxy walkway + connecting corridors around Basic Skill Zone
    const southAisleLen = SOUTH_LEN - 0.6; // 25.4 (Z: 0 .. +25.4)
    const northAisleLen = NORTH_LEN - 0.6; // 31.4 (Z: -31.4 .. 0)
    const aisleLen = DEPTH - 1.2;
    const southAisleGeo = new THREE.PlaneGeometry(AISLE_W, southAisleLen);
    // East-West pedestrian walkway branch through gap between Shoe Rack & Heat Treatment cabinets straight to West Side Door (Z: 0.99..2.61, X: -21.86..-1.80)
    const sideWalkLen = 20.06;
    const sideWalkCx = -11.83;
    const sideWalkGeo = new THREE.PlaneGeometry(sideWalkLen, 1.62);
    const sideWalkEdgeGeo = new THREE.PlaneGeometry(sideWalkLen, 0.12);
    const northAisleGeo = new THREE.PlaneGeometry(AISLE_W, northAisleLen);
    const westCorridorGeo = new THREE.PlaneGeometry(2.87, 21.53); // X: -11.57 .. -8.70, Z: -21.65 .. -0.12
    const southEntryCorridorGeo = new THREE.PlaneGeometry(6.9, 3.58); // X: -8.70 .. -1.80, Z: -3.70 .. -0.12
    const eastSeamGeo = new THREE.PlaneGeometry(0.25, 17.95); // X: -2.05 .. -1.80, Z: -21.65 .. -3.70
    // Green walkway extending West along Office Room's North glass wall + junction North of Basic Skill Zone
    const officeNorthWalkGeo = new THREE.PlaneGeometry(20.05, 3.5); // X: -21.85 .. -1.80, Z: -25.15 .. -21.65
    const basicSkillNorthJoinGeo = new THREE.PlaneGeometry(6.9, 2.25); // X: -8.70 .. -1.80, Z: -21.65 .. -19.40

    const edgeLineFullGeo = new THREE.PlaneGeometry(LINE_THICK, aisleLen);
    const edgeLineSouthNorthStubGeo = new THREE.PlaneGeometry(LINE_THICK, 0.99); // Z: 0 .. 0.99
    const edgeLineSouthMainGeo = new THREE.PlaneGeometry(LINE_THICK, southAisleLen - 2.61); // Z: 2.61 .. 25.4
    const edgeLineNorthBayGeo = new THREE.PlaneGeometry(LINE_THICK, 10.65); // Z: -35.80 .. -25.15 (East edge of blue bay)
    const edgeLineOfficeNorthBayGeo = new THREE.PlaneGeometry(20.05, LINE_THICK); // X: -21.85 .. -1.80 along Z = -25.23
    const classWallEdgeLineGeo = new THREE.PlaneGeometry(0.12, 21.43); // X = -11.51 along Class & Office wall

    const roofSteelBlueParts: GeometryPart[] = [];
    const roofShadeParts: GeometryPart[] = [];
    const yellowParts: GeometryPart[] = [];
    const hazardParts: GeometryPart[] = [];

    for (const z of TRUSS_Z_POSITIONS) {
      roofSteelBlueParts.push(
        { geo: tieBeam, pos: [MID_X, eaveY, z] },
        { geo: rafter, pos: [MID_X - halfSpan / 2, (eaveY + ridgeY) / 2, z], rot: [0, 0, slopeAngle] },
        { geo: rafter, pos: [MID_X + halfSpan / 2, (eaveY + ridgeY) / 2, z], rot: [0, 0, -slopeAngle] },
        { geo: kingPost, pos: [MID_X, eaveY + (ridgeY - eaveY) / 2, z] }
      );
      for (const pxOff of [-9, -4.5, 4.5, 9]) {
        const postH = (1 - Math.abs(pxOff) / halfSpan) * (ridgeY - eaveY);
        const webGeo = new THREE.BoxGeometry(0.11, postH, 0.12);
        roofSteelBlueParts.push({ geo: webGeo, pos: [MID_X + pxOff, eaveY + postH / 2, z] });
      }
      if (z > 0) {
        for (const lx of HIGHBAY_X_POSITIONS) {
          roofShadeParts.push({ geo: GEOS.bellShade, pos: [lx, eaveY - 0.36, z] });
        }
      }
    }

    for (const pxOff of [-12, -6, 0, 6, 12]) {
      const py = eaveY + (1 - Math.abs(pxOff) / halfSpan) * (ridgeY - eaveY);
      roofSteelBlueParts.push({ geo: purlin, pos: [MID_X + pxOff, py + 0.08, MID_Z] });
    }
    roofSteelBlueParts.push({ geo: ridgeCap, pos: [MID_X, ridgeY + 0.22, MID_Z] });

    // Yellow side edge lines along center walkway (West line splits open cleanly at side-door T-junction Z: 0.99..2.61)
    yellowParts.push(
      { geo: edgeLineFullGeo, pos: [AISLE_W / 2 + LINE_THICK / 2, 0.012, MID_Z], rot: [-Math.PI / 2, 0, 0] },
      {
        geo: edgeLineSouthNorthStubGeo,
        pos: [-(AISLE_W / 2 + LINE_THICK / 2), 0.012, 0.495],
        rot: [-Math.PI / 2, 0, 0],
      },
      {
        geo: edgeLineSouthMainGeo,
        pos: [-(AISLE_W / 2 + LINE_THICK / 2), 0.012, (2.61 + southAisleLen) / 2],
        rot: [-Math.PI / 2, 0, 0],
      },
      // North & South bright-yellow pedestrian boundary stripes running all the way to West Side Door (Z = 0.94 & 2.66)
      { geo: sideWalkEdgeGeo, pos: [sideWalkCx, 0.012, 0.94], rot: [-Math.PI / 2, 0, 0] },
      { geo: sideWalkEdgeGeo, pos: [sideWalkCx, 0.012, 2.66], rot: [-Math.PI / 2, 0, 0] },
      {
        geo: edgeLineNorthBayGeo,
        pos: [-(AISLE_W / 2 + LINE_THICK / 2), 0.012, -30.475],
        rot: [-Math.PI / 2, 0, 0],
      },
      // Bright yellow safety stripe separating the Office North green corridor from the Sky-Blue bay (Z = -25.23)
      {
        geo: edgeLineOfficeNorthBayGeo,
        pos: [-11.825, 0.012, -25.23],
        rot: [-Math.PI / 2, 0, 0],
      },
      // Yellow safety stripe hugging the Class Room & Office Room East wall along the green walkway
      { geo: classWallEdgeLineGeo, pos: [-11.51, 0.012, -10.935], rot: [-Math.PI / 2, 0, 0] }
    );

    // 5S yellow L-corner floor marker outlining the remaining far-West open bay in Training Mesin (clear of side walkway!)
    pushCornerBrackets(yellowParts, -16.8, 14.2, 8.2, 19.0); // Training Mesin — Far West side (Z: 4.7 .. 23.7)

    // Protective bollards flanking South exit door back to Plan 2 (center glass portal uses green pillars & floor mat)
    hazardParts.push(
      { geo: bollardGeo, pos: [-1.72, 0.45, TRAINING_CENTER.maxZ - 0.55] },
      { geo: bollardGeo, pos: [1.72, 0.45, TRAINING_CENTER.maxZ - 0.55] }
    );

    // Flat acoustic drop-ceiling grid & slim LED batten lights strictly for Ruang Tes & Kelas (Z: -32 .. 0)
    const plafonGridParts: GeometryPart[] = [];
    const plafonLedBodyParts: GeometryPart[] = [];
    const plafonLedDiffuserParts: GeometryPart[] = [];
    const gridBarNS = new THREE.BoxGeometry(0.032, 0.016, NORTH_LEN - 0.36);
    const gridBarEW = new THREE.BoxGeometry(WIDTH - 0.36, 0.016, 0.032);
    for (let gx = TRAINING_CENTER.minX + 2; gx <= TRAINING_CENTER.maxX - 2; gx += 2) {
      plafonGridParts.push({ geo: gridBarNS, pos: [gx, TEST_PLAFON_Y - 0.008, -NORTH_LEN / 2] });
    }
    for (let gz = -2; gz >= TRAINING_CENTER.minZ + 2; gz -= 2) {
      plafonGridParts.push({ geo: gridBarEW, pos: [MID_X, TEST_PLAFON_Y - 0.008, gz] });
    }
    const ledBodyGeo = new THREE.BoxGeometry(0.095, 0.04, 1.48);
    const ledDiffuserGeo = new THREE.BoxGeometry(0.072, 0.024, 1.42);
    const ledXs = [-9.8, -5.4, 0, 6.2, 11.2];
    const ledZs = [-3.0, -7.2, -11.4, -15.6, -19.8, -24.5, -28.8, -33.2];
    for (const lx of ledXs) {
      for (const lz of ledZs) {
        plafonLedBodyParts.push({ geo: ledBodyGeo, pos: [lx, TEST_PLAFON_Y - 0.022, lz] });
        plafonLedDiffuserParts.push({ geo: ledDiffuserGeo, pos: [lx, TEST_PLAFON_Y - 0.046, lz] });
      }
    }
    // Extra LED rows in the North-West open bay beyond Office Room (Z: -24.5, -28.8, -33.2)
    for (const lx of [-17.6, -13.6]) {
      for (const lz of [-24.5, -28.8, -33.2]) {
        plafonLedBodyParts.push({ geo: ledBodyGeo, pos: [lx, TEST_PLAFON_Y - 0.022, lz] });
        plafonLedDiffuserParts.push({ geo: ledDiffuserGeo, pos: [lx, TEST_PLAFON_Y - 0.046, lz] });
      }
    }

    const out = {
      curbs: mergeTransformedGeometries([
        { geo: curbNS, pos: [MID_X, TRAINING_CENTER.curbH / 2, TRAINING_CENTER.minZ] },
        { geo: curbNS, pos: [MID_X, TRAINING_CENTER.curbH / 2, TRAINING_CENTER.maxZ] },
        { geo: westCurbNorth, pos: [TRAINING_CENTER.minX, TRAINING_CENTER.curbH / 2, TRAINING_CENTER.minZ - 0.2 + westCurbNorthLen / 2] },
        { geo: westCurbSouth, pos: [TRAINING_CENTER.minX, TRAINING_CENTER.curbH / 2, 2.95 + westCurbSouthLen / 2] },
        { geo: curbEW, pos: [TRAINING_CENTER.maxX, TRAINING_CENTER.curbH / 2, MID_Z] },
        { geo: leftDivCurb, pos: [leftWallCenterX, TRAINING_CENTER.curbH / 2, 0] },
        { geo: rightDivCurb, pos: [rightWallCenterX, TRAINING_CENTER.curbH / 2, 0] },
      ]),
      roofSteelBlue: mergeTransformedGeometries(roofSteelBlueParts),
      roofShades: mergeTransformedGeometries(roofShadeParts),
      roofDeck: mergeTransformedGeometries([
        { geo: roofSlopeGeo, pos: [MID_X - halfSpan / 2, (eaveY + ridgeY) / 2 + 0.16, MID_Z], rot: [Math.PI / 2, slopeAngle, 0] },
        { geo: roofSlopeGeo, pos: [MID_X + halfSpan / 2, (eaveY + ridgeY) / 2 + 0.16, MID_Z], rot: [Math.PI / 2, -slopeAngle, 0] },
      ]),
      roofSkylights: mergeTransformedGeometries([
        {
          geo: skylightGeo,
          pos: [MID_X - 7, eaveY + (1 - 7 / halfSpan) * (ridgeY - eaveY) + 0.2, MID_Z],
          rot: [Math.PI / 2, slopeAngle, 0],
        },
        {
          geo: skylightGeo,
          pos: [MID_X + 7, eaveY + (1 - 7 / halfSpan) * (ridgeY - eaveY) + 0.2, MID_Z],
          rot: [Math.PI / 2, -slopeAngle, 0],
        },
      ]),
      aisleRoadSouth: mergeTransformedGeometries([
        { geo: southAisleGeo, pos: [0, 0.008, southAisleLen / 2], rot: [-Math.PI / 2, 0, 0] },
        { geo: sideWalkGeo, pos: [sideWalkCx, 0.008, 1.8], rot: [-Math.PI / 2, 0, 0] },
      ]),
      aisleRoadNorthGreen: mergeTransformedGeometries([
        { geo: northAisleGeo, pos: [0, 0.008, -northAisleLen / 2], rot: [-Math.PI / 2, 0, 0] },
        { geo: westCorridorGeo, pos: [-10.135, 0.008, -10.885], rot: [-Math.PI / 2, 0, 0] },
        { geo: southEntryCorridorGeo, pos: [-5.25, 0.008, -1.91], rot: [-Math.PI / 2, 0, 0] },
        { geo: eastSeamGeo, pos: [-1.925, 0.008, -12.675], rot: [-Math.PI / 2, 0, 0] },
        { geo: officeNorthWalkGeo, pos: [-11.825, 0.008, -23.4], rot: [-Math.PI / 2, 0, 0] },
        { geo: basicSkillNorthJoinGeo, pos: [-5.25, 0.008, -20.525], rot: [-Math.PI / 2, 0, 0] },
      ]),
      yellowLines: mergeTransformedGeometries(yellowParts),
      bollards: mergeTransformedGeometries(hazardParts),
      testPlafonGrid: mergeTransformedGeometries(plafonGridParts),
      testPlafonLedBodies: mergeTransformedGeometries(plafonLedBodyParts),
      testPlafonLedDiffusers: mergeTransformedGeometries(plafonLedDiffuserParts),
      midHeader,
      exitHeader,
    };

    bollardGeo.dispose();
    roofSlopeGeo.dispose();
    skylightGeo.dispose();
    southAisleGeo.dispose();
    sideWalkGeo.dispose();
    sideWalkEdgeGeo.dispose();
    northAisleGeo.dispose();
    westCorridorGeo.dispose();
    southEntryCorridorGeo.dispose();
    eastSeamGeo.dispose();
    officeNorthWalkGeo.dispose();
    basicSkillNorthJoinGeo.dispose();
    edgeLineFullGeo.dispose();
    edgeLineSouthNorthStubGeo.dispose();
    edgeLineSouthMainGeo.dispose();
    edgeLineNorthBayGeo.dispose();
    edgeLineOfficeNorthBayGeo.dispose();
    classWallEdgeLineGeo.dispose();
    westCurbNorth.dispose();
    westCurbSouth.dispose();
    gridBarNS.dispose();
    gridBarEW.dispose();
    ledBodyGeo.dispose();
    ledDiffuserGeo.dispose();

    return out;
  }, [eaveY, ridgeY, halfSpan, slopeLen, slopeAngle, leftWallW, leftWallCenterX, rightWallW, rightWallCenterX]);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    if (bulbsInstRef.current) {
      HIGHBAY_COORDS.forEach(([lx, z], i) => {
        dummy.position.set(lx, eaveY - 0.45, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        bulbsInstRef.current!.setMatrixAt(i, dummy.matrix);
      });
      bulbsInstRef.current.instanceMatrix.needsUpdate = true;
    }
    if (poolsInstRef.current) {
      LIGHT_POOL_COORDS.forEach(([lx, z], i) => {
        dummy.position.set(lx, 0.025, z);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        poolsInstRef.current!.setMatrixAt(i, dummy.matrix);
      });
      poolsInstRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [eaveY]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const { roofMode, lightsOn } = usePlantStore.getState();

    // Roof cutaway logic matching BuildingShell
    if (roofGroupRef.current) {
      let showRoof = true;
      if (roofMode === 'open') {
        showRoof = false;
      } else if (roofMode === 'closed') {
        showRoof = true;
      } else {
        camera.getWorldDirection(_lookVec);
        const insideHall =
          camera.position.x > TRAINING_CENTER.minX + 0.5 &&
          camera.position.x < TRAINING_CENTER.maxX - 0.5 &&
          camera.position.z > TRAINING_CENTER.minZ + 0.5 &&
          camera.position.z < TRAINING_CENTER.maxZ - 0.5 &&
          camera.position.y < eaveY - 0.4;
        const steepDown = _lookVec.y < -0.26 && camera.position.y > 5.0;
        showRoof = insideHall || (camera.position.y < eaveY + 1.0 && !steepDown);
      }
      roofGroupRef.current.visible = showRoof;
    }

    // Flat drop ceiling (plafon) ONLY inside Ruang Tes & Kelas when camera is in lower/eye-level preview;
    // always stays hidden whenever viewing from above (overhead/isometric/high corner) or Roof Open mode
    if (testPlafonGroupRef.current) {
      let showPlafon = false;
      if (roofMode !== 'open') {
        camera.getWorldDirection(_lookVec);
        const lookingFromAbove =
          camera.position.y >= TEST_PLAFON_Y - 0.15 || (_lookVec.y < -0.32 && camera.position.y > 3.9);
        showPlafon = !lookingFromAbove;
      }
      testPlafonGroupRef.current.visible = showPlafon;
    }

    const targetLight = lightsOn ? 1 : 0;
    const prev = lightLevelRef.current;
    const next = prev + (targetLight - prev) * Math.min(1, dt * 7);
    const lvl = Math.abs(targetLight - next) < 0.002 ? targetLight : next;
    lightLevelRef.current = lvl;

    mats.bulb.emissiveIntensity = 4.0 * lvl;
    mats.bulb.color.lerpColors(BULB_OFF_COLOR, BULB_ON_COLOR, lvl);
    mats.testPlafonLed.emissiveIntensity = 3.1 * lvl;
    mats.testPlafonLed.color.lerpColors(BULB_OFF_COLOR, BULB_ON_COLOR, lvl);
    mats.testPlafon.emissiveIntensity = 0.24 * lvl;
    mats.lightPool.opacity = 0.52 * lvl;
    if (poolsInstRef.current) poolsInstRef.current.visible = lvl > 0.01;

    // Smoothly slide double glass doors open/closed when clicked
    const targetSlide = midDoorOpen ? 1 : 0;
    slideProgressRef.current += (targetSlide - slideProgressRef.current) * Math.min(1, dt * 6.5);
    const slideOffset = slideProgressRef.current * 1.18;
    if (leftSlideLeafRef.current) leftSlideLeafRef.current.position.x = -0.82 - slideOffset;
    if (rightSlideLeafRef.current) rightSlideLeafRef.current.position.x = 0.82 + slideOffset;

    // Smoothly slide West side glass door open/closed when clicked
    const targetSideSlide = sideDoorOpen ? 1 : 0;
    sideSlideProgressRef.current += (targetSideSlide - sideSlideProgressRef.current) * Math.min(1, dt * 6.5);
    if (sideDoorLeafRef.current) sideDoorLeafRef.current.position.z = -0.05 + sideSlideProgressRef.current * 1.18;
  });

  const dividerUpperH = TRAINING_CENTER.wallH - TRAINING_CENTER.dividerDoorH;
  const dividerUpperY = TRAINING_CENTER.dividerDoorH + dividerUpperH / 2;

  const handleFloorDoubleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    simRuntime.cameraControlBridge.focusPoint?.([e.point.x, 0, e.point.z]);
  };

  return (
    <group name="training-center-scene">
      {/* Room 1 Floor (South: Training Mesin) — glossy warm yellow industrial epoxy matching factory photo */}
      <mesh
        position={[MID_X, -0.05, SOUTH_LEN / 2]}
        material={mats.floorMachineYellow}
        receiveShadow
        onDoubleClick={handleFloorDoubleClick}
      >
        <boxGeometry args={[WIDTH, 0.1, SOUTH_LEN]} />
      </mesh>

      {/* Room 2 Floor (North: Ruang Tes & Kelas — extended +6m North for spacious bay beyond Office Room) */}
      <mesh
        position={[MID_X, -0.05, -NORTH_LEN / 2]}
        material={mats.floorTest}
        receiveShadow
        onDoubleClick={handleFloorDoubleClick}
      >
        <boxGeometry args={[WIDTH, 0.1, NORTH_LEN]} />
      </mesh>

      {/* Center Walkway: grey epoxy in Training Mesin (South) & glossy emerald green in Ruang Tes & Kelas (North) */}
      <mesh
        geometry={merged.aisleRoadSouth}
        material={MATS.aisleGrey}
        receiveShadow
        onDoubleClick={handleFloorDoubleClick}
      />
      <mesh
        geometry={merged.aisleRoadNorthGreen}
        material={mats.walkwayGreen}
        receiveShadow
        onDoubleClick={handleFloorDoubleClick}
      />
      <mesh geometry={merged.yellowLines} material={MATS.safetyYellow} />

      {/* Concrete Curbs & Protective Bollards (side walls stay clean without protruding steel pillars) */}
      <mesh geometry={merged.curbs} material={MATS.curbConcrete} receiveShadow />
      <mesh geometry={merged.bollards} material={mats.hazard} castShadow />

      {/* 4 PERMANENT OUTER CORRUGATED WALLS */}
      <group name="tc-wall-west">
        <mesh position={[TRAINING_CENTER.minX, wallY - 0.5, MID_Z]} material={mats.west}>
          <boxGeometry args={[0.22, wallH - 1.0, DEPTH]} />
        </mesh>
        <mesh position={[TRAINING_CENTER.minX, TRAINING_CENTER.wallH - 0.5, MID_Z]} material={mats.clerestory}>
          <boxGeometry args={[0.14, 0.95, DEPTH - 1]} />
        </mesh>

        {/* Interactive Brushed-Aluminum Sliding Glass Side Door on West Wall (Z = 1.80, matching factory photo!) */}
        <group name="tc-west-side-door" position={[TRAINING_CENTER.minX + 0.14, 0, 1.8]}>
          {/* Dark recessed inner hallway alcove behind glass so the door shows realistic depth */}
          <mesh position={[-0.01, 1.18, 0]}>
            <boxGeometry args={[0.04, 2.34, 2.18]} />
            <meshStandardMaterial color="#1e293b" roughness={0.85} />
          </mesh>
          {/* Subtle inner corridor light strip inside alcove */}
          <mesh position={[0.012, 2.28, 0]}>
            <boxGeometry args={[0.02, 0.05, 1.85]} />
            <meshStandardMaterial color="#e2e8f0" emissive="#cbd5e1" emissiveIntensity={1.2} />
          </mesh>

          {/* Outer Brushed-Silver Aluminum Door Jamb Frame & Long Top Overhead Sliding Track Rail */}
          <mesh position={[0.06, 2.46, 0.55]} material={MATS.silverMetal} castShadow>
            <boxGeometry args={[0.1, 0.11, 4.15]} />
          </mesh>
          <mesh position={[0.04, 2.36, 0]} material={MATS.silverMetal}>
            <boxGeometry args={[0.08, 0.07, 2.32]} />
          </mesh>
          <mesh position={[0.04, 1.19, -1.12]} material={MATS.silverMetal}>
            <boxGeometry args={[0.08, 2.38, 0.08]} />
          </mesh>
          <mesh position={[0.04, 1.19, 1.12]} material={MATS.silverMetal}>
            <boxGeometry args={[0.08, 2.38, 0.08]} />
          </mesh>

          {/* Fixed Glass Sidelight Pane (South half) */}
          <group position={[0.04, 0, 0.56]}>
            <mesh position={[0, 2.29, 0]} material={MATS.silverMetal}>
              <boxGeometry args={[0.05, 0.07, 1.04]} />
            </mesh>
            <mesh position={[0, 0.07, 0]} material={MATS.silverMetal}>
              <boxGeometry args={[0.05, 0.11, 1.04]} />
            </mesh>
            <mesh position={[0, 1.18, -0.5]} material={MATS.silverMetal}>
              <boxGeometry args={[0.05, 2.24, 0.06]} />
            </mesh>
            <mesh position={[0, 1.18, 0]} material={mats.slidingGlass}>
              <boxGeometry args={[0.016, 2.16, 0.96]} />
            </mesh>
          </group>

          {/* Clickable Sliding Glass Door Leaf with "AWAS KACA !!!" Decal (slides South along Z on click) */}
          <group
            ref={sideDoorLeafRef}
            position={[0.09, 0, -0.05]}
            onClick={(e) => {
              e.stopPropagation();
              setSideDoorOpen((o) => !o);
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              setSideDoorHovered(true);
              document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => {
              setSideDoorHovered(false);
              document.body.style.cursor = 'auto';
            }}
          >
            {/* Perimeter aluminum frame around sliding leaf */}
            <mesh position={[0, 2.3, -0.48]} material={sideDoorHovered ? MATS.safetyYellow : MATS.silverMetal}>
              <boxGeometry args={[0.06, 0.08, 1.18]} />
            </mesh>
            <mesh position={[0, 0.08, -0.48]} material={MATS.silverMetal}>
              <boxGeometry args={[0.06, 0.12, 1.18]} />
            </mesh>
            <mesh position={[0, 1.19, -1.03]} material={MATS.silverMetal}>
              <boxGeometry args={[0.06, 2.26, 0.08]} />
            </mesh>
            <mesh position={[0, 1.19, 0.07]} material={MATS.silverMetal}>
              <boxGeometry args={[0.06, 2.26, 0.08]} />
            </mesh>
            {/* Large clear glass sheet */}
            <mesh position={[0, 1.19, -0.48]} material={mats.slidingGlass}>
              <boxGeometry args={[0.016, 2.12, 1.02]} />
            </mesh>
            {/* Vertical brushed-chrome pull handle */}
            <mesh position={[0.05, 1.12, 0.0]} material={MATS.chromeMetal}>
              <boxGeometry args={[0.04, 0.36, 0.032]} />
            </mesh>
            {/* Authentic white-and-red "AWAS KACA !!!" safety sticker centered on the glass (Photo!) */}
            <mesh position={[0.015, 1.38, -0.48]} rotation={[0, Math.PI / 2, 0]}>
              <planeGeometry args={[0.32, 0.32]} />
              <meshStandardMaterial map={signTex.awasKaca} roughness={0.3} />
            </mesh>
          </group>

          {/* Overhead Signboard above the Side Door ("PINTU SAMPING — JALUR AKSES SAMPING") */}
          <mesh position={[0.08, 2.94, 0]} rotation={[0, Math.PI / 2, 0]}>
            <boxGeometry args={[2.1, 0.56, 0.06]} />
            <meshPhysicalMaterial map={signTex.sideDoorSign} roughness={0.34} clearcoat={0.4} />
          </mesh>

          {/* Dark-Green Entrance Doormat right at the Side Door threshold */}
          <mesh position={[0.42, 0.015, 0]} material={mats.portalMatGreen} receiveShadow>
            <boxGeometry args={[0.56, 0.016, 1.65]} />
          </mesh>
        </group>
      </group>

      <group name="tc-wall-east">
        <mesh position={[TRAINING_CENTER.maxX, wallY - 0.5, MID_Z]} material={mats.east}>
          <boxGeometry args={[0.22, wallH - 1.0, DEPTH]} />
        </mesh>
        <mesh position={[TRAINING_CENTER.maxX, TRAINING_CENTER.wallH - 0.5, MID_Z]} material={mats.clerestory}>
          <boxGeometry args={[0.14, 0.95, DEPTH - 1]} />
        </mesh>
      </group>

      <group name="tc-wall-north">
        <mesh position={[MID_X, wallY, TRAINING_CENTER.minZ]} material={mats.north}>
          <boxGeometry args={[WIDTH, wallH, 0.22]} />
        </mesh>
      </group>

      <group name="tc-wall-south">
        <mesh position={[MID_X, wallY, TRAINING_CENTER.maxZ]} material={mats.south}>
          <boxGeometry args={[WIDTH, wallH, 0.22]} />
        </mesh>

        {/* Clickable Exit Double Door back to Plan 2 (aligned with walkway X = 0) */}
        <group
          position={[0, TRAINING_CENTER.curbH, TRAINING_CENTER.maxZ - 0.06]}
          onClick={(e) => {
            e.stopPropagation();
            document.body.style.cursor = 'auto';
            switchRoom('plan2');
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            setExitHovered(true);
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            setExitHovered(false);
            document.body.style.cursor = 'auto';
          }}
        >
          <mesh position={[0, 1.32, 0]} material={exitHovered ? MATS.safetyYellow : MATS.darkSteel}>
            <boxGeometry args={[TRAINING_CENTER.southExitDoorW + 0.14, 2.66, 0.28]} />
          </mesh>
          <mesh position={[-0.66, 1.28, -0.04]} material={mats.doorLeaf}>
            <boxGeometry args={[1.28, 2.56, 0.24]} />
          </mesh>
          <mesh position={[0.66, 1.28, -0.04]} material={mats.doorLeaf}>
            <boxGeometry args={[1.28, 2.56, 0.24]} />
          </mesh>
          <mesh position={[-0.66, 1.82, -0.17]} material={mats.clerestory}>
            <boxGeometry args={[0.52, 0.56, 0.03]} />
          </mesh>
          <mesh position={[0.66, 1.82, -0.17]} material={mats.clerestory}>
            <boxGeometry args={[0.52, 0.56, 0.03]} />
          </mesh>
          <mesh position={[-0.14, 1.12, -0.19]} material={MATS.chromeMetal}>
            <boxGeometry args={[0.06, 0.42, 0.05]} />
          </mesh>
          <mesh position={[0.14, 1.12, -0.19]} material={MATS.chromeMetal}>
            <boxGeometry args={[0.06, 0.42, 0.05]} />
          </mesh>
        </group>

        <mesh
          position={[0, 2.74 + TRAINING_CENTER.curbH, TRAINING_CENTER.maxZ - 0.16]}
          geometry={merged.exitHeader}
          material={mats.hazard}
        />

        {/* Signboard above South Exit Door */}
        <mesh position={[0, 3.62 + TRAINING_CENTER.curbH, TRAINING_CENTER.maxZ - 0.16]} rotation={[0, Math.PI, 0]}>
          <boxGeometry args={[3.2, 0.82, 0.08]} />
          <meshPhysicalMaterial map={signTex.backToPlan2} roughness={0.34} clearcoat={0.42} />
        </mesh>
      </group>

      {/* CENTER DIVIDING WALL (Z = 0) WITH TRAINING CENTER GREEN PORTAL, DOUBLE GLASS DOOR & SEE-THROUGH SAFETY WINDOW */}
      <group name="tc-divider-wall">
        {/* Left (wider) full-height crisp white wall section */}
        <mesh position={[leftWallCenterX, wallY, 0]} material={mats.divider} castShadow receiveShadow>
          <boxGeometry args={[leftWallW, wallH, 0.24]} />
        </mesh>

        {/* Right wall section (X: +1.70 .. +14.0) with a REAL punched 2-pane see-through window (X: 4.45 .. 6.75, Y: 1.02 .. 2.48)
            connecting the Big TV lounge in Ruang Training Mesin straight through to Safety Zone! */}
        {/* West pier between center door (+1.70) and window left (+4.45) */}
        <mesh position={[3.075, wallY, 0]} material={mats.divider} castShadow receiveShadow>
          <boxGeometry args={[2.75, wallH, 0.24]} />
        </mesh>
        {/* East pier between window right (+6.75) and East outer wall (+14.0) */}
        <mesh position={[10.375, wallY, 0]} material={mats.divider} castShadow receiveShadow>
          <boxGeometry args={[7.25, wallH, 0.24]} />
        </mesh>
        {/* Lower wall sill beneath window (Y: 0.28 .. 1.02) */}
        <mesh position={[5.6, 0.65, 0]} material={mats.divider} castShadow receiveShadow>
          <boxGeometry args={[2.3, 0.74, 0.24]} />
        </mesh>
        {/* Upper wall transom above window (Y: 2.48 .. 7.60) */}
        <mesh position={[5.6, 5.04, 0]} material={mats.divider} castShadow receiveShadow>
          <boxGeometry args={[2.3, 5.12, 0.24]} />
        </mesh>

        {/* Real 2-Pane Silver-Aluminum Framed Clear Glass Viewing Window (See-through to Safety Zone!) */}
        <group name="tc-divider-safety-window" position={[5.6, 1.75, 0]}>
          {/* Perimeter aluminum frame wrapping both North & South faces of the 0.24 m wall */}
          <mesh position={[0, 0.73, 0]} material={MATS.silverMetal} castShadow>
            <boxGeometry args={[2.34, 0.06, 0.27]} />
          </mesh>
          <mesh position={[0, -0.73, 0]} material={MATS.silverMetal} castShadow>
            <boxGeometry args={[2.34, 0.06, 0.27]} />
          </mesh>
          <mesh position={[-1.14, 0, 0]} material={MATS.silverMetal} castShadow>
            <boxGeometry args={[0.06, 1.46, 0.27]} />
          </mesh>
          <mesh position={[1.14, 0, 0]} material={MATS.silverMetal} castShadow>
            <boxGeometry args={[0.06, 1.46, 0.27]} />
          </mesh>
          {/* Center vertical silver mullion dividing the 2 clear panes */}
          <mesh position={[0, 0, 0]} material={MATS.silverMetal} castShadow>
            <boxGeometry args={[0.055, 1.44, 0.26]} />
          </mesh>
          {/* Truly transparent architectural glass sheet */}
          <mesh material={mats.slidingGlass}>
            <boxGeometry args={[2.22, 1.4, 0.016]} />
          </mesh>
        </group>

        {/* Transom wall above center doorway */}
        <mesh position={[0, dividerUpperY, 0]} material={mats.divider} castShadow receiveShadow>
          <boxGeometry args={[TRAINING_CENTER.dividerDoorW, dividerUpperH, 0.24]} />
        </mesh>

        {/* Thick Forest-Green Portal Pillars (Left & Right) + Matching Top Lintel Beam */}
        <mesh position={[-(doorHalfW + 0.3), 1.38, 0.14]} material={mats.portalGreen} castShadow receiveShadow>
          <boxGeometry args={[0.6, 2.76, 0.44]} />
        </mesh>
        <mesh position={[doorHalfW + 0.3, 1.38, 0.14]} material={mats.portalGreen} castShadow receiveShadow>
          <boxGeometry args={[0.6, 2.76, 0.44]} />
        </mesh>
        <mesh position={[0, 2.71, 0.14]} material={mats.portalGreen} castShadow>
          <boxGeometry args={[TRAINING_CENTER.dividerDoorW + 1.2, 0.12, 0.44]} />
        </mesh>

        {/* "SHARE IDEA" (left blue) & "SHARE COMMENT" (right orange) pillar posters */}
        <mesh position={[-(doorHalfW + 0.3), 2.28, 0.365]}>
          <planeGeometry args={[0.42, 0.56]} />
          <meshStandardMaterial map={signTex.shareIdea} roughness={0.35} />
        </mesh>
        <mesh position={[doorHalfW + 0.3, 2.28, 0.365]}>
          <planeGeometry args={[0.42, 0.56]} />
          <meshStandardMaterial map={signTex.shareComment} roughness={0.35} />
        </mesh>

        {/* Dark-Green Floor Welcome Mat directly in front of the double sliding glass doors */}
        <mesh position={[0, 0.015, 0.48]} material={mats.portalMatGreen} receiveShadow>
          <boxGeometry args={[TRAINING_CENTER.dividerDoorW + 0.1, 0.016, 0.56]} />
        </mesh>

        {/* Outer White Aluminum Door Track Frame */}
        <mesh position={[0, 2.64, 0.02]} material={MATS.panelWhite}>
          <boxGeometry args={[TRAINING_CENTER.dividerDoorW, 0.07, 0.14]} />
        </mesh>
        <mesh position={[-(doorHalfW - 0.03), 1.34, 0.02]} material={MATS.panelWhite}>
          <boxGeometry args={[0.06, 2.66, 0.14]} />
        </mesh>
        <mesh position={[doorHalfW - 0.03, 1.34, 0.02]} material={MATS.panelWhite}>
          <boxGeometry args={[0.06, 2.66, 0.14]} />
        </mesh>

        {/* Interactive White Aluminum Double Glass Sliding Doors (click to slide open/closed) */}
        <group
          onClick={(e) => {
            e.stopPropagation();
            setMidDoorOpen((o) => !o);
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            setMidDoorHovered(true);
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            setMidDoorHovered(false);
            document.body.style.cursor = 'auto';
          }}
        >
          {/* Left Sliding Glass Leaf */}
          <group ref={leftSlideLeafRef} position={[-0.82, 0, 0.04]}>
            {/* Top, Mid-Transom & Bottom White Aluminum Rails */}
            <mesh position={[0, 2.57, 0]} material={midDoorHovered ? MATS.safetyYellow : MATS.panelWhite}>
              <boxGeometry args={[1.64, 0.09, 0.06]} />
            </mesh>
            <mesh position={[0, 1.08, 0]} material={MATS.panelWhite}>
              <boxGeometry args={[1.64, 0.08, 0.06]} />
            </mesh>
            <mesh position={[0, 0.06, 0]} material={MATS.panelWhite}>
              <boxGeometry args={[1.64, 0.1, 0.06]} />
            </mesh>
            {/* Outer & Center Meeting Stiles */}
            <mesh position={[-0.78, 1.32, 0]} material={MATS.panelWhite}>
              <boxGeometry args={[0.08, 2.56, 0.06]} />
            </mesh>
            <mesh position={[0.78, 1.32, 0]} material={MATS.panelWhite}>
              <boxGeometry args={[0.08, 2.56, 0.06]} />
            </mesh>
            {/* Clear Glossy Glass Panes (Upper & Lower) */}
            <mesh position={[0, 1.82, 0]} material={mats.slidingGlass}>
              <boxGeometry args={[1.48, 1.4, 0.016]} />
            </mesh>
            <mesh position={[0, 0.57, 0]} material={mats.slidingGlass}>
              <boxGeometry args={[1.48, 0.94, 0.016]} />
            </mesh>
            {/* Vertical Pull Handle on Center Stile */}
            <mesh position={[0.72, 1.16, 0.055]} material={MATS.chromeMetal}>
              <boxGeometry args={[0.032, 0.34, 0.04]} />
            </mesh>
            <mesh position={[0.72, 1.16, -0.055]} material={MATS.chromeMetal}>
              <boxGeometry args={[0.032, 0.34, 0.04]} />
            </mesh>
            {/* Small "PINTU GESER" warning strip sticker */}
            <mesh position={[0.42, 1.24, 0.018]} material={MATS.panelWhite}>
              <planeGeometry args={[0.38, 0.07]} />
            </mesh>
          </group>

          {/* Right Sliding Glass Leaf */}
          <group ref={rightSlideLeafRef} position={[0.82, 0, -0.02]}>
            <mesh position={[0, 2.57, 0]} material={midDoorHovered ? MATS.safetyYellow : MATS.panelWhite}>
              <boxGeometry args={[1.64, 0.09, 0.06]} />
            </mesh>
            <mesh position={[0, 1.08, 0]} material={MATS.panelWhite}>
              <boxGeometry args={[1.64, 0.08, 0.06]} />
            </mesh>
            <mesh position={[0, 0.06, 0]} material={MATS.panelWhite}>
              <boxGeometry args={[1.64, 0.1, 0.06]} />
            </mesh>
            <mesh position={[-0.78, 1.32, 0]} material={MATS.panelWhite}>
              <boxGeometry args={[0.08, 2.56, 0.06]} />
            </mesh>
            <mesh position={[0.78, 1.32, 0]} material={MATS.panelWhite}>
              <boxGeometry args={[0.08, 2.56, 0.06]} />
            </mesh>
            <mesh position={[0, 1.82, 0]} material={mats.slidingGlass}>
              <boxGeometry args={[1.48, 1.4, 0.016]} />
            </mesh>
            <mesh position={[0, 0.57, 0]} material={mats.slidingGlass}>
              <boxGeometry args={[1.48, 0.94, 0.016]} />
            </mesh>
            <mesh position={[-0.72, 1.16, 0.055]} material={MATS.chromeMetal}>
              <boxGeometry args={[0.032, 0.34, 0.04]} />
            </mesh>
            <mesh position={[-0.72, 1.16, -0.055]} material={MATS.chromeMetal}>
              <boxGeometry args={[0.032, 0.34, 0.04]} />
            </mesh>
          </group>
        </group>

        {/* Full-Width Brushed Aluminum Portal Fascia: "TRAINING CENTER FUNDAMENTAL | [SHTS HEX] | Saga Wish Key" */}
        <group
          position={[0, 3.07, 0.24]}
          onClick={(e) => {
            e.stopPropagation();
            activateTrainingPreset('tcDividerDoor');
          }}
        >
          <mesh material={MATS.silverMetal} castShadow>
            <boxGeometry args={[TRAINING_CENTER.dividerDoorW + 1.24, 0.62, 0.28]} />
          </mesh>
          <mesh position={[0, 0, 0.144]}>
            <planeGeometry args={[TRAINING_CENTER.dividerDoorW + 1.2, 0.59]} />
            <meshStandardMaterial map={signTex.portalFascia} roughness={0.28} metalness={0.14} />
          </mesh>
        </group>

        {/* Large Upper "Welcome To — PT SAGA HIKARI TEKNINDO SEJATI — TRAINING CENTER Saga Wish Key" Banner */}
        <mesh position={[0, 4.18, 0.14]} castShadow>
          <boxGeometry args={[3.86, 1.26, 0.035]} />
          <meshStandardMaterial map={signTex.welcomeBanner} roughness={0.42} metalness={0.04} />
        </mesh>

        {/* Reverse-side Signboard facing North (-Z) inside Ruang Tes & Kelas */}
        <mesh position={[0, 3.22, -0.16]} rotation={[0, Math.PI, 0]}>
          <boxGeometry args={[3.4, 0.82, 0.08]} />
          <meshPhysicalMaterial map={signTex.toMachineRoom} roughness={0.34} clearcoat={0.42} />
        </mesh>
      </group>

      {/* ROOF, TRUSSES & HIGH-BAY LIGHTS (Responds to Atap Auto/Buka/Tutup & Lampu ON/OFF) */}
      <group ref={roofGroupRef}>
        <mesh geometry={merged.roofSteelBlue} material={MATS.steelBlue} />
        <mesh geometry={merged.roofShades} material={MATS.darkSteel} />
        <mesh geometry={merged.roofDeck} material={MATS.roofPanel} />
        <mesh geometry={merged.roofSkylights} material={MATS.skylight} />

        <instancedMesh
          ref={bulbsInstRef}
          args={[undefined, undefined, HIGHBAY_COORDS.length]}
          material={mats.bulb}
        >
          <sphereGeometry args={[0.28, 14, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
        </instancedMesh>
      </group>

      {/* DROP CEILING (PLAFON) — STRICTLY FOR RUANG TES & KELAS ONLY (Visible in lower previews, hidden from above) */}
      <group ref={testPlafonGroupRef} name="tc-test-room-plafon">
        {/* Main downward-facing flat white acoustic ceiling plane */}
        <mesh
          position={[MID_X, TEST_PLAFON_Y, -NORTH_LEN / 2]}
          rotation={[Math.PI / 2, 0, 0]}
          material={mats.testPlafon}
        >
          <planeGeometry args={[WIDTH - 0.24, NORTH_LEN - 0.24]} />
        </mesh>
        {/* Subtle acoustic T-bar ceiling grid & rows of slim white LED tube batten lights */}
        <mesh geometry={merged.testPlafonGrid} material={mats.testPlafonGrid} />
        <mesh geometry={merged.testPlafonLedBodies} material={MATS.panelWhite} />
        <mesh geometry={merged.testPlafonLedDiffusers} material={mats.testPlafonLed} />
      </group>

      {/* INSTANCED FLOOR LIGHT POOLS */}
      <instancedMesh
        ref={poolsInstRef}
        args={[undefined, undefined, LIGHT_POOL_COORDS.length]}
        material={mats.lightPool}
        renderOrder={1}
      >
        <planeGeometry args={[6.8, 6.8]} />
      </instancedMesh>

      {/* Enclosed Glass-Fronted "CLASS ROOM" & "OFFICE ROOM" + All Training Dojo Zones & Divider Shoe Rack */}
      <TrainingClassroom />
      <TrainingOfficeRoom />
      <TrainingOfficeNorthBay />
      <TrainingBasicSkillZone />
      <TrainingSafetyZone />
      <TrainingBasicMentalityZone />
      <TrainingProductKnowledgeZone />
      <TrainingQualityAwarenessZone />
      <TrainingMachiningZone />
      <TrainingDividerShoeRack />
      <TrainingPortalTvLounge />
      <TrainingPlatingMachine />
      <TrainingEdmAndCornerMachines />
      <TrainingRobotCell />
      <TrainingWarehouseSimulator />
      <TrainingHeatTreatmentLine />
      <TrainingGreenMachinesRow />

      {/* FLOOR ZONE DECALS */}
      <group visible={labelsVisible}>
        {floorDecals.map((d) => (
          <mesh key={d.title} rotation={[-Math.PI / 2, 0, 0]} position={[d.x, 0.018, d.z]}>
            <planeGeometry args={[d.w, d.h]} />
            <meshBasicMaterial map={d.tex} transparent opacity={0.92} />
          </mesh>
        ))}
      </group>
    </group>
  );
});
