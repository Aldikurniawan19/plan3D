import { memo, useMemo } from 'react';
import * as THREE from 'three';
import {
  GeometryPart,
  mergeTransformedGeometries,
  pushBoltMoundParts,
  pushHollowBoltBinParts,
} from '../../three/geometryUtils';
import { MATS, getRoundedBox } from '../../three/materials';

export interface RollingOperatorAnimRefs {
  torso: THREE.Object3D | null;
  head: THREE.Object3D | null;
  armsGroup: THREE.Object3D | null;
  bucketPivot: THREE.Object3D | null;
  pourBolts: (THREE.Object3D | null)[];
}

interface Props {
  position: [number, number, number];
  torsoRef: React.RefObject<THREE.Group>;
  headRef: React.RefObject<THREE.Group>;
  armsGroupRef: React.RefObject<THREE.Group>;
  bucketPivotRef: React.RefObject<THREE.Group>;
  pourBoltsRef: React.MutableRefObject<(THREE.Object3D | null)[]>;
}

interface RollingOpGeos {
  lowerNavy: THREE.BufferGeometry;
  lowerShoes: THREE.BufferGeometry;
  lowerShoeTrim: THREE.BufferGeometry;
  torsoShirt: THREE.BufferGeometry;
  torsoVest: THREE.BufferGeometry;
  torsoCollar: THREE.BufferGeometry;
  armsShirt: THREE.BufferGeometry;
  armsGloves: THREE.BufferGeometry;
  bucketBlue: THREE.BufferGeometry;
  bucketDark: THREE.BufferGeometry;
  bucketBoltsChrome: THREE.BufferGeometry;
  bucketBoltsSilver: THREE.BufferGeometry;
  fallingBolt: THREE.BufferGeometry;
  headSkin: THREE.BufferGeometry;
  headDark: THREE.BufferGeometry;
  headCapBlue: THREE.BufferGeometry;
  headCapAccent: THREE.BufferGeometry;
  headGlasses: THREE.BufferGeometry;
}

let cachedRollingOpGeos: RollingOpGeos | null = null;

function createLimbSegmentGeo(
  p1: [number, number, number],
  p2: [number, number, number],
  radius: number
): THREE.BufferGeometry {
  const v1 = new THREE.Vector3(p1[0], p1[1], p1[2]);
  const v2 = new THREE.Vector3(p2[0], p2[1], p2[2]);
  const dir = new THREE.Vector3().subVectors(v2, v1);
  const dist = dir.length();
  const mid = new THREE.Vector3().addVectors(v1, v2).multiplyScalar(0.5);

  const geo = new THREE.CapsuleGeometry(radius, Math.max(0.015, dist - radius * 1.15), 6, 10);
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  const mat = new THREE.Matrix4().compose(mid, quat, new THREE.Vector3(1, 1, 1));
  geo.applyMatrix4(mat);
  return geo;
}

function getRollingOpGeos(): RollingOpGeos {
  if (cachedRollingOpGeos) return cachedRollingOpGeos;

  // Grounded Lower Body standing firmly on the elevated steel loading platform
  const bootGeo = getRoundedBox(0.13, 0.11, 0.24, 0.045, 2);
  const bootSole = getRoundedBox(0.14, 0.035, 0.25, 0.015, 2);
  const legGeo = new THREE.CapsuleGeometry(0.082, 0.46, 6, 12);
  const hipGeo = getRoundedBox(0.34, 0.18, 0.22, 0.08, 3);

  const lowerShoes = mergeTransformedGeometries([
    { geo: bootGeo, pos: [-0.11, 0.065, 0.035] },
    { geo: bootGeo, pos: [0.11, 0.065, 0.035] },
  ]);
  const lowerShoeTrim = mergeTransformedGeometries([
    { geo: bootSole, pos: [-0.11, 0.02, 0.035] },
    { geo: bootSole, pos: [0.11, 0.02, 0.035] },
  ]);
  const lowerNavy = mergeTransformedGeometries([
    { geo: legGeo, pos: [-0.11, 0.42, 0] },
    { geo: legGeo, pos: [0.11, 0.42, 0] },
    { geo: hipGeo, pos: [0, 0.74, 0] },
  ]);

  // Torso (waist origin y = 0.80)
  const chestGeo = getRoundedBox(0.38, 0.44, 0.25, 0.11, 3);
  const collarRing = new THREE.TorusGeometry(0.095, 0.026, 8, 16);
  const vestPanelFront = getRoundedBox(0.395, 0.28, 0.04, 0.018, 2);
  const vestBand = getRoundedBox(0.41, 0.055, 0.275, 0.02, 2);

  const torsoShirt = mergeTransformedGeometries([{ geo: chestGeo, pos: [0, 0.24, 0] }]);
  const torsoVest = mergeTransformedGeometries([
    { geo: vestBand, pos: [0, 0.14, 0] },
    { geo: vestBand, pos: [0, 0.28, 0] },
    { geo: vestPanelFront, pos: [0, 0.22, 0.115] },
    { geo: vestPanelFront, pos: [0, 0.22, -0.115] },
  ]);
  const torsoCollar = mergeTransformedGeometries([
    { geo: collarRing, pos: [0, 0.46, 0], rot: [Math.PI / 2, 0, 0] },
  ]);

  // Articulated Arms Group (origin at shoulder height [0, 0.38, 0] inside torso)
  const shoulderBall = new THREE.SphereGeometry(0.082, 12, 10);
  const elbowBall = new THREE.SphereGeometry(0.056, 10, 8);
  const gloveHand = new THREE.SphereGeometry(0.056, 10, 8);

  const shL: [number, number, number] = [0.22, 0, 0];
  const shR: [number, number, number] = [-0.22, 0, 0];
  const elL: [number, number, number] = [0.21, -0.05, 0.21];
  const elR: [number, number, number] = [-0.21, -0.05, 0.21];
  const hdL: [number, number, number] = [0.16, 0.02, 0.44];
  const hdR: [number, number, number] = [-0.16, 0.02, 0.44];

  const upL = createLimbSegmentGeo(shL, elL, 0.058);
  const foL = createLimbSegmentGeo(elL, hdL, 0.05);
  const upR = createLimbSegmentGeo(shR, elR, 0.058);
  const foR = createLimbSegmentGeo(elR, hdR, 0.05);

  const armsShirt = mergeTransformedGeometries([
    { geo: shoulderBall, pos: shL },
    { geo: shoulderBall, pos: shR },
    { geo: elbowBall, pos: elL },
    { geo: elbowBall, pos: elR },
    { geo: upL },
    { geo: foL },
    { geo: upR },
    { geo: foR },
  ]);
  const armsGloves = mergeTransformedGeometries([
    { geo: gloveHand, pos: hdL },
    { geo: gloveHand, pos: hdR },
  ]);

  // Hollow Industrial Bolt-Loading Bin (pivoted at hands [0, 0.02, 0.44] inside armsGroup)
  const bucketLip = getRoundedBox(0.24, 0.032, 0.12, 0.012, 2);
  const bucketHandle = getRoundedBox(0.035, 0.05, 0.14, 0.012, 2);

  const bucketBlueParts: GeometryPart[] = [
    { geo: bucketLip, pos: [0, 0.072, 0.175], rot: [0.35, 0, 0] },
  ];
  const bucketDarkParts: GeometryPart[] = [
    { geo: bucketHandle, pos: [-0.155, 0.02, 0.01] },
    { geo: bucketHandle, pos: [0.155, 0.02, 0.01] },
  ];
  const bucketMetrics = pushHollowBoltBinParts(bucketBlueParts, bucketDarkParts, {
    cx: 0,
    bottomY: -0.125,
    cz: 0.04,
    w: 0.28,
    h: 0.21,
    d: 0.25,
    wallT: 0.02,
    flangeOut: 0.014,
    ribCountX: 1,
    ribCountZ: 1,
  });
  const bucketBlue = mergeTransformedGeometries(bucketBlueParts);
  const bucketDark = mergeTransformedGeometries(bucketDarkParts);

  const bChrome: GeometryPart[] = [];
  const bSilver: GeometryPart[] = [];
  pushBoltMoundParts(bChrome, bSilver, {
    cx: 0,
    baseY: 0.005,
    cz: 0.04,
    w: bucketMetrics.innerW,
    d: bucketMetrics.innerD,
    moundH: 0.045,
    boltCount: 18,
    seed: 211,
    boltScale: 0.68,
    recessedRect: true,
  });
  const bucketBoltsChrome = mergeTransformedGeometries(bChrome);
  const bucketBoltsSilver = mergeTransformedGeometries(bSilver);

  // Single falling blank bolt pouring from tilted bucket into stainless vibratory hopper
  const hexHead = new THREE.CylinderGeometry(0.03, 0.03, 0.022, 6);
  const shank = new THREE.CylinderGeometry(0.017, 0.017, 0.082, 6);
  const fallingBolt = mergeTransformedGeometries([
    { geo: hexHead, pos: [0, 0.038, 0] },
    { geo: shank, pos: [0, -0.012, 0] },
  ]);

  // Head + Pixar Blue Factory Cap + Safety Glasses
  const neckGeo = new THREE.CylinderGeometry(0.062, 0.072, 0.1, 12);
  const headSphere = new THREE.SphereGeometry(0.162, 16, 14);
  const earBall = new THREE.SphereGeometry(0.036, 10, 8);
  const noseBall = new THREE.SphereGeometry(0.028, 10, 8);
  const eyeBall = new THREE.SphereGeometry(0.022, 10, 8);
  const browBar = getRoundedBox(0.052, 0.015, 0.02, 0.006, 2);
  const capCrown = new THREE.SphereGeometry(0.172, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54);
  const capBand = new THREE.TorusGeometry(0.168, 0.016, 8, 22);
  const capVisor = new THREE.CylinderGeometry(0.135, 0.145, 0.022, 18);
  const capButton = new THREE.SphereGeometry(0.024, 10, 8);
  const capPatch = getRoundedBox(0.078, 0.044, 0.022, 0.008, 2);
  const safetyGlasses = getRoundedBox(0.23, 0.068, 0.032, 0.014, 2);

  const headSkin = mergeTransformedGeometries([
    { geo: neckGeo, pos: [0, 0.04, 0] },
    { geo: headSphere, pos: [0, 0.19, 0] },
    { geo: earBall, pos: [-0.158, 0.18, -0.01] },
    { geo: earBall, pos: [0.158, 0.18, -0.01] },
    { geo: noseBall, pos: [0, 0.168, 0.158] },
  ]);
  const headDark = mergeTransformedGeometries([
    { geo: eyeBall, pos: [-0.056, 0.208, 0.142] },
    { geo: eyeBall, pos: [0.056, 0.208, 0.142] },
    { geo: browBar, pos: [-0.056, 0.244, 0.144], rot: [0, 0, 0.08] },
    { geo: browBar, pos: [0.056, 0.244, 0.144], rot: [0, 0, -0.08] },
  ]);
  const headCapBlue = mergeTransformedGeometries([
    { geo: capCrown, pos: [0, 0.228, -0.005] },
    { geo: capBand, pos: [0, 0.232, -0.005], rot: [Math.PI / 2, 0, 0] },
    { geo: capVisor, pos: [0, 0.238, 0.168], rot: [0.1, 0, 0], scale: [1.02, 1, 1.05] },
    { geo: capButton, pos: [0, 0.402, -0.005] },
  ]);
  const headCapAccent = mergeTransformedGeometries([
    { geo: capPatch, pos: [0, 0.304, 0.152], rot: [-0.28, 0, 0] },
  ]);
  const headGlasses = mergeTransformedGeometries([{ geo: safetyGlasses, pos: [0, 0.206, 0.158] }]);

  cachedRollingOpGeos = {
    lowerNavy,
    lowerShoes,
    lowerShoeTrim,
    torsoShirt,
    torsoVest,
    torsoCollar,
    armsShirt,
    armsGloves,
    bucketBlue,
    bucketDark,
    bucketBoltsChrome,
    bucketBoltsSilver,
    fallingBolt,
    headSkin,
    headDark,
    headCapBlue,
    headCapAccent,
    headGlasses,
  };

  legGeo.dispose();
  collarRing.dispose();
  shoulderBall.dispose();
  elbowBall.dispose();
  gloveHand.dispose();
  upL.dispose();
  foL.dispose();
  upR.dispose();
  foR.dispose();
  hexHead.dispose();
  shank.dispose();
  neckGeo.dispose();
  headSphere.dispose();
  earBall.dispose();
  noseBall.dispose();
  eyeBall.dispose();
  capCrown.dispose();
  capBand.dispose();
  capVisor.dispose();
  capButton.dispose();

  return cachedRollingOpGeos;
}

export const RollingOperator = memo(function RollingOperator({
  position,
  torsoRef,
  headRef,
  armsGroupRef,
  bucketPivotRef,
  pourBoltsRef,
}: Props) {
  const g = useMemo(() => getRollingOpGeos(), []);

  return (
    <group position={position} rotation={[0, 0, 0]}>
      {/* Grounded Lower Body on Steel Loading Platform */}
      <mesh geometry={g.lowerNavy} material={MATS.operatorNavy} castShadow />
      <mesh geometry={g.lowerShoes} material={MATS.darkSteel} />
      <mesh geometry={g.lowerShoeTrim} material={MATS.safetyYellow} />

      {/* Animated Upper Torso leaning smoothly toward Vibratory Hopper */}
      <group ref={torsoRef} position={[0, 0.8, 0]}>
        <mesh geometry={g.torsoShirt} material={MATS.operatorShirt} castShadow />
        <mesh geometry={g.torsoVest} material={MATS.operatorVest} />
        <mesh geometry={g.torsoCollar} material={MATS.panelWhite} />

        {/* Animated Head + Pixar Blue Factory Cap + Safety Glasses */}
        <group ref={headRef} position={[0, 0.48, 0]}>
          <mesh geometry={g.headSkin} material={MATS.operatorSkin} castShadow />
          <mesh geometry={g.headDark} material={MATS.darkSteel} />
          <mesh geometry={g.headCapBlue} material={MATS.operatorCap} castShadow />
          <mesh geometry={g.headCapAccent} material={MATS.panelWhite} />
          <mesh geometry={g.headGlasses} material={MATS.glassPane} />
        </group>

        {/* Animated Arms lifting & tipping the Blank Bolt Loading Bucket over the Hopper */}
        <group ref={armsGroupRef} position={[0, 0.38, 0]}>
          <mesh geometry={g.armsShirt} material={MATS.operatorShirt} castShadow />
          <mesh geometry={g.armsGloves} material={MATS.panelWhite} />

          <group ref={bucketPivotRef} position={[0, 0.02, 0.44]}>
            <mesh geometry={g.bucketBlue} material={MATS.toteBlue} castShadow />
            <mesh geometry={g.bucketDark} material={MATS.darkSteel} />
            <mesh geometry={g.bucketBoltsChrome} material={MATS.chromeMetal} />
            <mesh geometry={g.bucketBoltsSilver} material={MATS.silverMetal} />
          </group>
        </group>
      </group>

      {/* 4 Animated Falling Blank Bolts tumbling from the tilted bucket into the stainless hopper bowl */}
      {[0, 1, 2, 3].map((idx) => (
        <mesh
          key={`pour-bolt-${idx}`}
          ref={(el) => {
            pourBoltsRef.current[idx] = el;
          }}
          position={[0, 1.5, 0.72]}
          geometry={g.fallingBolt}
          material={MATS.silverMetal}
          visible={false}
        />
      ))}
    </group>
  );
});
