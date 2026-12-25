import { memo, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { TRAINING_CENTER } from '../../../constants/trainingCenterConfig';
import { simRuntime, usePlantStore } from '../../../store/usePlantStore';
import { GeometryPart, mergeTransformedGeometries } from '../../../three/geometryUtils';
import { MATS, getRoundedBox } from '../../../three/materials';
import {
  getTcAttendanceScreenTexture,
  getTcClassroomSignTexture,
  getTcScheduleBoardTexture,
} from '../../../three/textures';

// Classroom footprint joined flush to the West outer wall (-17.85) inside the South-West corner
// of Ruang Tes & Kelas, with East glass facade at X = -6.75 creating a true-to-photo 3.30 m green corridor
// directly beside the compact Blue Basic Skill / Game Zone island (X = -3.45 .. -0.35)
const CR_MIN_X = -17.85;
const CR_MAX_X = -6.75; // 11.1 m wide (West outer wall -> East glass facade)
const CR_MIN_Z = -11.45;
const CR_MAX_Z = -0.22; // 11.23 m long (North -> South)
const CR_W = CR_MAX_X - CR_MIN_X;
const CR_D = CR_MAX_Z - CR_MIN_Z;
const CR_CX = (CR_MIN_X + CR_MAX_X) / 2;
const CR_CZ = (CR_MIN_Z + CR_MAX_Z) / 2;
// Full exterior wall height matches all building walls (7.6 m); interior drop ceiling stays at 3.45 m like photo
const CR_H = TRAINING_CENTER.wallH;
const INT_CEIL_Y = 3.45;
const WALL_T = 0.16;

// East facade layout (Z runs from CR_MAX_Z = -0.22 Northward to CR_MIN_Z = -11.45)
const DOOR_Z_START = -0.58;
const DOOR_W = 1.46;
const DOOR_Z_END = DOOR_Z_START - DOOR_W; // -2.04
const DOOR_H = 2.38;

const PIER_Z_END = -3.12; // 1.08 m solid wall pier holding schedule clipboard, STC monitor & barcode scanner
const WIN_Z_START = PIER_Z_END;
const WIN_Z_END = -11.05; // 7.93 m wide 4-bay glass window strip
const WIN_BOT_Y = 0.88;
const WIN_TOP_Y = 2.58;
const WIN_COUNT = 4;

const _lookVec = new THREE.Vector3();

interface ClassroomGeos {
  creamSteel: THREE.BufferGeometry;
  deskTopCream: THREE.BufferGeometry;
  chairGrey: THREE.BufferGeometry;
  blueCaps: THREE.BufferGeometry;
  woodDesk: THREE.BufferGeometry;
  darkParts: THREE.BufferGeometry;
  chromeParts: THREE.BufferGeometry;
  whiteFixtures: THREE.BufferGeometry;
  navyWaiting: THREE.BufferGeometry;
  gallonBlue: THREE.BufferGeometry;
  windowGlass: THREE.BufferGeometry;
  windowFrames: THREE.BufferGeometry;
}

let cachedCrGeos: ClassroomGeos | null = null;

function pushStudentDeskAndChair(
  creamSteel: GeometryPart[],
  deskTopCream: GeometryPart[],
  chairGrey: GeometryPart[],
  blueCaps: GeometryPart[],
  x: number,
  z: number
) {
  // Modern school/training desk facing North (-Z): cream H-frame steel + blue foot caps + cream tabletop
  const footBar = getRoundedBox(0.045, 0.04, 0.44, 0.012, 1);
  const footCap = getRoundedBox(0.056, 0.055, 0.085, 0.015, 1);
  const legPost = getRoundedBox(0.042, 0.68, 0.048, 0.01, 1);
  const crossBar = getRoundedBox(0.54, 0.036, 0.036, 0.008, 1);
  const bookTray = getRoundedBox(0.54, 0.09, 0.36, 0.012, 1);
  const deskTop = getRoundedBox(0.64, 0.03, 0.46, 0.01, 2);

  for (const sx of [-0.26, 0.26]) {
    creamSteel.push(
      { geo: footBar, pos: [x + sx, 0.025, z] },
      { geo: legPost, pos: [x + sx, 0.38, z + 0.04] }
    );
    blueCaps.push(
      { geo: footCap, pos: [x + sx, 0.028, z - 0.2] },
      { geo: footCap, pos: [x + sx, 0.028, z + 0.2] }
    );
  }
  creamSteel.push(
    { geo: crossBar, pos: [x, 0.22, z + 0.04] },
    { geo: bookTray, pos: [x, 0.65, z] }
  );
  deskTopCream.push({ geo: deskTop, pos: [x, 0.745, z] });

  // Matching chair right behind desk (+Z side, facing North -Z)
  const cz = z + 0.48;
  const cFoot = getRoundedBox(0.04, 0.035, 0.38, 0.01, 1);
  const cCap = getRoundedBox(0.05, 0.048, 0.075, 0.012, 1);
  const cLeg = getRoundedBox(0.036, 0.4, 0.04, 0.008, 1);
  const cBackPost = getRoundedBox(0.032, 0.38, 0.034, 0.008, 1);
  const cSeat = getRoundedBox(0.42, 0.042, 0.38, 0.016, 2);
  const cBack = getRoundedBox(0.43, 0.24, 0.038, 0.014, 2);

  for (const sx of [-0.18, 0.18]) {
    creamSteel.push(
      { geo: cFoot, pos: [x + sx, 0.022, cz] },
      { geo: cLeg, pos: [x + sx, 0.22, cz] },
      { geo: cBackPost, pos: [x + sx, 0.56, cz + 0.16], rot: [0.1, 0, 0] }
    );
    blueCaps.push(
      { geo: cCap, pos: [x + sx, 0.024, cz - 0.17] },
      { geo: cCap, pos: [x + sx, 0.024, cz + 0.17] }
    );
  }
  chairGrey.push(
    { geo: cSeat, pos: [x, 0.43, cz] },
    { geo: cBack, pos: [x, 0.69, cz + 0.18], rot: [0.08, 0, 0] }
  );
}

function getClassroomGeos(): ClassroomGeos {
  if (cachedCrGeos) return cachedCrGeos;

  const creamSteel: GeometryPart[] = [];
  const deskTopCream: GeometryPart[] = [];
  const chairGrey: GeometryPart[] = [];
  const blueCaps: GeometryPart[] = [];
  const woodDesk: GeometryPart[] = [];
  const darkParts: GeometryPart[] = [];
  const chromeParts: GeometryPart[] = [];
  const whiteFixtures: GeometryPart[] = [];
  const navyWaiting: GeometryPart[] = [];
  const gallonBlue: GeometryPart[] = [];
  const windowGlass: GeometryPart[] = [];
  const windowFrames: GeometryPart[] = [];

  // 1. 18 Student Desks & Chairs: 3 paired columns (6 across) x 3 rows facing North (-Z) toward front whiteboard
  const pairCenterXs = [-15.65, -12.35, -9.05];
  const rowZs = [-7.55, -5.45, -3.35];
  for (const rz of rowZs) {
    for (const pcx of pairCenterXs) {
      pushStudentDeskAndChair(creamSteel, deskTopCream, chairGrey, blueCaps, pcx - 0.34, rz);
      pushStudentDeskAndChair(creamSteel, deskTopCream, chairGrey, blueCaps, pcx + 0.34, rz);
    }
  }

  // 2. Front Instructor Desk (warm wood, North-West, oriented sideways facing East +X like Photo 3) + Black Swivel Chair
  const instX = -16.25;
  const instZ = -9.95;
  woodDesk.push(
    { geo: getRoundedBox(0.76, 0.05, 1.52, 0.015, 2), pos: [instX, 0.74, instZ] },
    { geo: getRoundedBox(0.7, 0.72, 0.05, 0.01, 1), pos: [instX, 0.36, instZ - 0.72] },
    { geo: getRoundedBox(0.68, 0.72, 0.48, 0.015, 2), pos: [instX, 0.36, instZ + 0.5] },
    { geo: getRoundedBox(0.04, 0.52, 1.38, 0.01, 1), pos: [instX + 0.3, 0.44, instZ - 0.02] }
  );
  // Black swivel chair behind sideways instructor desk (West side, facing East +X)
  darkParts.push(
    { geo: getRoundedBox(0.46, 0.07, 0.48, 0.025, 2), pos: [instX - 0.56, 0.46, instZ - 0.1] },
    { geo: getRoundedBox(0.07, 0.48, 0.46, 0.025, 2), pos: [instX - 0.76, 0.74, instZ - 0.1] },
    { geo: new THREE.CylinderGeometry(0.032, 0.032, 0.38, 10), pos: [instX - 0.56, 0.24, instZ - 0.1] },
    { geo: new THREE.CylinderGeometry(0.28, 0.28, 0.05, 10), pos: [instX - 0.56, 0.05, instZ - 0.1] }
  );
  // Small black laptop on sideways instructor desk facing West (-X) toward the instructor
  darkParts.push(
    { geo: getRoundedBox(0.24, 0.02, 0.36, 0.005, 1), pos: [instX + 0.02, 0.775, instZ - 0.06] },
    { geo: getRoundedBox(0.016, 0.24, 0.36, 0.004, 1), pos: [instX + 0.14, 0.88, instZ - 0.06], rot: [0, 0, -0.25] }
  );

  // 3. Large Rolling Whiteboard (North-East front wall, matching Photos 2 & 3)
  const wbX = -10.5;
  const wbZ = -10.85;
  const wbW = 2.55;
  const wbH = 1.24;
  whiteFixtures.push({ geo: getRoundedBox(wbW, wbH, 0.04, 0.008, 1), pos: [wbX, 1.54, wbZ] });
  chromeParts.push(
    // Aluminum perimeter border & marker tray
    { geo: getRoundedBox(wbW + 0.07, 0.045, 0.06, 0.01, 1), pos: [wbX, 1.54 + wbH / 2 + 0.015, wbZ] },
    { geo: getRoundedBox(wbW + 0.07, 0.055, 0.1, 0.01, 1), pos: [wbX, 1.54 - wbH / 2 - 0.018, wbZ + 0.025] },
    { geo: getRoundedBox(0.045, wbH + 0.06, 0.06, 0.01, 1), pos: [wbX - wbW / 2 - 0.015, 1.54, wbZ] },
    { geo: getRoundedBox(0.045, wbH + 0.06, 0.06, 0.01, 1), pos: [wbX + wbW / 2 + 0.015, 1.54, wbZ] },
    // Rolling stand legs
    { geo: getRoundedBox(0.045, 1.48, 0.045, 0.01, 1), pos: [wbX - wbW / 2 + 0.08, 0.76, wbZ] },
    { geo: getRoundedBox(0.045, 1.48, 0.045, 0.01, 1), pos: [wbX + wbW / 2 - 0.08, 0.76, wbZ] },
    { geo: getRoundedBox(0.05, 0.05, 0.56, 0.01, 1), pos: [wbX - wbW / 2 + 0.08, 0.07, wbZ] },
    { geo: getRoundedBox(0.05, 0.05, 0.56, 0.01, 1), pos: [wbX + wbW / 2 - 0.08, 0.07, wbZ] }
  );
  // Blue whiteboard eraser on tray
  blueCaps.push({ geo: getRoundedBox(0.14, 0.036, 0.055, 0.008, 1), pos: [wbX - 0.85, 0.94, wbZ + 0.05] });
  // Stand casters
  for (const sx of [wbX - wbW / 2 + 0.08, wbX + wbW / 2 - 0.08]) {
    for (const sz of [wbZ - 0.24, wbZ + 0.24]) {
      darkParts.push({ geo: new THREE.CylinderGeometry(0.032, 0.032, 0.03, 10), pos: [sx, 0.032, sz], rot: [0, 0, Math.PI / 2] });
    }
  }

  // 4. Split Air Conditioner mounted high on West wall (matching Photos 2 & 3)
  whiteFixtures.push({
    geo: getRoundedBox(0.24, 0.34, 1.06, 0.04, 2),
    pos: [CR_MIN_X + 0.22, 2.74, -7.2],
  });
  darkParts.push({
    geo: getRoundedBox(0.03, 0.06, 0.92, 0.01, 1),
    pos: [CR_MIN_X + 0.34, 2.64, -7.2],
  });

  // 5. Rear South Wall Waiting Row (3 dark-blue padded chairs + water dispenser + rolling cart, seen in Photo 1)
  for (let i = 0; i < 3; i++) {
    const wx = -8.45 - i * 0.56;
    const wz = CR_MAX_Z - 0.44;
    navyWaiting.push(
      { geo: getRoundedBox(0.46, 0.06, 0.44, 0.02, 2), pos: [wx, 0.44, wz] },
      { geo: getRoundedBox(0.46, 0.42, 0.06, 0.02, 2), pos: [wx, 0.72, wz + 0.19] }
    );
    chromeParts.push(
      { geo: getRoundedBox(0.024, 0.43, 0.024, 0.006, 1), pos: [wx - 0.19, 0.215, wz - 0.18] },
      { geo: getRoundedBox(0.024, 0.43, 0.024, 0.006, 1), pos: [wx + 0.19, 0.215, wz - 0.18] },
      { geo: getRoundedBox(0.024, 0.43, 0.024, 0.006, 1), pos: [wx - 0.19, 0.215, wz + 0.18] },
      { geo: getRoundedBox(0.024, 0.43, 0.024, 0.006, 1), pos: [wx + 0.19, 0.215, wz + 0.18] }
    );
  }
  // White Gallon Water Dispenser beside waiting chairs
  const dispX = -10.8;
  const dispZ = CR_MAX_Z - 0.46;
  whiteFixtures.push({ geo: getRoundedBox(0.36, 0.96, 0.36, 0.03, 2), pos: [dispX, 0.48, dispZ] });
  darkParts.push({ geo: getRoundedBox(0.28, 0.22, 0.06, 0.01, 1), pos: [dispX, 0.68, dispZ - 0.16] });
  gallonBlue.push({ geo: new THREE.CylinderGeometry(0.14, 0.14, 0.42, 16), pos: [dispX, 1.17, dispZ] });

  // Small 2-tier white rolling utility cart (Photo 1)
  const cartX = -11.75;
  const cartZ = CR_MAX_Z - 0.54;
  whiteFixtures.push(
    { geo: getRoundedBox(0.62, 0.04, 0.42, 0.01, 1), pos: [cartX, 0.78, cartZ] },
    { geo: getRoundedBox(0.62, 0.04, 0.42, 0.01, 1), pos: [cartX, 0.32, cartZ] }
  );
  for (const cx of [-0.28, 0.28]) {
    for (const cz of [-0.18, 0.18]) {
      chromeParts.push({ geo: new THREE.CylinderGeometry(0.014, 0.014, 0.78, 8), pos: [cartX + cx, 0.4, cartZ + cz] });
    }
  }

  // 6. Exterior Attendance Wall Mounts (on East pier between sliding door & windows, matching Photo 1)
  const pierZ = (DOOR_Z_END + PIER_Z_END) / 2; // -2.58
  const pierFaceX = CR_MAX_X + WALL_T / 2 + 0.01;
  // Black monitor bezel + barcode scanner + cradle
  darkParts.push(
    { geo: getRoundedBox(0.045, 0.32, 0.52, 0.01, 1), pos: [pierFaceX + 0.02, 1.5, pierZ] },
    // Handheld barcode scanner in wall holster right below screen
    { geo: getRoundedBox(0.09, 0.16, 0.07, 0.015, 2), pos: [pierFaceX + 0.045, 1.12, pierZ - 0.16], rot: [0, 0, -0.22] },
    { geo: getRoundedBox(0.07, 0.09, 0.06, 0.01, 1), pos: [pierFaceX + 0.035, 1.01, pierZ - 0.16] },
    // Small black binder clip at top of hanging schedule clipboard
    { geo: getRoundedBox(0.04, 0.045, 0.07, 0.008, 1), pos: [pierFaceX + 0.015, 2.34, pierZ] }
  );

  // 7. 4-Bay Aluminum Viewing Window Wall along East Walkway (Z: -3.12 .. -11.05, Y: 0.88 .. 2.58)
  const totalWinLen = WIN_Z_START - WIN_Z_END; // 7.93 m
  const bayLen = totalWinLen / WIN_COUNT;
  const winH = WIN_TOP_Y - WIN_BOT_Y;
  const winMidY = (WIN_TOP_Y + WIN_BOT_Y) / 2;
  const winCenterZ = (WIN_Z_START + WIN_Z_END) / 2;

  // Top & bottom aluminum window tracks
  windowFrames.push(
    { geo: getRoundedBox(0.14, 0.07, totalWinLen + 0.08, 0.01, 1), pos: [CR_MAX_X, WIN_TOP_Y - 0.02, winCenterZ] },
    { geo: getRoundedBox(0.14, 0.07, totalWinLen + 0.08, 0.01, 1), pos: [CR_MAX_X, WIN_BOT_Y + 0.02, winCenterZ] }
  );
  // 5 vertical aluminum mullions dividing the 4 glass window panes
  for (let i = 0; i <= WIN_COUNT; i++) {
    const mz = WIN_Z_START - i * bayLen;
    windowFrames.push({
      geo: getRoundedBox(0.14, winH + 0.04, 0.07, 0.01, 1),
      pos: [CR_MAX_X, winMidY, mz],
    });
  }
  // Single clear architectural glass sheet spanning all 4 bays
  windowGlass.push({
    geo: new THREE.BoxGeometry(0.018, winH - 0.06, totalWinLen - 0.06),
    pos: [CR_MAX_X, winMidY, winCenterZ],
  });

  cachedCrGeos = {
    creamSteel: mergeTransformedGeometries(creamSteel),
    deskTopCream: mergeTransformedGeometries(deskTopCream),
    chairGrey: mergeTransformedGeometries(chairGrey),
    blueCaps: mergeTransformedGeometries(blueCaps),
    woodDesk: mergeTransformedGeometries(woodDesk),
    darkParts: mergeTransformedGeometries(darkParts),
    chromeParts: mergeTransformedGeometries(chromeParts),
    whiteFixtures: mergeTransformedGeometries(whiteFixtures),
    navyWaiting: mergeTransformedGeometries(navyWaiting),
    gallonBlue: mergeTransformedGeometries(gallonBlue),
    windowGlass: mergeTransformedGeometries(windowGlass),
    windowFrames: mergeTransformedGeometries(windowFrames),
  };

  return cachedCrGeos;
}

const LED_TUBE_COORDS: [number, number][] = [
  [-15.0, -3.2],
  [-15.0, -6.2],
  [-15.0, -9.2],
  [-9.6, -3.2],
  [-9.6, -6.2],
  [-9.6, -9.2],
];

/**
 * Enclosed Glass-Fronted "CLASS ROOM" inside the South-West corner of Ruang Tes & Kelas:
 * - Glossy yellow epoxy floor, crisp white partition walls, auto-cutaway ceiling with 6 LED tubes & projector
 * - East walkway facade: blue "CLASS ROOM" sign, clickable sliding glass door, hanging schedule clipboard,
 *   wall-mounted STC attendance screen + barcode scanner, and 4-bay silver-framed viewing windows
 * - Interior: 18 student desks & grey chairs (cream steel + blue foot caps), wood instructor desk,
 *   rolling whiteboard, wall AC, waiting chairs, water dispenser & utility cart
 */
export const TrainingClassroom = memo(function TrainingClassroom() {
  const geos = useMemo(() => getClassroomGeos(), []);
  const signTex = useMemo(() => getTcClassroomSignTexture(), []);
  const scheduleTex = useMemo(() => getTcScheduleBoardTexture(), []);
  const screenTex = useMemo(() => getTcAttendanceScreenTexture(), []);
  const { camera } = useThree();

  const [doorOpen, setDoorOpen] = useState(false);
  const [doorHovered, setDoorHovered] = useState(false);

  const doorLeafRef = useRef<THREE.Group>(null);
  const ceilingGroupRef = useRef<THREE.Group>(null);
  const doorSlideRef = useRef(0);

  const mats = useMemo(
    () => ({
      yellowFloor: new THREE.MeshStandardMaterial({
        color: 0xdab846,
        roughness: 0.68,
        metalness: 0.02,
        envMapIntensity: 0.32,
      }),
      wallWhite: new THREE.MeshStandardMaterial({
        color: 0xf4f6f9,
        roughness: 0.56,
        metalness: 0.04,
      }),
      creamSteel: new THREE.MeshStandardMaterial({
        color: 0xe9e6dc,
        roughness: 0.38,
        metalness: 0.24,
      }),
      deskTopCream: new THREE.MeshStandardMaterial({
        color: 0xe6dca8,
        roughness: 0.42,
        metalness: 0.04,
      }),
      chairGrey: new THREE.MeshStandardMaterial({
        color: 0x7e8591,
        roughness: 0.52,
        metalness: 0.06,
      }),
      woodDesk: new THREE.MeshStandardMaterial({
        color: 0x9b6b3e,
        roughness: 0.55,
        metalness: 0.05,
      }),
      clearGlass: new THREE.MeshPhysicalMaterial({
        color: 0xdbeafe,
        roughness: 0.05,
        metalness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      }),
      ledTube: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: new THREE.Color(0xeef6ff),
        emissiveIntensity: 1.15,
        roughness: 0.15,
        toneMapped: false,
      }),
      gallonBlue: new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        roughness: 0.12,
        metalness: 0.04,
        clearcoat: 0.9,
        transparent: true,
        opacity: 0.68,
      }),
    }),
    []
  );

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const { roofMode, lightsOn } = usePlantStore.getState();

    // Smooth click-to-slide (or proximity auto-open in Walk Mode) classroom glass door
    const doorMidZ = (DOOR_Z_START + DOOR_Z_END) / 2;
    const walkNearDoor =
      simRuntime.walk.active &&
      Math.hypot(simRuntime.walk.x - CR_MAX_X, simRuntime.walk.z - doorMidZ) < 2.35;
    const target = doorOpen || walkNearDoor ? 1 : 0;
    doorSlideRef.current += (target - doorSlideRef.current) * Math.min(1, dt * 6.5);
    if (doorLeafRef.current) {
      doorLeafRef.current.position.z = doorMidZ - doorSlideRef.current * 1.12;
    }

    // Sync classroom ceiling & LED tubes with Ruang Tes & Kelas plafon:
    // visible in lower previews, always hidden when viewing from above or Roof Open
    if (ceilingGroupRef.current) {
      let showCeiling = false;
      if (roofMode !== 'open') {
        camera.getWorldDirection(_lookVec);
        const lookingFromAbove =
          camera.position.y >= 4.47 || (_lookVec.y < -0.32 && camera.position.y > 3.9);
        showCeiling = !lookingFromAbove;
      }
      ceilingGroupRef.current.visible = showCeiling;
    }

    mats.ledTube.emissiveIntensity = lightsOn ? 1.15 : 0.05;
  });

  const pierZ = (DOOR_Z_END + PIER_Z_END) / 2; // -2.58
  const pierLen = DOOR_Z_END - PIER_Z_END; // 1.08
  const pierFaceX = CR_MAX_X + WALL_T / 2 + 0.008;

  const southStubLen = CR_MAX_Z - DOOR_Z_START; // 0.36
  const northStubLen = WIN_Z_END - CR_MIN_Z; // 0.40
  const winLen = WIN_Z_START - WIN_Z_END; // 7.93
  const winCenterZ = (WIN_Z_START + WIN_Z_END) / 2;
  const doorCenterZ = (DOOR_Z_START + DOOR_Z_END) / 2;

  return (
    <group name="training-classroom">
      {/* Glossy Golden-Yellow Epoxy Floor inside Classroom */}
      <mesh position={[CR_CX, 0.015, CR_CZ]} material={mats.yellowFloor} receiveShadow>
        <boxGeometry args={[CR_W - 0.06, 0.022, CR_D - 0.06]} />
      </mesh>

      {/* Solid Perimeter Walls: flush white lining on West outer wall, North partition, and South partition */}
      <mesh position={[CR_MIN_X, CR_H / 2, CR_CZ]} material={mats.wallWhite} receiveShadow>
        <boxGeometry args={[0.08, CR_H, CR_D]} />
      </mesh>
      <mesh position={[CR_CX, CR_H / 2, CR_MIN_Z]} material={mats.wallWhite} castShadow receiveShadow>
        <boxGeometry args={[CR_W, CR_H, WALL_T]} />
      </mesh>
      <mesh position={[CR_CX, CR_H / 2, CR_MAX_Z]} material={mats.wallWhite} castShadow receiveShadow>
        <boxGeometry args={[CR_W, CR_H, WALL_T]} />
      </mesh>

      {/* East Walkway Facade Wall Segments (with Sliding Door Opening + Pier + 4-Bay Window Cutout) */}
      {/* South corner stub */}
      <mesh position={[CR_MAX_X, CR_H / 2, CR_MAX_Z - southStubLen / 2]} material={mats.wallWhite} castShadow receiveShadow>
        <boxGeometry args={[WALL_T, CR_H, southStubLen]} />
      </mesh>
      {/* Transom above sliding door */}
      <mesh position={[CR_MAX_X, DOOR_H + (CR_H - DOOR_H) / 2, doorCenterZ]} material={mats.wallWhite} castShadow receiveShadow>
        <boxGeometry args={[WALL_T, CR_H - DOOR_H, DOOR_W]} />
      </mesh>
      {/* Solid middle pier between door & 4-bay window (holds schedule clipboard + STC screen + scanner) */}
      <mesh position={[CR_MAX_X, CR_H / 2, pierZ]} material={mats.wallWhite} castShadow receiveShadow>
        <boxGeometry args={[WALL_T, CR_H, pierLen]} />
      </mesh>
      {/* Lower apron wall under 4-bay windows */}
      <mesh position={[CR_MAX_X, WIN_BOT_Y / 2, winCenterZ]} material={mats.wallWhite} castShadow receiveShadow>
        <boxGeometry args={[WALL_T, WIN_BOT_Y, winLen]} />
      </mesh>
      {/* Upper header wall above 4-bay windows */}
      <mesh position={[CR_MAX_X, WIN_TOP_Y + (CR_H - WIN_TOP_Y) / 2, winCenterZ]} material={mats.wallWhite} castShadow receiveShadow>
        <boxGeometry args={[WALL_T, CR_H - WIN_TOP_Y, winLen]} />
      </mesh>
      {/* North corner stub */}
      <mesh position={[CR_MAX_X, CR_H / 2, CR_MIN_Z + northStubLen / 2]} material={mats.wallWhite} castShadow receiveShadow>
        <boxGeometry args={[WALL_T, CR_H, northStubLen]} />
      </mesh>

      {/* Blue Acrylic "CLASS ROOM" Nameplate above Sliding Door */}
      <mesh position={[pierFaceX + 0.008, 2.74, doorCenterZ]} rotation={[0, Math.PI / 2, 0]}>
        <boxGeometry args={[0.58, 0.34, 0.025]} />
        <meshStandardMaterial map={signTex} roughness={0.28} metalness={0.08} />
      </mesh>

      {/* Hanging Schedule Clipboard on Pier */}
      <mesh position={[pierFaceX + 0.008, 2.04, pierZ]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.42, 0.58]} />
        <meshStandardMaterial map={scheduleTex} roughness={0.45} />
      </mesh>

      {/* Wall-Mounted STC Attendance Screen Display on Pier */}
      <mesh position={[pierFaceX + 0.044, 1.5, pierZ]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.48, 0.28]} />
        <meshStandardMaterial
          map={screenTex}
          emissive="#dbeafe"
          emissiveMap={screenTex}
          emissiveIntensity={0.42}
          roughness={0.18}
        />
      </mesh>

      {/* 4-Bay Silver-Aluminum Framed Clear Glass Windows */}
      <mesh geometry={geos.windowFrames} material={MATS.silverMetal} castShadow />
      <mesh geometry={geos.windowGlass} material={mats.clearGlass} />

      {/* Outer Door Frame Track */}
      <mesh position={[CR_MAX_X, DOOR_H - 0.03, doorCenterZ]} material={MATS.silverMetal}>
        <boxGeometry args={[0.15, 0.06, DOOR_W + 0.04]} />
      </mesh>

      {/* Clickable Silver-Aluminum Sliding Glass Classroom Door */}
      <group
        ref={doorLeafRef}
        position={[CR_MAX_X - 0.03, 0, doorCenterZ]}
        onClick={(e) => {
          e.stopPropagation();
          setDoorOpen((o) => !o);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setDoorHovered(true);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setDoorHovered(false);
          document.body.style.cursor = 'auto';
        }}
      >
        {/* Aluminum door perimeter + horizontal mid-rail */}
        <mesh position={[0, DOOR_H - 0.06, 0]} material={doorHovered ? MATS.safetyYellow : MATS.silverMetal}>
          <boxGeometry args={[0.055, 0.09, DOOR_W]} />
        </mesh>
        <mesh position={[0, 0.96, 0]} material={MATS.silverMetal}>
          <boxGeometry args={[0.055, 0.095, DOOR_W]} />
        </mesh>
        <mesh position={[0, 0.05, 0]} material={MATS.silverMetal}>
          <boxGeometry args={[0.055, 0.09, DOOR_W]} />
        </mesh>
        <mesh position={[0, DOOR_H / 2, DOOR_W / 2 - 0.045]} material={MATS.silverMetal}>
          <boxGeometry args={[0.055, DOOR_H - 0.04, 0.09]} />
        </mesh>
        <mesh position={[0, DOOR_H / 2, -(DOOR_W / 2 - 0.045)]} material={MATS.silverMetal}>
          <boxGeometry args={[0.055, DOOR_H - 0.04, 0.09]} />
        </mesh>
        {/* Clear glass panes (upper & lower) */}
        <mesh position={[0, 1.65, 0]} material={mats.clearGlass}>
          <boxGeometry args={[0.016, 1.28, DOOR_W - 0.18]} />
        </mesh>
        <mesh position={[0, 0.5, 0]} material={mats.clearGlass}>
          <boxGeometry args={[0.016, 0.82, DOOR_W - 0.18]} />
        </mesh>
        {/* Recessed metallic pull handle + instruction sticker strip */}
        <mesh position={[0.032, 1.12, DOOR_W / 2 - 0.045]} material={MATS.darkSteel}>
          <boxGeometry args={[0.02, 0.18, 0.04]} />
        </mesh>
        <mesh position={[0.018, 1.12, DOOR_W / 2 - 0.34]} material={MATS.panelWhite}>
          <boxGeometry args={[0.008, 0.065, 0.36]} />
        </mesh>
      </group>

      {/* Merged Interior Classroom Furniture & Equipment */}
      <mesh geometry={geos.creamSteel} material={mats.creamSteel} castShadow receiveShadow />
      <mesh geometry={geos.deskTopCream} material={mats.deskTopCream} castShadow receiveShadow />
      <mesh geometry={geos.chairGrey} material={mats.chairGrey} castShadow receiveShadow />
      <mesh geometry={geos.blueCaps} material={MATS.toteBlue} />
      <mesh geometry={geos.woodDesk} material={mats.woodDesk} castShadow receiveShadow />
      <mesh geometry={geos.darkParts} material={MATS.darkSteel} castShadow />
      <mesh geometry={geos.chromeParts} material={MATS.chromeMetal} castShadow />
      <mesh geometry={geos.whiteFixtures} material={MATS.panelWhite} castShadow receiveShadow />
      <mesh geometry={geos.navyWaiting} material={MATS.operatorNavy} castShadow />
      <mesh geometry={geos.gallonBlue} material={mats.gallonBlue} />

      {/* Auto-Cutaway White Interior Acoustic Drop Ceiling (y = 3.45m) + 6 LED Tubes + Ceiling Projector */}
      <group ref={ceilingGroupRef}>
        <mesh position={[CR_CX, INT_CEIL_Y + 0.05, CR_CZ]} material={mats.wallWhite} receiveShadow>
          <boxGeometry args={[CR_W - 0.08, 0.1, CR_D - 0.08]} />
        </mesh>

        {/* 2 rows x 3 bright linear LED tube lights */}
        {LED_TUBE_COORDS.map(([lx, lz]) => (
          <mesh key={`cr-led-${lx}-${lz}`} position={[lx, INT_CEIL_Y - 0.04, lz]} material={mats.ledTube}>
            <boxGeometry args={[0.08, 0.045, 1.35]} />
          </mesh>
        ))}

        {/* Ceiling-Mounted White Projector hanging on black drop pole aimed North toward front wall */}
        <group position={[CR_CX, INT_CEIL_Y - 0.42, -7.8]}>
          <mesh position={[0, 0.22, 0]} material={MATS.darkSteel}>
            <cylinderGeometry args={[0.025, 0.025, 0.44, 10]} />
          </mesh>
          <mesh material={MATS.panelWhite} castShadow>
            <boxGeometry args={[0.38, 0.12, 0.3]} />
          </mesh>
          <mesh position={[0.08, 0, -0.155]} rotation={[Math.PI / 2, 0, 0]} material={MATS.darkSteel}>
            <cylinderGeometry args={[0.036, 0.036, 0.04, 12]} />
          </mesh>
        </group>
      </group>
    </group>
  );
});
