import {
  Building2,
  ChevronUp,
  EyeOff,
  GraduationCap,
  Home,
  Lightbulb,
  LightbulbOff,
  Map as MapIcon,
  Pause,
  Play,
  Warehouse,
} from 'lucide-react';
import shtsLogo from '../../assets/shts-logo.webp';
import { INITIAL_MACHINES } from '../../constants/plantConfig';
import { usePlantStore } from '../../store/usePlantStore';

const ROOF_LABELS = {
  auto: 'Atap: Auto',
  open: 'Atap: Buka',
  closed: 'Atap: Tutup',
} as const;

export function TopBar() {
  const activeRoom = usePlantStore((s) => s.activeRoom);
  const switchRoom = usePlantStore((s) => s.switchRoom);
  const cleanMode = usePlantStore((s) => s.cleanMode);
  const topHidden = usePlantStore((s) => s.panels.topHidden);
  const activeCount = usePlantStore((s) => s.activeCount);
  const totalOutput = usePlantStore((s) => s.totalOutput);
  const craneDeliveries = usePlantStore((s) => s.craneDeliveries);

  const roofMode = usePlantStore((s) => s.roofMode);
  const labelsVisible = usePlantStore((s) => s.labelsVisible);
  const lightsOn = usePlantStore((s) => s.lightsOn);
  const autoCrane = usePlantStore((s) => s.autoCrane);
  const isPaused = usePlantStore((s) => s.isPaused);

  const cycleRoofMode = usePlantStore((s) => s.cycleRoofMode);
  const toggleLabels = usePlantStore((s) => s.toggleLabels);
  const toggleLights = usePlantStore((s) => s.toggleLights);
  const toggleAutoCrane = usePlantStore((s) => s.toggleAutoCrane);
  const togglePause = usePlantStore((s) => s.togglePause);
  const setCleanMode = usePlantStore((s) => s.setCleanMode);
  const setPanelHidden = usePlantStore((s) => s.setPanelHidden);

  const collapsed = cleanMode || topHidden;

  return (
    <header id="top-bar-wrapper" className={collapsed ? 'collapsed' : ''}>
      {/* Left Identity Card */}
      <div className="panel brand-card">
        <div className="brand-logo" aria-label="Logo PT Saga Hikari Teknindo Sejati">
          <img src={shtsLogo} alt="Logo PT Saga Hikari Teknindo Sejati (SHTS)" />
        </div>

        <div className="brand-text">
          <div className="brand-title">PT Saga Hikari Tekindo Sejati</div>
          <div className="brand-sub">
            {activeRoom === 'training' ? 'Training Center' : 'Plan 2'}
          </div>
        </div>

        <div className="v-sep" />

        {/* Room Switcher: strictly unmounts inactive room to keep WebGL fast */}
        <div className="room-switcher" role="tablist" aria-label="Pilih Ruangan 3D">
          <button
            type="button"
            role="tab"
            aria-selected={activeRoom === 'plan2'}
            className={`room-switch-btn ${activeRoom === 'plan2' ? 'active' : ''}`}
            onClick={() => switchRoom('plan2')}
            title="Masuk ke Area Produksi Plan 2"
          >
            <Building2 className="icon" />
            <span>Plan 2</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeRoom === 'training'}
            className={`room-switch-btn ${activeRoom === 'training' ? 'active' : ''}`}
            onClick={() => switchRoom('training')}
            title="Masuk ke Training Center (Ruang Training Mesin & Ruang Tes)"
          >
            <GraduationCap className="icon" />
            <span>Training Center</span>
          </button>
        </div>

        {activeRoom === 'plan2' && (
          <>
            <div className="v-sep hide-sm" />

            <div className="telemetry-row">
              <span className="t-item">
                <span className="dot dot-green" />
                <span className="mono">
                  Aktif {activeCount}/{INITIAL_MACHINES.length}
                </span>
              </span>
              <span className="t-item">
                <span className="mono">Output {totalOutput.toLocaleString('id-ID')} pcs</span>
              </span>
              <span className="t-item">
                <span className="dot dot-amber" />
                <span className="mono">Crane {craneDeliveries}</span>
              </span>
            </div>
          </>
        )}
      </div>

      {/* Right Environment Controls (icon-only with dynamic tooltips) */}
      <nav className="panel env-toolbar" aria-label="Kontrol Lingkungan">
        <button
          className={`btn btn-icon ${roofMode === 'open' ? 'btn-active-blue' : roofMode === 'closed' ? 'btn-active-green' : ''}`}
          type="button"
          onClick={cycleRoofMode}
          title={ROOF_LABELS[roofMode]}
          aria-label={ROOF_LABELS[roofMode]}
        >
          <Home className="icon" />
        </button>

        <button
          className={`btn btn-icon ${labelsVisible ? 'btn-active-green' : ''}`}
          type="button"
          onClick={toggleLabels}
          title={labelsVisible ? 'Label & Zona: ON' : 'Label & Zona: OFF'}
          aria-label={labelsVisible ? 'Label & Zona: ON' : 'Label & Zona: OFF'}
        >
          <MapIcon className="icon" />
        </button>

        <div className="v-sep" />

        <button
          className={`btn btn-icon ${lightsOn ? 'btn-active-amber' : ''}`}
          type="button"
          onClick={toggleLights}
          title={lightsOn ? 'Lampu: ON (L)' : 'Lampu: OFF (L)'}
          aria-label={lightsOn ? 'Lampu: ON' : 'Lampu: OFF'}
        >
          {lightsOn ? <Lightbulb className="icon" /> : <LightbulbOff className="icon" />}
        </button>

        {activeRoom === 'plan2' && (
          <>
            <button
              className={`btn btn-icon ${autoCrane ? 'btn-active-amber' : ''}`}
              type="button"
              onClick={toggleAutoCrane}
              title={autoCrane ? 'Auto-Suplai Crane: ON' : 'Auto-Suplai Crane: OFF'}
              aria-label={autoCrane ? 'Auto-Suplai Crane: ON' : 'Auto-Suplai Crane: OFF'}
            >
              <Warehouse className="icon" />
            </button>

            <button
              className={`btn btn-icon ${isPaused ? 'btn-active-amber' : ''}`}
              type="button"
              onClick={togglePause}
              title={isPaused ? 'Lanjut Simulasi' : 'Jeda Simulasi'}
              aria-label={isPaused ? 'Lanjut Simulasi' : 'Jeda Simulasi'}
            >
              {isPaused ? <Play className="icon" /> : <Pause className="icon" />}
            </button>
          </>
        )}

        <div className="v-sep" />

        <button
          className="btn btn-icon"
          type="button"
          onClick={() => setCleanMode(true)}
          title="Mode Bersih — Sembunyikan Semua Menu (H)"
          aria-label="Mode Bersih"
        >
          <EyeOff className="icon" />
        </button>

        <button
          className="btn btn-icon"
          type="button"
          onClick={() => setPanelHidden('topHidden', true)}
          title="Sembunyikan Menu Atas"
          aria-label="Sembunyikan Menu Atas"
        >
          <ChevronUp className="icon" />
        </button>
      </nav>
    </header>
  );
}
