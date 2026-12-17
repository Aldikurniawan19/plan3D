import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  getBoxTagTexture,
  getConcreteFloorTexture,
  getCorrugatedBumpTexture,
  getEpoxyFloorTexture,
  getHazardStripeTexture,
  getHmiScreenTexture,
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
    color: 0xb0bcc9,
    roughness: 0.26,
    metalness: 0.76,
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
    color: 0x1f9670,
    roughness: 0.32,
    metalness: 0.12,
    clearcoat: 0.68,
    clearcoatRoughness: 0.2,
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
    color: 0x3b82f6,
    roughness: 0.34,
    metalness: 0.1,
    clearcoat: 0.55,
    clearcoatRoughness: 0.24,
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
  const pts = [
    new THREE.Vector2(0.01, -0.22),
    new THREE.Vector2(0.32, -0.22),
    new THREE.Vector2(0.41, -0.15),
    new THREE.Vector2(0.46, -0.02),
    new THREE.Vector2(0.54, 0.12),
    new THREE.Vector2(0.57, 0.21),
    new THREE.Vector2(0.53, 0.24),
    new THREE.Vector2(0.48, 0.20),
    new THREE.Vector2(0.42, 0.04),
    new THREE.Vector2(0.32, -0.10),
    new THREE.Vector2(0.14, -0.11),
    new THREE.Vector2(0.01, -0.05),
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

export const GEOS = {
  hdBase: getRoundedBox(2.62, 0.44, 1.66, 0.11, 3),
  hdBody: getRoundedBox(2.44, 1.2, 1.5, 0.18, 3),
  hdHood: getRoundedBox(1.56, 0.42, 1.24, 0.14, 3),
  hdArm: getRoundedBox(1.12, 0.22, 0.34, 0.08, 2),
  hdWireArc: createWireFeedArcGeometry(),

  rlBase: getRoundedBox(3.36, 0.46, 1.72, 0.11, 3),
  rlBody: getRoundedBox(3.2, 1.16, 1.58, 0.18, 3),
  rlBowl: createVibratoryBowlGeometry(),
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
  andonSeg: new THREE.CapsuleGeometry(0.085, 0.06, 6, 12),
  andonCap: new THREE.SphereGeometry(0.095, 12, 10),
};
