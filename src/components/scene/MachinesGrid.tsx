import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { INITIAL_MACHINES } from '../../constants/plantConfig';
import { simRuntime, usePlantStore } from '../../store/usePlantStore';
import { MATS } from '../../three/materials';
import { getColdHeadingPrefab, getThreadRollingPrefab } from '../../three/machinePrefabs';
import { ColdHeadingMachine, MachineAnimRefs } from './ColdHeadingMachine';
import { ThreadRollingMachine } from './ThreadRollingMachine';

const HD_MACHINES = INITIAL_MACHINES.filter((m) => m.type === 'heading');
const RL_MACHINES = INITIAL_MACHINES.filter((m) => m.type === 'rolling');

function InstancedStaticGroup({
  configs,
  rotationY = 0,
  children,
}: {
  configs: typeof HD_MACHINES;
  rotationY?: number;
  children: (setRef: (idx: number) => (el: THREE.InstancedMesh | null) => void) => React.ReactNode;
}) {
  const meshRefs = useRef<(THREE.InstancedMesh | null)[]>([]);

  const setRef = useCallback(
    (idx: number) => (el: THREE.InstancedMesh | null) => {
      meshRefs.current[idx] = el;
    },
    []
  );

  useEffect(() => {
    const dummy = new THREE.Object3D();
    for (const mesh of meshRefs.current) {
      if (!mesh) continue;
      configs.forEach((cfg, i) => {
        dummy.position.set(cfg.x, 0, cfg.z);
        dummy.rotation.set(0, rotationY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  }, [configs, rotationY]);

  return <>{children(setRef)}</>;
}

export function MachinesGrid() {
  const hudTimerRef = useRef(0);
  const animRefsMap = useRef(new Map<string, MachineAnimRefs>());

  const hdPrefab = useMemo(() => getColdHeadingPrefab(), []);
  const rlPrefab = useMemo(() => getThreadRollingPrefab(), []);

  const registerAnimRefs = useCallback((id: string, refs: MachineAnimRefs | null) => {
    if (refs) animRefsMap.current.set(id, refs);
    else animRefsMap.current.delete(id);
  }, []);

  // Single unified 60fps simulation & animation loop for all 36 machines
  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const elapsed = state.clock.elapsedTime;
    const store = usePlantStore.getState();
    const paused = store.isPaused;
    const selectedId = store.selectedId;

    simRuntime.machines.forEach((m, id) => {
      const refs = animRefsMap.current.get(id);

      // Pulse selection frame smoothly
      if (refs?.ring && selectedId === id) {
        const s = 1 + Math.sin(elapsed * 4.5) * 0.014;
        refs.ring.scale.set(s, s, 1);
      }

      if (paused) return;

      // Animate service door / lid
      if (refs?.doorPivot) {
        const targetDoor = m.doorOpen ? (m.type === 'heading' ? -1.45 : -1.15) : 0;
        m.doorAngle += (targetDoor - m.doorAngle) * Math.min(1, dt * 8);
        if (m.type === 'heading') {
          refs.doorPivot.rotation.y = m.doorAngle;
        } else {
          refs.doorPivot.rotation.x = m.doorAngle;
        }
      }

      // Animate moving mechanical parts & consume stock when running
      if (m.status === 'running') {
        const omega = (m.rpm / 60) * 2.4;
        if (refs) {
          if (m.type === 'heading') {
            if (refs.rotator) refs.rotator.rotation.z += omega * dt;
            if (refs.innerGear) refs.innerGear.rotation.y -= omega * 1.4 * dt;
            if (refs.slideBlock) {
              refs.slideBlock.position.x = -0.78 + Math.sin(elapsed * omega * 2.5 + m.phaseOffset) * 0.16;
            }
            if (refs.stockMesh) {
              refs.stockMesh.rotation.z += omega * 0.14 * dt;
            }
          } else {
            if (refs.rotator) refs.rotator.rotation.y = Math.sin(elapsed * 28 + m.phaseOffset) * 0.045;
            if (refs.innerGear) refs.innerGear.rotation.x += omega * 2.2 * dt;
          }
        }

        if (m.type === 'heading') {
          m.stock = Math.max(8, m.stock - (m.rpm / 120) * 0.42 * dt);
        }
        simRuntime.totalOutput += (m.rpm / 60) * dt * 0.65;
      }

      if (refs?.stockMesh && m.type === 'heading') {
        refs.stockMesh.scale.z = 0.4 + 0.6 * (m.stock / 100);
      }

      // Subtle Pixar idle & work animation for each Cold Heading operator
      if (refs?.operator) {
        const op = refs.operator;
        const t = elapsed + m.phaseOffset;
        const activeFactor = m.status === 'running' ? 1.0 : m.status === 'maint' ? 0.75 : 0.35;

        if (op.torso) {
          op.torso.position.y = 0.8 + Math.sin(t * 2.1) * 0.012;
          op.torso.rotation.x =
            op.pose === 'checkBox'
              ? 0.18 + Math.sin(t * 1.4) * 0.04
              : Math.sin(t * 1.1) * 0.025;
        }
        if (op.head) {
          op.head.rotation.y = Math.sin(t * 0.95) * (0.22 * activeFactor + 0.08);
          op.head.rotation.x =
            op.pose === 'checkBox'
              ? 0.24 + Math.sin(t * 1.7) * 0.05
              : op.pose === 'hmi'
                ? -0.04 + Math.sin(t * 1.3) * 0.05
                : 0.08 + Math.sin(t * 1.5) * 0.06;
        }
        if (op.rightArm) {
          if (op.pose === 'hmi') {
            op.rightArm.rotation.x = -0.35 + Math.sin(t * 2.8) * 0.14 * activeFactor;
            op.rightArm.rotation.y = Math.cos(t * 1.9) * 0.1 * activeFactor;
          } else if (op.pose === 'checkBox') {
            op.rightArm.rotation.x = 0.18 + Math.sin(t * 2.4) * 0.16 * activeFactor;
            op.rightArm.rotation.y = Math.sin(t * 1.6) * 0.08;
          } else {
            // inspect / maint: checking notes on clipboard & gesturing toward machine
            op.rightArm.rotation.x = -0.06 + Math.sin(t * 2.2) * 0.11 * activeFactor;
            op.rightArm.rotation.y = 0.22 + Math.sin(t * 1.4) * 0.08 * activeFactor;
          }
        }
      }
    });

    if (!paused) {
      hudTimerRef.current += dt;
      if (hudTimerRef.current >= 0.3) {
        hudTimerRef.current = 0;
        store.syncHudSnapshot();
      }
    }
  });

  return (
    <group name="machines-grid">
      {/* 6 Elongated Cold Heading Stations rotated 180 deg (Material next to center aisle) */}
      <InstancedStaticGroup configs={HD_MACHINES} rotationY={Math.PI}>
        {(setRef) => (
          <>
            <instancedMesh ref={setRef(0)} args={[hdPrefab.green, MATS.hdGreen, HD_MACHINES.length]} castShadow receiveShadow />
            <instancedMesh ref={setRef(1)} args={[hdPrefab.rollGreen!, MATS.hdRollGreen, HD_MACHINES.length]} receiveShadow />
            <instancedMesh ref={setRef(2)} args={[hdPrefab.castIron, MATS.castIron, HD_MACHINES.length]} castShadow receiveShadow />
            <instancedMesh ref={setRef(3)} args={[hdPrefab.darkSteel, MATS.darkSteel, HD_MACHINES.length]} />
            <instancedMesh ref={setRef(4)} args={[hdPrefab.chrome, MATS.chromeMetal, HD_MACHINES.length]} />
            <instancedMesh ref={setRef(5)} args={[hdPrefab.silver!, MATS.silverMetal, HD_MACHINES.length]} />
            <instancedMesh ref={setRef(6)} args={[hdPrefab.red!, MATS.accentRed, HD_MACHINES.length]} castShadow />
            <instancedMesh ref={setRef(7)} args={[hdPrefab.yellow!, MATS.safetyYellow, HD_MACHINES.length]} />
            <instancedMesh ref={setRef(8)} args={[hdPrefab.white!, MATS.panelWhite, HD_MACHINES.length]} castShadow />
            <instancedMesh ref={setRef(9)} args={[hdPrefab.toteBlue!, MATS.toteBlue, HD_MACHINES.length]} castShadow />
            <instancedMesh ref={setRef(10)} args={[hdPrefab.goodTag!, MATS.goodTag, HD_MACHINES.length]} />
            <instancedMesh ref={setRef(11)} args={[hdPrefab.ngTag!, MATS.ngTag, HD_MACHINES.length]} />
            <instancedMesh ref={setRef(12)} args={[hdPrefab.hmiScreen, MATS.hmiGreen, HD_MACHINES.length]} />
          </>
        )}
      </InstancedStaticGroup>

      {/* 12 Elongated Thread Rolling Stations (2x6 Layout — 9 Instanced Draw Calls Total) */}
      <InstancedStaticGroup configs={RL_MACHINES}>
        {(setRef) => (
          <>
            <instancedMesh ref={setRef(0)} args={[rlPrefab.green, MATS.rlGreen, RL_MACHINES.length]} castShadow receiveShadow />
            <instancedMesh ref={setRef(1)} args={[rlPrefab.castIron, MATS.castIron, RL_MACHINES.length]} castShadow receiveShadow />
            <instancedMesh ref={setRef(2)} args={[rlPrefab.darkSteel, MATS.darkSteel, RL_MACHINES.length]} />
            <instancedMesh ref={setRef(3)} args={[rlPrefab.chrome, MATS.chromeMetal, RL_MACHINES.length]} />
            <instancedMesh ref={setRef(4)} args={[rlPrefab.white!, MATS.panelWhite, RL_MACHINES.length]} />
            <instancedMesh ref={setRef(5)} args={[rlPrefab.red!, MATS.accentRed, RL_MACHINES.length]} />
            <instancedMesh ref={setRef(6)} args={[rlPrefab.yellow!, MATS.safetyYellow, RL_MACHINES.length]} />
            <instancedMesh ref={setRef(7)} args={[rlPrefab.toteBlue!, MATS.toteBlue, RL_MACHINES.length]} />
            <instancedMesh ref={setRef(8)} args={[rlPrefab.hmiScreen, MATS.hmiBlue, RL_MACHINES.length]} />
          </>
        )}
      </InstancedStaticGroup>

      {/* Per-Machine Interactive, Animated & Labeled Parts */}
      {HD_MACHINES.map((cfg) => (
        <ColdHeadingMachine key={cfg.id} config={cfg} registerAnimRefs={registerAnimRefs} />
      ))}
      {RL_MACHINES.map((cfg) => (
        <ThreadRollingMachine key={cfg.id} config={cfg} registerAnimRefs={registerAnimRefs} />
      ))}
    </group>
  );
}
