import { memo, useMemo } from 'react';
import * as THREE from 'three';
import { mergeTransformedGeometries } from '../../three/geometryUtils';
import { MATS, getRoundedBox } from '../../three/materials';

export interface CraneOperatorRefs {
  root: React.RefObject<THREE.Group>;
  leftLeg: React.RefObject<THREE.Group>;
  rightLeg: React.RefObject<THREE.Group>;
  torso: React.RefObject<THREE.Group>;
  head: React.RefObject<THREE.Group>;
}

interface CraneOpGeos {
  hipNavy: THREE.BufferGeometry;
  legNavy: THREE.BufferGeometry;
  legBoot: THREE.BufferGeometry;
  legSole: THREE.BufferGeometry;
  torsoShirt: THREE.BufferGeometry;
  torsoVestOrange: THREE.BufferGeometry;
  torsoReflective: THREE.BufferGeometry;
  torsoWhite: THREE.BufferGeometry;
  remoteYellow: THREE.BufferGeometry;
  remoteDark: THREE.BufferGeometry;
  remoteRed: THREE.BufferGeometry;
  remoteLed: THREE.BufferGeometry;
  headSkin: THREE.BufferGeometry;
  headDark: THREE.BufferGeometry;
  headCapBlue: THREE.BufferGeometry;
  headCapAccent: THREE.BufferGeometry;
  headGlasses: THREE.BufferGeometry;
}

let cachedCraneOpGeos: CraneOpGeos | null = null;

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

function getCraneOpGeos(): CraneOpGeos {
  if (cachedCraneOpGeos) return cachedCraneOpGeos;

  // Pelvis / Hip + Articulated Walking Legs
  const hipGeo = getRoundedBox(0.34, 0.18, 0.22, 0.08, 3);
  const hipNavy = mergeTransformedGeometries([{ geo: hipGeo, pos: [0, 0.74, 0] }]);

  const legCapsule = new THREE.CapsuleGeometry(0.082, 0.46, 6, 12);
  const bootGeo = getRoundedBox(0.13, 0.11, 0.24, 0.045, 2);
  const bootSoleGeo = getRoundedBox(0.14, 0.035, 0.25, 0.015, 2);
  const legNavy = mergeTransformedGeometries([{ geo: legCapsule, pos: [0, -0.32, 0] }]);
  const legBoot = mergeTransformedGeometries([{ geo: bootGeo, pos: [0, -0.675, 0.035] }]);
  const legSole = mergeTransformedGeometries([{ geo: bootSoleGeo, pos: [0, -0.72, 0.035] }]);

  // Torso (waist origin y = 0.80) with High-Vis Crane Rigger Orange Vest + Wireless Remote Controller
  const chestGeo = getRoundedBox(0.38, 0.44, 0.25, 0.11, 3);
  const shoulderBall = new THREE.SphereGeometry(0.082, 12, 10);
  const elbowBall = new THREE.SphereGeometry(0.056, 10, 8);
  const collarRing = new THREE.TorusGeometry(0.095, 0.026, 8, 16);
  const gloveHand = new THREE.SphereGeometry(0.056, 10, 8);
  const vestPanel = getRoundedBox(0.4, 0.34, 0.045, 0.02, 2);
  const vestSide = getRoundedBox(0.41, 0.28, 0.265, 0.05, 2);
  const reflStripe = getRoundedBox(0.422, 0.04, 0.28, 0.014, 2);

  // Both bent arms holding the yellow industrial wireless crane remote transmitter in front of waist
  const shoulderL: [number, number, number] = [0.22, 0.39, 0];
  const shoulderR: [number, number, number] = [-0.22, 0.39, 0];
  const elbowL: [number, number, number] = [0.23, 0.19, 0.08];
  const elbowR: [number, number, number] = [-0.23, 0.19, 0.08];
  const handL: [number, number, number] = [0.115, 0.18, 0.28];
  const handR: [number, number, number] = [-0.115, 0.18, 0.28];

  const upperArmL = createLimbSegmentGeo(shoulderL, elbowL, 0.058);
  const foreArmL = createLimbSegmentGeo(elbowL, handL, 0.05);
  const upperArmR = createLimbSegmentGeo(shoulderR, elbowR, 0.058);
  const foreArmR = createLimbSegmentGeo(elbowR, handR, 0.05);

  const torsoShirt = mergeTransformedGeometries([
    { geo: chestGeo, pos: [0, 0.24, 0] },
    { geo: shoulderBall, pos: shoulderL },
    { geo: shoulderBall, pos: shoulderR },
    { geo: elbowBall, pos: elbowL },
    { geo: elbowBall, pos: elbowR },
    { geo: upperArmL },
    { geo: foreArmL },
    { geo: upperArmR },
    { geo: foreArmR },
  ]);

  const torsoVestOrange = mergeTransformedGeometries([
    { geo: vestSide, pos: [0, 0.22, 0] },
    { geo: vestPanel, pos: [0, 0.24, 0.115] },
    { geo: vestPanel, pos: [0, 0.24, -0.115] },
  ]);

  const torsoReflective = mergeTransformedGeometries([
    { geo: reflStripe, pos: [0, 0.14, 0] },
    { geo: reflStripe, pos: [0, 0.28, 0] },
  ]);

  const torsoWhite = mergeTransformedGeometries([
    { geo: collarRing, pos: [0, 0.46, 0], rot: [Math.PI / 2, 0, 0] },
    { geo: gloveHand, pos: handL },
    { geo: gloveHand, pos: handR },
  ]);

  // Wireless Yellow Industrial Crane Remote Controller Box + Lanyard Straps + Buttons + Antenna
  const remoteBody = getRoundedBox(0.22, 0.075, 0.17, 0.022, 2);
  const remoteBumper = getRoundedBox(0.245, 0.045, 0.195, 0.016, 2);
  const remoteStrap = createLimbSegmentGeo([0.11, 0.41, 0.1], [0.09, 0.2, 0.25], 0.012);
  const remoteStrapR = createLimbSegmentGeo([-0.11, 0.41, 0.1], [-0.09, 0.2, 0.25], 0.012);
  const remoteAntenna = new THREE.CylinderGeometry(0.008, 0.01, 0.14, 8);
  const joystick = new THREE.CylinderGeometry(0.014, 0.018, 0.045, 8);
  const estopCap = new THREE.SphereGeometry(0.024, 10, 8);
  const statusLed = new THREE.SphereGeometry(0.014, 8, 6);

  const remoteYellow = mergeTransformedGeometries([
    { geo: remoteBody, pos: [0, 0.175, 0.295], rot: [0.35, 0, 0] },
  ]);
  const remoteDark = mergeTransformedGeometries([
    { geo: remoteBumper, pos: [0, 0.165, 0.295], rot: [0.35, 0, 0] },
    { geo: remoteStrap },
    { geo: remoteStrapR },
    { geo: remoteAntenna, pos: [0.08, 0.24, 0.36], rot: [0.35, 0, -0.08] },
    { geo: joystick, pos: [-0.055, 0.22, 0.285], rot: [0.35, 0, 0] },
    { geo: joystick, pos: [0.055, 0.22, 0.285], rot: [0.35, 0, 0] },
  ]);
  const remoteRed = mergeTransformedGeometries([
    { geo: estopCap, pos: [0, 0.222, 0.255] },
  ]);
  const remoteLed = mergeTransformedGeometries([
    { geo: statusLed, pos: [0, 0.202, 0.34] },
  ]);

  // Pixar Head + Blue Factory Cap + Safety Glasses (local origin at neck y = 0.48 in torso)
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

  cachedCraneOpGeos = {
    hipNavy,
    legNavy,
    legBoot,
    legSole,
    torsoShirt,
    torsoVestOrange,
    torsoReflective,
    torsoWhite,
    remoteYellow,
    remoteDark,
    remoteRed,
    remoteLed,
    headSkin,
    headDark,
    headCapBlue,
    headCapAccent,
    headGlasses,
  };

  legCapsule.dispose();
  shoulderBall.dispose();
  elbowBall.dispose();
  collarRing.dispose();
  gloveHand.dispose();
  upperArmL.dispose();
  foreArmL.dispose();
  upperArmR.dispose();
  foreArmR.dispose();
  remoteStrap.dispose();
  remoteStrapR.dispose();
  remoteAntenna.dispose();
  joystick.dispose();
  estopCap.dispose();
  statusLed.dispose();
  neckGeo.dispose();
  headSphere.dispose();
  earBall.dispose();
  noseBall.dispose();
  eyeBall.dispose();
  capCrown.dispose();
  capBand.dispose();
  capVisor.dispose();
  capButton.dispose();

  return cachedCraneOpGeos;
}

export const CraneOperator = memo(function CraneOperator({
  refs,
  initialPos,
  initialYaw,
}: {
  refs: CraneOperatorRefs;
  initialPos: [number, number, number];
  initialYaw: number;
}) {
  const g = useMemo(() => getCraneOpGeos(), []);

  return (
    <group ref={refs.root} position={initialPos} rotation={[0, initialYaw, 0]} name="crane-operator">
      <mesh geometry={g.hipNavy} material={MATS.operatorNavy} />

      {/* Articulated Walking Left Leg */}
      <group ref={refs.leftLeg} position={[0.11, 0.74, 0]}>
        <mesh geometry={g.legNavy} material={MATS.operatorNavy} castShadow />
        <mesh geometry={g.legBoot} material={MATS.darkSteel} />
        <mesh geometry={g.legSole} material={MATS.safetyYellow} />
      </group>

      {/* Articulated Walking Right Leg */}
      <group ref={refs.rightLeg} position={[-0.11, 0.74, 0]}>
        <mesh geometry={g.legNavy} material={MATS.operatorNavy} castShadow />
        <mesh geometry={g.legBoot} material={MATS.darkSteel} />
        <mesh geometry={g.legSole} material={MATS.safetyYellow} />
      </group>

      {/* Torso with High-Vis Crane Controller Vest & Yellow Wireless Remote Box */}
      <group ref={refs.torso} position={[0, 0.8, 0]}>
        <mesh geometry={g.torsoShirt} material={MATS.operatorShirt} castShadow />
        <mesh geometry={g.torsoVestOrange} material={MATS.rlFlywheelOrange} />
        <mesh geometry={g.torsoReflective} material={MATS.chromeMetal} />
        <mesh geometry={g.torsoWhite} material={MATS.panelWhite} />

        {/* Yellow Industrial Wireless Crane Remote Controller */}
        <mesh geometry={g.remoteYellow} material={MATS.safetyYellow} castShadow />
        <mesh geometry={g.remoteDark} material={MATS.darkSteel} />
        <mesh geometry={g.remoteRed} material={MATS.accentRed} />
        <mesh geometry={g.remoteLed} material={MATS.operatorVest} />

        {/* Head Tracking Overhead Crane Hook (Blue Factory Cap + Safety Glasses) */}
        <group ref={refs.head} position={[0, 0.48, 0]}>
          <mesh geometry={g.headSkin} material={MATS.operatorSkin} castShadow />
          <mesh geometry={g.headDark} material={MATS.darkSteel} />
          <mesh geometry={g.headCapBlue} material={MATS.operatorCap} castShadow />
          <mesh geometry={g.headCapAccent} material={MATS.panelWhite} />
          <mesh geometry={g.headGlasses} material={MATS.glassPane} />
        </group>
      </group>
    </group>
  );
});
