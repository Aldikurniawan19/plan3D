import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { GeometryPart, mergeTransformedGeometries } from './geometryUtils';
import {
  getBoxTagTexture,
  getConcreteFloorTexture,
  getCorrugatedBumpTexture,
  getEpoxyFloorTexture,
  getHazardStripeTexture,
  getHmiScreenTexture,
  getRlControlPanelTexture,
  getWrappedCoil35kTexture,
} from './textures';

/**
 * Shared Pixar-styled PBR materials: rich saturated hues, satin-lacquer clearcoat,
 * smooth soft-touch metals and warm wood/epoxy surfaces.
 */
export const MATS = {
  floorProd: new THREE.MeshStandardMaterial({
    map: getEpoxyFloorTexture(),
    roughness: 0.44,
    metalness: 0.03,
  }),
  floorRaw: new THREE.MeshStandardMaterial({
    map: getConcreteFloorTexture(),
    roughness: 0.72,
    metalness: 0.03,
  }),
  aisleGrey: new THREE.MeshStandardMaterial({
    color: 0x6c7a89,
    roughness: 0.56,
    metalness: 0.05,
  }),
  safetyYellow: new THREE.MeshPhysicalMaterial({
    color: 0xfacc15,
    roughness: 0.34,
    metalness: 0.08,
    clearcoat: 0.45,
    clearcoatRoughness: 0.25,
  }),
  hazardStripe: new THREE.MeshPhysicalMaterial({
    map: getHazardStripeTexture(5),
    roughness: 0.42,
    metalness: 0.08,
    clearcoat: 0.35,
    clearcoatRoughness: 0.28,
  }),
  fenceYellow: new THREE.MeshPhysicalMaterial({
    color: 0xfbbf24,
    roughness: 0.3,
    metalness: 0.2,
    clearcoat: 0.6,
    clearcoatRoughness: 0.22,
  }),
  darkSteel: new THREE.MeshPhysicalMaterial({
    color: 0x262e3a,
    roughness: 0.42,
    metalness: 0.48,
    clearcoat: 0.28,
    clearcoatRoughness: 0.32,
  }),
  castIron: new THREE.MeshPhysicalMaterial({
    color: 0x303a49,
    roughness: 0.52,
    metalness: 0.38,
    clearcoat: 0.25,
    clearcoatRoughness: 0.36,
  }),
  steelBlue: new THREE.MeshPhysicalMaterial({
    color: 0x356299,
    roughness: 0.36,
    metalness: 0.36,
    clearcoat: 0.4,
    clearcoatRoughness: 0.26,
  }),
  silverMetal: new THREE.MeshStandardMaterial({
    color: 0xdce4ee,
    roughness: 0.24,
    metalness: 0.76,
  }),
  chromeMetal: new THREE.MeshStandardMaterial({
    color: 0xeef3f9,
    roughness: 0.16,
    metalness: 0.88,
  }),
  wireCoil: new THREE.MeshStandardMaterial({
    color: 0xc9d4e0,
    roughness: 0.22,
    metalness: 0.78,
  }),
  // Unified bright drawn steel wire rod color (matching Grade 35K material finish across all coils)
  wireCoil45k: new THREE.MeshStandardMaterial({
    color: 0xc9d4e0,
    roughness: 0.22,
    metalness: 0.78,
  }),
  wireCoil35k: new THREE.MeshStandardMaterial({
    color: 0xc9d4e0,
    roughness: 0.22,
    metalness: 0.78,
  }),
  // Wrapped Grade 35K coil (white crepe stretch wrap + warm kraft tape belt + red 35K tag)
  wrappedCoil35k: new THREE.MeshStandardMaterial({
    map: getWrappedCoil35kTexture(),
    roughness: 0.64,
    metalness: 0.04,
  }),
  // Tubular steel coil carrier ("kerir") industrial green & worn yellow finishes matching factory photo
  carrierGreen: new THREE.MeshPhysicalMaterial({
    color: 0x3a6e38,
    roughness: 0.44,
    metalness: 0.34,
    clearcoat: 0.28,
    clearcoatRoughness: 0.36,
  }),
  carrierYellow: new THREE.MeshPhysicalMaterial({
    color: 0xc9a028,
    roughness: 0.44,
    metalness: 0.3,
    clearcoat: 0.28,
    clearcoatRoughness: 0.36,
  }),
  carrierTopArch: new THREE.MeshStandardMaterial({
    color: 0x2a312c,
    roughness: 0.5,
    metalness: 0.52,
  }),
  grade45kBand: new THREE.MeshPhysicalMaterial({
    color: 0x2563eb,
    roughness: 0.34,
    metalness: 0.22,
    clearcoat: 0.55,
    clearcoatRoughness: 0.24,
  }),
  grade35kBand: new THREE.MeshPhysicalMaterial({
    color: 0x10b981,
    roughness: 0.34,
    metalness: 0.22,
    clearcoat: 0.55,
    clearcoatRoughness: 0.24,
  }),
  grade45kTag: new THREE.MeshStandardMaterial({
    map: getBoxTagTexture('45K', '#1D4ED8', '#FFFFFF'),
    roughness: 0.34,
    metalness: 0.04,
  }),
  grade35kTag: new THREE.MeshStandardMaterial({
    map: getBoxTagTexture('35K', '#047857', '#FFFFFF'),
    roughness: 0.34,
    metalness: 0.04,
  }),
  hdGreen: new THREE.MeshPhysicalMaterial({
    color: 0x26a662,
    roughness: 0.32,
    metalness: 0.12,
    clearcoat: 0.68,
    clearcoatRoughness: 0.2,
  }),
  hdRollGreen: new THREE.MeshPhysicalMaterial({
    color: 0x3bc97d,
    roughness: 0.34,
    metalness: 0.14,
    clearcoat: 0.58,
    clearcoatRoughness: 0.24,
  }),
  rlGreen: new THREE.MeshPhysicalMaterial({
    color: 0x4b943e,
    roughness: 0.34,
    metalness: 0.14,
    clearcoat: 0.62,
    clearcoatRoughness: 0.22,
  }),
  rlFlywheelOrange: new THREE.MeshPhysicalMaterial({
    color: 0xf06d14,
    roughness: 0.3,
    metalness: 0.18,
    clearcoat: 0.58,
    clearcoatRoughness: 0.2,
  }),
  coolantBlue: new THREE.MeshPhysicalMaterial({
    color: 0x1d4ed8,
    roughness: 0.28,
    metalness: 0.08,
    clearcoat: 0.68,
    clearcoatRoughness: 0.18,
  }),
  // Glossy translucent golden-amber cutting/lubricating oil flowing from coolant nozzle
  cuttingOil: new THREE.MeshPhysicalMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.28,
    roughness: 0.06,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.86,
    depthWrite: false,
  }),
  cuttingOilPool: new THREE.MeshPhysicalMaterial({
    color: 0xd97706,
    emissive: 0x92400e,
    emissiveIntensity: 0.16,
    roughness: 0.05,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
  }),
  rlControlFace: new THREE.MeshStandardMaterial({
    map: getRlControlPanelTexture(),
    roughness: 0.26,
    metalness: 0.05,
  }),
  accentRed: new THREE.MeshPhysicalMaterial({
    color: 0xe84142,
    roughness: 0.3,
    metalness: 0.14,
    clearcoat: 0.62,
    clearcoatRoughness: 0.2,
  }),
  panelWhite: new THREE.MeshPhysicalMaterial({
    color: 0xf6f8fb,
    roughness: 0.3,
    metalness: 0.06,
    clearcoat: 0.5,
    clearcoatRoughness: 0.24,
  }),
  // Glossy physical glass WITHOUT transmission (avoids full-scene extra render pass every frame!)
  glassPane: new THREE.MeshPhysicalMaterial({
    color: 0x93c5fd,
    roughness: 0.06,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    reflectivity: 0.9,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
  }),
  craneYellow: new THREE.MeshPhysicalMaterial({
    color: 0xfbbf24,
    roughness: 0.3,
    metalness: 0.24,
    clearcoat: 0.62,
    clearcoatRoughness: 0.22,
  }),
  toteBlue: new THREE.MeshPhysicalMaterial({
    color: 0x355fe0,
    roughness: 0.28,
    metalness: 0.08,
    clearcoat: 0.72,
    clearcoatRoughness: 0.18,
  }),
  polyboxGreen: new THREE.MeshPhysicalMaterial({
    color: 0x166534,
    roughness: 0.32,
    metalness: 0.06,
    clearcoat: 0.62,
    clearcoatRoughness: 0.22,
  }),
  polyboxSleeve: new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.38,
    metalness: 0.08,
  }),
  // Dark weathered industrial slatted wooden pallet (matching factory photo)
  palletWoodDark: new THREE.MeshStandardMaterial({
    color: 0x4b3b30,
    roughness: 0.82,
    metalness: 0.03,
  }),
  // Satin brushed industrial aluminum catch box for direct machine outputs (except NG)
  aluminumBox: new THREE.MeshPhysicalMaterial({
    color: 0xd8dfe8,
    roughness: 0.26,
    metalness: 0.86,
    clearcoat: 0.28,
    clearcoatRoughness: 0.26,
  }),
  goodTag: new THREE.MeshStandardMaterial({
    map: getBoxTagTexture('GOOD', '#1D4ED8', '#FFFFFF'),
    roughness: 0.35,
    metalness: 0.04,
  }),
  ngTag: new THREE.MeshStandardMaterial({
    map: getBoxTagTexture('NG', '#DC2626', '#FFFFFF'),
    roughness: 0.35,
    metalness: 0.04,
  }),
  operatorShirt: new THREE.MeshPhysicalMaterial({
    color: 0x2563eb,
    roughness: 0.62,
    metalness: 0.02,
    clearcoat: 0.14,
    clearcoatRoughness: 0.5,
  }),
  operatorCap: new THREE.MeshPhysicalMaterial({
    color: 0x1d4ed8,
    roughness: 0.58,
    metalness: 0.02,
    clearcoat: 0.16,
    clearcoatRoughness: 0.45,
  }),
  operatorNavy: new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.72,
    metalness: 0.02,
  }),
  operatorSkin: new THREE.MeshStandardMaterial({
    color: 0xf0be96,
    roughness: 0.64,
    metalness: 0.0,
  }),
  operatorVest: new THREE.MeshPhysicalMaterial({
    color: 0x84cc16,
    emissive: 0x65a30d,
    emissiveIntensity: 0.18,
    roughness: 0.48,
    metalness: 0.05,
    clearcoat: 0.2,
  }),
  operatorClipboard: new THREE.MeshStandardMaterial({
    color: 0xb47b47,
    roughness: 0.74,
    metalness: 0.0,
  }),
  curbConcrete: new THREE.MeshStandardMaterial({
    color: 0x414b59,
    roughness: 0.76,
    metalness: 0.04,
  }),
  roofPanel: new THREE.MeshStandardMaterial({
    color: 0xd5dee9,
    bumpMap: getCorrugatedBumpTexture(24, 2),
    bumpScale: 0.03,
    roughness: 0.5,
    metalness: 0.18,
    side: THREE.DoubleSide,
  }),
  skylight: new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0x7dd3fc,
    emissiveIntensity: 0.35,
    roughness: 0.18,
    transparent: true,
    opacity: 0.86,
  }),
  woodPallet: new THREE.MeshStandardMaterial({
    color: 0xc69763,
    roughness: 0.76,
    metalness: 0.0,
  }),
  rubberPad: new THREE.MeshStandardMaterial({
    color: 0x1e2530,
    roughness: 0.85,
    metalness: 0.04,
  }),
  hmiGreen: new THREE.MeshStandardMaterial({
    map: getHmiScreenTexture('#34D399'),
    emissive: 0x38bdf8,
    emissiveMap: getHmiScreenTexture('#34D399'),
    emissiveIntensity: 0.85,
    roughness: 0.18,
  }),
  hmiBlue: new THREE.MeshStandardMaterial({
    map: getHmiScreenTexture('#60A5FA'),
    emissive: 0x38bdf8,
    emissiveMap: getHmiScreenTexture('#60A5FA'),
    emissiveIntensity: 0.85,
    roughness: 0.18,
  }),
  corrugatedBumpWall: getCorrugatedBumpTexture(22, 1),
} as const;

/**
 * Shared Andon signal lamp materials (reused across all 36 machines instead of 108 unique materials).
 */
export const ANDON_MATS = {
  greenOn: new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x22c55e,
    emissiveIntensity: 2.1,
    roughness: 0.18,
    toneMapped: false,
  }),
  amberOn: new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 2.0,
    roughness: 0.18,
    toneMapped: false,
  }),
  redOn: new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 2.3,
    roughness: 0.18,
    toneMapped: false,
  }),
  off: new THREE.MeshStandardMaterial({
    color: 0x374151,
    emissive: 0x000000,
    emissiveIntensity: 0,
    roughness: 0.3,
  }),
};

/**
 * Cached RoundedBoxGeometry factory with balanced tessellation (3 segments for large hero shapes,
 * 2 segments for small details) so beveled silhouettes look silky smooth without excess triangles.
 */
const roundedBoxCache = new Map<string, THREE.BufferGeometry>();

export function getRoundedBox(
  w: number,
  h: number,
  d: number,
  radius = 0.08,
  segments = 3
): THREE.BufferGeometry {
  const safeR = Math.min(radius, w * 0.42, h * 0.42, d * 0.42);
  const clampedSegs = Math.min(segments, 3);
  const key = `${w.toFixed(3)}_${h.toFixed(3)}_${d.toFixed(3)}_${safeR.toFixed(3)}_${clampedSegs}`;
  const hit = roundedBoxCache.get(key);
  if (hit) return hit;

  const geo = new RoundedBoxGeometry(w, h, d, clampedSegs, safeR);
  roundedBoxCache.set(key, geo);
  return geo;
}

function createVibratoryBowlGeometry(): THREE.LatheGeometry {
  // Cylindrical stainless-steel vibratory hopper bowl with thick stepped top rim (matching reference photo)
  const pts = [
    new THREE.Vector2(0.01, -0.22),
    new THREE.Vector2(0.39, -0.22),
    new THREE.Vector2(0.41, -0.18),
    new THREE.Vector2(0.41, 0.12),
    new THREE.Vector2(0.49, 0.14),
    new THREE.Vector2(0.51, 0.21),
    new THREE.Vector2(0.48, 0.25),
    new THREE.Vector2(0.42, 0.25),
    new THREE.Vector2(0.37, 0.14),
    new THREE.Vector2(0.35, -0.08),
    new THREE.Vector2(0.15, -0.1),
    new THREE.Vector2(0.01, -0.04),
  ];
  return new THREE.LatheGeometry(pts, 28);
}

function createRlCatchPanGeometry(): THREE.LatheGeometry {
  // Wide flared green saucer catch pan seated underneath the stainless vibratory hopper bowl
  const pts = [
    new THREE.Vector2(0.01, -0.05),
    new THREE.Vector2(0.45, -0.05),
    new THREE.Vector2(0.65, 0.08),
    new THREE.Vector2(0.69, 0.13),
    new THREE.Vector2(0.65, 0.15),
    new THREE.Vector2(0.6, 0.1),
    new THREE.Vector2(0.42, 0.0),
    new THREE.Vector2(0.01, 0.0),
  ];
  return new THREE.LatheGeometry(pts, 28);
}

function createBellLampShadeGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.01, 0.22),
    new THREE.Vector2(0.18, 0.22),
    new THREE.Vector2(0.28, 0.14),
    new THREE.Vector2(0.44, 0.02),
    new THREE.Vector2(0.58, -0.12),
    new THREE.Vector2(0.61, -0.17),
    new THREE.Vector2(0.56, -0.18),
    new THREE.Vector2(0.40, -0.05),
    new THREE.Vector2(0.01, 0.12),
  ];
  return new THREE.LatheGeometry(pts, 20);
}

function createWireFeedArcGeometry(): THREE.TubeGeometry {
  // Smooth steel wire feeding from the West rolling/coil stand (x = -6.6) past the Good boxes into the Cold Heading feeder (x = -1.45)
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-6.6, 0.92, 0.64),
    new THREE.Vector3(-5.2, 1.38, 0.62),
    new THREE.Vector3(-3.3, 1.44, 0.6),
    new THREE.Vector3(-1.42, 1.24, 0.58),
  ]);
  return new THREE.TubeGeometry(curve, 26, 0.032, 8, false);
}

function createSelectionRectFrameGeometry(w: number, d: number, border = 0.16): THREE.BufferGeometry {
  const hw = w / 2;
  const hd = d / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hd);
  shape.lineTo(hw, -hd);
  shape.lineTo(hw, hd);
  shape.lineTo(-hw, hd);
  shape.closePath();

  const hole = new THREE.Path();
  const ihw = hw - border;
  const ihd = hd - border;
  hole.moveTo(-ihw, -ihd);
  hole.lineTo(ihw, -ihd);
  hole.lineTo(ihw, ihd);
  hole.lineTo(-ihw, ihd);
  hole.closePath();
  shape.holes.push(hole);

  return new THREE.ShapeGeometry(shape);
}

function createGooseneckConduitGeometry(): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.22, 1.5, -0.62),
    new THREE.Vector3(0.22, 2.22, -0.62),
    new THREE.Vector3(0.22, 2.42, -0.48),
    new THREE.Vector3(0.22, 2.32, -0.34),
  ]);
  return new THREE.TubeGeometry(curve, 14, 0.052, 8, false);
}

/**
 * Multi-strand stacked steel wire rod coil bundle (replaces smooth single donut):
 * 3 concentric radial rings x stacked vertical circular turns with slight organic wind stagger
 * so every circular steel rod loop catches crisp specular highlights and grooves.
 * Oriented upright around the Y axis (rings flat in XZ plane).
 */
function createCoiledWireBundleGeometry(
  innerR: number,
  midR: number,
  outerR: number,
  wireR: number,
  turnsPerRing: number,
  verticalStep: number,
  anchorBottom = false
): THREE.BufferGeometry {
  const parts: GeometryPart[] = [];
  const tempGeos: THREE.BufferGeometry[] = [];
  const radii = [innerR, midR, outerR];
  const totalH = (turnsPerRing - 1) * verticalStep;
  const baseY = anchorBottom ? wireR : -totalH / 2;

  for (let rIdx = 0; rIdx < radii.length; rIdx++) {
    const r = radii[rIdx];
    const loopGeo = new THREE.TorusGeometry(r, wireR, 6, 20);
    tempGeos.push(loopGeo);

    for (let t = 0; t < turnsPerRing; t++) {
      // Slight radial stagger between odd/even layers so strands visually nest like wound steel wire
      const staggerY = rIdx === 1 ? verticalStep * 0.32 : 0;
      const y = baseY + t * verticalStep + staggerY;
      const tiltX = ((t * 7 + rIdx * 3) % 5 - 2) * 0.011;
      const tiltZ = ((t * 5 + rIdx * 11) % 5 - 2) * 0.011;
      const offX = ((t + rIdx) % 2 === 0 ? 1 : -1) * 0.012;
      const offZ = ((t * 2 + rIdx) % 3 - 1) * 0.012;
      parts.push({
        geo: loopGeo,
        pos: [offX, y, offZ],
        rot: [Math.PI / 2 + tiltX, 0, tiltZ],
      });
    }
  }

  // Two top accent winding turns slightly tilted so top surface reads clearly as continuous wound rod
  const topR1 = new THREE.TorusGeometry((innerR + midR) * 0.5, wireR * 0.94, 6, 20);
  const topR2 = new THREE.TorusGeometry((midR + outerR) * 0.5, wireR * 0.94, 6, 20);
  tempGeos.push(topR1, topR2);
  const topY = baseY + totalH + verticalStep * 0.55;
  parts.push({ geo: topR1, pos: [0.015, topY, -0.01], rot: [Math.PI / 2 + 0.032, 0, -0.02] });
  parts.push({ geo: topR2, pos: [-0.015, topY - 0.012, 0.015], rot: [Math.PI / 2 - 0.028, 0, 0.03] });

  const merged = mergeTransformedGeometries(parts);
  for (const g of tempGeos) g.dispose();
  return merged;
}

/**
 * 4 radial steel binding straps wrapping cleanly around the cross-section of a wire coil bundle.
 */
function createCoilStrapsGeometry(midR: number, bundleHalfWidth: number, bundleHalfHeight: number): THREE.BufferGeometry {
  const strapLoop = new THREE.TorusGeometry(1, 0.095, 6, 14);
  const parts: GeometryPart[] = [];
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2;
    const cx = Math.cos(ang) * midR;
    const cz = Math.sin(ang) * midR;
    parts.push({
      geo: strapLoop,
      pos: [cx, 0.02, cz],
      rot: [0, -ang, 0],
      scale: [bundleHalfWidth, bundleHalfHeight, 0.24],
    });
  }
  const merged = mergeTransformedGeometries(parts);
  strapLoop.dispose();
  return merged;
}

/**
 * Industrial tubular steel coil carrier ("kerir") matching the factory photo:
 * circular base ring, 4 radial spoke bars, inner hub ring, and 2 crossing
 * inverted-U tubular lifting arches rising cleanly inside the coil bore.
 * Bottom sits strictly at y = 0; top arches peak at y = 2.60 m.
 */
function createCoilCarrierGeometry(): THREE.BufferGeometry {
  const parts: GeometryPart[] = [];
  const tempGeos: THREE.BufferGeometry[] = [];

  const baseRing = new THREE.TorusGeometry(0.98, 0.044, 8, 28);
  const innerRing = new THREE.TorusGeometry(0.34, 0.036, 8, 18);
  const spokeBar = new THREE.CylinderGeometry(0.034, 0.034, 0.66, 8);
  tempGeos.push(baseRing, innerRing, spokeBar);

  parts.push(
    { geo: baseRing, pos: [0, 0.044, 0], rot: [Math.PI / 2, 0, 0] },
    { geo: innerRing, pos: [0, 0.048, 0], rot: [Math.PI / 2, 0, 0] }
  );

  // 4 radial spoke arms joining inner stem ring (r=0.34) to outer base ring (r=0.98)
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2;
    const midR = 0.66;
    parts.push({
      geo: spokeBar,
      pos: [Math.cos(ang) * midR, 0.048, Math.sin(ang) * midR],
      rot: [0, -ang, Math.PI / 2],
    });
  }

  // 2 crossing inverted-U tubular steel lifting arches (4 vertical stems inside coil bore)
  const makeArch = (alongZ: boolean, peakY: number): THREE.TubeGeometry => {
    const r = 0.34;
    const shoulderY = peakY - r;
    const pts: THREE.Vector3[] = [
      new THREE.Vector3(alongZ ? 0 : -r, 0.048, alongZ ? -r : 0),
      new THREE.Vector3(alongZ ? 0 : -r, shoulderY * 0.5, alongZ ? -r : 0),
      new THREE.Vector3(alongZ ? 0 : -r, shoulderY, alongZ ? -r : 0),
    ];
    for (let s = 1; s <= 7; s++) {
      const a = Math.PI - (s / 8) * Math.PI;
      const d = Math.cos(a) * r;
      const y = shoulderY + Math.sin(a) * r;
      pts.push(new THREE.Vector3(alongZ ? 0 : d, y, alongZ ? d : 0));
    }
    pts.push(
      new THREE.Vector3(alongZ ? 0 : r, shoulderY, alongZ ? r : 0),
      new THREE.Vector3(alongZ ? 0 : r, shoulderY * 0.5, alongZ ? r : 0),
      new THREE.Vector3(alongZ ? 0 : r, 0.048, alongZ ? r : 0)
    );
    const curve = new THREE.CatmullRomCurve3(pts);
    return new THREE.TubeGeometry(curve, 28, 0.038, 8, false);
  };

  const archX = makeArch(false, 2.6);
  const archZ = makeArch(true, 2.58);
  tempGeos.push(archX, archZ);
  parts.push({ geo: archX }, { geo: archZ });

  const merged = mergeTransformedGeometries(parts);
  for (const g of tempGeos) g.dispose();
  return merged;
}

/**
 * Dark worn top arch saddle sleeve where the overhead crane hook lifts the carrier.
 */
function createCarrierArchCapGeometry(): THREE.BufferGeometry {
  const cap = new THREE.TorusGeometry(0.11, 0.042, 6, 12, Math.PI);
  const merged = mergeTransformedGeometries([
    { geo: cap, pos: [0, 2.51, 0], rot: [0, 0, 0] },
    { geo: cap, pos: [0, 2.49, 0], rot: [0, Math.PI / 2, 0] },
  ]);
  cap.dispose();
  return merged;
}

/**
 * Plump pillowy wrapped Grade 35K wire rod coil with symmetrical LatheGeometry UVs
 * so v = 0.5 sits strictly centered along the outer equator (for kraft tape + red 35K label).
 * Height = 0.30m (-0.15 .. +0.15), innerR = 0.50m (clears carrier stems), outerR = 0.94m.
 */
function createWrappedCoil35kGeometry(): THREE.BufferGeometry {
  // 13 evenly spaced profile vertices around the coil cross-section (index 6 = outer equator v = 0.5)
  const pts = [
    new THREE.Vector2(0.495, 0.0),    // 0 (v=0.00): inner bore seam
    new THREE.Vector2(0.525, -0.115), // 1 (v=0.08): inner lower curve
    new THREE.Vector2(0.62, -0.148),  // 2 (v=0.17): bottom inner
    new THREE.Vector2(0.76, -0.15),   // 3 (v=0.25): bottom flat
    new THREE.Vector2(0.885, -0.128), // 4 (v=0.33): outer lower bevel
    new THREE.Vector2(0.932, -0.068), // 5 (v=0.42): tape lower edge
    new THREE.Vector2(0.945, 0.0),    // 6 (v=0.50): OUTER EQUATOR
    new THREE.Vector2(0.932, 0.068),  // 7 (v=0.58): tape upper edge
    new THREE.Vector2(0.885, 0.128),  // 8 (v=0.67): outer upper bevel
    new THREE.Vector2(0.76, 0.15),    // 9 (v=0.75): top flat
    new THREE.Vector2(0.62, 0.148),   // 10 (v=0.83): top inner
    new THREE.Vector2(0.525, 0.115),  // 11 (v=0.92): inner upper curve
    new THREE.Vector2(0.495, 0.0),    // 12 (v=1.00): inner bore seam
  ];
  const geo = new THREE.LatheGeometry(pts, 32);
  geo.computeVertexNormals();
  return geo;
}

export const GEOS = {
  hdBase: getRoundedBox(2.62, 0.44, 1.66, 0.11, 3),
  hdBody: getRoundedBox(2.44, 1.2, 1.5, 0.18, 3),
  hdHood: getRoundedBox(1.56, 0.42, 1.24, 0.14, 3),
  hdArm: getRoundedBox(1.12, 0.22, 0.34, 0.08, 2),
  hdWireArc: createWireFeedArcGeometry(),

  rlBase: getRoundedBox(3.36, 0.46, 1.72, 0.11, 3),
  rlBody: getRoundedBox(3.2, 1.16, 1.58, 0.18, 3),
  rlBowl: createVibratoryBowlGeometry(),
  rlCatchPan: createRlCatchPanGeometry(),
  rlConduit: createGooseneckConduitGeometry(),

  bellShade: createBellLampShadeGeometry(),

  selectionRing: new THREE.RingGeometry(1.98, 2.22, 40),
  hoverRing: new THREE.RingGeometry(1.9, 2.06, 40),
  hdSelectionFrame: createSelectionRectFrameGeometry(16.6, 4.55, 0.18),
  hdHoverFrame: createSelectionRectFrameGeometry(16.4, 4.35, 0.13),
  rlSelectionFrame: createSelectionRectFrameGeometry(7.6, 3.35, 0.16),
  rlHoverFrame: createSelectionRectFrameGeometry(7.4, 3.15, 0.12),
  bayPadPlane: new THREE.PlaneGeometry(4.65, 2.95),
  hdBayPadPlane: new THREE.PlaneGeometry(16.4, 4.35),
  rlBayPadPlane: new THREE.PlaneGeometry(7.4, 3.15),
  badgePlane: new THREE.PlaneGeometry(1.28, 0.58),
  hdBadgePlane: new THREE.PlaneGeometry(1.68, 0.76),
  rlBadgePlane: new THREE.PlaneGeometry(1.46, 0.64),
  wireCoilTorus: new THREE.TorusGeometry(0.46, 0.19, 14, 24),
  hdWireCoilTorus: new THREE.TorusGeometry(0.84, 0.24, 14, 28),
  rawWireCoilTorus: new THREE.TorusGeometry(0.88, 0.27, 14, 26),
  // Detailed multi-strand wound & stacked wire rod bundles (upright around Y)
  rawWireCoilBundle: createCoiledWireBundleGeometry(0.64, 0.77, 0.9, 0.048, 4, 0.098, false),
  rawWireCoilStraps: createCoilStrapsGeometry(0.77, 0.195, 0.235),
  hdWireCoilBundle: createCoiledWireBundleGeometry(0.6, 0.74, 0.88, 0.046, 6, 0.095, true),
  // Tubular steel coil carrier ("kerir") & wrapped Grade 35K coil (white wrap + kraft tape + red 35K tag)
  coilCarrier: createCoilCarrierGeometry(),
  carrierArchCap: createCarrierArchCapGeometry(),
  wrappedCoil35k: createWrappedCoil35kGeometry(),
  andonSeg: new THREE.CapsuleGeometry(0.085, 0.06, 6, 12),
  andonCap: new THREE.SphereGeometry(0.095, 12, 10),
};
