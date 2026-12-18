import { ChevronLeft, ChevronRight, Film, Pause, Play, X } from 'lucide-react';
import { PRODUCTION_FLOW_STEPS } from '../../constants/plantConfig';
import { usePlantStore } from '../../store/usePlantStore';

export function CinematicFlowOverlay() {
  const cinematicActive = usePlantStore((s) => s.cinematicActive);
  const cinematicStepIdx = usePlantStore((s) => s.cinematicStepIdx);
  const cinematicPaused = usePlantStore((s) => s.cinematicPaused);
  const cinematicProgress = usePlantStore((s) => s.cinematicProgress);
  const cleanMode = usePlantStore((s) => s.cleanMode);

  const setCinematicStep = usePlantStore((s) => s.setCinematicStep);
  const stepCinematic = usePlantStore((s) => s.stepCinematic);
  const toggleCinematicPause = usePlantStore((s) => s.toggleCinematicPause);
  const stopCinematicFlow = usePlantStore((s) => s.stopCinematicFlow);

  if (!cinematicActive || cleanMode) return null;

  const step = PRODUCTION_FLOW_STEPS[cinematicStepIdx] ?? PRODUCTION_FLOW_STEPS[0];

  return (
    <section className="cinematic-overlay liquid-glass" aria-label="Sinematik Alur Proses Produksi Plan 2">
      {/* Top Cinema Header + Playback Controls */}
      <div className="cin-top-row">
        <div className="cin-meta">
          <span className="cin-badge mono">
            <Film size={12} />
            <span>
              ALUR PRODUKSI • {cinematicStepIdx + 1}/{PRODUCTION_FLOW_STEPS.length}
            </span>
          </span>
          <span className="cin-subtitle">{step.subtitle}</span>
        </div>

        <div className="cin-controls">
          <button
            type="button"
            className="cin-btn cin-btn-icon"
            title="Tahap Sebelumnya ([)"
            onClick={() => stepCinematic(-1)}
          >
            <ChevronLeft size={15} />
          </button>

          <button
            type="button"
            className={`cin-btn ${cinematicPaused ? 'cin-btn-accent' : ''}`}
            title={cinematicPaused ? 'Lanjutkan Kamera Sinematik (Spasi)' : 'Jeda Kamera Sinematik (Spasi)'}
            onClick={toggleCinematicPause}
          >
            {cinematicPaused ? <Play size={13} /> : <Pause size={13} />}
            <span>{cinematicPaused ? 'Lanjut' : 'Jeda'}</span>
          </button>

          <button
            type="button"
            className="cin-btn cin-btn-icon"
            title="Tahap Berikutnya (])"
            onClick={() => stepCinematic(1)}
          >
            <ChevronRight size={15} />
          </button>

          <button
            type="button"
            className="cin-btn cin-btn-close"
            title="Keluar Mode Sinematik (Esc)"
            onClick={stopCinematicFlow}
          >
            <X size={14} />
            <span>Keluar</span>
          </button>
        </div>
      </div>

      {/* Chapter Title & Technical Description */}
      <div className="cin-copy">
        <h3 className="cin-title">{step.title}</h3>
        <p className="cin-desc">{step.description}</p>
      </div>

      {/* Interactive 7-Stage Progress Timeline */}
      <div className="cin-timeline" role="tablist" aria-label="Tahap Alur Produksi">
        {PRODUCTION_FLOW_STEPS.map((item, idx) => {
          const isCurrent = idx === cinematicStepIdx;
          const isDone = idx < cinematicStepIdx;
          const fillPct = isDone ? 100 : isCurrent ? Math.round(cinematicProgress * 100) : 0;

          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isCurrent}
              className={`cin-step-pill ${isCurrent ? 'active' : ''} ${isDone ? 'done' : ''}`}
              onClick={() => setCinematicStep(idx)}
              title={`${item.title} — ${item.subtitle}`}
            >
              <span className="cin-step-label">{item.shortLabel}</span>
              <span className="cin-step-bar">
                <span className="cin-step-fill" style={{ width: `${fillPct}%` }} />
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
