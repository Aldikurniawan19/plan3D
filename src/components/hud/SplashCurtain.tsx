import { useEffect, useState } from 'react';
import { usePlantStore } from '../../store/usePlantStore';
import { PoweredByLoader } from './PoweredByLoader';
import { SagaLogoLoader } from './SagaLogoLoader';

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
  const sceneReady = usePlantStore((s) => s.sceneReady);
  const [phase, setPhase] = useState<SplashPhase>('closed');
  const [logoPhase, setLogoPhase] = useState<'entering' | 'drawing'>('entering');

  // Start the line-drawing Saga logo strictly AFTER initial WebGL sceneReady + 3 animation frames
  // so main-thread shader/geometry init never stutters the stroke animation (with 900ms fallback)
  useEffect(() => {
    if (logoPhase !== 'entering') return;
    if (sceneReady) {
      let raf1 = 0;
      let raf2 = 0;
      let raf3 = 0;
      raf1 = window.requestAnimationFrame(() => {
        raf2 = window.requestAnimationFrame(() => {
          raf3 = window.requestAnimationFrame(() => {
            setLogoPhase('drawing');
          });
        });
      });
      return () => {
        window.cancelAnimationFrame(raf1);
        window.cancelAnimationFrame(raf2);
        window.cancelAnimationFrame(raf3);
      };
    }
    const fallback = window.setTimeout(() => setLogoPhase('drawing'), 900);
    return () => window.clearTimeout(fallback);
  }, [sceneReady, logoPhase]);

  // Slide steel doors open smoothly once the line-drawn Saga logo completes + brief illuminated hold
  useEffect(() => {
    if (phase !== 'closed' || logoPhase !== 'drawing') return;
    const tOpen = window.setTimeout(() => setPhase('opening'), 1450);
    return () => window.clearTimeout(tOpen);
  }, [phase, logoPhase]);

  useEffect(() => {
    if (phase !== 'opening') return;
    const tDone = window.setTimeout(() => setPhase('done'), 2000);
    return () => window.clearTimeout(tDone);
  }, [phase]);

  const handleSkip = () => {
    if (phase === 'closed') {
      setLogoPhase('drawing');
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

      {/* Center Animated Line-Drawing Saga Logo inside Steel Vault Lock Ring */}
      <div className="splash-center-emblem">
        <div className="splash-lock-ring">
          <span className="emblem-screw es-tl" />
          <span className="emblem-screw es-tr" />
          <span className="emblem-screw es-bl" />
          <span className="emblem-screw es-br" />
          <div className="splash-logo-plate">
            <SagaLogoLoader phase={logoPhase} className="saga-loader-splash" />
          </div>
        </div>
      </div>

      {/* Animated Powered By Credit starting ahead of Saga Logo line-drawing */}
      <PoweredByLoader className="splash-powered-by" />
    </div>
  );
}
