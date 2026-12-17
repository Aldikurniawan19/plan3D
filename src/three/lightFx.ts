import * as THREE from 'three';
import { getLightPoolTexture } from './textures';

/**
 * Soft volumetric light beam: fades from the fixture down to the floor
 * and towards the silhouette edges, so overlapping beams never form hard blotches.
 */
export function createLightBeamMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0xffe9b8) },
      uIntensity: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying float vHeight;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        vHeight = uv.y; // 1 at the fixture (cone tip), 0 at the floor
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormalV = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uIntensity;
      varying float vHeight;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        float vertical = pow(vHeight, 1.8);
        float facing = abs(dot(normalize(vNormalV), normalize(vViewDir)));
        float edge = smoothstep(0.0, 0.85, facing);
        float a = vertical * edge * uIntensity;
        gl_FragColor = vec4(uColor * a, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
}

export function createLightPoolMaterial(): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    map: getLightPoolTexture(),
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
}
