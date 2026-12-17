import { ChevronLeft } from 'lucide-react';
import { INITIAL_MACHINES } from '../../constants/plantConfig';
import { usePlantStore } from '../../store/usePlantStore';

const HD_CODES: string[] = ['HD-1', 'HD-2', 'HD-3', 'HD-4', 'HD-5', 'HD-6'];
const RL_CODES: string[] = [];
for (let r = 1; r <= 6; r++) {
  for (let c = 1; c <= 2; c++) RL_CODES.push(`RL-${c}${r}`);
}

export function LeftMapPanel() {
  const cleanMode = usePlantStore((s) => s.cleanMode);
  const leftHidden = usePlantStore((s) => s.panels.leftHidden);
  const filterMode = usePlantStore((s) => s.filterMode);
  const selectedId = usePlantStore((s) => s.selectedId);
  const machineSummary = usePlantStore((s) => s.machineSummary);
  const craneMapPos = usePlantStore((s) => s.craneMapPos);
  const craneStatusText = usePlantStore((s) => s.craneStatusText);
  const craneQueueLength = usePlantStore((s) => s.craneQueueLength);

  const setPanelHidden = usePlantStore((s) => s.setPanelHidden);
  const setFilterMode = usePlantStore((s) => s.setFilterMode);
  const selectMachine = usePlantStore((s) => s.selectMachine);

  const collapsed = cleanMode || leftHidden;

  return (
    <aside id="left-panel" className={`panel ${collapsed ? 'collapsed' : ''}`} aria-label="Denah Plan 2 dan Crane">
      <div className="panel-header">
        <span className="panel-title">Denah Plan 2 &amp; Crane</span>
        <button
          className="btn btn-icon"
          type="button"
          onClick={() => setPanelHidden('leftHidden', true)}
          title="Sembunyikan ke Kiri"
          style={{ height: 28, width: 28 }}
        >
          <ChevronLeft className="icon" />
        </button>
      </div>

      <div className="panel-body">
        <div className="segmented" role="group" aria-label="Filter Mesin">
          <button
            className={`seg-btn ${filterMode === 'all' ? 'active' : ''}`}
            type="button"
            onClick={() => setFilterMode('all')}
          >
            Semua ({INITIAL_MACHINES.length})
          </button>
          <button
            className={`seg-btn ${filterMode === 'heading' ? 'active' : ''}`}
            type="button"
            onClick={() => setFilterMode('heading')}
          >
            Heading (6)
          </button>
          <button
            className={`seg-btn ${filterMode === 'rolling' ? 'active' : ''}`}
            type="button"
            onClick={() => setFilterMode('rolling')}
          >
            Rolling (12)
          </button>
        </div>

        <div className="map-stage">
          <div id="map-crane-bridge" style={{ top: `${craneMapPos.zPct}%` }}>
            <div id="map-crane-trolley" style={{ left: `${craneMapPos.xPct}%` }} />
          </div>

          <div className="map-raw-zone">
            <div className="raw-box raw-box-45k">
              GRADE 45K
              <br />
              (Wire Rod)
            </div>
            <div className="raw-box raw-box-35k">
              GRADE 35K
              <br />
              (Wire Rod)
            </div>
          </div>

          <div className="map-fence-line">PAGAR JERUJI KUNING (140 CM)</div>
          <div className="map-cross-aisle" title="Jalur Melintang Barat — Timur" />

          <div className="map-grid-wrap">
            {/* 1x6 elongated Cold Heading stations */}
            <div className="map-side-grid-hd">
              {HD_CODES.map((code) => {
                const st = machineSummary[code]?.status ?? 'running';
                const isDimmed = filterMode !== 'all' && filterMode !== 'heading';
                const isSelected = selectedId === code;
                return (
                  <button
                    key={code}
                    type="button"
                    className={`map-cell map-cell-hd st-${st} ${isSelected ? 'selected' : ''} ${isDimmed ? 'dimmed' : ''}`}
                    title={`${code} — Cold Heading (Material • Good • NG)`}
                    onClick={() => selectMachine(code, true)}
                  >
                    <span className="hd-mini-dot hd-dot-ng" aria-hidden="true" />
                    <span>{code}</span>
                    <span className="hd-mini-dots" aria-hidden="true">
                      <span className="hd-mini-dot hd-dot-good" />
                      <span className="hd-mini-dot hd-dot-mat" />
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="map-aisle" title="Jalur Logistik Utama" />

            {/* 2x6 elongated Thread Rolling stations */}
            <div className="map-side-grid">
              {RL_CODES.map((code) => {
                const st = machineSummary[code]?.status ?? 'running';
                const isDimmed = filterMode !== 'all' && filterMode !== 'rolling';
                const isSelected = selectedId === code;
                return (
                  <button
                    key={code}
                    type="button"
                    className={`map-cell st-${st} ${isSelected ? 'selected' : ''} ${isDimmed ? 'dimmed' : ''}`}
                    title={`${code} — Thread Rolling`}
                    onClick={() => selectMachine(code, true)}
                  >
                    {code}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="map-legend">
          <span className="t-item">
            <span className="dot dot-green" />
            Aktif
          </span>
          <span className="t-item">
            <span className="dot dot-amber" />
            Standby
          </span>
          <span className="t-item">
            <span className="dot dot-red" />
            Rawat
          </span>
        </div>

        <div className="crane-status-box">
          <div className="crane-status-label">Status Overhead Crane</div>
          <div className="crane-status-val">{craneStatusText}</div>
          <div className="mono" style={{ fontSize: 10.5, color: 'var(--ink-secondary)' }}>
            Antrean: {craneQueueLength} unit
          </div>
        </div>
      </div>
    </aside>
  );
}
