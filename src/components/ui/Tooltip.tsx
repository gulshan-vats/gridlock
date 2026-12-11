import type { ReactNode } from 'react';
import { useState } from 'react';

interface TooltipProps {
  label: string;
  shortcut?: string;
  children: ReactNode;
  side?: 'top' | 'bottom' | 'right' | 'left';
}

export function Tooltip({
  label,
  shortcut,
  children,
  side = 'bottom',
}: TooltipProps) {
  const [open, setOpen] = useState(false);

  const posClass =
    side === 'right'
      ? 'left-full top-1/2 -translate-y-1/2 ml-2'
      : side === 'left'
        ? 'right-full top-1/2 -translate-y-1/2 mr-2'
        : side === 'top'
          ? 'bottom-full left-1/2 -translate-x-1/2 mb-1.5'
          : 'top-full left-1/2 -translate-x-1/2 mt-1.5';

  return (
    <div
      className="relative inline-flex"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      {children}
      {open && (
        <div
          role="tooltip"
          className={`pointer-events-none absolute z-50 whitespace-nowrap rounded border border-[#292929] bg-[#181818] px-2 py-1 text-[11px] font-medium text-white shadow-lg ${posClass}`}
        >
          <span>{label}</span>
          {shortcut && (
            <span className="ml-1.5 rounded border border-[#292929] bg-[#111111] px-1 py-0.5 text-[10px] text-[#A3A3A3]">
              {shortcut}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
