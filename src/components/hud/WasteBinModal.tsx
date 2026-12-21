import { AlertTriangle, ArrowLeftRight, CheckCircle2, Recycle, Trash2, X } from 'lucide-react';
import { usePlantStore } from '../../store/usePlantStore';

const STATION_META = {
  'waste-hd': {
    label: 'Line Cold Heading',
    subtitle: 'Area Utara dekat HD-1 — Jalur Melintang',
    otherId: 'waste-rl1' as const,
    otherLabel: 'Lihat Tong Rolling',
  },
  'waste-rl1': {
    label: 'Line Thread Rolling',
    subtitle: 'Area Utara dekat RL-11 — Sudut Lorong Utama',
    otherId: 'waste-hd' as const,
    otherLabel: 'Lihat Tong Heading',
  },
} as const;

const BIN_GUIDE = {
  b3: {
    colorName: 'MERAH — LIMBAH B3',
    title: 'Bak Sampah B3 (Bahan Berbahaya & Beracun)',
    summary:
      'Digunakan khusus untuk limbah industri yang mengandung bahan kimia, oli/pelumas, atau zat berbahaya yang dapat mencemari lingkungan dan membahayakan kesehatan apabila tercampur dengan sampah biasa.',
    examples: [
      'Kain majun, lap, & sarung tangan yang terkontaminasi oli / cutting oil',
      'Botol, jerigen, atau kaleng bekas pelumas, thinner, & bahan kimia',
      'Filter oli bekas, residu sludge/kerak pelumas dari mesin',
      'Baterai bekas, lampu TL, aerosol bertekanan, & kemasan B3 lainnya',
    ],
    prohibited: 'Dilarang membuang sisa makanan, kertas bersih, atau plastik kemasan minuman ke tong merah.',
    handling:
      'Pastikan tutup selalu rapat, gunakan sarung tangan saat membuang, dan serahkan ke TPS Limbah B3 sesuai jadwal.',
  },
  recycle: {
    colorName: 'KUNING — RECYCLE (DAUR ULANG)',
    title: 'Bak Sampah RECYCLE (Daur Ulang)',
    summary:
      'Digunakan untuk sampah anorganik kering dan bersih yang masih bernilai ekonomi serta dapat didaur ulang kembali tanpa risiko kontaminasi oli atau bahan berbahaya.',
    examples: [
      'Botol plastik minuman, gelas/cup plastik, & plastik pembungkus bersih',
      'Kardus, karton kemasan komponen, & kertas checksheet bekas non-oli',
      'Kaleng minuman aluminium atau kemasan logam bersih',
      'Potongan tali strapping plastik & selotip kering non-B3',
    ],
    prohibited: 'Dilarang membuang majun berminyak, kemasan bahan kimia, atau sampah basah/sisa makanan.',
    handling:
      'Pastikan sampah dalam kondisi kering & tidak berminyak, pipihkan kardus/botol bila perlu agar kapasitas optimal.',
  },
} as const;

export function WasteBinModal() {
  const selection = usePlantStore((s) => s.wasteBinSelection);
  const cleanMode = usePlantStore((s) => s.cleanMode);
  const openWasteBin = usePlantStore((s) => s.openWasteBin);
  const closeWasteBin = usePlantStore((s) => s.closeWasteBin);

  if (!selection || cleanMode) return null;

  const station = STATION_META[selection.stationId];
  const guide = BIN_GUIDE[selection.bin];
  const isB3 = selection.bin === 'b3';

  return (
    <aside
      className="panel shadow-board-modal"
      role="dialog"
      aria-label={`Panduan ${guide.title}`}
    >
      <div className="sb-modal-header">
        <div className="sb-modal-title-wrap">
          <span className={`sb-modal-badge mono ${isB3 ? 'wb-badge-b3' : 'wb-badge-recycle'}`}>
            {isB3 ? <Trash2 size={11} /> : <Recycle size={11} />}
            <span>{guide.colorName}</span>
          </span>
          <h3 className="sb-modal-title">{guide.title}</h3>
          <div className="sb-modal-sub">
            {station.label} — {station.subtitle}
          </div>
        </div>
        <button
          type="button"
          className="btn btn-icon sb-close-btn"
          title="Tutup Penjelasan (Esc)"
          onClick={closeWasteBin}
        >
          <X size={16} />
        </button>
      </div>

      <div className="sb-modal-body">
        {/* Quick toggle between Red B3 and Yellow RECYCLE at the focused station */}
        <div className="wb-tab-row" role="tablist" aria-label="Pilih Warna Tong Sampah">
          <button
            type="button"
            role="tab"
            aria-selected={isB3}
            className={`wb-tab-btn ${isB3 ? 'wb-tab-active-b3' : ''}`}
            onClick={() => openWasteBin(selection.stationId, 'b3')}
          >
            <span className="wb-dot wb-dot-red" />
            <span>Merah (B3)</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={!isB3}
            className={`wb-tab-btn ${!isB3 ? 'wb-tab-active-recycle' : ''}`}
            onClick={() => openWasteBin(selection.stationId, 'recycle')}
          >
            <span className="wb-dot wb-dot-yellow" />
            <span>Kuning (Recycle)</span>
          </button>
        </div>

        <p className="sb-modal-summary">{guide.summary}</p>

        <div className="sb-modal-section">
          <div className="sb-section-label">Jenis Sampah yang Dibuang di Tong Ini</div>
          <ul className="sb-benefit-list">
            {guide.examples.map((item) => (
              <li key={item}>
                <CheckCircle2
                  size={13}
                  className={isB3 ? 'wb-icon-red' : 'wb-icon-amber'}
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className={`wb-note-box ${isB3 ? 'wb-note-b3' : 'wb-note-recycle'}`}>
          <AlertTriangle size={14} className="wb-note-icon" />
          <div className="wb-note-text">
            <strong>Perhatian:</strong> {guide.prohibited}
          </div>
        </div>

        <div className="sb-cat-item">
          <div className="sb-cat-title">Prosedur Penanganan</div>
          <div className="sb-cat-desc">{guide.handling}</div>
        </div>
      </div>

      <div className="sb-modal-footer">
        <button
          type="button"
          className="btn btn-outline sb-switch-btn"
          onClick={() => openWasteBin(station.otherId, selection.bin)}
        >
          <ArrowLeftRight size={14} />
          <span>{station.otherLabel}</span>
        </button>
        <button type="button" className="btn btn-active-blue" onClick={closeWasteBin}>
          Tutup
        </button>
      </div>
    </aside>
  );
}
