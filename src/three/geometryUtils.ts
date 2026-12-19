import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface GeometryPart {
  geo: THREE.BufferGeometry;
  pos?: [number, number, number];
  rot?: [number, number, number];
  scale?: [number, number, number];
}

const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _pos = new THREE.Vector3();
const _scale = new THREE.Vector3();

/**
 * Normalizes attributes and merges multiple transformed geometries into a single
 * GPU buffer so static scene parts render in a single draw call.
 */
export function mergeTransformedGeometries(parts: GeometryPart[]): THREE.BufferGeometry {
  const normalized: THREE.BufferGeometry[] = [];

  for (const part of parts) {
    const g = part.geo.index ? part.geo.toNonIndexed() : part.geo.clone();

    if (part.pos || part.rot || part.scale) {
      const p = part.pos ?? [0, 0, 0];
      const r = part.rot ?? [0, 0, 0];
      const s = part.scale ?? [1, 1, 1];
      _pos.set(p[0], p[1], p[2]);
      _euler.set(r[0], r[1], r[2]);
      _quat.setFromEuler(_euler);
      _scale.set(s[0], s[1], s[2]);
      _mat4.compose(_pos, _quat, _scale);
      g.applyMatrix4(_mat4);
    }

    // Ensure matching attributes across all parts (position, normal, uv)
    if (!g.getAttribute('normal')) {
      g.computeVertexNormals();
    }
    if (!g.getAttribute('uv')) {
      const count = g.getAttribute('position').count;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }

    // Strip any extra attributes (e.g., tangent) to prevent merge mismatch
    for (const attrName of Object.keys(g.attributes)) {
      if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
        g.deleteAttribute(attrName);
      }
    }

    normalized.push(g);
  }

  const merged = mergeGeometries(normalized, false);
  for (const g of normalized) g.dispose();

  if (!merged) {
    throw new Error('Failed to merge geometries');
  }
  merged.computeBoundingSphere();
  return merged;
}

let cachedSingleHexBoltGeo: THREE.BufferGeometry | null = null;
let cachedMoundDomeGeo: THREE.BufferGeometry | null = null;
const binBoxGeoCache = new Map<string, THREE.BufferGeometry>();

function getBinBoxGeo(w: number, h: number, d: number, r = 0.012, segs = 1): THREE.BufferGeometry {
  const safeR = Math.min(r, w * 0.4, h * 0.4, d * 0.4);
  const key = `${w.toFixed(3)}_${h.toFixed(3)}_${d.toFixed(3)}_${safeR.toFixed(3)}_${segs}`;
  const hit = binBoxGeoCache.get(key);
  if (hit) return hit;
  const geo = new RoundedBoxGeometry(w, h, d, segs, safeR);
  binBoxGeoCache.set(key, geo);
  return geo;
}

export interface HollowBoltBinOptions {
  cx: number;
  bottomY: number;
  cz: number;
  w: number;
  h: number;
  d: number;
  wallT?: number;
  flangeOut?: number;
  ribCountX?: number;
  ribCountZ?: number;
  includeCornerPockets?: boolean;
}

export interface HollowBoltBinMetrics {
  innerW: number;
  innerD: number;
  floorTopY: number;
  topY: number;
}

/**
 * Appends a realistic open-top hollow rectangular/square industrial bolt container
 * (solid bottom floor, 4 full-height thick walls forming a deep interior cavity,
 * outward-flared molded top flange rim, exterior & interior reinforcing vertical ribs,
 * and subtle dark recessed corner stacking notches matching industrial plastic/steel bins).
 */
export function pushHollowBoltBinParts(
  bodyTarget: GeometryPart[],
  pocketTarget: GeometryPart[] | null,
  opts: HollowBoltBinOptions
): HollowBoltBinMetrics {
  const {
    cx,
    bottomY,
    cz,
    w,
    h,
    d,
    wallT = Math.min(0.044, Math.max(0.02, Math.min(w, d) * 0.068)),
    flangeOut = Math.min(0.032, Math.max(0.014, Math.min(w, d) * 0.048)),
    ribCountX = w >= 0.72 ? 2 : 1,
    ribCountZ = d >= 0.72 ? 2 : 1,
    includeCornerPockets = true,
  } = opts;

  const floorH = Math.min(0.044, h * 0.14);
  const rimH = Math.min(0.042, Math.max(0.022, h * 0.095));
  const rimW = wallT + flangeOut;
  const wallH = Math.max(0.05, h - floorH - rimH * 0.25);
  const wallCenterY = bottomY + floorH + wallH * 0.5;
  const rimCenterY = bottomY + h - rimH * 0.5;
  const topY = bottomY + h;
  const floorTopY = bottomY + floorH;

  // 1. Solid bin bottom floor
  const floorGeo = getBinBoxGeo(w, floorH, d, 0.012, 1);
  bodyTarget.push({ geo: floorGeo, pos: [cx, bottomY + floorH * 0.5, cz] });

  // 2. Four full-height rectangular walls creating a real deep interior cavity
  const wallXGeo = getBinBoxGeo(w, wallH, wallT, 0.01, 1);
  const wallZGeo = getBinBoxGeo(wallT, wallH, Math.max(0.02, d - wallT * 2 + 0.004), 0.01, 1);
  bodyTarget.push(
    { geo: wallXGeo, pos: [cx, wallCenterY, cz + d * 0.5 - wallT * 0.5] },
    { geo: wallXGeo, pos: [cx, wallCenterY, cz - d * 0.5 + wallT * 0.5] },
    { geo: wallZGeo, pos: [cx + w * 0.5 - wallT * 0.5, wallCenterY, cz] },
    { geo: wallZGeo, pos: [cx - w * 0.5 + wallT * 0.5, wallCenterY, cz] }
  );

  // 3. Open-center outward-flared molded top flange rim (4 perimeter bars — keeps cavity wide open!)
  const outerW = w + flangeOut * 2;
  const outerD = d + flangeOut * 2;
  const rimXGeo = getBinBoxGeo(outerW, rimH, rimW, 0.009, 1);
  const rimZGeo = getBinBoxGeo(rimW, rimH, Math.max(0.02, outerD - rimW * 2 + 0.004), 0.009, 1);
  bodyTarget.push(
    { geo: rimXGeo, pos: [cx, rimCenterY, cz + outerD * 0.5 - rimW * 0.5] },
    { geo: rimXGeo, pos: [cx, rimCenterY, cz - outerD * 0.5 + rimW * 0.5] },
    { geo: rimZGeo, pos: [cx + outerW * 0.5 - rimW * 0.5, rimCenterY, cz] },
    { geo: rimZGeo, pos: [cx - outerW * 0.5 + rimW * 0.5, rimCenterY, cz] }
  );

  // 4. Four corner vertical buttress pillars (exterior structural corners like molded crate bins)
  const cornerColSize = wallT + flangeOut * 0.72;
  const cornerColH = Math.max(0.04, h - rimH * 0.65);
  const cornerColGeo = getBinBoxGeo(cornerColSize, cornerColH, cornerColSize, 0.01, 1);
  const cornerOffX = w * 0.5 - wallT * 0.5 + flangeOut * 0.24;
  const cornerOffZ = d * 0.5 - wallT * 0.5 + flangeOut * 0.24;
  const cornerY = bottomY + cornerColH * 0.5;
  bodyTarget.push(
    { geo: cornerColGeo, pos: [cx - cornerOffX, cornerY, cz - cornerOffZ] },
    { geo: cornerColGeo, pos: [cx + cornerOffX, cornerY, cz - cornerOffZ] },
    { geo: cornerColGeo, pos: [cx - cornerOffX, cornerY, cz + cornerOffZ] },
    { geo: cornerColGeo, pos: [cx + cornerOffX, cornerY, cz + cornerOffZ] }
  );

  // 5. Molded vertical reinforcing ribs (exterior & interior walls catch realistic light bands)
  const ribW = Math.max(0.016, wallT * 0.68);
  const ribDepth = Math.max(0.012, flangeOut * 0.62);
  const extRibH = Math.max(0.04, h - rimH * 0.8);
  const extRibY = bottomY + extRibH * 0.5;
  const intRibH = Math.max(0.04, wallH * 0.88);
  const intRibY = bottomY + floorH + intRibH * 0.5;

  // Ribs along Front/Back (±Z) walls — positioned off-center so center stays clean for GOOD/NG tags
  const xRibOffsets =
    ribCountX >= 2 ? [-w * 0.26, w * 0.26] : w >= 0.42 ? [-w * 0.28, w * 0.28] : [];
  if (xRibOffsets.length > 0) {
    const extRibZGeo = getBinBoxGeo(ribW, extRibH, ribDepth, 0.005, 1);
    const intRibZGeo = getBinBoxGeo(ribW * 0.85, intRibH, ribDepth * 0.55, 0.004, 1);
    for (const rx of xRibOffsets) {
      bodyTarget.push(
        { geo: extRibZGeo, pos: [cx + rx, extRibY, cz + d * 0.5 + ribDepth * 0.35] },
        { geo: extRibZGeo, pos: [cx + rx, extRibY, cz - d * 0.5 - ribDepth * 0.35] },
        { geo: intRibZGeo, pos: [cx + rx, intRibY, cz + d * 0.5 - wallT - ribDepth * 0.16] },
        { geo: intRibZGeo, pos: [cx + rx, intRibY, cz - d * 0.5 + wallT + ribDepth * 0.16] }
      );
    }
  }

  // Ribs along Left/Right (±X) walls
  const zRibOffsets =
    ribCountZ >= 2 ? [-d * 0.26, d * 0.26] : d >= 0.42 ? [-d * 0.28, d * 0.28] : [];
  if (zRibOffsets.length > 0) {
    const extRibXGeo = getBinBoxGeo(ribDepth, extRibH, ribW, 0.005, 1);
    const intRibXGeo = getBinBoxGeo(ribDepth * 0.55, intRibH, ribW * 0.85, 0.004, 1);
    for (const rz of zRibOffsets) {
      bodyTarget.push(
        { geo: extRibXGeo, pos: [cx + w * 0.5 + ribDepth * 0.35, extRibY, cz + rz] },
        { geo: extRibXGeo, pos: [cx - w * 0.5 - ribDepth * 0.35, extRibY, cz + rz] },
        { geo: intRibXGeo, pos: [cx + w * 0.5 - wallT - ribDepth * 0.16, intRibY, cz + rz] },
        { geo: intRibXGeo, pos: [cx - w * 0.5 + wallT + ribDepth * 0.16, intRibY, cz + rz] }
      );
    }
  }

  // 6. Subtle recessed dark stacking notches on the 4 top flange corners (matches reference photo)
  if (includeCornerPockets && pocketTarget) {
    const pSize = Math.max(0.018, rimW * 0.52);
    const pGeo = getBinBoxGeo(pSize, 0.012, pSize, 0.003, 1);
    const px = outerW * 0.5 - rimW * 0.5;
    const pz = outerD * 0.5 - rimW * 0.5;
    const py = topY - 0.003;
    pocketTarget.push(
      { geo: pGeo, pos: [cx - px, py, cz - pz] },
      { geo: pGeo, pos: [cx + px, py, cz - pz] },
      { geo: pGeo, pos: [cx - px, py, cz + pz] },
      { geo: pGeo, pos: [cx + px, py, cz + pz] }
    );
  }

  return {
    innerW: Math.max(0.08, w - wallT * 2),
    innerD: Math.max(0.08, d - wallT * 2),
    floorTopY,
    topY,
  };
}

export interface WoodPalletOptions {
  cx: number;
  bottomY?: number;
  cz: number;
  w: number;
  d: number;
  h?: number;
  /** Which horizontal axis the top deck slats run along ('x' or 'z'). Defaults to the longer dimension. */
  slatAxis?: 'x' | 'z';
  slatCount?: number;
}

/**
 * Appends a realistic open slatted dark wooden industrial pallet (bottom runners,
 * 3 support stringer beams leaving open fork pockets underneath, and evenly spaced
 * top deck planks matching the factory photo). Returns the top deck Y surface height.
 */
export function pushWoodPalletParts(target: GeometryPart[], opts: WoodPalletOptions): number {
  const {
    cx,
    bottomY = 0.012,
    cz,
    w,
    d,
    h = 0.125,
    slatAxis = w >= d ? 'x' : 'z',
    slatCount,
  } = opts;

  const plankH = Math.min(0.026, h * 0.22);
  const baseH = Math.min(0.022, h * 0.18);
  const stringerH = Math.max(0.03, h - plankH - baseH);
  const topPlankY = bottomY + h - plankH * 0.5;
  const stringerY = bottomY + baseH + stringerH * 0.5;
  const baseRunnerY = bottomY + baseH * 0.5;

  const spanLen = slatAxis === 'x' ? w : d;
  const crossLen = slatAxis === 'x' ? d : w;
  const count = slatCount ?? (crossLen >= 0.85 ? 5 : crossLen >= 0.58 ? 4 : 3);
  const gap = Math.min(0.042, crossLen * 0.055);
  const slatW = Math.max(0.04, (crossLen - gap * (count - 1)) / count);
  const runnerT = Math.min(0.068, Math.max(0.04, spanLen * 0.08));

  // 1. Top deck wooden slats with crisp dark gaps between boards
  const slatGeo =
    slatAxis === 'x'
      ? getBinBoxGeo(w, plankH, slatW, 0.005, 1)
      : getBinBoxGeo(slatW, plankH, d, 0.005, 1);

  for (let i = 0; i < count; i++) {
    const offset = -crossLen * 0.5 + slatW * 0.5 + i * (slatW + gap);
    target.push({
      geo: slatGeo,
      pos: slatAxis === 'x' ? [cx, topPlankY, cz + offset] : [cx + offset, topPlankY, cz],
    });
  }

  // 2. Three transverse stringer beams & bottom base runners (forming real forklift openings)
  const stringerGeo =
    slatAxis === 'x'
      ? getBinBoxGeo(runnerT, stringerH, d * 0.96, 0.005, 1)
      : getBinBoxGeo(w * 0.96, stringerH, runnerT, 0.005, 1);
  const baseRunnerGeo =
    slatAxis === 'x'
      ? getBinBoxGeo(runnerT * 1.15, baseH, d, 0.005, 1)
      : getBinBoxGeo(w, baseH, runnerT * 1.15, 0.005, 1);

  const edgeOff = spanLen * 0.5 - runnerT * 0.58;
  const beamOffsets = spanLen >= 0.65 ? [-edgeOff, 0, edgeOff] : [-edgeOff, edgeOff];
  for (const bo of beamOffsets) {
    target.push(
      {
        geo: stringerGeo,
        pos: slatAxis === 'x' ? [cx + bo, stringerY, cz] : [cx, stringerY, cz + bo],
      },
      {
        geo: baseRunnerGeo,
        pos: slatAxis === 'x' ? [cx + bo, baseRunnerY, cz] : [cx, baseRunnerY, cz + bo],
      }
    );
  }

  return bottomY + h;
}

function getSingleHexBoltGeo(): THREE.BufferGeometry {
  if (cachedSingleHexBoltGeo) return cachedSingleHexBoltGeo;
  const head = new THREE.CylinderGeometry(0.036, 0.036, 0.026, 6);
  const shank = new THREE.CylinderGeometry(0.02, 0.02, 0.095, 6);
  const tip = new THREE.ConeGeometry(0.02, 0.016, 6);
  cachedSingleHexBoltGeo = mergeTransformedGeometries([
    { geo: head, pos: [0, 0.048, 0] },
    { geo: shank, pos: [0, -0.012, 0] },
    { geo: tip, pos: [0, -0.068, 0], rot: [Math.PI, 0, 0] },
  ]);
  head.dispose();
  shank.dispose();
  tip.dispose();
  return cachedSingleHexBoltGeo;
}

function getMoundDomeGeo(): THREE.BufferGeometry {
  if (cachedMoundDomeGeo) return cachedMoundDomeGeo;
  cachedMoundDomeGeo = new THREE.SphereGeometry(1, 12, 7, 0, Math.PI * 2, 0, Math.PI * 0.5);
  return cachedMoundDomeGeo;
}

function detRand(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

export interface BoltMoundOptions {
  cx: number;
  baseY: number;
  cz: number;
  w: number;
  d: number;
  moundH: number;
  boltCount: number;
  seed: number;
  peakOffsetX?: number;
  peakOffsetZ?: number;
  boltScale?: number;
  /** When true, packs bolts snugly wall-to-wall inside a rectangular hollow bin cavity with no wall clipping. */
  recessedRect?: boolean;
}

/**
 * Generates a realistic dense 3D heap of tumbled hex bolts (inner metallic bed + scattered
 * multi-layered 3D bolts) and appends them into chrome (bright) and silver (mid-tone) part arrays.
 */
export function pushBoltMoundParts(
  chromeTarget: GeometryPart[],
  silverTarget: GeometryPart[],
  opts: BoltMoundOptions
): void {
  const {
    cx,
    baseY,
    cz,
    w,
    d,
    moundH,
    boltCount,
    seed,
    peakOffsetX = 0,
    peakOffsetZ = 0,
    boltScale = 1.0,
    recessedRect = false,
  } = opts;

  const boltGeo = getSingleHexBoltGeo();
  const domeGeo = getMoundDomeGeo();

  if (recessedRect) {
    // Full rectangular metallic fill bed snug inside the 4 inner walls (no hollow floor gaps in corners)
    const slabH = Math.max(0.045, moundH * 0.55);
    const rectBedGeo = getBinBoxGeo(w * 0.97, slabH, d * 0.97, 0.018, 1);
    silverTarget.push({
      geo: rectBedGeo,
      pos: [cx, baseY - slabH * 0.42, cz],
    });
    // Gentle center contour dome blending organically into the rectangular bolt bed
    silverTarget.push({
      geo: domeGeo,
      pos: [cx + peakOffsetX * 0.3, baseY - 0.01, cz + peakOffsetZ * 0.3],
      scale: [w * 0.44, Math.max(0.032, moundH * 0.58), d * 0.44],
    });
  } else {
    // Inner domed metallic fill bed so no hollow gaps appear underneath the scattered bolts
    silverTarget.push({
      geo: domeGeo,
      pos: [cx + peakOffsetX * 0.35, baseY - 0.025, cz + peakOffsetZ * 0.35],
      scale: [w * 0.48, Math.max(0.05, moundH * 0.72), d * 0.48],
    });
  }

  const boltMargin = Math.min(w, d) * 0.11 + 0.045 * boltScale;
  const halfW = recessedRect ? Math.max(0.04, w * 0.5 - boltMargin) : w * 0.42;
  const halfD = recessedRect ? Math.max(0.04, d * 0.5 - boltMargin) : d * 0.42;

  // Stratified rectangular grid dimensions when filling inside a hollow square/rectangular bin
  const aspect = Math.max(0.45, Math.min(2.2, w / Math.max(0.05, d)));
  const cols = Math.max(2, Math.round(Math.sqrt(boltCount * aspect)));
  const rows = Math.max(2, Math.ceil(boltCount / cols));

  for (let i = 0; i < boltCount; i++) {
    const s = seed * 97 + i * 13.37;
    let lx: number;
    let lz: number;

    if (recessedRect) {
      // Stratified rectangular grid + jitter packs every corner and center densely like real bin contents
      const col = i % cols;
      const row = Math.floor(i / cols);
      const u = (col + 0.5 + (detRand(s + 1) - 0.5) * 0.85) / cols;
      const v = (row + 0.5 + (detRand(s + 2) - 0.5) * 0.85) / rows;
      lx = THREE.MathUtils.clamp((u * 2 - 1) * halfW, -halfW, halfW);
      lz = THREE.MathUtils.clamp((v * 2 - 1) * halfD, -halfD, halfD);
    } else {
      // Stratified golden-angle + jitter distribution concentrates bolts cleanly over the dome
      const ringT = Math.sqrt((i + 0.5) / boltCount);
      const angle = i * 2.399963 + detRand(s + 1) * 0.6;
      const nx = Math.cos(angle) * ringT;
      const nz = Math.sin(angle) * ringT;

      const jitterX = (detRand(s + 2) - 0.5) * 0.14;
      const jitterZ = (detRand(s + 3) - 0.5) * 0.14;
      lx = THREE.MathUtils.clamp(nx + jitterX, -0.96, 0.96) * halfW;
      lz = THREE.MathUtils.clamp(nz + jitterZ, -0.96, 0.96) * halfD;
    }

    // Smooth radial dome height centered near discharge peak (flatter & fuller in recessed rectangular bins)
    const dxNorm = (lx - peakOffsetX) / Math.max(0.12, halfW);
    const dzNorm = (lz - peakOffsetZ) / Math.max(0.12, halfD);
    const r2 = Math.min(1.0, (dxNorm * dxNorm + dzNorm * dzNorm) * (recessedRect ? 0.45 : 0.62));
    const domeFactor = recessedRect
      ? Math.max(0.32, Math.cos(r2 * Math.PI * 0.42))
      : Math.max(0.08, Math.cos(r2 * Math.PI * 0.48));
    const ly = baseY + domeFactor * moundH + (detRand(s + 4) - 0.35) * (recessedRect ? 0.036 : 0.032);

    // Natural crisscrossed horizontal & slightly tilted bolt tumble angles (bright hex heads visible!)
    const rx = Math.PI * 0.5 + (detRand(s + 5) - 0.5) * 1.1;
    const ry = detRand(s + 6) * Math.PI * 2;
    const rz = (detRand(s + 7) - 0.5) * 1.15;
    const sc = boltScale * (0.9 + detRand(s + 8) * 0.24);

    const part: GeometryPart = {
      geo: boltGeo,
      pos: [cx + lx, ly, cz + lz],
      rot: [rx, ry, rz],
      scale: [sc, sc, sc],
    };

    // Rich bright chrome & brushed silver mix for sparkling metallic pile inside cavity
    if (i % 5 === 0 || i % 5 === 2 || i % 5 === 4) {
      chromeTarget.push(part);
    } else {
      silverTarget.push(part);
    }
  }
}
