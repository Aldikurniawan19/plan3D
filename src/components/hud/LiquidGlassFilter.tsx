import { useEffect, useMemo } from 'react';

/**
 * Generates a 2D optical convex-capsule lens displacement map (R = X, G = Y).
 * Uses a smooth sin(pi * d) bevel profile so refraction peaks along the curved
 * glass shoulder and tapers smoothly to 0 at the outer rim—preventing edge-clipping artifacts.
 */
function buildConvexPillLensMap(): string {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const img = ctx.createImageData(w, h);
  const data = img.data;

  // Aspect 2:1 capsule: spine runs from x = -0.5 to +0.5 at y = 0, radius = 0.5
  for (let py = 0; py < h; py++) {
    const ny = (py / (h - 1) - 0.5) * 1.0; // -0.5 .. +0.5
    for (let px = 0; px < w; px++) {
      const nx = (px / (w - 1) - 0.5) * 2.0; // -1.0 .. +1.0

      const cx = Math.max(-0.5, Math.min(0.5, nx));
      const vx = nx - cx;
      const vy = ny;
      const dist = Math.hypot(vx, vy);
      const normD = Math.min(1.0, dist / 0.5);

      let dx = 0;
      let dy = 0;
      if (dist > 0.0001) {
        const ux = vx / dist;
        const uy = vy / dist;
        // Smooth dome shoulder: 0 at center, peaks at d=0.55, tapers cleanly to 0 at d=1.0
        const shoulder = Math.sin(normD * Math.PI) * (0.65 + 0.35 * normD);
        // Gentle inward-safe liquid wave that also fades to 0 at the rim
        const rimFade = 1.0 - normD * normD;
        const wave = Math.sin(nx * 5.0 + ny * 6.0) * 0.14 * rimFade;
        dx = -ux * shoulder + wave;
        dy = -uy * shoulder + wave * 0.6;
      }

      const finalDx = Math.max(-1, Math.min(1, dx));
      const finalDy = Math.max(-1, Math.min(1, dy));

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
 * SVG optical refraction filter + pointer-reactive specular coordinates for true Liquid Glass.
 * Bounded strictly to the element's 0..100% backdrop region so no border/edge color lines appear.
 */
export function LiquidGlassFilter() {
  const lensMapUrl = useMemo(() => buildConvexPillLensMap(), []);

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
        <filter
          id="liquid-glass-refract"
          x="0%"
          y="0%"
          width="100%"
          height="100%"
          colorInterpolationFilters="sRGB"
        >
          {/* Smooth convex-capsule optical lens map */}
          <feImage
            href={lensMapUrl}
            x="0%"
            y="0%"
            width="100%"
            height="100%"
            preserveAspectRatio="none"
            result="lensMap"
          />

          {/* Subtle wavelength-dependent dispersion scaled safely within the pill height */}
          <feDisplacementMap
            in="SourceGraphic"
            in2="lensMap"
            scale="11"
            xChannelSelector="R"
            yChannelSelector="G"
            result="dispR"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="lensMap"
            scale="13"
            xChannelSelector="R"
            yChannelSelector="G"
            result="dispG"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="lensMap"
            scale="15"
            xChannelSelector="R"
            yChannelSelector="G"
            result="dispB"
          />

          <feColorMatrix
            in="dispR"
            type="matrix"
            values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"
            result="chanR"
          />
          <feColorMatrix
            in="dispG"
            type="matrix"
            values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"
            result="chanG"
          />
          <feColorMatrix
            in="dispB"
            type="matrix"
            values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"
            result="chanB"
          />

          <feBlend in="chanR" in2="chanG" mode="screen" result="rg" />
          <feBlend in="rg" in2="chanB" mode="screen" result="dispersed" />

          {/* Gentle optical smoothness after refraction (keeps edges clean & crisp) */}
          <feGaussianBlur in="dispersed" stdDeviation="1.1" result="smoothGlass" />
          <feColorMatrix in="smoothGlass" type="saturate" values="1.35" />
        </filter>
      </defs>
    </svg>
  );
}
