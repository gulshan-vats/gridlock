import { useCallback, useEffect, useRef } from 'react';
import { MapCanvas } from '../../components/map/MapCanvas';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { SettingsDialog } from '../../components/ui/SettingsDialog';
import { useSimulation } from '../../hooks/useSimulation';
import { useAnalyticsStore } from '../../store/analyticsStore';
import { useRoadStore } from '../../store/roadStore';
import { useSimulationStore } from '../../store/simulationStore';
import { useUIStore } from '../../store/uiStore';
import type { LngLat } from '../../types/road';
import type { VehicleRenderItem } from '../../types/vehicle';
import { createDemoCityData } from '../../utils/demoCity';
import { LeftSidebar } from './LeftSidebar';
import { RightSidebar } from './RightSidebar';
import { TopNavigation } from './TopNavigation';

export function DashboardLayout() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const vehiclesRef = useRef<VehicleRenderItem[]>([]);
  const renderCallbackRef = useRef<(() => void) | null>(null);
  const flyToTriggerRef = useRef<((coords: LngLat[]) => void) | null>(null);

  const { resetWorker } = useSimulation(vehiclesRef, renderCallbackRef);

  const activeDialog = useUIStore((s) => s.activeDialog);
  const setActiveDialog = useUIStore((s) => s.setActiveDialog);
  const setActiveTool = useUIStore((s) => s.setActiveTool);
  const isFullscreen = useUIStore((s) => s.isFullscreen);
  const setIsFullscreen = useUIStore((s) => s.setIsFullscreen);

  const roads = useRoadStore((s) => s.roads);
  const setRoads = useRoadStore((s) => s.setRoads);
  const clearRoads = useRoadStore((s) => s.clearRoads);
  const undoRoad = useRoadStore((s) => s.undoRoad);
  const toggleRoadStatus = useRoadStore((s) => s.toggleRoadStatus);
  const selectRoad = useRoadStore((s) => s.selectRoad);

  const status = useSimulationStore((s) => s.status);
  const setStatus = useSimulationStore((s) => s.setStatus);
  const signals = useSimulationStore((s) => s.signals);
  const addSignal = useSimulationStore((s) => s.addSignal);
  const setSignals = useSimulationStore((s) => s.setSignals);
  const clearSignals = useSimulationStore((s) => s.clearSignals);
  const resetSimulationState = useSimulationStore((s) => s.resetSimulationState);
  const workerError = useSimulationStore((s) => s.workerError);
  const setWorkerError = useSimulationStore((s) => s.setWorkerError);

  const selectSignal = useRoadStore((s) => s.selectSignal);

  const resetAnalytics = useAnalyticsStore((s) => s.resetAnalytics);
  const logEvent = useAnalyticsStore((s) => s.logEvent);

  const handlePlaceSignalAtNode = useCallback(
    (nodeId: string, position: LngLat) => {
      const existing = signals.find((s) => s.nodeId === nodeId);
      if (existing) {
        selectSignal(existing.id);
        return;
      }
      const created = addSignal(nodeId, position);
      if (created) {
        selectSignal(created.id);
        logEvent('signal_placed', `Traffic signal ${created.id} placed at intersection`);
      }
    },
    [addSignal, logEvent, selectSignal, signals]
  );

  const handleRegisterRender = useCallback((cb: () => void) => {
    renderCallbackRef.current = cb;
  }, []);

  const handleStart = useCallback(() => {
    setStatus('running');
    logEvent('simulation_started', 'Simulation started');
  }, [logEvent, setStatus]);

  const handlePause = useCallback(() => {
    setStatus('paused');
    logEvent('simulation_paused', 'Simulation paused');
  }, [logEvent, setStatus]);

  const handleLoadDemoCity = useCallback(() => {
    vehiclesRef.current = [];
    resetWorker();
    resetSimulationState();
    resetAnalytics();

    const { roads: demoRoads, signals: demoSignals, boundsCoords } =
      createDemoCityData();
    setRoads(demoRoads);
    setSignals(demoSignals);
    setActiveTool('select');
    renderCallbackRef.current?.();
    flyToTriggerRef.current?.(boundsCoords);
    logEvent(
      'demo_loaded',
      `Loaded Hyderabad Demo City (${demoRoads.length} roads, ${demoSignals.length} signals)`
    );
  }, [
    logEvent,
    resetAnalytics,
    resetSimulationState,
    resetWorker,
    setActiveTool,
    setRoads,
    setSignals,
  ]);

  const handleTriggerChaos = useCallback(() => {
    const openRoads = roads.filter((r) => r.properties.status === 'Open');
    if (openRoads.length === 0) return;
    const victim = openRoads[Math.floor(Math.random() * openRoads.length)];
    const updated = toggleRoadStatus(victim.properties.id);
    if (updated) {
      selectRoad(updated.properties.id);
      logEvent(
        'road_closed',
        `Chaos Mode closed ${updated.properties.name}`
      );
    }
  }, [logEvent, roads, selectRoad, toggleRoadStatus]);

  const handleConfirmReset = useCallback(() => {
    vehiclesRef.current = [];
    resetWorker();
    resetSimulationState();
    resetAnalytics();
    renderCallbackRef.current?.();
    logEvent('simulation_reset', 'Simulation reset');
    setActiveDialog(null);
  }, [
    logEvent,
    resetAnalytics,
    resetSimulationState,
    resetWorker,
    setActiveDialog,
  ]);

  const handleConfirmClearRoads = useCallback(() => {
    vehiclesRef.current = [];
    resetWorker();
    clearRoads();
    clearSignals();
    resetSimulationState();
    resetAnalytics();
    renderCallbackRef.current?.();
    setActiveDialog(null);
  }, [
    clearRoads,
    clearSignals,
    resetAnalytics,
    resetSimulationState,
    resetWorker,
    setActiveDialog,
  ]);

  const handleToggleFullscreen = useCallback(async () => {
    if (!document.fullscreenElement) {
      await rootRef.current?.requestFullscreen().catch(() => undefined);
    } else {
      await document.exitFullscreen().catch(() => undefined);
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, [setIsFullscreen]);

  // Global keyboard shortcuts (disabled when typing inside inputs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        undoRoad();
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const key = e.key.toLowerCase();
      if (key === 'v') {
        setActiveTool('select');
      } else if (key === 'd') {
        setActiveTool('draw_road');
      } else if (key === 's') {
        setActiveTool('place_signal');
      } else if (key === 'f') {
        handleToggleFullscreen();
      } else if (key === 'r') {
        setActiveDialog('reset_simulation');
      } else if (e.key === ' ') {
        e.preventDefault();
        if (roads.length === 0) return;
        if (status === 'running') {
          handlePause();
        } else {
          handleStart();
        }
      } else if (key === 'escape') {
        setActiveDialog(null);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handlePause,
    handleStart,
    handleToggleFullscreen,
    roads.length,
    setActiveDialog,
    setActiveTool,
    status,
    undoRoad,
  ]);

  return (
    <div
      ref={rootRef}
      className="flex h-screen w-screen flex-col overflow-hidden bg-[#090909] text-white"
    >
      {workerError && (
        <div className="flex items-center justify-between border-b border-[#292929] bg-[#181818] px-4 py-1.5 text-xs text-white">
          <span>Simulation error: {workerError}</span>
          <button
            type="button"
            onClick={() => setWorkerError(null)}
            className="text-[#A3A3A3] hover:text-white"
          >
            Dismiss
          </button>
        </div>
      )}
      <TopNavigation
        onStart={handleStart}
        onPause={handlePause}
        onRequestReset={() => setActiveDialog('reset_simulation')}
        onToggleFullscreen={handleToggleFullscreen}
      />

      <div className="flex min-h-0 flex-1">
        {!isFullscreen && (
          <LeftSidebar
            onLoadDemoCity={handleLoadDemoCity}
            onTriggerChaos={handleTriggerChaos}
          />
        )}

        <MapCanvas
          vehiclesRef={vehiclesRef}
          onRegisterRenderCallback={handleRegisterRender}
          onPlaceSignalAtNode={handlePlaceSignalAtNode}
          flyToTriggerRef={flyToTriggerRef}
        />

        {!isFullscreen && <RightSidebar />}
      </div>

      <ConfirmDialog
        open={activeDialog === 'clear_roads'}
        title="Clear All Roads"
        description="This will remove all drawn roads, traffic signals, and active vehicles from the map. You can undo the road clear immediately if needed."
        confirmLabel="Clear Network"
        onConfirm={handleConfirmClearRoads}
        onCancel={() => setActiveDialog(null)}
      />

      <ConfirmDialog
        open={activeDialog === 'reset_simulation'}
        title="Reset Simulation"
        description="This will clear all active vehicles, reset elapsed trip metrics, and return traffic signals to their initial phase while keeping your road network."
        confirmLabel="Reset Simulation"
        onConfirm={handleConfirmReset}
        onCancel={() => setActiveDialog(null)}
      />

      <SettingsDialog />
    </div>
  );
}
