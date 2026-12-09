# Issue #79: OpenLayers trial

Route: `/spike` (`frontend/src/views/SpikeView.vue`). Package: `ol` 10.11.0.
The benchmark numbers come from the orchestrator. This file has none.

## Confirmed

- **EPSG:2056 with custom resolutions** (type check and build). `ol/proj/proj4`
  registers our `EPSG_2056` string. `ol/View` takes `projection: "EPSG:2056"`
  and the swisstopo `resolutions` array directly. No plugin like `proj4leaflet`.
- **GeoJSON in EPSG:2056** (read code). Without a `featureProjection`,
  `GeoJSON.readFeatures` does no transform. The LV95 coordinates go straight to
  the map.
- **Flat style** (type check). `style: { "stroke-color", "stroke-width" }` works
  on `VectorLayer` without `Style` objects.
- **GeoTIFF** (installed package). `ol/source/GeoTIFF` is in `ol`, and `ol`
  depends on `geotiff`. Inference: it needs the WebGL tile layer to draw.
- **Bundle size** (build output). `SpikeView` chunk: 335.73 kB, 97.47 kB gzip.
  The page also loads the `leaflet` chunk, only because `EPSG_2056` lives in
  `utils/leaflet.ts`. Move that string to drop Leaflet from the page.

## Inference

- **Tile pyramid.** The `int_01` horizons pyramid is added with `XYZ` and a
  `TileGrid` (same origin, extent and resolutions as `plhebiciteData.ts`), only
  with `/spike?tiles`. It builds. Nobody checked it in a browser. This
  grid replaces our `RasterTileLayer` subclass. Inference: the tiles line up,
  because OpenLayers counts `{y}` down from a top-left origin, like our pyramid.
- **SLD.** Our parser reads `se:Rule` and `ogc:Filter` with `And`.
  It reads the comparison filters: `PropertyIsEqualTo`, `NotEqualTo`,
  `LessThan`, `GreaterThan`, their `OrEqualTo` forms and `PropertyIsNull`.
  It also reads Line and Polygon symbolizers,
  `PointSymbolizer` marks (`circle`, `horline`) and a `TextSymbolizer` label.
  Inference: `@nieuwlandgeo/sldreader` covers rules, these filters and the
  line, polygon and text symbolizers. The custom `horline` mark needs a test.
  Not installed.
