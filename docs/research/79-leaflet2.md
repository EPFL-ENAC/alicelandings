# Issue 79: Leaflet 2.0 trial

Version: `leaflet@2.0.0-beta.6` (npm dist-tag `beta`), installed as the alias `leaflet2` next to Leaflet 1.9. Leaflet 2.0 is still a beta. The API can change before the release.

The route `/spike` (`?renderer=svg|canvas`) draws the 15 route files and writes the result to `window.__bench`. The numbers come from the orchestrator, not from this file.

## Confirmed by running code (type check and build pass)

- The app builds with Leaflet 1.9 and Leaflet 2 side by side. The `leaflet` alias in `vite.config.ts` is anchored (`/^leaflet$/`), so it does not catch `leaflet2`.
- Leaflet 2 ships its own TypeScript types. No module declaration was necessary.
- The Swiss grid works without `proj4leaflet`. Leaflet 2 has a `ProjectedCRS` class with `resolutions` and a `Transformation`. About 15 lines with `proj4` replace `L.Proj.CRS`.

## Confirmed by reading the installed package

- ESM only. There is no global `L`.
- Factory functions (`L.map`, `L.geoJSON`) are removed. Use `new LeafletMap(...)`, `new GeoJSON(...)`.
- `L.Class.extend()` is removed. Custom classes must be ES classes.
- `preferCanvas` is removed. Use `renderer: new Canvas()`.
- Many helpers are removed: `L.extend`, `L.setOptions`, `Util.requestAnimFrame`, `DomUtil.addClass`, `DomUtil.setOpacity`, `DomUtil.TRANSFORM`, `DomEvent.addListener`, the `Browser` namespace.

## Plugins (reading of their source, not run)

- `proj4leaflet`: uses the global `L` and `L.Class.extend`. Does not work. Not necessary: `ProjectedCRS` replaces it.
- `leaflet.pattern`: uses `window.L`, `Class.extend`, `L.setOptions`. Does not work.
- `leaflet.heat`: uses `L.Layer.extend`, `L.setOptions`, `L.Browser.any`, `Util.requestAnimFrame`, `DomUtil.TRANSFORM`. Does not work.
- `leaflet.browser.print`: uses the global `L`, `L.Control.extend`, `DomEvent.addListener`. Does not work.
- `georaster-layer-for-leaflet`: imports `leaflet`, uses `L.GridLayer.extend`, `DomUtil.addClass`, `DomUtil.setOpacity`. Does not work.

Inference: an upgrade means a fork or a rewrite of all five plugins.
