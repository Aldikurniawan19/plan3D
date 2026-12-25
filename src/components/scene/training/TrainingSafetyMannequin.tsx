import { Suspense, memo, useEffect, useMemo, useRef, useState } from 'react';
import { ThreeEvent, createPortal, useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { usePlantStore } from '../../../store/usePlantStore';
import { getHumanCharacterGeos } from '../../../three/characterGeo';
import { mergeTransformedGeometries } from '../../../three/geometryUtils';
import { MATS } from '../../../three/materials';
import { getHazardStripeTexture, getTcSmallLabelTexture } from '../../../three/textures';

const MODEL_URL = `${import.meta.env.BASE_URL}models/human-pointing-yoshi.glb`;
const MANNEQUIN_WORLD_POS = new THREE.Vector3(3.55, 1.25, -0.76);

const LED_GREEN = new THREE.Color(0x22c55e);
const LED_AMBER = new THREE.Color(0xf59e0b);
const LED_RED = new THREE.Color(0xef4444);

const SKIN_MANNEQUIN_TINT = new THREE.Color(0xd5cec6);
const SKIN_LIVING_TINT = new THREE.Color(0xffffff);
const SKIN_WARM_EMISSIVE = new THREE.Color(0x261912);

type ReactionKind = 'none' | 'awaken' | 'bare' | 'helmet' | 'vest' | 'boots' | 'gloves' | 'mask' | 'full';

interface BoneRestInfo {
  bone: THREE.Bone;
  qRest: THREE.Quaternion;
  qParentW: THREE.Quaternion;
  qParentWInv: THREE.Quaternion;
  qBoneWInv: THREE.Quaternion;
}

const FINGER_NAMES_R = [
  'RightHandIndex1', 'RightHandIndex2', 'RightHandIndex3',
  'RightHandMiddle1', 'RightHandMiddle2', 'RightHandMiddle3',
  'RightHandRing1', 'RightHandRing2', 'RightHandRing3',
  'RightHandPinky1', 'RightHandPinky2', 'RightHandPinky3',
] as const;

const FINGER_NAMES_L = [
  'LeftHandIndex1', 'LeftHandIndex2', 'LeftHandIndex3',
  'LeftHandMiddle1', 'LeftHandMiddle2', 'LeftHandMiddle3',
  'LeftHandRing1', 'LeftHandRing2', 'LeftHandRing3',
  'LeftHandPinky1', 'LeftHandPinky2', 'LeftHandPinky3',
] as const;

// Strictly keep ONLY the 18 active realistic expression morph targets (drops 48 unused visemes/lip morphs -> ~75% less GPU morph cost!)
const BODY_MORPHS = [
  'eyeBlinkLeft',
  'eyeBlinkRight',
  'eyeSquintLeft',
  'eyeSquintRight',
  'eyeLookDownLeft',
  'eyeLookDownRight',
  'eyeLookUpLeft',
  'eyeLookUpRight',
  'browInnerUp',
  'browOuterUpLeft',
  'browOuterUpRight',
  'mouthSmileLeft',
  'mouthSmileRight',
  'mouthFrownLeft',
  'mouthFrownRight',
  'cheekSquintLeft',
  'cheekSquintRight',
  'jawOpen',
] as const;

const LASH_MORPHS = ['eyeBlinkLeft', 'eyeBlinkRight', 'eyeSquintLeft', 'eyeSquintRight'] as const;
const BROW_MORPHS = ['browInnerUp', 'browOuterUpLeft', 'browOuterUpRight'] as const;
const EYE_MORPHS = [
  'eyeLookDownLeft',
  'eyeLookDownRight',
  'eyeLookUpLeft',
  'eyeLookUpRight',
  'eyeLookInLeft',
  'eyeLookInRight',
  'eyeLookOutLeft',
  'eyeLookOutRight',
] as const;
const TEETH_MORPHS = ['jawOpen'] as const;

const FACIAL_KEYS = [
  ...BODY_MORPHS,
  'eyeLookInLeft',
  'eyeLookInRight',
  'eyeLookOutLeft',
  'eyeLookOutRight',
] as const;

type FacialKey = (typeof FACIAL_KEYS)[number];

/**
 * Strips unused morph targets from a cloned SkinnedMesh geometry so WebGL only stores & evaluates
 * active expression targets (keeps eyelashes/eyebrows/eyes/teeth <= 8 morphs -> fast vertex-attribute path!).
 */
function pruneGeometryMorphs(
  sm: THREE.SkinnedMesh,
  keepNames: readonly string[],
  dropNormalMorphs = false
): THREE.BufferGeometry | null {
  const oldDict = sm.morphTargetDictionary;
  const oldPos = sm.geometry.morphAttributes.position;
  const oldNorm = sm.geometry.morphAttributes.normal;
  if (!oldDict || !oldPos) return null;

  const geo = sm.geometry.clone();
  const newDict: Record<string, number> = {};
  const newPos: THREE.BufferAttribute[] = [];
  const newNorm: THREE.BufferAttribute[] = [];

  for (const name of keepNames) {
    const idx = oldDict[name];
    if (idx !== undefined && oldPos[idx]) {
      newDict[name] = newPos.length;
      newPos.push(oldPos[idx] as THREE.BufferAttribute);
      if (!dropNormalMorphs && oldNorm && oldNorm[idx]) {
        newNorm.push(oldNorm[idx] as THREE.BufferAttribute);
      }
    }
  }

  geo.morphAttributes.position = newPos;
  if (!dropNormalMorphs && newNorm.length === newPos.length && newNorm.length > 0) {
    geo.morphAttributes.normal = newNorm;
  } else {
    delete geo.morphAttributes.normal;
  }

  sm.geometry = geo;
  sm.morphTargetDictionary = newDict;
  sm.morphTargetInfluences = new Array(newPos.length).fill(0);
  return geo;
}

// Merged low-draw-call APD geometries (1 draw call per material instead of 60+ individual meshes!)
interface MergedApdGeos {
  helmetYellow: THREE.BufferGeometry;
  vestLime: THREE.BufferGeometry;
  vestOrange: THREE.BufferGeometry;
  vestSilver: THREE.BufferGeometry;
  bootLeather: THREE.BufferGeometry;
  bootYellow: THREE.BufferGeometry;
  gloveDark: THREE.BufferGeometry;
  gloveCuff: THREE.BufferGeometry;
  maskEarLoops: THREE.BufferGeometry;
}

let cachedMergedApd: MergedApdGeos | null = null;

function getMergedApdGeos(): MergedApdGeos {
  if (cachedMergedApd) return cachedMergedApd;
  const g = getHumanCharacterGeos();

  const collarCyl = new THREE.CylinderGeometry(0.06, 0.058, 0.095, 12);
  const collarTrim = new THREE.CylinderGeometry(0.063, 0.062, 0.016, 12);
  const palmSphere = new THREE.SphereGeometry(0.042, 12, 10);
  const fingerMitten = new THREE.CapsuleGeometry(0.025, 0.048, 6, 10);
  const thumbCap = new THREE.CapsuleGeometry(0.014, 0.036, 5, 8);
  const wristCuff = new THREE.CylinderGeometry(0.034, 0.036, 0.028, 12);

  cachedMergedApd = {
    helmetYellow: mergeTransformedGeometries([
      { geo: g.helmetDome },
      { geo: g.helmetBrim },
      { geo: g.helmetVisor },
      { geo: g.helmetRidge },
    ]),
    vestLime: g.vestShell,
    vestOrange: mergeTransformedGeometries([
      { geo: g.vestBandLower },
      { geo: g.vestBandUpper },
      { geo: g.vestStrapLeft },
      { geo: g.vestStrapRight },
    ]),
    vestSilver: mergeTransformedGeometries([
      { geo: g.vestBandLower, pos: [0, 0.044, 0], scale: [1.01, 0.48, 1.01] },
      { geo: g.vestBandUpper, pos: [0, 0.101, 0], scale: [1.01, 0.48, 1.01] },
      { geo: g.vestStrapLeft, scale: [1.005, 1.005, 1.02] },
      { geo: g.vestStrapRight, scale: [1.005, 1.005, 1.02] },
    ]),
    bootLeather: mergeTransformedGeometries([
      { geo: g.bootUpper },
      { geo: collarCyl, pos: [0, 0.025, 0.01] },
    ]),
    bootYellow: mergeTransformedGeometries([
      { geo: g.bootMidsole },
      { geo: collarTrim, pos: [0, 0.072, 0.01] },
    ]),
    gloveDark: mergeTransformedGeometries([
      { geo: palmSphere, pos: [0, 0.048, 0], scale: [1.05, 1.15, 0.62] },
      { geo: fingerMitten, pos: [0, 0.102, 0.004], scale: [1.18, 0.92, 0.72] },
      { geo: thumbCap, pos: [0.034, 0.056, 0.014], rot: [0.15, 0, -0.58] },
    ]),
    gloveCuff: mergeTransformedGeometries([{ geo: wristCuff, pos: [0, 0.002, 0] }]),
    maskEarLoops: mergeTransformedGeometries([{ geo: g.maskEarLoopL }, { geo: g.maskEarLoopR }]),
  };

  collarCyl.dispose();
  collarTrim.dispose();
  palmSphere.dispose();
  fingerMitten.dispose();
  thumbCap.dispose();
  wristCuff.dispose();

  return cachedMergedApd;
}

// Reusable math scratch objects (zero per-frame GC allocations)
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _qDeltaW = new THREE.Quaternion();
const _qLocalDelta = new THREE.Quaternion();

function applyAvatarDelta(info: BoneRestInfo | undefined, rx: number, ry: number, rz: number) {
  if (!info) return;
  _euler.set(rx, ry, rz, 'YXZ');
  _qDeltaW.setFromEuler(_euler);
  _qLocalDelta.copy(info.qParentWInv).multiply(_qDeltaW).multiply(info.qParentW);
  info.bone.quaternion.copy(_qLocalDelta).multiply(info.qRest);
}

function smoothPulse(t: number, tStart: number, tEnd: number): number {
  if (t <= tStart || t >= tEnd) return 0;
  const u = (t - tStart) / (tEnd - tStart);
  return Math.sin(u * Math.PI);
}

interface RigPose {
  rootY: number;
  hipsY: number;
  hipsRotY: number;
  hipsRotZ: number;
  spineX: number;
  spineY: number;
  spineZ: number;
  chestX: number;
  chestY: number;
  neckX: number;
  headX: number;
  headY: number;
  headZ: number;
  rArmX: number;
  rArmY: number;
  rArmZ: number;
  rForeX: number;
  rForeY: number;
  rForeZ: number;
  rHandX: number;
  rHandY: number;
  rHandZ: number;
  rFistCurl: number;
  rThumbUp: number;
  lArmX: number;
  lArmY: number;
  lArmZ: number;
  lForeX: number;
  lForeY: number;
  lForeZ: number;
  lHandX: number;
  lHandY: number;
  lHandZ: number;
  lFistCurl: number;
  rUpLegX: number;
  rUpLegZ: number;
  rLegX: number;
  rFootX: number;
  lUpLegX: number;
  lUpLegZ: number;
  lLegX: number;
  lFootX: number;
}

const MANNEQUIN_STAND_POSE: RigPose = {
  rootY: 0,
  hipsY: 0,
  hipsRotY: 0,
  hipsRotZ: 0,
  spineX: 0,
  spineY: 0,
  spineZ: 0,
  chestX: 0,
  chestY: 0,
  neckX: 0,
  headX: 0,
  headY: 0,
  headZ: 0,
  rArmX: 0.08,
  rArmY: 0.06,
  rArmZ: 0.56,
  rForeX: 0.36,
  rForeY: 0.08,
  rForeZ: -0.06,
  rHandX: 0,
  rHandY: 0,
  rHandZ: 0,
  rFistCurl: 0.12,
  rThumbUp: 0,
  lArmX: 0.08,
  lArmY: -0.06,
  lArmZ: -0.56,
  lForeX: 0.36,
  lForeY: -0.08,
  lForeZ: 0.06,
  lHandX: 0,
  lHandY: 0,
  lHandZ: 0,
  lFistCurl: 0.12,
  rUpLegX: 0,
  rUpLegZ: 0.04,
  rLegX: 0,
  rFootX: 0,
  lUpLegX: 0,
  lUpLegZ: -0.04,
  lLegX: 0,
  lFootX: 0,
};

/**
 * High-Performance Realistic CC0 Rigged Human Character (2.01 MB simplified Meshopt GLB):
 * - Prunes unused morph targets on load (66->18 body, 33->4 lashes, 23->5 brows, 12->1 teeth)
 * - Disables expensive skinned shadow-map pass (uses soft 0-cost contact shadow on plinth top)
 * - Focus LOD: hides high-density eyelashes (11k tris) & teeth (6k tris) during room overview,
 *   showing full facial detail smoothly whenever focused in interactive mode
 * - Zero-CPU static fast-path when unclicked & settled, zero dynamic pointLight shader recompiles,
 *   and merged bone-portaled APD draw calls for silky 60fps performance
 */
const RealisticHumanActor = memo(function RealisticHumanActor({
  hovered,
  ledMatRef,
  auraRingRef,
  auraMatRef,
}: {
  hovered: boolean;
  ledMatRef: React.RefObject<THREE.MeshStandardMaterial | null>;
  auraRingRef: React.RefObject<THREE.Mesh | null>;
  auraMatRef: React.RefObject<THREE.MeshStandardMaterial | null>;
}) {
  const gltf = useGLTF(MODEL_URL);
  const rawApdGeos = useMemo(() => getHumanCharacterGeos(), []);
  const apdGeos = useMemo(() => getMergedApdGeos(), []);

  const avatarRootRef = useRef<THREE.Group>(null);
  const helmetRef = useRef<THREE.Group>(null);
  const vestRef = useRef<THREE.Group>(null);
  const rBootRef = useRef<THREE.Group>(null);
  const lBootRef = useRef<THREE.Group>(null);
  const rGloveRef = useRef<THREE.Group>(null);
  const lGloveRef = useRef<THREE.Group>(null);
  const maskRef = useRef<THREE.Group>(null);

  const rig = useMemo(() => {
    const scene = SkeletonUtils.clone(gltf.scene);
    scene.updateMatrixWorld(true);

    const bones = new Map<string, BoneRestInfo>();
    const morphMeshes: THREE.SkinnedMesh[] = [];
    const clonedGeos: THREE.BufferGeometry[] = [];
    let bodyMat: THREE.MeshStandardMaterial | null = null;
    let lashesMesh: THREE.SkinnedMesh | null = null;
    let browsMesh: THREE.SkinnedMesh | null = null;
    let teethMesh: THREE.SkinnedMesh | null = null;

    const tmpWorldQ = new THREE.Quaternion();
    const tmpParentW = new THREE.Quaternion();

    scene.traverse((obj) => {
      if ((obj as THREE.Bone).isBone) {
        const bone = obj as THREE.Bone;
        bone.getWorldQuaternion(tmpWorldQ);
        if (bone.parent) bone.parent.getWorldQuaternion(tmpParentW);
        else tmpParentW.identity();
        bones.set(bone.name, {
          bone,
          qRest: bone.quaternion.clone(),
          qParentW: tmpParentW.clone(),
          qParentWInv: tmpParentW.clone().invert(),
          qBoneWInv: tmpWorldQ.clone().invert(),
        });
      }
      if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
        const sm = obj as THREE.SkinnedMesh;
        // Skip expensive skinned+morphed shadow-map pass (soft plinth contact shadow replaces it at 0 cost!)
        sm.castShadow = false;
        sm.receiveShadow = false;
        // Keep frustum culling enabled with padded bounding sphere so character is 100% culled when off-screen!
        sm.frustumCulled = true;
        sm.geometry.computeBoundingSphere();
        if (sm.geometry.boundingSphere) {
          sm.geometry.boundingSphere.radius += 0.65;
        }

        if (Array.isArray(sm.material)) {
          sm.material = sm.material.map((m) => m.clone());
        } else if (sm.material) {
          sm.material = sm.material.clone();
        }
        const mat = sm.material as THREE.MeshStandardMaterial;
        const smLower = sm.name.toLowerCase();
        const needsPrune = (keep: readonly string[]) =>
          (sm.geometry.morphAttributes.position?.length ?? 0) > keep.length;

        if (mat.name === 'Human.body' || smLower.includes('body_base')) {
          bodyMat = mat;
          mat.roughness = 0.52;
          mat.metalness = 0.01;
          mat.emissive.copy(SKIN_WARM_EMISSIVE);
          mat.emissiveIntensity = 0;
          sm.receiveShadow = true;
          if (needsPrune(BODY_MORPHS)) {
            const pruned = pruneGeometryMorphs(sm, BODY_MORPHS, false);
            if (pruned) {
              pruned.computeBoundingSphere();
              if (pruned.boundingSphere) pruned.boundingSphere.radius += 0.65;
              clonedGeos.push(pruned);
            }
          }
          if (sm.morphTargetDictionary && sm.morphTargetInfluences) morphMeshes.push(sm);
        } else if (mat.name === 'Human.high-poly' || smLower.includes('eyes_cornea')) {
          mat.roughness = 0.06;
          mat.metalness = 0.05;
          if (needsPrune(EYE_MORPHS)) {
            const pruned = pruneGeometryMorphs(sm, EYE_MORPHS, true);
            if (pruned) {
              pruned.computeBoundingSphere();
              if (pruned.boundingSphere) pruned.boundingSphere.radius += 0.65;
              clonedGeos.push(pruned);
            }
          }
          if (sm.morphTargetDictionary && sm.morphTargetInfluences) morphMeshes.push(sm);
        } else if (mat.name === 'Human.mindfront_eyelashes_02' || smLower.includes('eyelash')) {
          lashesMesh = sm;
          sm.visible = false; // Micro-LOD: only rendered in close-up (< 2.6 m / Fokus Wajah)!
          if (needsPrune(LASH_MORPHS)) {
            const pruned = pruneGeometryMorphs(sm, LASH_MORPHS, true);
            if (pruned) {
              pruned.computeBoundingSphere();
              if (pruned.boundingSphere) pruned.boundingSphere.radius += 0.65;
              clonedGeos.push(pruned);
            }
          }
          if (sm.morphTargetDictionary && sm.morphTargetInfluences) morphMeshes.push(sm);
        } else if (mat.name === 'Human.mindfront_eyebrows_02' || smLower.includes('eyebrow')) {
          browsMesh = sm;
          if (needsPrune(BROW_MORPHS)) {
            const pruned = pruneGeometryMorphs(sm, BROW_MORPHS, true);
            if (pruned) {
              pruned.computeBoundingSphere();
              if (pruned.boundingSphere) pruned.boundingSphere.radius += 0.65;
              clonedGeos.push(pruned);
            }
          }
          if (sm.morphTargetDictionary && sm.morphTargetInfluences) morphMeshes.push(sm);
        } else if (mat.name === 'Human.teeth_base' || smLower.includes('teeth')) {
          teethMesh = sm;
          sm.visible = false; // Micro-LOD: enabled only when focused & mouth smiling open!
          if (needsPrune(TEETH_MORPHS)) {
            const pruned = pruneGeometryMorphs(sm, TEETH_MORPHS, true);
            if (pruned) {
              pruned.computeBoundingSphere();
              if (pruned.boundingSphere) pruned.boundingSphere.radius += 0.65;
              clonedGeos.push(pruned);
            }
          }
          if (sm.morphTargetDictionary && sm.morphTargetInfluences) morphMeshes.push(sm);
        } else if (mat.name === 'Human.tongue01' || smLower.includes('tongue')) {
          sm.visible = false; // Hidden permanently (zero draw call & zero morph overhead)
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

    const hipsBaseY = bones.get('Hips')?.bone.position.y ?? 0.971;

    // Apply initial crisp mannequin standing posture immediately on mount
    const applyInitialStanding = () => {
      applyAvatarDelta(bones.get('RightArm'), MANNEQUIN_STAND_POSE.rArmX, MANNEQUIN_STAND_POSE.rArmY, MANNEQUIN_STAND_POSE.rArmZ);
      applyAvatarDelta(bones.get('RightForeArm'), MANNEQUIN_STAND_POSE.rForeX, MANNEQUIN_STAND_POSE.rForeY, MANNEQUIN_STAND_POSE.rForeZ);
      applyAvatarDelta(bones.get('LeftArm'), MANNEQUIN_STAND_POSE.lArmX, MANNEQUIN_STAND_POSE.lArmY, MANNEQUIN_STAND_POSE.lArmZ);
      applyAvatarDelta(bones.get('LeftForeArm'), MANNEQUIN_STAND_POSE.lForeX, MANNEQUIN_STAND_POSE.lForeY, MANNEQUIN_STAND_POSE.lForeZ);
      applyAvatarDelta(bones.get('RightUpLeg'), 0, 0, MANNEQUIN_STAND_POSE.rUpLegZ);
      applyAvatarDelta(bones.get('LeftUpLeg'), 0, 0, MANNEQUIN_STAND_POSE.lUpLegZ);
    };
    applyInitialStanding();

    return {
      scene,
      bones,
      morphMeshes,
      clonedGeos,
      bodyMat: bodyMat as THREE.MeshStandardMaterial | null,
      lashesMesh: lashesMesh as THREE.SkinnedMesh | null,
      browsMesh: browsMesh as THREE.SkinnedMesh | null,
      teethMesh: teethMesh as THREE.SkinnedMesh | null,
      hipsBaseY,
    };
  }, [gltf.scene]);

  useEffect(() => {
    return () => {
      rig.clonedGeos.forEach((g) => g.dispose());
      rig.scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mat = (obj as THREE.Mesh).material;
          if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
          else mat?.dispose();
        }
      });
    };
  }, [rig]);

  const tex = useMemo(
    () => ({
      helmetBadge: getTcSmallLabelTexture('SHTS', 'K3', '#f8fafc', '#1e3a8a', '#2563eb'),
    }),
    []
  );

  const apdMats = useMemo(
    () => ({
      hiVisVest: new THREE.MeshStandardMaterial({
        color: 0xd9f99d,
        emissive: new THREE.Color(0x84cc16),
        emissiveIntensity: 0.36,
        roughness: 0.38,
      }),
      vestAccentRed: new THREE.MeshStandardMaterial({
        color: 0xf97316,
        roughness: 0.38,
      }),
      vestReflective: new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        emissive: new THREE.Color(0x94a3b8),
        emissiveIntensity: 0.3,
        metalness: 0.65,
        roughness: 0.2,
      }),
      helmet: new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        roughness: 0.22,
        metalness: 0.06,
      }),
      bootLeather: new THREE.MeshStandardMaterial({
        color: 0x1a1e24,
        roughness: 0.48,
        metalness: 0.12,
      }),
      bootSoleYellow: new THREE.MeshStandardMaterial({
        color: 0xd97706,
        roughness: 0.48,
      }),
      steelToeCap: new THREE.MeshStandardMaterial({
        color: 0x475569,
        roughness: 0.24,
        metalness: 0.68,
      }),
      gloveBody: new THREE.MeshStandardMaterial({
        color: 0x1f2937,
        roughness: 0.58,
      }),
      maskGreen: new THREE.MeshStandardMaterial({
        color: 0x10b981,
        roughness: 0.52,
        side: THREE.DoubleSide,
      }),
      glassesLens: new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        roughness: 0.1,
        metalness: 0.15,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    }),
    []
  );

  const initialApd = usePlantStore.getState().safetyApd;
  const initialOpen = usePlantStore.getState().safetyMannequinOpen;

  const animRef = useRef({
    aliveMix: initialOpen ? 1 : 0,
    wasOpen: initialOpen,
    settledStatic: !initialOpen,
    prevApd: { ...initialApd },
    reaction: 'none' as ReactionKind,
    reactionTime: 0,
    auraTime: 99,
    nextBlink: 2.1,
    blinkTimer: 0,
    apdScale: {
      helmet: initialApd.helmet ? 1 : 0,
      vest: initialApd.vest ? 1 : 0,
      boots: initialApd.boots ? 1 : 0,
      gloves: initialApd.gloves ? 1 : 0,
      mask: initialApd.mask ? 1 : 0,
    },
    pose: { ...MANNEQUIN_STAND_POSE },
    face: Object.fromEntries(FACIAL_KEYS.map((k) => [k, 0])) as Record<FacialKey, number>,
  });

  useFrame(({ camera, clock }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const tNow = clock.getElapsedTime();
    const store = usePlantStore.getState();
    const curOpen = store.safetyMannequinOpen;
    const curApd = store.safetyApd;
    const st = animRef.current;

    const camDistSq = camera.position.distanceToSquared(MANNEQUIN_WORLD_POS);
    // Distance micro-LOD: hide heavy 3D eyebrows (> 7.5 m) & eyelashes (> 2.6 m) when far away!
    if (rig.browsMesh) rig.browsMesh.visible = curOpen || camDistSq < 56;
    if (rig.lashesMesh) rig.lashesMesh.visible = curOpen && camDistSq < 6.8;

    const equippedCount =
      (curApd.helmet ? 1 : 0) +
      (curApd.vest ? 1 : 0) +
      (curApd.boots ? 1 : 0) +
      (curApd.gloves ? 1 : 0) +
      (curApd.mask ? 1 : 0);

    // ZERO-CPU STATIC FAST-PATH: when unclicked & completely settled as Display Mannequin, skip ALL 76 bone + morph updates!
    if (!curOpen && st.settledStatic) {
      if (ledMatRef.current) {
        ledMatRef.current.emissiveIntensity = hovered ? 1.85 + 0.55 * Math.sin(tNow * 4.2) : 1.05;
      }
      return;
    }

    // 1. DETECT MODE TRANSITIONS & SPECIFIC APD REACTIONS
    if (curOpen && !st.wasOpen) {
      st.settledStatic = false;
      st.reaction = 'awaken';
      st.reactionTime = 0;
      st.auraTime = 0;
    } else if (!curOpen && st.wasOpen) {
      st.reaction = 'none';
      st.reactionTime = 0;
    }
    st.wasOpen = curOpen;

    if (curOpen) {
      const prev = st.prevApd;
      const changed =
        prev.helmet !== curApd.helmet ||
        prev.vest !== curApd.vest ||
        prev.boots !== curApd.boots ||
        prev.gloves !== curApd.gloves ||
        prev.mask !== curApd.mask;

      if (changed) {
        if (equippedCount === 5) {
          st.reaction = 'full';
          st.reactionTime = 0;
          st.auraTime = 0;
        } else if (equippedCount === 0) {
          st.reaction = 'bare';
          st.reactionTime = 0;
        } else if (curApd.helmet && !prev.helmet) {
          st.reaction = 'helmet';
          st.reactionTime = 0;
        } else if (curApd.vest && !prev.vest) {
          st.reaction = 'vest';
          st.reactionTime = 0;
        } else if (curApd.boots && !prev.boots) {
          st.reaction = 'boots';
          st.reactionTime = 0;
        } else if (curApd.gloves && !prev.gloves) {
          st.reaction = 'gloves';
          st.reactionTime = 0;
        } else if (curApd.mask && !prev.mask) {
          st.reaction = 'mask';
          st.reactionTime = 0;
        } else if (curApd.helmet) {
          st.reaction = 'helmet';
          st.reactionTime = 0;
        } else if (curApd.vest) {
          st.reaction = 'vest';
          st.reactionTime = 0;
        } else if (curApd.boots) {
          st.reaction = 'boots';
          st.reactionTime = 0;
        }
      }
    }
    st.prevApd = { ...curApd };

    if (st.reaction !== 'none') {
      st.reactionTime += dt;
      if (st.reactionTime > 2.8) st.reaction = 'none';
    }

    // 2. SMOOTH MORPH: DISPLAY MANNEQUIN (0) <-> LIVING REALISTIC HUMAN (1)
    const aliveTarget = curOpen ? 1 : 0;
    st.aliveMix += (aliveTarget - st.aliveMix) * Math.min(1, dt * 5.0);
    if (Math.abs(aliveTarget - st.aliveMix) < 0.004) st.aliveMix = aliveTarget;
    const alive = st.aliveMix;

    if (rig.bodyMat) {
      rig.bodyMat.color.lerpColors(SKIN_MANNEQUIN_TINT, SKIN_LIVING_TINT, alive);
      rig.bodyMat.roughness = THREE.MathUtils.lerp(0.28, 0.56, alive);
      rig.bodyMat.metalness = THREE.MathUtils.lerp(0.08, 0.01, alive);
      // Soft zero-cost portrait warmth bounce (replaces dynamic pointLight -> zero shader recompile!)
      rig.bodyMat.emissiveIntensity = alive * 0.14;
    }

    // Awakening / Celebration Halo Ring
    if (auraRingRef.current && auraMatRef.current) {
      st.auraTime += dt;
      if (st.auraTime < 0.95) {
        const u = st.auraTime / 0.95;
        auraRingRef.current.visible = true;
        auraRingRef.current.position.y = 0.16 + u * 1.9;
        const sc = 0.88 + Math.sin(u * Math.PI) * 0.28;
        auraRingRef.current.scale.set(sc, 1, sc);
        auraMatRef.current.opacity = Math.sin(u * Math.PI) * 0.72;
        auraMatRef.current.color.copy(equippedCount === 5 ? LED_GREEN : LED_AMBER);
        auraMatRef.current.emissive.copy(equippedCount === 5 ? LED_GREEN : LED_AMBER);
      } else {
        auraRingRef.current.visible = false;
      }
    }

    // 3. SMOOTH EQUIP / UNEQUIP FOR ALL 5 BONE-MOUNTED APD LAYERS
    const apdSpd = Math.min(1, dt * 13);
    const sc = st.apdScale;
    let apdSettled = true;
    const stepApd = (k: keyof typeof sc, on: boolean) => {
      const tgt = on ? 1 : 0;
      sc[k] += (tgt - sc[k]) * apdSpd;
      if (Math.abs(tgt - sc[k]) < 0.005) sc[k] = tgt;
      else apdSettled = false;
      return sc[k];
    };

    const vHelmet = stepApd('helmet', curApd.helmet);
    const vVest = stepApd('vest', curApd.vest);
    const vBoots = stepApd('boots', curApd.boots);
    const vGloves = stepApd('gloves', curApd.gloves);
    const vMask = stepApd('mask', curApd.mask);

    const setScaleVis = (ref: React.RefObject<THREE.Group | null>, v: number, bx: number, by: number, bz: number) => {
      if (!ref.current) return;
      const show = v > 0.02;
      ref.current.visible = show;
      if (show) {
        const f = 0.82 + 0.18 * v;
        ref.current.scale.set(bx * f, by * f, bz * f);
      }
    };

    setScaleVis(helmetRef, vHelmet, 0.88, 0.9, 0.92);
    setScaleVis(vestRef, vVest, 0.91, 0.89, 1.02);
    setScaleVis(rBootRef, vBoots, 0.92, 0.92, 0.95);
    setScaleVis(lBootRef, vBoots, 0.92, 0.92, 0.95);
    setScaleVis(rGloveRef, vGloves, 1, 1, 1);
    setScaleVis(lGloveRef, vGloves, -1, 1, 1);
    setScaleVis(maskRef, vMask, 0.92, 0.92, 0.94);

    // 4. REALISTIC SKELETAL POSE + ARKIT FACIAL EXPRESSION TARGETS
    const tgt: RigPose = { ...MANNEQUIN_STAND_POSE };
    const faceTgt = Object.fromEntries(FACIAL_KEYS.map((k) => [k, 0])) as Record<FacialKey, number>;

    if (alive > 0.01) {
      const breathe = Math.sin(tNow * 2.05);
      const sway = Math.sin(tNow * 0.95);

      tgt.hipsY = breathe * 0.006;
      tgt.hipsRotZ = sway * 0.016;
      tgt.spineX = -breathe * 0.018;
      tgt.spineZ = -sway * 0.012;
      tgt.chestX = -breathe * 0.022;
      tgt.headY = Math.sin(tNow * 0.65) * 0.075;
      tgt.headX = breathe * 0.018;
      tgt.headZ = Math.sin(tNow * 0.55) * 0.032;

      const eyeSweep = Math.sin(tNow * 0.85) * 0.16;
      if (eyeSweep > 0) {
        faceTgt.eyeLookOutLeft = eyeSweep;
        faceTgt.eyeLookInRight = eyeSweep;
      } else {
        faceTgt.eyeLookInLeft = -eyeSweep;
        faceTgt.eyeLookOutRight = -eyeSweep;
      }

      if (equippedCount === 0) {
        tgt.headX = 0.12 + Math.sin(tNow * 1.2) * 0.035;
        tgt.headY = Math.sin(tNow * 0.8) * 0.14;
        tgt.rArmX = -0.18;
        tgt.rArmZ = 0.44;
        tgt.rForeX = -0.22;
        tgt.rForeY = 0.35;
        tgt.lArmX = -0.18;
        tgt.lArmZ = -0.44;
        tgt.lForeX = -0.22;
        tgt.lForeY = -0.35;
        faceTgt.browInnerUp = 0.65;
        faceTgt.mouthFrownLeft = 0.44;
        faceTgt.mouthFrownRight = 0.44;
        faceTgt.eyeLookDownLeft = 0.24;
        faceTgt.eyeLookDownRight = 0.24;
      } else if (equippedCount === 5) {
        tgt.chestX = -0.04 - breathe * 0.015;
        tgt.hipsRotY = 0.08;
        tgt.headY = -0.06 + Math.sin(tNow * 0.85) * 0.05;
        tgt.headX = -0.03 + Math.sin(tNow * 1.5) * 0.025;
        tgt.rArmX = -0.78 - Math.sin(tNow * 2.0) * 0.035;
        tgt.rArmY = 0.22;
        tgt.rArmZ = 0.38;
        tgt.rForeX = -0.78;
        tgt.rForeY = 0.45;
        tgt.rHandY = 0.55;
        tgt.rFistCurl = 1.0;
        tgt.rThumbUp = 1.0;
        tgt.lArmX = 0.06;
        tgt.lArmY = -0.45;
        tgt.lArmZ = -0.12;
        tgt.lForeX = -0.62;
        tgt.lForeY = -0.82;
        tgt.lFistCurl = 0.35;
        faceTgt.mouthSmileLeft = 0.88;
        faceTgt.mouthSmileRight = 0.88;
        faceTgt.cheekSquintLeft = 0.56;
        faceTgt.cheekSquintRight = 0.56;
        faceTgt.eyeSquintLeft = 0.36;
        faceTgt.eyeSquintRight = 0.36;
        faceTgt.browOuterUpLeft = 0.28;
        faceTgt.browOuterUpRight = 0.28;
        faceTgt.jawOpen = 0.13;
      } else if (curApd.vest && !curApd.helmet && !curApd.boots) {
        tgt.chestX = -0.05 - breathe * 0.018;
        tgt.spineY = Math.sin(tNow * 1.05) * 0.12;
        tgt.rArmX = 0.06;
        tgt.rArmY = 0.45;
        tgt.rArmZ = 0.12;
        tgt.rForeX = -0.62;
        tgt.rForeY = 0.82;
        tgt.lArmX = 0.06;
        tgt.lArmY = -0.45;
        tgt.lArmZ = -0.12;
        tgt.lForeX = -0.62;
        tgt.lForeY = -0.82;
        faceTgt.mouthSmileLeft = 0.66;
        faceTgt.mouthSmileRight = 0.66;
        faceTgt.cheekSquintLeft = 0.34;
        faceTgt.cheekSquintRight = 0.34;
        faceTgt.browOuterUpLeft = 0.24;
        faceTgt.browOuterUpRight = 0.24;
      } else if (curApd.helmet && !curApd.vest && !curApd.boots) {
        tgt.headX = -0.05 + Math.sin(tNow * 1.2) * 0.035;
        tgt.headZ = 0.05 + Math.sin(tNow * 0.8) * 0.03;
        tgt.lArmX = 0.06;
        tgt.lArmY = -0.45;
        tgt.lArmZ = -0.14;
        tgt.lForeX = -0.6;
        tgt.lForeY = -0.8;
        faceTgt.mouthSmileLeft = 0.6;
        faceTgt.mouthSmileRight = 0.6;
        faceTgt.cheekSquintLeft = 0.28;
        faceTgt.cheekSquintRight = 0.28;
        faceTgt.browOuterUpLeft = 0.34;
        faceTgt.browOuterUpRight = 0.34;
      } else if (curApd.boots && !curApd.helmet && !curApd.vest) {
        const bounce = Math.abs(Math.sin(tNow * 2.1));
        tgt.hipsY = -bounce * 0.012;
        tgt.rUpLegX = -bounce * 0.04;
        tgt.lUpLegX = -bounce * 0.04;
        tgt.rLegX = bounce * 0.08;
        tgt.lLegX = bounce * 0.08;
        tgt.headX = 0.16 + Math.sin(tNow * 1.0) * 0.04;
        faceTgt.mouthSmileLeft = 0.56;
        faceTgt.mouthSmileRight = 0.56;
        faceTgt.eyeLookDownLeft = 0.38;
        faceTgt.eyeLookDownRight = 0.38;
        faceTgt.browInnerUp = 0.15;
      } else {
        tgt.chestX = -0.02 - breathe * 0.018;
        faceTgt.mouthSmileLeft = 0.52;
        faceTgt.mouthSmileRight = 0.52;
        faceTgt.cheekSquintLeft = 0.22;
        faceTgt.cheekSquintRight = 0.22;
      }

      const rt = st.reactionTime;
      if (st.reaction === 'awaken') {
        const w = smoothPulse(rt, 0.12, 1.75);
        tgt.rArmX = THREE.MathUtils.lerp(tgt.rArmX, -1.65, w);
        tgt.rArmZ = THREE.MathUtils.lerp(tgt.rArmZ, -0.35 + Math.sin(rt * 10.5) * 0.2, w);
        tgt.rForeX = THREE.MathUtils.lerp(tgt.rForeX, -0.65, w);
        tgt.headZ = THREE.MathUtils.lerp(tgt.headZ, 0.09, w);
        faceTgt.mouthSmileLeft = Math.max(faceTgt.mouthSmileLeft, w * 0.78);
        faceTgt.mouthSmileRight = Math.max(faceTgt.mouthSmileRight, w * 0.78);
        faceTgt.browOuterUpLeft = Math.max(faceTgt.browOuterUpLeft, w * 0.42);
        faceTgt.browOuterUpRight = Math.max(faceTgt.browOuterUpRight, w * 0.42);
        faceTgt.jawOpen = Math.max(faceTgt.jawOpen, w * 0.1);
      } else if (st.reaction === 'helmet') {
        const w = smoothPulse(rt, 0.0, 2.35);
        const tap = Math.sin(rt * 9.0) * 0.12;
        tgt.rArmX = THREE.MathUtils.lerp(tgt.rArmX, -1.78 - tap, w);
        tgt.rArmY = THREE.MathUtils.lerp(tgt.rArmY, 0.42, w);
        tgt.rArmZ = THREE.MathUtils.lerp(tgt.rArmZ, 0.24, w);
        tgt.rForeX = THREE.MathUtils.lerp(tgt.rForeX, -1.08 + tap * 0.6, w);
        tgt.rForeY = THREE.MathUtils.lerp(tgt.rForeY, 0.55, w);
        tgt.headX = THREE.MathUtils.lerp(tgt.headX, -0.06 + Math.sin(rt * 6.5) * 0.09, w);
        tgt.headZ = THREE.MathUtils.lerp(tgt.headZ, 0.08, w);
        faceTgt.eyeLookUpLeft = Math.max(faceTgt.eyeLookUpLeft, w * 0.45);
        faceTgt.eyeLookUpRight = Math.max(faceTgt.eyeLookUpRight, w * 0.45);
        faceTgt.mouthSmileLeft = Math.max(faceTgt.mouthSmileLeft, w * 0.76);
        faceTgt.mouthSmileRight = Math.max(faceTgt.mouthSmileRight, w * 0.76);
        faceTgt.browOuterUpLeft = Math.max(faceTgt.browOuterUpLeft, w * 0.45);
        faceTgt.browOuterUpRight = Math.max(faceTgt.browOuterUpRight, w * 0.45);
      } else if (st.reaction === 'vest') {
        const sweep = smoothPulse(rt, 0.0, 1.15);
        const proud = smoothPulse(rt, 0.9, 2.55);
        const slide = Math.sin(Math.min(1, rt / 1.0) * Math.PI);
        tgt.chestX = THREE.MathUtils.lerp(tgt.chestX, -0.08, Math.max(sweep, proud));
        tgt.spineY = THREE.MathUtils.lerp(tgt.spineY, Math.sin(rt * 4.2) * 0.24, proud);
        if (sweep > 0.05) {
          tgt.rArmX = THREE.MathUtils.lerp(tgt.rArmX, -0.62 + slide * 0.22, sweep);
          tgt.rArmZ = THREE.MathUtils.lerp(tgt.rArmZ, 0.55, sweep);
          tgt.rForeX = THREE.MathUtils.lerp(tgt.rForeX, -0.92, sweep);
          tgt.rForeY = THREE.MathUtils.lerp(tgt.rForeY, 0.65, sweep);
          tgt.lArmX = THREE.MathUtils.lerp(tgt.lArmX, -0.62 + slide * 0.22, sweep);
          tgt.lArmZ = THREE.MathUtils.lerp(tgt.lArmZ, -0.55, sweep);
          tgt.lForeX = THREE.MathUtils.lerp(tgt.lForeX, -0.92, sweep);
          tgt.lForeY = THREE.MathUtils.lerp(tgt.lForeY, -0.65, sweep);
        }
        faceTgt.mouthSmileLeft = Math.max(faceTgt.mouthSmileLeft, 0.8);
        faceTgt.mouthSmileRight = Math.max(faceTgt.mouthSmileRight, 0.8);
        faceTgt.cheekSquintLeft = Math.max(faceTgt.cheekSquintLeft, 0.42);
        faceTgt.cheekSquintRight = Math.max(faceTgt.cheekSquintRight, 0.42);
      } else if (st.reaction === 'boots') {
        const look = smoothPulse(rt, 0.0, 2.55);
        const rLift = smoothPulse(rt, 0.15, 1.25);
        const lLift = smoothPulse(rt, 1.3, 2.4);
        tgt.headX = THREE.MathUtils.lerp(tgt.headX, 0.38, look);
        tgt.neckX = THREE.MathUtils.lerp(tgt.neckX, 0.12, look);
        tgt.spineX = THREE.MathUtils.lerp(tgt.spineX, 0.08, look);
        tgt.hipsRotZ = THREE.MathUtils.lerp(tgt.hipsRotZ, 0.07 * rLift - 0.07 * lLift, 1);
        tgt.rUpLegX = -rLift * 0.58;
        tgt.rLegX = rLift * 0.72;
        tgt.rFootX = -rLift * 0.28 * Math.sin(rt * 8.5);
        tgt.lUpLegX = -lLift * 0.58;
        tgt.lLegX = lLift * 0.72;
        tgt.lFootX = -lLift * 0.28 * Math.sin(rt * 8.5);
        tgt.rArmZ = THREE.MathUtils.lerp(tgt.rArmZ, 0.22, look);
        tgt.lArmZ = THREE.MathUtils.lerp(tgt.lArmZ, -0.22, look);
        faceTgt.eyeLookDownLeft = Math.max(faceTgt.eyeLookDownLeft, look * 0.82);
        faceTgt.eyeLookDownRight = Math.max(faceTgt.eyeLookDownRight, look * 0.82);
        faceTgt.mouthSmileLeft = Math.max(faceTgt.mouthSmileLeft, look * 0.65);
        faceTgt.mouthSmileRight = Math.max(faceTgt.mouthSmileRight, look * 0.65);
      } else if (st.reaction === 'gloves') {
        const w = smoothPulse(rt, 0.0, 2.4);
        const clench = Math.sin(rt * 7.5) * 0.5 + 0.5;
        tgt.rArmX = THREE.MathUtils.lerp(tgt.rArmX, -0.78, w);
        tgt.rArmZ = THREE.MathUtils.lerp(tgt.rArmZ, 0.45, w);
        tgt.rForeX = THREE.MathUtils.lerp(tgt.rForeX, -0.82, w);
        tgt.rForeY = THREE.MathUtils.lerp(tgt.rForeY, 0.45, w);
        tgt.rHandY = THREE.MathUtils.lerp(tgt.rHandY, Math.sin(rt * 6.5) * 0.75, w);
        tgt.rFistCurl = THREE.MathUtils.lerp(tgt.rFistCurl, 0.2 + clench * 0.75, w);
        tgt.lArmX = THREE.MathUtils.lerp(tgt.lArmX, -0.78, w);
        tgt.lArmZ = THREE.MathUtils.lerp(tgt.lArmZ, -0.45, w);
        tgt.lForeX = THREE.MathUtils.lerp(tgt.lForeX, -0.82, w);
        tgt.lForeY = THREE.MathUtils.lerp(tgt.lForeY, -0.45, w);
        tgt.lHandY = THREE.MathUtils.lerp(tgt.lHandY, -Math.sin(rt * 6.5) * 0.75, w);
        tgt.lFistCurl = THREE.MathUtils.lerp(tgt.lFistCurl, 0.2 + clench * 0.75, w);
        tgt.headX = THREE.MathUtils.lerp(tgt.headX, 0.2, w);
        faceTgt.eyeLookDownLeft = Math.max(faceTgt.eyeLookDownLeft, w * 0.52);
        faceTgt.eyeLookDownRight = Math.max(faceTgt.eyeLookDownRight, w * 0.52);
        faceTgt.mouthSmileLeft = Math.max(faceTgt.mouthSmileLeft, w * 0.65);
        faceTgt.mouthSmileRight = Math.max(faceTgt.mouthSmileRight, w * 0.65);
      } else if (st.reaction === 'mask') {
        const w = smoothPulse(rt, 0.0, 2.3);
        tgt.rArmX = THREE.MathUtils.lerp(tgt.rArmX, -1.42, w);
        tgt.rArmY = THREE.MathUtils.lerp(tgt.rArmY, 0.35, w);
        tgt.rArmZ = THREE.MathUtils.lerp(tgt.rArmZ, 0.22, w);
        tgt.rForeX = THREE.MathUtils.lerp(tgt.rForeX, -1.18 + Math.sin(rt * 8) * 0.07, w);
        tgt.rForeY = THREE.MathUtils.lerp(tgt.rForeY, 0.45, w);
        tgt.lArmX = THREE.MathUtils.lerp(tgt.lArmX, -0.92, w);
        tgt.lArmZ = THREE.MathUtils.lerp(tgt.lArmZ, -0.42, w);
        tgt.lForeX = THREE.MathUtils.lerp(tgt.lForeX, -0.92, w);
        tgt.lForeY = THREE.MathUtils.lerp(tgt.lForeY, -0.42, w);
        tgt.headX = THREE.MathUtils.lerp(tgt.headX, Math.sin(rt * 6) * 0.08, w);
        faceTgt.eyeSquintLeft = Math.max(faceTgt.eyeSquintLeft, w * 0.35);
        faceTgt.eyeSquintRight = Math.max(faceTgt.eyeSquintRight, w * 0.35);
        faceTgt.browOuterUpLeft = Math.max(faceTgt.browOuterUpLeft, w * 0.32);
        faceTgt.browOuterUpRight = Math.max(faceTgt.browOuterUpRight, w * 0.32);
      } else if (st.reaction === 'full') {
        const hop = smoothPulse(rt, 0.05, 0.58);
        const cheer = smoothPulse(rt, 0.05, 1.1);
        tgt.rootY = hop * 0.09;
        tgt.rUpLegX = -hop * 0.14;
        tgt.lUpLegX = -hop * 0.14;
        tgt.rLegX = hop * 0.28;
        tgt.lLegX = hop * 0.28;
        if (cheer > 0.02) {
          tgt.rArmX = THREE.MathUtils.lerp(tgt.rArmX, -2.05, cheer);
          tgt.rArmZ = THREE.MathUtils.lerp(tgt.rArmZ, -0.35, cheer);
          tgt.rForeX = THREE.MathUtils.lerp(tgt.rForeX, -0.32, cheer);
          tgt.lArmX = THREE.MathUtils.lerp(tgt.lArmX, -2.05, cheer);
          tgt.lArmZ = THREE.MathUtils.lerp(tgt.lArmZ, 0.35, cheer);
          tgt.lForeX = THREE.MathUtils.lerp(tgt.lForeX, -0.32, cheer);
        }
        tgt.headX = Math.sin(rt * 6.5) * 0.08 * smoothPulse(rt, 0.55, 2.2);
        faceTgt.mouthSmileLeft = 0.96;
        faceTgt.mouthSmileRight = 0.96;
        faceTgt.cheekSquintLeft = 0.68;
        faceTgt.cheekSquintRight = 0.68;
        faceTgt.jawOpen = 0.22 * cheer + 0.12 * (1 - cheer);
        faceTgt.browOuterUpLeft = 0.48;
        faceTgt.browOuterUpRight = 0.48;
      } else if (st.reaction === 'bare') {
        const w = smoothPulse(rt, 0.0, 1.5);
        tgt.rArmX = THREE.MathUtils.lerp(tgt.rArmX, -0.32, w);
        tgt.rArmZ = THREE.MathUtils.lerp(tgt.rArmZ, 0.12, w);
        tgt.rForeX = THREE.MathUtils.lerp(tgt.rForeX, -0.58, w);
        tgt.lArmX = THREE.MathUtils.lerp(tgt.lArmX, -0.32, w);
        tgt.lArmZ = THREE.MathUtils.lerp(tgt.lArmZ, -0.12, w);
        tgt.lForeX = THREE.MathUtils.lerp(tgt.lForeX, -0.58, w);
        tgt.headZ = THREE.MathUtils.lerp(tgt.headZ, -0.12, w);
        faceTgt.browInnerUp = Math.max(faceTgt.browInnerUp, w * 0.82);
        faceTgt.mouthFrownLeft = Math.max(faceTgt.mouthFrownLeft, w * 0.55);
        faceTgt.mouthFrownRight = Math.max(faceTgt.mouthFrownRight, w * 0.55);
      }

      st.nextBlink -= dt;
      if (st.nextBlink <= 0) {
        st.blinkTimer = 0.15;
        st.nextBlink = 2.4 + (Math.sin(tNow * 17.3) * 0.5 + 0.5) * 2.2;
      }
      if (st.blinkTimer > 0) {
        st.blinkTimer = Math.max(0, st.blinkTimer - dt);
        const blinkAmt = Math.sin((st.blinkTimer / 0.15) * Math.PI);
        faceTgt.eyeBlinkLeft = Math.max(faceTgt.eyeBlinkLeft, blinkAmt);
        faceTgt.eyeBlinkRight = Math.max(faceTgt.eyeBlinkRight, blinkAmt);
      }

      if (alive < 0.999) {
        (Object.keys(MANNEQUIN_STAND_POSE) as Array<keyof RigPose>).forEach((k) => {
          tgt[k] = THREE.MathUtils.lerp(MANNEQUIN_STAND_POSE[k], tgt[k], alive);
        });
        for (const fk of FACIAL_KEYS) faceTgt[fk] *= alive;
      }
    }

    // 5. DAMP & APPLY SKELETAL BONES
    const damp = Math.min(1, dt * 8.8);
    const p = st.pose;
    let poseDeltaMax = 0;
    (Object.keys(p) as Array<keyof RigPose>).forEach((k) => {
      const diff = tgt[k] - p[k];
      if (Math.abs(diff) > poseDeltaMax) poseDeltaMax = Math.abs(diff);
      p[k] += diff * damp;
    });

    if (avatarRootRef.current) avatarRootRef.current.position.y = 0.14 + p.rootY;

    const hips = rig.bones.get('Hips');
    if (hips) {
      hips.bone.position.y = rig.hipsBaseY + p.hipsY;
      applyAvatarDelta(hips, 0, p.hipsRotY, p.hipsRotZ);
    }
    applyAvatarDelta(rig.bones.get('Spine'), p.spineX, p.spineY, p.spineZ);
    applyAvatarDelta(rig.bones.get('Spine1'), p.spineX * 0.5, p.spineY * 0.5, p.spineZ * 0.4);
    applyAvatarDelta(rig.bones.get('Spine2'), p.chestX, p.chestY, 0);
    applyAvatarDelta(rig.bones.get('Neck'), p.neckX, p.headY * 0.35, p.headZ * 0.35);
    applyAvatarDelta(rig.bones.get('Head'), p.headX, p.headY * 0.65, p.headZ * 0.65);

    const hairLagX = -p.headX * 0.45 + Math.sin(tNow * 2.2) * 0.04 * alive;
    const hairLagZ = -p.headZ * 0.65 - p.headY * 0.35 + Math.sin(tNow * 1.7) * 0.05 * alive;
    applyAvatarDelta(rig.bones.get('PonytailRoot'), hairLagX * 0.5, 0, hairLagZ * 0.5);
    applyAvatarDelta(rig.bones.get('Ponytail1'), hairLagX * 0.7, 0, hairLagZ * 0.7);

    applyAvatarDelta(rig.bones.get('RightArm'), p.rArmX, p.rArmY, p.rArmZ);
    applyAvatarDelta(rig.bones.get('RightForeArm'), p.rForeX, p.rForeY, p.rForeZ);
    applyAvatarDelta(rig.bones.get('RightHand'), p.rHandX, p.rHandY, p.rHandZ);

    applyAvatarDelta(rig.bones.get('LeftArm'), p.lArmX, p.lArmY, p.lArmZ);
    applyAvatarDelta(rig.bones.get('LeftForeArm'), p.lForeX, p.lForeY, p.lForeZ);
    applyAvatarDelta(rig.bones.get('LeftHand'), p.lHandX, p.lHandY, p.lHandZ);

    // Real 5-finger curl on bare hands when alive
    for (const fname of FINGER_NAMES_R) {
      const fb = rig.bones.get(fname);
      if (fb) {
        _euler.set(0, 0, -p.rFistCurl * 1.05, 'XYZ');
        _qDeltaW.setFromEuler(_euler);
        fb.bone.quaternion.copy(fb.qRest).multiply(_qDeltaW);
      }
    }
    const rThumb1 = rig.bones.get('RightHandThumb1');
    if (rThumb1) {
      _euler.set(-p.rThumbUp * 0.45, 0, p.rThumbUp * 0.55, 'XYZ');
      _qDeltaW.setFromEuler(_euler);
      rThumb1.bone.quaternion.copy(rThumb1.qRest).multiply(_qDeltaW);
    }
    for (const fname of FINGER_NAMES_L) {
      const fb = rig.bones.get(fname);
      if (fb) {
        _euler.set(0, 0, p.lFistCurl * 0.9, 'XYZ');
        _qDeltaW.setFromEuler(_euler);
        fb.bone.quaternion.copy(fb.qRest).multiply(_qDeltaW);
      }
    }

    applyAvatarDelta(rig.bones.get('RightUpLeg'), p.rUpLegX, 0, p.rUpLegZ);
    applyAvatarDelta(rig.bones.get('RightLeg'), p.rLegX, 0, 0);
    applyAvatarDelta(rig.bones.get('RightFoot'), p.rFootX, 0, 0);

    applyAvatarDelta(rig.bones.get('LeftUpLeg'), p.lUpLegX, 0, p.lUpLegZ);
    applyAvatarDelta(rig.bones.get('LeftLeg'), p.lLegX, 0, 0);
    applyAvatarDelta(rig.bones.get('LeftFoot'), p.lFootX, 0, 0);

    // 6. APPLY PRUNED ARKIT FACIAL BLENDSHAPES WITH ZERO-SNAPPING (keeps inactive weights strictly 0.0!)
    const faceDamp = Math.min(1, dt * 14);
    let maxFace = 0;
    for (const fk of FACIAL_KEYS) {
      const fastBlink = fk === 'eyeBlinkLeft' || fk === 'eyeBlinkRight' ? Math.min(1, dt * 32) : faceDamp;
      let next = st.face[fk] + (faceTgt[fk] - st.face[fk]) * fastBlink;
      if (next < 0.008 && faceTgt[fk] === 0) next = 0;
      st.face[fk] = next;
      if (next > maxFace) maxFace = next;
    }

    if (rig.teethMesh) {
      rig.teethMesh.visible = alive > 0.25 && st.face.jawOpen > 0.025 && camDistSq < 18;
    }

    for (const sm of rig.morphMeshes) {
      if (!sm.visible) continue;
      const dict = sm.morphTargetDictionary!;
      const infl = sm.morphTargetInfluences!;
      for (const fk of FACIAL_KEYS) {
        const idx = dict[fk];
        if (idx !== undefined) infl[idx] = st.face[fk];
      }
    }

    // Enter zero-CPU static sleep once Display Mannequin finishes returning to rest pose
    if (!curOpen && alive === 0 && apdSettled && poseDeltaMax < 0.003 && maxFace === 0 && st.auraTime >= 0.95) {
      st.settledStatic = true;
    }

    // 7. LIVE PLINTH STATUS LED RIM
    if (ledMatRef.current) {
      const baseColor = equippedCount === 5 ? LED_GREEN : equippedCount === 0 ? LED_RED : LED_AMBER;
      ledMatRef.current.color.lerp(baseColor, Math.min(1, dt * 8));
      ledMatRef.current.emissive.lerp(baseColor, Math.min(1, dt * 8));
      const pulse = hovered || curOpen ? 1.85 + 0.65 * Math.sin(tNow * 4.2) : 1.05;
      ledMatRef.current.emissiveIntensity = pulse;
    }
  });

  const headBone = rig.bones.get('Head');
  const spine2Bone = rig.bones.get('Spine2');
  const rFootBone = rig.bones.get('RightFoot');
  const lFootBone = rig.bones.get('LeftFoot');
  const rHandBone = rig.bones.get('RightHand');
  const lHandBone = rig.bones.get('LeftHand');

  return (
    <group ref={avatarRootRef} position={[0, 0.14, 0]} rotation={[0, Math.PI, 0]} scale={1.053}>
      <primitive object={rig.scene} />

      {/* BONE-MOUNTED APD #1 & #4: MERGED HARD HAT + CURVED MASK & SAFETY GLASSES */}
      {headBone &&
        createPortal(
          <group quaternion={headBone.qBoneWInv}>
            <group ref={helmetRef} position={[0, 0.115, 0.028]} rotation={[0, Math.PI, 0]} scale={[0.88, 0.9, 0.92]}>
              <mesh geometry={apdGeos.helmetYellow} material={apdMats.helmet} />
              <mesh geometry={rawApdGeos.helmetChinStrap} material={MATS.darkSteel} />
              <mesh position={[0, 0.068, -0.155]} rotation={[0.36, Math.PI, 0]}>
                <planeGeometry args={[0.062, 0.042]} />
                <meshStandardMaterial map={tex.helmetBadge} roughness={0.26} />
              </mesh>
            </group>

            <group ref={maskRef} position={[0, -0.018, 0.032]} rotation={[0, Math.PI, 0]} scale={[0.92, 0.92, 0.94]}>
              <mesh geometry={rawApdGeos.maskBody} material={apdMats.maskGreen} />
              <mesh geometry={apdGeos.maskEarLoops} material={MATS.panelWhite} />
              <mesh geometry={rawApdGeos.glassesLens} material={apdMats.glassesLens} />
              <mesh geometry={rawApdGeos.glassesFrame} material={MATS.darkSteel} />
            </group>
          </group>,
          headBone.bone
        )}

      {/* BONE-MOUNTED APD #2: MERGED TAILORED HI-VIS SAFETY VEST (fitted cleanly over Saga Hikari uniform) */}
      {spine2Bone &&
        createPortal(
          <group quaternion={spine2Bone.qBoneWInv}>
            <group ref={vestRef} position={[0, -0.303, 0.065]} rotation={[0, Math.PI, 0]} scale={[0.91, 0.89, 1.02]}>
              <mesh geometry={apdGeos.vestLime} material={apdMats.hiVisVest} receiveShadow />
              <mesh geometry={apdGeos.vestOrange} material={apdMats.vestAccentRed} />
              <mesh geometry={apdGeos.vestSilver} material={apdMats.vestReflective} />
              <mesh position={[0, 0.2, -0.16]} material={MATS.darkSteel}>
                <boxGeometry args={[0.016, 0.36, 0.012]} />
              </mesh>
              <mesh position={[-0.105, 0.35, -0.165]} rotation={[-0.08, 0, 0]} material={MATS.panelWhite}>
                <boxGeometry args={[0.078, 0.056, 0.01]} />
              </mesh>
            </group>
          </group>,
          spine2Bone.bone
        )}

      {/* BONE-MOUNTED APD #3: MERGED STEEL-TOE SAFETY BOOTS */}
      {rFootBone &&
        createPortal(
          <group quaternion={rFootBone.qBoneWInv}>
            <group ref={rBootRef} position={[0, 0.032, 0.045]} rotation={[0, Math.PI, 0]} scale={[0.92, 0.92, 0.95]}>
              <mesh geometry={rawApdGeos.bootSole} material={MATS.darkSteel} />
              <mesh geometry={apdGeos.bootYellow} material={apdMats.bootSoleYellow} />
              <mesh geometry={apdGeos.bootLeather} material={apdMats.bootLeather} />
              <mesh geometry={rawApdGeos.bootToeCap} material={apdMats.steelToeCap} />
            </group>
          </group>,
          rFootBone.bone
        )}
      {lFootBone &&
        createPortal(
          <group quaternion={lFootBone.qBoneWInv}>
            <group ref={lBootRef} position={[0, 0.032, 0.045]} rotation={[0, Math.PI, 0]} scale={[0.92, 0.92, 0.95]}>
              <mesh geometry={rawApdGeos.bootSole} material={MATS.darkSteel} />
              <mesh geometry={apdGeos.bootYellow} material={apdMats.bootSoleYellow} />
              <mesh geometry={apdGeos.bootLeather} material={apdMats.bootLeather} />
              <mesh geometry={rawApdGeos.bootToeCap} material={apdMats.steelToeCap} />
            </group>
          </group>,
          lFootBone.bone
        )}

      {/* BONE-MOUNTED APD #5: LIGHTWEIGHT MERGED SAFETY WORK GLOVES (2 portals instead of 32!) */}
      {rHandBone &&
        createPortal(
          <group ref={rGloveRef}>
            <mesh geometry={apdGeos.gloveDark} material={apdMats.gloveBody} />
            <mesh geometry={apdGeos.gloveCuff} material={MATS.safetyYellow} />
          </group>,
          rHandBone.bone
        )}
      {lHandBone &&
        createPortal(
          <group ref={lGloveRef} scale={[-1, 1, 1]}>
            <mesh geometry={apdGeos.gloveDark} material={apdMats.gloveBody} />
            <mesh geometry={apdGeos.gloveCuff} material={MATS.safetyYellow} />
          </group>,
          lHandBone.bone
        )}
    </group>
  );
});

/**
 * Interactive Safety APD Mannequin Stand (zero-overhead plinth + soft baked contact shadow +
 * isolated Suspense boundary wrapping the lightweight optimized 2.01 MB realistic human GLB).
 */
export const TrainingSafetyMannequin = memo(function TrainingSafetyMannequin() {
  const openSafetyMannequin = usePlantStore((s) => s.openSafetyMannequin);

  const [hovered, setHovered] = useState(false);
  const ledMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const auraRingRef = useRef<THREE.Mesh>(null);
  const auraMatRef = useRef<THREE.MeshStandardMaterial>(null);

  useEffect(
    () => () => {
      document.body.style.cursor = 'auto';
    },
    []
  );

  const tex = useMemo(
    () => ({
      plinthSign: getTcSmallLabelTexture('MANEKIN SIMULASI APD', 'KLIK UNTUK HIDUPKAN', '#0f172a', '#f8fafc', '#facc15'),
      plinthHazard: getHazardStripeTexture(2),
    }),
    []
  );

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    openSafetyMannequin();
  };

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHovered(true);
    document.body.style.cursor = 'pointer';
  };

  const handlePointerOut = () => {
    setHovered(false);
    document.body.style.cursor = 'auto';
  };

  return (
    <group
      name="safety-apd-mannequin"
      position={[3.55, 0, -0.76]}
      rotation={[0, -0.28, 0]}
      onClick={handleClick}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
    >
      {/* Display Plinth with Hazard Stripe, Live K3 Status LED Rim & Soft Baked Contact Shadow */}
      <mesh position={[0, 0.065, 0]} material={MATS.darkSteel} receiveShadow>
        <boxGeometry args={[0.7, 0.13, 0.64]} />
      </mesh>
      <mesh position={[0, 0.025, 0]}>
        <boxGeometry args={[0.76, 0.032, 0.7]} />
        <meshStandardMaterial map={tex.plinthHazard} roughness={0.42} />
      </mesh>
      <mesh position={[0, 0.134, 0]}>
        <boxGeometry args={[0.715, 0.016, 0.655]} />
        <meshStandardMaterial
          ref={ledMatRef}
          color="#22c55e"
          emissive="#22c55e"
          emissiveIntensity={1.2}
          roughness={0.22}
          toneMapped={false}
        />
      </mesh>
      {/* Zero-cost soft foot contact shadow sitting flush on top of plinth */}
      <mesh position={[0, 0.143, -0.02]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.27, 20]} />
        <meshBasicMaterial color="#0b1120" transparent opacity={0.42} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.078, -0.323]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[0.46, 0.088]} />
        <meshStandardMaterial map={tex.plinthSign} roughness={0.32} />
      </mesh>

      {/* Awakening / Celebration Glowing Aura Ring */}
      <mesh ref={auraRingRef} position={[0, 0.18, 0]} rotation={[Math.PI / 2, 0, 0]} visible={false}>
        <torusGeometry args={[0.38, 0.014, 10, 28]} />
        <meshStandardMaterial
          ref={auraMatRef}
          color="#f59e0b"
          emissive="#f59e0b"
          emissiveIntensity={2.6}
          transparent
          opacity={0}
          toneMapped={false}
          depthWrite={false}
        />
      </mesh>

      <Suspense fallback={null}>
        <RealisticHumanActor
          hovered={hovered}
          ledMatRef={ledMatRef}
          auraRingRef={auraRingRef}
          auraMatRef={auraMatRef}
        />
      </Suspense>
    </group>
  );
});
