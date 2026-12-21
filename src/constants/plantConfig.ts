import type { CamPresetKey, MachineConfig, MachineStatus } from '../types/plant';

export const PLANT = {
  minX: -22,
  maxX: 22,
  minZ: -58.5, // North wall (Expanded Raw Material Room with 5x10 coils + East truck loading bay)
  maxZ: 22, // South wall (Production front)
  fenceZ: -16.5, // Yellow 140cm fence separating Raw Material & Production
  wallH: 9.2,
  curbH: 0.28,
  craneY: 7.45,
  zoomMinDist: 1.8,
  zoomMaxDist: 128.0,
} as const;

export interface CamPresetInfo {
  key: CamPresetKey;
  label: string;
  shortLabel: string;
  subtitle: string;
  group: 'overview' | 'production' | 'material' | 'safety';
  pos: [number, number, number];
  target: [number, number, number];
}

export const CAM_PRESET_LIST: CamPresetInfo[] = [
  {
    key: 'aisle',
    label: 'Sudut Lorong Utama',
    shortLabel: 'Lorong',
    subtitle: 'Pandangan utama jalur tengah produksi',
    group: 'overview',
    pos: [0.4, 5.2, 20.6],
    target: [0.0, 1.5, -4.0],
  },
  {
    key: 'hdArea',
    label: 'Area Cold Heading',
    shortLabel: 'Area Heading',
    subtitle: 'Lini mesin Cold Heading & stand material',
    group: 'production',
    pos: [-2.4, 6.2, 16.5],
    target: [-12.0, 1.1, -1.5],
  },
  {
    key: 'hdDetail',
    label: 'Detail Mesin Heading',
    shortLabel: 'Detail Heading',
    subtitle: 'Unit HD-3, box GOOD/NG & operator',
    group: 'production',
    pos: [-6.4, 3.2, 5.4],
    target: [-12.2, 1.0, 0.0],
  },
  {
    key: 'rlArea',
    label: 'Area Thread Rolling',
    shortLabel: 'Area Rolling',
    subtitle: 'Lini mesin Thread Rolling',
    group: 'production',
    pos: [2.4, 6.4, 16.5],
    target: [11.8, 1.2, -0.5],
  },
  {
    key: 'rlDetail',
    label: 'Detail Mesin Rolling',
    shortLabel: 'Detail Rolling',
    subtitle: 'Flat-die, cutting oil, flywheel & hopper',
    group: 'production',
    pos: [5.4, 2.35, 2.85],
    target: [7.25, 1.44, 0.02],
  },
  {
    key: 'handlift',
    label: 'Logistik Handlift',
    shortLabel: 'Handlift',
    subtitle: 'Pengantaran box GOOD ke mesin Rolling',
    group: 'production',
    pos: [-2.6, 2.6, 8.8],
    target: [0.5, 0.9, 1.6],
  },
  {
    key: 'crossRoad',
    label: 'Pagar & Jalur Melintang',
    shortLabel: 'Jalur & Pagar',
    subtitle: 'Jalur melintang & akses pintu samping',
    group: 'material',
    pos: [0.0, 5.2, -7.2],
    target: [0.0, 1.4, -15.4],
  },
  {
    key: 'raw',
    label: 'Ruang Bahan Baku',
    shortLabel: 'Ruang Bahan',
    subtitle: 'Penyimpanan Wire Rod & Loading Bay Truk',
    group: 'material',
    pos: [-2.0, 14.5, -13.5],
    target: [2.0, 1.2, -38.0],
  },
  {
    key: 'raw45k',
    label: 'Wire Rod Grade 45K',
    shortLabel: 'Grade 45K',
    subtitle: 'Gulungan wire rod 45K (5×10) & timbangan',
    group: 'material',
    pos: [-4.8, 5.4, -18.5],
    target: [-13.5, 1.15, -32.0],
  },
  {
    key: 'raw35k',
    label: 'Wire Rod Grade 35K',
    shortLabel: 'Grade 35K',
    subtitle: 'Gulungan wire rod 35K (5×10) & meja QC',
    group: 'material',
    pos: [4.8, 5.4, -18.5],
    target: [13.5, 1.15, -32.0],
  },
  {
    key: 'sbHeading',
    label: 'Shadow Board Heading',
    shortLabel: 'SB Heading',
    subtitle: 'Papan alat 5S & penjelasan lini HD',
    group: 'safety',
    pos: [-11.15, 2.09, 17.74],
    target: [-11.15, 2.05, 21.84],
  },
  {
    key: 'sbRolling',
    label: 'Shadow Board Rolling',
    shortLabel: 'SB Rolling',
    subtitle: 'Papan alat 5S & penjelasan lini RL',
    group: 'safety',
    pos: [12.85, 2.09, 17.74],
    target: [12.85, 2.05, 21.84],
  },
  {
    key: 'postersHd',
    label: 'Poster Dinding Heading',
    shortLabel: 'Poster HD',
    subtitle: 'Poster Safety First & 5R dinding selatan',
    group: 'safety',
    pos: [-12.0, 5.2, 13.8],
    target: [-12.0, 5.15, 21.86],
  },
  {
    key: 'postersRl',
    label: 'Poster Dinding Rolling',
    shortLabel: 'Poster RL',
    subtitle: 'Poster 5R & Safety First dinding selatan',
    group: 'safety',
    pos: [12.0, 5.2, 13.8],
    target: [12.0, 5.15, 21.86],
  },
  {
    key: 'aparHd',
    label: 'APAR Sisi Heading',
    shortLabel: 'APAR HD',
    subtitle: 'Tabung pemadam tiang barat',
    group: 'safety',
    pos: [-18.2, 2.25, -2.55],
    target: [-21.42, 2.02, -3.8],
  },
  {
    key: 'aparRl',
    label: 'APAR Sisi Rolling',
    shortLabel: 'APAR RL',
    subtitle: 'Tabung pemadam tiang timur',
    group: 'safety',
    pos: [18.9, 2.28, -2.35],
    target: [21.42, 2.02, -3.8],
  },
  {
    key: 'wasteHd',
    label: 'Tong Sampah Heading',
    shortLabel: 'Tong HD',
    subtitle: 'Bak B3 (merah) & Recycle (kuning) HD-1',
    group: 'safety',
    pos: [-10.23, 1.04, -15.74],
    target: [-10.23, 0.48, -13.36],
  },
  {
    key: 'wasteRl',
    label: 'Tong Sampah Rolling',
    shortLabel: 'Tong RL',
    subtitle: 'Bak B3 (merah) & Recycle (kuning) RL-11',
    group: 'safety',
    pos: [4.67, 1.04, -15.74],
    target: [4.67, 0.48, -13.36],
  },
  {
    key: 'fmdsHd',
    label: 'FMDS Board Heading',
    shortLabel: 'FMDS HD',
    subtitle: 'Mieruka board SQDCME lini HD',
    group: 'safety',
    pos: [-6.03, 1.72, 16.95],
    target: [-6.03, 1.62, 19.92],
  },
  {
    key: 'fmdsRl',
    label: 'FMDS Board Rolling',
    shortLabel: 'FMDS RL',
    subtitle: 'Mieruka board SQDCME lini RL',
    group: 'safety',
    pos: [7.47, 1.72, 16.95],
    target: [7.47, 1.62, 19.92],
  },
  {
    key: 'iso',
    label: 'Isometrik',
    shortLabel: 'Isometrik',
    subtitle: 'Sudut 3D menyeluruh gedung Plan 2',
    group: 'overview',
    pos: [-44.0, 34.0, 28.0],
    target: [0.0, 1.0, -12.0],
  },
  {
    key: 'top90',
    label: 'Tampak Atas',
    shortLabel: 'Tampak Atas',
    subtitle: 'Tampilan denah penuh dari atas',
    group: 'overview',
    pos: [0.0, 82.0, -18.2],
    target: [0.0, 0.0, -18.25],
  },
];

export const CAM_PRESETS: Record<
  CamPresetKey,
  { pos: [number, number, number]; target: [number, number, number] }
> = CAM_PRESET_LIST.reduce(
  (acc, item) => {
    acc[item.key] = { pos: item.pos, target: item.target };
    return acc;
  },
  {} as Record<CamPresetKey, { pos: [number, number, number]; target: [number, number, number] }>
);

// 1x6 elongated Cold Heading stations (HD-1 .. HD-6) shifted slightly South to leave clean trash-bin space along cross-road
const HD_CENTER_X = -13.8;
const HD_Z_ROWS = [-10.3, -5.15, 0.0, 5.15, 10.3, 15.45] as const;

// 2x6 elongated Thread Rolling stations (RL-11 .. RL-26) on East side of main aisle
const RL_COLS = [7.2, 16.4] as const;
const RL_Z_ROWS = [-10.3, -5.15, 0.0, 5.15, 10.3, 15.45] as const;

const STANDBY_SET = new Set(['HD-4', 'RL-14', 'RL-22']);
const MAINT_SET = new Set(['HD-6', 'RL-25']);

function deterministicPseudoRandom(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function createInitialMachines(): MachineConfig[] {
  const list: MachineConfig[] = [];
  let idx = 1;

  // 6 Cold Heading machines (1x6 elongated layout: HD-1 .. HD-6)
  for (let rowIdx = 0; rowIdx < 6; rowIdx++) {
    const code = `HD-${rowIdx + 1}`;
    const r1 = deterministicPseudoRandom(idx * 3 + 1);
    const r2 = deterministicPseudoRandom(idx * 3 + 2);
    const r3 = deterministicPseudoRandom(idx * 3 + 3);
    const status: MachineStatus = MAINT_SET.has(code)
      ? 'maint'
      : STANDBY_SET.has(code)
        ? 'standby'
        : 'running';
    const x = HD_CENTER_X;
    const z = HD_Z_ROWS[rowIdx];

    list.push({
      id: code,
      type: 'heading',
      typeLabel: 'Cold Heading — Tengfeng',
      x,
      z,
      // After 180-deg Y rotation, local X = -6.6 maps to world X = x + 6.6 (next to center aisle)
      feederWorldPos: [x + 6.6, 1.1, z],
      initialStatus: status,
      initialRpm: 110 + Math.floor(r1 * 45),
      initialStock: code === 'HD-1' ? 28 : 48 + Math.floor(r2 * 48),
      phaseOffset: r3 * Math.PI * 2,
    });
    idx++;
  }

  // 12 Thread Rolling machines (2x6 elongated layout: RL-11 .. RL-26)
  for (let colIdx = 0; colIdx < 2; colIdx++) {
    for (let rowIdx = 0; rowIdx < 6; rowIdx++) {
      const code = `RL-${colIdx + 1}${rowIdx + 1}`;
      const r1 = deterministicPseudoRandom(idx * 3 + 1);
      const r3 = deterministicPseudoRandom(idx * 3 + 3);
      const status: MachineStatus = MAINT_SET.has(code)
        ? 'maint'
        : STANDBY_SET.has(code)
          ? 'standby'
          : 'running';
      const x = RL_COLS[colIdx];
      const z = RL_Z_ROWS[rowIdx];

      list.push({
        id: code,
        type: 'rolling',
        typeLabel: 'Thread Rolling — Vibratory Bowl',
        x,
        z,
        feederWorldPos: [x + 2.65, 1.0, z],
        initialStatus: status,
        initialRpm: 100 + Math.floor(r1 * 55),
        initialStock: 100,
        phaseOffset: r3 * Math.PI * 2,
      });
      idx++;
    }
  }

  return list;
}

export const INITIAL_MACHINES: MachineConfig[] = createInitialMachines();

export interface CinematicStep {
  id: string;
  shortLabel: string;
  title: string;
  subtitle: string;
  description: string;
  duration: number;
  startPos: [number, number, number];
  endPos: [number, number, number];
  startTarget: [number, number, number];
  endTarget: [number, number, number];
  slowMoMachineId?: string;
  trackHandlift?: boolean;
}

export const PRODUCTION_FLOW_STEPS: CinematicStep[] = [
  {
    id: 'material',
    shortLabel: '1. Material',
    title: 'Penyimpanan Bahan Baku Wire Rod',
    subtitle: 'Zona Grade 45K & Grade 35K',
    description:
      'Gulungan wire rod berlapis dan bertumpuk disiapkan menurut grade material sebelum diangkut oleh Overhead Crane menuju lini Cold Heading.',
    duration: 6.2,
    startPos: [-5.2, 4.4, -17.3],
    endPos: [-10.8, 3.25, -18.2],
    startTarget: [-12.6, 1.15, -24.2],
    endTarget: [-13.4, 1.05, -23.5],
  },
  {
    id: 'heading',
    shortLabel: '2. Heading',
    title: 'Pembentukan Blank Baut (Cold Heading)',
    subtitle: 'Lini Cold Heading — HD-3',
    description:
      'Wire rod dari stand material diluruskan, dipotong, dan ditempa dingin membentuk kepala blank baut, lalu dipisahkan ke box GOOD dan box NG.',
    duration: 6.8,
    startPos: [-4.8, 3.45, 4.7],
    endPos: [-9.2, 2.85, 4.35],
    startTarget: [-8.0, 0.95, 0.15],
    endTarget: [-13.3, 1.15, 0.05],
  },
  {
    id: 'handlift',
    shortLabel: '3. Handlift',
    title: 'Transfer Output Heading ke Rolling',
    subtitle: 'Operator Logistik & Handlift Hidrolik',
    description:
      'Operator pengantar mengangkat box output GOOD dari area pengumpulan Cold Heading menggunakan handlift hidrolik dan membawanya melintasi jalur tengah ke tote input Rolling.',
    duration: 7.6,
    startPos: [-7.2, 2.75, 6.45],
    endPos: [4.2, 2.75, 6.1],
    startTarget: [-3.2, 0.95, 2.55],
    endTarget: [4.8, 0.95, 2.4],
    trackHandlift: true,
  },
  {
    id: 'loading',
    shortLabel: '4. Tuang',
    title: 'Penuangan Material ke Hopper Rolling',
    subtitle: 'Platform Tangga & Operator — RL-13',
    description:
      'Operator berdiri di atas platform tangga pengaman di sisi mesin Thread Rolling, lalu menuangkan blank baut dari wadah langsung ke dalam vibratory bowl feeder.',
    duration: 6.6,
    startPos: [10.6, 2.85, 1.6],
    endPos: [9.95, 2.55, -2.5],
    startTarget: [8.65, 1.85, -0.45],
    endTarget: [8.62, 1.9, -0.1],
  },
  {
    id: 'feed-oil',
    shortLabel: '5. Rel & Oil',
    title: 'Orientasi Rel & Sirkulasi Cutting Oil',
    subtitle: 'Guide Rail & Sistem Pelumas — RL-13',
    description:
      'Vibratory bowl mengorientasikan blank baut meluncur menyusuri guide rail kembar menuju celah die, sementara cutting oil mengalir untuk pelumasan dan pendinginan.',
    duration: 6.5,
    startPos: [7.78, 2.32, 1.56],
    endPos: [6.45, 2.06, 1.92],
    startTarget: [8.15, 1.82, -0.02],
    endTarget: [7.38, 1.44, 0.04],
    slowMoMachineId: 'RL-13',
  },
  {
    id: 'rolling-die',
    shortLabel: '6. Flat-Die',
    title: 'Deformasi Ulir & Burnishing Flat-Die',
    subtitle: 'Zona Penguliran Dingin — RL-13',
    description:
      'Moving flat-die bergerak translasi terhadap stationary die, memutar blank baut bertekanan tinggi membentuk profil ulir presisi sekaligus menghaluskan permukaan.',
    duration: 6.8,
    startPos: [6.58, 2.02, 1.84],
    endPos: [7.38, 1.94, 1.96],
    startTarget: [7.08, 1.38, 0.02],
    endTarget: [7.18, 1.36, 0.04],
    slowMoMachineId: 'RL-13',
  },
  {
    id: 'output',
    shortLabel: '7. Output',
    title: 'Ejeksi & Pengumpulan Baut Jadi',
    subtitle: 'Discharge Chute & Kontainer Output — RL-13',
    description:
      'Baut berulir jadi terlepas dari jepitan die, meluncur keluar melalui discharge chute, dan terkumpul sebagai tumpukan produk akhir siap inspeksi.',
    duration: 6.4,
    startPos: [4.85, 1.72, 1.88],
    endPos: [3.15, 2.68, 3.38],
    startTarget: [4.8, 0.78, 0.0],
    endTarget: [5.55, 0.95, 0.0],
  },
];
