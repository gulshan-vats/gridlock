import {
  ChevronLeft,
  ChevronRight,
  MapPinPlus,
  MousePointer,
  PenLine,
  Shuffle,
  Trash2,
  Undo2,
  Zap,
} from 'lucide-react';
import { SpawnRateSlider } from '../../components/simulation/SpawnRateSlider';
import { TimeOfDaySlider } from '../../components/simulation/TimeOfDaySlider';
import { Tooltip } from '../../components/ui/Tooltip';
import { useRoadStore } from '../../store/roadStore';
import { useSimulationStore } from '../../store/simulationStore';
import { useUIStore, type ActiveTool } from '../../store/uiStore';

interface LeftSidebarProps {
  onLoadDemoCity: () => void;
  onTriggerChaos: () => void;
}

const TOOLS: {
  id: ActiveTool;
  label: string;
  shortcut: string;
  icon: typeof MousePointer;
  hint: string;
}[] = [
  {
    id: 'select',
    label: 'Select / Inspect',
    shortcut: 'V',
    icon: MousePointer,
    hint: 'Click a road or signal to inspect',
  },
  {
    id: 'draw_road',
    label: 'Draw Road',
    shortcut: 'D',
    icon: PenLine,
    hint: 'Click vertices, double-click to finish',
  },
  {
    id: 'place_signal',
    label: 'Place Signal',
    shortcut: 'S',
    icon: MapPinPlus,
    hint: 'Click a road intersection node',
  },
];

export function LeftSidebar({
  onLoadDemoCity,
  onTriggerChaos,
}: LeftSidebarProps) {
  const activeTool = useUIStore((s) => s.activeTool);
  const setActiveTool = useUIStore((s) => s.setActiveTool);
  const collapsed = useUIStore((s) => s.leftSidebarCollapsed);
  const setCollapsed = useUIStore((s) => s.setLeftSidebarCollapsed);
  const setActiveDialog = useUIStore((s) => s.setActiveDialog);

  const roads = useRoadStore((s) => s.roads);
  const history = useRoadStore((s) => s.history);
  const undoRoad = useRoadStore((s) => s.undoRoad);
  const graphSummary = useRoadStore((s) => s.graphSummary);
  const signals = useSimulationStore((s) => s.signals);

  const openRoadCount = roads.filter((r) => r.properties.status === 'Open').length;

  if (collapsed) {
    return (
      <aside className="flex w-11 shrink-0 flex-col items-center border-r border-[#292929] bg-[#111111] py-2">
        <Tooltip label="Expand sidebar" side="right">
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            className="rounded border border-[#292929] bg-[#181818] p-1.5 text-[#A3A3A3] hover:bg-[#222222] hover:text-white"
            aria-label="Expand left sidebar"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </Tooltip>

        <div className="my-3 h-px w-6 bg-[#292929]" />

        <div className="flex flex-col gap-1.5">
          {TOOLS.map((tool) => {
            const Icon = tool.icon;
            const active = activeTool === tool.id;
            return (
              <Tooltip
                key={tool.id}
                label={tool.label}
                shortcut={tool.shortcut}
                side="right"
              >
                <button
                  type="button"
                  onClick={() => setActiveTool(tool.id)}
                  className={`rounded border p-2 transition-colors ${
                    active
                      ? 'border-white bg-white text-[#090909]'
                      : 'border-[#292929] bg-[#181818] text-[#A3A3A3] hover:bg-[#222222] hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </button>
              </Tooltip>
            );
          })}
        </div>
      </aside>
    );
  }

  return (
    <aside className="flex w-[240px] shrink-0 flex-col border-r border-[#292929] bg-[#111111]">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#292929] px-3 py-2.5">
        <span className="font-heading text-xs font-semibold uppercase tracking-wider text-[#A3A3A3]">
          Network Controls
        </span>
        <button
          type="button"
          onClick={() => setCollapsed(true)}
          className="rounded p-1 text-[#737373] transition-colors hover:bg-[#222222] hover:text-white"
          aria-label="Collapse left sidebar"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-3">
        {/* Map Tools */}
        <section className="space-y-2">
          <div className="text-[11px] font-medium uppercase tracking-wider text-[#737373]">
            Map Tools
          </div>
          <div className="space-y-1">
            {TOOLS.map((tool) => {
              const Icon = tool.icon;
              const active = activeTool === tool.id;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => setActiveTool(tool.id)}
                  className={`flex w-full items-center justify-between rounded border px-2.5 py-2 text-left text-xs transition-colors ${
                    active
                      ? 'border-white bg-white font-semibold text-[#090909]'
                      : 'border-[#292929] bg-[#181818] font-medium text-[#A3A3A3] hover:bg-[#222222] hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Icon className="h-3.5 w-3.5" />
                    {tool.label}
                  </span>
                  <kbd
                    className={`rounded px-1 py-0.5 font-mono text-[10px] ${
                      active
                        ? 'bg-[#090909]/10 text-[#090909]'
                        : 'bg-[#111111] text-[#737373]'
                    }`}
                  >
                    {tool.shortcut}
                  </kbd>
                </button>
              );
            })}
          </div>
          <p className="text-[11px] leading-snug text-[#737373]">
            {TOOLS.find((t) => t.id === activeTool)?.hint}
          </p>
        </section>

        {/* Road Management */}
        <section className="space-y-2 border-t border-[#292929] pt-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[#737373]">
              Road Network
            </span>
            <span className="text-[11px] tabular-nums text-[#A3A3A3]">
              {roads.length} roads
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={history.length === 0}
              onClick={undoRoad}
              className="inline-flex items-center justify-center gap-1.5 rounded border border-[#292929] bg-[#181818] px-2.5 py-1.5 text-xs font-medium text-[#A3A3A3] transition-colors hover:bg-[#222222] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Undo2 className="h-3.5 w-3.5" />
              Undo
            </button>
            <button
              type="button"
              disabled={roads.length === 0}
              onClick={() => setActiveDialog('clear_roads')}
              className="inline-flex items-center justify-center gap-1.5 rounded border border-[#292929] bg-[#181818] px-2.5 py-1.5 text-xs font-medium text-[#A3A3A3] transition-colors hover:bg-[#222222] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear All
            </button>
          </div>

          {graphSummary && (
            <div className="grid grid-cols-3 gap-1 rounded border border-[#292929] bg-[#090909] p-2 text-center">
              <div>
                <div className="text-xs font-semibold tabular-nums text-white">
                  {graphSummary.intersectionCount}
                </div>
                <div className="text-[10px] text-[#737373]">Junctions</div>
              </div>
              <div>
                <div className="text-xs font-semibold tabular-nums text-white">
                  {graphSummary.edgeCount}
                </div>
                <div className="text-[10px] text-[#737373]">Segments</div>
              </div>
              <div>
                <div className="text-xs font-semibold tabular-nums text-white">
                  {signals.length}
                </div>
                <div className="text-[10px] text-[#737373]">Signals</div>
              </div>
            </div>
          )}
        </section>

        {/* Simulation Demand Parameters */}
        <section className="space-y-3 border-t border-[#292929] pt-3">
          <div className="text-[11px] font-medium uppercase tracking-wider text-[#737373]">
            Traffic Demand
          </div>
          <SpawnRateSlider />
          <TimeOfDaySlider />
        </section>

        {/* Demo & Chaos Interventions */}
        <section className="space-y-2 border-t border-[#292929] pt-3">
          <div className="text-[11px] font-medium uppercase tracking-wider text-[#737373]">
            Scenarios & Testing
          </div>

          <button
            type="button"
            onClick={onLoadDemoCity}
            className="flex w-full items-center justify-center gap-2 rounded border border-white bg-white px-3 py-2 text-xs font-semibold text-[#090909] transition-colors hover:bg-[#e5e5e5]"
          >
            <Zap className="h-3.5 w-3.5" />
            Load Demo City
          </button>

          <button
            type="button"
            disabled={openRoadCount === 0}
            onClick={onTriggerChaos}
            className="flex w-full items-center justify-center gap-2 rounded border border-[#292929] bg-[#181818] px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-[#222222] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Shuffle className="h-3.5 w-3.5" />
            Chaos Mode (Close Road)
          </button>
        </section>
      </div>
    </aside>
  );
}
