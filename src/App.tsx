import { useEffect } from 'react';
import { BottomDock } from './components/hud/BottomDock';
import { CinematicFlowOverlay } from './components/hud/CinematicFlowOverlay';
import { EdgeRestoreTabs } from './components/hud/EdgeRestoreTabs';
import { FmdsBoardModal } from './components/hud/FmdsBoardModal';
import { LeftMapPanel } from './components/hud/LeftMapPanel';
import { LiquidGlassFilter } from './components/hud/LiquidGlassFilter';
import { RightInspectorDrawer } from './components/hud/RightInspectorDrawer';
import { SafetyApdModal } from './components/hud/SafetyApdModal';
import { PoweredByLoader } from './components/hud/PoweredByLoader';
import { SagaLogoLoader } from './components/hud/SagaLogoLoader';
import { ShadowBoardModal } from './components/hud/ShadowBoardModal';
import { SplashCurtain } from './components/hud/SplashCurtain';
import { TopBar } from './components/hud/TopBar';
import { WalkModeHud } from './components/hud/WalkModeHud';
import { WasteBinModal } from './components/hud/WasteBinModal';
import { PlantCanvas } from './components/scene/PlantCanvas';
import { CAM_PRESET_LIST, INITIAL_MACHINES } from './constants/plantConfig';
import { TRAINING_CAM_PRESET_LIST } from './constants/trainingCenterConfig';
import { simRuntime, usePlantStore } from './store/usePlantStore';

const MACHINE_META = new Map(INITIAL_MACHINES.map((m) => [m.id, m]));

export function App() {
  const activeRoom = usePlantStore((s) => s.activeRoom);
  const roomTransitioning = usePlantStore((s) => s.roomTransitioning);
  const roomTransitionPhase = usePlantStore((s) => s.roomTransitionPhase);
  const roomTransitionTarget = usePlantStore((s) => s.roomTransitionTarget);
  const roomTransitionKey = usePlantStore((s) => s.roomTransitionKey);
  const hoveredId = usePlantStore((s) => s.hoveredId);
  const hoveredProcessId = usePlantStore((s) => s.hoveredProcessId);
  const selectedId = usePlantStore((s) => s.selectedId);
  const cleanMode = usePlantStore((s) => s.cleanMode);
  const hoveredMeta = hoveredId && (hoveredId !== selectedId || hoveredProcessId === hoveredId) ? MACHINE_META.get(hoveredId) : null;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      const st = usePlantStore.getState();

      if (e.key === 'Escape') {
        if (st.walkMode) {
          st.exitWalkMode(true);
          return;
        }
        if (st.cinematicActive) st.stopCinematicFlow();
        else if (st.safetyMannequinOpen) st.closeSafetyMannequin();
        else if (st.wasteBinSelection) st.closeWasteBin();
        else if (st.fmdsBoardId) st.closeFmdsBoard();
        else if (st.shadowBoardId) st.closeShadowBoard();
        else st.selectMachine(null);
        return;
      }

      if (st.walkMode) {
        // Keep keyboard focused on walking (WASD / Shift / Q / E / L for lights) while in FPS Walk Mode
        if (e.key === 'l' || e.key === 'L') {
          st.toggleLights();
        }
        return;
      }

      if (e.key === 'h' || e.key === 'H') {
        st.toggleCleanMode();
      } else if (e.key === 'l' || e.key === 'L') {
        st.toggleLights();
      } else if (e.key === ' ' && st.cinematicActive) {
        e.preventDefault();
        st.toggleCinematicPause();
      } else if (e.key === '[') {
        if (st.activeRoom === 'training') st.stepTrainingPreset(-1);
        else if (st.cinematicActive) st.stepCinematic(-1);
        else st.stepCamPreset(-1);
      } else if (e.key === ']') {
        if (st.activeRoom === 'training') st.stepTrainingPreset(1);
        else if (st.cinematicActive) st.stepCinematic(1);
        else st.stepCamPreset(1);
      } else if (e.key >= '1' && e.key <= '9') {
        const num = Number(e.key) - 1;
        if (st.activeRoom === 'training') {
          const tPreset = TRAINING_CAM_PRESET_LIST[num];
          if (tPreset) st.activateTrainingPreset(tPreset.key);
        } else if (st.cinematicActive && num < 7) {
          st.setCinematicStep(num);
        } else {
          const preset = CAM_PRESET_LIST[num];
          if (preset) st.activateCamPreset(preset.key);
        }
      } else if (e.key === '+' || e.key === '=') {
        simRuntime.cameraControlBridge.stepZoomPct?.(6);
      } else if (e.key === '-' || e.key === '_') {
        simRuntime.cameraControlBridge.stepZoomPct?.(-6);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <>
      <LiquidGlassFilter />
      <PlantCanvas />
      <EdgeRestoreTabs />
      <TopBar />
      {activeRoom === 'plan2' && (
        <>
          <LeftMapPanel />
          <RightInspectorDrawer />
          <ShadowBoardModal />
          <FmdsBoardModal />
          <WasteBinModal />
          <CinematicFlowOverlay />
        </>
      )}
      {activeRoom === 'training' && (
        <>
          <SafetyApdModal />
          <WalkModeHud />
        </>
      )}
      <BottomDock />
      <SplashCurtain />

      <div className="copyright-badge liquid-glass pill" aria-label="Hak Cipta">
        &copy; {new Date().getFullYear()} Aldi Kurniawan X Nanda Indra S
      </div>

      {/* Smooth branded fade veil with custom line-drawing Saga logo animation */}
      <div
        className={`room-transition-veil ${roomTransitioning ? 'active' : ''}`}
        role="status"
        aria-live="polite"
        aria-hidden={!roomTransitioning}
      >
        {roomTransitionKey > 0 && (
          <>
            <div className="room-transition-center">
              <SagaLogoLoader key={roomTransitionKey} phase={roomTransitionPhase} />
              <div className="room-transition-caption">
                <span className="room-transition-dest">
                  {roomTransitionTarget === 'training' ? 'Training Center' : 'Plan 2'}
                </span>
                <span className="room-transition-sub">PT Saga Hikari Tekindo Sejati</span>
              </div>
            </div>
            <PoweredByLoader key={`pby-${roomTransitionKey}`} />
          </>
        )}
      </div>

      {activeRoom === 'plan2' && !cleanMode && hoveredMeta && (
        <div className="panel hover-pill">
          <span className="mono" style={{ fontWeight: 700 }}>
            {hoveredMeta.id}
          </span>
          <span style={{ color: 'var(--ink-secondary)' }}>
            {hoveredProcessId === hoveredMeta.id
              ? 'Klik: Inspeksi Proses Flat-Die & Cutting Oil'
              : hoveredMeta.typeLabel}
          </span>
        </div>
      )}
    </>
  );
}

export default App;
