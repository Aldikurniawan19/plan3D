import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import { CAM_PRESETS, PLANT } from '../../constants/plantConfig';
import { simRuntime, usePlantStore } from '../../store/usePlantStore';

const _tmpOffset = new THREE.Vector3();
const _tmpHookWorld = new THREE.Vector3();
const _tmpDesiredPos = new THREE.Vector3();

function distToZoomPct(dist: number): number {
  const clamped = Math.max(PLANT.zoomMinDist, Math.min(PLANT.zoomMaxDist, dist));
  const logMin = Math.log(PLANT.zoomMinDist);
  const logMax = Math.log(PLANT.zoomMaxDist);
  const t = (logMax - Math.log(clamped)) / (logMax - logMin);
  return Math.round(t * 100);
}

function zoomPctToDist(pct: number): number {
  const t = Math.max(0, Math.min(1, pct / 100));
  const logMin = Math.log(PLANT.zoomMinDist);
  const logMax = Math.log(PLANT.zoomMaxDist);
  return Math.exp(logMax - t * (logMax - logMin));
}

export function CameraRig() {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const tourAngleRef = useRef(0);
  const { camera } = useThree();

  const syncZoomFromCamera = () => {
    const ctrl = controlsRef.current;
    if (!ctrl || simRuntime.isSliderDragging) return;
    const dist = camera.position.distanceTo(ctrl.target);
    usePlantStore.getState().setZoomPct(distToZoomPct(dist));
  };

  useEffect(() => {
    const applyZoomDistance = (targetDist: number) => {
      const ctrl = controlsRef.current;
      if (!ctrl) return;
      const clamped = Math.max(PLANT.zoomMinDist, Math.min(PLANT.zoomMaxDist, targetDist));
      _tmpOffset.subVectors(camera.position, ctrl.target);
      if (_tmpOffset.lengthSq() < 0.0001) _tmpOffset.set(0, 1, 0.01);
      _tmpOffset.setLength(clamped);
      camera.position.copy(ctrl.target).add(_tmpOffset);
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
      lerp.progress = 0;
      lerp.duration = duration;
    };

    // Initial sync
    syncZoomFromCamera();

    return () => {
      simRuntime.cameraControlBridge.applyZoomPct = null;
      simRuntime.cameraControlBridge.stepZoomPct = null;
      simRuntime.cameraControlBridge.moveTo = null;
    };
  }, [camera]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const ctrl = controlsRef.current;
    if (!ctrl) return;

    const store = usePlantStore.getState();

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

    // Follow Crane Mode
    if (store.followCrane && !lerp.active) {
      const c = simRuntime.crane;
      _tmpHookWorld.set(c.x, Math.max(1.5, c.hookY - 0.6), c.z);
      _tmpDesiredPos.set(c.x + 11.5, 9.2, c.z + 12.5);
      ctrl.target.lerp(_tmpHookWorld, Math.min(1, dt * 4));
      camera.position.lerp(_tmpDesiredPos, Math.min(1, dt * 2.5));
      ctrl.update();
      syncZoomFromCamera();
    }

    // Automated Plant Tour
    if (store.tourActive && !lerp.active) {
      tourAngleRef.current += dt * 0.22;
      const ang = tourAngleRef.current;
      const radius = 34;
      camera.position.set(
        Math.cos(ang) * radius,
        16.5 + Math.sin(ang * 2) * 3.5,
        -4 + Math.sin(ang) * radius
      );
      ctrl.target.set(0, 1.5, -4);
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
      minDistance={PLANT.zoomMinDist}
      maxDistance={PLANT.zoomMaxDist}
      maxPolarAngle={Math.PI * 0.492}
      target={CAM_PRESETS.aisle.target}
      onStart={() => {
        simRuntime.camLerp.active = false;
      }}
      onChange={syncZoomFromCamera}
    />
  );
}
