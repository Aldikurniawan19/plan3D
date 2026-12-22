import { Suspense, memo, useEffect, useMemo, useRef, useState } from 'react';
import { ThreeEvent, createPortal, useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { usePlantStore } from '../../../store/usePlantStore';
import { getHumanCharacterGeos } from '../../../three/characterGeo';
import { MATS } from '../../../three/materials';
import { getHazardStripeTexture, getTcSmallLabelTexture } from '../../../three/textures';

const MODEL_URL = `${import.meta.env.BASE_URL}models/safety-human.glb`;

const LED_GREEN = new THREE.Color(0x22c55e);
const LED_AMBER = new THREE.Color(0xf59e0b);
const LED_RED = new THREE.Color(0xef4444);

const SKIN_MANNEQUIN_TINT = new THREE.Color(0xd5cec6);
const SKIN_LIVING_TINT = new THREE.Color(0xffffff);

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

const ALL_FINGER_SPECS: ReadonlyArray<{ name: string; side: 'L' | 'R'; len: number; rad: number }> = [
  // Right hand fingers + thumb
  { name: 'RightHandThumb1', side: 'R', len: 0.032, rad: 0.0115 },
  { name: 'RightHandThumb2', side: 'R', len: 0.026, rad: 0.0102 },
  { name: 'RightHandThumb3', side: 'R', len: 0.02, rad: 0.0092 },
  { name: 'RightHandIndex1', side: 'R', len: 0.034, rad: 0.0105 },
  { name: 'RightHandIndex2', side: 'R', len: 0.024, rad: 0.0094 },
  { name: 'RightHandIndex3', side: 'R', len: 0.018, rad: 0.0085 },
  { name: 'RightHandMiddle1', side: 'R', len: 0.038, rad: 0.0106 },
  { name: 'RightHandMiddle2', side: 'R', len: 0.026, rad: 0.0095 },
  { name: 'RightHandMiddle3', side: 'R', len: 0.02, rad: 0.0085 },
  { name: 'RightHandRing1', side: 'R', len: 0.034, rad: 0.01 },
  { name: 'RightHandRing2', side: 'R', len: 0.024, rad: 0.009 },
  { name: 'RightHandRing3', side: 'R', len: 0.018, rad: 0.0082 },
  { name: 'RightHandPinky1', side: 'R', len: 0.028, rad: 0.0092 },
  { name: 'RightHandPinky2', side: 'R', len: 0.02, rad: 0.0084 },
  { name: 'RightHandPinky3', side: 'R', len: 0.016, rad: 0.0076 },
  // Left hand fingers + thumb
  { name: 'LeftHandThumb1', side: 'L', len: 0.032, rad: 0.0115 },
  { name: 'LeftHandThumb2', side: 'L', len: 0.026, rad: 0.0102 },
  { name: 'LeftHandThumb3', side: 'L', len: 0.02, rad: 0.0092 },
  { name: 'LeftHandIndex1', side: 'L', len: 0.034, rad: 0.0105 },
  { name: 'LeftHandIndex2', side: 'L', len: 0.024, rad: 0.0094 },
  { name: 'LeftHandIndex3', side: 'L', len: 0.018, rad: 0.0085 },
  { name: 'LeftHandMiddle1', side: 'L', len: 0.038, rad: 0.0106 },
  { name: 'LeftHandMiddle2', side: 'L', len: 0.026, rad: 0.0095 },
  { name: 'LeftHandMiddle3', side: 'L', len: 0.02, rad: 0.0085 },
  { name: 'LeftHandRing1', side: 'L', len: 0.034, rad: 0.01 },
  { name: 'LeftHandRing2', side: 'L', len: 0.024, rad: 0.009 },
  { name: 'LeftHandRing3', side: 'L', len: 0.018, rad: 0.0082 },
  { name: 'LeftHandPinky1', side: 'L', len: 0.028, rad: 0.0092 },
  { name: 'LeftHandPinky2', side: 'L', len: 0.02, rad: 0.0084 },
  { name: 'LeftHandPinky3', side: 'L', len: 0.016, rad: 0.0076 },
];

// Reusable math scratch objects (zero per-frame allocations)
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _qDeltaW = new THREE.Quaternion();
const _qLocalDelta = new THREE.Quaternion();

function applyAvatarDelta(info: BoneRestInfo | undefined, rx: number, ry: number, rz: number) {
  if (!info) return;
  _euler.set(rx, ry, rz, 'YXZ');
  _qDeltaW.setFromEuler(_euler);
  // Convert clean avatar-space delta (+X=Left, +Y=Up, +Z=Front) into bone's parent frame:
  // q_local = (qParentW^-1 * qDeltaW * qParentW) * qRest
  _qLocalDelta.copy(info.qParentWInv).multiply(_qDeltaW).multiply(info.qParentW);
  info.bone.quaternion.copy(_qLocalDelta).multiply(info.qRest);
}

function smoothPulse(t: number, tStart: number, tEnd: number): number {
  if (t <= tStart || t >= tEnd) return 0;
  const u = (t - tStart) / (tEnd - tStart);
  return Math.sin(u * Math.PI);
}

// Avatar-space joint pose angles (GLB space: +X=Left, +Y=Up, +Z=Front)
// NOTE: Negative X swings hanging limbs FORWARD (+Z) and bends elbows UP; Positive X tilts head DOWN / bends knees BACK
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
  // Arms (rest pose is ~42° A-pose; Rz > 0 relaxes RightArm down, Rz < 0 relaxes LeftArm down)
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
  // Legs
  rUpLegX: number;
  rUpLegZ: number;
  rLegX: number;
  rFootX: number;
  lUpLegX: number;
  lUpLegZ: number;
  lLegX: number;
  lFootX: number;
}

// Natural relaxed standing mannequin pose (arms gently down beside body instead of wide A-pose)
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

const FACIAL_KEYS = [
  'eyeBlinkLeft',
  'eyeBlinkRight',
  'eyeSquintLeft',
  'eyeSquintRight',
  'eyeWideLeft',
  'eyeWideRight',
  'eyeLookDownLeft',
  'eyeLookDownRight',
  'eyeLookUpLeft',
  'eyeLookUpRight',
  'eyeLookInLeft',
  'eyeLookInRight',
  'eyeLookOutLeft',
  'eyeLookOutRight',
  'browInnerUp',
  'browOuterUpLeft',
  'browOuterUpRight',
  'browDownLeft',
  'browDownRight',
  'mouthSmileLeft',
  'mouthSmileRight',
  'mouthFrownLeft',
  'mouthFrownRight',
  'mouthDimpleLeft',
  'mouthDimpleRight',
  'mouthPressLeft',
  'mouthPressRight',
  'mouthShrugLower',
  'cheekSquintLeft',
  'cheekSquintRight',
  'jawOpen',
] as const;

type FacialKey = (typeof FACIAL_KEYS)[number];

/**
 * Realistic CC0 Rigged Human Character (MakeHuman/MPFB2 + Mixamo Humanoid Skeleton + 66 ARKit Facial Blendshapes)
 * - Seamlessly morphs from static satin Display Mannequin (APD Lengkap) to Living Animated Human on click
 * - Real facial expressions synced across skin, eyes, 3D eyebrows, 3D eyelashes, teeth & tongue
 * - Bone-mounted 3D APD items (Hard Hat, Tailored Hi-Vis Vest, Steel-Toe Safety Boots, Articulated 5-Finger
 *   Work Gloves, Curved Mask & Wrap-Around Safety Glasses) that move 100% locked to the real skeleton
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
  const gltf = useGLTF(MODEL_URL, false, true);
  const apdGeos = useMemo(() => getHumanCharacterGeos(), []);

  const avatarRootRef = useRef<THREE.Group>(null);
  const helmetRef = useRef<THREE.Group>(null);
  const vestRef = useRef<THREE.Group>(null);
  const rBootRef = useRef<THREE.Group>(null);
  const lBootRef = useRef<THREE.Group>(null);
  const rGloveRef = useRef<THREE.Group>(null);
  const lGloveRef = useRef<THREE.Group>(null);
  const maskRef = useRef<THREE.Group>(null);
  const gloveFingerRefs = useRef<Array<THREE.Mesh | null>>([]);

  // Clone GLB cleanly via SkeletonUtils so every mount has pristine bind pose & isolated materials
  const rig = useMemo(() => {
    const scene = SkeletonUtils.clone(gltf.scene);
    scene.updateMatrixWorld(true);

    const bones = new Map<string, BoneRestInfo>();
    const morphMeshes: THREE.SkinnedMesh[] = [];
    let bodyMat: THREE.MeshStandardMaterial | null = null;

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
        sm.castShadow = true;
        sm.receiveShadow = true;
        sm.frustumCulled = false; // Prevent accidental culling during limb gestures

        // Clone material so room remounts/morphs never mutate cached GLTF materials
        if (Array.isArray(sm.material)) {
          sm.material = sm.material.map((m) => m.clone());
        } else if (sm.material) {
          sm.material = sm.material.clone();
        }
        const mat = sm.material as THREE.MeshStandardMaterial;

        if (mat.name === 'Human.body') {
          bodyMat = mat;
          mat.roughness = 0.52;
          mat.metalness = 0.02;
        } else if (mat.name === 'Human.high-poly') {
          // Glossy wet-cornea reflection on realistic brown eyes
          mat.roughness = 0.06;
          mat.metalness = 0.05;
        } else if (mat.name === 'Human.female_casualsuit01') {
          mat.roughness = 0.72;
          mat.metalness = 0.02;
        } else if (mat.name === 'Human.ponytail01') {
          mat.roughness = 0.45;
          mat.alphaTest = 0.35;
          mat.side = THREE.DoubleSide;
        }

        if (sm.morphTargetDictionary && sm.morphTargetInfluences) {
          morphMeshes.push(sm);
        }
      }
    });

    const hipsBaseY = bones.get('Hips')?.bone.position.y ?? 0.971;
    return {
      scene,
      bones,
      morphMeshes,
      bodyMat: bodyMat as THREE.MeshStandardMaterial | null,
      hipsBaseY,
    };
  }, [gltf.scene]);

  // Dispose cloned materials cleanly on unmount
  useEffect(() => {
    return () => {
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
      hiVisVest: new THREE.MeshPhysicalMaterial({
        color: 0xd9f99d,
        emissive: new THREE.Color(0x84cc16),
        emissiveIntensity: 0.38,
        roughness: 0.36,
        clearcoat: 0.2,
      }),
      vestAccentRed: new THREE.MeshStandardMaterial({
        color: 0xf97316,
        roughness: 0.38,
      }),
      vestReflective: new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        emissive: new THREE.Color(0x94a3b8),
        emissiveIntensity: 0.32,
        metalness: 0.68,
        roughness: 0.18,
      }),
      helmet: new THREE.MeshPhysicalMaterial({
        color: 0xfacc15,
        roughness: 0.18,
        metalness: 0.04,
        clearcoat: 0.92,
        clearcoatRoughness: 0.12,
      }),
      bootLeather: new THREE.MeshPhysicalMaterial({
        color: 0x1a1e24,
        roughness: 0.44,
        metalness: 0.12,
        clearcoat: 0.28,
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
      glassesLens: new THREE.MeshPhysicalMaterial({
        color: 0xe0f2fe,
        roughness: 0.06,
        metalness: 0.06,
        clearcoat: 1.0,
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

  useFrame(({ clock }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const tNow = clock.getElapsedTime();
    const store = usePlantStore.getState();
    const curOpen = store.safetyMannequinOpen;
    const curApd = store.safetyApd;
    const st = animRef.current;

    // 1. DETECT MODE TRANSITIONS & SPECIFIC APD REACTIONS
    if (curOpen && !st.wasOpen) {
      st.reaction = 'awaken';
      st.reactionTime = 0;
      st.auraTime = 0;
    } else if (!curOpen && st.wasOpen) {
      st.reaction = 'none';
      st.reactionTime = 0;
    }
    st.wasOpen = curOpen;

    const equippedCount =
      (curApd.helmet ? 1 : 0) +
      (curApd.vest ? 1 : 0) +
      (curApd.boots ? 1 : 0) +
      (curApd.gloves ? 1 : 0) +
      (curApd.mask ? 1 : 0);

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
    st.aliveMix += (aliveTarget - st.aliveMix) * Math.min(1, dt * 4.5);
    if (Math.abs(aliveTarget - st.aliveMix) < 0.002) st.aliveMix = aliveTarget;
    const alive = st.aliveMix;

    if (rig.bodyMat) {
      rig.bodyMat.color.lerpColors(SKIN_MANNEQUIN_TINT, SKIN_LIVING_TINT, alive);
      rig.bodyMat.roughness = THREE.MathUtils.lerp(0.28, 0.56, alive);
      rig.bodyMat.metalness = THREE.MathUtils.lerp(0.08, 0.01, alive);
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
    const stepApd = (k: keyof typeof sc, on: boolean) => {
      const tgt = on ? 1 : 0;
      sc[k] += (tgt - sc[k]) * apdSpd;
      if (Math.abs(tgt - sc[k]) < 0.004) sc[k] = tgt;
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
    setScaleVis(vestRef, vVest, 0.85, 0.88, 0.95);
    setScaleVis(rBootRef, vBoots, 0.92, 0.92, 0.95);
    setScaleVis(lBootRef, vBoots, 0.92, 0.92, 0.95);
    setScaleVis(rGloveRef, vGloves, 1, 1, 1);
    setScaleVis(lGloveRef, vGloves, 1, 1, 1);
    setScaleVis(maskRef, vMask, 0.92, 0.92, 0.94);

    const showGloveFingers = vGloves > 0.04;
    for (const fm of gloveFingerRefs.current) {
      if (fm) fm.visible = showGloveFingers;
    }

    // 4. REALISTIC SKELETAL POSE + 66-BLENDSHAPE ARKIT FACIAL EXPRESSION TARGETS
    const tgt: RigPose = { ...MANNEQUIN_STAND_POSE };
    const faceTgt = Object.fromEntries(FACIAL_KEYS.map((k) => [k, 0])) as Record<FacialKey, number>;

    if (alive > 0.01) {
      const breathe = Math.sin(tNow * 2.05);
      const sway = Math.sin(tNow * 0.95);

      // Subtle living breathing, gentle organic torso weight shift & natural eye saccade glance
      tgt.hipsY = breathe * 0.006;
      tgt.hipsRotZ = sway * 0.016;
      tgt.spineX = -breathe * 0.018;
      tgt.spineZ = -sway * 0.012;
      tgt.chestX = -breathe * 0.022;
      tgt.headY = Math.sin(tNow * 0.65) * 0.075;
      tgt.headX = breathe * 0.018;
      tgt.headZ = Math.sin(tNow * 0.55) * 0.032;

      // Subtle organic eye glance micro-saccades
      const eyeSweep = Math.sin(tNow * 0.85) * 0.16;
      if (eyeSweep > 0) {
        faceTgt.eyeLookOutLeft = eyeSweep;
        faceTgt.eyeLookInRight = eyeSweep;
      } else {
        faceTgt.eyeLookInLeft = -eyeSweep;
        faceTgt.eyeLookOutRight = -eyeSweep;
      }

      // ONGOING LIVING IDLE STANCE + REALISTIC FACIAL EXPRESSION PER EQUIPPED APD STATE
      if (equippedCount === 0) {
        // Tanpa APD: Worried/hesitant human expression (furrowed inner brows, slight frown, glancing down)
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
        faceTgt.browInnerUp = 0.62;
        faceTgt.browDownLeft = 0.16;
        faceTgt.browDownRight = 0.16;
        faceTgt.mouthFrownLeft = 0.4;
        faceTgt.mouthFrownRight = 0.4;
        faceTgt.mouthPressLeft = 0.22;
        faceTgt.mouthPressRight = 0.22;
        faceTgt.mouthShrugLower = 0.18;
        faceTgt.eyeWideLeft = 0.14;
        faceTgt.eyeWideRight = 0.14;
        faceTgt.eyeLookDownLeft = 0.22;
        faceTgt.eyeLookDownRight = 0.22;
      } else if (equippedCount === 5) {
        // APD Lengkap: Proud Zero-Accident Hero Pose — Warm beaming human smile + Real 5-finger Thumbs-Up!
        tgt.chestX = -0.04 - breathe * 0.015;
        tgt.hipsRotY = 0.08;
        tgt.headY = -0.06 + Math.sin(tNow * 0.85) * 0.05;
        tgt.headX = -0.03 + Math.sin(tNow * 1.5) * 0.025;
        // Right arm raised cleanly in confident Thumbs-Up salute
        tgt.rArmX = -0.78 - Math.sin(tNow * 2.0) * 0.035;
        tgt.rArmY = 0.22;
        tgt.rArmZ = 0.38;
        tgt.rForeX = -0.78;
        tgt.rForeY = 0.45;
        tgt.rHandY = 0.55;
        tgt.rFistCurl = 1.0;
        tgt.rThumbUp = 1.0;
        // Left hand resting proudly on hip
        tgt.lArmX = 0.06;
        tgt.lArmY = -0.45;
        tgt.lArmZ = -0.12;
        tgt.lForeX = -0.62;
        tgt.lForeY = -0.82;
        tgt.lFistCurl = 0.35;
        // Genuine warm smiling face with cheek squint & natural hint of teeth!
        faceTgt.mouthSmileLeft = 0.86;
        faceTgt.mouthSmileRight = 0.86;
        faceTgt.cheekSquintLeft = 0.56;
        faceTgt.cheekSquintRight = 0.56;
        faceTgt.eyeSquintLeft = 0.36;
        faceTgt.eyeSquintRight = 0.36;
        faceTgt.mouthDimpleLeft = 0.34;
        faceTgt.mouthDimpleRight = 0.34;
        faceTgt.browOuterUpLeft = 0.28;
        faceTgt.browOuterUpRight = 0.28;
        faceTgt.jawOpen = 0.13;
      } else if (curApd.vest && !curApd.helmet && !curApd.boots) {
        // Vest Saja: Proud hands-on-hips inspector stance + confident smile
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
        // Topi / Helm Saja: Confident slight chin lift, left hand on hip, approving smile
        tgt.headX = -0.05 + Math.sin(tNow * 1.2) * 0.035;
        tgt.headZ = 0.05 + Math.sin(tNow * 0.8) * 0.03;
        tgt.lArmX = 0.06;
        tgt.lArmY = -0.45;
        tgt.lArmZ = -0.14;
        tgt.lForeX = -0.6;
        tgt.lForeY = -0.8;
        faceTgt.mouthSmileLeft = 0.6;
        faceTgt.mouthSmileRight = 0.6;
        faceTgt.mouthDimpleLeft = 0.26;
        faceTgt.mouthDimpleRight = 0.26;
        faceTgt.cheekSquintLeft = 0.28;
        faceTgt.cheekSquintRight = 0.28;
        faceTgt.browOuterUpLeft = 0.34;
        faceTgt.browOuterUpRight = 0.34;
      } else if (curApd.boots && !curApd.helmet && !curApd.vest) {
        // Sepatu Saja: Sturdy athletic stance glancing happily downward at boots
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
        // Mixed partial APD combination: attentive friendly smile
        tgt.chestX = -0.02 - breathe * 0.018;
        faceTgt.mouthSmileLeft = 0.52;
        faceTgt.mouthSmileRight = 0.52;
        faceTgt.cheekSquintLeft = 0.22;
        faceTgt.cheekSquintRight = 0.22;
      }

      // TRIGGERED EXPRESSIVE CHOREOGRAPHY WHEN AN ITEM IS NEWLY EQUIPPED
      const rt = st.reactionTime;
      if (st.reaction === 'awaken') {
        // Warm friendly greeting wave as mannequin transforms into living human!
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
        // Right hand reaches smoothly up to touch & tap the yellow hard hat brim twice + confident nod & eye glance up!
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
        // Both hands smooth proudly down front reflective vest straps then settle on hips with side twist!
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
        // Looks down with both head & real eyeballs, lifts Right steel-toe boot to inspect, then Left steel-toe boot!
        const look = smoothPulse(rt, 0.0, 2.55);
        const rLift = smoothPulse(rt, 0.15, 1.25);
        const lLift = smoothPulse(rt, 1.3, 2.4);
        tgt.headX = THREE.MathUtils.lerp(tgt.headX, 0.38, look);
        tgt.neckX = THREE.MathUtils.lerp(tgt.neckX, 0.12, look);
        tgt.spineX = THREE.MathUtils.lerp(tgt.spineX, 0.08, look);
        tgt.hipsRotZ = THREE.MathUtils.lerp(tgt.hipsRotZ, 0.07 * rLift - 0.07 * lLift, 1);
        // Right leg lift & ankle tilt to inspect steel-toe cap
        tgt.rUpLegX = -rLift * 0.58;
        tgt.rLegX = rLift * 0.72;
        tgt.rFootX = -rLift * 0.28 * Math.sin(rt * 8.5);
        // Left leg lift & ankle tilt
        tgt.lUpLegX = -lLift * 0.58;
        tgt.lLegX = lLift * 0.72;
        tgt.lFootX = -lLift * 0.28 * Math.sin(rt * 8.5);
        // Balance arms out softly
        tgt.rArmZ = THREE.MathUtils.lerp(tgt.rArmZ, 0.22, look);
        tgt.lArmZ = THREE.MathUtils.lerp(tgt.lArmZ, -0.22, look);
        faceTgt.eyeLookDownLeft = Math.max(faceTgt.eyeLookDownLeft, look * 0.82);
        faceTgt.eyeLookDownRight = Math.max(faceTgt.eyeLookDownRight, look * 0.82);
        faceTgt.mouthSmileLeft = Math.max(faceTgt.mouthSmileLeft, look * 0.65);
        faceTgt.mouthSmileRight = Math.max(faceTgt.mouthSmileRight, look * 0.65);
      } else if (st.reaction === 'gloves') {
        // Raises both gloved hands in front of chest, rotates wrists & clenches fingers testing grip!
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
        // Right hand smartly adjusts safety glasses temple & left hand checks mask seal + approving nod!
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
        // Joyful hop + double victory raise -> settles into Hero Safety Thumbs-Up!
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
        // Playful expressive shrug + concerned brow when stripped bare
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

      // Natural autonomous eyelid blinking (both eyes blink realistically every 2.4–4.6 s!)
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

      // Blend smoothly with Display Mannequin pose/face via aliveMix
      if (alive < 0.999) {
        (Object.keys(MANNEQUIN_STAND_POSE) as Array<keyof RigPose>).forEach((k) => {
          tgt[k] = THREE.MathUtils.lerp(MANNEQUIN_STAND_POSE[k], tgt[k], alive);
        });
        for (const fk of FACIAL_KEYS) faceTgt[fk] *= alive;
      }
    }

    // 5. DAMP & APPLY ALL SKELETAL BONES
    const damp = Math.min(1, dt * 8.8);
    const p = st.pose;
    (Object.keys(p) as Array<keyof RigPose>).forEach((k) => {
      p[k] += (tgt[k] - p[k]) * damp;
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

    // Subtle realistic ponytail secondary physics sway!
    const hairLagX = -p.headX * 0.45 + Math.sin(tNow * 2.2) * 0.04 * alive;
    const hairLagZ = -p.headZ * 0.65 - p.headY * 0.35 + Math.sin(tNow * 1.7) * 0.05 * alive;
    applyAvatarDelta(rig.bones.get('PonytailRoot'), hairLagX * 0.5, 0, hairLagZ * 0.5);
    applyAvatarDelta(rig.bones.get('Ponytail1'), hairLagX * 0.7, 0, hairLagZ * 0.7);
    applyAvatarDelta(rig.bones.get('Ponytail2'), hairLagX * 0.85, 0, hairLagZ * 0.85);

    // Arms & Forearms & Hands
    applyAvatarDelta(rig.bones.get('RightArm'), p.rArmX, p.rArmY, p.rArmZ);
    applyAvatarDelta(rig.bones.get('RightForeArm'), p.rForeX, p.rForeY, p.rForeZ);
    applyAvatarDelta(rig.bones.get('RightHand'), p.rHandX, p.rHandY, p.rHandZ);

    applyAvatarDelta(rig.bones.get('LeftArm'), p.lArmX, p.lArmY, p.lArmZ);
    applyAvatarDelta(rig.bones.get('LeftForeArm'), p.lForeX, p.lForeY, p.lForeZ);
    applyAvatarDelta(rig.bones.get('LeftHand'), p.lHandX, p.lHandY, p.lHandZ);

    // Real 5-finger curl (for fist clench & genuine Hero Thumbs-Up!)
    for (const fname of FINGER_NAMES_R) {
      const fb = rig.bones.get(fname);
      if (fb) {
        const curlAngle = p.rFistCurl * 1.05;
        _euler.set(0, 0, -curlAngle, 'XYZ');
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
        const curlAngle = p.lFistCurl * 0.9;
        _euler.set(0, 0, curlAngle, 'XYZ');
        _qDeltaW.setFromEuler(_euler);
        fb.bone.quaternion.copy(fb.qRest).multiply(_qDeltaW);
      }
    }

    // Legs & Ankles
    applyAvatarDelta(rig.bones.get('RightUpLeg'), p.rUpLegX, 0, p.rUpLegZ);
    applyAvatarDelta(rig.bones.get('RightLeg'), p.rLegX, 0, 0);
    applyAvatarDelta(rig.bones.get('RightFoot'), p.rFootX, 0, 0);

    applyAvatarDelta(rig.bones.get('LeftUpLeg'), p.lUpLegX, 0, p.lUpLegZ);
    applyAvatarDelta(rig.bones.get('LeftLeg'), p.lLegX, 0, 0);
    applyAvatarDelta(rig.bones.get('LeftFoot'), p.lFootX, 0, 0);

    // 6. APPLY 66 ARKIT FACIAL BLENDSHAPES ACROSS ALL 6 SYNCED FACE MESHES (Skin, Eyes, Brows, Lashes, Teeth, Tongue)
    const faceDamp = Math.min(1, dt * 14);
    for (const fk of FACIAL_KEYS) {
      const fastBlink = fk === 'eyeBlinkLeft' || fk === 'eyeBlinkRight' ? Math.min(1, dt * 32) : faceDamp;
      st.face[fk] += (faceTgt[fk] - st.face[fk]) * fastBlink;
    }
    for (const sm of rig.morphMeshes) {
      const dict = sm.morphTargetDictionary!;
      const infl = sm.morphTargetInfluences!;
      for (const fk of FACIAL_KEYS) {
        const idx = dict[fk];
        if (idx !== undefined) infl[idx] = st.face[fk];
      }
    }

    // 7. LIVE PLINTH STATUS LED RIM (Green = APD Lengkap, Amber = Parsial, Red = Tanpa APD)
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
    <group ref={avatarRootRef} position={[0, 0.14, 0]} rotation={[0, Math.PI, 0]} scale={1.04}>
      <primitive object={rig.scene} />

      {/* BONE-MOUNTED APD #1 & #4: HARD HAT + CURVED MASK & WRAP-AROUND SAFETY GLASSES (Locked to Head Bone!) */}
      {headBone &&
        createPortal(
          <group quaternion={headBone.qBoneWInv}>
            {/* Yellow Industrial Hard Hat */}
            <group ref={helmetRef} position={[0, 0.115, 0.028]} rotation={[0, Math.PI, 0]} scale={[0.88, 0.9, 0.92]}>
              <mesh geometry={apdGeos.helmetDome} material={apdMats.helmet} castShadow />
              <mesh geometry={apdGeos.helmetBrim} material={apdMats.helmet} castShadow />
              <mesh geometry={apdGeos.helmetVisor} material={apdMats.helmet} castShadow />
              <mesh geometry={apdGeos.helmetRidge} material={apdMats.helmet} castShadow />
              <mesh geometry={apdGeos.helmetChinStrap} material={MATS.darkSteel} />
              <mesh position={[0, 0.068, -0.155]} rotation={[0.36, Math.PI, 0]}>
                <planeGeometry args={[0.062, 0.042]} />
                <meshStandardMaterial map={tex.helmetBadge} roughness={0.26} />
              </mesh>
            </group>

            {/* Curved Emerald Face Mask & Clear Wrap-Around Safety Glasses */}
            <group ref={maskRef} position={[0, -0.018, 0.032]} rotation={[0, Math.PI, 0]} scale={[0.92, 0.92, 0.94]}>
              <mesh geometry={apdGeos.maskBody} material={apdMats.maskGreen} castShadow />
              <mesh position={[0, 0.088, -0.12]} material={MATS.panelWhite}>
                <capsuleGeometry args={[0.004, 0.038, 4, 8]} />
              </mesh>
              <mesh geometry={apdGeos.maskEarLoopL} material={MATS.panelWhite} />
              <mesh geometry={apdGeos.maskEarLoopR} material={MATS.panelWhite} />
              <mesh geometry={apdGeos.glassesLens} material={apdMats.glassesLens} />
              <mesh geometry={apdGeos.glassesFrame} material={MATS.darkSteel} />
            </group>
          </group>,
          headBone.bone
        )}

      {/* BONE-MOUNTED APD #2: TAILORED CONTOURED HI-VIS SAFETY VEST (Locked to Spine2 Chest Bone!) */}
      {spine2Bone &&
        createPortal(
          <group quaternion={spine2Bone.qBoneWInv}>
            <group ref={vestRef} position={[0, -0.303, 0.063]} rotation={[0, Math.PI, 0]} scale={[0.85, 0.88, 0.95]}>
              <mesh geometry={apdGeos.vestShell} material={apdMats.hiVisVest} castShadow />
              <mesh position={[0, 0.2, -0.16]} material={MATS.darkSteel}>
                <capsuleGeometry args={[0.008, 0.36, 6, 8]} />
              </mesh>
              <mesh position={[-0.105, 0.35, -0.165]} rotation={[-0.08, 0, 0]} material={MATS.panelWhite}>
                <boxGeometry args={[0.078, 0.056, 0.01]} />
              </mesh>
              <mesh position={[-0.105, 0.362, -0.171]} rotation={[-0.08, 0, 0]} material={MATS.accentRed}>
                <boxGeometry args={[0.068, 0.012, 0.004]} />
              </mesh>
              <mesh geometry={apdGeos.vestBandLower} material={apdMats.vestAccentRed} />
              <mesh geometry={apdGeos.vestBandLower} scale={[1.01, 0.48, 1.01]} position={[0, 0.044, 0]} material={apdMats.vestReflective} />
              <mesh geometry={apdGeos.vestBandUpper} material={apdMats.vestAccentRed} />
              <mesh geometry={apdGeos.vestBandUpper} scale={[1.01, 0.48, 1.01]} position={[0, 0.101, 0]} material={apdMats.vestReflective} />
              <mesh geometry={apdGeos.vestStrapLeft} material={apdMats.vestAccentRed} />
              <mesh geometry={apdGeos.vestStrapRight} material={apdMats.vestAccentRed} />
              <mesh geometry={apdGeos.vestStrapLeft} scale={[1.005, 1.005, 1.02]} material={apdMats.vestReflective} />
              <mesh geometry={apdGeos.vestStrapRight} scale={[1.005, 1.005, 1.02]} material={apdMats.vestReflective} />
            </group>
          </group>,
          spine2Bone.bone
        )}

      {/* BONE-MOUNTED APD #3: SCULPTED STEEL-TOE SAFETY BOOTS (Locked to RightFoot & LeftFoot Bones!) */}
      {rFootBone &&
        createPortal(
          <group quaternion={rFootBone.qBoneWInv}>
            <group ref={rBootRef} position={[0, 0.032, 0.045]} rotation={[0, Math.PI, 0]} scale={[0.92, 0.92, 0.95]}>
              <mesh geometry={apdGeos.bootSole} material={MATS.darkSteel} castShadow />
              <mesh geometry={apdGeos.bootMidsole} material={apdMats.bootSoleYellow} castShadow />
              <mesh geometry={apdGeos.bootUpper} material={apdMats.bootLeather} castShadow />
              <mesh geometry={apdGeos.bootToeCap} material={apdMats.steelToeCap} castShadow />
              <mesh position={[0, 0.025, 0.01]} material={apdMats.bootLeather} castShadow>
                <cylinderGeometry args={[0.06, 0.058, 0.095, 16]} />
              </mesh>
              <mesh position={[0, 0.072, 0.01]} material={apdMats.bootSoleYellow}>
                <cylinderGeometry args={[0.063, 0.062, 0.016, 16]} />
              </mesh>
            </group>
          </group>,
          rFootBone.bone
        )}
      {lFootBone &&
        createPortal(
          <group quaternion={lFootBone.qBoneWInv}>
            <group ref={lBootRef} position={[0, 0.032, 0.045]} rotation={[0, Math.PI, 0]} scale={[0.92, 0.92, 0.95]}>
              <mesh geometry={apdGeos.bootSole} material={MATS.darkSteel} castShadow />
              <mesh geometry={apdGeos.bootMidsole} material={apdMats.bootSoleYellow} castShadow />
              <mesh geometry={apdGeos.bootUpper} material={apdMats.bootLeather} castShadow />
              <mesh geometry={apdGeos.bootToeCap} material={apdMats.steelToeCap} castShadow />
              <mesh position={[0, 0.025, 0.01]} material={apdMats.bootLeather} castShadow>
                <cylinderGeometry args={[0.06, 0.058, 0.095, 16]} />
              </mesh>
              <mesh position={[0, 0.072, 0.01]} material={apdMats.bootSoleYellow}>
                <cylinderGeometry args={[0.063, 0.062, 0.016, 16]} />
              </mesh>
            </group>
          </group>,
          lFootBone.bone
        )}

      {/* BONE-MOUNTED APD #5: ARTICULATED 5-FINGER CUT-RESISTANT SAFETY WORK GLOVES */}
      {rHandBone &&
        createPortal(
          <group ref={rGloveRef}>
            <mesh position={[0, 0.048, 0]} scale={[1.05, 1.15, 0.62]} material={apdMats.gloveBody} castShadow>
              <sphereGeometry args={[0.042, 16, 14]} />
            </mesh>
            <mesh position={[0, 0.002, 0]} material={MATS.safetyYellow}>
              <cylinderGeometry args={[0.034, 0.036, 0.028, 16]} />
            </mesh>
          </group>,
          rHandBone.bone
        )}
      {lHandBone &&
        createPortal(
          <group ref={lGloveRef}>
            <mesh position={[0, 0.048, 0]} scale={[1.05, 1.15, 0.62]} material={apdMats.gloveBody} castShadow>
              <sphereGeometry args={[0.042, 16, 14]} />
            </mesh>
            <mesh position={[0, 0.002, 0]} material={MATS.safetyYellow}>
              <cylinderGeometry args={[0.034, 0.036, 0.028, 16]} />
            </mesh>
          </group>,
          lHandBone.bone
        )}
      {ALL_FINGER_SPECS.map((spec, idx) => {
        const fb = rig.bones.get(spec.name);
        if (!fb) return null;
        return createPortal(
          <mesh
            key={spec.name}
            ref={(el) => {
              gloveFingerRefs.current[idx] = el;
            }}
            position={[0, spec.len * 0.5, 0]}
            material={apdMats.gloveBody}
          >
            <capsuleGeometry args={[spec.rad, spec.len * 0.55, 5, 8]} />
          </mesh>,
          fb.bone
        );
      })}
    </group>
  );
});

/**
 * Interactive Safety APD Mannequin Stand (wraps RealisticHumanActor in an isolated Suspense boundary
 * so Training Center loads instantaneously while the 2.84 MB realistic human model streams in).
 */
export const TrainingSafetyMannequin = memo(function TrainingSafetyMannequin() {
  const mannequinOpen = usePlantStore((s) => s.safetyMannequinOpen);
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
      {/* Display Plinth with Hazard Stripe, Live K3 Status LED Rim & Front Nameplate */}
      <mesh position={[0, 0.065, 0]} material={MATS.darkSteel} castShadow receiveShadow>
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
      <mesh position={[0, 0.078, -0.323]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[0.46, 0.088]} />
        <meshStandardMaterial map={tex.plinthSign} roughness={0.32} />
      </mesh>

      {/* Awakening / Celebration Glowing Aura Ring */}
      <mesh ref={auraRingRef} position={[0, 0.18, 0]} rotation={[Math.PI / 2, 0, 0]} visible={false}>
        <torusGeometry args={[0.38, 0.014, 12, 36]} />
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

      {/* Soft Warm Studio Portrait Fill Light active when focused on the living human character */}
      {mannequinOpen && (
        <pointLight position={[0.48, 2.02, -1.35]} intensity={1.35} distance={4.5} decay={2} color="#fff4e6" />
      )}

      {/* Isolated Suspense so Training Center renders instantaneously while GLB streams in */}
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

useGLTF.preload(MODEL_URL, false, true);
