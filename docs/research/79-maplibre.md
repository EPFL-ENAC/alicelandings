# Issue 79: MapLibre GL JS trial

Version tried: `maplibre-gl` 6.21.0. Benchmark numbers come from the `/spike` route (`window.__bench`), not from this note.

## Confirmed

- **Projection** (read in the installed style spec): the only projections are `mercator`, `globe` and `vertical-perspective`. There is no projected grid such as EPSG:2056 and no custom resolutions.
- **Reprojection** (code): the data files are in EPSG:2056. `/spike` converts each coordinate to WGS84 with `proj4` after the fetch. This time is inside `loadMs`.
- **No SLD reader** (read in the package): MapLibre styles are JSON. Our SLD files (`leaflet-sld.ts`) need a new converter.
- **Worker** (read in the package): the worker code is in the main bundle. MapLibre makes a `Blob` URL for it. A Content-Security-Policy must allow `worker-src blob:`, or the site must serve the worker file and call `setWorkerUrl`.
- **Bundle size** (build output): `SpikeView` JS chunk 1,073 kB (296 kB gzip), CSS 72 kB (10 kB gzip). The route also loads the shared Leaflet chunk (369 kB), because it imports `EPSG_2056` from `utils/leaflet.ts`.

## Inference

- **Tile pyramids** (inference): our `.../{z}/{x}/{y}.png` tiles are cut in the Swiss grid, zoom indexes 20 to 26. MapLibre cannot show them. We must cut the tiles again in Web Mercator, or serve them through a WMS that reprojects. Swiss maps also look turned a little in Mercator.
- **Hatch fills** (inference): `fill-pattern` takes an image from a sprite. Each hatch pattern needs a sprite image or `map.addImage`.
- **GeoTIFF** (inference): MapLibre has no GeoTIFF reader. The rasters need a convert to tiles (or COG with a plugin), and the client-side analysis (`geoblaze`) stays separate.
- **Reprojection cost** (inference): conversion runs on the main thread for each load. Converting the files once on the server removes this cost.
