import { memo, useMemo } from 'react';
import * as THREE from 'three';
import { GeometryPart, mergeTransformedGeometries } from '../../three/geometryUtils';
import { MATS, getRoundedBox } from '../../three/materials';

// Column inner face (columns 0.46m wide centered at x = ±21.65)
const COL_FACE_X = 21.65 - 0.23;
// Every other side column in production zone (skip one column between) → 2 APAR per line
const APAR_Z = [-3.8, 13.0];

interface AparGeos {
  red: THREE.BufferGeometry;
  dark: THREE.BufferGeometry;
  chrome: THREE.BufferGeometry;
  gaugeFace: THREE.BufferGeometry;
  signPlane: THREE.BufferGeometry;
}

let cachedAparGeos: AparGeos | null = null;
let cachedSignTex: THREE.CanvasTexture | null = null;
let cachedGaugeTex: THREE.CanvasTexture | null = null;

function getAparSignTexture(): THREE.CanvasTexture {
  if (cachedSignTex) return cachedSignTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 320;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#DC2626';
  ctx.fillRect(0, 0, 256, 320);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 236, 300);

  // White extinguisher pictogram
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(98, 92, 60, 130, 18);
  ctx.fill();
  ctx.fillRect(112, 70, 32, 24);
  ctx.fillRect(140, 64, 40, 10);
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(110, 80);
  ctx.quadraticCurveTo(70, 90, 74, 150);
  ctx.stroke();

  // Flame
  ctx.beginPath();
  ctx.moveTo(196, 140);
  ctx.quadraticCurveTo(222, 170, 204, 206);
  ctx.quadraticCurveTo(186, 186, 196, 140);
  ctx.fill();

  ctx.font = '800 54px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('APAR', 128, 270);

  cachedSignTex = new THREE.CanvasTexture(c);
  cachedSignTex.colorSpace = THREE.SRGBColorSpace;
  cachedSignTex.anisotropy = 8;
  return cachedSignTex;
}

function getGaugeTexture(): THREE.CanvasTexture {
  if (cachedGaugeTex) return cachedGaugeTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#F8FAFC';
  ctx.beginPath();
  ctx.arc(64, 64, 62, 0, Math.PI * 2);
  ctx.fill();
  // Red / green / red zones
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#DC2626';
  ctx.beginPath();
  ctx.arc(64, 64, 44, Math.PI * 0.8, Math.PI * 1.15);
  ctx.stroke();
  ctx.strokeStyle = '#16A34A';
  ctx.beginPath();
  ctx.arc(64, 64, 44, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
  ctx.strokeStyle = '#DC2626';
  ctx.beginPath();
  ctx.arc(64, 64, 44, Math.PI * 1.85, Math.PI * 2.2);
  ctx.stroke();
  // Needle in green zone
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(64, 64);
  ctx.lineTo(64 + Math.cos(Math.PI * 1.5) * 40, 64 + Math.sin(Math.PI * 1.5) * 40);
  ctx.stroke();
  cachedGaugeTex = new THREE.CanvasTexture(c);
  cachedGaugeTex.colorSpace = THREE.SRGBColorSpace;
  return cachedGaugeTex;
}

/**
 * Local space: column face at z = 0, APAR protrudes toward +Z.
 */
function getAparGeos(): AparGeos {
  if (cachedAparGeos) return cachedAparGeos;

  const redParts: GeometryPart[] = [];
  const darkParts: GeometryPart[] = [];
  const chromeParts: GeometryPart[] = [];

  const R = 0.085;
  const bodyH = 0.46;
  const cz = 0.06 + R; // cylinder axis distance from column face
  const bodyBottomY = 1.55; // Elevated clearly on side column so APAR & sign stay visible above machines
  const bodyCenterY = bodyBottomY + bodyH / 2;
  const topY = bodyBottomY + bodyH;

  // Red cylinder + domed shoulder + rounded base
  const bodyGeo = new THREE.CylinderGeometry(R, R, bodyH, 24);
  const domeGeo = new THREE.SphereGeometry(R, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  const baseGeo = new THREE.SphereGeometry(R, 24, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  redParts.push(
    { geo: bodyGeo, pos: [0, bodyCenterY, cz] },
    { geo: domeGeo, pos: [0, topY, cz], scale: [1, 0.55, 1] },
    { geo: baseGeo, pos: [0, bodyBottomY, cz], scale: [1, 0.25, 1] }
  );

  // Black rubber foot ring
  const footGeo = new THREE.CylinderGeometry(R * 1.02, R * 1.02, 0.04, 24);
  darkParts.push({ geo: footGeo, pos: [0, bodyBottomY + 0.01, cz] });

  // Valve head (chrome neck + black valve body)
  const neckGeo = new THREE.CylinderGeometry(0.022, 0.026, 0.05, 12);
  chromeParts.push({ geo: neckGeo, pos: [0, topY + 0.065, cz] });
  const valveGeo = getRoundedBox(0.06, 0.05, 0.05, 0.012, 2);
  darkParts.push({ geo: valveGeo, pos: [0, topY + 0.11, cz] });

  // Carry handle (bottom) + squeeze lever (top), both chrome
  const handleGeo = getRoundedBox(0.16, 0.014, 0.034, 0.006, 1);
  chromeParts.push(
    { geo: handleGeo, pos: [0.05, topY + 0.1, cz], rot: [0, 0, -0.08] },
    { geo: handleGeo, pos: [0.055, topY + 0.145, cz], rot: [0, 0, 0.22] }
  );
  // Yellow-ish safety pin ring (use red mat seal tag) – small chrome ring
  const pinGeo = new THREE.TorusGeometry(0.014, 0.003, 6, 12);
  chromeParts.push({ geo: pinGeo, pos: [-0.04, topY + 0.12, cz + 0.02] });

  // Black hose curving down the side + nozzle
  const hoseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.03, topY + 0.1, cz),
    new THREE.Vector3(-0.1, topY + 0.05, cz + 0.02),
    new THREE.Vector3(-0.105, topY - 0.15, cz + 0.03),
    new THREE.Vector3(-0.095, bodyBottomY + 0.12, cz + 0.035),
  ]);
  const hoseGeo = new THREE.TubeGeometry(hoseCurve, 20, 0.011, 8, false);
  darkParts.push({ geo: hoseGeo });
  const nozzleGeo = new THREE.CylinderGeometry(0.012, 0.018, 0.07, 10);
  darkParts.push({ geo: nozzleGeo, pos: [-0.095, bodyBottomY + 0.08, cz + 0.035] });

  // Hose clip on body
  const clipGeo = getRoundedBox(0.03, 0.03, 0.02, 0.005, 1);
  darkParts.push({ geo: clipGeo, pos: [-0.088, bodyBottomY + 0.14, cz + 0.03] });

  // Instruction label band (white-ish via chrome? use dark band + gauge)
  // Pressure gauge
  const gaugeRim = new THREE.CylinderGeometry(0.024, 0.024, 0.016, 16);
  chromeParts.push({ geo: gaugeRim, pos: [0.03, topY + 0.11, cz + 0.03], rot: [Math.PI / 2, 0, 0] });

  // Wall bracket: back plate on column + strap around body + hook
  const plateGeo = getRoundedBox(0.12, 0.34, 0.012, 0.004, 1);
  darkParts.push({ geo: plateGeo, pos: [0, bodyCenterY + 0.08, 0.006] });
  const armGeo = getRoundedBox(0.03, 0.03, 0.07, 0.006, 1);
  darkParts.push({ geo: armGeo, pos: [0, topY - 0.02, 0.04] });
  const strapGeo = new THREE.TorusGeometry(R + 0.005, 0.008, 6, 28);
  darkParts.push({ geo: strapGeo, pos: [0, bodyCenterY - 0.04, cz], rot: [Math.PI / 2, 0, 0] });

  // Rigid thin backing plate for APAR wall sign above extinguisher
  const signBackGeo = getRoundedBox(0.26, 0.32, 0.012, 0.004, 1);
  darkParts.push({ geo: signBackGeo, pos: [0, topY + 0.42, 0.006] });

  // Gauge face plane
  const gaugeFace = new THREE.PlaneGeometry(0.042, 0.042);
  gaugeFace.translate(0.03, topY + 0.11, cz + 0.039);

  // Red APAR sign above (flush in front of backing plate)
  const signPlane = new THREE.PlaneGeometry(0.24, 0.3);
  signPlane.translate(0, topY + 0.42, 0.014);

  cachedAparGeos = {
    red: mergeTransformedGeometries(redParts),
    dark: mergeTransformedGeometries(darkParts),
    chrome: mergeTransformedGeometries(chromeParts),
    gaugeFace,
    signPlane,
  };

  bodyGeo.dispose();
  domeGeo.dispose();
  baseGeo.dispose();
  footGeo.dispose();
  neckGeo.dispose();
  pinGeo.dispose();
  hoseGeo.dispose();
  nozzleGeo.dispose();
  gaugeRim.dispose();
  strapGeo.dispose();

  return cachedAparGeos;
}

const STATIONS: { id: string; pos: [number, number, number]; rotY: number }[] = [
  // Line Cold Heading — West side columns (facing +X into the hall)
  ...APAR_Z.map((z, i) => ({ id: `apar-hd-${i}`, pos: [-COL_FACE_X, 0, z] as [number, number, number], rotY: Math.PI / 2 })),
  // Line Thread Rolling — East side columns (facing -X into the hall)
  ...APAR_Z.map((z, i) => ({ id: `apar-rl-${i}`, pos: [COL_FACE_X, 0, z] as [number, number, number], rotY: -Math.PI / 2 })),
];

export const FireExtinguisherStations = memo(function FireExtinguisherStations() {
  const geos = useMemo(() => getAparGeos(), []);
  const signTex = useMemo(() => getAparSignTexture(), []);
  const gaugeTex = useMemo(() => getGaugeTexture(), []);

  return (
    <group name="apar-stations">
      {STATIONS.map((s) => (
        <group key={s.id} position={s.pos} rotation={[0, s.rotY, 0]}>
          <mesh geometry={geos.red} material={MATS.accentRed} castShadow />
          <mesh geometry={geos.dark} material={MATS.darkSteel} castShadow />
          <mesh geometry={geos.chrome} material={MATS.chromeMetal} />
          <mesh geometry={geos.gaugeFace}>
            <meshStandardMaterial map={gaugeTex} roughness={0.3} />
          </mesh>
          <mesh geometry={geos.signPlane}>
            <meshStandardMaterial map={signTex} roughness={0.4} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
    </group>
  );
});
