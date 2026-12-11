import { create } from 'zustand';
import type {
  SimulationSpeed,
  SimulationStatus,
  TimeOfDayMode,
} from '../simulation/types/simulationTypes';
import type { LngLat } from '../types/road';
import type { TrafficSignal } from '../types/signal';
import { SIGNAL_CYCLE_SECONDS } from '../utils/constants';

interface SimulationState {
  status: SimulationStatus;
  speedMultiplier: SimulationSpeed;
  spawnRate: number; // 10 - 100 target vehicles
  timeOfDay: TimeOfDayMode;
  signals: TrafficSignal[];
  signalSyncNonce: number;
  simTimeSeconds: number;
  workerError: string | null;

  setStatus: (status: SimulationStatus) => void;
  setSpeedMultiplier: (speed: SimulationSpeed) => void;
  setSpawnRate: (rate: number) => void;
  setTimeOfDay: (mode: TimeOfDayMode) => void;
  addSignal: (nodeId: string, position: LngLat) => TrafficSignal | null;
  removeSignal: (signalId: string) => void;
  setSignals: (signals: TrafficSignal[]) => void;
  updateSignalStates: (signals: TrafficSignal[], simTimeSeconds: number) => void;
  clearSignals: () => void;
  setWorkerError: (error: string | null) => void;
  resetSimulationState: () => void;
}

export const useSimulationStore = create<SimulationState>((set, get) => ({
  status: 'idle',
  speedMultiplier: 1,
  spawnRate: 35,
  timeOfDay: 'normal',
  signals: [],
  signalSyncNonce: 0,
  simTimeSeconds: 0,
  workerError: null,

  setStatus: (status) => set({ status }),
  setSpeedMultiplier: (speedMultiplier) => set({ speedMultiplier }),
  setSpawnRate: (spawnRate) => set({ spawnRate }),
  setTimeOfDay: (timeOfDay) => set({ timeOfDay }),

  addSignal: (nodeId, position) => {
    const { signals } = get();
    if (signals.some((s) => s.nodeId === nodeId)) {
      return null;
    }
    const signal: TrafficSignal = {
      id: `sig-${signals.length + 1}-${Date.now().toString().slice(-4)}`,
      nodeId,
      position,
      activeAxis: 'ns',
      remainingSeconds: SIGNAL_CYCLE_SECONDS,
      state: 'green',
      cycleSeconds: SIGNAL_CYCLE_SECONDS,
    };
    set((state) => ({
      signals: [...signals, signal],
      signalSyncNonce: state.signalSyncNonce + 1,
    }));
    return signal;
  },

  removeSignal: (signalId) =>
    set((state) => ({
      signals: state.signals.filter((s) => s.id !== signalId),
      signalSyncNonce: state.signalSyncNonce + 1,
    })),

  setSignals: (signals) =>
    set((state) => ({
      signals,
      signalSyncNonce: state.signalSyncNonce + 1,
    })),

  updateSignalStates: (signals, simTimeSeconds) =>
    set({ signals, simTimeSeconds }),

  clearSignals: () =>
    set((state) => ({
      signals: [],
      signalSyncNonce: state.signalSyncNonce + 1,
    })),

  setWorkerError: (workerError) => set({ workerError }),

  resetSimulationState: () =>
    set((state) => ({
      status: 'idle',
      simTimeSeconds: 0,
      signalSyncNonce: state.signalSyncNonce + 1,
      signals: state.signals.map((s) => ({
        ...s,
        activeAxis: 'ns',
        state: 'green',
        remainingSeconds: s.cycleSeconds,
      })),
    })),
}));
