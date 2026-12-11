# GRIDLOCK — Urban Traffic Simulation Platform (V1)

Gridlock is an interactive urban traffic simulation and visualization laboratory built for urban planners and hackathon demonstrations. Draw road networks on a Hyderabad map, simulate vehicle flows with A* routing and car-following physics inside a Web Worker, place traffic signals, trigger road closures, and compare before/after network interventions.

## Architecture

- **Presentation Layer (`src/app/`, `src/components/`)**: Monochromatic dark operations dashboard (`Bricolage Grotesque` + `Inter`, Tailwind CSS, Lucide icons, Framer Motion, Recharts).
- **Map Rendering Layer (`src/components/map/`, `src/hooks/useMap.ts`)**: MapLibre GL JS (`tiles.openfreemap.org/styles/liberty`, visually desaturated) paired with deck.gl `MapboxOverlay` (`PathLayer`, `ScatterplotLayer`, `TextLayer`) for independent toggleable layers.
- **Application State Layer (`src/store/`)**: Focused Zustand stores (`roadStore`, `simulationStore`, `analyticsStore`, `uiStore`).
- **Simulation Layer (`src/simulation/`)**: Framework-free TypeScript running in a dedicated ES Web Worker (`simulation.worker.ts`) with:
  - Geometric intersection detection and segment splitting (`intersectionDetection.ts`, `buildGraph.ts`)
  - Travel-time A* pathfinding avoiding closed roads (`astar.ts`)
  - Car-following spacing and junction spillback (`carFollowing.ts`)
  - 8-second alternating traffic signals synchronized directly with vehicle stop-lines (`trafficSignalManager.ts`)
  - Per-segment congestion heatmap & live telemetry (`congestionCalculator.ts`, `metricsCalculator.ts`)

## Key Workflows

1. **Load Demo City**: Loads a deterministic 15-segment, 9-intersection Hyderabad network with a central bottleneck, alternate bypasses, and 4 traffic signals.
2. **Draw Custom Roads**: Select **Draw Road (`D`)**, click to place vertices (auto-snaps to nearby nodes), double-click to finish, `Backspace` to undo a vertex, or `Escape` to cancel.
3. **Simulate & Observe**: Click **Start (`Space`)**, adjust simulation speed (`1x`, `2x`, `4x`), vehicle density, or time-of-day (`Normal`, `Morning Rush`, `Evening Rush`).
4. **Place Traffic Signals**: Select **Place Signal (`S`)** and click any road intersection to install an 8-second alternating signal and inspect its countdown.
5. **Road Closures & Chaos Mode**: Click **Chaos Mode** (or select any road and click **Close Road**) to close a segment, render it dashed, and watch affected vehicles reroute dynamically via A*.
6. **Before / After Comparison**: Capture a **Before** snapshot, apply an intervention, capture an **After** snapshot, and inspect exact absolute and percentage deltas.

## Scripts

```bash
npm install
npm run dev      # Start local Vite dev server
npm run lint     # Run oxlint checks
npm run build    # Type-check with tsc -b and build dist/
```

## Deployment (Vercel)

Configured via `vercel.json` (`npm run build` → `dist/`). Deploy directly with the Vercel CLI (`vercel`) or connect the Git repository in the Vercel dashboard.
