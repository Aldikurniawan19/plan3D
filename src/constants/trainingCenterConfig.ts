import type { TrainingCamPresetKey } from '../types/plant';

/**
 * Spatial configuration for the Training Center building:
 * - Asymmetric rectangular hall widened to the LEFT (-X) and elongated along Z (36 m wide x 52 m long):
 *   Left wing: 20.2 m (X: -22 .. -1.8) | Center Walkway: 3.6 m (X: -1.8 .. +1.8) | Right wing: 12.2 m (X: +1.8 .. +14)
 * - Divided into 2 large 26 m-long rooms by a full-height dividing wall at Z = 0 with a central doorway:
 *   1) South (Z: 0 .. +26): Ruang Training Mesin
 *   2) North (Z: -26 .. 0): Ruang Tes & Kelas
 */
export const TRAINING_CENTER = {
  minX: -22, // Extended +8 m wider to the Left (West)
  maxX: 14, // Total width = 36 m
  minZ: -36, // North wall (Ruang Tes & Kelas — 36 m deep, comfortably fitting Safety, Mentality, Product, Quality & Area Machining)
  maxZ: 26, // South wall (Ruang Training Mesin — 26 m deep; total length = 62 m)
  dividerZ: 0, // Center dividing wall
  aisleWidth: 3.6,
  dividerDoorW: 3.4,
  dividerDoorH: 2.8,
  southExitDoorW: 2.8,
  southExitDoorH: 2.6,
  wallH: 7.6,
  curbH: 0.28,
  zoomMinDist: 1.8,
  zoomMaxDist: 116.0,
} as const;

export interface TrainingCamPresetInfo {
  key: TrainingCamPresetKey;
  label: string;
  shortLabel: string;
  subtitle: string;
  pos: [number, number, number];
  target: [number, number, number];
}

export const TRAINING_CAM_PRESET_LIST: TrainingCamPresetInfo[] = [
  {
    key: 'tcAisle',
    label: 'Lorong Utama',
    shortLabel: 'Lorong',
    subtitle: 'Pandangan jalur tengah menuju pintu pemisah',
    pos: [0.4, 4.3, 24.2],
    target: [-1.0, 1.35, -6.0],
  },
  {
    key: 'tcMachineRoom',
    label: 'Training Mesin',
    shortLabel: 'Training Mesin',
    subtitle: 'Ruang 1 (Selatan) — sisi kiri lebar & kanan jalur',
    pos: [11.2, 6.2, 23.8],
    target: [-5.5, 1.1, 11.5],
  },
  {
    key: 'tcPlatingLine',
    label: 'Mesin Plating / Surface',
    shortLabel: 'Mesin Plating',
    subtitle: 'Board Kaizen Biru, lini 6 tangki otomatis, hoist gantry & toren hitam',
    pos: [-1.6, 2.35, 16.4],
    target: [7.8, 1.3, 15.8],
  },
  {
    key: 'tcEdmCorner',
    label: 'Mesin EDM & Pojok',
    shortLabel: 'EDM & Pojok',
    subtitle: 'EDM SF-230 Cyan, Mesin Sortir Optik, Sekat Hijau & Mesin Flywheel',
    pos: [2.6, 2.1, 24.4],
    target: [9.2, 1.2, 22.4],
  },
  {
    key: 'tcRobotCell',
    label: 'Robot Cell 6-Axis',
    shortLabel: 'Robot Cell',
    subtitle: 'Lengan robot 6-sumbu, pagar kawat/kaca, perisai amber & konsol HMI',
    pos: [2.8, 2.05, 8.2],
    target: [9.0, 1.15, 7.0],
  },
  {
    key: 'tcWarehouseSim',
    label: 'Simulator Warehouse',
    shortLabel: 'Sim. Warehouse',
    subtitle: 'Post Kanban, FIFO Wire Mini, Truk Mini & Simulator Warehouse Tool',
    pos: [-1.4, 2.25, 18.8],
    target: [-6.8, 1.15, 23.2],
  },
  {
    key: 'tcHeatTreat',
    label: 'Lini Heat Treatment',
    shortLabel: 'Heat Treatment',
    subtitle: 'Panel Quenching/Tempering 3-Kabinet & Lini Tungku Miniatur 8-Tahap',
    pos: [-3.2, 2.55, 6.2],
    target: [-9.5, 1.25, 11.6],
  },
  {
    key: 'tcGreenMachines',
    label: 'Mesin Barrel–Heading',
    shortLabel: 'Barrel–Heading',
    subtitle: 'Mesin Barrel, Washing, Cutting, Post Kanban, Thread Rolling & Cold Heading',
    pos: [0.85, 2.25, 16.2],
    target: [-5.2, 1.0, 14.2],
  },
  {
    key: 'tcTestRoom',
    label: 'Ruang Tes & Kelas',
    shortLabel: 'Ruang Tes',
    subtitle: 'Ruang 2 (Utara) — kelas, tes & office',
    pos: [11.4, 6.8, -2.5],
    target: [-5.5, 1.1, -16.5],
  },
  {
    key: 'tcClassroom',
    label: 'Class Room',
    shortLabel: 'Ruang Kelas',
    subtitle: 'Ruang kelas kaca, 18 meja, proyektor & papan tulis',
    pos: [-6.8, 2.05, -2.2],
    target: [-16.6, 1.3, -6.2],
  },
  {
    key: 'tcOffice',
    label: 'Office Room',
    shortLabel: 'Office Room',
    subtitle: 'Ruang rapat, TV presentasi, meja kerja & sertifikat',
    pos: [-5.6, 2.05, -16.4],
    target: [-16.8, 1.35, -16.4],
  },
  {
    key: 'tcOfficeNorthBay',
    label: 'Galeri & Tool License',
    shortLabel: 'Galeri SHTS',
    subtitle: 'Saga Tempo Doeloe, Tool License, Plakat Penghargaan & Area Belajar 5R',
    pos: [-2.8, 2.15, -24.2],
    target: [-11.8, 1.25, -33.2],
  },
  {
    key: 'tcBasicSkill',
    label: 'Basic Skill Zone',
    shortLabel: 'Basic Skill',
    subtitle: 'Brazilian Game, Meja 5R Ideal & Electrical Trainer',
    pos: [-0.8, 2.35, -22.2],
    target: [-6.8, 1.15, -10.7],
  },
  {
    key: 'tcSafetyZone',
    label: 'Safety Zone',
    shortLabel: 'Safety Zone',
    subtitle: 'Gerbang K3, Tangga Handrail, 3 Tong Sampah & Simulator 5R',
    pos: [-2.8, 2.05, -5.8],
    target: [7.6, 1.4, -5.8],
  },
  {
    key: 'tcSafetyMannequin',
    label: 'Patung Safety (APD)',
    shortLabel: 'Patung APD',
    subtitle: 'Fokus patung & simulasi pemasangan APD (Vest, Topi, Sepatu, Lengkap)',
    pos: [3.58, 1.24, -3.92],
    target: [3.16, 0.9, -0.76],
  },
  {
    key: 'tcBasicMentality',
    label: 'Basic Mentality',
    shortLabel: 'Mentality',
    subtitle: 'Rambu Safety, Work Habits, SOP 5R & Corporate Values',
    pos: [-1.4, 2.05, -13.8],
    target: [8.8, 1.45, -13.8],
  },
  {
    key: 'tcProductKnowledge',
    label: 'Product Knowledge',
    shortLabel: 'Product',
    subtitle: 'Motor Display Saga Hikari, Lemari Kaca Sampel & Blueprint',
    pos: [-1.4, 2.05, -19.8],
    target: [8.8, 1.35, -19.8],
  },
  {
    key: 'tcQualityAwareness',
    label: 'Quality Awareness',
    shortLabel: 'Quality',
    subtitle: 'Vespa Putih Saga Hikari, Meja Inspeksi NG/OK & Tower Andon',
    pos: [-1.4, 2.05, -25.8],
    target: [8.8, 1.35, -25.8],
  },
  {
    key: 'tcMachining',
    label: 'Area Machining',
    shortLabel: 'Machining',
    subtitle: 'Area Inspection & Production, Meja Granite, C.O.I. & Simulator Bubut',
    pos: [-1.4, 2.05, -31.8],
    target: [8.8, 1.35, -31.8],
  },
  {
    key: 'tcDividerDoor',
    label: 'Pintu Pemisah',
    shortLabel: 'Pintu Tengah',
    subtitle: 'Portal kaca Training Center & banner Welcome To',
    pos: [0.0, 2.35, 7.4],
    target: [0.0, 2.2, 0.0],
  },
  {
    key: 'tcIso',
    label: 'Isometrik',
    shortLabel: 'Isometrik',
    subtitle: 'Sudut 3D menyeluruh Training Center',
    pos: [-44.0, 36.0, 32.0],
    target: [-4.0, 1.0, -5.0],
  },
  {
    key: 'tcTop90',
    label: 'Tampak Atas',
    shortLabel: 'Atas',
    subtitle: 'Denah penuh 2 ruangan dari atas',
    pos: [-4.0, 78.0, -4.95],
    target: [-4.0, 0.0, -5.0],
  },
];

export const TRAINING_CAM_PRESETS: Record<
  TrainingCamPresetKey,
  { pos: [number, number, number]; target: [number, number, number] }
> = TRAINING_CAM_PRESET_LIST.reduce(
  (acc, item) => {
    acc[item.key] = { pos: item.pos, target: item.target };
    return acc;
  },
  {} as Record<
    TrainingCamPresetKey,
    { pos: [number, number, number]; target: [number, number, number] }
  >
);
