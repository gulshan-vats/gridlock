import { create } from 'zustand';
import type { GraphSummary } from '../simulation/types/simulationTypes';
import type { LngLat, RoadFeature, RoadStatus } from '../types/road';
import { DEFAULT_SPEED_LIMIT_KMH } from '../utils/constants';

interface RoadState {
  roads: RoadFeature[];
  history: RoadFeature[][];
  selectedRoadId: string | null;
  selectedSignalId: string | null;
  graphSummary: GraphSummary | null;
  roadCounter: number;

  addRoad: (coordinates: LngLat[], name?: string, speedLimit?: number) => RoadFeature;
  setRoads: (roads: RoadFeature[]) => void;
  undoRoad: () => void;
  clearRoads: () => void;
  updateRoad: (
    id: string,
    patch: Partial<{ name: string; speedLimit: number; status: RoadStatus }>
  ) => void;
  toggleRoadStatus: (id: string) => RoadFeature | null;
  deleteRoad: (id: string) => void;
  selectRoad: (id: string | null) => void;
  selectSignal: (id: string | null) => void;
  setGraphSummary: (summary: GraphSummary | null) => void;
}

export const useRoadStore = create<RoadState>((set, get) => ({
  roads: [],
  history: [],
  selectedRoadId: null,
  selectedSignalId: null,
  graphSummary: null,
  roadCounter: 1,

  addRoad: (coordinates, name, speedLimit = DEFAULT_SPEED_LIMIT_KMH) => {
    const { roads, history, roadCounter } = get();
    const id = `road-${Date.now()}-${roadCounter}`;
    const feature: RoadFeature = {
      type: 'Feature',
      geometry: {
        type: 'LineString',
        coordinates,
      },
      properties: {
        id,
        name: name?.trim() || `Road Segment ${roadCounter}`,
        coordinates,
        speedLimit,
        status: 'Open',
        createdAt: Date.now(),
      },
    };
    set({
      history: [...history.slice(-24), roads],
      roads: [...roads, feature],
      roadCounter: roadCounter + 1,
      selectedRoadId: id,
      selectedSignalId: null,
    });
    return feature;
  },

  setRoads: (newRoads) => {
    const { roads, history } = get();
    set({
      history: [...history.slice(-24), roads],
      roads: newRoads,
      roadCounter: newRoads.length + 1,
      selectedRoadId: null,
      selectedSignalId: null,
    });
  },

  undoRoad: () => {
    const { history } = get();
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    set({
      roads: prev,
      history: history.slice(0, -1),
      selectedRoadId: null,
    });
  },

  clearRoads: () => {
    const { roads, history } = get();
    if (roads.length === 0) return;
    set({
      history: [...history.slice(-24), roads],
      roads: [],
      selectedRoadId: null,
      selectedSignalId: null,
      graphSummary: null,
    });
  },

  updateRoad: (id, patch) => {
    set((state) => ({
      roads: state.roads.map((r) =>
        r.properties.id === id
          ? {
              ...r,
              properties: {
                ...r.properties,
                ...patch,
              },
            }
          : r
      ),
    }));
  },

  toggleRoadStatus: (id) => {
    let updated: RoadFeature | null = null;
    set((state) => ({
      roads: state.roads.map((r) => {
        if (r.properties.id !== id) return r;
        const nextStatus: RoadStatus =
          r.properties.status === 'Open' ? 'Closed' : 'Open';
        updated = {
          ...r,
          properties: {
            ...r.properties,
            status: nextStatus,
          },
        };
        return updated;
      }),
    }));
    return updated;
  },

  deleteRoad: (id) => {
    const { roads, history, selectedRoadId } = get();
    set({
      history: [...history.slice(-24), roads],
      roads: roads.filter((r) => r.properties.id !== id),
      selectedRoadId: selectedRoadId === id ? null : selectedRoadId,
    });
  },

  selectRoad: (selectedRoadId) =>
    set({
      selectedRoadId,
      selectedSignalId: null,
    }),

  selectSignal: (selectedSignalId) =>
    set({
      selectedSignalId,
      selectedRoadId: null,
    }),

  setGraphSummary: (graphSummary) => set({ graphSummary }),
}));
