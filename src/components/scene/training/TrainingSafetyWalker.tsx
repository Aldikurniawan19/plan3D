import { Suspense, memo, useEffect, useMemo, useRef } from 'react';
import { createPortal, useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { getTrainingWalkFloorHeight } from '../../../constants/trainingWalkColliders';
import { getHumanCharacterGeos } from '../../../three/characterGeo';
import { mergeTransformedGeometries } from '../../../three/geometryUtils';
import { MATS } from '../../../three/materials';

const MODEL_URL = `${import.meta.env.BASE_URL}models/human-pointing-yoshi.glb`;

interface SafetyWaypoint {
  x: number;
  z: number;
  /** Optional pause at this waypoint to perform the 4-stage Shisa Kanko / Yoshi Pointing animation */
  pointYaw?: number;
  pointDuration?: number;
}

/**
 * Exact collision-free Safety Dojo walking & Shisa Kanko (Pointing / Yoshi) practice loop:
 *  1. Enters through the Forest-Green Safety Archway along the West emerald-green walkway
 *  2. Stops on the STOP/YOSHI stencil before Zebra Crossing #1 -> performs 4-stage Pointing check
 *  3. Crosses Zebra #1 -> climbs UP & DOWN the 2-step Handrail Practice Stairs (Z = -9.84)
 *  4. Enters Simulator 5R through the West "IN" PVC curtain -> checks PC workstation (Pointing)
 *  5. Walks past the 3-tier parts bin rack & exits South "OUT" PVC curtain onto the green path
 *  6. Follows the emerald-green loop around the 3 waste bins to Zebra Crossing #2 STOP/YOSHI stencil
 *  7. Stops & performs 4-stage Pointing/Yoshi check before Zebra #2 -> loops back around bins to Archway
 */
const SAFETY_ROUTE: readonly SafetyWaypoint[] = [
  { x: 3.09, z: -5.95 }, // 0. Safety Archway entry (West green corridor)
  { x: 3.28, z: -9.84, pointYaw: Math.PI / 2, pointDuration: 4.1 }, // 1. STOP/YOSHI at Zebra #1 (facing East +X)
  { x: 5.35, z: -9.84 }, // 2. Approach Practice Stairs West base
  { x: 6.35, z: -9.84 }, // 3. Top of Practice Stairs (Y rises smoothly to +0.53 m)
  { x: 7.45, z: -9.84 }, // 4. Descend Practice Stairs East base
  { x: 9.85, z: -9.84 }, // 5. Approach Simulator 5R "IN" PVC curtain doorway
  { x: 12.18, z: -9.84, pointYaw: Math.PI / 2, pointDuration: 3.9 }, // 6. Inside Simulator 5R: 5R Pointing check at PC desk
  { x: 12.18, z: -6.55 }, // 7. Walk South inside Simulator 5R beside parts bin rack
  { x: 11.06, z: -6.55 }, // 8. Align with Simulator 5R South "OUT" PVC doorway
  { x: 11.06, z: -4.84 }, // 9. Exit through South "OUT" PVC curtain onto 1.22m green walkway
  { x: 9.55, z: -4.84 }, // 10. Turn West along Simulator 5R outer walkway
  { x: 9.55, z: -5.82 }, // 11. Join emerald-green bin loop (East leg)
  { x: 8.1, z: -5.82 }, // 12. South leg in front of the 3 color-coded waste bins
  { x: 8.1, z: -3.82, pointYaw: 0, pointDuration: 4.1 }, // 13. STOP/YOSHI at Zebra #2 (facing South +Z)
  { x: 8.1, z: -5.82 }, // 14. Step back onto green bin loop
  { x: 5.72, z: -5.82 }, // 15. West leg of green bin loop
];

const WALK_SPEED = 1.08; // m/s matched to 36-frame Walk cycle (zero foot-sliding)
const STAIR_SPEED = 0.78; // slightly slower, deliberate pace climbing up/down Practice Stairs
const TURN_SPEED = 6.2; // rad/s smooth heading alignment

interface WalkerBootGeos {
  leather: THREE.BufferGeometry;
  yellow: THREE.BufferGeometry;
}

let cachedWalkerBootGeos: WalkerBootGeos | null = null;
function getWalkerBootGeos(): WalkerBootGeos {
  if (cachedWalkerBootGeos) return cachedWalkerBootGeos;
  const g = getHumanCharacterGeos();
  const collarCyl = new THREE.CylinderGeometry(0.06, 0.058, 0.095, 12);
  const collarTrim = new THREE.CylinderGeometry(0.063, 0.062, 0.016, 12);
  cachedWalkerBootGeos = {
    leather: mergeTransformedGeometries([
      { geo: g.bootUpper },
      { geo: collarCyl, pos: [0, 0.025, 0.01] },
    ]),
    yellow: mergeTransformedGeometries([
      { geo: g.bootMidsole },
      { geo: collarTrim, pos: [0, 0.072, 0.01] },
    ]),
  };
  collarCyl.dispose();
  collarTrim.dispose();
  return cachedWalkerBootGeos;
}

function normalizeAngleDelta(delta: number): number {
  let d = delta;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

const SafetyWalkerActor = memo(function SafetyWalkerActor() {
  const gltf = useGLTF(MODEL_URL);
  const rawGeos = useMemo(() => getHumanCharacterGeos(), []);
  const bootGeos = useMemo(() => getWalkerBootGeos(), []);
  const rootRef = useRef<THREE.Group>(null);
  const shadowRef = useRef<THREE.Mesh>(null);

  const actor = useMemo(() => {
    const scene = SkeletonUtils.clone(gltf.scene);
    scene.updateMatrixWorld(true);

    let rFootBone: THREE.Bone | null = null;
    let lFootBone: THREE.Bone | null = null;
    const rFootInv = new THREE.Quaternion();
    const lFootInv = new THREE.Quaternion();
    let lashesMesh: THREE.SkinnedMesh | null = null;
    let browsMesh: THREE.SkinnedMesh | null = null;

    scene.traverse((obj) => {
      if ((obj as THREE.Bone).isBone) {
        const b = obj as THREE.Bone;
        if (b.name === 'RightFoot') {
          rFootBone = b;
          b.getWorldQuaternion(rFootInv).invert();
        } else if (b.name === 'LeftFoot') {
          lFootBone = b;
          b.getWorldQuaternion(lFootInv).invert();
        }
      }
      if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
        const sm = obj as THREE.SkinnedMesh;
        const smLower = sm.name.toLowerCase();
        // Zero-cost soft ground shadow disc replaces expensive skinned shadow-map pass
        sm.castShadow = false;
        sm.receiveShadow = false;
        sm.frustumCulled = true;
        sm.geometry.computeBoundingSphere();
        if (sm.geometry.boundingSphere) {
          sm.geometry.boundingSphere.radius += 0.75;
        }

        if (Array.isArray(sm.material)) {
          sm.material = sm.material.map((m) => m.clone());
        } else if (sm.material) {
          sm.material = sm.material.clone();
        }
        const mat = sm.material as THREE.MeshStandardMaterial;

        if (mat.name === 'Human.body' || smLower.includes('body_base')) {
          mat.roughness = 0.54;
          mat.metalness = 0.01;
          sm.receiveShadow = true;
          // Gentle friendly expression baseline on the walking trainee
          const dict = sm.morphTargetDictionary;
          const infl = sm.morphTargetInfluences;
          if (dict && infl) {
            if (dict.mouthSmileLeft !== undefined) infl[dict.mouthSmileLeft] = 0.24;
            if (dict.mouthSmileRight !== undefined) infl[dict.mouthSmileRight] = 0.24;
          }
        } else if (mat.name === 'Human.high-poly' || smLower.includes('eyes_cornea')) {
          mat.roughness = 0.06;
          mat.metalness = 0.05;
        } else if (mat.name === 'Human.mindfront_eyelashes_02' || smLower.includes('eyelash')) {
          lashesMesh = sm;
          sm.visible = false;
        } else if (mat.name === 'Human.mindfront_eyebrows_02' || smLower.includes('eyebrow')) {
          browsMesh = sm;
        } else if (mat.name === 'Human.teeth_base' || smLower.includes('teeth') || mat.name === 'Human.tongue01' || smLower.includes('tongue')) {
          sm.visible = false;
        } else if (mat.name === 'Human.female_casualsuit01' || smLower.includes('outfit')) {
          mat.roughness = 0.74;
          mat.metalness = 0.02;
          sm.receiveShadow = true;
        } else if (mat.name === 'Human.ponytail01' || smLower.includes('ponytail')) {
          mat.roughness = 0.45;
          mat.alphaTest = 0.35;
          mat.side = THREE.DoubleSide;
        }
      }
    });

    const mixer = new THREE.AnimationMixer(scene);
    const walkClip = THREE.AnimationClip.findByName(gltf.animations, 'Walk');
    const pointClip = THREE.AnimationClip.findByName(gltf.animations, 'Pointing');
    const idleClip = THREE.AnimationClip.findByName(gltf.animations, 'Idle');

    const walkAction = walkClip ? mixer.clipAction(walkClip) : null;
    const pointAction = pointClip ? mixer.clipAction(pointClip) : null;
    const idleAction = idleClip ? mixer.clipAction(idleClip) : null;

    if (walkAction) {
      walkAction.setLoop(THREE.LoopRepeat, Infinity);
      walkAction.timeScale = 1.05;
      walkAction.play();
    }
    if (pointAction) {
      pointAction.setLoop(THREE.LoopRepeat, Infinity);
      pointAction.timeScale = 1.0;
    }
    if (idleAction) {
      idleAction.setLoop(THREE.LoopRepeat, Infinity);
    }

    return {
      scene,
      mixer,
      walkAction,
      pointAction,
      rFootBone: rFootBone as THREE.Bone | null,
      lFootBone: lFootBone as THREE.Bone | null,
      rFootInv,
      lFootInv,
      lashesMesh: lashesMesh as THREE.SkinnedMesh | null,
      browsMesh: browsMesh as THREE.SkinnedMesh | null,
    };
  }, [gltf.scene, gltf.animations]);

  const bootMats = useMemo(
    () => ({
      leather: new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.48, metalness: 0.12 }),
      soleYellow: new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.48 }),
      toeCap: new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.24, metalness: 0.68 }),
    }),
    []
  );

  useEffect(() => {
    return () => {
      actor.mixer.stopAllAction();
      actor.scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mat = (obj as THREE.Mesh).material;
          if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
          else mat?.dispose();
        }
      });
      bootMats.leather.dispose();
      bootMats.soleYellow.dispose();
      bootMats.toeCap.dispose();
    };
  }, [actor, bootMats]);

  const stateRef = useRef({
    x: SAFETY_ROUTE[0].x,
    y: 0.024,
    z: SAFETY_ROUTE[0].z,
    yaw: Math.PI, // Initially facing North toward Zebra #1
    targetIdx: 1,
    mode: 'walk' as 'walk' | 'point',
    pointTimer: 0,
    pointDuration: 4.0,
    pointYaw: Math.PI / 2,
  });

  useFrame(({ camera }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const st = stateRef.current;

    // Distance micro-LOD for eyebrows & eyelashes
    const dxCam = camera.position.x - st.x;
    const dzCam = camera.position.z - st.z;
    const distSq = dxCam * dxCam + dzCam * dzCam;
    if (actor.browsMesh) actor.browsMesh.visible = distSq < 64;
    if (actor.lashesMesh) actor.lashesMesh.visible = distSq < 8.5;

    if (st.mode === 'walk') {
      const wp = SAFETY_ROUTE[st.targetIdx];
      const dx = wp.x - st.x;
      const dz = wp.z - st.z;
      const dist = Math.hypot(dx, dz);

      const onStairs = st.z <= -9.2 && st.x >= 5.3 && st.x <= 7.4;
      const moveSpeed = onStairs ? STAIR_SPEED : WALK_SPEED;
      if (actor.walkAction) {
        actor.walkAction.timeScale = onStairs ? 0.85 : 1.05;
      }

      if (dist > 0.06) {
        const desiredYaw = Math.atan2(dx, dz);
        const yawDiff = normalizeAngleDelta(desiredYaw - st.yaw);
        st.yaw += yawDiff * Math.min(1, dt * TURN_SPEED);

        const step = Math.min(dist, moveSpeed * dt);
        st.x += (dx / dist) * step;
        st.z += (dz / dist) * step;
      } else {
        st.x = wp.x;
        st.z = wp.z;
        if (wp.pointYaw !== undefined && wp.pointDuration !== undefined) {
          // Arrived at a STOP / YOSHI or 5R check station -> switch to 4-stage Pointing animation!
          st.mode = 'point';
          st.pointTimer = 0;
          st.pointDuration = wp.pointDuration;
          st.pointYaw = wp.pointYaw;
          if (actor.pointAction && actor.walkAction) {
            actor.pointAction.reset();
            actor.pointAction.setEffectiveTimeScale(1.0);
            actor.pointAction.setEffectiveWeight(1.0);
            actor.pointAction.play();
            actor.walkAction.crossFadeTo(actor.pointAction, 0.28, false);
          }
        } else {
          st.targetIdx = (st.targetIdx + 1) % SAFETY_ROUTE.length;
        }
      }
    } else {
      // Performing 4-stage Shisa Kanko / Yoshi Pointing gesture while aligned squarely to crossing/station
      const yawDiff = normalizeAngleDelta(st.pointYaw - st.yaw);
      st.yaw += yawDiff * Math.min(1, dt * 7.5);
      st.pointTimer += dt;

      if (st.pointTimer >= st.pointDuration) {
        st.mode = 'walk';
        st.targetIdx = (st.targetIdx + 1) % SAFETY_ROUTE.length;
        if (actor.walkAction && actor.pointAction) {
          actor.walkAction.reset();
          actor.walkAction.setEffectiveTimeScale(1.05);
          actor.walkAction.setEffectiveWeight(1.0);
          actor.walkAction.play();
          actor.pointAction.crossFadeTo(actor.walkAction, 0.28, false);
        }
      }
    }

    // Smooth vertical elevation matching the exact Safety Practice Stairs floor profile
    const targetY = 0.024 + getTrainingWalkFloorHeight(st.x, st.z);
    st.y += (targetY - st.y) * Math.min(1, dt * 11);

    actor.mixer.update(dt);

    if (rootRef.current) {
      rootRef.current.position.set(st.x, st.y, st.z);
      rootRef.current.rotation.y = st.yaw;
    }
    if (shadowRef.current) {
      shadowRef.current.position.set(st.x, st.y + 0.004, st.z);
    }
  });

  return (
    <group name="safety-zone-walker">
      {/* Zero-cost soft contact shadow gliding right beneath the walking trainee's feet */}
      <mesh ref={shadowRef} position={[SAFETY_ROUTE[0].x, 0.028, SAFETY_ROUTE[0].z]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.26, 18]} />
        <meshBasicMaterial color="#0b1120" transparent opacity={0.34} depthWrite={false} />
      </mesh>

      <group ref={rootRef} position={[SAFETY_ROUTE[0].x, 0.024, SAFETY_ROUTE[0].z]} rotation={[0, Math.PI, 0]} scale={1.03}>
        <primitive object={actor.scene} />

        {/* K3-Compliant Steel-Toe Safety Boots mounted cleanly to Left & Right Foot bones */}
        {actor.rFootBone &&
          createPortal(
            <group quaternion={actor.rFootInv}>
              <group position={[0, 0.032, 0.045]} rotation={[0, Math.PI, 0]} scale={[0.92, 0.92, 0.95]}>
                <mesh geometry={rawGeos.bootSole} material={MATS.darkSteel} />
                <mesh geometry={bootGeos.yellow} material={bootMats.soleYellow} />
                <mesh geometry={bootGeos.leather} material={bootMats.leather} />
                <mesh geometry={rawGeos.bootToeCap} material={bootMats.toeCap} />
              </group>
            </group>,
            actor.rFootBone
          )}
        {actor.lFootBone &&
          createPortal(
            <group quaternion={actor.lFootInv}>
              <group position={[0, 0.032, 0.045]} rotation={[0, Math.PI, 0]} scale={[0.92, 0.92, 0.95]}>
                <mesh geometry={rawGeos.bootSole} material={MATS.darkSteel} />
                <mesh geometry={bootGeos.yellow} material={bootMats.soleYellow} />
                <mesh geometry={bootGeos.leather} material={bootMats.leather} />
                <mesh geometry={rawGeos.bootToeCap} material={bootMats.toeCap} />
              </group>
            </group>,
            actor.lFootBone
          )}
      </group>
    </group>
  );
});

/**
 * Animated realistic trainee walking the Safety Zone green safety course & performing
 * 4-stage Shisa Kanko (Pointing / Yoshi) checks at both Zebra Crossings & Simulator 5R.
 */
export const TrainingSafetyWalker = memo(function TrainingSafetyWalker() {
  return (
    <Suspense fallback={null}>
      <SafetyWalkerActor />
    </Suspense>
  );
});
