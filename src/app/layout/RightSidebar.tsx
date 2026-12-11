import {
  Activity,
  Car,
  ChevronLeft,
  ChevronRight,
  Gauge,
  Timer,
  TrafficCone,
} from 'lucide-react';
import { ActivityFeed } from '../../components/analytics/ActivityFeed';
import { MetricCard } from '../../components/analytics/MetricCard';
import { RoadProperties } from '../../components/roads/RoadProperties';
import { Tooltip } from '../../components/ui/Tooltip';
import { useAnalyticsStore } from '../../store/analyticsStore';
import { useUIStore } from '../../store/uiStore';
import type { ReactNode } from 'react';

interface RightSidebarProps {
  speedChartSlot?: ReactNode;
  congestionChartSlot?: ReactNode;
  comparisonSlot?: ReactNode;
}

export function RightSidebar({
  speedChartSlot,
  congestionChartSlot,
  comparisonSlot,
}: RightSidebarProps) {
  const collapsed = useUIStore((s) => s.rightSidebarCollapsed);
  const setCollapsed = useUIStore((s) => s.setRightSidebarCollapsed);
  const metrics = useAnalyticsStore((s) => s.metrics);

  if (collapsed) {
    return (
      <aside className="flex w-11 shrink-0 flex-col items-center border-l border-[#292929] bg-[#111111] py-2">
        <Tooltip label="Expand analytics" side="left">
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            className="rounded border border-[#292929] bg-[#181818] p-1.5 text-[#A3A3A3] hover:bg-[#222222] hover:text-white"
            aria-label="Expand right sidebar"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        </Tooltip>
      </aside>
    );
  }

  return (
    <aside className="flex w-[300px] shrink-0 flex-col border-l border-[#292929] bg-[#111111]">
      <div className="flex items-center justify-between border-b border-[#292929] px-3 py-2.5">
        <span className="font-heading text-xs font-semibold uppercase tracking-wider text-[#A3A3A3]">
          Traffic Analytics
        </span>
        <button
          type="button"
          onClick={() => setCollapsed(true)}
          className="rounded p-1 text-[#737373] transition-colors hover:bg-[#222222] hover:text-white"
          aria-label="Collapse right sidebar"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-3">
        {/* Live Metrics 2x2 */}
        <div className="grid grid-cols-2 gap-2">
          <MetricCard
            label="Cars on Road"
            value={metrics.carsOnRoad}
            sublabel={`${metrics.completedTrips} trips done`}
            icon={Car}
          />
          <MetricCard
            label="Avg Speed"
            value={`${metrics.avgSpeedKmh.toFixed(1)}`}
            sublabel="km/h network avg"
            icon={Gauge}
          />
          <MetricCard
            label="Avg Trip Time"
            value={
              metrics.avgTripTimeSeconds > 0
                ? `${metrics.avgTripTimeSeconds.toFixed(1)}s`
                : '—'
            }
            sublabel="completed trips"
            icon={Timer}
          />
          <MetricCard
            label="Active Signals"
            value={metrics.activeSignals}
            sublabel="8s phase cycle"
            icon={TrafficCone}
          />
        </div>

        {/* Selected Road / Signal Inspector */}
        <RoadProperties />

        {/* Average Speed Chart */}
        {speedChartSlot ?? (
          <div className="rounded border border-[#292929] bg-[#181818] p-3">
            <div className="flex items-center justify-between">
              <h3 className="font-heading text-xs font-semibold uppercase tracking-wider text-[#A3A3A3]">
                Average Speed (60s)
              </h3>
              <Activity className="h-3.5 w-3.5 text-[#737373]" />
            </div>
            <div className="mt-3 flex h-28 items-center justify-center rounded border border-dashed border-[#292929] bg-[#111111] text-[11px] text-[#737373]">
              Start simulation to stream speed telemetry
            </div>
          </div>
        )}

        {/* Congestion Distribution + Heatmap Legend */}
        {congestionChartSlot ?? (
          <div className="rounded border border-[#292929] bg-[#181818] p-3">
            <h3 className="font-heading text-xs font-semibold uppercase tracking-wider text-[#A3A3A3]">
              Congestion & Legend
            </h3>
            <div className="mt-2.5 space-y-1.5 text-[11px]">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-[#A3A3A3]">
                  <span className="h-2 w-4 rounded-sm bg-[#666666]" />
                  Smooth traffic
                </span>
                <span className="tabular-nums text-white">
                  {metrics.congestionDistribution.smooth}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-[#A3A3A3]">
                  <span className="h-2 w-4 rounded-sm bg-[#A3A3A3]" />
                  Moderate congestion
                </span>
                <span className="tabular-nums text-white">
                  {metrics.congestionDistribution.moderate}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-[#A3A3A3]">
                  <span className="h-2 w-4 rounded-sm bg-white" />
                  Heavy congestion
                </span>
                <span className="tabular-nums text-white">
                  {metrics.congestionDistribution.heavy}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Before / After Comparison */}
        {comparisonSlot}

        {/* Activity Feed */}
        <ActivityFeed />
      </div>
    </aside>
  );
}
