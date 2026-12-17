import { create } from 'zustand';
import * as THREE from 'three';
import { CAM_PRESETS, CAM_PRESET_LIST, INITIAL_MACHINES } from '../constants/plantConfig';
import type {
  CamPresetKey,
  CranePhase,
  FilterMode,
  MachineRuntime,
  MachineStatus,
  PanelVisibility,
  RoofMode,
  WallMode,
} from '../types/plant';

/**
 * Mutable 60fps simulation state mutated inside useFrame without triggering React re-renders.
 * UI snapshots are synced at ~3-4Hz or on discrete events.
 */
export const simRuntime = {
  machines: new Map<string, MachineRuntime>(
    INITIAL_MACHINES.map((m) => [
      m.id,
      {
        id: m.id,
        type: m.type,
        status: m.initialStatus,
        rpm: m.initialRpm,
        stock: m.initialStock,
        doorOpen: false,
        doorAngle: 0,
        phaseOffset: m.phaseOffset,
        x: m.x,
        z: m.z,
        feederWorldPos: [...m.feederWorldPos] as [number, number, number],
      },
    ])
  ),
  crane: {
    x: 0.0,
    z: -21.0,
    vx: 0.0,
    vz: 0.0,
    vy: 0.0,
    hookY: 5.5,
    travelHookY: 5.6,
    phase: 'IDLE' as CranePhase,
    targetMachineId: null as string | null,
    payloadType: null as 'heading' | null,
    pickupPos: new THREE.Vector3(-13, 1.55, -22.5),
    deliverPos: new THREE.Vector3(0, 0, 0),
    queue: [] as string[],
    speedXZ: 2.45,
    speedY: 1.45,
    dwellTimer: 0,
    statusText: 'Siaga — Menunggu Antrean',
    swayX: 0,
    swayZ: 0,
    swayVelX: 0,
    swayVelZ: 0,
    prevX: 0,
    prevZ: -21.0,
  },
  camLerp: {
    active: false,
    startPos: new THREE.Vector3(),
    endPos: new THREE.Vector3(),
    startTarget: new THREE.Vector3(),
    endTarget: new THREE.Vector3(),
    progress: 0,
    duration: 0.72,
  },
  cameraControlBridge: {
    applyZoomPct: null as ((pct: number) => void) | null,
    stepZoomPct: null as ((deltaPct: number) => void) | null,
    moveTo: null as ((pos: [number, number, number], target: [number, number, number], dur?: number) => void) | null,
    focusPoint: null as ((pt: [number, number, number], dist?: number) => void) | null,
  },
  zoomHoldDir: 0 as -1 | 0 | 1,
  isSliderDragging: false,
  totalOutput: 14280,
};

interface PlantUIState {
  selectedId: string | null;
  hoveredId: string | null;
  wallMode: WallMode;
  roofMode: RoofMode;
  labelsVisible: boolean;
  lightsOn: boolean;
  autoCrane: boolean;
  isPaused: boolean;
  followCrane: boolean;
  tourActive: boolean;
  activeCamPreset: CamPresetKey | 'crane' | 'tour';
  filterMode: FilterMode;
  cleanMode: boolean;
  panels: PanelVisibility;
  sceneReady: boolean;

  // Throttled / discrete UI snapshots
  activeCount: number;
  totalOutput: number;
  craneDeliveries: number;
  craneStatusText: string;
  craneQueueLength: number;
  wallCutawayLabel: string;
  zoomPct: number;
  craneMapPos: { xPct: number; zPct: number };
  machineSummary: Record<string, { status: MachineStatus; stock: number; rpm: number; doorOpen: boolean }>;

  // Actions
  selectMachine: (id: string | null, focusCam?: boolean) => void;
  setHoveredId: (id: string | null) => void;
  cycleWallMode: () => void;
  cycleRoofMode: () => void;
  toggleLabels: () => void;
  toggleLights: () => void;
  toggleAutoCrane: () => void;
  togglePause: () => void;
  setCleanMode: (val: boolean) => void;
  toggleCleanMode: () => void;
  setPanelHidden: (panel: keyof PanelVisibility, hidden: boolean) => void;
  setFilterMode: (mode: FilterMode) => void;

  setMachineStatus: (id: string, status: MachineStatus) => void;
  setMachineRpm: (id: string, rpm: number) => void;
  toggleMachineDoor: (id: string) => void;
  resetMachine: (id: string) => void;
  dispatchCrane: (id: string, priority?: boolean) => void;

  activateCamPreset: (preset: CamPresetKey) => void;
  stepCamPreset: (dir: -1 | 1) => void;
  toggleFollowCrane: () => void;
  toggleTour: () => void;
  focusMachineSide: (id: string, close?: boolean) => void;
  focusMachineTop: (id: string) => void;

  setZoomPct: (pct: number) => void;
  setWallCutawayLabel: (label: string) => void;
  syncHudSnapshot: () => void;
  setSceneReady: () => void;
}

function buildInitialSummary(): PlantUIState['machineSummary'] {
  const out: PlantUIState['machineSummary'] = {};
  simRuntime.machines.forEach((m, id) => {
    out[id] = { status: m.status, stock: m.stock, rpm: m.rpm, doorOpen: m.doorOpen };
  });
  return out;
}

function countRunning(): number {
  let c = 0;
  simRuntime.machines.forEach((m) => {
    if (m.status === 'running') c++;
  });
  return c;
}

export const usePlantStore = create<PlantUIState>((set, get) => ({
  selectedId: null,
  hoveredId: null,
  wallMode: 'auto',
  roofMode: 'auto',
  labelsVisible: true,
  lightsOn: true,
  autoCrane: true,
  isPaused: false,
  followCrane: false,
  tourActive: false,
  activeCamPreset: 'aisle',
  filterMode: 'all',
  cleanMode: false,
  panels: {
    topHidden: false,
    leftHidden: true,
    rightHidden: false,
    bottomHidden: false,
  },
  sceneReady: false,

  activeCount: countRunning(),
  totalOutput: 14280,
  craneDeliveries: 0,
  craneStatusText: 'Siaga — Menunggu Antrean',
  craneQueueLength: 0,
  wallCutawayLabel: 'Sisi Terbuka: -',
  zoomPct: 42,
  craneMapPos: { xPct: 50, zPct: 12 },
  machineSummary: buildInitialSummary(),

  selectMachine: (id, focusCam = false) => {
    if (!id) {
      set((s) => ({
        selectedId: null,
        panels: { ...s.panels, rightHidden: false },
      }));
      return;
    }
    const m = simRuntime.machines.get(id);
    if (!m) return;

    set((s) => ({
      selectedId: id,
      panels: { ...s.panels, rightHidden: false },
      ...(focusCam ? { followCrane: false, tourActive: false } : {}),
    }));

    if (focusCam) {
      if (m.type === 'heading') {
        const cx = m.x + 2.15;
        simRuntime.cameraControlBridge.moveTo?.([cx + 7.5, 6.4, m.z + 9.2], [cx, 0.9, m.z]);
      } else {
        simRuntime.cameraControlBridge.moveTo?.([m.x - 5.2, 4.4, m.z + 6.4], [m.x, 1.0, m.z]);
      }
    }
  },

  setHoveredId: (id) => {
    if (get().hoveredId !== id) {
      set({ hoveredId: id });
    }
  },

  cycleWallMode: () => {
    const order: WallMode[] = ['auto', 'open', 'closed'];
    const next = order[(order.indexOf(get().wallMode) + 1) % order.length];
    set({ wallMode: next });
  },

  cycleRoofMode: () => {
    const order: RoofMode[] = ['auto', 'open', 'closed'];
    const next = order[(order.indexOf(get().roofMode) + 1) % order.length];
    set({ roofMode: next });
  },

  toggleLabels: () => set((s) => ({ labelsVisible: !s.labelsVisible })),
  toggleLights: () => set((s) => ({ lightsOn: !s.lightsOn })),
  toggleAutoCrane: () => set((s) => ({ autoCrane: !s.autoCrane })),
  togglePause: () => set((s) => ({ isPaused: !s.isPaused })),
  setCleanMode: (val) => set({ cleanMode: val }),
  toggleCleanMode: () => set((s) => ({ cleanMode: !s.cleanMode })),

  setPanelHidden: (panel, hidden) =>
    set((s) => ({
      panels: { ...s.panels, [panel]: hidden },
    })),

  setFilterMode: (filterMode) => set({ filterMode }),

  setMachineStatus: (id, status) => {
    const m = simRuntime.machines.get(id);
    if (!m) return;
    m.status = status;
    get().syncHudSnapshot();
  },

  setMachineRpm: (id, rpm) => {
    const m = simRuntime.machines.get(id);
    if (!m) return;
    m.rpm = rpm;
    set((s) => ({
      machineSummary: {
        ...s.machineSummary,
        [id]: { ...s.machineSummary[id], rpm },
      },
    }));
  },

  toggleMachineDoor: (id) => {
    const m = simRuntime.machines.get(id);
    if (!m) return;
    m.doorOpen = !m.doorOpen;
    set((s) => ({
      machineSummary: {
        ...s.machineSummary,
        [id]: { ...s.machineSummary[id], doorOpen: m.doorOpen },
      },
    }));
  },

  resetMachine: (id) => {
    const m = simRuntime.machines.get(id);
    if (!m) return;
    m.status = 'running';
    m.rpm = 120;
    m.stock = 100;
    m.doorOpen = false;
    get().syncHudSnapshot();
  },

  dispatchCrane: (id, priority = true) => {
    const m = simRuntime.machines.get(id);
    if (!m || m.type !== 'heading') return;
    if (simRuntime.crane.targetMachineId === id) return;
    const q = simRuntime.crane.queue;
    const existingIdx = q.indexOf(id);
    if (existingIdx !== -1) {
      if (priority) {
        q.splice(existingIdx, 1);
        q.unshift(id);
      }
      return;
    }
    if (priority) q.unshift(id);
    else q.push(id);
    set({ craneQueueLength: q.length });
  },

  activateCamPreset: (preset) => {
    const cfg = CAM_PRESETS[preset];
    set({
      followCrane: false,
      tourActive: false,
      activeCamPreset: preset,
    });
    simRuntime.cameraControlBridge.moveTo?.(cfg.pos, cfg.target);
  },

  stepCamPreset: (dir) => {
    const cur = get().activeCamPreset;
    const idx = CAM_PRESET_LIST.findIndex((p) => p.key === cur);
    const nextIdx = idx === -1 ? 0 : (idx + dir + CAM_PRESET_LIST.length) % CAM_PRESET_LIST.length;
    get().activateCamPreset(CAM_PRESET_LIST[nextIdx].key);
  },

  toggleFollowCrane: () => {
    const next = !get().followCrane;
    set({
      followCrane: next,
      tourActive: false,
      activeCamPreset: next ? 'crane' : 'aisle',
    });
  },

  toggleTour: () => {
    const next = !get().tourActive;
    set({
      tourActive: next,
      followCrane: false,
      activeCamPreset: next ? 'tour' : 'aisle',
    });
  },

  focusMachineSide: (id, close = true) => {
    const m = simRuntime.machines.get(id);
    if (!m) return;
    set({ followCrane: false, tourActive: false });
    if (m.type === 'heading') {
      const cx = m.x + 2.15;
      const dx = close ? 6.8 : 7.8;
      const dy = close ? 5.6 : 6.4;
      const dz = close ? 8.2 : 9.4;
      simRuntime.cameraControlBridge.moveTo?.([cx + dx, dy, m.z + dz], [cx, 0.9, m.z]);
      return;
    }
    const distX = close ? 4.8 : 5.4;
    const distY = close ? 3.8 : 4.4;
    const distZ = close ? 5.6 : 6.4;
    simRuntime.cameraControlBridge.moveTo?.(
      [m.x - distX, distY, m.z + distZ],
      [m.x, 1.0, m.z]
    );
  },

  focusMachineTop: (id) => {
    const m = simRuntime.machines.get(id);
    if (!m) return;
    set({ followCrane: false, tourActive: false });
    if (m.type === 'heading') {
      const cx = m.x + 2.15;
      simRuntime.cameraControlBridge.moveTo?.([cx, 19.5, m.z + 0.05], [cx, 0.6, m.z]);
      return;
    }
    simRuntime.cameraControlBridge.moveTo?.([m.x, 14.5, m.z + 0.05], [m.x, 0.8, m.z]);
  },

  setZoomPct: (zoomPct) => {
    if (Math.abs(get().zoomPct - zoomPct) >= 0.5) {
      set({ zoomPct });
    }
  },

  setWallCutawayLabel: (wallCutawayLabel) => {
    if (get().wallCutawayLabel !== wallCutawayLabel) {
      set({ wallCutawayLabel });
    }
  },

  setSceneReady: () => {
    if (!get().sceneReady) set({ sceneReady: true });
  },

  syncHudSnapshot: () => {
    const nextSummary: PlantUIState['machineSummary'] = {};
    let activeCount = 0;
    simRuntime.machines.forEach((m, id) => {
      if (m.status === 'running') activeCount++;
      nextSummary[id] = {
        status: m.status,
        stock: m.stock,
        rpm: m.rpm,
        doorOpen: m.doorOpen,
      };
    });

    const zPct = Math.max(2, Math.min(95, ((simRuntime.crane.z - -30) / (22 - -30)) * 92 + 3));
    const xPct = Math.max(4, Math.min(96, ((simRuntime.crane.x - -22) / (22 - -22)) * 90 + 5));

    set({
      activeCount,
      totalOutput: Math.floor(simRuntime.totalOutput),
      craneStatusText: simRuntime.crane.statusText,
      craneQueueLength: simRuntime.crane.queue.length,
      craneMapPos: { xPct, zPct },
      machineSummary: nextSummary,
    });
  },
}));
