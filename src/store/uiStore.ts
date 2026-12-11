import { create } from 'zustand';

export type ActiveTool = 'select' | 'draw_road' | 'place_signal';

export type MapLayerKey =
  | 'basemap'
  | 'roads'
  | 'intersections'
  | 'vehicles'
  | 'signals'
  | 'heatmap'
  | 'closedRoads';

export type ActiveDialog = null | 'clear_roads' | 'reset_simulation' | 'settings';

interface UIState {
  activeTool: ActiveTool;
  layers: Record<MapLayerKey, boolean>;
  leftSidebarCollapsed: boolean;
  rightSidebarCollapsed: boolean;
  isFullscreen: boolean;
  activeDialog: ActiveDialog;
  mapReady: boolean;
  mapError: string | null;
  layerPanelOpen: boolean;

  setActiveTool: (tool: ActiveTool) => void;
  toggleLayer: (layer: MapLayerKey) => void;
  setLeftSidebarCollapsed: (collapsed: boolean) => void;
  setRightSidebarCollapsed: (collapsed: boolean) => void;
  setIsFullscreen: (fullscreen: boolean) => void;
  setActiveDialog: (dialog: ActiveDialog) => void;
  setMapReady: (ready: boolean) => void;
  setMapError: (error: string | null) => void;
  setLayerPanelOpen: (open: boolean) => void;
}

export const useUIStore = create<UIState>((set) => ({
  activeTool: 'select',
  layers: {
    basemap: true,
    roads: true,
    intersections: true,
    vehicles: true,
    signals: true,
    heatmap: true,
    closedRoads: true,
  },
  leftSidebarCollapsed: false,
  rightSidebarCollapsed: false,
  isFullscreen: false,
  activeDialog: null,
  mapReady: false,
  mapError: null,
  layerPanelOpen: false,

  setActiveTool: (activeTool) => set({ activeTool }),
  toggleLayer: (layer) =>
    set((state) => ({
      layers: { ...state.layers, [layer]: !state.layers[layer] },
    })),
  setLeftSidebarCollapsed: (leftSidebarCollapsed) => set({ leftSidebarCollapsed }),
  setRightSidebarCollapsed: (rightSidebarCollapsed) =>
    set({ rightSidebarCollapsed }),
  setIsFullscreen: (isFullscreen) => set({ isFullscreen }),
  setActiveDialog: (activeDialog) => set({ activeDialog }),
  setMapReady: (mapReady) => set({ mapReady }),
  setMapError: (mapError) => set({ mapError }),
  setLayerPanelOpen: (layerPanelOpen) => set({ layerPanelOpen }),
}));
