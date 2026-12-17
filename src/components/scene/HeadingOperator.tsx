import { memo, useMemo } from 'react';
import * as THREE from 'three';
import { mergeTransformedGeometries } from '../../three/geometryUtils';
import { MATS, getRoundedBox } from '../../three/materials';

export type OperatorPose = 'inspect' | 'hmi' | 'checkBox' | 'maint';

export interface OperatorAnimRefs {
  pose: OperatorPose;
  torso: THREE.Object3D | null;
  head: THREE.Object3D | null;
  rightArm: THREE.Object3D | null;
}

interface Props {
  position: [number, number, number];
  rotationY: number;
  pose: OperatorPose;
  torsoRef: React.RefObject<THREE.Group>;
  headRef: React.RefObject<THREE.Group>;
  rightArmRef: React.RefObject<THREE.Group>;
}

interface OperatorGeos {
  lowerNavy: THREE.BufferGeometry;
  lowerShoes: THREE.BufferGeometry;
  lowerShoeTrim: THREE.BufferGeometry;
  torsoShirtDefault: THREE.BufferGeometry;
  torsoShirtClipboard: THREE.BufferGeometry;
  torsoVest: THREE.BufferGeometry;
  torsoWhiteDefault: THREE.BufferGeometry;
  torsoWhiteClipboard: THREE.BufferGeometry;
  clipboardBoard: THREE.BufferGeometry;
  clipboardPaper: THREE.BufferGeometry;
  headSkin: THREE.BufferGeometry;
  headDark: THREE.BufferGeometry;
  headCapBlue: THREE.BufferGeometry;
  headCapAccent: THREE.BufferGeometry;
  headGlasses: THREE.BufferGeometry;
  rightArmShirt: THREE.BufferGeometry;
  rightArmGlove: THREE.BufferGeometry;
}

let cachedOpGeos: OperatorGeos | null = null;

function getOperatorGeos(): OperatorGeos {
  if (cachedOpGeos) return cachedOpGeos;

  // Lower body: safety boots + navy work trousers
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

  // Torso (local origin at waist y = 0.80)
  const chestGeo = getRoundedBox(0.38, 0.44, 0.25, 0.11, 3);
  const shoulderBall = new THREE.SphereGeometry(0.082, 12, 10);
  const collarRing = new THREE.TorusGeometry(0.095, 0.026, 8, 16);
  const vestPanelFront = getRoundedBox(0.395, 0.28, 0.04, 0.018, 2);
  const vestBand = getRoundedBox(0.41, 0.055, 0.275, 0.02, 2);
  const upperArm = new THREE.CapsuleGeometry(0.058, 0.17, 6, 10);
  const foreArm = new THREE.CapsuleGeometry(0.05, 0.16, 6, 10);
  const gloveHand = new THREE.SphereGeometry(0.058, 10, 8);
  const clipBoard = getRoundedBox(0.24, 0.025, 0.3, 0.01, 2);
  const clipPaper = getRoundedBox(0.19, 0.015, 0.24, 0.006, 2);

  // Default left arm (relaxed slightly forward at side +X)
  const torsoShirtDefault = mergeTransformedGeometries([
    { geo: chestGeo, pos: [0, 0.24, 0] },
    { geo: shoulderBall, pos: [-0.22, 0.39, 0] },
    { geo: shoulderBall, pos: [0.22, 0.39, 0] },
    { geo: upperArm, pos: [0.24, 0.25, 0.02], rot: [-0.2, 0, -0.14] },
    { geo: foreArm, pos: [0.23, 0.11, 0.11], rot: [-0.85, 0, 0.05] },
  ]);
  const torsoWhiteDefault = mergeTransformedGeometries([
    { geo: collarRing, pos: [0, 0.46, 0], rot: [Math.PI / 2, 0, 0] },
    { geo: gloveHand, pos: [0.22, 0.06, 0.21] },
  ]);

  // Clipboard left arm (raised to hold QC clipboard in front of chest)
  const torsoShirtClipboard = mergeTransformedGeometries([
    { geo: chestGeo, pos: [0, 0.24, 0] },
    { geo: shoulderBall, pos: [-0.22, 0.39, 0] },
    { geo: shoulderBall, pos: [0.22, 0.39, 0] },
    { geo: upperArm, pos: [0.24, 0.26, 0.05], rot: [-0.45, 0, -0.15] },
    { geo: foreArm, pos: [0.18, 0.18, 0.19], rot: [-1.35, -0.35, 0] },
  ]);
  const torsoWhiteClipboard = mergeTransformedGeometries([
    { geo: collarRing, pos: [0, 0.46, 0], rot: [Math.PI / 2, 0, 0] },
    { geo: gloveHand, pos: [0.11, 0.18, 0.29] },
  ]);

  const clipboardBoard = mergeTransformedGeometries([
    { geo: clipBoard, pos: [0.06, 0.22, 0.34], rot: [0.55, 0.18, 0.1] },
  ]);
  const clipboardPaper = mergeTransformedGeometries([
    { geo: clipPaper, pos: [0.06, 0.235, 0.335], rot: [0.55, 0.18, 0.1] },
  ]);

  const torsoVest = mergeTransformedGeometries([
    { geo: vestBand, pos: [0, 0.14, 0] },
    { geo: vestBand, pos: [0, 0.28, 0] },
    { geo: vestPanelFront, pos: [0, 0.22, 0.115] },
    { geo: vestPanelFront, pos: [0, 0.22, -0.115] },
  ]);

  // Head + Pixar Blue Factory Cap + Safety Glasses (local origin at base of neck y = 0.48 in torso)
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
  const headGlasses = mergeTransformedGeometries([
    { geo: safetyGlasses, pos: [0, 0.206, 0.158] },
  ]);

  // Right arm (local origin at right shoulder [-0.22, 0.39, 0] inside torso)
  const rightArmShirt = mergeTransformedGeometries([
    { geo: upperArm, pos: [-0.02, -0.13, 0.04], rot: [-0.45, 0, 0.12] },
    { geo: foreArm, pos: [-0.02, -0.22, 0.18], rot: [-1.25, 0.12, 0] },
  ]);
  const rightArmGlove = mergeTransformedGeometries([
    { geo: gloveHand, pos: [-0.01, -0.21, 0.29] },
  ]);

  cachedOpGeos = {
    lowerNavy,
    lowerShoes,
    lowerShoeTrim,
    torsoShirtDefault,
    torsoShirtClipboard,
    torsoVest,
    torsoWhiteDefault,
    torsoWhiteClipboard,
    clipboardBoard,
    clipboardPaper,
    headSkin,
    headDark,
    headCapBlue,
    headCapAccent,
    headGlasses,
    rightArmShirt,
    rightArmGlove,
  };

  legGeo.dispose();
  shoulderBall.dispose();
  collarRing.dispose();
  upperArm.dispose();
  foreArm.dispose();
  gloveHand.dispose();
  neckGeo.dispose();
  headSphere.dispose();
  earBall.dispose();
  noseBall.dispose();
  eyeBall.dispose();
  capCrown.dispose();
  capBand.dispose();
  capVisor.dispose();
  capButton.dispose();

  return cachedOpGeos;
}

export const HeadingOperator = memo(function HeadingOperator({
  position,
  rotationY,
  pose,
  torsoRef,
  headRef,
  rightArmRef,
}: Props) {
  const g = useMemo(() => getOperatorGeos(), []);
  const hasClipboard = pose === 'inspect' || pose === 'maint';

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Static Grounded Lower Body */}
      <mesh geometry={g.lowerNavy} material={MATS.operatorNavy} castShadow />
      <mesh geometry={g.lowerShoes} material={MATS.darkSteel} castShadow />
      <mesh geometry={g.lowerShoeTrim} material={MATS.safetyYellow} />

      {/* Animated Upper Torso */}
      <group ref={torsoRef} position={[0, 0.8, 0]}>
        <mesh
          geometry={hasClipboard ? g.torsoShirtClipboard : g.torsoShirtDefault}
          material={MATS.operatorShirt}
          castShadow
        />
        <mesh geometry={g.torsoVest} material={MATS.operatorVest} />
        <mesh
          geometry={hasClipboard ? g.torsoWhiteClipboard : g.torsoWhiteDefault}
          material={MATS.panelWhite}
        />

        {hasClipboard && (
          <>
            <mesh geometry={g.clipboardBoard} material={MATS.operatorClipboard} />
            <mesh geometry={g.clipboardPaper} material={MATS.panelWhite} />
          </>
        )}

        {/* Animated Head + Pixar Blue Factory Cap + Safety Glasses */}
        <group ref={headRef} position={[0, 0.48, 0]}>
          <mesh geometry={g.headSkin} material={MATS.operatorSkin} castShadow />
          <mesh geometry={g.headDark} material={MATS.darkSteel} />
          <mesh geometry={g.headCapBlue} material={MATS.operatorCap} castShadow />
          <mesh geometry={g.headCapAccent} material={MATS.panelWhite} />
          <mesh geometry={g.headGlasses} material={MATS.glassPane} />
        </group>

        {/* Animated Right Arm */}
        <group ref={rightArmRef} position={[-0.22, 0.39, 0]}>
          <mesh geometry={g.rightArmShirt} material={MATS.operatorShirt} castShadow />
          <mesh geometry={g.rightArmGlove} material={MATS.panelWhite} />
        </group>
      </group>
    </group>
  );
});
