import type { CamPresetKey, MachineConfig, MachineStatus } from '../types/plant';

export const PLANT = {
  minX: -22,
  maxX: 22,
  minZ: -30, // North wall (Raw Material Room rear)
  maxZ: 22, // South wall (Production front)
  fenceZ: -16.5, // Yellow 140cm fence separating Raw Material & Production
  wallH: 9.2,
  curbH: 0.28,
  craneY: 7.45,
  zoomMinDist: 1.8,
  zoomMaxDist: 78.0,
} as const;

export interface CamPresetInfo {
  key: CamPresetKey;
  label: string;
  shortLabel: string;
  subtitle: string;
  group: 'overview' | 'production' | 'material';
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
    pos: [0.4, 5.2, 23.5],
    target: [0.0, 1.5, -4.0],
  },
  {
    key: 'hdArea',
    label: 'Area Cold Heading (1×6)',
    shortLabel: 'Area Heading',
    subtitle: 'Seluruh 6 mesin Heading & stand material',
    group: 'production',
    pos: [-2.4, 6.2, 16.5],
    target: [-12.0, 1.1, -1.5],
  },
  {
    key: 'hdDetail',
    label: 'Detail Mesin Heading & Operator',
    shortLabel: 'Detail Heading',
    subtitle: 'Close-up HD-3, box GOOD/NG & operator',
    group: 'production',
    pos: [-6.4, 3.2, 4.4],
    target: [-12.2, 1.0, -1.0],
  },
  {
    key: 'rlArea',
    label: 'Area Thread Rolling (2×6)',
    shortLabel: 'Area Rolling',
    subtitle: 'Seluruh 12 mesin Thread Rolling Timur',
    group: 'production',
    pos: [2.4, 6.4, 16.5],
    target: [11.8, 1.2, -1.5],
  },
  {
    key: 'rlDetail',
    label: 'Detail Mesin Thread Rolling',
    shortLabel: 'Detail Rolling',
    subtitle: 'Flywheel oranye, oli pelumas, flat-die & hopper',
    group: 'production',
    pos: [5.4, 2.35, 1.85],
    target: [7.25, 1.44, -0.98],
  },
  {
    key: 'handlift',
    label: 'Logistik Handlift & Operator',
    shortLabel: 'Handlift',
    subtitle: 'Pengantaran box GOOD ke mesin Rolling',
    group: 'production',
    pos: [-2.6, 2.6, 8.8],
    target: [0.5, 0.9, 1.6],
  },
  {
    key: 'crossRoad',
    label: 'Pagar 140cm & Jalur Melintang',
    shortLabel: 'Jalur & Pagar',
    subtitle: 'Pertigaan T, pagar utuh & pintu Barat–Timur',
    group: 'material',
    pos: [0.0, 5.2, -7.2],
    target: [0.0, 1.4, -15.4],
  },
  {
    key: 'raw',
    label: 'Ruang Bahan Baku (Penuh)',
    shortLabel: 'Ruang Bahan',
    subtitle: 'Seluruh penyimpanan Wire Rod 45K & 35K',
    group: 'material',
    pos: [0.0, 8.8, -11.5],
    target: [0.0, 1.2, -23.5],
  },
  {
    key: 'raw45k',
    label: 'Detail Wire Rod Grade 45K (Kiri)',
    shortLabel: 'Grade 45K',
    subtitle: 'Tumpukan gulungan baja 45K & timbangan',
    group: 'material',
    pos: [-6.8, 3.8, -17.6],
    target: [-13.2, 1.15, -24.5],
  },
  {
    key: 'raw35k',
    label: 'Detail Wire Rod Grade 35K (Kanan)',
    shortLabel: 'Grade 35K',
    subtitle: 'Tumpukan gulungan baja 35K & meja QC',
    group: 'material',
    pos: [6.8, 3.8, -17.6],
    target: [13.2, 1.15, -24.5],
  },
  {
    key: 'iso',
    label: 'Isometrik Keseluruhan',
    shortLabel: 'Isometrik',
    subtitle: 'Sudut 3D menyeluruh gedung Plan 2',
    group: 'overview',
    pos: [-34.0, 28.0, 29.0],
    target: [0.0, 1.0, -3.5],
  },
  {
    key: 'top90',
    label: 'Tampak Atas (90°)',
    shortLabel: 'Tampak Atas',
    subtitle: 'Denah penuh dari atas secara tegak lurus',
    group: 'overview',
    pos: [0.0, 56.0, -3.95],
    target: [0.0, 0.0, -4.0],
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

// 1x6 elongated Cold Heading stations (HD-1 .. HD-6) rotated 180 deg so Material/Rolling stand is next to the center aisle
const HD_CENTER_X = -13.8;
const HD_Z_ROWS = [-11.8, -6.4, -1.0, 4.4, 9.8, 15.2] as const;

// 2x6 elongated Thread Rolling stations (RL-11 .. RL-26) on East side of main aisle
const RL_COLS = [7.2, 16.4] as const;
const RL_Z_ROWS = [-11.8, -6.4, -1.0, 4.4, 9.8, 15.2] as const;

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
    subtitle: 'Zona Grade 45K (Kiri) & Grade 35K (Kanan)',
    description:
      'Gulungan kawat baja (wire rod) berlapis dan bertumpuk disiapkan menurut grade material sebelum diangkut oleh Overhead Crane menuju lini Cold Heading.',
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
      'Wire rod dari stand material diluruskan, dipotong, dan ditempa dingin membentuk kepala blank baut, lalu keluar ke box GOOD (biru) dan box NG (merah).',
    duration: 6.8,
    startPos: [-4.8, 3.45, 3.7],
    endPos: [-9.2, 2.85, 3.35],
    startTarget: [-8.0, 0.95, -0.85],
    endTarget: [-13.3, 1.15, -0.95],
  },
  {
    id: 'handlift',
    shortLabel: '3. Handlift',
    title: 'Transfer Output Heading ke Rolling',
    subtitle: 'Operator Logistik & Handlift Hidrolik',
    description:
      'Operator pengantar mengangkat box output GOOD dari area pengumpulan Cold Heading menggunakan handlift hidrolik dan membawanya melintasi jalur tengah ke tote input Rolling.',
    duration: 7.6,
    startPos: [-7.2, 2.75, 5.45],
    endPos: [4.2, 2.75, 5.1],
    startTarget: [-3.2, 0.95, 1.55],
    endTarget: [4.8, 0.95, 1.4],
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
    startPos: [10.6, 2.85, 0.6],
    endPos: [9.95, 2.55, -3.5],
    startTarget: [8.65, 1.85, -1.45],
    endTarget: [8.62, 1.9, -1.1],
  },
  {
    id: 'feed-oil',
    shortLabel: '5. Rel & Oil',
    title: 'Orientasi Rel & Sirkulasi Cutting Oil',
    subtitle: 'Guide Rail & Sistem Pelumas — RL-13',
    description:
      'Vibratory bowl mengorientasikan blank baut meluncur menyusuri guide rail kembar menuju celah die, sementara cutting oil mengalir untuk pelumasan dan pendinginan.',
    duration: 6.5,
    startPos: [8.45, 2.38, 0.85],
    endPos: [6.45, 2.06, 0.92],
    startTarget: [8.15, 1.82, -1.02],
    endTarget: [7.38, 1.44, -0.96],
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
    startPos: [5.95, 1.98, 0.78],
    endPos: [7.38, 1.94, 0.96],
    startTarget: [7.08, 1.38, -0.98],
    endTarget: [7.18, 1.36, -0.96],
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
    startPos: [4.85, 1.72, 0.88],
    endPos: [3.15, 2.68, 2.38],
    startTarget: [4.8, 0.78, -1.0],
    endTarget: [5.55, 0.95, -1.0],
  },
];
