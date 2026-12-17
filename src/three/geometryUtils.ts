import * as THREE from 'three';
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
}

/**
 * Generates a realistic heaped 3D mound of tumbled hex bolts (inner domed bed + scattered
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
  } = opts;

  const boltGeo = getSingleHexBoltGeo();
  const domeGeo = getMoundDomeGeo();

  // Inner domed metallic fill bed so no hollow gaps appear underneath the scattered bolts
  silverTarget.push({
    geo: domeGeo,
    pos: [cx + peakOffsetX * 0.35, baseY - 0.025, cz + peakOffsetZ * 0.35],
    scale: [w * 0.48, Math.max(0.05, moundH * 0.72), d * 0.48],
  });

  const halfW = w * 0.42;
  const halfD = d * 0.42;

  for (let i = 0; i < boltCount; i++) {
    const s = seed * 97 + i * 13.37;
    // Stratified golden-angle + jitter distribution concentrates bolts cleanly over the dome
    const ringT = Math.sqrt((i + 0.5) / boltCount);
    const angle = i * 2.399963 + detRand(s + 1) * 0.6;
    const nx = Math.cos(angle) * ringT;
    const nz = Math.sin(angle) * ringT;

    const jitterX = (detRand(s + 2) - 0.5) * 0.14;
    const jitterZ = (detRand(s + 3) - 0.5) * 0.14;
    const lx = THREE.MathUtils.clamp(nx + jitterX, -0.96, 0.96) * halfW;
    const lz = THREE.MathUtils.clamp(nz + jitterZ, -0.96, 0.96) * halfD;

    // Smooth radial dome height centered near discharge peak
    const dxNorm = (lx - peakOffsetX) / Math.max(0.12, halfW);
    const dzNorm = (lz - peakOffsetZ) / Math.max(0.12, halfD);
    const r2 = Math.min(1.0, (dxNorm * dxNorm + dzNorm * dzNorm) * 0.62);
    const domeFactor = Math.max(0.08, Math.cos(r2 * Math.PI * 0.48));
    const ly = baseY + domeFactor * moundH + (detRand(s + 4) - 0.35) * 0.032;

    // Natural crisscrossed horizontal & slightly tilted bolt tumble angles
    const rx = Math.PI * 0.5 + (detRand(s + 5) - 0.5) * 0.95;
    const ry = detRand(s + 6) * Math.PI * 2;
    const rz = (detRand(s + 7) - 0.5) * 1.1;
    const sc = boltScale * (0.88 + detRand(s + 8) * 0.24);

    const part: GeometryPart = {
      geo: boltGeo,
      pos: [cx + lx, ly, cz + lz],
      rot: [rx, ry, rz],
      scale: [sc, sc, sc],
    };

    // Split between bright chrome & brushed silver for rich specular depth inside the heap
    if (i % 5 === 0 || i % 5 === 2 || i % 5 === 4) {
      chromeTarget.push(part);
    } else {
      silverTarget.push(part);
    }
  }
}
