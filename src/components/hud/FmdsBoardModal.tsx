import { ArrowLeftRight, CheckCircle2, ClipboardList, X } from 'lucide-react';
import { usePlantStore } from '../../store/usePlantStore';

const FMDS_DETAILS = {
  heading: {
    badge: 'FMDS • MIERUKA BOARD',
    title: 'FMDS Board — Line Cold Heading',
    subtitle: 'Area Lantai Cold Heading — Sebelah Polybox HD',
    summary:
      'Papan manajemen visual harian (Floor Management Development System / Mieruka Board) untuk memantau kinerja lini Cold Heading secara transparan dalam satu tampilan. Memudahkan pimpinan dan operator melihat kondisi normal maupun abnormal serta menindaklanjuti masalah langsung di lantai produksi.',
    otherId: 'rolling' as const,
    otherLabel: 'Lihat Board Rolling',
  },
  rolling: {
    badge: 'FMDS • MIERUKA BOARD',
    title: 'FMDS Board — Line Thread Rolling',
    subtitle: 'Area Lantai Thread Rolling — Sebelah Polybox RL',
    summary:
      'Papan kontrol visual harian (Floor Management Development System / Mieruka Board) untuk memantau pencapaian KPI lini Thread Rolling secara real-time selama briefing pergantian shift dan rapat harian 5–10 menit bersama tim produksi & maintenance.',
    otherId: 'heading' as const,
    otherLabel: 'Lihat Board Heading',
  },
} as const;

const SQDCME_PILLARS = [
  {
    key: 'Safety',
    desc: 'Safety Calendar (Safe day hijau, Near Miss kuning, Accident merah), target Safety 0-Accident, serta aktivitas Kaizen keselamatan.',
  },
  {
    key: 'Quality',
    desc: 'Pemantauan Cust claim (keluhan pelanggan), jumlah temuan NG harian, dan program NG Heading Reduction.',
  },
  {
    key: 'Cost',
    desc: 'Kontrol rasio limbah material (Scrap ratio) dan rencana aksi penurunan biaya (Scrap reduction).',
  },
  {
    key: 'Delivery',
    desc: 'Pencapaian target output harian (Prod Ach) dan peningkatan efektivitas mesin (O.R. Rolling Improvement).',
  },
  {
    key: 'Morale',
    desc: 'Partisipasi tim dalam gugus kendali mutu (QCC), sistem saran (SS), dan persiapan Kubota QCC Contest.',
  },
  {
    key: 'Env',
    desc: 'Slot pemantauan kebersihan lingkungan kerja, pemilahan limbah B3/Recycle, serta efisiensi energi.',
  },
] as const;

export function FmdsBoardModal() {
  const fmdsBoardId = usePlantStore((s) => s.fmdsBoardId);
  const cleanMode = usePlantStore((s) => s.cleanMode);
  const openFmdsBoard = usePlantStore((s) => s.openFmdsBoard);
  const closeFmdsBoard = usePlantStore((s) => s.closeFmdsBoard);

  if (!fmdsBoardId || cleanMode) return null;

  const info = FMDS_DETAILS[fmdsBoardId];

  return (
    <aside className="panel shadow-board-modal" role="dialog" aria-label={`Penjelasan ${info.title}`}>
      <div className="sb-modal-header">
        <div className="sb-modal-title-wrap">
          <span className="sb-modal-badge mono">
            <ClipboardList size={11} />
            <span>{info.badge}</span>
          </span>
          <h3 className="sb-modal-title">{info.title}</h3>
          <div className="sb-modal-sub">{info.subtitle}</div>
        </div>
        <button
          type="button"
          className="btn btn-icon sb-close-btn"
          title="Tutup Penjelasan (Esc)"
          onClick={closeFmdsBoard}
        >
          <X size={16} />
        </button>
      </div>

      <div className="sb-modal-body">
        <p className="sb-modal-summary">{info.summary}</p>

        <div className="sb-modal-section">
          <div className="sb-section-label">6 Pilar KPI (S-Q-C-D-M-E) pada Papan</div>
          <div className="sb-cat-list">
            {SQDCME_PILLARS.map((pillar) => (
              <div key={pillar.key} className="sb-cat-item">
                <div className="sb-cat-title">{pillar.key}</div>
                <div className="sb-cat-desc">{pillar.desc}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="sb-modal-section">
          <div className="sb-section-label">Kegunaan Utama di Lantai Produksi</div>
          <ul className="sb-benefit-list">
            <li>
              <CheckCircle2 size={13} className="sb-check-icon" />
              <span>Acuan meeting harian 5–10 menit (asaichi) antara operator, leader, dan supervisor.</span>
            </li>
            <li>
              <CheckCircle2 size={13} className="sb-check-icon" />
              <span>Visualisasi cepat gap target vs aktual agar masalah langsung dieskalasi & ditangani.</span>
            </li>
            <li>
              <CheckCircle2 size={13} className="sb-check-icon" />
              <span>Melacak progres proyek perbaikan berkelanjutan (Kaizen, NG & scrap reduction, QCC).</span>
            </li>
          </ul>
        </div>
      </div>

      <div className="sb-modal-footer">
        <button
          type="button"
          className="btn btn-outline sb-switch-btn"
          onClick={() => openFmdsBoard(info.otherId)}
        >
          <ArrowLeftRight size={14} />
          <span>{info.otherLabel}</span>
        </button>
        <button type="button" className="btn btn-active-blue" onClick={closeFmdsBoard}>
          Tutup
        </button>
      </div>
    </aside>
  );
}
