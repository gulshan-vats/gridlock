import type { LngLat } from './road';

export type SignalPhase = 'green' | 'red';

export interface TrafficSignal {
  id: string;
  nodeId: string;
  position: LngLat;
  /** Controlled axis: 'ns' lets N/S approaches go green while E/W wait, and vice-versa */
  activeAxis: 'ns' | 'ew';
  /** Remaining seconds until next phase swap (8s cycle) */
  remainingSeconds: number;
  /** Simplified primary state shown in UI / inspector */
  state: SignalPhase;
  cycleSeconds: number;
}
