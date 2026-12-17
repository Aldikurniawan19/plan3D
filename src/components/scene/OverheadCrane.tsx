import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PLANT } from '../../constants/plantConfig';
import { simRuntime, usePlantStore } from '../../store/usePlantStore';
import { MATS, getRoundedBox } from '../../three/materials';
import { getHazardStripeTexture } from '../../three/textures';

const SPAN = 42.6;

function moveTowards(current: number, target: number, maxDelta: number): number {
  const diff = target - current;
  if (Math.abs(diff) <= maxDelta) return target;
  return current + Math.sign(diff) * maxDelta;
}

export function OverheadCrane() {
  const bridgeRef = useRef<THREE.Group>(null);
  const trolleyRef = useRef<THREE.Group>(null);
  const hookBlockRef = useRef<THREE.Group>(null);
  const cableLeftRef = useRef<THREE.Mesh>(null);
  const cableRightRef = useRef<THREE.Mesh>(null);
  const beaconMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const [payloadType, setPayloadType] = useState<'heading' | 'rolling' | null>(null);
  const prevPayloadRef = useRef<'heading' | 'rolling' | null>(null);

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
      payloadTote: getRoundedBox(0.92, 0.68, 0.92, 0.12, 4),
      payloadFill: getRoundedBox(0.76, 0.1, 0.76, 0.04, 3),
      coilStrap: getRoundedBox(1.48, 0.08, 0.08, 0.03, 3),
    }),
    []
  );

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const elapsed = state.clock.elapsedTime;
    const store = usePlantStore.getState();
    const crane = simRuntime.crane;

    if (!store.isPaused) {
      if (beaconMatRef.current) {
        beaconMatRef.current.emissiveIntensity =
          crane.phase === 'IDLE' ? 0.35 : 0.7 + 1.9 * (0.5 + 0.5 * Math.sin(elapsed * 11));
      }

      if (crane.phase === 'IDLE') {
        if (crane.queue.length === 0 && store.autoCrane) {
          let lowestId: string | null = null;
          let lowestStock = Infinity;
          simRuntime.machines.forEach((m) => {
            if (m.status !== 'maint' && m.stock < 40 && m.stock < lowestStock) {
              lowestStock = m.stock;
              lowestId = m.id;
            }
          });
          if (lowestId) crane.queue.push(lowestId);
        }

        if (crane.queue.length > 0) {
          const nextId = crane.queue.shift()!;
          const targetMachine = simRuntime.machines.get(nextId);
          if (targetMachine) {
            crane.targetMachineId = nextId;
            const isHD = targetMachine.type === 'heading';
            crane.pickupPos.set(isHD ? -13.0 : 13.0, 1.55, -22.8);
            crane.deliverPos.set(...targetMachine.feederWorldPos);
            crane.phase = 'MOVE_TO_PICKUP';
            crane.statusText = `Menuju Ruang Bahan (${isHD ? 'Wire Rod' : 'Blank Baut'})`;
          }
        }
      } else {
        const m = crane.targetMachineId ? simRuntime.machines.get(crane.targetMachineId) : null;
        if (!m) {
          crane.phase = 'IDLE';
          crane.targetMachineId = null;
        } else {
          const stepXZ = crane.speedXZ * dt;
          const stepY = crane.speedY * dt;

          if (crane.phase === 'MOVE_TO_PICKUP') {
            crane.x = moveTowards(crane.x, crane.pickupPos.x, stepXZ);
            crane.z = moveTowards(crane.z, crane.pickupPos.z, stepXZ);
            crane.hookY = moveTowards(crane.hookY, crane.travelHookY, stepY);
            if (
              crane.x === crane.pickupPos.x &&
              crane.z === crane.pickupPos.z &&
              crane.hookY === crane.travelHookY
            ) {
              crane.phase = 'LOWER_PICKUP';
              crane.statusText = `Mengambil ${m.type === 'heading' ? 'Wire Rod' : 'Blank Baut'}...`;
            }
          } else if (crane.phase === 'LOWER_PICKUP') {
            crane.hookY = moveTowards(crane.hookY, 2.0, stepY);
            if (crane.hookY === 2.0) {
              crane.payloadType = m.type;
              crane.phase = 'LIFT_PICKUP';
            }
          } else if (crane.phase === 'LIFT_PICKUP') {
            crane.hookY = moveTowards(crane.hookY, crane.travelHookY, stepY);
            if (crane.hookY === crane.travelHookY) {
              crane.phase = 'MOVE_TO_MACHINE';
              crane.statusText = `Mengantar ke ${m.id}`;
            }
          } else if (crane.phase === 'MOVE_TO_MACHINE') {
            crane.x = moveTowards(crane.x, crane.deliverPos.x, stepXZ);
            crane.z = moveTowards(crane.z, crane.deliverPos.z, stepXZ);
            if (crane.x === crane.deliverPos.x && crane.z === crane.deliverPos.z) {
              crane.phase = 'LOWER_DELIVER';
              crane.statusText = `Menurunkan bahan di ${m.id}`;
            }
          } else if (crane.phase === 'LOWER_DELIVER') {
            crane.hookY = moveTowards(crane.hookY, 2.05, stepY);
            if (crane.hookY === 2.05) {
              crane.payloadType = null;
              m.stock = 100;
              usePlantStore.setState((s) => ({ craneDeliveries: s.craneDeliveries + 1 }));
              crane.phase = 'LIFT_AFTER';
              crane.statusText = `Selesai suplai ${m.id} (100%)`;
            }
          } else if (crane.phase === 'LIFT_AFTER') {
            crane.hookY = moveTowards(crane.hookY, crane.travelHookY, stepY);
            if (crane.hookY === crane.travelHookY) {
              crane.targetMachineId = null;
              crane.phase = 'IDLE';
              crane.statusText = 'Siaga — Menunggu Antrean';
            }
          }
        }
      }

      const vx = dt > 0 ? (crane.x - crane.prevX) / dt : 0;
      const vz = dt > 0 ? (crane.z - crane.prevZ) / dt : 0;
      crane.prevX = crane.x;
      crane.prevZ = crane.z;
      const targetSwayZ = THREE.MathUtils.clamp(-vx * 0.006, -0.08, 0.08);
      const targetSwayX = THREE.MathUtils.clamp(vz * 0.006, -0.08, 0.08);
      crane.swayX += (targetSwayX - crane.swayX) * Math.min(1, dt * 6);
      crane.swayZ += (targetSwayZ - crane.swayZ) * Math.min(1, dt * 6);
    }

    if (prevPayloadRef.current !== crane.payloadType) {
      prevPayloadRef.current = crane.payloadType;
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
  });

  return (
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

        {/* Rounded Hook Block + Smooth Forged Hook + Plump Payload */}
        <group ref={hookBlockRef}>
          <mesh geometry={geos.hookBlock} material={hazardMat} />
          <mesh position={[0, -0.35, 0]} rotation={[0, 0, Math.PI * 0.8]} material={MATS.darkSteel}>
            <torusGeometry args={[0.17, 0.055, 14, 22, Math.PI * 1.4]} />
          </mesh>

          {payloadType && (
            <group position={[0, -0.84, 0]}>
              {payloadType === 'heading' ? (
                <group>
                  <mesh rotation={[Math.PI / 2, 0, 0]} material={MATS.wireCoil} castShadow>
                    <torusGeometry args={[0.55, 0.21, 16, 28]} />
                  </mesh>
                  <mesh geometry={geos.coilStrap} material={MATS.darkSteel} />
                </group>
              ) : (
                <group>
                  <mesh geometry={geos.payloadTote} material={MATS.toteBlue} castShadow />
                  <mesh position={[0, 0.34, 0]} geometry={geos.payloadFill} material={MATS.silverMetal} />
                </group>
              )}
            </group>
          )}
        </group>
      </group>
    </group>
  );
}
