import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Eye,
  Footprints,
  Hand,
  HardHat,
  RotateCcw,
  ShieldCheck,
  Shirt,
  Smile,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { usePlantStore } from '../../store/usePlantStore';
import type { SafetyApdPreset, SafetyApdState } from '../../types/plant';

interface ApdItemDef {
  key: keyof SafetyApdState;
  label: string;
  desc: string;
  icon: typeof HardHat;
}

const APD_ITEMS: readonly ApdItemDef[] = [
  {
    key: 'helmet',
    label: 'Topi / Helm Safety',
    desc: 'Melindungi kepala dari benturan, jatuhan benda, & bagian mesin.',
    icon: HardHat,
  },
  {
    key: 'vest',
    label: 'Rompi Vest Hi-Vis',
    desc: 'Pita reflektif agar operator mudah terlihat di jalur kerja & forklift.',
    icon: Shirt,
  },
  {
    key: 'boots',
    label: 'Sepatu Safety (Steel-Toe)',
    desc: 'Pelindung ujung baja dari tertimpa benda berat & sol anti-slip oli.',
    icon: Footprints,
  },
  {
    key: 'gloves',
    label: 'Sarung Tangan Safety',
    desc: 'Melindungi tangan dari goresan logam, jepitan, & kontaminasi oli.',
    icon: Hand,
  },
  {
    key: 'mask',
    label: 'Masker & Kacamata Safety',
    desc: 'Melindungi mata dan pernapasan dari debu, uap oli, & percikan.',
    icon: Eye,
  },
];

const QUICK_PRESETS: ReadonlyArray<{
  id: SafetyApdPreset;
  label: string;
  match: (s: SafetyApdState) => boolean;
}> = [
  {
    id: 'full',
    label: 'APD Lengkap',
    match: (s) => s.helmet && s.vest && s.boots && s.gloves && s.mask,
  },
  {
    id: 'vest',
    label: 'Vest Saja',
    match: (s) => !s.helmet && s.vest && !s.boots && !s.gloves && !s.mask,
  },
  {
    id: 'helmet',
    label: 'Topi Saja',
    match: (s) => s.helmet && !s.vest && !s.boots && !s.gloves && !s.mask,
  },
  {
    id: 'boots',
    label: 'Sepatu Saja',
    match: (s) => !s.helmet && !s.vest && s.boots && !s.gloves && !s.mask,
  },
  {
    id: 'none',
    label: 'Lepas Semua',
    match: (s) => !s.helmet && !s.vest && !s.boots && !s.gloves && !s.mask,
  },
];

export function SafetyApdModal() {
  const open = usePlantStore((s) => s.safetyMannequinOpen);
  const viewMode = usePlantStore((s) => s.safetyMannequinView);
  const cleanMode = usePlantStore((s) => s.cleanMode);
  const apd = usePlantStore((s) => s.safetyApd);
  const toggleSafetyApdItem = usePlantStore((s) => s.toggleSafetyApdItem);
  const setSafetyApdPreset = usePlantStore((s) => s.setSafetyApdPreset);
  const setSafetyMannequinView = usePlantStore((s) => s.setSafetyMannequinView);
  const closeSafetyMannequin = usePlantStore((s) => s.closeSafetyMannequin);
  const activateTrainingPreset = usePlantStore((s) => s.activateTrainingPreset);

  if (!open || cleanMode) return null;

  const equippedCount = Object.values(apd).filter(Boolean).length;
  const totalCount = APD_ITEMS.length;
  const isFull = equippedCount === totalCount;
  const isNone = equippedCount === 0;
  const pct = Math.round((equippedCount / totalCount) * 100);

  const statusTone = isFull ? 'full' : isNone ? 'none' : 'partial';
  const statusBadge = isFull
    ? 'APD LENGKAP • SIAP KERJA'
    : isNone
      ? 'TANPA APD • BERISIKO'
      : `APD PARSIAL (${equippedCount}/${totalCount})`;

  const statusHint = isFull
    ? 'Siap Kerja — Zero Accident! Karakter menunjukkan pose jempol aman dengan APD lengkap.'
    : isNone
      ? 'Karakter hidup tanpa APD. Pilih preset cepat atau pasang item APD untuk melihat animasi reaksinya.'
      : apd.helmet && !apd.vest && !apd.boots && !apd.gloves && !apd.mask
        ? 'Karakter menyesuaikan & mengecek posisi Helm Safety di kepala.'
        : apd.vest && !apd.helmet && !apd.boots && !apd.gloves && !apd.mask
          ? 'Karakter merapikan pita reflektif & memamerkan Rompi Vest Hi-Vis.'
          : apd.boots && !apd.helmet && !apd.vest && !apd.gloves && !apd.mask
            ? 'Karakter mengecek ketangguhan ujung baja & pijakan Sepatu Safety.'
            : 'Baru sebagian APD terpasang. Lengkapi seluruh item untuk memenuhi standar keselamatan area kerja.';

  return (
    <aside
      className="panel shadow-board-modal apd-modal"
      role="dialog"
      aria-label="Simulasi Pemasangan APD Patung Safety"
    >
      <div className="sb-modal-header">
        <div className="sb-modal-title-wrap">
          <span className={`sb-modal-badge mono apd-badge-${statusTone}`}>
            {isFull ? <ShieldCheck size={11} /> : <AlertTriangle size={11} />}
            <span>{statusBadge}</span>
          </span>
          <h3 className="sb-modal-title">Simulasi APD — Karakter Safety</h3>
          <div className="sb-modal-sub">
            <Camera size={11} style={{ display: 'inline', verticalAlign: '-1px', marginRight: 4 }} />
            Manusia Realistis • Ekspresi Wajah & Animasi APD
          </div>
        </div>
        <button
          type="button"
          className="btn btn-icon sb-close-btn"
          title="Tutup Simulasi APD (Esc)"
          onClick={closeSafetyMannequin}
        >
          <X size={16} />
        </button>
      </div>

      <div className="sb-modal-body">
        {/* Camera Framing Switch: Full Body vs Close-Up Realistic Face & Expressions */}
        <div className="wb-tab-row" role="tablist" aria-label="Sudut Kamera Karakter">
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'body'}
            className={`wb-tab-btn ${viewMode === 'body' ? 'apd-view-active' : ''}`}
            onClick={() => setSafetyMannequinView('body')}
          >
            <User size={13} />
            <span>Seluruh Badan</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'face'}
            className={`wb-tab-btn ${viewMode === 'face' ? 'apd-view-active' : ''}`}
            onClick={() => setSafetyMannequinView('face')}
          >
            <Smile size={13} />
            <span>Fokus Wajah</span>
          </button>
        </div>

        {/* Live K3 Readiness Progress Card */}
        <div className={`apd-status-card apd-status-${statusTone}`}>
          <div className="apd-status-row">
            <span className="apd-status-label">Kelengkapan APD</span>
            <span className="apd-status-count mono">
              {equippedCount}/{totalCount} ({pct}%)
            </span>
          </div>
          <div className="apd-progress-track">
            <div className="apd-progress-fill" style={{ width: `${pct}%` }} />
          </div>
          <p className="apd-status-hint">{statusHint}</p>
        </div>

        {/* One-Click Quick Presets */}
        <div className="sb-modal-section">
          <div className="sb-section-label">Pilihan Cepat Mode APD</div>
          <div className="apd-preset-grid">
            {QUICK_PRESETS.map((preset) => {
              const active = preset.match(apd);
              const isFullPreset = preset.id === 'full';
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={`apd-preset-btn ${isFullPreset ? 'apd-preset-full' : ''} ${active ? 'active' : ''}`}
                  onClick={() => setSafetyApdPreset(preset.id)}
                >
                  {isFullPreset && <Sparkles size={12} />}
                  {preset.id === 'none' && <RotateCcw size={12} />}
                  <span>{preset.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Individual Toggleable APD Checklist */}
        <div className="sb-modal-section">
          <div className="sb-section-label">Atur Per Item APD (Klik untuk Pasang / Lepas)</div>
          <div className="apd-item-list">
            {APD_ITEMS.map((item) => {
              const Icon = item.icon;
              const on = apd[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={on}
                  className={`apd-item-row ${on ? 'equipped' : ''}`}
                  onClick={() => toggleSafetyApdItem(item.key)}
                >
                  <div className="apd-item-icon-box">
                    <Icon size={15} />
                  </div>
                  <div className="apd-item-copy">
                    <div className="apd-item-name">{item.label}</div>
                    <div className="apd-item-desc">{item.desc}</div>
                  </div>
                  <span className={`apd-toggle-pill mono ${on ? 'on' : 'off'}`}>
                    {on ? (
                      <>
                        <CheckCircle2 size={11} />
                        <span>ON</span>
                      </>
                    ) : (
                      <span>OFF</span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="sb-modal-footer">
        <button
          type="button"
          className="btn btn-outline sb-switch-btn"
          onClick={() => activateTrainingPreset('tcSafetyZone')}
        >
          <span>Lihat Safety Zone</span>
        </button>
        <button type="button" className="btn btn-active-blue" onClick={closeSafetyMannequin}>
          Tutup
        </button>
      </div>
    </aside>
  );
}
