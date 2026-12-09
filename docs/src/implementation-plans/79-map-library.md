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

Measured on 2026-12-09, on the production build of each branch, in one Chromium window of 1200 by 943 px on a 120 Hz screen. One frame is 8 ms at best. Each value is the median time between two frames, in milliseconds, from one run.

| Option | 8 416 shapes, pan | 8 416 shapes, zoom | 33 664 shapes, pan | 33 664 shapes, zoom |
| --- | --- | --- | --- | --- |
| Leaflet 1.9, SVG (today) | 16 | 42 | 43 | 150 |
| Leaflet 1.9, canvas | 8 | 25 | 17 | 83 |
| Leaflet 2.0 beta, SVG | not measured | not measured | 59 | 108 |
| Leaflet 2.0 beta, canvas | not measured | not measured | 42 | 83 |
| OpenLayers 10 | 8 | 8 | 17 | 17 |
| MapLibre GL 6 | not measured | not measured | 8 | 9 |

The load of 33 664 shapes is the route data drawn four times (`?repeat=4`). It is close to the 31 000 shapes of the first chapter with all its layers on.

Limits of these numbers:

- One run for each value. Nobody measured the variation between runs.
- The benchmark reads the time between frames on the main thread. MapLibre draws on the graphics card, so its real cost can be higher than 8 ms.
- The style is one flat line style. The SLD styles, the labels, the markers and the hatch patterns are not in the test.
- The route files are not all in one coordinate system: 9 are in EPSG:2056 and 6 are in CRS84. The shared loader converts them before the timer of the benchmark starts to count frames.

What the trials showed apart from speed:

- All four options draw the same picture. OpenLayers and Leaflet 2 draw it in the Swiss grid EPSG:2056 with our custom resolutions. MapLibre draws it in Web Mercator.
- The canvas renderer of Leaflet 1.9 is one option (`preferCanvas`). It does not work for the hatch patterns of `leaflet.pattern`, which need SVG.
- Leaflet 2.0 is a beta. It has a built-in projected grid, so `proj4leaflet` is not necessary. The four other plugins use the global `L` that 2.0 removes (from a reading of their source, not from a test).
- MapLibre needs its worker bundled by Vite, and a Content-Security-Policy that allows it. Its trial chunk is 297 kB gzip. The OpenLayers chunk is 97 kB gzip, and the Leaflet 2 chunk is 34 kB gzip.
- Not tested in any trial: our tile pyramids, the SLD reader for OpenLayers, GeoTIFF, heat maps, print.

The notes of each trial are in `docs/research/` on its branch.
