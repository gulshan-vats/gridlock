import { Layers } from 'lucide-react';
import { useUIStore, type MapLayerKey } from '../../store/uiStore';

const LAYER_ITEMS: { key: MapLayerKey; label: string }[] = [
  { key: 'basemap', label: 'Geographic Basemap' },
  { key: 'roads', label: 'Custom Roads' },
  { key: 'intersections', label: 'Intersections' },
  { key: 'heatmap', label: 'Congestion Heatmap' },
  { key: 'closedRoads', label: 'Closed Roads' },
  { key: 'signals', label: 'Traffic Signals' },
  { key: 'vehicles', label: 'Vehicles' },
];

export function MapLayers() {
  const layers = useUIStore((s) => s.layers);
  const toggleLayer = useUIStore((s) => s.toggleLayer);
  const open = useUIStore((s) => s.layerPanelOpen);
  const setOpen = useUIStore((s) => s.setLayerPanelOpen);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={`flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-xs font-medium transition-colors ${
          open
            ? 'border-white bg-white text-[#090909]'
            : 'border-[#292929] bg-[#111111]/95 text-[#A3A3A3] hover:bg-[#222222] hover:text-white'
        }`}
      >
        <Layers className="h-3.5 w-3.5" />
        Layers
      </button>

      {open && (
        <div className="absolute right-0 top-full z-30 mt-1.5 w-52 rounded border border-[#292929] bg-[#111111] p-2 shadow-xl">
          <div className="border-b border-[#292929] px-1.5 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#737373]">
            Map Visibility
          </div>
          <div className="mt-1.5 space-y-1">
            {LAYER_ITEMS.map((item) => {
              const checked = layers[item.key];
              return (
                <label
                  key={item.key}
                  className="flex cursor-pointer items-center justify-between rounded px-1.5 py-1 text-xs text-[#A3A3A3] transition-colors hover:bg-[#181818] hover:text-white"
                >
                  <span>{item.label}</span>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleLayer(item.key)}
                    className="h-3.5 w-3.5 accent-white"
                  />
                </label>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
