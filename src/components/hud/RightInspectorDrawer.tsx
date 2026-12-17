import {
  Ban,
  ChevronRight,
  Crosshair,
  DoorOpen,
  Droplets,
  Gauge,
  LayoutGrid,
  RotateCcw,
  Sparkles,
  Warehouse,
  X,
} from 'lucide-react';
import { INITIAL_MACHINES } from '../../constants/plantConfig';
import { usePlantStore } from '../../store/usePlantStore';

const MACHINE_META = new Map(INITIAL_MACHINES.map((m) => [m.id, m]));

const ROLLING_STAGES: {
  idx: number;
  title: string;
  desc: string;
  subFocus: 'hopper' | 'die' | 'chute';
}[] = [
  {
    idx: 0,
    title: '1. Orientasi & Pengumpanan',
    desc: 'Vibratory bowl feeder menyejajarkan blank baut lalu menyalurkannya melalui guide rail menuju celah pengumpan (feeding finger).',
    subFocus: 'hopper',
  },
  {
    idx: 1,
    title: '2. Pelumasan Cutting Oil',
    desc: 'Sirkulasi cutting oil melumasi zona kontak blank–die guna mereduksi gesekan, membuang panas deformasi, dan mencegah galling.',
    subFocus: 'die',
  },
  {
    idx: 2,
    title: '3. Deformasi & Burnishing Ulir',
    desc: 'Moving flat-die bergerak translasi terhadap stationary die, memutar blank bertekanan tinggi membentuk profil ulir dan permukaan halus.',
    subFocus: 'die',
  },
  {
    idx: 3,
    title: '4. Ejeksi Produk (Discharge)',
    desc: 'Setelah langkah penuh selesai, tekanan die terlepas sehingga baut berulir jatuh melalui discharge chute ke kontainer output.',
    subFocus: 'chute',
  },
];

export function RightInspectorDrawer() {
  const cleanMode = usePlantStore((s) => s.cleanMode);
  const selectedId = usePlantStore((s) => s.selectedId);
  const processViewId = usePlantStore((s) => s.processViewId);
  const processSubFocus = usePlantStore((s) => s.processSubFocus);
  const processSlowMo = usePlantStore((s) => s.processSlowMo);
  const rightHidden = usePlantStore((s) => s.panels.rightHidden);
  const machineSummary = usePlantStore((s) => s.machineSummary);
  const rollingStageMap = usePlantStore((s) => s.rollingStageMap);

  const selectMachine = usePlantStore((s) => s.selectMachine);
  const setPanelHidden = usePlantStore((s) => s.setPanelHidden);
  const setMachineStatus = usePlantStore((s) => s.setMachineStatus);
  const setMachineRpm = usePlantStore((s) => s.setMachineRpm);
  const toggleMachineDoor = usePlantStore((s) => s.toggleMachineDoor);
  const toggleMachineOil = usePlantStore((s) => s.toggleMachineOil);
  const resetMachine = usePlantStore((s) => s.resetMachine);
  const dispatchCrane = usePlantStore((s) => s.dispatchCrane);
  const focusMachineSide = usePlantStore((s) => s.focusMachineSide);
  const focusMachineTop = usePlantStore((s) => s.focusMachineTop);
  const openRollingProcess = usePlantStore((s) => s.openRollingProcess);
  const closeRollingProcess = usePlantStore((s) => s.closeRollingProcess);
  const toggleProcessSlowMo = usePlantStore((s) => s.toggleProcessSlowMo);

  const isClosed = !selectedId;
  const isCollapsed = cleanMode || rightHidden;
  const meta = selectedId ? MACHINE_META.get(selectedId) : null;
  const snap = selectedId ? machineSummary[selectedId] : null;
  const isProcessOpen = Boolean(selectedId && meta?.type === 'rolling' && processViewId === selectedId);
  const activeStage = selectedId ? (rollingStageMap[selectedId] ?? 0) : 0;

  const pct = snap ? Math.round(snap.stock) : 100;
  const barColor = pct > 40 ? '#1E7A4C' : pct > 20 ? '#D97706' : '#DC2626';

  const oilEffective = Boolean(snap && snap.oilEnabled && snap.status !== 'maint');
  const oilStatusLabel = !snap?.oilEnabled
    ? 'Mati • 0.0 L/m'
    : snap.status === 'running'
      ? 'Aktif • 2.4 L/m'
      : snap.status === 'standby'
        ? 'Siaga • 0.4 L/m'
        : 'Rawat • 0.0 L/m';
  const oilBadgeClass = !oilEffective
    ? 'oil-off'
    : snap?.status === 'running'
      ? 'oil-active'
      : 'oil-standby';

  return (
    <aside
      id="right-drawer"
      className={`panel ${isClosed ? 'closed' : ''} ${isCollapsed && !isClosed ? 'collapsed' : ''}`}
      aria-label="Inspektor Mesin"
    >
      <div className="panel-header">
        <div className="inspector-head-title">
          <span className="inspector-code mono">{selectedId ?? 'HD-1'}</span>
          <span className="inspector-type">{meta?.typeLabel ?? 'Cold Heading — Tengfeng'}</span>
        </div>

        <div className="drawer-actions">
          <button
            className="btn btn-icon"
            type="button"
            onClick={() => setPanelHidden('rightHidden', true)}
            title="Sembunyikan ke Kanan"
            style={{ height: 28, width: 28 }}
          >
            <ChevronRight className="icon" />
          </button>
          <button
            className="btn btn-icon"
            type="button"
            onClick={() => selectMachine(null)}
            title="Tutup Inspektor"
            style={{ height: 28, width: 28 }}
          >
            <X className="icon" />
          </button>
        </div>
      </div>

      {selectedId && snap && (
        <div className="panel-body">
          <div className="field-block">
            <div className="field-label-row">
              <span>Status Andon &amp; Operasi</span>
            </div>
            <div className="segmented">
              <button
                className={`seg-btn ${snap.status === 'running' ? 'active-green' : ''}`}
                type="button"
                onClick={() => setMachineStatus(selectedId, 'running')}
              >
                Aktif
              </button>
              <button
                className={`seg-btn ${snap.status === 'standby' ? 'active-amber' : ''}`}
                type="button"
                onClick={() => setMachineStatus(selectedId, 'standby')}
              >
                Standby
              </button>
              <button
                className={`seg-btn ${snap.status === 'maint' ? 'active-red' : ''}`}
                type="button"
                onClick={() => setMachineStatus(selectedId, 'maint')}
              >
                Rawat
              </button>
            </div>
          </div>

          {meta?.type === 'heading' ? (
            <div className="stock-card">
              <div className="field-label-row">
                <span>
                  Stok Wire Rod ({Number(selectedId.slice(-1)) % 2 === 1 ? 'Grade 45K' : 'Grade 35K'})
                </span>
                <span className="mono" style={{ color: 'var(--ink-primary)' }}>
                  {pct}%
                </span>
              </div>
              <div className="stock-bar-track">
                <div className="stock-bar-fill" style={{ width: `${pct}%`, backgroundColor: barColor }} />
              </div>
              <button
                className="btn btn-active-amber"
                type="button"
                style={{ width: '100%' }}
                onClick={() => dispatchCrane(selectedId, true)}
              >
                <Warehouse className="icon" />
                <span>Kirim Bahan via Crane</span>
              </button>
            </div>
          ) : (
            <div className="stock-card process-card">
              <div className="field-label-row process-header-row">
                <span>Sistem Pelumas &amp; Proses</span>
                <span className={`oil-badge mono ${oilBadgeClass}`}>{oilStatusLabel}</span>
              </div>

              {/* Kontrol Nyalakan / Hentikan Aliran Cutting Oil */}
              <div className="process-toolbar">
                <button
                  type="button"
                  className={`btn ${snap.oilEnabled ? 'btn-active-amber' : 'btn-outline'}`}
                  style={{ flex: 1, height: 30, fontSize: 11 }}
                  onClick={() => toggleMachineOil(selectedId)}
                  title="Nyalakan atau hentikan aliran cutting oil pada mesin ini"
                >
                  {snap.oilEnabled ? <Droplets className="icon" /> : <Ban className="icon" />}
                  <span>{snap.oilEnabled ? 'Oli: Mengalir' : 'Oli: Berhenti'}</span>
                </button>

                {isProcessOpen && (
                  <button
                    type="button"
                    className={`btn ${processSlowMo ? 'btn-active-blue' : 'btn-outline'}`}
                    style={{ height: 30, fontSize: 11, padding: '0 9px' }}
                    onClick={toggleProcessSlowMo}
                    title="Mode gerak lambat 0.3× untuk observasi mekanisme die"
                  >
                    <Gauge className="icon" />
                    <span>{processSlowMo ? '0.3× ON' : '0.3×'}</span>
                  </button>
                )}
              </div>

              {!isProcessOpen ? (
                <>
                  <p className="process-tech-summary">
                    Pembentukan ulir dingin (<em>cold-forming</em>) dengan sepasang flat-die beralur dan sirkulasi <em>cutting oil</em> untuk pelumasan, pendinginan, serta <em>burnishing</em> permukaan ulir.
                  </p>
                  <button
                    className="btn btn-active-blue"
                    type="button"
                    style={{ width: '100%' }}
                    onClick={() => openRollingProcess(selectedId, 'die')}
                  >
                    <Crosshair className="icon" />
                    <span>Inspeksi Tahap Kerja</span>
                  </button>
                </>
              ) : (
                <>
                  <div className="process-stages">
                    {ROLLING_STAGES.map((st) => {
                      const isLiveActive = snap.status === 'running' && activeStage === st.idx;
                      const isFocused = processSubFocus === st.subFocus && (st.idx !== 2 || processSubFocus === 'die');
                      return (
                        <button
                          key={st.idx}
                          type="button"
                          className={`process-stage-item ${isLiveActive ? 'live' : ''} ${isFocused ? 'focused' : ''}`}
                          onClick={() => openRollingProcess(selectedId, st.subFocus)}
                          title="Fokus kamera makro ke tahap proses ini"
                        >
                          <div className="process-stage-top">
                            <span className="process-stage-title">{st.title}</span>
                            {isLiveActive && (
                              <span className="process-live-pill">
                                <Sparkles size={10} />
                                Aktif
                              </span>
                            )}
                          </div>
                          <span className="process-stage-desc">{st.desc}</span>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ width: '100%', height: 28, fontSize: 11 }}
                    onClick={closeRollingProcess}
                  >
                    Ringkas Panel Proses
                  </button>
                </>
              )}
            </div>
          )}

          <div className="field-block">
            <div className="field-label-row">
              <span>Kecepatan RPM</span>
              <span className="mono" style={{ color: 'var(--accent-green)' }}>
                {snap.rpm} RPM
              </span>
            </div>
            <input
              type="range"
              min={40}
              max={180}
              step={5}
              value={snap.rpm}
              onChange={(e) => setMachineRpm(selectedId, Number(e.target.value))}
            />
          </div>

          <div className="action-grid-2x2">
            <button className="btn btn-outline" type="button" onClick={() => toggleMachineDoor(selectedId)}>
              <DoorOpen className="icon" />
              <span>{snap.doorOpen ? 'Tutup Pintu' : 'Pintu Servis'}</span>
            </button>
            <button className="btn btn-outline" type="button" onClick={() => focusMachineTop(selectedId)}>
              <LayoutGrid className="icon" />
              <span>Dari Atas</span>
            </button>
            <button className="btn btn-active-blue" type="button" onClick={() => focusMachineSide(selectedId, true)}>
              <Crosshair className="icon" />
              <span>Fokus Dekat</span>
            </button>
            <button className="btn btn-outline" type="button" onClick={() => resetMachine(selectedId)}>
              <RotateCcw className="icon" />
              <span>Reset</span>
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}
