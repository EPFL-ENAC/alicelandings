---
status: in-progress
issue: 79
last_updated: 2026-12-09
summary: Trials of four map library options for /plhebicite, with one shared benchmark, before a decision.
---

# Map library trials

Issue #79 asks which library draws the map of `/plhebicite` in the future. This plan covers the trials only. The migration gets its own plan after the decision.

## Method

Each trial is a branch from `feat/79-map-library` with one new route, `/spike`. The route draws the same data with a flat style and then runs `frontend/src/spike/bench.ts`.

- Data: the 15 interview route files (`interview/parcours/int_NN_parcours.geojson`), in EPSG:2056.
- Benchmark: 60 pan steps of 20 px and 8 zoom steps, with no animation. It records the time between frames.
- Result: `window.__bench` in the browser, read on the production build of each branch.

The benchmark measures the drawing engine. It does not measure our SLD style code, the labels or the markers.

## Trials

| Branch | Option |
| --- | --- |
| `feat/79-map-library` | Leaflet 1.9, SVG renderer and canvas renderer |
| `spike/79-openlayers` | OpenLayers 10 |
| `spike/79-maplibre` | MapLibre GL 6 |
| `spike/79-leaflet2` | Leaflet 2.0 beta |

Each trial also reports what it found about the Swiss grid, the tile pyramids, the SLD styles and the GeoTIFF layer.

## Results

Not measured yet.
