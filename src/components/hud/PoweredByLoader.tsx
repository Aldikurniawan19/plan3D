import { useId } from 'react';

interface PoweredByLoaderProps {
  className?: string;
}

/**
 * Independent SVG line-drawing credit ("Powered by Aldi Kurniawan") that starts
 * tracing immediately on mount — ahead of SagaLogoLoader's deferred WebGL-synced
 * drawing phase — with cyan-to-blue laser strokes before illuminating into crisp text.
 *
 * Uses zero per-frame SVG filters or backdrop blur for smooth 60fps playback.
 */
export function PoweredByLoader({ className = '' }: PoweredByLoaderProps) {
  const gradId = useId();

  return (
    <div
      className={`powered-by-footer is-drawing ${className}`.trim()}
      aria-label="Powered by Aldi Kurniawan"
    >
      <svg
        className="powered-by-svg"
        viewBox="0 0 340 34"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="340" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="50%" stopColor="#1d78ff" />
            <stop offset="100%" stopColor="#38bdf8" />
          </linearGradient>
        </defs>

        {/* Subtle outer aura stroke matching SagaLogoLoader glow */}
        <text
          x="170"
          y="22"
          textAnchor="middle"
          className="pby-text pby-aura"
          stroke="#38bdf8"
        >
          <tspan className="pby-label-tspan">POWERED BY{'\u00A0\u00A0'}</tspan>
          <tspan className="pby-name-tspan">Aldi Kurniawan</tspan>
        </text>

        {/* Faint blueprint outline guide visible while primed */}
        <text
          x="170"
          y="22"
          textAnchor="middle"
          className="pby-text pby-guide"
        >
          <tspan className="pby-label-tspan">POWERED BY{'\u00A0\u00A0'}</tspan>
          <tspan className="pby-name-tspan">Aldi Kurniawan</tspan>
        </text>

        {/* Live cyan-to-blue stroke-drawing trace */}
        <text
          x="170"
          y="22"
          textAnchor="middle"
          className="pby-text pby-stroke"
          stroke={`url(#${gradId})`}
        >
          <tspan className="pby-label-tspan">POWERED BY{'\u00A0\u00A0'}</tspan>
          <tspan className="pby-name-tspan">Aldi Kurniawan</tspan>
        </text>

        {/* Crisp filled lettering fading in once stroke trace completes */}
        <text
          x="170"
          y="22"
          textAnchor="middle"
          className="pby-text pby-fill"
        >
          <tspan className="pby-label-tspan pby-fill-label">POWERED BY{'\u00A0\u00A0'}</tspan>
          <tspan className="pby-name-tspan pby-fill-name">Aldi Kurniawan</tspan>
        </text>

        {/* Sleek laser underline sweeping center-outward beneath name */}
        <line
          x1="88"
          y1="30"
          x2="252"
          y2="30"
          pathLength={100}
          className="pby-underline"
          stroke={`url(#${gradId})`}
        />
      </svg>
    </div>
  );
}
