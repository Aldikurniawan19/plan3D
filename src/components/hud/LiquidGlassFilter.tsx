import { useEffect, useMemo } from 'react';

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Generates a full-surface 2D optical liquid-glass displacement map (R = X, G = Y).
 * Applies continuous spherical/dome magnification + bold sweeping liquid-wave refraction
 * across the ENTIRE interior surface (center + shoulders + edges), while smoothly
 * clamping displacement near the outer perimeter so zero edge-clipping artifacts occur.
 */
function buildLiquidGlassLensMap(waveCyclesX: number, waveCyclesY: number, waveStrength: number): string {
  const w = 512;
  const h = 192;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const img = ctx.createImageData(w, h);
  const data = img.data;

  for (let py = 0; py < h; py++) {
    const v = py / (h - 1); // 0 .. 1
    const ry = (v - 0.5) * 2.0; // -1 .. +1
    const edgeY = Math.min(v, 1.0 - v); // 0 at top/bottom, 0.5 at center
    const safeY = smoothstep(0.0, 0.18, edgeY);

    for (let px = 0; px < w; px++) {
      const u = px / (w - 1); // 0 .. 1
      const rx = (u - 0.5) * 2.0; // -1 .. +1
      const edgeX = Math.min(u, 1.0 - u);
      const safeX = smoothstep(0.0, 0.09, edgeX);
      const safeAll = safeX * safeY;

      // 1. Full-surface continuous elliptical dome magnification (refracts from center all the way to edges!)
      const rDist = Math.min(1.0, Math.hypot(rx, ry));
      const domeCurve = Math.sin(rDist * Math.PI * 0.85) * 0.55;
      const domeDx = -rx * domeCurve * safeX;
      const domeDy = -ry * domeCurve * safeY;

      // 2. Bold, broad sweeping liquid refraction waves across 100% of the glass interior
      const a1 = u * Math.PI * 2 * waveCyclesX + v * Math.PI * 1.4;
      const a2 = v * Math.PI * 2 * waveCyclesY - u * Math.PI * 1.6 + 0.8;
      const a3 = (u * 1.3 - v * 1.1) * Math.PI * 2 * (waveCyclesX * 0.62) + 1.9;

      const fluidDx =
        (Math.sin(a1) * 0.58 + Math.cos(a2) * 0.42 + Math.sin(a3) * 0.32) * waveStrength * safeX;
      const fluidDy =
        (Math.cos(a1 * 0.9 + 0.5) * 0.55 + Math.sin(a2 * 1.1) * 0.45 + Math.cos(a3) * 0.3) *
        waveStrength *
        safeY;

      // 3. Curved perimeter glass meniscus shoulder for thick-crystal rim bending
      const bevelBand = Math.sin(Math.min(1.0, Math.max(Math.abs(rx), Math.abs(ry))) * Math.PI);
      const bevelDx = -Math.sign(rx) * Math.pow(Math.abs(rx), 2.2) * bevelBand * 0.48 * safeAll;
      const bevelDy = -Math.sign(ry) * Math.pow(Math.abs(ry), 2.2) * bevelBand * 0.48 * safeAll;

      const finalDx = Math.max(-0.98, Math.min(0.98, domeDx + fluidDx + bevelDx));
      const finalDy = Math.max(-0.98, Math.min(0.98, domeDy + fluidDy + bevelDy));

      const idx = (py * w + px) * 4;
      data[idx] = Math.round(128 + finalDx * 124);
      data[idx + 1] = Math.round(128 + finalDy * 124);
      data[idx + 2] = 128;
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL('image/png');
}

/**
 * True optical Liquid Glass SVG refraction filters + pointer-reactive specular coordinates.
 * Provides full-surface fluid refraction across both center & edges for compact pills
 * (#liquid-glass-refract) and wide cinematic cards (#liquid-glass-panel).
 */
export function LiquidGlassFilter() {
  const pillLensUrl = useMemo(() => buildLiquidGlassLensMap(1.8, 1.1, 0.68), []);
  const panelLensUrl = useMemo(() => buildLiquidGlassLensMap(2.6, 1.35, 0.78), []);

  useEffect(() => {
    let rafId = 0;
    let nextX = 50;
    let nextY = 50;

    const commit = () => {
      rafId = 0;
      const root = document.documentElement;
      root.style.setProperty('--lg-mx', `${nextX.toFixed(1)}%`);
      root.style.setProperty('--lg-my', `${nextY.toFixed(1)}%`);
    };

    const onMove = (e: PointerEvent) => {
      if (window.innerWidth <= 0 || window.innerHeight <= 0) return;
      nextX = (e.clientX / window.innerWidth) * 100;
      nextY = (e.clientY / window.innerHeight) * 100;
      if (!rafId) {
        rafId = window.requestAnimationFrame(commit);
      }
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <svg
      aria-hidden="true"
      width="0"
      height="0"
      style={{ position: 'absolute', width: 0, height: 0, pointerEvents: 'none' }}
    >
      <defs>
        {/* Compact Pill Full-Surface Liquid Glass (Copyright Badge) */}
        <filter
          id="liquid-glass-refract"
          x="0%"
          y="0%"
          width="100%"
          height="100%"
          colorInterpolationFilters="sRGB"
        >
          <feImage
            href={pillLensUrl}
            x="0%"
            y="0%"
            width="100%"
            height="100%"
            preserveAspectRatio="none"
            result="lensMap"
          />
          <feDisplacementMap in="SourceGraphic" in2="lensMap" scale="22" xChannelSelector="R" yChannelSelector="G" result="dispR" />
          <feDisplacementMap in="SourceGraphic" in2="lensMap" scale="26.5" xChannelSelector="R" yChannelSelector="G" result="dispG" />
          <feDisplacementMap in="SourceGraphic" in2="lensMap" scale="31" xChannelSelector="R" yChannelSelector="G" result="dispB" />

          <feColorMatrix in="dispR" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="chanR" />
          <feColorMatrix in="dispG" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="chanG" />
          <feColorMatrix in="dispB" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="chanB" />

          <feBlend in="chanR" in2="chanG" mode="screen" result="rg" />
          <feBlend in="rg" in2="chanB" mode="screen" result="dispersed" />

          {/* Smooth creamy liquid blur preserving bold full-surface fluid warp */}
          <feGaussianBlur in="dispersed" stdDeviation="1.65" edgeMode="duplicate" result="clearLiquid" />
          <feColorMatrix in="clearLiquid" type="saturate" values="1.44" />
        </filter>

        {/* Wide Panel Full-Surface Liquid Glass (Cinematic Production Flow Description) */}
        <filter
          id="liquid-glass-panel"
          x="0%"
          y="0%"
          width="100%"
          height="100%"
          colorInterpolationFilters="sRGB"
        >
          <feImage
            href={panelLensUrl}
            x="0%"
            y="0%"
            width="100%"
            height="100%"
            preserveAspectRatio="none"
            result="lensMap"
          />
          <feDisplacementMap in="SourceGraphic" in2="lensMap" scale="36" xChannelSelector="R" yChannelSelector="G" result="dispR" />
          <feDisplacementMap in="SourceGraphic" in2="lensMap" scale="43" xChannelSelector="R" yChannelSelector="G" result="dispG" />
          <feDisplacementMap in="SourceGraphic" in2="lensMap" scale="50" xChannelSelector="R" yChannelSelector="G" result="dispB" />

          <feColorMatrix in="dispR" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="chanR" />
          <feColorMatrix in="dispG" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="chanG" />
          <feColorMatrix in="dispB" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="chanB" />

          <feBlend in="chanR" in2="chanG" mode="screen" result="rg" />
          <feBlend in="rg" in2="chanB" mode="screen" result="dispersed" />

          {/* Silky full-surface liquid blur preserving sweeping fluid waves across entire panel */}
          <feGaussianBlur in="dispersed" stdDeviation="2.1" edgeMode="duplicate" result="clearLiquid" />
          <feColorMatrix in="clearLiquid" type="saturate" values="1.46" />
        </filter>
      </defs>
    </svg>
  );
}
