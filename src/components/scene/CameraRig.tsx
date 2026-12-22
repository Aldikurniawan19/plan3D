import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import { CAM_PRESETS, PLANT, PRODUCTION_FLOW_STEPS } from '../../constants/plantConfig';
import { TRAINING_CENTER } from '../../constants/trainingCenterConfig';
import { simRuntime, usePlantStore } from '../../store/usePlantStore';

const _tmpOffset = new THREE.Vector3();
const _tmpHookWorld = new THREE.Vector3();
const _tmpDesiredPos = new THREE.Vector3();
const _tmpForward = new THREE.Vector3();
const _tmpRight = new THREE.Vector3();
const _tmpMove = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);
const _cinPosA = new THREE.Vector3();
const _cinPosB = new THREE.Vector3();
const _cinTgtA = new THREE.Vector3();
const _cinTgtB = new THREE.Vector3();

// Safe interior wall clearance margins dynamically selected from the active room
const WALL_PAD = 1.15;

function getActiveRoomBounds() {
  const activeRoom = usePlantStore.getState().activeRoom;
  return activeRoom === 'training' ? TRAINING_CENTER : PLANT;
}

/**
 * If the camera is behind any of the 4 permanent walls while viewing a target inside the active building
 * and the line of sight intersects a wall below wall height, pulls `pos` automatically to the clean
 * unobstructed spot right IN FRONT of that wall. High overhead angles (Isometrik / Top) pass untouched.
 */
function resolveCameraWallOcclusion(pos: THREE.Vector3, target: THREE.Vector3): boolean {
  const b = getActiveRoomBounds();
  const innerMinX = b.minX + WALL_PAD;
  const innerMaxX = b.maxX - WALL_PAD;
  const innerMinZ = b.minZ + WALL_PAD;
  const innerMaxZ = b.maxZ - WALL_PAD;
  const wallClearY = b.wallH + 0.65;

  // Only guard when target is inside (or near) the building footprint
  if (
    target.x < b.minX - 1 ||
    target.x > b.maxX + 1 ||
    target.z < b.minZ - 1 ||
    target.z > b.maxZ + 1
  ) {
    return false;
  }

  const tx = THREE.MathUtils.clamp(target.x, innerMinX + 0.2, innerMaxX - 0.2);
  const tz = THREE.MathUtils.clamp(target.z, innerMinZ + 0.2, innerMaxZ - 0.2);
  const dx = pos.x - tx;
  const dy = pos.y - target.y;
  const dz = pos.z - tz;

  let tHit = 1.0;

  if (pos.x < innerMinX && dx < -1e-4) {
    tHit = Math.min(tHit, (innerMinX - tx) / dx);
  } else if (pos.x > innerMaxX && dx > 1e-4) {
    tHit = Math.min(tHit, (innerMaxX - tx) / dx);
  }

  if (pos.z < innerMinZ && dz < -1e-4) {
    tHit = Math.min(tHit, (innerMinZ - tz) / dz);
  } else if (pos.z > innerMaxZ && dz > 1e-4) {
    tHit = Math.min(tHit, (innerMaxZ - tz) / dz);
  }

  if (tHit >= 1.0) return false;

  // Check if the ray crosses the wall plane BELOW the top of the wall
  const yAtWall = target.y + dy * tHit;
  if (yAtWall >= wallClearY) {
    // High overhead view looking cleanly OVER the wall into the open roof — allow freely
    return false;
  }

  // Pull camera automatically to the unobstructed spot in front of the wall while keeping comfortable height
  const safeT = Math.max(0.08, tHit);
  pos.x = THREE.MathUtils.clamp(tx + dx * safeT, innerMinX, innerMaxX);
  pos.z = THREE.MathUtils.clamp(tz + dz * safeT, innerMinZ, innerMaxZ);
  pos.y = Math.max(1.25, target.y + dy * safeT);
  return true;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * t) - 1) / 2;
}

function pickBestDeliveringHandlift(): number {
  const agents = simRuntime.handliftAgents;
  if (agents.length === 0) return -1;
  let bestIdx = 0;
  let bestScore = -Infinity;

  for (let i = 0; i < agents.length; i++) {
    const a = agents[i];
    let score = 0;
    if (a.phase === 'TRAVEL_EAST' && a.hasLoad) {
      // Strongly prefer an operator actively pushing a loaded box across the West/Center aisle
      score = a.x < 6.0 ? 100 - Math.abs(a.x - -3.2) * 1.8 : 68;
    } else if (a.phase === 'EXIT_HD' || a.phase === 'TURN_EAST' || a.phase === 'LOAD_WAIT') {
      score = 84;
    } else if (a.hasLoad) {
      score = 52;
    } else {
      score = 12;
    }
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  return bestIdx;
}

function computeHandliftTrackShot(
  agent: { x: number; z: number; yaw: number },
  tEase: number,
  outPos: THREE.Vector3,
  outTarget: THREE.Vector3
): void {
  // Smooth 3/4 front-side Pixar Steadicam staying strictly inside the clear corridor (zero occlusion)
  const offX = THREE.MathUtils.lerp(2.65, 1.75, tEase);
  const offY = THREE.MathUtils.lerp(2.35, 2.12, tEase);
  const offZ = THREE.MathUtils.lerp(1.42, 1.24, tEase);
  outTarget.set(agent.x + 0.12, 0.92, agent.z);
  outPos.set(agent.x + offX, offY, agent.z + offZ);
}

function distToZoomPct(dist: number): number {
  const b = getActiveRoomBounds();
  const clamped = Math.max(b.zoomMinDist, Math.min(b.zoomMaxDist, dist));
  const logMin = Math.log(b.zoomMinDist);
  const logMax = Math.log(b.zoomMaxDist);
  const t = (logMax - Math.log(clamped)) / (logMax - logMin);
  return Math.round(t * 100);
}

function zoomPctToDist(pct: number): number {
  const b = getActiveRoomBounds();
  const t = Math.max(0, Math.min(1, pct / 100));
  const logMin = Math.log(b.zoomMinDist);
  const logMax = Math.log(b.zoomMaxDist);
  return Math.exp(logMax - t * (logMax - logMin));
}

export function CameraRig() {
  const activeRoom = usePlantStore((s) => s.activeRoom);
  const activeBounds = activeRoom === 'training' ? TRAINING_CENTER : PLANT;
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const tourAngleRef = useRef(0);
  const pressedKeysRef = useRef<Set<string>>(new Set());
  const { camera } = useThree();

  const syncZoomFromCamera = () => {
    const ctrl = controlsRef.current;
    if (!ctrl || simRuntime.isSliderDragging) return;
    const dist = camera.position.distanceTo(ctrl.target);
    usePlantStore.getState().setZoomPct(distToZoomPct(dist));
  };

  // WASD / Arrow / Q-E free-roam keyboard glide listeners
  useEffect(() => {
    const NAV_KEYS = new Set([
      'w',
      'a',
      's',
      'd',
      'q',
      'e',
      'shift',
      'arrowup',
      'arrowdown',
      'arrowleft',
      'arrowright',
    ]);

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      const k = e.key.toLowerCase();
      if (NAV_KEYS.has(k)) {
        pressedKeysRef.current.add(k);
        if (k.startsWith('arrow')) e.preventDefault();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      pressedKeysRef.current.delete(e.key.toLowerCase());
    };

    const onBlur = () => {
      pressedKeysRef.current.clear();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  useEffect(() => {
    const applyZoomDistance = (targetDist: number) => {
      const ctrl = controlsRef.current;
      if (!ctrl) return;
      const b = getActiveRoomBounds();
      const clamped = Math.max(b.zoomMinDist, Math.min(b.zoomMaxDist, targetDist));
      _tmpOffset.subVectors(camera.position, ctrl.target);
      if (_tmpOffset.lengthSq() < 0.0001) _tmpOffset.set(0, 1, 0.01);
      _tmpOffset.setLength(clamped);
      camera.position.copy(ctrl.target).add(_tmpOffset);
      resolveCameraWallOcclusion(camera.position, ctrl.target);
      ctrl.update();
      syncZoomFromCamera();
    };

    simRuntime.cameraControlBridge.applyZoomPct = (pct: number) => {
      simRuntime.camLerp.active = false;
      usePlantStore.getState().setZoomPct(Math.round(pct));
      applyZoomDistance(zoomPctToDist(pct));
    };

    simRuntime.cameraControlBridge.stepZoomPct = (deltaPct: number) => {
      const ctrl = controlsRef.current;
      if (!ctrl) return;
      simRuntime.camLerp.active = false;
      const curPct = distToZoomPct(camera.position.distanceTo(ctrl.target));
      const nextPct = Math.max(0, Math.min(100, curPct + deltaPct));
      applyZoomDistance(zoomPctToDist(nextPct));
    };

    simRuntime.cameraControlBridge.moveTo = (pos, target, duration = 0.72) => {
      const ctrl = controlsRef.current;
      if (!ctrl) return;
      const lerp = simRuntime.camLerp;
      lerp.active = true;
      lerp.startPos.copy(camera.position);
      lerp.endPos.set(pos[0], pos[1], pos[2]);
      lerp.startTarget.copy(ctrl.target);
      lerp.endTarget.set(target[0], target[1], target[2]);
      resolveCameraWallOcclusion(lerp.endPos, lerp.endTarget);
      lerp.progress = 0;
      lerp.duration = duration;
    };

    simRuntime.cameraControlBridge.snapTo = (pos, target) => {
      const ctrl = controlsRef.current;
      if (!ctrl) return;
      simRuntime.camLerp.active = false;
      camera.position.set(pos[0], pos[1], pos[2]);
      ctrl.target.set(target[0], target[1], target[2]);
      resolveCameraWallOcclusion(camera.position, ctrl.target);
      ctrl.update();
      syncZoomFromCamera();
    };

    simRuntime.cameraControlBridge.focusPoint = (pt, dist = 6.2) => {
      const ctrl = controlsRef.current;
      if (!ctrl) return;
      // Preserve current horizontal viewing azimuth while gliding smoothly to close-up height
      _tmpOffset.subVectors(camera.position, ctrl.target);
      _tmpOffset.y = 0;
      if (_tmpOffset.lengthSq() < 0.05) {
        _tmpOffset.set(0.35, 0, 1);
      }
      _tmpOffset.normalize().multiplyScalar(dist);
      const targetY = Math.max(0.9, pt[1] + 0.9);
      const camY = Math.min(8.5, Math.max(2.6, targetY + 2.3));
      usePlantStore.setState({ followCrane: false, tourActive: false });
      simRuntime.cameraControlBridge.moveTo?.(
        [pt[0] + _tmpOffset.x, camY, pt[2] + _tmpOffset.z],
        [pt[0], targetY, pt[2]],
        0.65
      );
    };

    // Initial sync
    syncZoomFromCamera();

    return () => {
      simRuntime.cameraControlBridge.applyZoomPct = null;
      simRuntime.cameraControlBridge.stepZoomPct = null;
      simRuntime.cameraControlBridge.moveTo = null;
      simRuntime.cameraControlBridge.snapTo = null;
      simRuntime.cameraControlBridge.focusPoint = null;
    };
  }, [camera]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const ctrl = controlsRef.current;
    if (!ctrl) return;

    const store = usePlantStore.getState();

    // Smooth WASD / Arrow-Key / Q-E free-glide navigation across the plant
    const keys = pressedKeysRef.current;
    const fwdIn = (keys.has('w') || keys.has('arrowup') ? 1 : 0) - (keys.has('s') || keys.has('arrowdown') ? 1 : 0);
    const strafeIn = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
    const elevIn = (keys.has('e') ? 1 : 0) - (keys.has('q') ? 1 : 0);

    if (fwdIn !== 0 || strafeIn !== 0 || elevIn !== 0) {
      simRuntime.camLerp.active = false;
      if (store.followCrane || store.tourActive) {
        usePlantStore.setState({ followCrane: false, tourActive: false });
      }
      if (store.cinematicActive && !store.cinematicPaused) {
        usePlantStore.setState({ cinematicPaused: true });
      }
      camera.getWorldDirection(_tmpForward);
      _tmpForward.y = 0;
      if (_tmpForward.lengthSq() < 0.0001) _tmpForward.set(0, 0, -1);
      _tmpForward.normalize();
      _tmpRight.crossVectors(_tmpForward, _worldUp).normalize();

      const camDist = camera.position.distanceTo(ctrl.target);
      const boost = keys.has('shift') ? 1.75 : 1.0;
      const moveSpeed = Math.max(7.5, Math.min(28, camDist * 0.72)) * boost * dt;

      _tmpMove.set(0, 0, 0);
      if (fwdIn !== 0) _tmpMove.addScaledVector(_tmpForward, fwdIn * moveSpeed);
      if (strafeIn !== 0) _tmpMove.addScaledVector(_tmpRight, strafeIn * moveSpeed);

      const b = getActiveRoomBounds();
      const nextTargetX = THREE.MathUtils.clamp(
        ctrl.target.x + _tmpMove.x,
        b.minX + WALL_PAD + 0.4,
        b.maxX - WALL_PAD - 0.4
      );
      const nextTargetZ = THREE.MathUtils.clamp(
        ctrl.target.z + _tmpMove.z,
        b.minZ + WALL_PAD + 0.4,
        b.maxZ - WALL_PAD - 0.4
      );
      const dx = nextTargetX - ctrl.target.x;
      const dz = nextTargetZ - ctrl.target.z;

      ctrl.target.x += dx;
      ctrl.target.z += dz;
      camera.position.x += dx;
      camera.position.z += dz;

      if (elevIn !== 0) {
        const dy = elevIn * Math.max(5.5, camDist * 0.45) * boost * dt;
        camera.position.y = THREE.MathUtils.clamp(camera.position.y + dy, 1.15, 60);
      }

      resolveCameraWallOcclusion(camera.position, ctrl.target);
      ctrl.update();
      syncZoomFromCamera();
    }

    // Hold zoom +/- continuous adjustment
    if (simRuntime.zoomHoldDir !== 0) {
      const curPct = distToZoomPct(camera.position.distanceTo(ctrl.target));
      const nextPct = Math.max(0, Math.min(100, curPct + simRuntime.zoomHoldDir * 42 * dt));
      simRuntime.cameraControlBridge.applyZoomPct?.(nextPct);
    }

    // Smooth camera preset transition
    const lerp = simRuntime.camLerp;
    if (lerp.active) {
      lerp.progress += dt / lerp.duration;
      const t = Math.min(1, lerp.progress);
      const ease = 1 - Math.pow(1 - t, 3);
      camera.position.lerpVectors(lerp.startPos, lerp.endPos, ease);
      ctrl.target.lerpVectors(lerp.startTarget, lerp.endTarget, ease);
      ctrl.update();
      syncZoomFromCamera();
      if (t >= 1) lerp.active = false;
    }

    // Cinematic Production Flow Choreography (Plan 2 only)
    if (store.activeRoom === 'plan2' && store.cinematicActive && !store.cinematicPaused && !lerp.active) {
      const cin = simRuntime.cinematic;
      const step = PRODUCTION_FLOW_STEPS[store.cinematicStepIdx] ?? PRODUCTION_FLOW_STEPS[0];

      if (cin.needsCapture) {
        cin.fromPos.copy(camera.position);
        cin.fromTarget.copy(ctrl.target);
        cin.trackHandliftIdx = step.trackHandlift ? pickBestDeliveringHandlift() : -1;
        cin.needsCapture = false;
      }

      cin.elapsed += dt;

      const trackedAgent =
        step.trackHandlift && cin.trackHandliftIdx >= 0
          ? simRuntime.handliftAgents[cin.trackHandliftIdx]
          : undefined;

      if (cin.phase === 'TRANSITION') {
        const t = Math.min(1, cin.elapsed / cin.transDuration);
        const ease = easeInOutCubic(t);
        if (trackedAgent) {
          computeHandliftTrackShot(trackedAgent, 0, _cinPosB, _cinTgtB);
        } else {
          _cinPosB.set(step.startPos[0], step.startPos[1], step.startPos[2]);
          _cinTgtB.set(step.startTarget[0], step.startTarget[1], step.startTarget[2]);
        }
        camera.position.lerpVectors(cin.fromPos, _cinPosB, ease);
        ctrl.target.lerpVectors(cin.fromTarget, _cinTgtB, ease);
        ctrl.update();
        syncZoomFromCamera();

        if (t >= 1) {
          cin.phase = 'SWEEP';
          cin.elapsed = 0;
        }
      } else {
        const t = Math.min(1, cin.elapsed / step.duration);
        const ease = easeInOutSine(t);
        if (trackedAgent) {
          computeHandliftTrackShot(trackedAgent, ease, _cinPosB, _cinTgtB);
          camera.position.lerp(_cinPosB, Math.min(1, dt * 6.5));
          ctrl.target.lerp(_cinTgtB, Math.min(1, dt * 8.5));
        } else {
          _cinPosA.set(step.startPos[0], step.startPos[1], step.startPos[2]);
          _cinPosB.set(step.endPos[0], step.endPos[1], step.endPos[2]);
          _cinTgtA.set(step.startTarget[0], step.startTarget[1], step.startTarget[2]);
          _cinTgtB.set(step.endTarget[0], step.endTarget[1], step.endTarget[2]);

          camera.position.lerpVectors(_cinPosA, _cinPosB, ease);
          ctrl.target.lerpVectors(_cinTgtA, _cinTgtB, ease);
        }
        ctrl.update();
        syncZoomFromCamera();

        cin.progress = t;
        store.setCinematicProgress(t);

        if (t >= 1) {
          const nextIdx = (store.cinematicStepIdx + 1) % PRODUCTION_FLOW_STEPS.length;
          cin.phase = 'TRANSITION';
          cin.elapsed = 0;
          cin.needsCapture = true;
          cin.progress = 0;
          usePlantStore.setState({ cinematicStepIdx: nextIdx, cinematicProgress: 0 });
        }
      }
    }

    // Follow Crane Mode (Plan 2 only)
    if (store.activeRoom === 'plan2' && store.followCrane && !lerp.active) {
      const c = simRuntime.crane;
      _tmpHookWorld.set(c.x, Math.max(1.5, c.hookY - 0.6), c.z);
      _tmpDesiredPos.set(c.x + 11.5, 9.2, c.z + 12.5);
      resolveCameraWallOcclusion(_tmpDesiredPos, _tmpHookWorld);
      ctrl.target.lerp(_tmpHookWorld, Math.min(1, dt * 4));
      camera.position.lerp(_tmpDesiredPos, Math.min(1, dt * 2.5));
      ctrl.update();
      syncZoomFromCamera();
    }

    // Automated Room Tour (high enough to clear all 4 permanent walls smoothly)
    if (store.tourActive && !lerp.active) {
      tourAngleRef.current += dt * 0.22;
      const ang = tourAngleRef.current;
      const isTraining = store.activeRoom === 'training';
      const radius = isTraining ? 34 : 34;
      const centerX = isTraining ? -4 : 0;
      const centerZ = isTraining ? -3 : -4;
      camera.position.set(
        centerX + Math.cos(ang) * radius,
        (isTraining ? 19.5 : 20.5) + Math.sin(ang * 2) * 2.8,
        centerZ + Math.sin(ang) * radius
      );
      ctrl.target.set(centerX, 1.35, centerZ);
      ctrl.update();
      syncZoomFromCamera();
    }

    // Universal real-time guard: if any preview or manual orbit puts camera behind a wall at wall height,
    // immediately keep it cleanly in front of the wall so walls never block the preview.
    if (resolveCameraWallOcclusion(camera.position, ctrl.target)) {
      ctrl.update();
      syncZoomFromCamera();
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.07}
      minDistance={activeBounds.zoomMinDist}
      maxDistance={activeBounds.zoomMaxDist}
      maxPolarAngle={Math.PI * 0.492}
      target={CAM_PRESETS.aisle.target}
      onStart={() => {
        simRuntime.camLerp.active = false;
        const st = usePlantStore.getState();
        if (st.cinematicActive && !st.cinematicPaused) {
          usePlantStore.setState({ cinematicPaused: true });
        }
      }}
      onChange={syncZoomFromCamera}
    />
  );
}
