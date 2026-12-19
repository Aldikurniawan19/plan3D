import { ArrowLeftRight, CheckCircle2, Wrench, X } from 'lucide-react';
import { usePlantStore } from '../../store/usePlantStore';

const BOARD_DETAILS = {
  heading: {
    badge: '5S SHADOW BOARD',
    title: 'Line Cold Heading (HD-1 s/d HD-6)',
    subtitle: 'Dinding Selatan — Area Cold Heading',
    summary:
      'Papan alat visual berstandar 5S yang memetakan siluet bayangan di belakang setiap perkakas kerja. Alat yang hilang atau belum dikembalikan langsung terlihat dalam sekali pandang saat pergantian shift.',
    categories: [
      {
        label: 'Baris Atas — Kunci & Pengencang',
        items: '11 kunci pas/ring kombinasi (13–26 mm, 1/2", 1/4") dan 6 kunci T/Allen set untuk penyetelan die dan baut pelurus kawat.',
      },
      {
        label: 'Baris Tengah — Alat Setelan & Pemeliharaan',
        items: 'Kunci torsi (torque wrench), gergaji besi, palu machinist, palu gagang kayu, tape dispenser, 4 obeng presisi, serta klem & alat ukur kuning.',
      },
      {
        label: 'Baris Bawah — Perkakas Tangan & Pengungkit',
        items: '5 tang/gunting potong, scraper pembersih serpihan, extension bar krom, breaker bar, dan linggis/pry bar.',
      },
    ],
    otherId: 'rolling' as const,
    otherLabel: 'Lihat Board Rolling',
  },
  rolling: {
    badge: '5S SHADOW BOARD',
    title: 'Line Thread Rolling (RL-11 s/d RL-26)',
    subtitle: 'Dinding Selatan — Area Thread Rolling',
    summary:
      'Papan kontrol perkakas 5S khusus lini Thread Rolling untuk mempercepat pergantian flat-die, pemeliharaan nozzle cutting oil, dan penyetelan vibratory hopper sekaligus mencegah kehilangan alat.',
    categories: [
      {
        label: 'Baris Atas — Kunci & Pengencang',
        items: '11 kunci pas/ring kombinasi (13–26 mm, 1/2", 1/4") dan 6 kunci T/Allen set untuk penguncian flat-die & klem hopper.',
      },
      {
        label: 'Baris Tengah — Alat Setelan & Pemeliharaan',
        items: 'Kunci torsi (torque wrench), gergaji besi, palu machinist, palu gagang kayu, tape dispenser, 4 obeng presisi, serta klem & alat ukur kuning.',
      },
      {
        label: 'Baris Bawah — Perkakas Tangan & Pengungkit',
        items: '5 tang/gunting potong, scraper pembersih residu oli, extension bar krom, breaker bar, dan linggis/pry bar.',
      },
    ],
    otherId: 'heading' as const,
    otherLabel: 'Lihat Board Heading',
  },
} as const;

export function ShadowBoardModal() {
  const shadowBoardId = usePlantStore((s) => s.shadowBoardId);
  const cleanMode = usePlantStore((s) => s.cleanMode);
  const closeShadowBoard = usePlantStore((s) => s.closeShadowBoard);
  const openShadowBoard = usePlantStore((s) => s.openShadowBoard);

  if (!shadowBoardId || cleanMode) return null;

  const info = BOARD_DETAILS[shadowBoardId];

  return (
    <aside className="panel shadow-board-modal" role="dialog" aria-label={`Penjelasan ${info.title}`}>
      <div className="sb-modal-header">
        <div className="sb-modal-title-wrap">
          <span className="sb-modal-badge mono">
            <Wrench size={11} />
            <span>{info.badge}</span>
          </span>
          <h3 className="sb-modal-title">{info.title}</h3>
          <div className="sb-modal-sub">{info.subtitle}</div>
        </div>
        <button
          type="button"
          className="btn btn-icon sb-close-btn"
          title="Tutup Penjelasan (Esc)"
          onClick={closeShadowBoard}
        >
          <X size={16} />
        </button>
      </div>

      <div className="sb-modal-body">
        <p className="sb-modal-summary">{info.summary}</p>

        <div className="sb-modal-section">
          <div className="sb-section-label">Daftar Perkakas 3D di Papan</div>
          <div className="sb-cat-list">
            {info.categories.map((cat) => (
              <div key={cat.label} className="sb-cat-item">
                <div className="sb-cat-title">{cat.label}</div>
                <div className="sb-cat-desc">{cat.items}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="sb-modal-section">
          <div className="sb-section-label">Fungsi Utama 5S</div>
          <ul className="sb-benefit-list">
            <li>
              <CheckCircle2 size={13} className="sb-check-icon" />
              <span>Deteksi instan alat yang belum kembali melalui siluet bayangan.</span>
            </li>
            <li>
              <CheckCircle2 size={13} className="sb-check-icon" />
              <span>Memangkas waktu pencarian kunci saat setup / changeover mesin.</span>
            </li>
            <li>
              <CheckCircle2 size={13} className="sb-check-icon" />
              <span>Menjaga standar kerapihan & keselamatan kerja (Seiton & Seiketsu).</span>
            </li>
          </ul>
        </div>
      </div>

      <div className="sb-modal-footer">
        <button
          type="button"
          className="btn btn-outline sb-switch-btn"
          onClick={() => openShadowBoard(info.otherId)}
        >
          <ArrowLeftRight size={14} />
          <span>{info.otherLabel}</span>
        </button>
        <button type="button" className="btn btn-active-blue" onClick={closeShadowBoard}>
          Tutup
        </button>
      </div>
    </aside>
  );
}
