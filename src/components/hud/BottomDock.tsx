import { Box, ChevronDown, Crosshair, Eye, Layers, LayoutGrid, Minus, Play, Plus } from 'lucide-react';
import { simRuntime, usePlantStore } from '../../store/usePlantStore';

export function BottomDock() {
  const cleanMode = usePlantStore((s) => s.cleanMode);
  const bottomHidden = usePlantStore((s) => s.panels.bottomHidden);
  const zoomPct = usePlantStore((s) => s.zoomPct);
  const activeCamPreset = usePlantStore((s) => s.activeCamPreset);

  const activateCamPreset = usePlantStore((s) => s.activateCamPreset);
  const toggleFollowCrane = usePlantStore((s) => s.toggleFollowCrane);
  const toggleTour = usePlantStore((s) => s.toggleTour);
  const setPanelHidden = usePlantStore((s) => s.setPanelHidden);

  const collapsed = cleanMode || bottomHidden;

  const startHold = (dir: -1 | 1) => {
    simRuntime.cameraControlBridge.stepZoomPct?.(dir * 8);
    simRuntime.zoomHoldDir = dir;
  };
  const stopHold = (dir: -1 | 1) => {
    if (simRuntime.zoomHoldDir === dir) simRuntime.zoomHoldDir = 0;
  };

  return (
    <footer id="bottom-dock" className={collapsed ? 'collapsed' : ''}>
      {/* Bar Zoom Manual */}
      <div className="panel zoom-bar" aria-label="Kontrol Zoom Manual">
        <span className="zoom-label">Zoom</span>
        <button
          className="btn btn-icon btn-outline"
          type="button"
          title="Perkecil (-)"
          style={{ height: 26, width: 26 }}
          onPointerDown={() => startHold(-1)}
          onPointerUp={() => stopHold(-1)}
          onPointerLeave={() => stopHold(-1)}
          onPointerCancel={() => stopHold(-1)}
        >
          <Minus className="icon" />
        </button>

        <div className="zoom-slider-wrap">
          <input
            type="range"
            min={0}
            max={100}
            step={0.5}
            value={zoomPct}
            aria-label="Slider Zoom Kamera"
            onPointerDown={() => {
              simRuntime.isSliderDragging = true;
              simRuntime.camLerp.active = false;
            }}
            onPointerUp={() => {
              simRuntime.isSliderDragging = false;
            }}
            onChange={(e) => {
              simRuntime.cameraControlBridge.applyZoomPct?.(Number(e.target.value));
            }}
          />
        </div>

        <button
          className="btn btn-icon btn-outline"
          type="button"
          title="Perbesar (+)"
          style={{ height: 26, width: 26 }}
          onPointerDown={() => startHold(1)}
          onPointerUp={() => stopHold(1)}
          onPointerLeave={() => stopHold(1)}
          onPointerCancel={() => stopHold(1)}
        >
          <Plus className="icon" />
        </button>

        <span className="zoom-pct mono">{Math.round(zoomPct)}%</span>
      </div>

      {/* Camera Presets */}
      <nav className="panel cam-row" aria-label="Preset Kamera">
        <button
          className={`btn ${activeCamPreset === 'aisle' ? 'btn-active-green' : ''}`}
          type="button"
          onClick={() => activateCamPreset('aisle')}
        >
          <Eye className="icon" />
          <span>Sudut Lorong</span>
        </button>

        <button
          className={`btn ${activeCamPreset === 'raw' ? 'btn-active-green' : ''}`}
          type="button"
          onClick={() => activateCamPreset('raw')}
        >
          <Box className="icon" />
          <span>Ruang Bahan</span>
        </button>

        <button
          className={`btn ${activeCamPreset === 'iso' ? 'btn-active-green' : ''}`}
          type="button"
          onClick={() => activateCamPreset('iso')}
        >
          <Layers className="icon" />
          <span>Isometrik</span>
        </button>

        <button
          className={`btn ${activeCamPreset === 'top90' ? 'btn-active-green' : ''}`}
          type="button"
          onClick={() => activateCamPreset('top90')}
        >
          <LayoutGrid className="icon" />
          <span>Tampak Atas (90&deg;)</span>
        </button>

        <button
          className={`btn ${activeCamPreset === 'crane' ? 'btn-active-green' : ''}`}
          type="button"
          onClick={toggleFollowCrane}
        >
          <Crosshair className="icon" />
          <span>Ikuti Crane</span>
        </button>

        <button
          className={`btn ${activeCamPreset === 'tour' ? 'btn-active-green' : ''}`}
          type="button"
          onClick={toggleTour}
        >
          <Play className="icon" />
          <span>Tur Plan 2</span>
        </button>

        <div className="v-sep" />

        <button
          className="btn btn-icon"
          type="button"
          title="Sembunyikan Navigasi Bawah"
          onClick={() => setPanelHidden('bottomHidden', true)}
        >
          <ChevronDown className="icon" />
        </button>
      </nav>
    </footer>
  );
}
