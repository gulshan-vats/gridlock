import type { TrafficSignal } from '../../types/signal';

/**
 * Advances all traffic signals by dtSeconds using each signal's 8-second cycle.
 * Keeps signal state strictly synchronized with vehicle stop-line checks.
 */
export function stepTrafficSignals(
  signals: TrafficSignal[],
  dtSeconds: number
): TrafficSignal[] {
  if (signals.length === 0) return signals;

  return signals.map((sig) => {
    let remaining = sig.remainingSeconds - dtSeconds;
    let state = sig.state;
    let activeAxis = sig.activeAxis;

    while (remaining <= 0) {
      remaining += sig.cycleSeconds;
      state = state === 'green' ? 'red' : 'green';
      activeAxis = activeAxis === 'ns' ? 'ew' : 'ns';
    }

    return {
      ...sig,
      state,
      activeAxis,
      remainingSeconds: remaining,
    };
  });
}

export function buildSignalLookup(
  signals: TrafficSignal[]
): Map<string, TrafficSignal> {
  const map = new Map<string, TrafficSignal>();
  for (const sig of signals) {
    map.set(sig.nodeId, sig);
  }
  return map;
}
