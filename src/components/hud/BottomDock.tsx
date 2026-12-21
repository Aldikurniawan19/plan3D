import { useEffect, useRef, useState } from 'react';
import {
  Box,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Compass,
  Crosshair,
  Eye,
  Film,
  LayoutGrid,
  Map as MapIcon,
  Minus,
  Play,
  Plus,
  Truck,
  Wrench,
  X,
} from 'lucide-react';
import { CAM_PRESET_LIST } from '../../constants/plantConfig';
import { simRuntime, usePlantStore } from '../../store/usePlantStore';
import type { CamPresetKey } from '../../types/plant';

const NAV_COLUMNS: Array<
  Array<{ title: string; keys: readonly CamPresetKey[] }>
> = [
  [
    {
      title: 'Produksi & Mesin',
      keys: ['hdArea', 'hdDetail', 'rlArea', 'rlDetail', 'handlift'],
    },
  ],
  [
    {
      title: 'Ruang Bahan & Akses',
      keys: ['crossRoad', 'raw', 'raw45k', 'raw35k'],
    },
    {
      title: 'Ringkasan Plan 2',
      keys: ['aisle', 'iso', 'top90'],
    },
  ],
  [
    {
      title: 'Papan 5S, FMDS & Poster',
      keys: ['sbHeading', 'sbRolling', 'fmdsHd', 'fmdsRl', 'postersHd', 'postersRl'],
    },
  ],
  [
    {
      title: 'APAR & Tong Sampah',
      keys: ['aparHd', 'aparRl', 'wasteHd', 'wasteRl'],
    },
  ],
];

const PRESET_MAP = new Map(CAM_PRESET_LIST.map((item) => [item.key, item]));
const PRESET_INDEX_MAP = new Map(CAM_PRESET_LIST.map((item, idx) => [item.key, idx + 1]));

export function BottomDock() {
  const cleanMode = usePlantStore((s) => s.cleanMode);
  const bottomHidden = usePlantStore((s) => s.panels.bottomHidden);
  const cinematicActive = usePlantStore((s) => s.cinematicActive);
  const zoomPct = usePlantStore((s) => s.zoomPct);
  const activeCamPreset = usePlantStore((s) => s.activeCamPreset);

  const activateCamPreset = usePlantStore((s) => s.activateCamPreset);
  const stepCamPreset = usePlantStore((s) => s.stepCamPreset);
  const toggleFollowCrane = usePlantStore((s) => s.toggleFollowCrane);
  const toggleTour = usePlantStore((s) => s.toggleTour);
  const startCinematicFlow = usePlantStore((s) => s.startCinematicFlow);
  const setPanelHidden = usePlantStore((s) => s.setPanelHidden);

  const [menuOpen, setMenuOpen] = useState(false);
  const dockRef = useRef<HTMLElement>(null);

  const collapsed = cleanMode || bottomHidden || cinematicActive;

  useEffect(() => {
    if (collapsed && menuOpen) setMenuOpen(false);
  }, [collapsed, menuOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (dockRef.current && !dockRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const startHold = (dir: -1 | 1) => {
    simRuntime.cameraControlBridge.stepZoomPct?.(dir * 8);
    simRuntime.zoomHoldDir = dir;
  };
  const stopHold = (dir: -1 | 1) => {
    if (simRuntime.zoomHoldDir === dir) simRuntime.zoomHoldDir = 0;
  };

  const handleSelectPreset = (key: CamPresetKey) => {
    activateCamPreset(key);
    setMenuOpen(false);
  };

  const activeInfo = CAM_PRESET_LIST.find((p) => p.key === activeCamPreset);
  const currentLocationLabel =
    activeCamPreset === 'crane'
      ? 'Ikuti Crane'
      : activeCamPreset === 'tour'
        ? 'Tur Plan 2'
        : activeInfo?.shortLabel ?? 'Kustom';

  const activeIdx = CAM_PRESET_LIST.findIndex((p) => p.key === activeCamPreset);

  return (
    <footer ref={dockRef} id="bottom-dock" className={collapsed ? 'collapsed' : ''}>
      {/* Popover Jelajah Detail Seluruh Bagian Plan */}
      {menuOpen && (
        <section className="panel detail-nav-popover" aria-label="Daftar Navigasi Detail Plan 2">
          <div className="detail-nav-head">
            <div className="detail-nav-title-wrap">
              <Compass className="icon" />
              <div>
                <div className="detail-nav-title">Jelajah Detail Bagian Plan 2</div>
                <div className="detail-nav-sub">Pilih area untuk langsung mendekat tanpa zoom manual</div>
              </div>
            </div>
            <div className="detail-nav-head-actions">
              <button
                type="button"
                className="btn btn-active-amber"
                style={{ height: 28, fontSize: 11 }}
                onClick={() => {
                  setMenuOpen(false);
                  startCinematicFlow(0);
                }}
              >
                <Film className="icon" />
                <span>Sinematik Alur Produksi</span>
              </button>
              <button
                type="button"
                className="btn btn-outline"
                style={{ height: 28, fontSize: 11 }}
                onClick={() => {
                  setPanelHidden('leftHidden', false);
                  setMenuOpen(false);
                }}
              >
                <MapIcon className="icon" />
                <span>Buka Denah 2D</span>
              </button>
              <button
                type="button"
                className="btn btn-icon"
                style={{ height: 28, width: 28 }}
                title="Tutup Menu"
                onClick={() => setMenuOpen(false)}
              >
                <X className="icon" />
              </button>
            </div>
          </div>

          <div className="detail-nav-groups">
            {NAV_COLUMNS.map((sections, colIdx) => (
              <div key={colIdx} className="detail-nav-col">
                {sections.map((sec, secIdx) => (
                  <div
                    key={sec.title}
                    className={`detail-nav-section ${secIdx > 0 ? 'detail-nav-section-gap' : ''}`}
                  >
                    <div className="detail-nav-group-label">{sec.title}</div>
                    <div className="detail-nav-list">
                      {sec.keys.map((key) => {
                        const item = PRESET_MAP.get(key);
                        if (!item) return null;
                        const globalNum = PRESET_INDEX_MAP.get(key) ?? 99;
                        const isActive = activeCamPreset === item.key;
                        return (
                          <button
                            key={item.key}
                            type="button"
                            className={`detail-nav-item ${isActive ? 'active' : ''}`}
                            onClick={() => handleSelectPreset(item.key)}
                            title={`${item.label} — ${item.subtitle}`}
                          >
                            <div className="detail-nav-item-top">
                              <span className="detail-nav-item-name">{item.label}</span>
                              {globalNum <= 9 && (
                                <span className="detail-kbd mono">{globalNum}</span>
                              )}
                            </div>
                            <span className="detail-nav-item-sub">{item.subtitle}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>

          <div className="detail-nav-footer">
            <span>
              <strong>Klik 2×</strong> lantai atau mesin mana saja untuk langsung mendekat
            </span>
            <span className="mono">WASD / Panah: Geser • Q/E: Tinggi • [ / ]: Pindah Spot</span>
          </div>
        </section>
      )}

      {/* Bar Zoom Manual + Stepper Perpindahan Cepat Antar Bagian */}
      <div className="panel zoom-bar" aria-label="Kontrol Zoom dan Perpindahan Spot">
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

        <div className="v-sep" />

        <div className="spot-stepper" aria-label="Pindah Cepat Antar Area">
          <button
            className="btn btn-icon btn-outline"
            type="button"
            title="Area Sebelumnya ([)"
            style={{ height: 26, width: 26 }}
            onClick={() => stepCamPreset(-1)}
          >
            <ChevronLeft className="icon" />
          </button>
          <button
            className="spot-pill"
            type="button"
            title="Buka Daftar Semua Area Detail"
            onClick={() => setMenuOpen((o) => !o)}
          >
            <span className="spot-name">{currentLocationLabel}</span>
            {activeIdx >= 0 && (
              <span className="spot-count mono">
                {activeIdx + 1}/{CAM_PRESET_LIST.length}
              </span>
            )}
          </button>
          <button
            className="btn btn-icon btn-outline"
            type="button"
            title="Area Berikutnya (])"
            style={{ height: 26, width: 26 }}
            onClick={() => stepCamPreset(1)}
          >
            <ChevronRight className="icon" />
          </button>
        </div>
      </div>

      {/* Camera Presets Bar */}
      <nav className="panel cam-row" aria-label="Preset Kamera Cepat">
        <button
          className={`btn ${menuOpen ? 'btn-active-blue' : 'btn-outline'}`}
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          title="Jelajah Semua Bagian & Detail Plan 2"
        >
          <Compass className="icon" />
          <span>Jelajah Detail</span>
        </button>

        <button
          className="btn btn-active-amber"
          type="button"
          onClick={() => {
            setMenuOpen(false);
            startCinematicFlow(0);
          }}
          title="Putar Kamera Sinematik Alur Produksi (Material → Heading → Handlift → Rolling → Output)"
        >
          <Film className="icon" />
          <span>Alur Produksi</span>
        </button>

        <div className="v-sep" />

        <button
          className={`btn ${activeCamPreset === 'aisle' ? 'btn-active-green' : ''}`}
          type="button"
          onClick={() => handleSelectPreset('aisle')}
        >
          <Eye className="icon" />
          <span>Lorong</span>
        </button>

        <button
          className={`btn ${activeCamPreset === 'hdDetail' || activeCamPreset === 'hdArea' ? 'btn-active-green' : ''}`}
          type="button"
          onClick={() => handleSelectPreset(activeCamPreset === 'hdDetail' ? 'hdArea' : 'hdDetail')}
          title="Klik untuk Detail Heading / Area Heading"
        >
          <Wrench className="icon" />
          <span>Heading</span>
        </button>

        <button
          className={`btn ${activeCamPreset === 'rlDetail' || activeCamPreset === 'rlArea' ? 'btn-active-green' : ''}`}
          type="button"
          onClick={() => handleSelectPreset(activeCamPreset === 'rlDetail' ? 'rlArea' : 'rlDetail')}
          title="Klik untuk Detail Rolling / Area Rolling"
        >
          <Wrench className="icon" />
          <span>Rolling</span>
        </button>

        <button
          className={`btn ${activeCamPreset === 'handlift' ? 'btn-active-green' : ''}`}
          type="button"
          onClick={() => handleSelectPreset('handlift')}
          title="Lihat Operator & Handlift Logistik"
        >
          <Truck className="icon" />
          <span>Handlift</span>
        </button>

        <button
          className={`btn ${activeCamPreset === 'raw' || activeCamPreset === 'raw45k' || activeCamPreset === 'raw35k' ? 'btn-active-green' : ''}`}
          type="button"
          onClick={() =>
            handleSelectPreset(
              activeCamPreset === 'raw'
                ? 'raw45k'
                : activeCamPreset === 'raw45k'
                  ? 'raw35k'
                  : 'raw'
            )
          }
          title="Klik bergantian: Ruang Bahan → Grade 45K → Grade 35K"
        >
          <Box className="icon" />
          <span>Bahan 45K/35K</span>
        </button>

        <button
          className={`btn ${activeCamPreset === 'top90' ? 'btn-active-green' : ''}`}
          type="button"
          onClick={() => handleSelectPreset('top90')}
        >
          <LayoutGrid className="icon" />
          <span>Atas</span>
        </button>

        <button
          className={`btn ${activeCamPreset === 'crane' ? 'btn-active-green' : ''}`}
          type="button"
          onClick={() => {
            setMenuOpen(false);
            toggleFollowCrane();
          }}
        >
          <Crosshair className="icon" />
          <span>Crane</span>
        </button>

        <button
          className={`btn ${activeCamPreset === 'tour' ? 'btn-active-green' : ''}`}
          type="button"
          onClick={() => {
            setMenuOpen(false);
            toggleTour();
          }}
        >
          <Play className="icon" />
          <span>Tur</span>
        </button>
      </nav>

      {/* Bottom-Center Hide Bar Handle */}
      <button
        className="dock-collapse-handle"
        type="button"
        title="Sembunyikan Navigasi Bawah"
        aria-label="Sembunyikan Navigasi Bawah"
        onClick={() => setPanelHidden('bottomHidden', true)}
      >
        <ChevronDown className="icon" />
      </button>
    </footer>
  );
}
