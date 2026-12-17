import {
  ChevronUp,
  EyeOff,
  Home,
  LayoutGrid,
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

const WALL_LABELS = {
  auto: 'Tembok: Auto',
  open: 'Tembok: Buka',
  closed: 'Tembok: Tutup',
} as const;

const ROOF_LABELS = {
  auto: 'Atap: Auto',
  open: 'Atap: Buka',
  closed: 'Atap: Tutup',
} as const;

export function TopBar() {
  const cleanMode = usePlantStore((s) => s.cleanMode);
  const topHidden = usePlantStore((s) => s.panels.topHidden);
  const activeCount = usePlantStore((s) => s.activeCount);
  const totalOutput = usePlantStore((s) => s.totalOutput);
  const craneDeliveries = usePlantStore((s) => s.craneDeliveries);
  const wallCutawayLabel = usePlantStore((s) => s.wallCutawayLabel);

  const wallMode = usePlantStore((s) => s.wallMode);
  const roofMode = usePlantStore((s) => s.roofMode);
  const labelsVisible = usePlantStore((s) => s.labelsVisible);
  const lightsOn = usePlantStore((s) => s.lightsOn);
  const autoCrane = usePlantStore((s) => s.autoCrane);
  const isPaused = usePlantStore((s) => s.isPaused);

  const cycleWallMode = usePlantStore((s) => s.cycleWallMode);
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
          <div className="brand-sub">Plan 2</div>
        </div>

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

        <span className="wall-pill">{wallCutawayLabel}</span>
      </div>

      {/* Right Environment Controls */}
      <nav className="panel env-toolbar" aria-label="Kontrol Lingkungan">
        <button className="btn" type="button" onClick={cycleWallMode} title="Mode Auto-Cutaway Tembok 4-Sisi">
          <LayoutGrid className="icon" />
          <span className="btn-label">{WALL_LABELS[wallMode]}</span>
        </button>

        <button className="btn" type="button" onClick={cycleRoofMode} title="Mode Atap Pabrik">
          <Home className="icon" />
          <span className="btn-label">{ROOF_LABELS[roofMode]}</span>
        </button>

        <button
          className={`btn ${labelsVisible ? 'btn-active-green' : ''}`}
          type="button"
          onClick={toggleLabels}
          title="Tampilkan Label Mesin & Zona Lantai"
        >
          <MapIcon className="icon" />
          <span className="btn-label">Label &amp; Zona</span>
        </button>

        <div className="v-sep" />

        <button
          className={`btn ${lightsOn ? 'btn-active-amber' : ''}`}
          type="button"
          onClick={toggleLights}
          title="Hidupkan / Matikan Lampu Pabrik (L)"
        >
          {lightsOn ? <Lightbulb className="icon" /> : <LightbulbOff className="icon" />}
          <span className="btn-label">{lightsOn ? 'Lampu: ON' : 'Lampu: OFF'}</span>
        </button>

        <button
          className={`btn ${autoCrane ? 'btn-active-amber' : ''}`}
          type="button"
          onClick={toggleAutoCrane}
          title="Aktifkan/Matikan Suplai Crane Otomatis"
        >
          <Warehouse className="icon" />
          <span className="btn-label">{autoCrane ? 'Auto-Suplai: ON' : 'Auto-Suplai: OFF'}</span>
        </button>

        <button
          className={`btn ${isPaused ? 'btn-active-amber' : ''}`}
          type="button"
          onClick={togglePause}
          title="Jeda / Jalankan Simulasi"
        >
          {isPaused ? <Play className="icon" /> : <Pause className="icon" />}
          <span className="btn-label">{isPaused ? 'Lanjut' : 'Jeda'}</span>
        </button>

        <div className="v-sep" />

        <button
          className="btn btn-icon"
          type="button"
          onClick={() => setCleanMode(true)}
          title="Mode Bersih — Sembunyikan Semua Menu (H)"
        >
          <EyeOff className="icon" />
        </button>

        <button
          className="btn btn-icon"
          type="button"
          onClick={() => setPanelHidden('topHidden', true)}
          title="Sembunyikan Menu Atas"
        >
          <ChevronUp className="icon" />
        </button>
      </nav>
    </header>
  );
}
