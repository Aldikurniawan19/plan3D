export type ActiveRoomId = 'plan2' | 'training';
export type MachineType = 'heading' | 'rolling';
export type MachineStatus = 'running' | 'standby' | 'maint';
export type WallMode = 'auto' | 'open' | 'closed';
export type RoofMode = 'auto' | 'open' | 'closed';
export type TrainingCamPresetKey =
  | 'tcAisle'
  | 'tcMachineRoom'
  | 'tcPlatingLine'
  | 'tcEdmCorner'
  | 'tcRobotCell'
  | 'tcWarehouseSim'
  | 'tcHeatTreat'
  | 'tcWestPacking'
  | 'tcGreenMachines'
  | 'tcTestRoom'
  | 'tcClassroom'
  | 'tcOffice'
  | 'tcOfficeNorthBay'
  | 'tcBasicSkill'
  | 'tcSafetyZone'
  | 'tcSafetyMannequin'
  | 'tcBasicMentality'
  | 'tcProductKnowledge'
  | 'tcQualityAwareness'
  | 'tcMachining'
  | 'tcDividerDoor'
  | 'tcIso'
  | 'tcTop90';
export type CamPresetKey =
  | 'aisle'
  | 'hdArea'
  | 'hdDetail'
  | 'rlArea'
  | 'rlDetail'
  | 'handlift'
  | 'crossRoad'
  | 'raw'
  | 'raw45k'
  | 'raw35k'
  | 'sbHeading'
  | 'sbRolling'
  | 'postersHd'
  | 'postersRl'
  | 'aparHd'
  | 'aparRl'
  | 'wasteHd'
  | 'wasteRl'
  | 'fmdsHd'
  | 'fmdsRl'
  | 'iso'
  | 'top90';
export type FilterMode = 'all' | 'heading' | 'rolling';

export type CranePhase =
  | 'IDLE'
  | 'MOVE_TO_PICKUP'
  | 'LOWER_PICKUP'
  | 'LIFT_PICKUP'
  | 'MOVE_TO_MACHINE'
  | 'LOWER_DELIVER'
  | 'LIFT_AFTER';

export interface MachineConfig {
  id: string;
  type: MachineType;
  typeLabel: string;
  x: number;
  z: number;
  feederWorldPos: [number, number, number];
  initialStatus: MachineStatus;
  initialRpm: number;
  initialStock: number;
  phaseOffset: number;
}

export interface MachineRuntime {
  id: string;
  type: MachineType;
  status: MachineStatus;
  rpm: number;
  stock: number;
  doorOpen: boolean;
  doorAngle: number;
  oilEnabled: boolean;
  phaseOffset: number;
  x: number;
  z: number;
  feederWorldPos: [number, number, number];
}

export interface PanelVisibility {
  topHidden: boolean;
  leftHidden: boolean;
  rightHidden: boolean;
  bottomHidden: boolean;
}

export interface SafetyApdState {
  helmet: boolean;
  vest: boolean;
  boots: boolean;
  gloves: boolean;
  mask: boolean;
}

export type SafetyApdPreset = 'none' | 'vest' | 'helmet' | 'boots' | 'full';
