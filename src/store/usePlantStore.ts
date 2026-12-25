import { create } from 'zustand';
import * as THREE from 'three';
import { CAM_PRESETS, CAM_PRESET_LIST, INITIAL_MACHINES, PLANT, PRODUCTION_FLOW_STEPS } from '../constants/plantConfig';
import { TRAINING_CAM_PRESETS, TRAINING_CAM_PRESET_LIST } from '../constants/trainingCenterConfig';
import { getTrainingWalkZoneLabel, WALK_DEFAULT_SPAWN } from '../constants/trainingWalkColliders';
import type {
  ActiveRoomId,
  CamPresetKey,
  CranePhase,
  FilterMode,
  MachineRuntime,
  MachineStatus,
  PanelVisibility,
  RoofMode,
  SafetyApdPreset,
  SafetyApdState,
  TrainingCamPresetKey,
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
        oilEnabled: true,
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
    snapTo: null as ((pos: [number, number, number], target: [number, number, number]) => void) | null,
    focusPoint: null as ((pt: [number, number, number], dist?: number) => void) | null,
    enterWalkMode: null as (() => void) | null,
    exitWalkMode: null as (() => void) | null,
    requestWalkPointerLock: null as (() => void) | null,
  },
  walk: {
    active: false,
    x: WALK_DEFAULT_SPAWN.x as number,
    z: WALK_DEFAULT_SPAWN.z as number,
    floorY: 0,
    yaw: WALK_DEFAULT_SPAWN.yaw as number,
    pitch: WALK_DEFAULT_SPAWN.pitch as number,
    vx: 0,
    vz: 0,
    bobPhase: 0,
    bobAmp: 0,
    sprinting: false,
    virtualFwd: 0 as -1 | 0 | 1,
    virtualStrafe: 0 as -1 | 0 | 1,
  },
  zoomHoldDir: 0 as -1 | 0 | 1,
  isSliderDragging: false,
  totalOutput: 14280,
  rollingCyclePhase: new Map<string, number>(),
  handliftAgents: [] as {
    hdId: string;
    x: number;
    z: number;
    yaw: number;
    hasLoad: boolean;
    phase: string;
  }[],
  cinematic: {
    phase: 'TRANSITION' as 'TRANSITION' | 'SWEEP',
    elapsed: 0,
    transDuration: 1.05,
    fromPos: new THREE.Vector3(),
    fromTarget: new THREE.Vector3(),
    needsCapture: false,
    progress: 0,
    trackHandliftIdx: -1,
  },
};

interface PlantUIState {
  activeRoom: ActiveRoomId;
  roomTransitioning: boolean;
  roomTransitionPhase: 'idle' | 'entering' | 'drawing';
  roomTransitionTarget: ActiveRoomId | null;
  roomTransitionKey: number;
  activeTrainingPreset: TrainingCamPresetKey;
  selectedId: string | null;
  hoveredId: string | null;
  hoveredProcessId: string | null;
  processViewId: string | null;
  processSubFocus: 'die' | 'hopper' | 'chute';
  processSlowMo: boolean;
  shadowBoardId: 'heading' | 'rolling' | null;
  fmdsBoardId: 'heading' | 'rolling' | null;
  wasteBinSelection: { stationId: 'waste-hd' | 'waste-rl1'; bin: 'b3' | 'recycle' } | null;
  safetyMannequinOpen: boolean;
  safetyMannequinView: 'body' | 'face';
  safetyApd: SafetyApdState;
  walkMode: boolean;
  walkPointerLocked: boolean;
  walkZoneLabel: string;
  wallMode: WallMode;
  roofMode: RoofMode;
  labelsVisible: boolean;
  lightsOn: boolean;
  autoCrane: boolean;
  isPaused: boolean;
  followCrane: boolean;
  tourActive: boolean;
  cinematicActive: boolean;
  cinematicStepIdx: number;
  cinematicPaused: boolean;
  cinematicProgress: number;
  activeCamPreset: CamPresetKey | 'crane' | 'tour' | 'cinematic';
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
  machineSummary: Record<
    string,
    { status: MachineStatus; stock: number; rpm: number; doorOpen: boolean; oilEnabled: boolean }
  >;
  rollingStageMap: Record<string, number>;

  // Actions
  switchRoom: (room: ActiveRoomId) => void;
  activateTrainingPreset: (preset: TrainingCamPresetKey) => void;
  stepTrainingPreset: (dir: -1 | 1) => void;
  selectMachine: (id: string | null, focusCam?: boolean) => void;
  setHoveredId: (id: string | null) => void;
  setHoveredProcessId: (id: string | null) => void;
  openRollingProcess: (id: string, subFocus?: 'die' | 'hopper' | 'chute') => void;
  closeRollingProcess: () => void;
  openShadowBoard: (id: 'heading' | 'rolling') => void;
  closeShadowBoard: () => void;
  openFmdsBoard: (id: 'heading' | 'rolling') => void;
  closeFmdsBoard: () => void;
  openWasteBin: (stationId: 'waste-hd' | 'waste-rl1', bin?: 'b3' | 'recycle') => void;
  closeWasteBin: () => void;
  openSafetyMannequin: () => void;
  closeSafetyMannequin: () => void;
  setSafetyMannequinView: (view: 'body' | 'face') => void;
  toggleSafetyApdItem: (item: keyof SafetyApdState) => void;
  setSafetyApdPreset: (preset: SafetyApdPreset) => void;
  enterWalkMode: () => void;
  exitWalkMode: (toAisle?: boolean) => void;
  toggleWalkMode: () => void;
  setWalkPointerLocked: (locked: boolean) => void;
  setWalkZoneLabel: (label: string) => void;
  toggleProcessSlowMo: () => void;
  toggleMachineOil: (id: string) => void;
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
  startCinematicFlow: (stepIdx?: number) => void;
  stopCinematicFlow: () => void;
  setCinematicStep: (idx: number) => void;
  stepCinematic: (dir: -1 | 1) => void;
  toggleCinematicPause: () => void;
  setCinematicProgress: (pct: number) => void;
  focusMachineSide: (id: string, close?: boolean) => void;
  focusMachineTop: (id: string) => void;

  setZoomPct: (pct: number) => void;
  setWallCutawayLabel: (label: string) => void;
  syncHudSnapshot: () => void;
  setSceneReady: () => void;
}

const FULL_SAFETY_APD: SafetyApdState = {
  helmet: true,
  vest: true,
  boots: true,
  gloves: true,
  mask: true,
};

const EMPTY_SAFETY_APD: SafetyApdState = {
  helmet: false,
  vest: false,
  boots: false,
  gloves: false,
  mask: false,
};

function buildInitialSummary(): PlantUIState['machineSummary'] {
  const out: PlantUIState['machineSummary'] = {};
  simRuntime.machines.forEach((m, id) => {
    out[id] = { status: m.status, stock: m.stock, rpm: m.rpm, doorOpen: m.doorOpen, oilEnabled: m.oilEnabled };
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
  activeRoom: 'plan2',
  roomTransitioning: false,
  roomTransitionPhase: 'idle',
  roomTransitionTarget: null,
  roomTransitionKey: 0,
  activeTrainingPreset: 'tcAisle',
  selectedId: null,
  hoveredId: null,
  hoveredProcessId: null,
  processViewId: null,
  processSubFocus: 'die',
  processSlowMo: false,
  shadowBoardId: null,
  fmdsBoardId: null,
  wasteBinSelection: null,
  safetyMannequinOpen: false,
  safetyMannequinView: 'body',
  safetyApd: { ...FULL_SAFETY_APD },
  walkMode: false,
  walkPointerLocked: false,
  walkZoneLabel: getTrainingWalkZoneLabel(WALK_DEFAULT_SPAWN.x, WALK_DEFAULT_SPAWN.z),
  wallMode: 'auto',
  roofMode: 'auto',
  labelsVisible: true,
  lightsOn: true,
  autoCrane: true,
  isPaused: false,
  followCrane: false,
  tourActive: false,
  cinematicActive: false,
  cinematicStepIdx: 0,
  cinematicPaused: false,
  cinematicProgress: 0,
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
  rollingStageMap: {},

  switchRoom: (room) => {
    const cur = get();
    if (cur.activeRoom === room || cur.roomTransitioning) return;

    simRuntime.camLerp.active = false;
    simRuntime.walk.active = false;
    if (typeof document !== 'undefined' && document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    set((s) => ({
      roomTransitioning: true,
      roomTransitionPhase: 'entering',
      roomTransitionTarget: room,
      roomTransitionKey: s.roomTransitionKey + 1,
      selectedId: null,
      hoveredId: null,
      hoveredProcessId: null,
      processViewId: null,
      processSlowMo: false,
      shadowBoardId: null,
      fmdsBoardId: null,
      wasteBinSelection: null,
      safetyMannequinOpen: false,
      safetyApd: { ...FULL_SAFETY_APD },
      walkMode: false,
      walkPointerLocked: false,
      followCrane: false,
      tourActive: false,
      cinematicActive: false,
      cinematicPaused: false,
      panels: { ...s.panels, leftHidden: true },
    }));

    // Step 1: Wait until the opaque veil finishes fading in (pure compositor opacity),
    // then perform the heavy React unmount/mount & WebGL shader compile behind the veil.
    window.setTimeout(() => {
      if (room === 'training') {
        const def = TRAINING_CAM_PRESETS.tcAisle;
        set({
          activeRoom: 'training',
          activeTrainingPreset: 'tcAisle',
        });
        simRuntime.cameraControlBridge.snapTo?.(def.pos, def.target);
      } else {
        const def = CAM_PRESETS.aisle;
        set({
          activeRoom: 'plan2',
          activeCamPreset: 'aisle',
        });
        simRuntime.cameraControlBridge.snapTo?.(def.pos, def.target);
      }

      // Step 2: Wait for 3 animation frames so React commit + initial WebGL texture upload
      // & shader compile are 100% finished BEFORE starting the SVG line-drawing animation!
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => {
            set({ roomTransitionPhase: 'drawing' });

            // Step 3: Hold just long enough for the uninterrupted 60fps line draw + glow beat,
            // then dissolve smoothly straight into the already-warm 3D room.
            window.setTimeout(() => {
              set({
                roomTransitioning: false,
                roomTransitionPhase: 'idle',
              });
            }, 1050);
          });
        });
      });
    }, 220);
  },

  activateTrainingPreset: (preset) => {
    if (get().walkMode) {
      get().exitWalkMode(false);
    }
    if (preset === 'tcSafetyMannequin') {
      get().openSafetyMannequin();
      return;
    }
    const cfg = TRAINING_CAM_PRESETS[preset];
    set({
      activeTrainingPreset: preset,
      safetyMannequinOpen: false,
      safetyApd: { ...FULL_SAFETY_APD },
      walkMode: false,
      walkPointerLocked: false,
      tourActive: false,
      followCrane: false,
      cinematicActive: false,
    });
    simRuntime.cameraControlBridge.moveTo?.(cfg.pos, cfg.target);
  },

  stepTrainingPreset: (dir) => {
    const cur = get().activeTrainingPreset;
    const idx = TRAINING_CAM_PRESET_LIST.findIndex((p) => p.key === cur);
    const nextIdx =
      idx === -1
        ? 0
        : (idx + dir + TRAINING_CAM_PRESET_LIST.length) % TRAINING_CAM_PRESET_LIST.length;
    get().activateTrainingPreset(TRAINING_CAM_PRESET_LIST[nextIdx].key);
  },

  selectMachine: (id, focusCam = false) => {
    if (!id) {
      set((s) => ({
        selectedId: null,
        processViewId: null,
        panels: { ...s.panels, rightHidden: false },
      }));
      return;
    }
    const m = simRuntime.machines.get(id);
    if (!m) return;

    set((s) => ({
      selectedId: id,
      processViewId: m.type === 'rolling' && s.processViewId === id ? id : null,
      shadowBoardId: null,
      fmdsBoardId: null,
      wasteBinSelection: null,
      panels: { ...s.panels, rightHidden: false },
      ...(focusCam ? { followCrane: false, tourActive: false } : {}),
    }));

    if (focusCam) {
      // Flip viewing side to North when machine is near the South wall so camera stays comfortably in front of the wall
      const zSign = m.z > 11.5 ? -1 : 1;
      if (m.type === 'heading') {
        const cx = m.x + 2.15;
        simRuntime.cameraControlBridge.moveTo?.([cx + 7.5, 6.4, m.z + 8.6 * zSign], [cx, 0.9, m.z]);
      } else {
        simRuntime.cameraControlBridge.moveTo?.([m.x - 5.2, 4.4, m.z + 6.0 * zSign], [m.x, 1.0, m.z]);
      }
    }
  },

  setHoveredId: (id) => {
    if (get().hoveredId !== id) {
      set({ hoveredId: id });
    }
  },

  setHoveredProcessId: (id) => {
    if (get().hoveredProcessId !== id) {
      set({ hoveredProcessId: id });
    }
  },

  openRollingProcess: (id, subFocus = 'die') => {
    const m = simRuntime.machines.get(id);
    if (!m || m.type !== 'rolling') return;
    set((s) => ({
      selectedId: id,
      processViewId: id,
      processSubFocus: subFocus,
      followCrane: false,
      tourActive: false,
      panels: { ...s.panels, rightHidden: false },
    }));

    if (subFocus === 'hopper') {
      simRuntime.cameraControlBridge.moveTo?.(
        [m.x + 2.95, 2.75, m.z + 1.95],
        [m.x + 1.42, 1.82, m.z - 0.52],
        0.65
      );
    } else if (subFocus === 'chute') {
      simRuntime.cameraControlBridge.moveTo?.(
        [m.x - 2.35, 1.92, m.z + 2.05],
        [m.x - 1.92, 0.92, m.z],
        0.65
      );
    } else {
      // Macro view centered right on pouring golden oil nozzle & flat-die bolt rolling/polishing zone
      simRuntime.cameraControlBridge.moveTo?.(
        [m.x - 1.1, 2.06, m.z + 1.92],
        [m.x + 0.14, 1.42, m.z + 0.04],
        0.65
      );
    }
  },

  closeRollingProcess: () => set({ processViewId: null, processSlowMo: false }),

  openShadowBoard: (id) => {
    const boardX = id === 'heading' ? -12.0 : 12.0;
    const boardY = 2.05;
    const boardZ = PLANT.maxZ - 0.16;
    // Slight horizontal offset keeps the entire 3.61m board clear on the left while the explanation modal sits on the right
    const viewX = boardX + 0.85;
    set({
      shadowBoardId: id,
      fmdsBoardId: null,
      wasteBinSelection: null,
      selectedId: null,
      processViewId: null,
      followCrane: false,
      tourActive: false,
      cinematicActive: false,
      cinematicPaused: false,
      activeCamPreset: id === 'heading' ? 'sbHeading' : 'sbRolling',
    });
    simRuntime.cameraControlBridge.moveTo?.(
      [viewX, boardY + 0.04, boardZ - 4.1],
      [viewX, boardY, boardZ],
      0.85
    );
  },

  closeShadowBoard: () => set({ shadowBoardId: null }),

  openFmdsBoard: (id) => {
    const boardX = id === 'heading' ? -6.75 : 6.75;
    const boardY = 1.62;
    const boardZ = 19.92;
    // Slight horizontal offset keeps the entire 3.2m Mieruka board visible on the left beside the right-hand modal
    // Camera sits cleanly in the walkway at z = 16.95 (clear of HD-6 reel & RL-16 desk/tote)
    const viewX = boardX + 0.72;
    set({
      fmdsBoardId: id,
      shadowBoardId: null,
      wasteBinSelection: null,
      selectedId: null,
      processViewId: null,
      followCrane: false,
      tourActive: false,
      cinematicActive: false,
      cinematicPaused: false,
      activeCamPreset: id === 'heading' ? 'fmdsHd' : 'fmdsRl',
    });
    simRuntime.cameraControlBridge.moveTo?.(
      [viewX, boardY + 0.1, boardZ - 2.97],
      [viewX, boardY, boardZ],
      0.85
    );
  },

  closeFmdsBoard: () => set({ fmdsBoardId: null }),

  openWasteBin: (stationId, bin = 'b3') => {
    const stationX = stationId === 'waste-hd' ? -10.35 : 4.55;
    const stationZ = -13.36;
    // Slight horizontal offset keeps both Red B3 & Yellow RECYCLE bins visible beside the right-hand explanation modal
    // Bins face North (-Z), so camera stands at z = -15.72 (comfortably inside the yellow fence at -16.5) looking South (+Z)
    const offsetX = bin === 'b3' ? 0.12 : -0.62;
    set({
      wasteBinSelection: { stationId, bin },
      shadowBoardId: null,
      fmdsBoardId: null,
      selectedId: null,
      processViewId: null,
      followCrane: false,
      tourActive: false,
      cinematicActive: false,
      cinematicPaused: false,
      activeCamPreset: stationId === 'waste-hd' ? 'wasteHd' : 'wasteRl',
    });
    simRuntime.cameraControlBridge.moveTo?.(
      [stationX + offsetX, 1.04, stationZ - 2.38],
      [stationX + offsetX, 0.48, stationZ],
      0.8
    );
  },

  closeWasteBin: () => set({ wasteBinSelection: null }),

  openSafetyMannequin: () => {
    if (get().walkMode) {
      get().exitWalkMode(false);
    }
    const cfg = TRAINING_CAM_PRESETS.tcSafetyMannequin;
    const wasOpen = get().safetyMannequinOpen;
    set((s) => ({
      safetyMannequinOpen: true,
      safetyMannequinView: 'body',
      // When entering interactive mannequin view from normal browsing, start bare (no APD) so user can equip gear
      safetyApd: wasOpen ? s.safetyApd : { ...EMPTY_SAFETY_APD },
      activeTrainingPreset: 'tcSafetyMannequin',
      walkMode: false,
      walkPointerLocked: false,
      tourActive: false,
      followCrane: false,
      cinematicActive: false,
    }));
    simRuntime.cameraControlBridge.moveTo?.(cfg.pos, cfg.target, 0.85);
  },

  setSafetyMannequinView: (view) => {
    set({ safetyMannequinView: view });
    if (view === 'face') {
      // Portrait close-up framing realistic face, eyes, brows & ARKit expressions beside right-hand modal
      simRuntime.cameraControlBridge.moveTo?.([3.7, 1.78, -1.82], [3.41, 1.72, -0.76], 0.72);
    } else {
      const cfg = TRAINING_CAM_PRESETS.tcSafetyMannequin;
      simRuntime.cameraControlBridge.moveTo?.(cfg.pos, cfg.target, 0.72);
    }
  },

  closeSafetyMannequin: () =>
    set({
      safetyMannequinOpen: false,
      safetyMannequinView: 'body',
      // Restore full APD whenever leaving interactive mode so overview/glance views always display full PPE
      safetyApd: { ...FULL_SAFETY_APD },
    }),

  toggleSafetyApdItem: (item) =>
    set((s) => ({
      safetyApd: {
        ...s.safetyApd,
        [item]: !s.safetyApd[item],
      },
    })),

  setSafetyApdPreset: (preset) => {
    const map: Record<SafetyApdPreset, SafetyApdState> = {
      none: { helmet: false, vest: false, boots: false, gloves: false, mask: false },
      vest: { helmet: false, vest: true, boots: false, gloves: false, mask: false },
      helmet: { helmet: true, vest: false, boots: false, gloves: false, mask: false },
      boots: { helmet: false, vest: false, boots: true, gloves: false, mask: false },
      full: { helmet: true, vest: true, boots: true, gloves: true, mask: true },
    };
    set({ safetyApd: map[preset] });
  },

  enterWalkMode: () => {
    const st = get();
    if (st.activeRoom !== 'training') return;
    simRuntime.camLerp.active = false;
    set({
      walkMode: true,
      walkPointerLocked: false,
      tourActive: false,
      followCrane: false,
      cinematicActive: false,
      safetyMannequinOpen: false,
      safetyMannequinView: 'body',
      safetyApd: { ...FULL_SAFETY_APD },
    });
    simRuntime.cameraControlBridge.enterWalkMode?.();
  },

  exitWalkMode: (toAisle = true) => {
    if (typeof document !== 'undefined' && document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    simRuntime.walk.active = false;
    simRuntime.walk.virtualFwd = 0;
    simRuntime.walk.virtualStrafe = 0;
    set({
      walkMode: false,
      walkPointerLocked: false,
      ...(toAisle ? { activeTrainingPreset: 'tcAisle' } : {}),
    });
    simRuntime.cameraControlBridge.exitWalkMode?.();
    if (toAisle && get().activeRoom === 'training') {
      const aisle = TRAINING_CAM_PRESETS.tcAisle;
      simRuntime.cameraControlBridge.moveTo?.(aisle.pos, aisle.target, 0.78);
    }
  },

  toggleWalkMode: () => {
    if (get().walkMode) get().exitWalkMode(true);
    else get().enterWalkMode();
  },

  setWalkPointerLocked: (walkPointerLocked) => {
    if (get().walkPointerLocked !== walkPointerLocked) {
      set({ walkPointerLocked });
    }
  },

  setWalkZoneLabel: (walkZoneLabel) => {
    if (get().walkZoneLabel !== walkZoneLabel) {
      set({ walkZoneLabel });
    }
  },

  toggleProcessSlowMo: () => set((s) => ({ processSlowMo: !s.processSlowMo })),

  toggleMachineOil: (id) => {
    const m = simRuntime.machines.get(id);
    if (!m) return;
    m.oilEnabled = !m.oilEnabled;
    set((s) => ({
      machineSummary: {
        ...s.machineSummary,
        [id]: { ...s.machineSummary[id], oilEnabled: m.oilEnabled },
      },
    }));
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
    m.oilEnabled = true;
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
    if (preset === 'sbHeading') {
      get().openShadowBoard('heading');
      return;
    }
    if (preset === 'sbRolling') {
      get().openShadowBoard('rolling');
      return;
    }
    if (preset === 'wasteHd') {
      get().openWasteBin('waste-hd', 'b3');
      return;
    }
    if (preset === 'wasteRl') {
      get().openWasteBin('waste-rl1', 'b3');
      return;
    }
    if (preset === 'fmdsHd') {
      get().openFmdsBoard('heading');
      return;
    }
    if (preset === 'fmdsRl') {
      get().openFmdsBoard('rolling');
      return;
    }
    const cfg = CAM_PRESETS[preset];
    set({
      followCrane: false,
      tourActive: false,
      cinematicActive: false,
      shadowBoardId: null,
      fmdsBoardId: null,
      wasteBinSelection: null,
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
      cinematicActive: false,
      activeCamPreset: next ? 'crane' : 'aisle',
    });
  },

  toggleTour: () => {
    const next = !get().tourActive;
    if (next && get().walkMode) {
      get().exitWalkMode(false);
    }
    set({
      tourActive: next,
      followCrane: false,
      cinematicActive: false,
      ...(next ? { safetyMannequinOpen: false, safetyApd: { ...FULL_SAFETY_APD }, walkMode: false, walkPointerLocked: false } : {}),
      activeCamPreset: next ? 'tour' : 'aisle',
    });
  },

  startCinematicFlow: (stepIdx = 0) => {
    const clamped = ((stepIdx % PRODUCTION_FLOW_STEPS.length) + PRODUCTION_FLOW_STEPS.length) % PRODUCTION_FLOW_STEPS.length;
    // Ensure featured machines HD-3 and RL-13 are running with cutting oil flowing for the showcase
    const hd3 = simRuntime.machines.get('HD-3');
    if (hd3 && hd3.status !== 'running') hd3.status = 'running';
    const rl13 = simRuntime.machines.get('RL-13');
    if (rl13) {
      if (rl13.status !== 'running') rl13.status = 'running';
      rl13.oilEnabled = true;
    }

    simRuntime.camLerp.active = false;
    simRuntime.cinematic.phase = 'TRANSITION';
    simRuntime.cinematic.elapsed = 0;
    simRuntime.cinematic.needsCapture = true;
    simRuntime.cinematic.progress = 0;

    set({
      cinematicActive: true,
      cinematicStepIdx: clamped,
      cinematicPaused: false,
      cinematicProgress: 0,
      followCrane: false,
      tourActive: false,
      isPaused: false,
      selectedId: null,
      processViewId: null,
      shadowBoardId: null,
      activeCamPreset: 'cinematic',
    });
    get().syncHudSnapshot();
  },

  stopCinematicFlow: () => {
    set({
      cinematicActive: false,
      cinematicPaused: false,
      cinematicProgress: 0,
      activeCamPreset: 'aisle',
    });
  },

  setCinematicStep: (idx) => {
    const clamped = ((idx % PRODUCTION_FLOW_STEPS.length) + PRODUCTION_FLOW_STEPS.length) % PRODUCTION_FLOW_STEPS.length;
    simRuntime.camLerp.active = false;
    simRuntime.cinematic.phase = 'TRANSITION';
    simRuntime.cinematic.elapsed = 0;
    simRuntime.cinematic.needsCapture = true;
    simRuntime.cinematic.progress = 0;
    set({
      cinematicActive: true,
      cinematicStepIdx: clamped,
      cinematicPaused: false,
      cinematicProgress: 0,
      activeCamPreset: 'cinematic',
    });
  },

  stepCinematic: (dir) => {
    get().setCinematicStep(get().cinematicStepIdx + dir);
  },

  toggleCinematicPause: () => set((s) => ({ cinematicPaused: !s.cinematicPaused })),

  setCinematicProgress: (pct) => {
    if (Math.abs(get().cinematicProgress - pct) >= 0.015 || pct === 0 || pct === 1) {
      set({ cinematicProgress: pct });
    }
  },

  focusMachineSide: (id, close = true) => {
    const m = simRuntime.machines.get(id);
    if (!m) return;
    set({ followCrane: false, tourActive: false });
    const zSign = m.z > 11.5 ? -1 : 1;
    if (m.type === 'heading') {
      const cx = m.x + 2.15;
      const dx = close ? 6.8 : 7.8;
      const dy = close ? 5.6 : 6.4;
      const dz = (close ? 7.8 : 8.8) * zSign;
      simRuntime.cameraControlBridge.moveTo?.([cx + dx, dy, m.z + dz], [cx, 0.9, m.z]);
      return;
    }
    const distX = close ? 4.8 : 5.4;
    const distY = close ? 3.8 : 4.4;
    const distZ = (close ? 5.4 : 6.0) * zSign;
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
        oilEnabled: m.oilEnabled,
      };
    });

    const zPct = Math.max(2, Math.min(95, ((simRuntime.crane.z - PLANT.minZ) / (PLANT.maxZ - PLANT.minZ)) * 92 + 3));
    const xPct = Math.max(4, Math.min(96, ((simRuntime.crane.x - PLANT.minX) / (PLANT.maxX - PLANT.minX)) * 90 + 5));

    const rollingStageMap: Record<string, number> = {};
    simRuntime.rollingCyclePhase.forEach((p, id) => {
      const stage = p < 0.22 ? 0 : p < 0.48 ? 1 : p < 0.78 ? 2 : 3;
      rollingStageMap[id] = stage;
    });

    set({
      activeCount,
      totalOutput: Math.floor(simRuntime.totalOutput),
      craneStatusText: simRuntime.crane.statusText,
      craneQueueLength: simRuntime.crane.queue.length,
      craneMapPos: { xPct, zPct },
      machineSummary: nextSummary,
      rollingStageMap,
    });
  },
}));
