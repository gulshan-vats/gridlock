import { Camera, GitCompare, RotateCcw } from 'lucide-react';
import { useAnalyticsStore } from '../../store/analyticsStore';

interface DeltaDisplay {
  diffText: string;
  pctText: string;
}

function formatDelta(
  before: number,
  after: number,
  unit = '',
  decimals = 1
): DeltaDisplay {
  const diff = after - before;
  const sign = diff > 0 ? '+' : '';
  const diffText = `${sign}${diff.toFixed(decimals)}${unit}`;

  if (Math.abs(before) < 1e-6) {
    return { diffText, pctText: '—' };
  }
  const pct = (diff / Math.abs(before)) * 100;
  const pctSign = pct > 0 ? '+' : '';
  return {
    diffText,
    pctText: `${pctSign}${pct.toFixed(1)}%`,
  };
}

export function ComparisonPanel() {
  const beforeSnapshot = useAnalyticsStore((s) => s.beforeSnapshot);
  const afterSnapshot = useAnalyticsStore((s) => s.afterSnapshot);
  const captureSnapshot = useAnalyticsStore((s) => s.captureSnapshot);
  const clearSnapshots = useAnalyticsStore((s) => s.clearSnapshots);

  const hasBoth = beforeSnapshot !== null && afterSnapshot !== null;

  const rows = hasBoth
    ? [
        {
          label: 'Avg Speed',
          before: `${beforeSnapshot.metrics.avgSpeedKmh.toFixed(1)} km/h`,
          after: `${afterSnapshot.metrics.avgSpeedKmh.toFixed(1)} km/h`,
          ...formatDelta(
            beforeSnapshot.metrics.avgSpeedKmh,
            afterSnapshot.metrics.avgSpeedKmh,
            ' km/h',
            1
          ),
        },
        {
          label: 'Trip Time',
          before: `${beforeSnapshot.metrics.avgTripTimeSeconds.toFixed(1)}s`,
          after: `${afterSnapshot.metrics.avgTripTimeSeconds.toFixed(1)}s`,
          ...formatDelta(
            beforeSnapshot.metrics.avgTripTimeSeconds,
            afterSnapshot.metrics.avgTripTimeSeconds,
            's',
            1
          ),
        },
        {
          label: 'Active Cars',
          before: `${beforeSnapshot.metrics.carsOnRoad}`,
          after: `${afterSnapshot.metrics.carsOnRoad}`,
          ...formatDelta(
            beforeSnapshot.metrics.carsOnRoad,
            afterSnapshot.metrics.carsOnRoad,
            '',
            0
          ),
        },
        {
          label: 'Heavy Segs',
          before: `${beforeSnapshot.metrics.congestionDistribution.heavy}`,
          after: `${afterSnapshot.metrics.congestionDistribution.heavy}`,
          ...formatDelta(
            beforeSnapshot.metrics.congestionDistribution.heavy,
            afterSnapshot.metrics.congestionDistribution.heavy,
            '',
            0
          ),
        },
      ]
    : [];

  return (
    <div className="rounded border border-[#292929] bg-[#181818] p-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <GitCompare className="h-3.5 w-3.5 text-[#A3A3A3]" />
          <h3 className="font-heading text-xs font-semibold uppercase tracking-wider text-[#A3A3A3]">
            Before / After
          </h3>
        </div>
        {(beforeSnapshot || afterSnapshot) && (
          <button
            type="button"
            onClick={clearSnapshots}
            className="rounded p-0.5 text-[#737373] transition-colors hover:bg-[#222222] hover:text-white"
            aria-label="Clear snapshots"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        )}
      </div>

      <div className="mt-2.5 grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={() => captureSnapshot('before')}
          className={`flex items-center justify-center gap-1.5 rounded border px-2 py-1.5 text-[11px] font-medium transition-colors ${
            beforeSnapshot
              ? 'border-white bg-[#222222] text-white'
              : 'border-[#292929] bg-[#111111] text-[#A3A3A3] hover:bg-[#222222] hover:text-white'
          }`}
        >
          <Camera className="h-3 w-3" />
          {beforeSnapshot ? 'Retake Before' : 'Snapshot Before'}
        </button>
        <button
          type="button"
          onClick={() => captureSnapshot('after')}
          className={`flex items-center justify-center gap-1.5 rounded border px-2 py-1.5 text-[11px] font-medium transition-colors ${
            afterSnapshot
              ? 'border-white bg-[#222222] text-white'
              : 'border-[#292929] bg-[#111111] text-[#A3A3A3] hover:bg-[#222222] hover:text-white'
          }`}
        >
          <Camera className="h-3 w-3" />
          {afterSnapshot ? 'Retake After' : 'Snapshot After'}
        </button>
      </div>

      {!hasBoth ? (
        <div className="mt-2.5 rounded border border-dashed border-[#292929] bg-[#111111] p-2.5 text-[11px] leading-snug text-[#737373]">
          {!beforeSnapshot
            ? 'Capture a Before snapshot, then close a road or add signals and capture After.'
            : 'Before captured. Modify the network and click Snapshot After to compare.'}
        </div>
      ) : (
        <div className="mt-2.5 space-y-1">
          <div className="grid grid-cols-[1.2fr_0.9fr_0.9fr_1fr] border-b border-[#292929] pb-1 text-[10px] font-medium text-[#737373]">
            <span>Metric</span>
            <span className="text-right">Before</span>
            <span className="text-right">After</span>
            <span className="text-right">Delta</span>
          </div>
          {rows.map((row) => (
            <div
              key={row.label}
              className="grid grid-cols-[1.2fr_0.9fr_0.9fr_1fr] items-center py-0.5 text-[11px] tabular-nums"
            >
              <span className="truncate text-[#A3A3A3]">{row.label}</span>
              <span className="text-right text-[#737373]">{row.before}</span>
              <span className="text-right font-medium text-white">
                {row.after}
              </span>
              <span className="text-right text-[10px] text-white">
                {row.diffText}
                {row.pctText !== '—' && (
                  <span className="block text-[9px] text-[#737373]">
                    {row.pctText}
                  </span>
                )}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
