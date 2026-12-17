import * as THREE from 'three';
import { mergeTransformedGeometries } from './geometryUtils';
import { GEOS, getRoundedBox } from './materials';

/**
 * Pre-merged static geometry prefabs per material for Cold Heading (HD) and Thread Rolling (RL).
 * Rendered via InstancedMesh (18 instances each) in MachinesGrid.tsx, collapsing ~900 draw calls to ~14!
 */
export interface MachineStaticPrefab {
  green: THREE.BufferGeometry;
  castIron: THREE.BufferGeometry;
  darkSteel: THREE.BufferGeometry;
  chrome: THREE.BufferGeometry;
  red?: THREE.BufferGeometry;
  yellow?: THREE.BufferGeometry;
  white?: THREE.BufferGeometry;
  toteBlue?: THREE.BufferGeometry;
  hmiScreen: THREE.BufferGeometry;
  hmiPosRot: { pos: [number, number, number]; rot: [number, number, number] };
}

let cachedHD: MachineStaticPrefab | null = null;
let cachedRL: MachineStaticPrefab | null = null;

export function getColdHeadingPrefab(): MachineStaticPrefab {
  if (cachedHD) return cachedHD;

  const footGeo = new THREE.CylinderGeometry(0.12, 0.15, 0.08, 12);
  const louverFin = getRoundedBox(0.07, 0.08, 0.88, 0.03, 2);
  const recessedBay = getRoundedBox(0.76, 0.7, 0.16, 0.06, 2);
  const hmiPod = getRoundedBox(0.36, 0.44, 0.48, 0.1, 3);
  const outBin = getRoundedBox(0.66, 0.38, 0.6, 0.1, 3);
  const outPile = getRoundedBox(0.5, 0.1, 0.44, 0.04, 2);
  const chute = getRoundedBox(0.4, 0.11, 0.5, 0.04, 2);
  const roller = new THREE.CapsuleGeometry(0.062, 0.08, 6, 10);
  const spiderArm = getRoundedBox(0.94, 0.06, 0.1, 0.025, 2);
  const standBase = new THREE.CylinderGeometry(0.56, 0.68, 0.14, 18);
  const standPost = new THREE.CylinderGeometry(0.085, 0.105, 1.38, 12);
  const standCap = new THREE.SphereGeometry(0.095, 12, 10);
  const standPlate = new THREE.CylinderGeometry(0.63, 0.63, 0.08, 18);
  const andonPole = new THREE.CylinderGeometry(0.032, 0.032, 0.62, 10);
  const hmiPlane = new THREE.PlaneGeometry(0.32, 0.22);
  hmiPlane.rotateY(-Math.PI / 2);
  hmiPlane.translate(-0.185, 0.04, 0);
  const hmiScreenMerged = mergeTransformedGeometries([
    { geo: hmiPlane, pos: [-0.88, 1.8, 0.46], rot: [0, 0, -0.32] },
  ]);
  hmiPlane.dispose();

  const estopGeo = new THREE.SphereGeometry(0.048, 10, 8);
  estopGeo.translate(-0.185, -0.12, 0.12);

  cachedHD = {
    green: mergeTransformedGeometries([
      { geo: GEOS.hdBody, pos: [0, 1.0, 0] },
      { geo: GEOS.hdHood, pos: [-0.26, 1.73, 0] },
      { geo: outBin, pos: [1.62, 0.19, 0] },
    ]),
    castIron: mergeTransformedGeometries([
      { geo: GEOS.hdBase, pos: [0, 0.24, 0] },
      { geo: standPlate, pos: [-1.85, 0.68, 0] },
    ]),
    darkSteel: mergeTransformedGeometries([
      { geo: footGeo, pos: [-1.08, 0.04, -0.64] },
      { geo: footGeo, pos: [1.08, 0.04, -0.64] },
      { geo: footGeo, pos: [-1.08, 0.04, 0.64] },
      { geo: footGeo, pos: [1.08, 0.04, 0.64] },
      { geo: recessedBay, pos: [-0.04, 0.92, 0.68] },
      { geo: louverFin, pos: [-1.21, 0.78, 0] },
      { geo: louverFin, pos: [-1.21, 0.96, 0] },
      { geo: louverFin, pos: [-1.21, 1.14, 0] },
      { geo: hmiPod, pos: [-0.88, 1.8, 0.46], rot: [0, 0, -0.32] },
      { geo: standBase, pos: [-1.85, 0.07, 0] },
      { geo: standPost, pos: [-1.85, 0.74, 0] },
      { geo: GEOS.andonCap, pos: [-1.05, 1.76 + 1.03, -0.52] },
    ]),
    chrome: mergeTransformedGeometries([
      { geo: roller, pos: [1.28, 1.32, 0.15] },
      { geo: roller, pos: [1.5, 1.32, 0.15] },
      { geo: roller, pos: [1.72, 1.32, 0.15] },
      { geo: roller, pos: [1.94, 1.32, 0.15] },
      { geo: GEOS.hdWireArc },
      { geo: outPile, pos: [1.62, 0.36, 0] },
      { geo: standCap, pos: [-1.85, 1.44, 0] },
      { geo: andonPole, pos: [-1.05, 1.76 + 0.3, -0.52] },
    ]),
    red: mergeTransformedGeometries([
      { geo: GEOS.hdArm, pos: [1.58, 1.18, 0.15] },
      { geo: chute, pos: [1.22, 0.52, 0], rot: [0, 0, -0.4] },
      { geo: estopGeo, pos: [-0.88, 1.8, 0.46], rot: [0, 0, -0.32] },
    ]),
    yellow: mergeTransformedGeometries([
      { geo: spiderArm, pos: [-1.85, 1.38, 0] },
      { geo: spiderArm, pos: [-1.85, 1.38, 0], rot: [0, Math.PI / 2, 0] },
    ]),
    hmiScreen: hmiScreenMerged,
    hmiPosRot: { pos: [0, 0, 0], rot: [0, 0, 0] },
  };
  estopGeo.dispose();

  return cachedHD;
}

export function getThreadRollingPrefab(): MachineStaticPrefab {
  if (cachedRL) return cachedRL;

  const footGeo = new THREE.CylinderGeometry(0.12, 0.15, 0.08, 12);
  const inspDoor = getRoundedBox(0.9, 0.68, 0.08, 0.035, 2);
  const feedTrack = getRoundedBox(0.98, 0.13, 0.22, 0.05, 2);
  const hmiPod = getRoundedBox(0.74, 0.48, 0.26, 0.1, 3);
  const chute = getRoundedBox(0.56, 0.15, 0.46, 0.05, 2);
  const hopperStand = getRoundedBox(1.02, 0.28, 1.02, 0.08, 3);
  const blankFill = getRoundedBox(0.76, 0.12, 0.76, 0.05, 2);
  const bowlDrive = new THREE.CylinderGeometry(0.37, 0.43, 0.3, 18);
  const hmiPlane = new THREE.PlaneGeometry(0.4, 0.26);
  hmiPlane.translate(-0.08, 0.04, 0.135);
  const hmiScreenMerged = mergeTransformedGeometries([
    { geo: hmiPlane, pos: [0.05, 2.28, -0.32], rot: [0.18, 0, 0] },
  ]);
  hmiPlane.dispose();

  const andonCapGeo = GEOS.andonCap.clone();
  andonCapGeo.translate(0.24, 0.26 + 0.43, -0.02);

  const estopGeo = new THREE.SphereGeometry(0.052, 10, 8);
  estopGeo.translate(0.23, -0.06, 0.13);

  cachedRL = {
    green: mergeTransformedGeometries([
      { geo: GEOS.rlBody, pos: [0, 0.99, 0] },
      { geo: GEOS.rlConduit },
      { geo: chute, pos: [-1.35, 0.86, 0.22], rot: [0, 0, 0.32] },
    ]),
    castIron: mergeTransformedGeometries([
      { geo: GEOS.rlBase, pos: [0, 0.25, 0] },
    ]),
    darkSteel: mergeTransformedGeometries([
      { geo: footGeo, pos: [-1.04, 0.04, -0.64] },
      { geo: footGeo, pos: [1.04, 0.04, -0.64] },
      { geo: footGeo, pos: [-1.04, 0.04, 0.64] },
      { geo: footGeo, pos: [1.04, 0.04, 0.64] },
      { geo: inspDoor, pos: [0.25, 0.94, 0.74] },
      { geo: hopperStand, pos: [1.75, 0.14, 0] },
      { geo: andonCapGeo, pos: [0.05, 2.28, -0.32], rot: [0.18, 0, 0] },
    ]),
    chrome: mergeTransformedGeometries([
      { geo: feedTrack, pos: [0.18, 1.72, -0.05], rot: [0, 0, 0.28] },
      { geo: blankFill, pos: [1.75, 0.94, 0] },
    ]),
    white: mergeTransformedGeometries([
      { geo: hmiPod, pos: [0.05, 2.28, -0.32], rot: [0.18, 0, 0] },
    ]),
    red: mergeTransformedGeometries([
      { geo: estopGeo, pos: [0.05, 2.28, -0.32], rot: [0.18, 0, 0] },
    ]),
    toteBlue: mergeTransformedGeometries([
      { geo: bowlDrive, pos: [0.66, 1.66, -0.18] },
    ]),
    hmiScreen: hmiScreenMerged,
    hmiPosRot: { pos: [0, 0, 0], rot: [0, 0, 0] },
  };
  andonCapGeo.dispose();
  estopGeo.dispose();

  return cachedRL;
}
