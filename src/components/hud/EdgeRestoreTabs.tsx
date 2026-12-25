import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Eye } from 'lucide-react';
import { usePlantStore } from '../../store/usePlantStore';

export function EdgeRestoreTabs() {
  const activeRoom = usePlantStore((s) => s.activeRoom);
  const walkMode = usePlantStore((s) => s.walkMode);
  const cleanMode = usePlantStore((s) => s.cleanMode);
  const panels = usePlantStore((s) => s.panels);
  const selectedId = usePlantStore((s) => s.selectedId);

  const setCleanMode = usePlantStore((s) => s.setCleanMode);
  const setPanelHidden = usePlantStore((s) => s.setPanelHidden);

  return (
    <>
      <button
        id="btn-restore-all"
        className={cleanMode ? 'visible' : ''}
        type="button"
        title="Tampilkan Semua Menu (H)"
        onClick={() => setCleanMode(false)}
      >
        <Eye className="icon" />
        <span>Tampilkan Menu (H)</span>
      </button>

      <button
        id="tab-top"
        className={`edge-tab ${!cleanMode && panels.topHidden ? 'visible' : ''}`}
        type="button"
        title="Tampilkan Menu Atas"
        onClick={() => setPanelHidden('topHidden', false)}
      >
        <ChevronDown className="icon" />
        <span>Menu Atas</span>
      </button>

      {activeRoom === 'plan2' && (
        <>
          <button
            id="tab-left"
            className={`edge-tab ${!cleanMode && panels.leftHidden ? 'visible' : ''}`}
            type="button"
            title="Buka Denah Plan 2 & Crane"
            onClick={() => setPanelHidden('leftHidden', false)}
          >
            <ChevronRight className="icon" />
            <span>Denah</span>
          </button>

          <button
            id="tab-right"
            className={`edge-tab ${!cleanMode && selectedId && panels.rightHidden ? 'visible' : ''}`}
            type="button"
            title="Buka Inspektor Mesin"
            onClick={() => setPanelHidden('rightHidden', false)}
          >
            <ChevronLeft className="icon" />
            <span className="mono">{selectedId ?? 'Unit'}</span>
          </button>
        </>
      )}

      <button
        id="tab-bottom"
        className={`edge-tab ${!cleanMode && panels.bottomHidden && !(activeRoom === 'training' && walkMode) ? 'visible' : ''}`}
        type="button"
        title="Tampilkan Navigasi Kamera & Zoom"
        onClick={() => setPanelHidden('bottomHidden', false)}
      >
        <ChevronUp className="icon" />
        <span>Kamera &amp; Zoom</span>
      </button>
    </>
  );
}
