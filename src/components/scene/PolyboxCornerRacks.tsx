import { memo, useMemo } from 'react';
import * as THREE from 'three';
import {
  GeometryPart,
  mergeTransformedGeometries,
  pushHollowBoltBinParts,
} from '../../three/geometryUtils';
import { MATS, getRoundedBox } from '../../three/materials';
import { getPolyboxSignTexture } from '../../three/textures';

interface PolyboxRackGeos {
  pipesChrome: THREE.BufferGeometry;
  fittingsDark: THREE.BufferGeometry;
  yellowFrame: THREE.BufferGeometry;
  signBackingBlue: THREE.BufferGeometry;
  signFacePlane: THREE.BufferGeometry;
}

interface PolyboxStackGeos {
  crates: THREE.BufferGeometry;
  sleeves: THREE.BufferGeometry;
}

let cachedRackFrameGeos: PolyboxRackGeos | null = null;

function getSharedRackFrameGeos(): PolyboxRackGeos {
  if (cachedRackFrameGeos) return cachedRackFrameGeos;

  const pipeParts: GeometryPart[] = [];
  const darkParts: GeometryPart[] = [];
  const yellowParts: GeometryPart[] = [];

  // Rack envelope: 3 open vertical bays along X, 2 stacked crate columns deep along Z
  const archXs = [-0.93, -0.31, 0.31, 0.93];
  const halfW = 0.93;
  const halfD = 0.74;
  const baseY = 0.14;
  const midY = 0.84;
  const topY = 1.56;
  const postH = topY - baseY;
  const pipeR = 0.022;

  const postGeo = new THREE.CylinderGeometry(pipeR, pipeR, postH, 10);
  const depthBarGeo = new THREE.CylinderGeometry(pipeR, pipeR, halfD * 2, 10);
  const widthBarGeo = new THREE.CylinderGeometry(pipeR, pipeR, halfW * 2, 10);
  const elbowBallGeo = new THREE.SphereGeometry(pipeR * 1.48, 10, 8);
  const teeCollarGeo = new THREE.CylinderGeometry(pipeR * 1.38, pipeR * 1.38, 0.06, 10);
  const casterForkGeo = getRoundedBox(0.06, 0.075, 0.07, 0.012, 1);
  const casterWheelGeo = new THREE.CylinderGeometry(0.048, 0.048, 0.036, 12);
  const signFrameGeo = getRoundedBox(0.58, 0.18, 0.024, 0.01, 2);

  // 4 inverted-U tubular stainless/chrome arch frames dividing the 3 crate bays
  for (const ax of archXs) {
    // Front & rear vertical posts
    pipeParts.push(
      { geo: postGeo, pos: [ax, baseY + postH * 0.5, halfD] },
      { geo: postGeo, pos: [ax, baseY + postH * 0.5, -halfD] },
      // Top & bottom front-to-back tie pipes
      { geo: depthBarGeo, pos: [ax, topY, 0], rot: [Math.PI / 2, 0, 0] },
      { geo: depthBarGeo, pos: [ax, baseY, 0], rot: [Math.PI / 2, 0, 0] },
      // Mid-height divider rail along each arch
      { geo: depthBarGeo, pos: [ax, midY, 0], rot: [Math.PI / 2, 0, 0] }
    );

    // Grey/dark-steel 90-deg pipe elbows & T-fittings at joints (matches factory rack joints)
    darkParts.push(
      { geo: elbowBallGeo, pos: [ax, topY, halfD] },
      { geo: elbowBallGeo, pos: [ax, topY, -halfD] },
      { geo: elbowBallGeo, pos: [ax, baseY, halfD] },
      { geo: elbowBallGeo, pos: [ax, baseY, -halfD] },
      { geo: teeCollarGeo, pos: [ax, midY, halfD] },
      { geo: teeCollarGeo, pos: [ax, midY, -halfD] }
    );
  }

  // Horizontal crossbars spanning across all 3 bays (back top/mid/bottom, base rails, and recessed top sign bar)
  pipeParts.push(
    { geo: widthBarGeo, pos: [0, topY, -halfD], rot: [0, 0, Math.PI / 2] },
    { geo: widthBarGeo, pos: [0, midY, -halfD], rot: [0, 0, Math.PI / 2] },
    { geo: widthBarGeo, pos: [0, baseY, -halfD], rot: [0, 0, Math.PI / 2] },
    { geo: widthBarGeo, pos: [0, baseY, halfD], rot: [0, 0, Math.PI / 2] },
    // Extra base support rails directly under the front & back crate stacks
    { geo: widthBarGeo, pos: [0, baseY, -0.34], rot: [0, 0, Math.PI / 2] },
    { geo: widthBarGeo, pos: [0, baseY, 0.34], rot: [0, 0, Math.PI / 2] },
    // Slightly recessed front-top tie bar holding the blue-framed Polybox placard
    { geo: widthBarGeo, pos: [0, topY, 0.14], rot: [0, 0, Math.PI / 2] }
  );

  for (const ax of archXs) {
    darkParts.push({ geo: teeCollarGeo, pos: [ax, topY, 0.14], rot: [Math.PI / 2, 0, 0] });
  }

  // 4 heavy industrial swivel caster wheels under the outer corners
  const casterCoords: [number, number][] = [
    [-halfW + 0.04, -halfD + 0.04],
    [halfW - 0.04, -halfD + 0.04],
    [-halfW + 0.04, halfD - 0.04],
    [halfW - 0.04, halfD - 0.04],
  ];
  for (const [cx, cz] of casterCoords) {
    darkParts.push(
      { geo: casterForkGeo, pos: [cx, 0.105, cz] },
      { geo: casterWheelGeo, pos: [cx, 0.048, cz], rot: [0, 0, Math.PI / 2] }
    );
  }

  // 4 crisp 5S L-shaped yellow floor corner brackets (sudut siku saja, matching factory floor)
  const fw = 2.08;
  const fd = 1.68;
  const thick = 0.085;
  const armLen = 0.38;
  const armXGeo = getRoundedBox(armLen, 0.024, thick, 0.008, 1);
  const armZGeo = getRoundedBox(thick, 0.024, armLen - thick, 0.008, 1);
  const cornerSigns: [number, number][] = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];
  for (const [sx, sz] of cornerSigns) {
    yellowParts.push(
      { geo: armXGeo, pos: [sx * (fw / 2 - armLen / 2), 0.015, sz * (fd / 2 - thick / 2)] },
      { geo: armZGeo, pos: [sx * (fw / 2 - thick / 2), 0.015, sz * (fd / 2 - (armLen + thick) / 2)] }
    );
  }

  // Double-sided sign plane mounted atop the center top crossbar
  const signFaceFront = new THREE.PlaneGeometry(0.54, 0.156);
  const signFaceMerged = mergeTransformedGeometries([
    { geo: signFaceFront, pos: [0, topY + 0.11, 0.155] },
    { geo: signFaceFront, pos: [0, topY + 0.11, 0.125], rot: [0, Math.PI, 0] },
  ]);

  cachedRackFrameGeos = {
    pipesChrome: mergeTransformedGeometries(pipeParts),
    fittingsDark: mergeTransformedGeometries(darkParts),
    yellowFrame: mergeTransformedGeometries(yellowParts),
    signBackingBlue: mergeTransformedGeometries([{ geo: signFrameGeo, pos: [0, topY + 0.11, 0.14] }]),
    signFacePlane: signFaceMerged,
  };

  postGeo.dispose();
  depthBarGeo.dispose();
  widthBarGeo.dispose();
  elbowBallGeo.dispose();
  teeCollarGeo.dispose();
  casterWheelGeo.dispose();
  signFaceFront.dispose();

  return cachedRackFrameGeos;
}

/**
 * Builds realistic staggered vertical stacks of EMPTY hollow rectangular polyboxes
 * seated inside the 3 bays x 2 depth columns of the tubular pipe rack (matching the factory photo).
 */
function buildEmptyPolyboxStacksGeo(stackCounts: number[][], seed: number): PolyboxStackGeos {
  const crateParts: GeometryPart[] = [];
  const sleeveParts: GeometryPart[] = [];

  const bayXs = [-0.62, 0.0, 0.62];
  const rowZs = [-0.35, 0.35]; // [back row, front row]
  const boxW = 0.5;
  const boxH = 0.24;
  const boxD = 0.62;
  const stepY = 0.236;
  const rackFloorY = 0.165;

  const sleeveGeo = getRoundedBox(0.24, 0.095, 0.008, 0.003, 1);

  for (let b = 0; b < 3; b++) {
    for (let r = 0; r < 2; r++) {
      const count = stackCounts[b]?.[r] ?? 3;
      const cx = bayXs[b];
      const cz = rowZs[r];

      for (let level = 0; level < count; level++) {
        // Subtle hand-stacked horizontal micro-offset so stacks read as distinct nested empty crates
        const hSeed = Math.sin((seed + b * 17 + r * 31 + level * 7) * 12.9898) * 43758.5453;
        const frac = hSeed - Math.floor(hSeed);
        const jx = (frac - 0.5) * 0.016;
        const jz = ((frac * 7.3) % 1 - 0.5) * 0.014;
        const bottomY = rackFloorY + level * stepY;

        pushHollowBoltBinParts(crateParts, null, {
          cx: cx + jx,
          bottomY,
          cz: cz + jz,
          w: boxW,
          h: boxH,
          d: boxD,
          wallT: 0.022,
          flangeOut: 0.015,
          ribCountX: 2,
          ribCountZ: 2,
          includeCornerPockets: false,
        });

        // Clear label sleeve on the outward-facing front wall of each front-row crate
        if (r === 1) {
          sleeveParts.push({
            geo: sleeveGeo,
            pos: [cx + jx, bottomY + boxH * 0.48, cz + jz + boxD * 0.5 + 0.006],
          });
        }
      }
    }
  }

  return {
    crates: mergeTransformedGeometries(crateParts),
    sleeves: mergeTransformedGeometries(sleeveParts),
  };
}

interface SingleRackProps {
  position: [number, number, number];
  rotationY: number;
  label: string;
  crateMaterial: THREE.Material;
  stackCounts: number[][];
  seed: number;
}

const PolyboxRackUnit = memo(function PolyboxRackUnit({
  position,
  rotationY,
  label,
  crateMaterial,
  stackCounts,
  seed,
}: SingleRackProps) {
  const frameGeos = useMemo(() => getSharedRackFrameGeos(), []);
  const stackGeos = useMemo(() => buildEmptyPolyboxStacksGeo(stackCounts, seed), [stackCounts, seed]);
  const signTex = useMemo(() => getPolyboxSignTexture(label), [label]);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Yellow floor safety rectangle enclosing the corner staging rack */}
      <mesh geometry={frameGeos.yellowFrame} material={MATS.safetyYellow} receiveShadow />

      {/* Tubular stainless/chrome pipe frame */}
      <mesh geometry={frameGeos.pipesChrome} material={MATS.chromeMetal} castShadow receiveShadow />

      {/* Pipe elbow/T-joint fittings & 4 corner caster wheels */}
      <mesh geometry={frameGeos.fittingsDark} material={MATS.darkSteel} castShadow />

      {/* Staggered vertical stacks of EMPTY hollow plastic polyboxes */}
      <mesh geometry={stackGeos.crates} material={crateMaterial} castShadow receiveShadow />

      {/* Front translucent/grey label card sleeves on stacked crates */}
      <mesh geometry={stackGeos.sleeves} material={MATS.polyboxSleeve} />

      {/* Blue-bordered top identification placard */}
      <mesh geometry={frameGeos.signBackingBlue} material={MATS.coolantBlue} castShadow />
      <mesh geometry={frameGeos.signFacePlane}>
        <meshStandardMaterial map={signTex} roughness={0.32} metalness={0.05} />
      </mesh>
    </group>
  );
});

const HD_STACK_COUNTS = [
  [4, 5],
  [5, 2],
  [3, 4],
];

const RL_STACK_COUNTS = [
  [5, 4],
  [4, 2],
  [3, 5],
];

/**
 * Corner Empty Polybox Staging Racks positioned at the aisle-side corner of each production line:
 * - Cold Heading line corner (West of main aisle): stacked empty blue polyboxes
 * - Thread Rolling line corner (East of main aisle): stacked empty dark-green polyboxes
 */
export const PolyboxCornerRacks = memo(function PolyboxCornerRacks() {
  return (
    <group name="polybox-corner-racks">
      {/* Cold Heading Line — South-East corner beside center main aisle */}
      <PolyboxRackUnit
        position={[-3.68, 0, 19.92]}
        rotationY={Math.PI / 2}
        label="Polybox - HD (biru)"
        crateMaterial={MATS.toteBlue}
        stackCounts={HD_STACK_COUNTS}
        seed={17}
      />

      {/* Thread Rolling Line — South-West corner beside center main aisle */}
      <PolyboxRackUnit
        position={[3.68, 0, 19.92]}
        rotationY={-Math.PI / 2}
        label="Polybox - RL (hijau)"
        crateMaterial={MATS.polyboxGreen}
        stackCounts={RL_STACK_COUNTS}
        seed={43}
      />
    </group>
  );
});
