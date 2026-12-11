import { Car } from 'lucide-react';
import { useSimulationStore } from '../../store/simulationStore';
import { TIME_OF_DAY_CONFIG } from '../../utils/constants';

export function SpawnRateSlider() {
  const spawnRate = useSimulationStore((s) => s.spawnRate);
  const setSpawnRate = useSimulationStore((s) => s.setSpawnRate);
  const timeOfDay = useSimulationStore((s) => s.timeOfDay);

  const effectiveTarget = Math.round(
    spawnRate * TIME_OF_DAY_CONFIG[timeOfDay].spawnMultiplier
  );

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="flex items-center gap-1.5 text-[#A3A3A3]">
          <Car className="h-3.5 w-3.5 text-[#737373]" />
          Vehicle Density
        </span>
        <span className="tabular-nums font-medium text-white">
          {effectiveTarget} max
        </span>
      </div>
      <input
        type="range"
        min={5}
        max={90}
        step={5}
        value={spawnRate}
        onChange={(e) => setSpawnRate(Number(e.target.value))}
        className="gridlock-slider w-full cursor-pointer"
        aria-label="Vehicle spawn rate"
      />
      <div className="flex justify-between text-[10px] text-[#737373]">
        <span>Light (5)</span>
        <span>Base: {spawnRate}</span>
        <span>Dense (90)</span>
      </div>
    </div>
  );
}
