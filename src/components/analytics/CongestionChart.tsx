import { Bar, BarChart, Cell, ResponsiveContainer, XAxis, YAxis } from 'recharts';
import { useAnalyticsStore } from '../../store/analyticsStore';

export function CongestionChart() {
  const dist = useAnalyticsStore((s) => s.metrics.congestionDistribution);
  const total = dist.smooth + dist.moderate + dist.heavy;

  const data = [
    { name: 'Smooth', count: dist.smooth, fill: '#666666' },
    { name: 'Moderate', count: dist.moderate, fill: '#A3A3A3' },
    { name: 'Heavy', count: dist.heavy, fill: '#FFFFFF' },
  ];

  return (
    <div className="rounded border border-[#292929] bg-[#181818] p-3">
      <div className="flex items-center justify-between">
        <h3 className="font-heading text-xs font-semibold uppercase tracking-wider text-[#A3A3A3]">
          Congestion Distribution
        </h3>
        <span className="text-[10px] tabular-nums text-[#737373]">
          {total} segs
        </span>
      </div>

      {total > 0 && (
        <div className="mt-2.5 h-20 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              layout="vertical"
              margin={{ top: 0, right: 12, left: 2, bottom: 0 }}
            >
              <XAxis type="number" hide domain={[0, Math.max(1, total)]} />
              <YAxis
                type="category"
                dataKey="name"
                width={58}
                tick={{ fill: '#A3A3A3', fontSize: 10 }}
                tickLine={false}
                axisLine={false}
              />
              <Bar dataKey="count" radius={[0, 3, 3, 0]} isAnimationActive={false}>
                {data.map((entry) => (
                  <Cell key={entry.name} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Heatmap Legend */}
      <div className="mt-2.5 space-y-1.5 border-t border-[#292929] pt-2 text-[11px]">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-[#A3A3A3]">
            <span className="h-2 w-4 rounded-sm bg-[#696969]" />
            Smooth flow
          </span>
          <span className="tabular-nums text-white">{dist.smooth}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-[#A3A3A3]">
            <span className="h-2 w-4 rounded-sm bg-[#AFAFAF]" />
            Moderate congestion
          </span>
          <span className="tabular-nums text-white">{dist.moderate}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-[#A3A3A3]">
            <span className="h-2 w-4 rounded-sm bg-white" />
            Heavy congestion
          </span>
          <span className="tabular-nums text-white">{dist.heavy}</span>
        </div>
        <div className="flex items-center justify-between text-[#737373]">
          <span className="flex items-center gap-2">
            <span className="h-0.5 w-4 border-t-2 border-dashed border-[#737373]" />
            Closed road
          </span>
          <span>A* avoided</span>
        </div>
      </div>
    </div>
  );
}
