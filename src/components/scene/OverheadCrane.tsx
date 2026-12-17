import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PLANT } from '../../constants/plantConfig';
import { simRuntime, usePlantStore } from '../../store/usePlantStore';
import { GEOS, MATS, getRoundedBox } from '../../three/materials';
import { getHazardStripeTexture } from '../../three/textures';
import { CraneOperator } from './CraneOperator';

const SPAN = 42.6;
const ACCEL_XZ = 1.3; // Smooth heavy industrial bridge & trolley acceleration/braking (m/s^2)
const ACCEL_Y = 1.55; // Smooth hoist acceleration/braking (m/s^2)
const DWELL_SECONDS = 0.85; // Natural pause when hooking / unhooking wire rod coil

// Collision-free T-junction road corridors for the Crane Operator
const OP_CROSS_Z = -15.15; // East-West cross-road directly south of the yellow 140 cm fence
const OP_AISLE_X = -1.85; // West side of the central production aisle

function stepAxisSmooth(
  pos: number,
  vel: number,
  target: number,
  maxSpeed: number,
  accel: number,
  dt: number
): [number, number, boolean] {
  const dist = target - pos;
  const absDist = Math.abs(dist);
  if (absDist < 0.018 && Math.abs(vel) < 0.06) {
    return [target, 0, true];
  }
  const brakeSpeed = Math.sqrt(2 * accel * absDist);
  const desiredVel = Math.sign(dist) * Math.min(maxSpeed, brakeSpeed);
  const maxDv = accel * dt;
  const nextVel = vel + THREE.MathUtils.clamp(desiredVel - vel, -maxDv, maxDv);
  const nextPos = pos + nextVel * dt;
  if ((target - pos) * (target - nextPos) <= 0 && absDist < 0.15) {
    return [target, 0, true];
  }
  return [nextPos, nextVel, false];
}

function wrapAngleDiff(target: number, current: number): number {
  let d = (target - current) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function OverheadCrane() {
  const bridgeRef = useRef<THREE.Group>(null);
  const trolleyRef = useRef<THREE.Group>(null);
  const hookBlockRef = useRef<THREE.Group>(null);
  const cableLeftRef = useRef<THREE.Mesh>(null);
  const cableRightRef = useRef<THREE.Mesh>(null);
  const beaconMatRef = useRef<THREE.MeshStandardMaterial>(null);

  // Crane Operator scene refs & zero-allocation locomotion state
  const opRootRef = useRef<THREE.Group>(null);
  const opLeftLegRef = useRef<THREE.Group>(null);
  const opRightLegRef = useRef<THREE.Group>(null);
  const opTorsoRef = useRef<THREE.Group>(null);
  const opHeadRef = useRef<THREE.Group>(null);

  const opStateRef = useRef({
    x: 0.0,
    z: OP_CROSS_Z,
    yaw: Math.PI, // Facing North toward parked crane in Raw Material Room
    walkPhase: 0,
    legAngle: 0,
    headYaw: 0,
    headPitch: -0.35,
    torsoTilt: 0.02,
  });

  const [payloadType, setPayloadType] = useState<'heading' | null>(null);
  const [payloadGrade, setPayloadGrade] = useState<'45K' | '35K'>('45K');
  const prevPayloadRef = useRef<'heading' | null>(null);
  const activeGradeRef = useRef<'45K' | '35K'>('45K');

  const hazardMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        map: getHazardStripeTexture(8),
        roughness: 0.38,
        metalness: 0.1,
        clearcoat: 0.45,
        clearcoatRoughness: 0.25,
      }),
    []
  );

  const geos = useMemo(
    () => ({
      girder: getRoundedBox(SPAN, 0.74, 0.46, 0.12, 4),
      catwalkRail: getRoundedBox(SPAN - 2, 0.06, 0.06, 0.025, 3),
      endTruck: getRoundedBox(0.76, 0.68, 2.4, 0.14, 4),
      bumper: getRoundedBox(0.68, 0.36, 0.14, 0.05, 3),
      trolleyFrame: getRoundedBox(1.86, 0.4, 1.64, 0.12, 4),
      hookBlock: getRoundedBox(0.62, 0.46, 0.34, 0.11, 4),
    }),
    []
  );

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const elapsed = state.clock.elapsedTime;
    const store = usePlantStore.getState();
    const crane = simRuntime.crane;
    const op = opStateRef.current;

    if (!store.isPaused) {
      if (beaconMatRef.current) {
        beaconMatRef.current.emissiveIntensity =
          crane.phase === 'IDLE' ? 0.35 : 0.7 + 1.85 * (0.5 + 0.5 * Math.sin(elapsed * 8.5));
      }

      const prevVx = crane.vx;
      const prevVz = crane.vz;

      if (crane.phase === 'IDLE') {
        crane.vx *= Math.max(0, 1 - dt * 5);
        crane.vz *= Math.max(0, 1 - dt * 5);
        crane.vy *= Math.max(0, 1 - dt * 5);
        crane.dwellTimer = 0;

        if (crane.queue.length === 0 && store.autoCrane) {
          let lowestId: string | null = null;
          let lowestStock = Infinity;
          simRuntime.machines.forEach((m) => {
            if (m.type === 'heading' && m.status !== 'maint' && m.stock < 40 && m.stock < lowestStock) {
              lowestStock = m.stock;
              lowestId = m.id;
            }
          });
          if (lowestId) crane.queue.push(lowestId);
        }

        while (crane.queue.length > 0 && crane.phase === 'IDLE') {
          const nextId = crane.queue.shift()!;
          const targetMachine = simRuntime.machines.get(nextId);
          if (targetMachine && targetMachine.type === 'heading') {
            const isGrade45k = Number(nextId.slice(-1)) % 2 === 1;
            activeGradeRef.current = isGrade45k ? '45K' : '35K';
            crane.targetMachineId = nextId;
            crane.pickupPos.set(isGrade45k ? -13.0 : 13.0, 1.55, -22.5);
            crane.deliverPos.set(...targetMachine.feederWorldPos);
            crane.dwellTimer = 0;
            crane.phase = 'MOVE_TO_PICKUP';
            crane.statusText = `Menuju Ruang Bahan (Grade ${activeGradeRef.current})`;
          }
        }
      } else {
        const m = crane.targetMachineId ? simRuntime.machines.get(crane.targetMachineId) : null;
        if (!m || m.type !== 'heading') {
          crane.phase = 'IDLE';
          crane.targetMachineId = null;
          crane.payloadType = null;
          crane.dwellTimer = 0;
        } else {
          if (crane.phase === 'MOVE_TO_PICKUP') {
            const [nx, nvx, doneX] = stepAxisSmooth(crane.x, crane.vx, crane.pickupPos.x, crane.speedXZ, ACCEL_XZ, dt);
            const [nz, nvz, doneZ] = stepAxisSmooth(crane.z, crane.vz, crane.pickupPos.z, crane.speedXZ, ACCEL_XZ, dt);
            const [ny, nvy, doneY] = stepAxisSmooth(crane.hookY, crane.vy, crane.travelHookY, crane.speedY, ACCEL_Y, dt);
            crane.x = nx;
            crane.vx = nvx;
            crane.z = nz;
            crane.vz = nvz;
            crane.hookY = ny;
            crane.vy = nvy;
            if (doneX && doneZ && doneY) {
              crane.dwellTimer = 0;
              crane.phase = 'LOWER_PICKUP';
              crane.statusText = `Menurunkan Kait (Grade ${activeGradeRef.current})...`;
            }
          } else if (crane.phase === 'LOWER_PICKUP') {
            crane.vx = 0;
            crane.vz = 0;
            const [ny, nvy, doneY] = stepAxisSmooth(crane.hookY, crane.vy, 2.0, crane.speedY * 0.9, ACCEL_Y, dt);
            crane.hookY = ny;
            crane.vy = nvy;
            if (doneY) {
              crane.dwellTimer += dt;
              crane.statusText = `Mengaitkan Wire Rod ${activeGradeRef.current}...`;
              if (crane.dwellTimer >= DWELL_SECONDS * 0.5 && crane.payloadType !== 'heading') {
                crane.payloadType = 'heading';
              }
              if (crane.dwellTimer >= DWELL_SECONDS) {
                crane.dwellTimer = 0;
                crane.phase = 'LIFT_PICKUP';
                crane.statusText = `Mengangkat Wire Rod ${activeGradeRef.current}...`;
              }
            }
          } else if (crane.phase === 'LIFT_PICKUP') {
            crane.vx = 0;
            crane.vz = 0;
            // Slightly calmer heavy-load hoist speed
            const [ny, nvy, doneY] = stepAxisSmooth(crane.hookY, crane.vy, crane.travelHookY, crane.speedY * 0.82, ACCEL_Y * 0.85, dt);
            crane.hookY = ny;
            crane.vy = nvy;
            if (doneY) {
              crane.phase = 'MOVE_TO_MACHINE';
              crane.statusText = `Mengantar ${activeGradeRef.current} ke ${m.id}`;
            }
          } else if (crane.phase === 'MOVE_TO_MACHINE') {
            const loadedSpeed = crane.speedXZ * 0.9;
            const [nx, nvx, doneX] = stepAxisSmooth(crane.x, crane.vx, crane.deliverPos.x, loadedSpeed, ACCEL_XZ * 0.85, dt);
            const [nz, nvz, doneZ] = stepAxisSmooth(crane.z, crane.vz, crane.deliverPos.z, loadedSpeed, ACCEL_XZ * 0.85, dt);
            crane.x = nx;
            crane.vx = nvx;
            crane.z = nz;
            crane.vz = nvz;
            if (doneX && doneZ) {
              crane.dwellTimer = 0;
              crane.phase = 'LOWER_DELIVER';
              crane.statusText = `Menurunkan bahan di ${m.id}`;
            }
          } else if (crane.phase === 'LOWER_DELIVER') {
            crane.vx = 0;
            crane.vz = 0;
            const [ny, nvy, doneY] = stepAxisSmooth(crane.hookY, crane.vy, 2.05, crane.speedY * 0.78, ACCEL_Y * 0.85, dt);
            crane.hookY = ny;
            crane.vy = nvy;
            if (doneY) {
              crane.dwellTimer += dt;
              crane.statusText = `Melepas kait di ${m.id}...`;
              if (crane.dwellTimer >= DWELL_SECONDS * 0.5 && crane.payloadType === 'heading') {
                crane.payloadType = null;
                m.stock = 100;
                usePlantStore.setState((s) => ({ craneDeliveries: s.craneDeliveries + 1 }));
              }
              if (crane.dwellTimer >= DWELL_SECONDS) {
                crane.dwellTimer = 0;
                crane.phase = 'LIFT_AFTER';
                crane.statusText = `Selesai suplai ${m.id} (100%)`;
              }
            }
          } else if (crane.phase === 'LIFT_AFTER') {
            crane.vx = 0;
            crane.vz = 0;
            const [ny, nvy, doneY] = stepAxisSmooth(crane.hookY, crane.vy, crane.travelHookY, crane.speedY, ACCEL_Y, dt);
            crane.hookY = ny;
            crane.vy = nvy;
            if (doneY) {
              crane.targetMachineId = null;
              crane.phase = 'IDLE';
              crane.statusText = 'Siaga — Menunggu Antrean';
            }
          }
        }
      }

      // Realistic damped harmonic pendulum cable sway driven by true bridge & trolley acceleration
      const ax = dt > 0 ? (crane.vx - prevVx) / dt : 0;
      const az = dt > 0 ? (crane.vz - prevVz) / dt : 0;
      crane.prevX = crane.x;
      crane.prevZ = crane.z;

      const swayAccZ = -11.5 * crane.swayZ - 2.6 * crane.swayVelZ - ax * 0.065;
      const swayAccX = -11.5 * crane.swayX - 2.6 * crane.swayVelX + az * 0.065;
      crane.swayVelZ += swayAccZ * dt;
      crane.swayVelX += swayAccX * dt;
      crane.swayZ = THREE.MathUtils.clamp(crane.swayZ + crane.swayVelZ * dt, -0.11, 0.11);
      crane.swayX = THREE.MathUtils.clamp(crane.swayX + crane.swayVelX * dt, -0.11, 0.11);

      // --- SYNCHRONIZED CRANE OPERATOR LOCOMOTION ALONG COLLISION-FREE T-JUNCTION ROADS ---
      const craneInRaw = crane.z < OP_CROSS_Z + 0.1;
      const goalX = craneInRaw ? THREE.MathUtils.clamp(crane.x, -15.5, 15.5) : OP_AISLE_X;
      const goalZ = craneInRaw ? OP_CROSS_Z : THREE.MathUtils.clamp(crane.z, OP_CROSS_Z, 17.5);

      // Route strictly along the T-junction roads (Cross-Road Z=-15.15 <-> Main Aisle X=-1.85)
      let wpX = goalX;
      let wpZ = goalZ;
      const onCrossWing = Math.abs(op.x - OP_AISLE_X) > 0.35;
      const inMainAisle = op.z > OP_CROSS_Z + 0.35;

      if (!craneInRaw && onCrossWing) {
        // Walk along Cross-Road to T-junction before heading South down Central Aisle
        wpX = OP_AISLE_X;
        wpZ = OP_CROSS_Z;
      } else if (craneInRaw && inMainAisle) {
        // Walk North up Central Aisle back to Cross-Road before heading Left/Right along fence
        wpX = OP_AISLE_X;
        wpZ = OP_CROSS_Z;
      }

      const toX = wpX - op.x;
      const toZ = wpZ - op.z;
      const distToWp = Math.hypot(toX, toZ);
      const isMoving = distToWp > 0.14;

      if (isMoving) {
        const walkSpeed = Math.min(2.95, 1.35 + distToWp * 0.65);
        const step = Math.min(distToWp, walkSpeed * dt);
        op.x += (toX / distToWp) * step;
        op.z += (toZ / distToWp) * step;
        op.walkPhase += step * 2.85;

        const moveYaw = Math.atan2(toX, toZ);
        op.yaw += wrapAngleDiff(moveYaw, op.yaw) * Math.min(1, dt * 8.5);
      } else {
        // Stopped: face smoothly toward the overhead crane hook
        const faceYaw = Math.atan2(crane.x - op.x, crane.z - op.z);
        op.yaw += wrapAngleDiff(faceYaw, op.yaw) * Math.min(1, dt * 5.0);
      }

      const targetLeg = isMoving ? Math.sin(op.walkPhase) * 0.45 : 0;
      op.legAngle += (targetLeg - op.legAngle) * Math.min(1, dt * 11);

      // Head always tracks upward toward the live 3D Overhead Crane Hook!
      const hdx = crane.x - op.x;
      const hdy = crane.hookY - 1.45;
      const hdz = crane.z - op.z;
      const horizDist = Math.hypot(hdx, hdz);
      const hookYawWorld = Math.atan2(hdx, hdz);
      const targetHeadYaw = THREE.MathUtils.clamp(wrapAngleDiff(hookYawWorld, op.yaw), -0.85, 0.85);
      const targetHeadPitch = THREE.MathUtils.clamp(-Math.atan2(hdy, Math.max(1.8, horizDist)), -0.58, 0.08);
      op.headYaw += (targetHeadYaw - op.headYaw) * Math.min(1, dt * 6.5);
      op.headPitch += (targetHeadPitch - op.headPitch) * Math.min(1, dt * 6.5);

      const walkBounce = isMoving ? Math.abs(Math.sin(op.walkPhase)) * 0.022 : Math.sin(elapsed * 2.0) * 0.008;
      const targetTorsoTilt = isMoving ? 0.05 : crane.phase !== 'IDLE' ? -0.05 : 0.02;
      op.torsoTilt += (targetTorsoTilt - op.torsoTilt) * Math.min(1, dt * 6);

      if (opTorsoRef.current) {
        opTorsoRef.current.position.y = 0.8 + walkBounce;
        opTorsoRef.current.rotation.x = op.torsoTilt;
      }
    }

    if (prevPayloadRef.current !== crane.payloadType) {
      prevPayloadRef.current = crane.payloadType;
      setPayloadGrade(activeGradeRef.current);
      setPayloadType(crane.payloadType);
    }

    if (bridgeRef.current) bridgeRef.current.position.z = crane.z;
    if (trolleyRef.current) trolleyRef.current.position.x = crane.x;

    const relHookY = crane.hookY - (PLANT.craneY + 0.55);
    const cableLen = Math.max(0.2, -relHookY);

    if (hookBlockRef.current) {
      hookBlockRef.current.position.y = relHookY;
      hookBlockRef.current.rotation.x = crane.swayX;
      hookBlockRef.current.rotation.z = crane.swayZ;
    }
    if (cableLeftRef.current) {
      cableLeftRef.current.scale.set(1, cableLen, 1);
      cableLeftRef.current.position.set(-0.22, -cableLen / 2, 0);
    }
    if (cableRightRef.current) {
      cableRightRef.current.scale.set(1, cableLen, 1);
      cableRightRef.current.position.set(0.22, -cableLen / 2, 0);
    }

    // Apply Crane Operator transforms
    if (opRootRef.current) {
      opRootRef.current.position.set(op.x, 0, op.z);
      opRootRef.current.rotation.y = op.yaw;
    }
    if (opLeftLegRef.current) opLeftLegRef.current.rotation.x = op.legAngle;
    if (opRightLegRef.current) opRightLegRef.current.rotation.x = -op.legAngle;
    if (opHeadRef.current) {
      opHeadRef.current.rotation.y = op.headYaw;
      opHeadRef.current.rotation.x = op.headPitch;
    }
  });

  return (
    <>
      <group ref={bridgeRef} position={[0, PLANT.craneY, -21.0]} name="overhead-crane">
        {/* Plump Rounded Double Girder Yellow Bridge */}
        <mesh position={[0, 0.22, -0.58]} geometry={geos.girder} material={MATS.craneYellow} castShadow />
        <mesh position={[0, 0.22, 0.58]} geometry={geos.girder} material={MATS.craneYellow} castShadow />

        {/* Smooth Service Catwalk Railings */}
        <mesh position={[0, 0.62, -0.88]} geometry={geos.catwalkRail} material={MATS.safetyYellow} />
        <mesh position={[0, 0.92, -0.88]} geometry={geos.catwalkRail} material={MATS.safetyYellow} />

        {/* Rounded End Trucks & Bogie Wheels */}
        {[-SPAN / 2 + 0.3, SPAN / 2 - 0.3].map((ex) => (
          <group key={`end-truck-${ex}`} position={[ex, 0.05, 0]}>
            <mesh geometry={geos.endTruck} material={MATS.darkSteel} />
            <mesh position={[0, 0, -1.22]} geometry={geos.bumper} material={hazardMat} />
            <mesh position={[0, 0, 1.22]} geometry={geos.bumper} material={hazardMat} />
            {[-0.85, 0.85].map((wz) => (
              <mesh key={`wheel-${wz}`} position={[0, -0.26, wz]} rotation={[0, 0, Math.PI / 2]} material={MATS.chromeMetal}>
                <cylinderGeometry args={[0.19, 0.19, 0.24, 18]} />
              </mesh>
            ))}
          </group>
        ))}

        {/* Chunky Rounded Trolley Carriage */}
        <group ref={trolleyRef} position={[0, 0.55, 0]}>
          <mesh geometry={geos.trolleyFrame} material={MATS.darkSteel} castShadow />
          <mesh position={[0, 0.32, 0]} rotation={[0, 0, Math.PI / 2]} material={MATS.chromeMetal}>
            <cylinderGeometry args={[0.33, 0.33, 0.92, 20]} />
          </mesh>
          {/* Rounded Motor Pod */}
          <mesh position={[-0.68, 0.32, 0]} rotation={[0, 0, Math.PI / 2]} material={MATS.steelBlue}>
            <capsuleGeometry args={[0.24, 0.28, 8, 16]} />
          </mesh>

          {/* Pill-Shaped Strobe Warning Beacon */}
          <mesh position={[0.7, 0.36, 0.56]}>
            <capsuleGeometry args={[0.11, 0.12, 8, 14]} />
            <meshStandardMaterial
              ref={beaconMatRef}
              color={0xf59e0b}
              emissive={0xf59e0b}
              emissiveIntensity={0.35}
              roughness={0.18}
              toneMapped={false}
            />
          </mesh>

          {/* Dynamic Dual Steel Wire Cables */}
          <mesh ref={cableLeftRef} material={MATS.chromeMetal}>
            <cylinderGeometry args={[0.028, 0.028, 1, 10]} />
          </mesh>
          <mesh ref={cableRightRef} material={MATS.chromeMetal}>
            <cylinderGeometry args={[0.028, 0.028, 1, 10]} />
          </mesh>

          {/* Rounded Hook Block + Smooth Forged Hook + Multi-Strand Coiled Wire Rod Payload */}
          <group ref={hookBlockRef}>
            <mesh geometry={geos.hookBlock} material={hazardMat} />
            <mesh position={[0, -0.35, 0]} rotation={[0, 0, Math.PI * 0.8]} material={MATS.darkSteel}>
              <torusGeometry args={[0.17, 0.055, 14, 22, Math.PI * 1.4]} />
            </mesh>

            {payloadType === 'heading' && (
              <group position={[0, -0.84, 0]} scale={[0.76, 0.78, 0.76]}>
                <mesh
                  geometry={GEOS.rawWireCoilBundle}
                  material={payloadGrade === '45K' ? MATS.wireCoil45k : MATS.wireCoil35k}
                  castShadow
                />
                <mesh
                  geometry={GEOS.rawWireCoilStraps}
                  material={payloadGrade === '45K' ? MATS.grade45kBand : MATS.grade35kBand}
                />
              </group>
            )}
          </group>
        </group>
      </group>

      {/* Pixar Crane Operator following & controlling the Overhead Crane via Wireless Remote */}
      <CraneOperator
        refs={{
          root: opRootRef,
          leftLeg: opLeftLegRef,
          rightLeg: opRightLegRef,
          torso: opTorsoRef,
          head: opHeadRef,
        }}
        initialPos={[0.0, 0, OP_CROSS_Z]}
        initialYaw={Math.PI}
      />
    </>
  );
}
