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
