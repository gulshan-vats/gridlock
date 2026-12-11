import { motion } from 'framer-motion';
import { Ban, CheckCircle2, Route, Trash2, X } from 'lucide-react';
import { useAnalyticsStore } from '../../store/analyticsStore';
import { useRoadStore } from '../../store/roadStore';
import { useSimulationStore } from '../../store/simulationStore';
import { polylineLengthMeters } from '../../utils/geo';

export function RoadProperties() {
  const roads = useRoadStore((s) => s.roads);
  const selectedRoadId = useRoadStore((s) => s.selectedRoadId);
  const selectedSignalId = useRoadStore((s) => s.selectedSignalId);
  const updateRoad = useRoadStore((s) => s.updateRoad);
  const toggleRoadStatus = useRoadStore((s) => s.toggleRoadStatus);
  const deleteRoad = useRoadStore((s) => s.deleteRoad);
  const selectRoad = useRoadStore((s) => s.selectRoad);
  const selectSignal = useRoadStore((s) => s.selectSignal);

  const signals = useSimulationStore((s) => s.signals);
  const removeSignal = useSimulationStore((s) => s.removeSignal);
  const logEvent = useAnalyticsStore((s) => s.logEvent);

  const selectedRoad = roads.find((r) => r.properties.id === selectedRoadId);
  const selectedSignal = signals.find((s) => s.id === selectedSignalId);

  if (selectedSignal) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.15 }}
        className="rounded border border-[#292929] bg-[#181818] p-3"
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium uppercase tracking-wider text-[#A3A3A3]">
            Signal Inspector
          </span>
          <button
            type="button"
            onClick={() => selectSignal(null)}
            className="rounded p-0.5 text-[#737373] hover:bg-[#222222] hover:text-white"
            aria-label="Close inspector"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-2.5 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-[#737373]">Signal ID</span>
            <span className="font-mono text-[11px] text-white">
              {selectedSignal.id}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#737373]">Current State</span>
            <span className="inline-flex items-center gap-1.5 font-medium uppercase text-white">
              <span
                className={`h-2 w-2 rounded-full ${
                  selectedSignal.state === 'green'
                    ? 'bg-white'
                    : 'border border-white bg-transparent'
                }`}
              />
              {selectedSignal.state === 'green' ? 'GREEN' : 'RED'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#737373]">Next Phase In</span>
            <span className="tabular-nums font-semibold text-white">
              {selectedSignal.remainingSeconds.toFixed(1)}s
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#737373]">Cycle Interval</span>
            <span className="tabular-nums text-[#A3A3A3]">
              {selectedSignal.cycleSeconds}s
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            removeSignal(selectedSignal.id);
            selectSignal(null);
          }}
          className="mt-3 flex w-full items-center justify-center gap-1.5 rounded border border-[#292929] bg-[#111111] px-2.5 py-1.5 text-xs font-medium text-[#A3A3A3] transition-colors hover:bg-[#222222] hover:text-white"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Remove Signal
        </button>
      </motion.div>
    );
  }

  if (!selectedRoad) return null;

  const lengthM = Math.round(
    polylineLengthMeters(selectedRoad.geometry.coordinates)
  );
  const isClosed = selectedRoad.properties.status === 'Closed';

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.15 }}
      className="rounded border border-[#292929] bg-[#181818] p-3"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Route className="h-3.5 w-3.5 text-[#A3A3A3]" />
          <span className="text-[11px] font-medium uppercase tracking-wider text-[#A3A3A3]">
            Selected Road
          </span>
        </div>
        <button
          type="button"
          onClick={() => selectRoad(null)}
          className="rounded p-0.5 text-[#737373] hover:bg-[#222222] hover:text-white"
          aria-label="Deselect road"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="mt-2.5 space-y-2.5">
        <div>
          <label className="block text-[11px] text-[#737373]">Road Name</label>
          <input
            type="text"
            value={selectedRoad.properties.name}
            onChange={(e) =>
              updateRoad(selectedRoad.properties.id, { name: e.target.value })
            }
            className="mt-1 w-full rounded border border-[#292929] bg-[#111111] px-2 py-1 text-xs text-white focus:border-white focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div>
            <label className="block text-[11px] text-[#737373]">
              Speed Limit (km/h)
            </label>
            <input
              type="number"
              min={10}
              max={100}
              step={5}
              value={selectedRoad.properties.speedLimit}
              onChange={(e) => {
                const val = Number(e.target.value);
                if (!Number.isNaN(val) && val >= 10 && val <= 100) {
                  updateRoad(selectedRoad.properties.id, { speedLimit: val });
                }
              }}
              className="mt-1 w-full rounded border border-[#292929] bg-[#111111] px-2 py-1 text-xs tabular-nums text-white focus:border-white focus:outline-none"
            />
          </div>
          <div>
            <span className="block text-[11px] text-[#737373]">Length</span>
            <div className="mt-1 rounded border border-[#292929] bg-[#111111] px-2 py-1 text-xs tabular-nums text-[#A3A3A3]">
              {lengthM} m
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between pt-1">
          <span className="text-[11px] text-[#737373]">
            Status:{' '}
            <strong className="font-medium text-white">
              {selectedRoad.properties.status}
            </strong>
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                const updated = toggleRoadStatus(selectedRoad.properties.id);
                if (updated) {
                  logEvent(
                    updated.properties.status === 'Closed'
                      ? 'road_closed'
                      : 'road_reopened',
                    `${updated.properties.name} ${
                      updated.properties.status === 'Closed'
                        ? 'closed'
                        : 'reopened'
                    }`
                  );
                }
              }}
              className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium transition-colors ${
                isClosed
                  ? 'border-white bg-white text-[#090909] hover:bg-[#e5e5e5]'
                  : 'border-[#292929] bg-[#111111] text-white hover:bg-[#222222]'
              }`}
            >
              {isClosed ? (
                <>
                  <CheckCircle2 className="h-3 w-3" />
                  Reopen
                </>
              ) : (
                <>
                  <Ban className="h-3 w-3" />
                  Close Road
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => deleteRoad(selectedRoad.properties.id)}
              className="rounded border border-[#292929] bg-[#111111] p-1 text-[#A3A3A3] transition-colors hover:bg-[#222222] hover:text-white"
              aria-label="Delete road"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
