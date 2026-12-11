import { Clock } from 'lucide-react';
import { useAnalyticsStore } from '../../store/analyticsStore';

export function ActivityFeed() {
  const activityFeed = useAnalyticsStore((s) => s.activityFeed);

  return (
    <div className="rounded border border-[#292929] bg-[#181818] p-3">
      <div className="flex items-center justify-between">
        <h3 className="font-heading text-xs font-semibold uppercase tracking-wider text-[#A3A3A3]">
          Traffic Activity Feed
        </h3>
        <span className="text-[10px] tabular-nums text-[#737373]">
          {activityFeed.length} events
        </span>
      </div>

      {activityFeed.length === 0 ? (
        <div className="mt-3 flex flex-col items-center justify-center rounded border border-dashed border-[#292929] bg-[#111111] py-5 text-center">
          <Clock className="h-4 w-4 text-[#737373]" />
          <p className="mt-1.5 text-[11px] text-[#737373]">
            No events recorded yet
          </p>
        </div>
      ) : (
        <div className="mt-2.5 max-h-44 space-y-1.5 overflow-y-auto pr-1">
          {activityFeed.map((evt) => (
            <div
              key={evt.id}
              className="flex items-start justify-between gap-2 rounded border border-[#292929] bg-[#111111] px-2.5 py-1.5 text-[11px]"
            >
              <span className="leading-snug text-[#A3A3A3]">{evt.message}</span>
              <span className="shrink-0 font-mono text-[10px] tabular-nums text-[#737373]">
                {new Date(evt.timestamp).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                  hour12: false,
                })}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
