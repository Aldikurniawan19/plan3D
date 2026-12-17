import { useEffect, useState } from 'react';
import shtsLogo from '../../assets/shts-logo.webp';

type SplashPhase = 'closed' | 'opening' | 'done';

const SEAM_BOLTS = [8, 22, 36, 64, 78, 92];
const PANEL_BOLTS: Array<{ top: string; left?: string; right?: string }> = [
  { top: '6%', left: '5%' },
  { top: '6%', right: '14%' },
  { top: '26%', left: '5%' },
  { top: '26%', right: '14%' },
  { top: '34%', left: '5%' },
  { top: '34%', right: '14%' },
  { top: '66%', left: '5%' },
  { top: '66%', right: '14%' },
  { top: '74%', left: '5%' },
  { top: '74%', right: '14%' },
  { top: '94%', left: '5%' },
  { top: '94%', right: '14%' },
];

export function SplashCurtain() {
  const [phase, setPhase] = useState<SplashPhase>('closed');

  // Auto-open directly after displaying the steel doors & Saga logo (5s total sequence: 3s hold + 2s slide)
  useEffect(() => {
    if (phase !== 'closed') return;
    const tOpen = window.setTimeout(() => setPhase('opening'), 3000);
    return () => window.clearTimeout(tOpen);
  }, [phase]);

  useEffect(() => {
    if (phase !== 'opening') return;
    const tDone = window.setTimeout(() => setPhase('done'), 2000);
    return () => window.clearTimeout(tDone);
  }, [phase]);

  const handleSkip = () => {
    if (phase === 'closed') {
      setPhase('opening');
    }
  };

  useEffect(() => {
    if (phase === 'done') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
        handleSkip();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase]);

  if (phase === 'done') return null;

  const isOpening = phase === 'opening';

  return (
    <div
      className={`splash-overlay ${isOpening ? 'is-opening' : ''}`}
      onClick={handleSkip}
      role="dialog"
      aria-label="PT Saga Hikari Tekindo Sejati Plan 2"
    >
      {/* Left Realistic Steel Plate Door */}
      <div className="steel-door steel-door-left">
        <div className="steel-brushed-noise" />
        <div className="steel-anisotropic-sheen" />

        {/* Horizontal Chamfered Plate Seams (3 stacked steel armor plates) */}
        <div className="steel-plate-groove" style={{ top: '30%' }} />
        <div className="steel-plate-groove" style={{ top: '70%' }} />

        {/* Heavy Machined Cross-Brace Rib */}
        <div className="steel-cross-rib" />

        {/* Recessed Plate Bevel Frame */}
        <div className="steel-bevel-frame" />

        {/* Industrial Hazard Trim Top & Bottom */}
        <div className="steel-hazard-trim steel-hazard-top" />
        <div className="steel-hazard-trim steel-hazard-bottom" />

        {/* Machined Hex Bolts on Plate Corners */}
        {PANEL_BOLTS.map((b, i) => (
          <span key={`lb-${i}`} className="steel-hex-bolt" style={{ top: b.top, left: b.left, right: b.right }} />
        ))}

        {/* Vertical Interlock Flange + Hex Bolts */}
        <div className="steel-seam-flange steel-seam-flange-left">
          {SEAM_BOLTS.map((pct) => (
            <span key={`lsb-${pct}`} className="steel-hex-bolt" style={{ top: `${pct}%`, left: '50%' }} />
          ))}
        </div>
      </div>

      {/* Right Realistic Steel Plate Door */}
      <div className="steel-door steel-door-right">
        <div className="steel-brushed-noise" />
        <div className="steel-anisotropic-sheen" />

        {/* Horizontal Chamfered Plate Seams */}
        <div className="steel-plate-groove" style={{ top: '30%' }} />
        <div className="steel-plate-groove" style={{ top: '70%' }} />

        {/* Heavy Machined Cross-Brace Rib */}
        <div className="steel-cross-rib" />

        {/* Recessed Plate Bevel Frame */}
        <div className="steel-bevel-frame" />

        {/* Industrial Hazard Trim Top & Bottom */}
        <div className="steel-hazard-trim steel-hazard-top" />
        <div className="steel-hazard-trim steel-hazard-bottom" />

        {/* Machined Hex Bolts on Plate Corners */}
        {PANEL_BOLTS.map((b, i) => (
          <span key={`rb-${i}`} className="steel-hex-bolt" style={{ top: b.top, left: b.right, right: b.left }} />
        ))}

        {/* Vertical Interlock Flange + Hex Bolts */}
        <div className="steel-seam-flange steel-seam-flange-right">
          {SEAM_BOLTS.map((pct) => (
            <span key={`rsb-${pct}`} className="steel-hex-bolt" style={{ top: `${pct}%`, left: '50%' }} />
          ))}
        </div>
      </div>

      {/* Natural Dark Steel Meeting Seam */}
      <div className="steel-meeting-shadow" />

      {/* Center Saga Logo Medallion Only (No text/progress bar box) */}
      <div className="splash-center-emblem">
        <div className="splash-lock-ring">
          <span className="emblem-screw es-tl" />
          <span className="emblem-screw es-tr" />
          <span className="emblem-screw es-bl" />
          <span className="emblem-screw es-br" />
          <div className="splash-logo-plate">
            <img src={shtsLogo} alt="Logo PT Saga Hikari Teknindo Sejati" />
          </div>
        </div>
      </div>
    </div>
  );
}
