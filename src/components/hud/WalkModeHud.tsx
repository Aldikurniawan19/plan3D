import { useEffect, useState } from 'react';
import { usePlantStore } from '../../store/usePlantStore';

export function WalkModeHud() {
  const activeRoom = usePlantStore((s) => s.activeRoom);
  const walkMode = usePlantStore((s) => s.walkMode);
  const walkZoneLabel = usePlantStore((s) => s.walkZoneLabel);

  const [zoneVisible, setZoneVisible] = useState(false);

  // Show minimal location toast briefly whenever entering Walk Mode or stepping into a new zone
  useEffect(() => {
    if (activeRoom !== 'training' || !walkMode) {
      setZoneVisible(false);
      return;
    }
    setZoneVisible(true);
    const timer = window.setTimeout(() => {
      setZoneVisible(false);
    }, 2200);
    return () => window.clearTimeout(timer);
  }, [activeRoom, walkMode, walkZoneLabel]);

  if (activeRoom !== 'training' || !walkMode) return null;

  return (
    <>
      {/* Subtle FPS center reticle */}
      <div className="walk-reticle" aria-hidden="true" />

      {/* Minimal transient location pill — appears briefly on zone change, then fades away */}
      <div
        className={`walk-top-banner panel ${zoneVisible ? 'is-visible' : ''}`}
        role="status"
        aria-live="polite"
      >
        <span className="walk-zone-name">{walkZoneLabel}</span>
      </div>
    </>
  );
}
