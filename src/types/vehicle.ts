import type { LngLat } from './road';

export type VehicleState = 'Moving' | 'Slowing' | 'Stopped' | 'Rerouting';

export interface VehicleRenderItem {
  id: string;
  position: LngLat;
  bearing: number; // degrees clockwise from north
  speedKmh: number;
  state: VehicleState;
  edgeId: string;
}
