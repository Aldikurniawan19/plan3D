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
  zoomMinDist: 4.5,
  zoomMaxDist: 78.0,
} as const;

export const CAM_PRESETS: Record<
  CamPresetKey,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  aisle: { pos: [0.4, 5.2, 23.5], target: [0.0, 1.5, -4.0] },
  raw: { pos: [0.0, 8.8, -11.5], target: [0.0, 1.2, -23.5] },
  iso: { pos: [-34.0, 28.0, 29.0], target: [0.0, 1.0, -3.5] },
  top90: { pos: [0.0, 56.0, -3.95], target: [0.0, 0.0, -4.0] },
};

const HD_COLS = [-17.5, -11.5, -5.5] as const;
const RL_COLS = [5.5, 11.5, 17.5] as const;
const Z_ROWS = [-12.2, -6.8, -1.4, 4.0, 9.4, 14.8] as const;

const STANDBY_SET = new Set(['HD-13', 'HD-25', 'RL-44', 'RL-62']);
const MAINT_SET = new Set(['HD-32', 'RL-55']);

function deterministicPseudoRandom(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function createInitialMachines(): MachineConfig[] {
  const list: MachineConfig[] = [];
  let idx = 1;

  // 18 Cold Heading machines (HD-11 .. HD-36)
  for (let colIdx = 0; colIdx < 3; colIdx++) {
    for (let rowIdx = 0; rowIdx < 6; rowIdx++) {
      const code = `HD-${colIdx + 1}${rowIdx + 1}`;
      const r1 = deterministicPseudoRandom(idx * 3 + 1);
      const r2 = deterministicPseudoRandom(idx * 3 + 2);
      const r3 = deterministicPseudoRandom(idx * 3 + 3);
      const status: MachineStatus = MAINT_SET.has(code)
        ? 'maint'
        : STANDBY_SET.has(code)
          ? 'standby'
          : 'running';
      const x = HD_COLS[colIdx];
      const z = Z_ROWS[rowIdx];

      list.push({
        id: code,
        type: 'heading',
        typeLabel: 'Cold Heading — Tengfeng',
        x,
        z,
        feederWorldPos: [x - 1.85, 1.1, z],
        initialStatus: status,
        initialRpm: 110 + Math.floor(r1 * 45),
        initialStock: code === 'HD-11' ? 28 : 45 + Math.floor(r2 * 52),
        phaseOffset: r3 * Math.PI * 2,
      });
      idx++;
    }
  }

  // 18 Thread Rolling machines (RL-41 .. RL-66)
  for (let colIdx = 0; colIdx < 3; colIdx++) {
    for (let rowIdx = 0; rowIdx < 6; rowIdx++) {
      const code = `RL-${colIdx + 4}${rowIdx + 1}`;
      const r1 = deterministicPseudoRandom(idx * 3 + 1);
      const r2 = deterministicPseudoRandom(idx * 3 + 2);
      const r3 = deterministicPseudoRandom(idx * 3 + 3);
      const status: MachineStatus = MAINT_SET.has(code)
        ? 'maint'
        : STANDBY_SET.has(code)
          ? 'standby'
          : 'running';
      const x = RL_COLS[colIdx];
      const z = Z_ROWS[rowIdx];

      list.push({
        id: code,
        type: 'rolling',
        typeLabel: 'Thread Rolling — Vibratory Bowl',
        x,
        z,
        feederWorldPos: [x + 1.75, 1.0, z],
        initialStatus: status,
        initialRpm: 100 + Math.floor(r1 * 55),
        initialStock: code === 'RL-41' ? 32 : 45 + Math.floor(r2 * 52),
        phaseOffset: r3 * Math.PI * 2,
      });
      idx++;
    }
  }

  return list;
}

export const INITIAL_MACHINES: MachineConfig[] = createInitialMachines();
