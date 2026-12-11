import { Clock } from 'lucide-react';
import type { TimeOfDayMode } from '../../simulation/types/simulationTypes';
import { useSimulationStore } from '../../store/simulationStore';
import { TIME_OF_DAY_CONFIG } from '../../utils/constants';

const MODES: TimeOfDayMode[] = ['normal', 'morning_rush', 'evening_rush'];

export function TimeOfDaySlider() {
  const timeOfDay = useSimulationStore((s) => s.timeOfDay);
  const setTimeOfDay = useSimulationStore((s) => s.setTimeOfDay);

  const index = MODES.indexOf(timeOfDay);
  const current = TIME_OF_DAY_CONFIG[timeOfDay];

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="flex items-center gap-1.5 text-[#A3A3A3]">
          <Clock className="h-3.5 w-3.5 text-[#737373]" />
          Time of Day
        </span>
        <span className="tabular-nums text-[11px] font-medium text-white">
          {current.windowLabel}
        </span>
      </div>

      <input
        type="range"
        min={0}
        max={2}
        step={1}
        value={index}
        onChange={(e) => setTimeOfDay(MODES[Number(e.target.value)])}
        className="gridlock-slider w-full cursor-pointer"
        aria-label="Time of day traffic mode"
      />

      <div className="grid grid-cols-3 gap-1 pt-0.5">
        {MODES.map((mode) => {
          const active = mode === timeOfDay;
          return (
            <button
              key={mode}
              type="button"
              onClick={() => setTimeOfDay(mode)}
              className={`rounded border px-1 py-1 text-[10px] font-medium transition-colors ${
                active
                  ? 'border-white bg-[#222222] text-white'
                  : 'border-[#292929] bg-[#111111] text-[#737373] hover:text-[#A3A3A3]'
              }`}
            >
              {mode === 'normal'
                ? 'Normal'
                : mode === 'morning_rush'
                  ? 'AM Rush'
                  : 'PM Rush'}
            </button>
          );
        })}
      </div>
      <p className="text-[10px] text-[#737373]">
        Demand multiplier: {current.spawnMultiplier.toFixed(1)}x synthetic flow
      </p>
    </div>
  );
}
