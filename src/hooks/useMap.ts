import { MapboxOverlay } from '@deck.gl/mapbox';
import {
  LngLatBounds,
  Map as MapLibreMap,
  setWorkerUrl,
  type IControl,
} from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import type { RefObject } from 'react';
import { useCallback, useEffect, useRef } from 'react';
import { useUIStore } from '../store/uiStore';
import {
  HYDERABAD_CENTER,
  INITIAL_ZOOM,
  MAP_STYLE_URL,
} from '../utils/constants';

setWorkerUrl(maplibreWorkerUrl);

export function useMap(containerRef: RefObject<HTMLDivElement | null>) {
  const mapRef = useRef<MapLibreMap | null>(null);
  const overlayRef = useRef<MapboxOverlay | null>(null);

  const setMapReady = useUIStore((s) => s.setMapReady);
  const setMapError = useUIStore((s) => s.setMapError);
  const activeTool = useUIStore((s) => s.activeTool);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    setMapReady(false);
    setMapError(null);

    let map: MapLibreMap;
    try {
      map = new MapLibreMap({
        container,
        style: MAP_STYLE_URL,
        center: HYDERABAD_CENTER,
        zoom: INITIAL_ZOOM,
        attributionControl: { compact: true },
        pitchWithRotate: false,
      });
    } catch (err) {
      setMapError(
        err instanceof Error ? err.message : 'Failed to initialize MapLibre GL'
      );
      return;
    }

    const overlay = new MapboxOverlay({
      interleaved: false,
      layers: [],
    });

    map.addControl(overlay as unknown as IControl);
    mapRef.current = map;
    overlayRef.current = overlay;

    const handleLoad = () => {
      setMapReady(true);
    };

    const handleError = (e: { error?: { message?: string } }) => {
      // Only surface fatal style load errors if map never became ready
      if (!useUIStore.getState().mapReady && e?.error?.message) {
        setMapError(`Map style error: ${e.error.message}`);
      }
    };

    map.on('load', handleLoad);
    map.on('error', handleError);

    const resizeObserver = new ResizeObserver(() => {
      map.resize();
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      map.off('load', handleLoad);
      map.off('error', handleError);
      try {
        map.removeControl(overlay as unknown as IControl);
      } catch {
        // ignore if already detached
      }
      overlay.finalize();
      map.remove();
      mapRef.current = null;
      overlayRef.current = null;
    };
  }, [containerRef, setMapError, setMapReady]);

  // Prevent accidental double-click zoom while drawing roads
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (activeTool === 'draw_road') {
      map.doubleClickZoom.disable();
    } else {
      map.doubleClickZoom.enable();
    }
  }, [activeTool]);

  const zoomIn = useCallback(() => {
    mapRef.current?.zoomIn({ duration: 200 });
  }, []);

  const zoomOut = useCallback(() => {
    mapRef.current?.zoomOut({ duration: 200 });
  }, []);

  const resetView = useCallback(() => {
    mapRef.current?.flyTo({
      center: HYDERABAD_CENTER,
      zoom: INITIAL_ZOOM,
      bearing: 0,
      pitch: 0,
      duration: 500,
    });
  }, []);

  const flyToBounds = useCallback((coords: [number, number][]) => {
    const map = mapRef.current;
    if (!map || coords.length === 0) return;
    const bounds = coords.reduce(
      (b, c) => b.extend(c),
      new LngLatBounds(coords[0], coords[0])
    );
    map.fitBounds(bounds, { padding: 72, duration: 550, maxZoom: 15.6 });
  }, []);

  return {
    mapRef,
    overlayRef,
    zoomIn,
    zoomOut,
    resetView,
    flyToBounds,
  };
}
