import { create } from 'zustand';

export type SurfaceType = 'stone' | 'gravel' | 'soil' | 'grass' | 'water' | 'wet_stone';

export interface PlayerSnapshot {
  stamina: number;
  maxStamina: number;
  staminaExhausted: boolean;
  position: [number, number, number];
  velocity: [number, number, number];
  speed: number;
  grounded: boolean;
  crouching: boolean;
  sprinting: boolean;
  dodging: boolean;
  animation: string;
  movementState: string;
  blendWeightsText: string;
  leftFootContact: number;
  rightFootContact: number;
  slopeDeg: number;
  shoulderSide: 'right' | 'left';
  traversalActive: string;
  cameraMode: 'pointer_lock' | 'drag_orbit' | 'interaction' | 'cinematic';
  surfaceType: SurfaceType;
  fps: number;
  frameTimeMs: number;
  drawCalls: number;
  triangles: number;
  updateSnapshot: (partial: Partial<Omit<PlayerSnapshot, 'updateSnapshot' | 'resetSnapshot'>>) => void;
  resetSnapshot: () => void;
}

const INITIAL_SNAPSHOT = {
  stamina: 100,
  maxStamina: 100,
  staminaExhausted: false,
  position: [0.4, 0.08, 12.2] as [number, number, number],
  velocity: [0, 0, 0] as [number, number, number],
  speed: 0,
  grounded: true,
  crouching: false,
  sprinting: false,
  dodging: false,
  animation: 'Idle',
  movementState: 'IDLE',
  blendWeightsText: 'Idle: 1.00',
  leftFootContact: 1,
  rightFootContact: 1,
  slopeDeg: 0,
  shoulderSide: 'right' as const,
  traversalActive: 'none',
  cameraMode: 'drag_orbit' as PlayerSnapshot['cameraMode'],
  surfaceType: 'stone' as SurfaceType,
  fps: 60,
  frameTimeMs: 16.6,
  drawCalls: 0,
  triangles: 0,
};

export const usePlayerStore = create<PlayerSnapshot>((set) => ({
  ...INITIAL_SNAPSHOT,
  updateSnapshot: (partial) => set(partial),
  resetSnapshot: () => set({ ...INITIAL_SNAPSHOT }),
}));
