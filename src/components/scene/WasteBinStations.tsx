import { memo, useMemo, useState } from 'react';
import { ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { usePlantStore } from '../../store/usePlantStore';
import { GeometryPart, mergeTransformedGeometries } from '../../three/geometryUtils';
import { MATS, getRoundedBox } from '../../three/materials';
import { getTrashBinLabelTexture } from '../../three/textures';

interface WasteBinGeos {
  redBinBody: THREE.BufferGeometry;
  yellowBinBody: THREE.BufferGeometry;
  wheelsAndHardware: THREE.BufferGeometry;
  floorYellowFrame: THREE.BufferGeometry;
  labelPlaneB3: THREE.BufferGeometry;
  labelPlaneRecycle: THREE.BufferGeometry;
  singleHighlightFrame: THREE.BufferGeometry;
}

let cachedWasteBinGeos: WasteBinGeos | null = null;

function createTaperedWheelieBodyGeo(
  topW: number,
  topD: number,
  botW: number,
  botD: number,
  h: number
): THREE.BufferGeometry {
  const geo = new RoundedBoxGeometry(1, h, 1, 2, 0.08);
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = THREE.MathUtils.clamp((y + h * 0.5) / h, 0, 1);
    const wx = THREE.MathUtils.lerp(botW, topW, t);
    const wz = THREE.MathUtils.lerp(botD, topD, t);
    pos.setXYZ(i, x * wx, y, z * wz);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function appendSingleWheelieBin(
  bodyTarget: GeometryPart[],
  hardwareTarget: GeometryPart[],
  cx: number
) {
  // Tapered 240L plastic wheelie bin body (narrower at bottom, wider at top like photo)
  const bodyGeo = createTaperedWheelieBodyGeo(0.5, 0.52, 0.39, 0.41, 0.84);
  const rimCollarGeo = getRoundedBox(0.56, 0.072, 0.58, 0.022, 2);
  const lidBaseGeo = getRoundedBox(0.54, 0.056, 0.56, 0.02, 2);
  const lidCrownGeo = getRoundedBox(0.46, 0.036, 0.46, 0.016, 2);
  const lidRibGeo = getRoundedBox(0.06, 0.026, 0.42, 0.008, 1);
  const handleArmGeo = getRoundedBox(0.04, 0.045, 0.1, 0.012, 1);
  const handleBarGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.44, 10);
  const wheelGeo = new THREE.CylinderGeometry(0.105, 0.105, 0.048, 16);
  const hubGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.054, 12);
  const axleGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.52, 8);

  bodyTarget.push(
    { geo: bodyGeo, pos: [cx, 0.44, 0] },
    // Molded upper rim lip collar
    { geo: rimCollarGeo, pos: [cx, 0.865, 0] },
    // Hinged molded top lid + top stiffening ribs
    { geo: lidBaseGeo, pos: [cx, 0.928, -0.004] },
    { geo: lidCrownGeo, pos: [cx, 0.962, -0.006] },
    { geo: lidRibGeo, pos: [cx - 0.15, 0.975, -0.006] },
    { geo: lidRibGeo, pos: [cx + 0.15, 0.975, -0.006] },
    // Rear lid hinge arms + integrated push handle bar
    { geo: handleArmGeo, pos: [cx - 0.19, 0.92, -0.3] },
    { geo: handleArmGeo, pos: [cx + 0.19, 0.92, -0.3] },
    { geo: handleBarGeo, pos: [cx, 0.92, -0.335], rot: [0, 0, Math.PI / 2] }
  );

  // Chunky black rear rubber wheels + axle peeking out on both lower sides
  hardwareTarget.push(
    { geo: wheelGeo, pos: [cx - 0.235, 0.105, -0.19], rot: [0, 0, Math.PI / 2] },
    { geo: wheelGeo, pos: [cx + 0.235, 0.105, -0.19], rot: [0, 0, Math.PI / 2] },
    { geo: hubGeo, pos: [cx - 0.235, 0.105, -0.19], rot: [0, 0, Math.PI / 2] },
    { geo: hubGeo, pos: [cx + 0.235, 0.105, -0.19], rot: [0, 0, Math.PI / 2] },
    { geo: axleGeo, pos: [cx, 0.105, -0.19], rot: [0, 0, Math.PI / 2] }
  );

  bodyGeo.dispose();
  handleBarGeo.dispose();
  wheelGeo.dispose();
  hubGeo.dispose();
  axleGeo.dispose();
}

function getWasteBinGeos(): WasteBinGeos {
  if (cachedWasteBinGeos) return cachedWasteBinGeos;

  const redParts: GeometryPart[] = [];
  const yellowBinParts: GeometryPart[] = [];
  const hardwareParts: GeometryPart[] = [];

  const leftX = -0.4; // B3 Red bin bay
  const rightX = 0.4; // RECYCLE Yellow bin bay

  appendSingleWheelieBin(redParts, hardwareParts, leftX);
  appendSingleWheelieBin(yellowBinParts, hardwareParts, rightX);

  // Twin-compartment yellow floor marking frame (exact 2-box yellow outline with shared center divider)
  const fw = 1.66;
  const fd = 0.94;
  const thick = 0.075;
  const barX = getRoundedBox(fw, 0.024, thick, 0.008, 1);
  const barZ = getRoundedBox(thick, 0.024, fd - thick * 2, 0.008, 1);
  const floorYellowFrame = mergeTransformedGeometries([
    { geo: barX, pos: [0, 0.015, -fd / 2 + thick / 2] },
    { geo: barX, pos: [0, 0.015, fd / 2 - thick / 2] },
    { geo: barZ, pos: [-fw / 2 + thick / 2, 0.015, 0] },
    { geo: barZ, pos: [0, 0.015, 0] },
    { geo: barZ, pos: [fw / 2 - thick / 2, 0.015, 0] },
  ]);

  // Single-compartment highlight outline for hovered / active clicked bin
  const hw = 0.72;
  const hd = 0.78;
  const hThick = 0.04;
  const hBarX = getRoundedBox(hw, 0.028, hThick, 0.008, 1);
  const hBarZ = getRoundedBox(hThick, 0.028, hd - hThick * 2, 0.008, 1);
  const singleHighlightFrame = mergeTransformedGeometries([
    { geo: hBarX, pos: [0, 0.022, -hd / 2 + hThick / 2] },
    { geo: hBarX, pos: [0, 0.022, hd / 2 - hThick / 2] },
    { geo: hBarZ, pos: [-hw / 2 + hThick / 2, 0.022, 0] },
    { geo: hBarZ, pos: [hw / 2 - hThick / 2, 0.022, 0] },
  ]);

  // Sloped front label planes hugging the outward-tapered front wall cleanly (+X rot leans top toward +Z)
  const slopeAngle = Math.atan2((0.52 - 0.41) * 0.5, 0.84);
  const rawLabelPlane = new THREE.PlaneGeometry(0.35, 0.35);
  const labelPlaneB3 = mergeTransformedGeometries([
    { geo: rawLabelPlane, pos: [leftX, 0.56, 0.246], rot: [slopeAngle, 0, 0] },
  ]);
  const labelPlaneRecycle = mergeTransformedGeometries([
    { geo: rawLabelPlane, pos: [rightX, 0.54, 0.245], rot: [slopeAngle, 0, 0] },
  ]);
  rawLabelPlane.dispose();

  cachedWasteBinGeos = {
    redBinBody: mergeTransformedGeometries(redParts),
    yellowBinBody: mergeTransformedGeometries(yellowBinParts),
    wheelsAndHardware: mergeTransformedGeometries(hardwareParts),
    floorYellowFrame,
    labelPlaneB3,
    labelPlaneRecycle,
    singleHighlightFrame,
  };

  return cachedWasteBinGeos;
}

const BIN_STATION_LOCATIONS: Array<{
  id: 'waste-hd' | 'waste-rl1';
  pos: [number, number, number];
  rotY: number;
}> = [
  // Line Cold Heading (beside HD-1 3 blue boxes along North cross-road with generous ~2m clearance)
  { id: 'waste-hd', pos: [-10.35, 0, -13.36], rotY: Math.PI },
  // Line Thread Rolling (single front-corner station beside RL-11 output box near main aisle)
  { id: 'waste-rl1', pos: [4.55, 0, -13.36], rotY: Math.PI },
];

/**
 * Interactive Industrial Twin Wheeled Waste Bin Stations (Red B3 + Yellow RECYCLE) in a twin-bay
 * yellow floor frame placed along the North cross-road side of every production line.
 * Clicking either bin smoothly focuses the camera and opens the waste-sorting guide modal.
 */
export const WasteBinStations = memo(function WasteBinStations() {
  const geos = useMemo(() => getWasteBinGeos(), []);
  const b3Tex = useMemo(() => getTrashBinLabelTexture('b3'), []);
  const recycleTex = useMemo(() => getTrashBinLabelTexture('recycle'), []);

  const wasteBinSelection = usePlantStore((s) => s.wasteBinSelection);
  const openWasteBin = usePlantStore((s) => s.openWasteBin);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const handleClick = (
    e: ThreeEvent<MouseEvent>,
    stationId: 'waste-hd' | 'waste-rl1',
    bin: 'b3' | 'recycle'
  ) => {
    e.stopPropagation();
    openWasteBin(stationId, bin);
  };

  const handlePointerOver = (e: ThreeEvent<PointerEvent>, key: string) => {
    e.stopPropagation();
    setHoveredKey(key);
    document.body.style.cursor = 'pointer';
  };

  const handlePointerOut = () => {
    setHoveredKey(null);
    document.body.style.cursor = 'auto';
  };

  return (
    <group name="waste-bin-stations">
      {BIN_STATION_LOCATIONS.map((station) => {
        const b3Key = `${station.id}-b3`;
        const recKey = `${station.id}-recycle`;
        const b3Active =
          wasteBinSelection?.stationId === station.id && wasteBinSelection.bin === 'b3';
        const recActive =
          wasteBinSelection?.stationId === station.id && wasteBinSelection.bin === 'recycle';

        return (
          <group key={station.id} position={station.pos} rotation={[0, station.rotY, 0]}>
            {/* Twin-compartment yellow floor safety frame */}
            <mesh geometry={geos.floorYellowFrame} material={MATS.safetyYellow} receiveShadow />

            {/* Subtle active/hover glow rings for Red B3 and Yellow RECYCLE bins */}
            {(b3Active || hoveredKey === b3Key) && (
              <mesh position={[-0.4, 0, 0]} geometry={geos.singleHighlightFrame}>
                <meshBasicMaterial color={b3Active ? 0xef4444 : 0xfca5a5} />
              </mesh>
            )}
            {(recActive || hoveredKey === recKey) && (
              <mesh position={[0.4, 0, 0]} geometry={geos.singleHighlightFrame}>
                <meshBasicMaterial color={recActive ? 0x38bdf8 : 0xfde047} />
              </mesh>
            )}

            {/* Red B3 Wheeled Waste Bin (clickable) */}
            <mesh
              geometry={geos.redBinBody}
              material={MATS.accentRed}
              castShadow
              receiveShadow
              onClick={(e) => handleClick(e, station.id, 'b3')}
              onPointerOver={(e) => handlePointerOver(e, b3Key)}
              onPointerOut={handlePointerOut}
            />
            <mesh
              geometry={geos.labelPlaneB3}
              onClick={(e) => handleClick(e, station.id, 'b3')}
              onPointerOver={(e) => handlePointerOver(e, b3Key)}
              onPointerOut={handlePointerOut}
            >
              <meshStandardMaterial map={b3Tex} transparent alphaTest={0.05} roughness={0.35} />
            </mesh>

            {/* Yellow RECYCLE Wheeled Waste Bin (clickable) */}
            <mesh
              geometry={geos.yellowBinBody}
              material={MATS.safetyYellow}
              castShadow
              receiveShadow
              onClick={(e) => handleClick(e, station.id, 'recycle')}
              onPointerOver={(e) => handlePointerOver(e, recKey)}
              onPointerOut={handlePointerOut}
            />
            <mesh
              geometry={geos.labelPlaneRecycle}
              onClick={(e) => handleClick(e, station.id, 'recycle')}
              onPointerOver={(e) => handlePointerOver(e, recKey)}
              onPointerOut={handlePointerOut}
            >
              <meshStandardMaterial map={recycleTex} transparent alphaTest={0.05} roughness={0.35} />
            </mesh>

            {/* Black rubber rear wheels & axles */}
            <mesh geometry={geos.wheelsAndHardware} material={MATS.darkSteel} castShadow />
          </group>
        );
      })}
    </group>
  );
});
