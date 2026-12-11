import type { MutableRefObject } from 'react';
import { useCallback, useEffect, useRef } from 'react';
import type {
  MainToWorkerMessage,
  WorkerToMainMessage,
} from '../simulation/types/simulationTypes';
import { useAnalyticsStore } from '../store/analyticsStore';
import { useRoadStore } from '../store/roadStore';
import { useSimulationStore } from '../store/simulationStore';
import type { VehicleRenderItem } from '../types/vehicle';

export function useSimulation(
  vehiclesRef: MutableRefObject<VehicleRenderItem[]>,
  renderCallbackRef: MutableRefObject<(() => void) | null>
) {
  const workerRef = useRef<Worker | null>(null);

  const roads = useRoadStore((s) => s.roads);
  const setGraphSummary = useRoadStore((s) => s.setGraphSummary);

  const status = useSimulationStore((s) => s.status);
  const speedMultiplier = useSimulationStore((s) => s.speedMultiplier);
  const spawnRate = useSimulationStore((s) => s.spawnRate);
  const timeOfDay = useSimulationStore((s) => s.timeOfDay);
  const signals = useSimulationStore((s) => s.signals);
  const updateSignalStates = useSimulationStore((s) => s.updateSignalStates);
  const setWorkerError = useSimulationStore((s) => s.setWorkerError);

  const pushMetricsUpdate = useAnalyticsStore((s) => s.pushMetricsUpdate);
  const pushEvents = useAnalyticsStore((s) => s.pushEvents);

  const postToWorker = useCallback((msg: MainToWorkerMessage) => {
    workerRef.current?.postMessage(msg);
  }, []);

  // Create Web Worker once and clean up on unmount
  useEffect(() => {
    const worker = new Worker(
      new URL('../simulation/workers/simulation.worker.ts', import.meta.url),
      { type: 'module' }
    );
    workerRef.current = worker;

    worker.onmessage = (event: MessageEvent<WorkerToMainMessage>) => {
      const msg = event.data;
      switch (msg.type) {
        case 'GRAPH_BUILT': {
          setGraphSummary(msg.payload.summary);
          break;
        }
        case 'TICK_FRAME': {
          vehiclesRef.current = msg.payload.vehicles;
          renderCallbackRef.current?.();
          // Sync signal countdowns at low overhead only when signals exist
          if (msg.payload.signals.length > 0) {
            updateSignalStates(msg.payload.signals, msg.payload.simTimeSeconds);
          } else {
            useSimulationStore.setState({
              simTimeSeconds: msg.payload.simTimeSeconds,
            });
          }
          break;
        }
        case 'METRICS_UPDATE': {
          pushMetricsUpdate(
            msg.payload.metrics,
            msg.payload.edgeCongestion
          );
          break;
        }
        case 'SIM_EVENTS': {
          pushEvents(msg.payload.events);
          break;
        }
        case 'ERROR': {
          setWorkerError(msg.payload.message);
          break;
        }
      }
    };

    worker.onerror = (err) => {
      setWorkerError(err.message || 'Simulation worker crashed');
    };

    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, [
    pushEvents,
    pushMetricsUpdate,
    renderCallbackRef,
    setGraphSummary,
    setWorkerError,
    updateSignalStates,
    vehiclesRef,
  ]);

  // Sync road network edits to worker
  useEffect(() => {
    postToWorker({
      type: 'INIT_OR_UPDATE_ROADS',
      payload: { roads },
    });
  }, [postToWorker, roads]);

  // Sync simulation status
  useEffect(() => {
    postToWorker({
      type: 'SET_STATUS',
      payload: { status },
    });
  }, [postToWorker, status]);

  // Sync speed, spawn rate, and time-of-day parameters
  useEffect(() => {
    postToWorker({
      type: 'SET_PARAMS',
      payload: { speedMultiplier, spawnRate, timeOfDay },
    });
  }, [postToWorker, spawnRate, speedMultiplier, timeOfDay]);

  // Sync signal list when user adds/removes/loads signals
  const signalStructureKey = signals.map((s) => `${s.id}:${s.nodeId}`).join('|');
  useEffect(() => {
    postToWorker({
      type: 'SYNC_SIGNALS',
      payload: { signals },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postToWorker, signalStructureKey]);

  const resetWorker = useCallback(() => {
    postToWorker({ type: 'RESET' });
  }, [postToWorker]);

  return { resetWorker };
}
