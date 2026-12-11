export type LngLat = [number, number];

export type RoadStatus = 'Open' | 'Closed';

export interface RoadProperties {
  id: string;
  name: string;
  coordinates: LngLat[];
  speedLimit: number; // km/h
  status: RoadStatus;
  createdAt: number;
}

export interface RoadFeature {
  type: 'Feature';
  geometry: {
    type: 'LineString';
    coordinates: LngLat[];
  };
  properties: RoadProperties;
}

export interface RoadFeatureCollection {
  type: 'FeatureCollection';
  features: RoadFeature[];
}
