import { Component, ErrorInfo, ReactNode, Suspense, useEffect } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { CAM_PRESETS } from '../../constants/plantConfig';
import { usePlantStore } from '../../store/usePlantStore';
import { BuildingShell } from './BuildingShell';
import { CameraRig } from './CameraRig';
import { FireExtinguisherStations } from './FireExtinguisherStations';
import { FmdsBoards } from './FmdsBoards';
import { HandliftDeliveryOperators } from './HandliftDeliveryOperators';
import { LightingAndEffects } from './LightingAndEffects';
import { MachinesGrid } from './MachinesGrid';
import { OverheadCrane } from './OverheadCrane';
import { PolyboxCornerRacks } from './PolyboxCornerRacks';
import { RawMaterialRoom } from './RawMaterialRoom';
import { TrainingCenterScene } from './training/TrainingCenterScene';
import { WasteBinStations } from './WasteBinStations';
import { YellowFence140cm } from './YellowFence140cm';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class WebGLErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'Gagal memuat konteks WebGL 3D.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('3D Canvas Error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div id="fallback-box" className="visible">
          <div className="fallback-card">
            <h2>Pratinjau 3D Tidak Tersedia</h2>
            <p>{this.state.message}</p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function SceneReadyNotifier() {
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      usePlantStore.getState().setSceneReady();
    });
    return () => cancelAnimationFrame(raf);
  }, []);
  return null;
}

/**
 * Full Plan 2 Production Hall scene — completely unmounted whenever activeRoom !== 'plan2'
 * so all 18 machine loops, handlifts, crane, and draw calls stop 100%.
 */
function Plan2Scene() {
  return (
    <group name="plan2-scene">
      <BuildingShell />
      <YellowFence140cm />
      <RawMaterialRoom />
      <MachinesGrid />
      <PolyboxCornerRacks />
      <FmdsBoards />
      <WasteBinStations />
      <FireExtinguisherStations />
      <HandliftDeliveryOperators />
      <OverheadCrane />
    </group>
  );
}

function ActiveRoomScene() {
  const activeRoom = usePlantStore((s) => s.activeRoom);
  return activeRoom === 'training' ? <TrainingCenterScene /> : <Plan2Scene />;
}

export function PlantCanvas() {
  return (
    <div id="canvas-container">
      <WebGLErrorBoundary>
        <Canvas
          shadows
          dpr={[1, 1.25]}
          camera={{
            fov: 46,
            near: 0.2,
            far: 260,
            position: CAM_PRESETS.aisle.pos,
          }}
          gl={{
            antialias: false,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.04,
          }}
        >
          <Suspense fallback={null}>
            <LightingAndEffects />
            <CameraRig />
            <ActiveRoomScene />
            <SceneReadyNotifier />
          </Suspense>
        </Canvas>
      </WebGLErrorBoundary>
    </div>
  );
}
