import { ChevronRight, Crosshair, DoorOpen, LayoutGrid, RotateCcw, Warehouse, X } from 'lucide-react';
import { INITIAL_MACHINES } from '../../constants/plantConfig';
import { usePlantStore } from '../../store/usePlantStore';

const MACHINE_META = new Map(INITIAL_MACHINES.map((m) => [m.id, m]));

export function RightInspectorDrawer() {
  const cleanMode = usePlantStore((s) => s.cleanMode);
  const selectedId = usePlantStore((s) => s.selectedId);
  const rightHidden = usePlantStore((s) => s.panels.rightHidden);
  const machineSummary = usePlantStore((s) => s.machineSummary);

  const selectMachine = usePlantStore((s) => s.selectMachine);
  const setPanelHidden = usePlantStore((s) => s.setPanelHidden);
  const setMachineStatus = usePlantStore((s) => s.setMachineStatus);
  const setMachineRpm = usePlantStore((s) => s.setMachineRpm);
  const toggleMachineDoor = usePlantStore((s) => s.toggleMachineDoor);
  const resetMachine = usePlantStore((s) => s.resetMachine);
  const dispatchCrane = usePlantStore((s) => s.dispatchCrane);
  const focusMachineSide = usePlantStore((s) => s.focusMachineSide);
  const focusMachineTop = usePlantStore((s) => s.focusMachineTop);

  const isClosed = !selectedId;
  const isCollapsed = cleanMode || rightHidden;
  const meta = selectedId ? MACHINE_META.get(selectedId) : null;
  const snap = selectedId ? machineSummary[selectedId] : null;

  const pct = snap ? Math.round(snap.stock) : 100;
  const barColor = pct > 40 ? '#1E7A4C' : pct > 20 ? '#D97706' : '#DC2626';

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
            <div className="stock-card">
              <div className="field-label-row">
                <span>Suplai Material</span>
                <span className="mono" style={{ color: 'var(--ink-secondary)' }}>
                  Non-Crane
                </span>
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--ink-secondary)' }}>
                Unit Thread Rolling menerima hasil output GOOD dari mesin Cold Heading melalui operator Handlift (Non-Crane).
              </div>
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
