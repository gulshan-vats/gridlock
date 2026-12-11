import { Activity } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAnalyticsStore } from '../../store/analyticsStore';

export function SpeedChart() {
  const speedHistory = useAnalyticsStore((s) => s.speedHistory);

  return (
    <div className="rounded border border-[#292929] bg-[#181818] p-3">
      <div className="flex items-center justify-between">
        <h3 className="font-heading text-xs font-semibold uppercase tracking-wider text-[#A3A3A3]">
          Average Speed (60s)
        </h3>
        <div className="flex items-center gap-1.5 text-[10px] text-[#737373]">
          <Activity className="h-3 w-3" />
          <span>km/h</span>
        </div>
      </div>

      {speedHistory.length < 2 ? (
        <div className="mt-2.5 flex h-28 items-center justify-center rounded border border-dashed border-[#292929] bg-[#111111] text-[11px] text-[#737373]">
          Start simulation to stream 60s speed telemetry
        </div>
      ) : (
        <div className="mt-2.5 h-28 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={speedHistory}
              margin={{ top: 4, right: 6, left: -24, bottom: 0 }}
            >
              <CartesianGrid
                stroke="#222222"
                strokeDasharray="3 3"
                vertical={false}
              />
              <XAxis
                dataKey="timeLabel"
                tick={{ fill: '#737373', fontSize: 9 }}
                tickLine={false}
                axisLine={{ stroke: '#292929' }}
                minTickGap={22}
              />
              <YAxis
                domain={[0, 60]}
                tick={{ fill: '#737373', fontSize: 9 }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#111111',
                  borderColor: '#292929',
                  borderRadius: '4px',
                  fontSize: '11px',
                  color: '#FFFFFF',
                }}
                labelStyle={{ color: '#A3A3A3', marginBottom: '2px' }}
                formatter={(value) => [`${value ?? 0} km/h`, 'Avg Speed']}
              />
              <Line
                type="monotone"
                dataKey="avgSpeedKmh"
                stroke="#FFFFFF"
                strokeWidth={1.75}
                dot={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
