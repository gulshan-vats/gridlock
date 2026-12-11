import { PathLayer, ScatterplotLayer, TextLayer } from '@deck.gl/layers';
import type { Layer } from '@deck.gl/core';
import { AlertCircle, Loader2, PenLine } from 'lucide-react';
import type { MutableRefObject } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useMap } from '../../hooks/useMap';
import { useAnalyticsStore } from '../../store/analyticsStore';
import { useRoadStore } from '../../store/roadStore';
import { useSimulationStore } from '../../store/simulationStore';
import { useUIStore } from '../../store/uiStore';
import type { LngLat, RoadFeature } from '../../types/road';
import type { TrafficSignal } from '../../types/signal';
import type { VehicleRenderItem } from '../../types/vehicle';
import { haversineMeters, pointToSegmentDistanceMeters } from '../../utils/geo';
import { MapControls } from './MapControls';
import { MapLayers } from './MapLayers';

interface MapCanvasProps {
  vehiclesRef: MutableRefObject<VehicleRenderItem[]>;
  onRegisterRenderCallback: (cb: () => void) => void;
  onPlaceSignalAtNode: (nodeId: string, position: LngLat) => void;
  flyToTriggerRef: MutableRefObject<((coords: LngLat[]) => void) | null>;
}

const SNAP_RADIUS_METERS = 16;

function buildDashedSegments(coords: LngLat[], dashM = 14, gapM = 10): LngLat[][] {
  const dashes: LngLat[][] = [];
  for (let i = 1; i < coords.length; i++) {
    const a = coords[i - 1];
    const b = coords[i];
    const segLen = haversineMeters(a, b);
    if (segLen < 1) continue;
    let dist = 0;
    while (dist < segLen) {
      const startT = dist / segLen;
      const endT = Math.min(1, (dist + dashM) / segLen);
      dashes.push([
        [a[0] + (b[0] - a[0]) * startT, a[1] + (b[1] - a[1]) * startT],
        [a[0] + (b[0] - a[0]) * endT, a[1] + (b[1] - a[1]) * endT],
      ]);
      dist += dashM + gapM;
    }
  }
  return dashes;
}

export function MapCanvas({
  vehiclesRef,
  onRegisterRenderCallback,
  onPlaceSignalAtNode,
  flyToTriggerRef,
}: MapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { mapRef, overlayRef, zoomIn, zoomOut, resetView, flyToBounds } =
    useMap(containerRef);

  const activeTool = useUIStore((s) => s.activeTool);
  const layers = useUIStore((s) => s.layers);
  const mapReady = useUIStore((s) => s.mapReady);
  const mapError = useUIStore((s) => s.mapError);

  const roads = useRoadStore((s) => s.roads);
  const selectedRoadId = useRoadStore((s) => s.selectedRoadId);
  const selectedSignalId = useRoadStore((s) => s.selectedSignalId);
  const graphSummary = useRoadStore((s) => s.graphSummary);
  const addRoad = useRoadStore((s) => s.addRoad);
  const selectRoad = useRoadStore((s) => s.selectRoad);
  const selectSignal = useRoadStore((s) => s.selectSignal);

  const signals = useSimulationStore((s) => s.signals);
  const status = useSimulationStore((s) => s.status);
  const edgeCongestion = useAnalyticsStore((s) => s.edgeCongestion);
  const carsOnRoad = useAnalyticsStore((s) => s.metrics.carsOnRoad);

  const [draftPoints, setDraftPoints] = useState<LngLat[]>([]);
  const [hoverPoint, setHoverPoint] = useState<LngLat | null>(null);
  const [snappedPoint, setSnappedPoint] = useState<LngLat | null>(null);
  const [signalNotice, setSignalNotice] = useState<string | null>(null);

  const draftRef = useRef<LngLat[]>([]);
  useEffect(() => {
    draftRef.current = draftPoints;
  }, [draftPoints]);

  useEffect(() => {
    flyToTriggerRef.current = flyToBounds;
    return () => {
      flyToTriggerRef.current = null;
    };
  }, [flyToBounds, flyToTriggerRef]);

  const findSnapCoordinate = useCallback(
    (raw: LngLat): { point: LngLat; snapped: boolean } => {
      let bestDist = SNAP_RADIUS_METERS;
      let bestPoint: LngLat = raw;
      let snapped = false;

      if (graphSummary) {
        for (const node of graphSummary.nodes) {
          const d = haversineMeters(raw, node.position);
          if (d < bestDist) {
            bestDist = d;
            bestPoint = node.position;
            snapped = true;
          }
        }
      }

      for (const road of roads) {
        for (const pt of road.geometry.coordinates) {
          const d = haversineMeters(raw, pt);
          if (d < bestDist) {
            bestDist = d;
            bestPoint = pt;
            snapped = true;
          }
        }
      }

      return { point: bestPoint, snapped };
    },
    [graphSummary, roads]
  );

  // Build and push deck.gl layers cleanly without re-creating MapLibre
  const updateDeckLayers = useCallback(() => {
    const overlay = overlayRef.current;
    if (!overlay) return;

    const deckLayers: Layer[] = [];
    const openRoads = roads.filter((r) => r.properties.status === 'Open');
    const closedRoads = roads.filter((r) => r.properties.status === 'Closed');

    // 1. Custom open roads
    if (layers.roads && openRoads.length > 0) {
      deckLayers.push(
        new PathLayer<RoadFeature>({
          id: 'gridlock-open-roads',
          data: openRoads,
          getPath: (d) => d.geometry.coordinates,
          getColor: (d) =>
            d.properties.id === selectedRoadId
              ? [255, 255, 255, 240]
              : [120, 120, 120, 210],
          getWidth: (d) => (d.properties.id === selectedRoadId ? 7 : 5),
          widthUnits: 'pixels',
          widthMinPixels: 3,
          capRounded: true,
          jointRounded: true,
          pickable: activeTool === 'select',
          onClick: (info) => {
            if (activeTool === 'select' && info.object) {
              selectRoad(info.object.properties.id);
              return true;
            }
            return false;
          },
          updateTriggers: {
            getColor: [selectedRoadId],
            getWidth: [selectedRoadId],
          },
        })
      );
    }

    // 2. Congestion heatmap overlay (monochromatic: light grey -> medium -> bright white)
    if (layers.heatmap && edgeCongestion.length > 0) {
      deckLayers.push(
        new PathLayer({
          id: 'gridlock-congestion-heatmap',
          data: edgeCongestion,
          getPath: (d) => d.coordinates,
          getColor: (d) => {
            if (d.level === 'heavy') return [255, 255, 255, 235];
            if (d.level === 'moderate') return [175, 175, 175, 200];
            return [105, 105, 105, 140];
          },
          getWidth: (d) =>
            d.level === 'heavy' ? 8 : d.level === 'moderate' ? 6 : 4,
          widthUnits: 'pixels',
          capRounded: true,
          jointRounded: true,
          pickable: false,
        })
      );
    }

    // 3. Closed roads (dashed grey)
    if (layers.closedRoads && closedRoads.length > 0) {
      const dashData = closedRoads.flatMap((r) =>
        buildDashedSegments(r.geometry.coordinates).map((seg) => ({
          id: r.properties.id,
          path: seg,
        }))
      );
      deckLayers.push(
        new PathLayer<{ id: string; path: LngLat[] }>({
          id: 'gridlock-closed-roads',
          data: dashData,
          getPath: (d) => d.path,
          getColor: (d) =>
            d.id === selectedRoadId
              ? [210, 210, 210, 220]
              : [115, 115, 115, 190],
          getWidth: 4,
          widthUnits: 'pixels',
          capRounded: false,
          pickable: activeTool === 'select',
          onClick: (info) => {
            if (activeTool === 'select' && info.object) {
              selectRoad(info.object.id);
              return true;
            }
            return false;
          },
          updateTriggers: {
            getColor: [selectedRoadId],
          },
        })
      );
    }

    // 4. Intersections / graph nodes
    if (layers.intersections && graphSummary && graphSummary.nodes.length > 0) {
      deckLayers.push(
        new ScatterplotLayer({
          id: 'gridlock-intersections',
          data: graphSummary.nodes,
          getPosition: (d) => d.position,
          getRadius: (d) =>
            activeTool === 'place_signal' && d.isIntersection
              ? 8
              : d.isIntersection
                ? 5.5
                : 3.5,
          radiusUnits: 'pixels',
          getFillColor: (d) =>
            activeTool === 'place_signal' && d.isIntersection
              ? [255, 255, 255, 60]
              : d.isIntersection
                ? [24, 24, 24, 255]
                : [60, 60, 60, 220],
          getLineColor: (d) =>
            activeTool === 'place_signal' && d.isIntersection
              ? [255, 255, 255, 255]
              : d.isIntersection
                ? [220, 220, 220, 230]
                : [130, 130, 130, 180],
          lineWidthUnits: 'pixels',
          getLineWidth: activeTool === 'place_signal' ? 2 : 1.5,
          stroked: true,
          pickable: activeTool === 'place_signal',
          onClick: (info) => {
            if (
              activeTool === 'place_signal' &&
              info.object &&
              info.object.isIntersection
            ) {
              onPlaceSignalAtNode(info.object.id, info.object.position);
              return true;
            }
            return false;
          },
          updateTriggers: {
            getRadius: [activeTool],
            getFillColor: [activeTool],
            getLineColor: [activeTool],
            getLineWidth: [activeTool],
          },
        })
      );
    }

    // 5. Traffic Signals
    if (layers.signals && signals.length > 0) {
      deckLayers.push(
        new ScatterplotLayer<TrafficSignal>({
          id: 'gridlock-signals',
          data: signals,
          getPosition: (d) => d.position,
          getRadius: (d) => (d.id === selectedSignalId ? 10 : 8),
          radiusUnits: 'pixels',
          getFillColor: (d) =>
            d.state === 'green' ? [255, 255, 255, 255] : [20, 20, 20, 255],
          getLineColor: [255, 255, 255, 255],
          lineWidthUnits: 'pixels',
          getLineWidth: (d) => (d.id === selectedSignalId ? 3 : 2),
          stroked: true,
          pickable: activeTool === 'select',
          onClick: (info) => {
            if (activeTool === 'select' && info.object) {
              selectSignal(info.object.id);
              return true;
            }
            return false;
          },
          updateTriggers: {
            getFillColor: [signals],
            getRadius: [selectedSignalId],
            getLineWidth: [selectedSignalId],
          },
        }),
        new TextLayer<TrafficSignal>({
          id: 'gridlock-signal-labels',
          data: signals,
          getPosition: (d) => d.position,
          getText: (d) =>
            `${d.state === 'green' ? 'GO' : 'STOP'} ${Math.ceil(
              d.remainingSeconds
            )}s`,
          getSize: 10,
          getPixelOffset: [0, -16],
          getColor: [255, 255, 255, 230],
          background: true,
          getBackgroundColor: [9, 9, 9, 210],
          backgroundPadding: [4, 2],
          fontFamily: 'Inter, sans-serif',
          fontWeight: 600,
          pickable: false,
        })
      );
    }

    // 6. Vehicles (high-frequency ref-backed layer)
    if (layers.vehicles && vehiclesRef.current.length > 0) {
      const vehicles = vehiclesRef.current;
      // Compute a small forward heading tick + body dot
      const headingTicks = vehicles.map((v) => {
        const rad = (v.bearing * Math.PI) / 180;
        const dLat = (Math.cos(rad) * 5.5) / 111320;
        const dLng =
          (Math.sin(rad) * 5.5) /
          (111320 * Math.cos((v.position[1] * Math.PI) / 180));
        return {
          path: [v.position, [v.position[0] + dLng, v.position[1] + dLat]],
          state: v.state,
        };
      });

      deckLayers.push(
        new PathLayer({
          id: 'gridlock-vehicle-headings',
          data: headingTicks,
          getPath: (d) => d.path,
          getColor: (d) =>
            d.state === 'Stopped'
              ? [140, 140, 140, 220]
              : [255, 255, 255, 240],
          getWidth: 2,
          widthUnits: 'pixels',
          pickable: false,
        }),
        new ScatterplotLayer<VehicleRenderItem>({
          id: 'gridlock-vehicles',
          data: vehicles,
          getPosition: (d) => d.position,
          getRadius: 4.5,
          radiusUnits: 'pixels',
          getFillColor: (d) =>
            d.state === 'Stopped'
              ? [115, 115, 115, 255]
              : d.state === 'Slowing'
                ? [195, 195, 195, 255]
                : d.state === 'Rerouting'
                  ? [255, 255, 255, 255]
                  : [255, 255, 255, 245],
          getLineColor: [9, 9, 9, 255],
          lineWidthUnits: 'pixels',
          getLineWidth: 1.2,
          stroked: true,
          pickable: false,
        })
      );
    }

    // 7. Active Draw Road preview
    if (activeTool === 'draw_road') {
      const previewCoords =
        draftPoints.length > 0 && hoverPoint
          ? [...draftPoints, hoverPoint]
          : draftPoints;
      if (previewCoords.length >= 2) {
        deckLayers.push(
          new PathLayer({
            id: 'gridlock-draft-road',
            data: [{ path: previewCoords }],
            getPath: (d) => d.path,
            getColor: [255, 255, 255, 230],
            getWidth: 4,
            widthUnits: 'pixels',
            capRounded: true,
            jointRounded: true,
          })
        );
      }
      if (draftPoints.length > 0) {
        deckLayers.push(
          new ScatterplotLayer({
            id: 'gridlock-draft-vertices',
            data: draftPoints,
            getPosition: (d) => d,
            getRadius: 4.5,
            radiusUnits: 'pixels',
            getFillColor: [255, 255, 255, 255],
            getLineColor: [9, 9, 9, 255],
            getLineWidth: 1.5,
            stroked: true,
          })
        );
      }
      if (snappedPoint) {
        deckLayers.push(
          new ScatterplotLayer({
            id: 'gridlock-snap-indicator',
            data: [snappedPoint],
            getPosition: (d) => d,
            getRadius: 9,
            radiusUnits: 'pixels',
            filled: false,
            stroked: true,
            getLineColor: [255, 255, 255, 220],
            getLineWidth: 1.5,
          })
        );
      }
    }

    overlay.setProps({ layers: deckLayers });
  }, [
    activeTool,
    draftPoints,
    edgeCongestion,
    graphSummary,
    hoverPoint,
    layers,
    onPlaceSignalAtNode,
    overlayRef,
    roads,
    selectRoad,
    selectSignal,
    selectedRoadId,
    selectedSignalId,
    signals,
    snappedPoint,
    vehiclesRef,
  ]);

  useEffect(() => {
    updateDeckLayers();
  }, [updateDeckLayers]);

  useEffect(() => {
    onRegisterRenderCallback(updateDeckLayers);
  }, [onRegisterRenderCallback, updateDeckLayers]);

  // Basemap canvas visibility toggle
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const canvas = container.querySelector(
      '.maplibregl-canvas'
    ) as HTMLElement | null;
    if (canvas) {
      canvas.style.opacity = layers.basemap ? '1' : '0';
      canvas.style.transition = 'opacity 150ms ease';
    }
  }, [layers.basemap, mapReady]);

  // Clear draft points when switching tools via store subscription
  useEffect(() => {
    return useUIStore.subscribe((state, prevState) => {
      if (state.activeTool !== prevState.activeTool) {
        if (state.activeTool !== 'draw_road') {
          setDraftPoints([]);
          setHoverPoint(null);
          setSnappedPoint(null);
        }
        if (state.activeTool !== 'place_signal') {
          setSignalNotice(null);
        }
      }
    });
  }, []);

  // Keyboard handlers for drawing (Escape / Backspace)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (activeTool !== 'draw_road') return;
      if (e.key === 'Escape') {
        setDraftPoints([]);
        setHoverPoint(null);
        setSnappedPoint(null);
      } else if (e.key === 'Backspace' && draftRef.current.length > 0) {
        e.preventDefault();
        setDraftPoints((prev) => prev.slice(0, -1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTool]);

  // MapLibre click / mousemove / dblclick listeners for drawing, selecting, placing signals
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const handleMouseMove = (e: { lngLat: { lng: number; lat: number } }) => {
      if (activeTool !== 'draw_road') return;
      const raw: LngLat = [e.lngLat.lng, e.lngLat.lat];
      const { point, snapped } = findSnapCoordinate(raw);
      setHoverPoint(point);
      setSnappedPoint(snapped ? point : null);
    };

    const handleClick = (e: { lngLat: { lng: number; lat: number } }) => {
      const raw: LngLat = [e.lngLat.lng, e.lngLat.lat];

      if (activeTool === 'draw_road') {
        const { point } = findSnapCoordinate(raw);
        setDraftPoints((prev) => {
          const last = prev[prev.length - 1];
          if (last && haversineMeters(last, point) < 3) {
            return prev;
          }
          return [...prev, point];
        });
        return;
      }

      if (activeTool === 'place_signal') {
        if (!graphSummary || graphSummary.nodes.length === 0) {
          setSignalNotice('Draw connected roads first to create intersections.');
          return;
        }
        // Snap to nearest intersection (or degree >= 2 node if within 35m)
        let bestNode = null as (typeof graphSummary.nodes)[number] | null;
        let bestDist = 35;
        for (const node of graphSummary.nodes) {
          if (!node.isIntersection) continue;
          const d = haversineMeters(raw, node.position);
          if (d < bestDist) {
            bestDist = d;
            bestNode = node;
          }
        }
        if (!bestNode) {
          setSignalNotice(
            'Click closer to a road intersection (marked with a ring).'
          );
          return;
        }
        setSignalNotice(null);
        onPlaceSignalAtNode(bestNode.id, bestNode.position);
        return;
      }

      // Fallback road selection by distance if click didn't hit deck.gl object
      if (activeTool === 'select') {
        let hitRoadId: string | null = null;
        let minDist = 18;
        for (const road of roads) {
          const coords = road.geometry.coordinates;
          for (let i = 1; i < coords.length; i++) {
            const { distanceMeters } = pointToSegmentDistanceMeters(
              raw,
              coords[i - 1],
              coords[i]
            );
            if (distanceMeters < minDist) {
              minDist = distanceMeters;
              hitRoadId = road.properties.id;
            }
          }
        }
        if (hitRoadId) {
          selectRoad(hitRoadId);
        } else {
          selectRoad(null);
          selectSignal(null);
        }
      }
    };

    const handleDblClick = (e: {
      preventDefault: () => void;
      lngLat: { lng: number; lat: number };
    }) => {
      if (activeTool !== 'draw_road') return;
      e.preventDefault();
      const current = draftRef.current;
      if (current.length >= 2) {
        addRoad(current);
      }
      setDraftPoints([]);
      setHoverPoint(null);
      setSnappedPoint(null);
    };

    map.on('mousemove', handleMouseMove);
    map.on('click', handleClick);
    map.on('dblclick', handleDblClick);

    return () => {
      map.off('mousemove', handleMouseMove);
      map.off('click', handleClick);
      map.off('dblclick', handleDblClick);
    };
  }, [
    activeTool,
    addRoad,
    findSnapCoordinate,
    graphSummary,
    mapRef,
    onPlaceSignalAtNode,
    roads,
    selectRoad,
    selectSignal,
  ]);

  const cursorClass =
    activeTool === 'draw_road' || activeTool === 'place_signal'
      ? 'cursor-crosshair'
      : 'cursor-grab active:cursor-grabbing';

  return (
    <div className="relative flex-1 overflow-hidden bg-[#090909]">
      {/* MapLibre + deck.gl host */}
      <div
        ref={containerRef}
        className={`gridlock-map-canvas h-full w-full ${cursorClass}`}
      />

      {/* Loading State */}
      {!mapReady && !mapError && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-[#090909]/80">
          <div className="flex items-center gap-2.5 rounded border border-[#292929] bg-[#111111] px-4 py-2.5 text-xs text-[#A3A3A3]">
            <Loader2 className="h-4 w-4 animate-spin text-white" />
            Loading Hyderabad basemap...
          </div>
        </div>
      )}

      {/* Map Error State */}
      {mapError && (
        <div className="absolute left-1/2 top-4 z-30 flex -translate-x-1/2 items-center gap-2 rounded border border-[#292929] bg-[#181818] px-3.5 py-2 text-xs text-white">
          <AlertCircle className="h-4 w-4 text-white" />
          <span>{mapError}</span>
        </div>
      )}

      {/* Top-Right Map Layer Switcher & Controls */}
      <div className="absolute right-3 top-3 z-20 flex flex-col items-end gap-2">
        <MapLayers />
        <MapControls
          onZoomIn={zoomIn}
          onZoomOut={zoomOut}
          onResetView={resetView}
        />
      </div>

      {/* Top-Left Contextual Status Pills */}
      <div className="pointer-events-none absolute left-3 top-3 z-20 flex flex-col gap-1.5">
        {roads.length === 0 && (
          <div className="rounded border border-[#292929] bg-[#111111]/95 px-3 py-1.5 text-xs text-[#A3A3A3]">
            Empty network — select <strong className="text-white">Draw Road</strong>{' '}
            or click <strong className="text-white">Load Demo City</strong>
          </div>
        )}

        {roads.length > 0 && status === 'paused' && (
          <div className="rounded border border-[#292929] bg-[#111111]/95 px-3 py-1.5 text-xs text-[#A3A3A3]">
            Simulation paused — press <strong className="text-white">Space</strong>{' '}
            or click Resume
          </div>
        )}

        {roads.length > 0 &&
          status === 'running' &&
          carsOnRoad === 0 && (
            <div className="rounded border border-[#292929] bg-[#111111]/95 px-3 py-1.5 text-xs text-[#A3A3A3]">
              Spawning vehicles onto connected routes...
            </div>
          )}

        {signalNotice && (
          <div className="rounded border border-[#292929] bg-[#181818] px-3 py-1.5 text-xs text-white">
            {signalNotice}
          </div>
        )}
      </div>

      {/* Bottom-Center Drawing HUD */}
      {activeTool === 'draw_road' && (
        <div className="pointer-events-none absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded border border-[#292929] bg-[#111111]/95 px-3.5 py-1.5 text-xs text-[#A3A3A3]">
          <PenLine className="h-3.5 w-3.5 text-white" />
          <span>
            {draftPoints.length === 0
              ? 'Click on the map to start drawing a road'
              : `${draftPoints.length} point${
                  draftPoints.length === 1 ? '' : 's'
                } · Double-click to finish · Backspace to undo point · Esc to cancel`}
          </span>
          {snappedPoint && (
            <span className="rounded border border-white/40 bg-[#181818] px-1.5 py-0.5 text-[10px] font-medium text-white">
              SNAP
            </span>
          )}
        </div>
      )}
    </div>
  );
}
