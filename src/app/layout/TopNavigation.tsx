import {
  Activity,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Settings,
} from 'lucide-react';
import type { SimulationSpeed } from '../../simulation/types/simulationTypes';
import { useAnalyticsStore } from '../../store/analyticsStore';
import { useRoadStore } from '../../store/roadStore';
import { useSimulationStore } from '../../store/simulationStore';
import { useUIStore } from '../../store/uiStore';
import { Tooltip } from '../../components/ui/Tooltip';

interface TopNavigationProps {
  onStart: () => void;
  onPause: () => void;
  onRequestReset: () => void;
  onToggleFullscreen: () => void;
}

const SPEEDS: SimulationSpeed[] = [1, 2, 4];

export function TopNavigation({
  onStart,
  onPause,
  onRequestReset,
  onToggleFullscreen,
}: TopNavigationProps) {
  const status = useSimulationStore((s) => s.status);
  const speedMultiplier = useSimulationStore((s) => s.speedMultiplier);
  const setSpeedMultiplier = useSimulationStore((s) => s.setSpeedMultiplier);
  const simTimeSeconds = useSimulationStore((s) => s.simTimeSeconds);

  const roads = useRoadStore((s) => s.roads);
  const graphSummary = useRoadStore((s) => s.graphSummary);
  const carsOnRoad = useAnalyticsStore((s) => s.metrics.carsOnRoad);

  const isFullscreen = useUIStore((s) => s.isFullscreen);
  const setActiveDialog = useUIStore((s) => s.setActiveDialog);

  const hasValidNetwork =
    roads.length > 0 && (graphSummary ? graphSummary.edgeCount > 0 : true);

  const formatSimClock = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <header className="flex h-12 shrink-0 items-center justify-between border-b border-[#292929] bg-[#111111] px-3">
      {/* Left: Brand + City */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded border border-[#292929] bg-[#181818]">
            <Activity className="h-4 w-4 text-white" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-heading text-sm font-bold tracking-wider text-white">
              GRIDLOCK
            </span>
            <span className="hidden text-[11px] text-[#737373] sm:inline">
              Traffic Lab
            </span>
          </div>
        </div>

        <div className="h-4 w-px bg-[#292929]" />

        <div className="flex items-center gap-2 text-xs">
          <span className="text-[#737373]">City:</span>
          <span className="font-medium text-white">Hyderabad</span>
        </div>

        <div className="hidden items-center gap-1.5 rounded border border-[#292929] bg-[#181818] px-2 py-0.5 text-[11px] md:flex">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              status === 'running'
                ? 'bg-white animate-pulse'
                : status === 'paused'
                  ? 'bg-[#A3A3A3]'
                  : 'bg-[#737373]'
            }`}
          />
          <span className="capitalize text-[#A3A3A3]">{status}</span>
          <span className="text-[#737373]">·</span>
          <span className="tabular-nums text-white">
            {formatSimClock(simTimeSeconds)}
          </span>
        </div>
      </div>

      {/* Center: Transport Controls */}
      <div className="flex items-center gap-1.5">
        {status !== 'running' ? (
          <Tooltip label="Start simulation" shortcut="Space">
            <button
              type="button"
              disabled={!hasValidNetwork}
              onClick={onStart}
              className="inline-flex items-center gap-1.5 rounded border border-white bg-white px-3 py-1 text-xs font-semibold text-[#090909] transition-colors hover:bg-[#e5e5e5] disabled:cursor-not-allowed disabled:border-[#292929] disabled:bg-[#181818] disabled:text-[#737373]"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              {status === 'paused' ? 'Resume' : 'Start'}
            </button>
          </Tooltip>
        ) : (
          <Tooltip label="Pause simulation" shortcut="Space">
            <button
              type="button"
              onClick={onPause}
              className="inline-flex items-center gap-1.5 rounded border border-[#292929] bg-[#181818] px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-[#222222]"
            >
              <Pause className="h-3.5 w-3.5" />
              Pause
            </button>
          </Tooltip>
        )}

        <Tooltip label="Reset simulation" shortcut="R">
          <button
            type="button"
            disabled={status === 'idle' && carsOnRoad === 0 && simTimeSeconds === 0}
            onClick={onRequestReset}
            className="inline-flex items-center gap-1.5 rounded border border-[#292929] bg-[#181818] px-2.5 py-1 text-xs font-medium text-[#A3A3A3] transition-colors hover:bg-[#222222] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </Tooltip>

        <div className="mx-1 h-4 w-px bg-[#292929]" />

        {/* Simulation Speed Selector */}
        <div
          className="flex items-center rounded border border-[#292929] bg-[#090909] p-0.5"
          role="group"
          aria-label="Simulation speed"
        >
          {SPEEDS.map((spd) => {
            const active = speedMultiplier === spd;
            return (
              <button
                key={spd}
                type="button"
                onClick={() => setSpeedMultiplier(spd)}
                className={`rounded px-2 py-0.5 text-[11px] font-medium tabular-nums transition-colors ${
                  active
                    ? 'bg-[#222222] text-white'
                    : 'text-[#737373] hover:text-[#A3A3A3]'
                }`}
              >
                {spd}x
              </button>
            );
          })}
        </div>
      </div>

      {/* Right: Fullscreen & Settings */}
      <div className="flex items-center gap-1.5">
        <Tooltip label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen map'} shortcut="F">
          <button
            type="button"
            onClick={onToggleFullscreen}
            className="rounded border border-[#292929] bg-[#181818] p-1.5 text-[#A3A3A3] transition-colors hover:bg-[#222222] hover:text-white"
            aria-label="Toggle fullscreen"
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
        </Tooltip>

        <Tooltip label="Settings & Shortcuts">
          <button
            type="button"
            onClick={() => setActiveDialog('settings')}
            className="rounded border border-[#292929] bg-[#181818] p-1.5 text-[#A3A3A3] transition-colors hover:bg-[#222222] hover:text-white"
            aria-label="Open settings"
          >
            <Settings className="h-3.5 w-3.5" />
          </button>
        </Tooltip>
      </div>
    </header>
  );
}
