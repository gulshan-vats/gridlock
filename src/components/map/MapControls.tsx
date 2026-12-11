import { Compass, Minus, Plus } from 'lucide-react';
import { Tooltip } from '../ui/Tooltip';

interface MapControlsProps {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetView: () => void;
}

export function MapControls({
  onZoomIn,
  onZoomOut,
  onResetView,
}: MapControlsProps) {
  return (
    <div className="flex flex-col overflow-hidden rounded border border-[#292929] bg-[#111111]/95">
      <Tooltip label="Zoom in" side="left">
        <button
          type="button"
          onClick={onZoomIn}
          className="flex h-8 w-8 items-center justify-center border-b border-[#292929] text-[#A3A3A3] transition-colors hover:bg-[#222222] hover:text-white"
          aria-label="Zoom in"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </Tooltip>
      <Tooltip label="Zoom out" side="left">
        <button
          type="button"
          onClick={onZoomOut}
          className="flex h-8 w-8 items-center justify-center border-b border-[#292929] text-[#A3A3A3] transition-colors hover:bg-[#222222] hover:text-white"
          aria-label="Zoom out"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
      </Tooltip>
      <Tooltip label="Reset Hyderabad view" side="left">
        <button
          type="button"
          onClick={onResetView}
          className="flex h-8 w-8 items-center justify-center text-[#A3A3A3] transition-colors hover:bg-[#222222] hover:text-white"
          aria-label="Reset map center"
        >
          <Compass className="h-3.5 w-3.5" />
        </button>
      </Tooltip>
    </div>
  );
}
