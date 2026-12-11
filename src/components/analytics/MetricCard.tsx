import type { LucideIcon } from 'lucide-react';

interface MetricCardProps {
  label: string;
  value: string | number;
  sublabel?: string;
  icon: LucideIcon;
}

export function MetricCard({ label, value, sublabel, icon: Icon }: MetricCardProps) {
  return (
    <div className="rounded border border-[#292929] bg-[#181818] p-2.5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium text-[#A3A3A3]">{label}</span>
        <Icon className="h-3.5 w-3.5 text-[#737373]" />
      </div>
      <div className="mt-1.5 text-lg font-semibold leading-none tabular-nums text-white">
        {value}
      </div>
      {sublabel && (
        <div className="mt-1 text-[10px] text-[#737373]">{sublabel}</div>
      )}
    </div>
  );
}
