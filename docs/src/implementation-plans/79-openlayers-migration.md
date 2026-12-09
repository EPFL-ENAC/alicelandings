---
status: in-progress
issue: 79
last_updated: 2026-12-09
summary: Replace Leaflet with OpenLayers for the map of /plhebicite and /playground. The work is complete on the work branch.
---

# Migration of the map to OpenLayers

The trials in `79-map-library.md` led to the decision for OpenLayers. This plan covers the migration.

## Method

- The OpenLayers map is a second component, `OlMap.vue`. The Leaflet map stays until the two maps show the same content.
- `/plhebicite?map=ol` shows the new map. With no parameter, the page shows the Leaflet map.
- The data file `plhebiciteData.ts` and the item classes in `utils/webMap.ts` do not change before the last ticket. The new code reads them through an adapter.
- The reference for each comparison is the production site at version 1.1.1.

## Tickets

| Ticket | Content | Files | State |
| --- | --- | --- | --- |
| T1 | SLD text to an OpenLayers style function: rules, filters, lines, polygons, hatch fill, point marks, labels | `frontend/src/utils/ol/sld.ts` | Done |
| T2 | Projections, and one function that makes an OpenLayers layer from a map item: GeoJSON, zipped shapefile, tile pyramid, standard tiles, WMS | `frontend/src/utils/ol/projection.ts`, `frontend/src/utils/ol/layers.ts` | Done |
| T3 | `OlMap.vue` with the props and the exposed functions of `WebMap.vue`, and the `?map=ol` switch | `frontend/src/components/OlMap.vue`, `frontend/src/views/PlhebiciteView.vue` | Done |
| T4 | Heat map layer, GeoTIFF layer, altitude at the pointer position | `frontend/src/utils/ol/layers.ts`, `frontend/src/components/OlMap.vue` | Done |
| T5 | Popups, tooltips and marker icons, with escaped feature values | `frontend/src/utils/ol/layers.ts`, `frontend/src/components/OlMap.vue` | Done |
| T6 | Print, and the file upload of `/playground` | `frontend/src/components/OlMap.vue`, `frontend/src/components/ControlWebMap.vue` | Done |
| T7 | Comparison of each chapter with version 1.1.1, and the Content-Security-Policy on the nginx image | none | Done |
| T8 | Remove Leaflet, its plugins, `georaster`, `geoblaze`, the `worker-loader` override and the trial routes. Make `plhebiciteData.ts` free of Leaflet types | many | Done |

T1 and T2 own different files and run at the same time. T3 needs both.

## State on 2026-12-09

The reference is `alicelandings-dev.epfl.ch`, which runs the Leaflet map of version 1.1.1. The new map is the production build of the work branch with `?map=ol`. Each layer of the three chapters was selected alone on both maps, in a window of 1280 by 900 pixels, and the two pictures of the map area were compared.

Seen in a browser:

- The 15 interviews: same position, scale, image pyramids, lines, dotted and striped fills, labels, cross icons and dots. Between 0.3% and 5.8% of the pixels differ, mostly at edges.
- The 14 layers of the two other chapters draw with no console error. The national map and the air photo of swisstopo are the same to the pixel.
- A popup opens next to a voice point on hover and closes on leave. Its box has the same size as on the reference, 1 pixel apart in position.
- The heat map has the strength of the Leaflet one at the start zoom.
- The coordinates display shows the same position. The DEM file answers range requests (HTTP 206), so the new map reads single pixels.
- `/playground` with `?map=ol`: an uploaded GeoJSON file shows at the same place and in the layer list.

Open differences:

- The image of "Mémoire et temporalités plurielles" is 1 pixel lower on the new map (2.5 m at the start zoom). The other image layers are not shifted.
- The altitude is 389 m on the new map and 391 m on the reference at the same point. The cause is not known.
- The heat map does not sum the points of one grid cell as `leaflet.heat` does, and it ignores `minOpacity`.
- Print has one mode, "print the current view". The Leaflet plugin had portrait, landscape and custom modes.
- The pixel share is a weak measure for detailed images, because the two libraries resample images differently.

Not seen yet: the GeoTIFF layer, the print result, popups on atlas shapes, other zoom levels, a window of 360 pixels.

Notes for the last ticket:

- The GeoTIFF layer reads the minimum and the maximum through `georaster`. Read them with `geotiff` to remove `georaster`.
- The new map loads as a separate chunk during the trial, so the page shifts once (Lighthouse layout shift 0.129 against 0.019). Import it directly when it is the only map.
- `layers.ts` reads the protected field `option` of `MapItem` with a bracket access. Make the field public.
- The seven defects that T1 found in `leaflet-sld.ts` are copied into `utils/ol/sld.ts` on purpose. Open an issue for them after the migration.

## State after T7 and T8

The OpenLayers map is the only map. The switch `?map=ol`, `WebMap.vue`, the trial pages and the compare page are removed. No import of Leaflet, of its plugins, of `georaster` or of `geoblaze` is left. The uninstall removed 173 packages, webpack included.

Changes after the comparison above:

- The zoom limits of an item are applied. OpenLayers ignores `minZoom` and `maxZoom` on a view that has a list of resolutions, so the view receives only the resolutions between the two limits.
- The pointer is a hand above a shape that has a popup.
- A code review found 12 defects, and all are corrected. The most serious one let a property of an uploaded file put HTML into a popup.
- The GeoTIFF layer reads the minimum, the maximum and the no-data value with `geotiff`.

Checks:

- 29 pictures, one for each layer, were taken before the removal of Leaflet and after it. The 29 pairs are the same byte for byte.
- An uploaded GeoTIFF file in the Swiss grid draws at the same place on the Leaflet map and on the new map.
- The nginx image with its Content-Security-Policy: one interview, a popup, the heat map, the altitude display and a GeoTIFF upload work with no violation. The elevation file answers HTTP 206.
- A window of 360 pixels has the same layout as the reference.

Causes of two differences listed above:

- The 1 pixel of "Mémoire et temporalités plurielles" is rounding. The image is 1 pixel lower at the start zoom and 1 pixel higher three zoom steps further in. Leaflet puts each tile on a whole pixel, and OpenLayers draws at the exact position.
- The altitude is correct on the new map. The elevation file holds 388.7 m at the test point, and the ground there rises 1 m for each 0.5 m.

Checks after the first review of this section:

- Pixel ratio 2 and 3: four layers were compared with the reference at each ratio. Between 0.8% and 7.2% of the pixels differ, as at ratio 1.
- A tap on a touch screen opens the popup, and a tap on the empty map closes it.
- Print on `/playground`: the map fills the page, the controls are hidden, and the page goes back to normal after the print.
- A compressed (deflate) GeoTIFF draws under the Content-Security-Policy. 14 decoder workers start with no violation.
- A zip with two shapefiles draws both.
- A style file that answers HTTP 500: the other items of the interview draw, and the console shows the error.
- A GeoTIFF with no projection code does not draw, and the console shows the error. The map stays usable.

Two defects found by these checks and corrected:

- A removed layer was disposed while the last frame still listed it. A pointer move or a font load before the next frame threw an error. The layer is now disposed after the next frame.
- With no WebGL, a heat map or a GeoTIFF layer made OpenLayers throw at each frame, and the whole map stopped. The two layer types are now left out in such a browser, with a console warning.

Not seen in a browser: Firefox and Safari. Only Chromium was available for the checks.

Work for later issues: an automatic picture comparison in CI, a trial of `@nieuwlandgeo/sldreader`, the seven defects of the SLD reader, and the summing of heat map points.

## Known facts from the trials

- A tile pyramid draws with an `XYZ` source and a `TileGrid` made from the origin, the resolutions and the bounds that `plhebiciteData.ts` already holds. This replaces the class `RasterTileLayer` in `utils/leaflet.ts`.
- The GeoJSON files are in two coordinate systems. The `crs` member of each file tells which one: `urn:ogc:def:crs:EPSG::2056` or `urn:ogc:def:crs:OGC:1.3:CRS84`. Some coordinates have a third value.
- PR #28 adds a chapter and edits the same data file. It needs a rework on top of this migration.

## Not decided

- `/playground` stays, with the same functions.
