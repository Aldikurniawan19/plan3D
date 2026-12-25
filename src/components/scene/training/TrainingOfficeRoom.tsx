import { memo, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { TRAINING_CENTER } from '../../../constants/trainingCenterConfig';
import { simRuntime, usePlantStore } from '../../../store/usePlantStore';
import { GeometryPart, mergeTransformedGeometries } from '../../../three/geometryUtils';
import { MATS, getRoundedBox } from '../../../three/materials';
import {
  getTcCertificateTexture,
  getTcOfficeSignTexture,
  getTcOfficeTvTexture,
  getTcWhiteboardNotesTexture,
} from '../../../three/textures';

// Office Room sits immediately North of Class Room (sharing wall Z = -11.45) and flush with West wall (-17.85),
// with East glass facade aligned at X = -6.75 right across the 3.30 m green corridor from Basic Skill Zone (Photo 2!)
const OF_MIN_X = -17.85;
const OF_MAX_X = -6.75; // 11.1 m wide (aligned flush with Class Room!)
const OF_MIN_Z = -21.65;
const OF_MAX_Z = -11.45; // 10.2 m long (shared partition wall with Class Room at -11.45)
const OF_W = OF_MAX_X - OF_MIN_X;
const OF_D = OF_MAX_Z - OF_MIN_Z;
const OF_CX = (OF_MIN_X + OF_MAX_X) / 2; // -12.3
const OF_CZ = (OF_MIN_Z + OF_MAX_Z) / 2; // -16.55
const OF_H = TRAINING_CENTER.wallH; // 7.6 m full height matching Class Room & outer walls
const INT_CEIL_Y = 3.45;
const WALL_T = 0.16;

// East facade (facing +X): clickable sliding door right beside the Class Room partition wall (Z = -11.45)
// followed Northward by 3 wide aluminum-framed viewing glass windows
const DOOR_Z_START = -11.82;
const DOOR_W = 1.42;
const DOOR_Z_END = DOOR_Z_START - DOOR_W; // -13.24
const DOOR_H = 2.38;
const WIN_Z_START = -13.64;
const WIN_Z_END = -21.3; // 7.66 m wide 3-bay aluminum glass window strip (matching photo!)
const WIN_BOT_Y = 0.88;
const WIN_TOP_Y = 2.58;

// North wall also features a wide 4-bay glass viewing strip alongside the North-West Gallery green corridor
const NWIN_X_START = -16.8;
const NWIN_X_END = -7.8;

const _lookVec = new THREE.Vector3();

interface OfficeGeos {
  lightWood: THREE.BufferGeometry;
  warmWood: THREE.BufferGeometry;
  darkSteel: THREE.BufferGeometry;
  chromeParts: THREE.BufferGeometry;
  blueChair: THREE.BufferGeometry;
  whiteParts: THREE.BufferGeometry;
  silverFrames: THREE.BufferGeometry;
  clearGlass: THREE.BufferGeometry;
  jacketBlue: THREE.BufferGeometry;
  staffShirt: THREE.BufferGeometry;
  staffSkin: THREE.BufferGeometry;
  accentColors: THREE.BufferGeometry;
}

let cachedOfficeGeos: OfficeGeos | null = null;

function pushBlueMeetingChair(
  blueChair: GeometryPart[],
  chromeParts: GeometryPart[],
  x: number,
  z: number,
  rotY: number
) {
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  const toW = (lx: number, ly: number, lz: number): [number, number, number] => [
    x + lx * cos + lz * sin,
    ly,
    z - lx * sin + lz * cos,
  ];

  // Royal-blue padded seat & curved backrest
  blueChair.push(
    { geo: getRoundedBox(0.46, 0.055, 0.44, 0.02, 2), pos: toW(0, 0.44, 0), rot: [0, rotY, 0] },
    { geo: getRoundedBox(0.45, 0.36, 0.055, 0.02, 2), pos: toW(0, 0.72, -0.2), rot: [-0.08, rotY, 0] }
  );
  // Chrome tubular legs & backrest uprights
  const leg = new THREE.CylinderGeometry(0.013, 0.013, 0.44, 8);
  const post = new THREE.CylinderGeometry(0.012, 0.012, 0.34, 8);
  for (const sx of [-0.19, 0.19]) {
    chromeParts.push(
      { geo: leg, pos: toW(sx, 0.22, 0.17) },
      { geo: leg, pos: toW(sx, 0.22, -0.17) },
      { geo: post, pos: toW(sx, 0.57, -0.19), rot: [-0.08, rotY, 0] }
    );
  }
}

function pushSeatedStaff(
  staffShirt: GeometryPart[],
  staffSkin: GeometryPart[],
  darkSteel: GeometryPart[],
  x: number,
  z: number,
  rotY: number,
  leanFwd = 0.08
) {
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  const toW = (lx: number, ly: number, lz: number): [number, number, number] => [
    x + lx * cos + lz * sin,
    ly,
    z - lx * sin + lz * cos,
  ];
  // Seated trousers & shoes
  darkSteel.push(
    { geo: getRoundedBox(0.34, 0.12, 0.36, 0.05, 2), pos: toW(0, 0.51, 0.06), rot: [0, rotY, 0] },
    { geo: getRoundedBox(0.11, 0.42, 0.11, 0.04, 2), pos: toW(-0.1, 0.26, 0.2), rot: [0, rotY, 0] },
    { geo: getRoundedBox(0.11, 0.42, 0.11, 0.04, 2), pos: toW(0.1, 0.26, 0.2), rot: [0, rotY, 0] }
  );
  // Crisp white long-sleeve office shirt torso & arms resting toward table
  staffShirt.push(
    { geo: getRoundedBox(0.36, 0.42, 0.22, 0.09, 2), pos: toW(0, 0.78, 0.02 + leanFwd * 0.3), rot: [leanFwd, rotY, 0] },
    { geo: getRoundedBox(0.09, 0.09, 0.34, 0.04, 2), pos: toW(-0.2, 0.78, 0.2), rot: [0, rotY, 0] },
    { geo: getRoundedBox(0.09, 0.09, 0.34, 0.04, 2), pos: toW(0.2, 0.78, 0.2), rot: [0, rotY, 0] }
  );
  // Head & dark hair
  staffSkin.push({
    geo: new THREE.SphereGeometry(0.115, 12, 10),
    pos: toW(0, 1.11, 0.04 + leanFwd * 0.55),
  });
  darkSteel.push({
    geo: new THREE.SphereGeometry(0.118, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
    pos: toW(0, 1.125, 0.03 + leanFwd * 0.55),
    rot: [-0.22, rotY, 0],
  });
}

function getOfficeGeos(): OfficeGeos {
  if (cachedOfficeGeos) return cachedOfficeGeos;

  const lightWood: GeometryPart[] = [];
  const warmWood: GeometryPart[] = [];
  const darkSteel: GeometryPart[] = [];
  const chromeParts: GeometryPart[] = [];
  const blueChair: GeometryPart[] = [];
  const whiteParts: GeometryPart[] = [];
  const silverFrames: GeometryPart[] = [];
  const clearGlass: GeometryPart[] = [];
  const jacketBlue: GeometryPart[] = [];
  const staffShirt: GeometryPart[] = [];
  const staffSkin: GeometryPart[] = [];
  const accentColors: GeometryPart[] = [];

  // 1. EAST VIEWING ZONE (right inside East glass windows, visible from Basic Skill Zone like Photo 2!):
  // Light-wood Meeting Table + 6 Royal-Blue Chairs + 2 Seated Staff + Laptop/Papers
  const mtX = -10.15;
  const mtZ = -14.4;
  lightWood.push({ geo: getRoundedBox(2.7, 0.05, 1.24, 0.015, 2), pos: [mtX, 0.74, mtZ] });
  // T-frame metallic grey table legs
  silverFrames.push(
    { geo: getRoundedBox(0.08, 0.71, 0.14, 0.015, 1), pos: [mtX - 0.96, 0.36, mtZ] },
    { geo: getRoundedBox(0.08, 0.71, 0.14, 0.015, 1), pos: [mtX + 0.96, 0.36, mtZ] },
    { geo: getRoundedBox(0.08, 0.05, 0.88, 0.012, 1), pos: [mtX - 0.96, 0.03, mtZ] },
    { geo: getRoundedBox(0.08, 0.05, 0.88, 0.012, 1), pos: [mtX + 0.96, 0.03, mtZ] },
    { geo: getRoundedBox(1.9, 0.05, 0.06, 0.01, 1), pos: [mtX, 0.66, mtZ] }
  );
  // Open silver laptop + meeting papers on table
  chromeParts.push(
    { geo: getRoundedBox(0.34, 0.016, 0.24, 0.004, 1), pos: [mtX - 0.15, 0.775, mtZ + 0.18] },
    { geo: getRoundedBox(0.34, 0.22, 0.014, 0.004, 1), pos: [mtX - 0.15, 0.88, mtZ + 0.06], rot: [-0.25, 0, 0] }
  );
  whiteParts.push(
    { geo: getRoundedBox(0.28, 0.008, 0.22, 0.002, 1), pos: [mtX - 0.72, 0.77, mtZ - 0.18], rot: [0, 0.14, 0] },
    { geo: getRoundedBox(0.26, 0.008, 0.2, 0.002, 1), pos: [mtX + 0.55, 0.77, mtZ + 0.16], rot: [0, -0.1, 0] }
  );

  // 6 Blue Meeting Chairs around table + 1 spare blue chair near whiteboard
  pushBlueMeetingChair(blueChair, chromeParts, mtX - 0.72, mtZ - 0.74, 0);
  pushBlueMeetingChair(blueChair, chromeParts, mtX + 0.08, mtZ - 0.74, 0);
  pushBlueMeetingChair(blueChair, chromeParts, mtX + 0.84, mtZ - 0.74, 0);
  pushBlueMeetingChair(blueChair, chromeParts, mtX - 0.72, mtZ + 0.74, Math.PI);
  pushBlueMeetingChair(blueChair, chromeParts, mtX + 0.08, mtZ + 0.74, Math.PI);
  pushBlueMeetingChair(blueChair, chromeParts, mtX + 0.84, mtZ + 0.74, Math.PI);
  pushBlueMeetingChair(blueChair, chromeParts, -12.4, -16.2, Math.PI * 0.5);

  // 2 Seated Office Staff (matching photo: visible right through East glass windows!)
  pushSeatedStaff(staffShirt, staffSkin, darkSteel, mtX - 0.72, mtZ - 0.72, 0.35, 0.05);
  pushSeatedStaff(staffShirt, staffSkin, darkSteel, mtX - 0.12, mtZ + 0.72, Math.PI + 0.2, 0.22);

  // 2. Stand-Mounted Presentation TV & Rolling Whiteboard (behind meeting table facing East windows — Photo 2!)
  const tvX = -13.15;
  const tvZ = -14.45;
  darkSteel.push(
    // TV black bezel & pedestal stand
    { geo: getRoundedBox(0.06, 0.76, 1.28, 0.015, 2), pos: [tvX, 1.54, tvZ] },
    { geo: new THREE.CylinderGeometry(0.032, 0.038, 1.35, 10), pos: [tvX - 0.04, 0.72, tvZ] },
    { geo: getRoundedBox(0.56, 0.04, 0.76, 0.01, 1), pos: [tvX - 0.04, 0.04, tvZ] }
  );

  // Rolling Whiteboard slightly behind/North of TV
  const wbX = -14.05;
  const wbZ = -16.1;
  const wbW = 2.1;
  const wbH = 1.22;
  whiteParts.push({ geo: getRoundedBox(0.04, wbH, wbW, 0.008, 1), pos: [wbX, 1.56, wbZ] });
  chromeParts.push(
    { geo: getRoundedBox(0.06, 0.045, wbW + 0.07, 0.01, 1), pos: [wbX, 1.56 + wbH / 2 + 0.015, wbZ] },
    { geo: getRoundedBox(0.06, 0.055, wbW + 0.07, 0.01, 1), pos: [wbX + 0.02, 1.56 - wbH / 2 - 0.018, wbZ] },
    { geo: getRoundedBox(0.045, 1.48, 0.045, 0.01, 1), pos: [wbX, 0.76, wbZ - wbW / 2 + 0.08] },
    { geo: getRoundedBox(0.045, 1.48, 0.045, 0.01, 1), pos: [wbX, 0.76, wbZ + wbW / 2 - 0.08] },
    { geo: getRoundedBox(0.54, 0.05, 0.05, 0.01, 1), pos: [wbX, 0.06, wbZ - wbW / 2 + 0.08] },
    { geo: getRoundedBox(0.54, 0.05, 0.05, 0.01, 1), pos: [wbX, 0.06, wbZ + wbW / 2 - 0.08] }
  );

  // 3. WEST WORKSTATION ZONE: Double Dark-Body / Wood-Top Office Desks + Swivel Chairs + Credenza + Awards
  const wsX = -15.2;
  const wsZ = -18.35;
  // Back-to-back workstation desks (dark pedestals + warm wood desktops)
  warmWood.push(
    { geo: getRoundedBox(1.45, 0.048, 0.74, 0.014, 2), pos: [wsX - 0.74, 0.74, wsZ] },
    { geo: getRoundedBox(1.45, 0.048, 0.74, 0.014, 2), pos: [wsX + 0.74, 0.74, wsZ] },
    { geo: getRoundedBox(1.45, 0.048, 0.74, 0.014, 2), pos: [wsX - 0.74, 0.74, wsZ - 0.76] },
    { geo: getRoundedBox(1.45, 0.048, 0.74, 0.014, 2), pos: [wsX + 0.74, 0.74, wsZ - 0.76] }
  );
  darkSteel.push(
    { geo: getRoundedBox(2.84, 0.7, 1.42, 0.02, 2), pos: [wsX, 0.36, wsZ - 0.38] },
    // Desktop monitor + keyboards + laptops on office workstations
    { geo: getRoundedBox(0.05, 0.34, 0.56, 0.01, 1), pos: [wsX - 0.95, 1.02, wsZ - 0.36], rot: [0, Math.PI / 2, 0] },
    { geo: getRoundedBox(0.34, 0.02, 0.24, 0.005, 1), pos: [wsX - 0.2, 0.775, wsZ + 0.08] },
    { geo: getRoundedBox(0.34, 0.22, 0.014, 0.004, 1), pos: [wsX - 0.2, 0.88, wsZ - 0.04], rot: [-0.25, 0, 0] }
  );
  chromeParts.push(
    { geo: getRoundedBox(0.34, 0.016, 0.24, 0.004, 1), pos: [wsX + 0.72, 0.775, wsZ + 0.06] },
    { geo: getRoundedBox(0.34, 0.22, 0.014, 0.004, 1), pos: [wsX + 0.72, 0.88, wsZ - 0.06], rot: [-0.25, 0, 0] }
  );

  // 2 Black Ergonomic Swivel Chairs (one foreground chair with light-blue work shirt draped on backrest like photo!)
  const pushSwivelChair = (cx: number, cz: number, rotY: number, withJacket = false) => {
    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);
    const toW = (lx: number, ly: number, lz: number): [number, number, number] => [
      cx + lx * cos + lz * sin,
      ly,
      cz - lx * sin + lz * cos,
    ];
    darkSteel.push(
      { geo: getRoundedBox(0.48, 0.07, 0.46, 0.025, 2), pos: toW(0, 0.46, 0), rot: [0, rotY, 0] },
      { geo: getRoundedBox(0.46, 0.48, 0.07, 0.025, 2), pos: toW(0, 0.74, -0.2), rot: [-0.08, rotY, 0] },
      { geo: new THREE.CylinderGeometry(0.03, 0.03, 0.36, 10), pos: [cx, 0.25, cz] },
      { geo: new THREE.CylinderGeometry(0.28, 0.28, 0.05, 10), pos: [cx, 0.05, cz] }
    );
    if (withJacket) {
      jacketBlue.push(
        { geo: getRoundedBox(0.49, 0.38, 0.11, 0.035, 2), pos: toW(0, 0.76, -0.21), rot: [-0.08, rotY, 0] },
        { geo: getRoundedBox(0.14, 0.34, 0.09, 0.03, 2), pos: toW(0.24, 0.62, -0.22), rot: [0, rotY, -0.14] }
      );
    }
  };
  pushSwivelChair(wsX + 1.95, wsZ - 0.12, -Math.PI * 0.62, true);
  pushSwivelChair(wsX - 0.55, wsZ + 0.72, Math.PI, false);

  // Low Warm-Wood Filing Cabinet / Credenza along West wall (behind desks) + Trophies & Binders
  warmWood.push({ geo: getRoundedBox(0.56, 0.88, 3.6, 0.02, 2), pos: [OF_MIN_X + 0.38, 0.44, -19.2] });
  darkSteel.push(
    { geo: getRoundedBox(0.04, 0.12, 0.03, 0.005, 1), pos: [OF_MIN_X + 0.68, 0.62, -18.4] },
    { geo: getRoundedBox(0.04, 0.12, 0.03, 0.005, 1), pos: [OF_MIN_X + 0.68, 0.62, -19.9] }
  );
  // Decorative colorful ring binders, awards & small plant pot atop credenza
  for (let b = 0; b < 6; b++) {
    const target = b % 2 === 0 ? blueChair : accentColors;
    target.push({
      geo: getRoundedBox(0.26, 0.3, 0.07, 0.008, 1),
      pos: [OF_MIN_X + 0.36, 1.03, -17.75 - b * 0.1],
    });
  }
  chromeParts.push(
    { geo: new THREE.CylinderGeometry(0.05, 0.08, 0.24, 10), pos: [OF_MIN_X + 0.38, 1.0, -19.35] },
    { geo: new THREE.CylinderGeometry(0.04, 0.07, 0.28, 10), pos: [OF_MIN_X + 0.38, 1.02, -19.72] }
  );
  accentColors.push({
    geo: new THREE.SphereGeometry(0.16, 10, 8),
    pos: [OF_MIN_X + 0.38, 1.12, -20.35],
  });

  // 4. Split AC Unit mounted high on West wall + Round Wall Clock + 2 Framed Paintings on South wall
  whiteParts.push({
    geo: getRoundedBox(0.24, 0.34, 1.06, 0.04, 2),
    pos: [OF_MIN_X + 0.22, 2.74, -17.6],
  });
  darkSteel.push(
    { geo: getRoundedBox(0.03, 0.06, 0.92, 0.01, 1), pos: [OF_MIN_X + 0.34, 2.64, -17.6] },
    // Round black-rimmed wall clock on South wall
    { geo: new THREE.CylinderGeometry(0.18, 0.18, 0.045, 20), pos: [-11.8, 2.48, OF_MAX_Z - 0.11], rot: [Math.PI / 2, 0, 0] },
    // 2 dark wood painting frames on South wall (left of photo)
    { geo: getRoundedBox(0.68, 0.52, 0.04, 0.008, 1), pos: [-9.4, 1.98, OF_MAX_Z - 0.11] },
    { geo: getRoundedBox(0.56, 0.44, 0.04, 0.008, 1), pos: [-14.2, 2.02, OF_MAX_Z - 0.11] }
  );
  whiteParts.push({
    geo: new THREE.CylinderGeometry(0.15, 0.15, 0.05, 20),
    pos: [-11.8, 2.48, OF_MAX_Z - 0.118],
    rot: [Math.PI / 2, 0, 0],
  });
  accentColors.push(
    { geo: getRoundedBox(0.58, 0.42, 0.045, 0.004, 1), pos: [-9.4, 1.98, OF_MAX_Z - 0.115] },
    { geo: getRoundedBox(0.46, 0.34, 0.045, 0.004, 1), pos: [-14.2, 2.02, OF_MAX_Z - 0.115] }
  );

  // 5. East 3-Bay Silver-Aluminum Viewing Windows (Z: -11.82 .. -19.55)
  const eWinLen = WIN_Z_START - WIN_Z_END;
  const eWinH = WIN_TOP_Y - WIN_BOT_Y;
  const eWinMidY = (WIN_TOP_Y + WIN_BOT_Y) / 2;
  const eWinCenterZ = (WIN_Z_START + WIN_Z_END) / 2;
  const eBayLen = eWinLen / 3;

  silverFrames.push(
    { geo: getRoundedBox(0.14, 0.07, eWinLen + 0.08, 0.01, 1), pos: [OF_MAX_X, WIN_TOP_Y - 0.02, eWinCenterZ] },
    { geo: getRoundedBox(0.14, 0.07, eWinLen + 0.08, 0.01, 1), pos: [OF_MAX_X, WIN_BOT_Y + 0.02, eWinCenterZ] }
  );
  for (let i = 0; i <= 3; i++) {
    silverFrames.push({
      geo: getRoundedBox(0.14, eWinH + 0.04, 0.07, 0.01, 1),
      pos: [OF_MAX_X, eWinMidY, WIN_Z_START - i * eBayLen],
    });
  }
  clearGlass.push({
    geo: new THREE.BoxGeometry(0.018, eWinH - 0.06, eWinLen - 0.06),
    pos: [OF_MAX_X, eWinMidY, eWinCenterZ],
  });

  // 6. North Wall 4-Bay Silver-Aluminum Viewing Windows (X: -20.8 .. -12.4, matching right side of photo!)
  const nWinLen = NWIN_X_END - NWIN_X_START;
  const nWinCenterX = (NWIN_X_START + NWIN_X_END) / 2;
  const nBayLen = nWinLen / 4;

  silverFrames.push(
    { geo: getRoundedBox(nWinLen + 0.08, 0.07, 0.14, 0.01, 1), pos: [nWinCenterX, WIN_TOP_Y - 0.02, OF_MIN_Z] },
    { geo: getRoundedBox(nWinLen + 0.08, 0.07, 0.14, 0.01, 1), pos: [nWinCenterX, WIN_BOT_Y + 0.02, OF_MIN_Z] }
  );
  for (let i = 0; i <= 4; i++) {
    silverFrames.push({
      geo: getRoundedBox(0.07, eWinH + 0.04, 0.14, 0.01, 1),
      pos: [NWIN_X_START + i * nBayLen, eWinMidY, OF_MIN_Z],
    });
  }
  clearGlass.push({
    geo: new THREE.BoxGeometry(nWinLen - 0.06, eWinH - 0.06, 0.018),
    pos: [nWinCenterX, eWinMidY, OF_MIN_Z],
  });

  cachedOfficeGeos = {
    lightWood: mergeTransformedGeometries(lightWood),
    warmWood: mergeTransformedGeometries(warmWood),
    darkSteel: mergeTransformedGeometries(darkSteel),
    chromeParts: mergeTransformedGeometries(chromeParts),
    blueChair: mergeTransformedGeometries(blueChair),
    whiteParts: mergeTransformedGeometries(whiteParts),
    silverFrames: mergeTransformedGeometries(silverFrames),
    clearGlass: mergeTransformedGeometries(clearGlass),
    jacketBlue: mergeTransformedGeometries(jacketBlue),
    staffShirt: mergeTransformedGeometries(staffShirt),
    staffSkin: mergeTransformedGeometries(staffSkin),
    accentColors: mergeTransformedGeometries(accentColors),
  };

  return cachedOfficeGeos;
}

const OFFICE_LED_COORDS: [number, number][] = [
  [-15.0, -13.6],
  [-15.0, -16.6],
  [-15.0, -19.6],
  [-9.6, -13.6],
  [-9.6, -16.6],
  [-9.6, -19.6],
];

/**
 * Enclosed Glass-Fronted "OFFICE ROOM" positioned directly beside (North of) the Class Room,
 * sharing the West outer wall & South Class Room partition wall, stopping before the North wall/corner markers.
 */
export const TrainingOfficeRoom = memo(function TrainingOfficeRoom() {
  const geos = useMemo(() => getOfficeGeos(), []);
  const signTex = useMemo(() => getTcOfficeSignTexture(), []);
  const tvTex = useMemo(() => getTcOfficeTvTexture(), []);
  const wbNotesTex = useMemo(() => getTcWhiteboardNotesTexture(), []);
  const cert1Tex = useMemo(() => getTcCertificateTexture('#1e3a8a', 'CERTIFICATE'), []);
  const cert2Tex = useMemo(() => getTcCertificateTexture('#0f766e', 'TRAINING AWARD'), []);
  const cert3Tex = useMemo(() => getTcCertificateTexture('#b45309', 'QUALITY SHTS'), []);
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
      lightWood: new THREE.MeshStandardMaterial({
        color: 0xd6b588,
        roughness: 0.44,
        metalness: 0.04,
      }),
      warmWood: new THREE.MeshStandardMaterial({
        color: 0x9b6b3e,
        roughness: 0.52,
        metalness: 0.05,
      }),
      blueChair: new THREE.MeshPhysicalMaterial({
        color: 0x1d4ed8,
        roughness: 0.42,
        metalness: 0.06,
        clearcoat: 0.35,
      }),
      jacketBlue: new THREE.MeshStandardMaterial({
        color: 0x7c97c2,
        roughness: 0.75,
        metalness: 0.02,
      }),
      staffShirt: new THREE.MeshStandardMaterial({
        color: 0xedf2f7,
        roughness: 0.68,
        metalness: 0.02,
      }),
      accentLeaf: new THREE.MeshStandardMaterial({
        color: 0x2f7d4d,
        roughness: 0.6,
        metalness: 0.04,
      }),
      clearGlass: new THREE.MeshPhysicalMaterial({
        color: 0xdbeafe,
        roughness: 0.05,
        metalness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        transparent: true,
        opacity: 0.2,
        depthWrite: false,
      }),
      ledTube: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: new THREE.Color(0xeef6ff),
        emissiveIntensity: 1.15,
        roughness: 0.15,
        toneMapped: false,
      }),
    }),
    []
  );

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const { roofMode, lightsOn } = usePlantStore.getState();

    const doorMidZ = (DOOR_Z_START + DOOR_Z_END) / 2;
    const walkNearDoor =
      simRuntime.walk.active &&
      Math.hypot(simRuntime.walk.x - OF_MAX_X, simRuntime.walk.z - doorMidZ) < 2.35;
    const target = doorOpen || walkNearDoor ? 1 : 0;
    doorSlideRef.current += (target - doorSlideRef.current) * Math.min(1, dt * 6.5);
    if (doorLeafRef.current) {
      doorLeafRef.current.position.z = doorMidZ - doorSlideRef.current * 1.1;
    }

    // Sync office ceiling & LED tubes with Ruang Tes & Kelas plafon:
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

  const eWinLen = WIN_Z_START - WIN_Z_END;
  const eWinCenterZ = (WIN_Z_START + WIN_Z_END) / 2;
  const doorCenterZ = (DOOR_Z_START + DOOR_Z_END) / 2;
  const southStubLen = OF_MAX_Z - DOOR_Z_START; // 0.37
  const midPierLen = DOOR_Z_END - WIN_Z_START; // 0.40
  const northStubLen = WIN_Z_END - OF_MIN_Z; // 0.35

  const nWinLen = NWIN_X_END - NWIN_X_START;
  const nWinCenterX = (NWIN_X_START + NWIN_X_END) / 2;
  const nWestStubLen = NWIN_X_START - OF_MIN_X; // 1.05
  const nEastStubLen = OF_MAX_X - NWIN_X_END; // 0.75

  const faceOutX = OF_MAX_X + WALL_T / 2 + 0.01;

  return (
    <group name="training-office-room">
      {/* Glossy Golden-Yellow Epoxy Floor matching Class Room */}
      <mesh position={[OF_CX, 0.015, OF_CZ]} material={mats.yellowFloor} receiveShadow>
        <boxGeometry args={[OF_W - 0.06, 0.022, OF_D - 0.06]} />
      </mesh>

      {/* Flush White West Wall Lining (joined seamlessly to outer West wall) */}
      <mesh position={[OF_MIN_X, OF_H / 2, OF_CZ]} material={mats.wallWhite} receiveShadow>
        <boxGeometry args={[0.08, OF_H, OF_D]} />
      </mesh>

      {/* North Wall with 4-Bay Glazed Window Strip (matching right side of Office photo) */}
      <mesh position={[OF_MIN_X + nWestStubLen / 2, OF_H / 2, OF_MIN_Z]} material={mats.wallWhite} castShadow receiveShadow>
        <boxGeometry args={[nWestStubLen, OF_H, WALL_T]} />
      </mesh>
      <mesh position={[OF_MAX_X - nEastStubLen / 2, OF_H / 2, OF_MIN_Z]} material={mats.wallWhite} castShadow receiveShadow>
        <boxGeometry args={[nEastStubLen, OF_H, WALL_T]} />
      </mesh>
      <mesh position={[nWinCenterX, WIN_BOT_Y / 2, OF_MIN_Z]} material={mats.wallWhite} castShadow receiveShadow>
        <boxGeometry args={[nWinLen, WIN_BOT_Y, WALL_T]} />
      </mesh>
      <mesh position={[nWinCenterX, WIN_TOP_Y + (OF_H - WIN_TOP_Y) / 2, OF_MIN_Z]} material={mats.wallWhite} castShadow receiveShadow>
        <boxGeometry args={[nWinLen, OF_H - WIN_TOP_Y, WALL_T]} />
      </mesh>

      {/* East Facade Wall Segments (aligned seamlessly with Class Room at X = -11.65) */}
      <mesh position={[OF_MAX_X, OF_H / 2, OF_MAX_Z - southStubLen / 2]} material={mats.wallWhite} castShadow receiveShadow>
        <boxGeometry args={[WALL_T, OF_H, southStubLen]} />
      </mesh>
      <mesh position={[OF_MAX_X, DOOR_H + (OF_H - DOOR_H) / 2, doorCenterZ]} material={mats.wallWhite} castShadow receiveShadow>
        <boxGeometry args={[WALL_T, OF_H - DOOR_H, DOOR_W]} />
      </mesh>
      <mesh position={[OF_MAX_X, OF_H / 2, (DOOR_Z_END + WIN_Z_START) / 2]} material={mats.wallWhite} castShadow receiveShadow>
        <boxGeometry args={[WALL_T, OF_H, midPierLen]} />
      </mesh>
      <mesh position={[OF_MAX_X, WIN_BOT_Y / 2, eWinCenterZ]} material={mats.wallWhite} castShadow receiveShadow>
        <boxGeometry args={[WALL_T, WIN_BOT_Y, eWinLen]} />
      </mesh>
      <mesh position={[OF_MAX_X, WIN_TOP_Y + (OF_H - WIN_TOP_Y) / 2, eWinCenterZ]} material={mats.wallWhite} castShadow receiveShadow>
        <boxGeometry args={[WALL_T, OF_H - WIN_TOP_Y, eWinLen]} />
      </mesh>
      <mesh position={[OF_MAX_X, OF_H / 2, OF_MIN_Z + northStubLen / 2]} material={mats.wallWhite} castShadow receiveShadow>
        <boxGeometry args={[WALL_T, OF_H, northStubLen]} />
      </mesh>

      {/* Blue Acrylic "OFFICE ROOM" Nameplate above Sliding Door */}
      <mesh position={[faceOutX + 0.008, 2.74, doorCenterZ]} rotation={[0, Math.PI / 2, 0]}>
        <boxGeometry args={[0.58, 0.34, 0.025]} />
        <meshStandardMaterial map={signTex} roughness={0.28} metalness={0.08} />
      </mesh>

      {/* 3 Framed Certificates / Awards mounted above the East 3-bay glass windows (like top of photo) */}
      {[
        { z: -14.92, tex: cert1Tex },
        { z: -17.47, tex: cert2Tex },
        { z: -20.02, tex: cert3Tex },
      ].map((c, idx) => (
        <group key={`of-cert-${idx}`} position={[faceOutX + 0.01, 2.98, c.z]} rotation={[0, Math.PI / 2, 0]}>
          <mesh material={MATS.darkSteel}>
            <boxGeometry args={[0.76, 0.52, 0.03]} />
          </mesh>
          <mesh position={[0, 0, 0.017]}>
            <planeGeometry args={[0.68, 0.44]} />
            <meshStandardMaterial map={c.tex} roughness={0.32} />
          </mesh>
        </group>
      ))}

      {/* Glowing Presentation TV Screen inside Office (visible through East windows like Photo 2!) */}
      <mesh position={[-13.115, 1.54, -14.45]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[1.2, 0.68]} />
        <meshStandardMaterial
          map={tvTex}
          emissive="#e0e7ff"
          emissiveMap={tvTex}
          emissiveIntensity={0.55}
          roughness={0.16}
        />
      </mesh>

      {/* Handwritten Notes Graphic on Rolling Whiteboard */}
      <mesh position={[-14.025, 1.56, -16.1]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[2.04, 1.16]} />
        <meshStandardMaterial map={wbNotesTex} roughness={0.36} />
      </mesh>

      {/* Aluminum Window Frames & Clear Glass Panes (East 3-bay + North 4-bay) */}
      <mesh geometry={geos.silverFrames} material={MATS.silverMetal} castShadow />
      <mesh geometry={geos.clearGlass} material={mats.clearGlass} />

      {/* Outer Door Track */}
      <mesh position={[OF_MAX_X, DOOR_H - 0.03, doorCenterZ]} material={MATS.silverMetal}>
        <boxGeometry args={[0.15, 0.06, DOOR_W + 0.04]} />
      </mesh>

      {/* Clickable Silver-Aluminum Sliding Glass Office Door */}
      <group
        ref={doorLeafRef}
        position={[OF_MAX_X - 0.03, 0, doorCenterZ]}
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
        <mesh position={[0, 1.65, 0]} material={mats.clearGlass}>
          <boxGeometry args={[0.016, 1.28, DOOR_W - 0.18]} />
        </mesh>
        <mesh position={[0, 0.5, 0]} material={mats.clearGlass}>
          <boxGeometry args={[0.016, 0.82, DOOR_W - 0.18]} />
        </mesh>
        <mesh position={[0.032, 1.12, DOOR_W / 2 - 0.045]} material={MATS.darkSteel}>
          <boxGeometry args={[0.02, 0.18, 0.04]} />
        </mesh>
      </group>

      {/* Merged Office Furniture, Meeting Zone, Workstations & Staff */}
      <mesh geometry={geos.lightWood} material={mats.lightWood} castShadow receiveShadow />
      <mesh geometry={geos.warmWood} material={mats.warmWood} castShadow receiveShadow />
      <mesh geometry={geos.darkSteel} material={MATS.darkSteel} castShadow />
      <mesh geometry={geos.chromeParts} material={MATS.chromeMetal} castShadow />
      <mesh geometry={geos.blueChair} material={mats.blueChair} castShadow />
      <mesh geometry={geos.whiteParts} material={MATS.panelWhite} castShadow receiveShadow />
      <mesh geometry={geos.jacketBlue} material={mats.jacketBlue} castShadow />
      <mesh geometry={geos.staffShirt} material={mats.staffShirt} castShadow />
      <mesh geometry={geos.staffSkin} material={MATS.operatorSkin} castShadow />
      <mesh geometry={geos.accentColors} material={mats.accentLeaf} />

      {/* Auto-Cutaway White Interior Acoustic Ceiling (y = 3.45m) + 6 Linear LED Tube Lamps */}
      <group ref={ceilingGroupRef}>
        <mesh position={[OF_CX, INT_CEIL_Y + 0.05, OF_CZ]} material={mats.wallWhite} receiveShadow>
          <boxGeometry args={[OF_W - 0.08, 0.1, OF_D - 0.08]} />
        </mesh>
        {OFFICE_LED_COORDS.map(([lx, lz]) => (
          <mesh key={`of-led-${lx}-${lz}`} position={[lx, INT_CEIL_Y - 0.04, lz]} material={mats.ledTube}>
            <boxGeometry args={[0.08, 0.045, 1.35]} />
          </mesh>
        ))}
      </group>
    </group>
  );
});
