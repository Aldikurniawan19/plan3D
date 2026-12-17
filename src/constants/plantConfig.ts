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
