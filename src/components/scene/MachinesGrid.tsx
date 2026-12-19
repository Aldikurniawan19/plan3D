import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { INITIAL_MACHINES, PRODUCTION_FLOW_STEPS } from '../../constants/plantConfig';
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
      const cinSlowTarget = store.cinematicActive
        ? PRODUCTION_FLOW_STEPS[store.cinematicStepIdx]?.slowMoMachineId
        : undefined;
      const slowMul =
        m.type === 'rolling' && store.processSlowMo && store.processViewId === id
          ? 0.28
          : m.type === 'rolling' && cinSlowTarget === id
            ? 0.45
            : 1.0;

      if (m.status === 'running') {
        const omega = (m.rpm / 60) * 2.4 * slowMul;
        if (refs) {
          if (m.type === 'heading') {
            if (refs.rotator) refs.rotator.rotation.z += omega * dt;
            if (refs.innerGear) refs.innerGear.rotation.y -= omega * 1.4 * dt;
            if (refs.slideBlock) {
              refs.slideBlock.position.x = -0.78 + Math.sin(elapsed * omega * 2.5 + m.phaseOffset) * 0.16;
            }
            if (refs.stockMesh) {
              refs.stockMesh.rotation.y += omega * 0.14 * dt;
            }
          } else {
            if (refs.rotator) refs.rotator.rotation.y = Math.sin(elapsed * 26 * slowMul + m.phaseOffset) * 0.045;
            if (refs.innerGear) refs.innerGear.rotation.z -= omega * 2.2 * dt;

            // Advance monotonic rolling cycle phase [0..1) for synchronized 4-stage bolt polishing
            const prevP = simRuntime.rollingCyclePhase.get(id) ?? (m.phaseOffset % 1);
            const cycleRate = (m.rpm / 120) * 0.62 * slowMul;
            const p = (prevP + cycleRate * dt) % 1;
            simRuntime.rollingCyclePhase.set(id, p);

            // Moving flat-die slide carriage: forward rolling stroke [0..0.68], return stroke [0.68..1.0]
            if (refs.slideBlock) {
              if (p < 0.68) {
                const s = p / 0.68;
                refs.slideBlock.position.x = 0.22 - s * 0.48;
              } else {
                const s = (p - 0.68) / 0.32;
                refs.slideBlock.position.x = -0.26 + s * 0.48;
              }
            }

            // Live 4-stage bolt rolling, polishing & pouring golden lubricating oil
            const rp = refs.rollingProcess;
            if (rp) {
              // Stage 1: 4 Blank Bolts gliding steadily down the twin chrome rails [1.16, 2.05] -> [0.36, 1.54]
              for (let b = 0; b < rp.feedBolts.length; b++) {
                const fb = rp.feedBolts[b];
                if (!fb) continue;
                const bt = (p + b * 0.25) % 1;
                fb.position.set(1.16 - bt * 0.8, 2.05 - bt * 0.51, 0);
                fb.rotation.set(0, bt * 2.4, 0.12);
              }

              // Stage 2 & 3: Active bolt drops into flat-die channel, rolls & spins while polished under oil jet
              const inDie = p < 0.72;
              const isPolished = p >= 0.34;
              const dieProgress = Math.min(1, p / 0.72);
              const boltX = 0.34 - dieProgress * 0.62;
              const boltSpin = dieProgress * 32;

              if (rp.rollingBlank) {
                rp.rollingBlank.visible = inDie && !isPolished;
                rp.rollingBlank.position.set(boltX, 1.39, 0.045);
                rp.rollingBlank.rotation.set(0, boltSpin, 0);
              }
              if (rp.rollingPolished) {
                rp.rollingPolished.visible = inDie && isPolished;
                rp.rollingPolished.position.set(boltX, 1.39, 0.045);
                rp.rollingPolished.rotation.set(0, boltSpin, 0);
              }

              // Stage 3 Oil: Active golden lubricating oil stream + splashing droplets + glistening pool (respects oilEnabled toggle)
              const oilFlowing = m.oilEnabled;
              if (rp.oilStream) {
                rp.oilStream.visible = oilFlowing;
                if (oilFlowing) {
                  const pulse = 1 + Math.sin(elapsed * 22 * slowMul + m.phaseOffset) * 0.16;
                  rp.oilStream.scale.set(pulse, 1, pulse);
                }
              }
              for (let d = 0; d < rp.oilDrops.length; d++) {
                const drop = rp.oilDrops[d];
                if (!drop) continue;
                drop.visible = oilFlowing;
                if (oilFlowing) {
                  const dtPhase = (elapsed * 2.1 * slowMul + m.phaseOffset + d * 0.33) % 1;
                  const ang = d * 2.1 + m.phaseOffset;
                  const spread = 0.04 + dtPhase * 0.14;
                  drop.position.set(
                    0.19 + Math.cos(ang) * spread - dtPhase * 0.08,
                    1.36 + dtPhase * 0.09 - dtPhase * dtPhase * 0.31,
                    0.05 + Math.sin(ang) * spread * 0.65
                  );
                  const ds = Math.sin(dtPhase * Math.PI) * 1.15;
                  drop.scale.setScalar(Math.max(0.25, ds));
                }
              }
              if (rp.oilPool) {
                rp.oilPool.visible = oilFlowing;
                if (oilFlowing) {
                  const poolPulse = 1 + Math.sin(elapsed * 4.5 + m.phaseOffset) * 0.04;
                  rp.oilPool.scale.set(poolPulse, 1, poolPulse);
                }
              }

              // Stage 4: 2 Freshly Polished Threaded Bolts sliding & tumbling down slim West output chute into compact aluminum box
              for (let c = 0; c < rp.chuteBolts.length; c++) {
                const cb = rp.chuteBolts[c];
                if (!cb) continue;
                const ct = (p + 0.28 + c * 0.5) % 1;
                cb.visible = true;
                cb.position.set(
                  -1.38 - ct * 0.98,
                  0.98 - ct * 0.4 - ct * ct * 0.14,
                  (c === 0 ? -0.028 : 0.028) + Math.sin(ct * 8) * 0.014
                );
                cb.rotation.set(ct * 5.2, ct * 3.1, Math.PI / 2 - 0.38);
              }
            }
          }
        }

        if (m.type === 'heading') {
          m.stock = Math.max(8, m.stock - (m.rpm / 120) * 0.42 * dt);
        }
        simRuntime.totalOutput += (m.rpm / 60) * dt * 0.65;
      } else if (m.type === 'rolling' && refs?.rollingProcess) {
        // Standby = calm thin oil trickle (if oilEnabled); Maint or oil disabled = oil shut off
        const rp = refs.rollingProcess;
        const trickleOn = m.status === 'standby' && m.oilEnabled;
        if (rp.oilStream) {
          rp.oilStream.visible = trickleOn;
          if (trickleOn) rp.oilStream.scale.set(0.42, 1, 0.42);
        }
        for (let d = 0; d < rp.oilDrops.length; d++) {
          const drop = rp.oilDrops[d];
          if (drop) drop.visible = false;
        }
        if (rp.oilPool) rp.oilPool.visible = trickleOn;
      }

      // Pulse interactive oil/die hotspot ring when hovered or inspecting process
      if (refs?.rollingProcess?.hotspotRing && refs.rollingProcess.hotspotRing.visible) {
        const hs = 1 + Math.sin(elapsed * 5.5) * 0.09;
        refs.rollingProcess.hotspotRing.scale.set(hs, hs, 1);
      }

      // Animate Pixar Rolling Operator standing on loading platform pouring blank bolts into vibratory hopper
      if (refs?.rollingOperator) {
        const ro = refs.rollingOperator;
        const t = elapsed + m.phaseOffset;

        if (m.status === 'running') {
          const u = (elapsed * 0.21 * slowMul + (m.phaseOffset * 0.37)) % 1;
          let liftFrac = 0;
          let pourFrac = 0;

          if (u < 0.24) {
            // Smoothly raise bolt bucket up above hopper rim
            const k = u / 0.24;
            liftFrac = k * k * (3 - 2 * k);
          } else if (u < 0.62) {
            // Hold elevated & smoothly tip bucket forward to pour blank bolts into hopper
            liftFrac = 1;
            const k = (u - 0.24) / 0.38;
            pourFrac = Math.sin(k * Math.PI);
          } else if (u < 0.84) {
            // Smoothly lower bucket back down
            const k = 1 - (u - 0.62) / 0.22;
            liftFrac = k * k * (3 - 2 * k);
          }

          const pourShake = pourFrac > 0.25 ? Math.sin(elapsed * 20 * slowMul + m.phaseOffset) * 0.045 * pourFrac : 0;

          if (ro.torso) {
            ro.torso.position.y = 0.8 + Math.sin(t * 2.2) * 0.01;
            ro.torso.rotation.x = 0.06 + liftFrac * 0.2;
          }
          if (ro.armsGroup) {
            ro.armsGroup.rotation.x = -0.14 - liftFrac * 0.56 + pourShake;
          }
          if (ro.bucketPivot) {
            ro.bucketPivot.rotation.x = 0.08 + pourFrac * 0.96 + pourShake * 1.4;
          }
          if (ro.head) {
            ro.head.rotation.x = 0.22 + liftFrac * 0.14;
            ro.head.rotation.y = liftFrac < 0.15 ? Math.sin(t * 1.1) * 0.28 : Math.sin(t * 1.6) * 0.06;
          }

          // Animate 4 tumbling blank bolts falling from tilted bucket lip into stainless vibratory hopper
          const isPouring = pourFrac > 0.32;
          for (let pb = 0; pb < ro.pourBolts.length; pb++) {
            const bolt = ro.pourBolts[pb];
            if (!bolt) continue;
            bolt.visible = isPouring;
            if (isPouring) {
              const bt = (elapsed * 2.4 * slowMul + m.phaseOffset + pb * 0.25) % 1;
              const sideSpread = (pb - 1.5) * 0.04;
              bolt.position.set(
                sideSpread * (0.6 + bt * 0.8),
                1.53 + bt * 0.04 - bt * bt * 0.42,
                0.66 + bt * 0.3
              );
              bolt.rotation.set(bt * 6.5 + pb, bt * 4.2, pb * 0.8);
            }
          }
        } else {
          // Standby / Maint: operator stands calmly on loading platform checking hopper
          if (ro.torso) {
            ro.torso.position.y = 0.8 + Math.sin(t * 1.7) * 0.008;
            ro.torso.rotation.x = 0.08 + Math.sin(t * 0.9) * 0.025;
          }
          if (ro.armsGroup) {
            ro.armsGroup.rotation.x = -0.12 + Math.sin(t * 1.2) * 0.03;
          }
          if (ro.bucketPivot) {
            ro.bucketPivot.rotation.x = 0.05;
          }
          if (ro.head) {
            ro.head.rotation.x = 0.24 + Math.sin(t * 1.2) * 0.05;
            ro.head.rotation.y = Math.sin(t * 0.85) * 0.22;
          }
          for (let pb = 0; pb < ro.pourBolts.length; pb++) {
            const bolt = ro.pourBolts[pb];
            if (bolt) bolt.visible = false;
          }
        }
      }

      if (refs?.stockMesh && m.type === 'heading') {
        refs.stockMesh.scale.y = 0.35 + 0.65 * (m.stock / 100);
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
            <instancedMesh ref={setRef(13)} args={[hdPrefab.aluminum!, MATS.aluminumBox, HD_MACHINES.length]} castShadow receiveShadow />
            <instancedMesh ref={setRef(14)} args={[hdPrefab.woodPallet!, MATS.palletWoodDark, HD_MACHINES.length]} castShadow receiveShadow />
          </>
        )}
      </InstancedStaticGroup>

      {/* 12 Elongated Thread Rolling Stations (2x6 Layout — 8 Instanced Draw Calls Total) */}
      <InstancedStaticGroup configs={RL_MACHINES}>
        {(setRef) => (
          <>
            <instancedMesh ref={setRef(0)} args={[rlPrefab.green, MATS.rlGreen, RL_MACHINES.length]} castShadow receiveShadow />
            <instancedMesh ref={setRef(1)} args={[rlPrefab.darkSteel, MATS.darkSteel, RL_MACHINES.length]} />
            <instancedMesh ref={setRef(2)} args={[rlPrefab.chrome, MATS.chromeMetal, RL_MACHINES.length]} />
            <instancedMesh ref={setRef(3)} args={[rlPrefab.silver!, MATS.silverMetal, RL_MACHINES.length]} />
            <instancedMesh ref={setRef(4)} args={[rlPrefab.orange!, MATS.rlFlywheelOrange, RL_MACHINES.length]} />
            <instancedMesh ref={setRef(5)} args={[rlPrefab.coolantBlue!, MATS.coolantBlue, RL_MACHINES.length]} />
            <instancedMesh ref={setRef(6)} args={[rlPrefab.yellow!, MATS.safetyYellow, RL_MACHINES.length]} />
            <instancedMesh ref={setRef(7)} args={[rlPrefab.controlFace!, MATS.rlControlFace, RL_MACHINES.length]} />
            <instancedMesh ref={setRef(8)} args={[rlPrefab.aluminum!, MATS.aluminumBox, RL_MACHINES.length]} castShadow receiveShadow />
            <instancedMesh ref={setRef(9)} args={[rlPrefab.woodPallet!, MATS.palletWoodDark, RL_MACHINES.length]} castShadow receiveShadow />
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
