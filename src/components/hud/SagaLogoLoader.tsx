import { useId } from 'react';

interface SagaLogoLoaderProps {
  phase: 'idle' | 'entering' | 'drawing';
  className?: string;
}

const CUBE_D = 'M100 42 L171 76.08 L115 102.96 L115 148.8 L100 156 L85 148.8 L85 102.96 L29 76.08 Z';
const SIDE_LEFT_D = 'M29 85.88 L75.8 108.34 L75.8 144.38 L29 121.92 Z';
const SIDE_RIGHT_D = 'M171 85.88 L124.2 108.34 L124.2 144.38 L171 121.92 Z';
const H_LEFT_D = 'M73.5 64 L73.5 88';
const H_RIGHT_D = 'M126.5 64 L126.5 88';
const H_BAR_D = 'M73.5 76 L126.5 76';
const NOTCH_1_D = 'M75.8 119.84 L53.3 109.04';
const NOTCH_2_D = 'M29 110.38 L51.5 121.18';
const NOTCH_3_D = 'M171 97.38 L148.5 108.18';
const NOTCH_4_D = 'M124.2 132.84 L146.7 122.04';

/**
 * Custom animated SVG line-drawing loader tracing the exact isometric geometric
 * SHTS (Saga Hikari Tekindo Sejati) logo.
 *
 * Uses zero per-frame SVG Gaussian blur filters (soft layered stroke instead)
 * and begins drawing strictly after the 3D room swap & WebGL compile finish,
 * guaranteeing uninterrupted 60fps stroke motion.
 */
export function SagaLogoLoader({ phase, className = '' }: SagaLogoLoaderProps) {
  const gradId = useId();
  // Keep drawn state latched ('is-drawing') once 'drawing' starts so fade-out stays complete without resetting
  const isDrawing = phase === 'drawing' || phase === 'idle';

  return (
    <div
      className={`saga-loader-wrap ${isDrawing ? 'is-drawing' : 'is-primed'} ${className}`.trim()}
      aria-hidden="true"
    >
      <svg
        className="saga-loader-svg"
        viewBox="0 0 200 200"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id={gradId} x1="20" y1="36" x2="180" y2="164" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="50%" stopColor="#1d78ff" />
            <stop offset="100%" stopColor="#0057ff" />
          </linearGradient>
        </defs>

        {/* Subtle CAD Blueprint Guide Skeleton visible immediately while room mounts */}
        <g className="saga-blueprint-guide" strokeLinecap="butt" strokeLinejoin="miter" strokeMiterlimit="6">
          <path d={CUBE_D} />
          <path d={`${H_LEFT_D} ${H_RIGHT_D} ${H_BAR_D}`} />
          <path d={SIDE_LEFT_D} />
          <path d={`${NOTCH_1_D} ${NOTCH_2_D}`} />
          <path d={SIDE_RIGHT_D} />
          <path d={`${NOTCH_3_D} ${NOTCH_4_D}`} />
        </g>

        {/* Soft Translucent Outer Aura Stroke (GPU-cheap glow without expensive SVG feGaussianBlur) */}
        <g
          className="saga-aura-strokes"
          stroke="#38bdf8"
          strokeWidth="10.5"
          strokeOpacity="0.22"
          strokeLinecap="butt"
          strokeLinejoin="miter"
          strokeMiterlimit="6"
        >
          <path className="saga-path saga-path-cube" pathLength={100} d={CUBE_D} />
          <path className="saga-path saga-path-side-left" pathLength={100} d={SIDE_LEFT_D} />
          <path className="saga-path saga-path-side-right" pathLength={100} d={SIDE_RIGHT_D} />
          <path className="saga-path saga-path-h-left" pathLength={100} d={H_LEFT_D} />
          <path className="saga-path saga-path-h-right" pathLength={100} d={H_RIGHT_D} />
          <path className="saga-path saga-path-h-bar" pathLength={100} d={H_BAR_D} />
          <path className="saga-path saga-path-notch-1" pathLength={100} d={NOTCH_1_D} />
          <path className="saga-path saga-path-notch-2" pathLength={100} d={NOTCH_2_D} />
          <path className="saga-path saga-path-notch-3" pathLength={100} d={NOTCH_3_D} />
          <path className="saga-path saga-path-notch-4" pathLength={100} d={NOTCH_4_D} />
        </g>

        {/* Crisp Primary Vector Line-Drawing Strokes forming the SAGA (SHTS) Logo */}
        <g
          className="saga-live-strokes"
          stroke={`url(#${gradId})`}
          strokeWidth="5.4"
          strokeLinecap="butt"
          strokeLinejoin="miter"
          strokeMiterlimit="6"
        >
          <path className="saga-path saga-path-cube" pathLength={100} d={CUBE_D} />
          <path className="saga-path saga-path-side-left" pathLength={100} d={SIDE_LEFT_D} />
          <path className="saga-path saga-path-side-right" pathLength={100} d={SIDE_RIGHT_D} />
          <path className="saga-path saga-path-h-left" pathLength={100} d={H_LEFT_D} />
          <path className="saga-path saga-path-h-right" pathLength={100} d={H_RIGHT_D} />
          <path className="saga-path saga-path-h-bar" pathLength={100} d={H_BAR_D} />
          <path className="saga-path saga-path-notch-1" pathLength={100} d={NOTCH_1_D} />
          <path className="saga-path saga-path-notch-2" pathLength={100} d={NOTCH_2_D} />
          <path className="saga-path saga-path-notch-3" pathLength={100} d={NOTCH_3_D} />
          <path className="saga-path saga-path-notch-4" pathLength={100} d={NOTCH_4_D} />
        </g>
      </svg>
    </div>
  );
}
