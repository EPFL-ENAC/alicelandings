---
status: in-progress
issue: 79
last_updated: 2026-12-09
summary: Replace Leaflet with OpenLayers for the map of /plhebicite, behind a second component until the two maps match.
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
| T5 | Popups, tooltips and marker icons, with escaped feature values | `frontend/src/utils/ol/layers.ts`, `frontend/src/components/OlMap.vue` | Open |
| T6 | Print, and the file upload of `/playground` | `frontend/src/components/OlMap.vue`, `frontend/src/components/ControlWebMap.vue` | Open |
| T7 | Comparison of each chapter with version 1.1.1, and the Content-Security-Policy on the nginx image | none | Open |
| T8 | Remove Leaflet, its plugins, `georaster`, `geoblaze`, the `worker-loader` override and the trial routes. Make `plhebiciteData.ts` free of Leaflet types | many | Open |

T1 and T2 own different files and run at the same time. T3 needs both.

## State on 2026-12-09

Seen in a browser, on the production build of the work branch, with interview 01 selected on both maps:

- Same position and scale. The tile pyramid, the dashed context lines, the dotted fills, the place labels and the callout lines match.
- The coordinates display shows the same position. The altitude is 389 m on the new map and 391 m on the Leaflet map, at the same point. The cause is not known yet.
- The DEM file answers range requests (HTTP 206), so the new map reads single pixels and does not download the file.

Open differences:

- Voice points show as blue circles. The Leaflet map shows "+" icons and black dots. Ticket T5.
- Two place labels are cut ("MARCHÉS", "FERME"). Probably the order of the layers or label overlap.
- The zoom buttons and the coordinates display do not have the style of the Leaflet ones.
- Not seen yet: heat map, GeoTIFF layer, hatch stripes, the two other chapters, `/playground`.

Notes for the last ticket:

- The GeoTIFF layer reads the minimum and the maximum through `georaster`. Read them with `geotiff` to remove `georaster`.
- The seven defects that T1 found in `leaflet-sld.ts` are copied into `utils/ol/sld.ts` on purpose. Open an issue for them after the migration.

## Known facts from the trials

- A tile pyramid draws with an `XYZ` source and a `TileGrid` made from the origin, the resolutions and the bounds that `plhebiciteData.ts` already holds. This replaces the class `RasterTileLayer` in `utils/leaflet.ts`.
- The GeoJSON files are in two coordinate systems. The `crs` member of each file tells which one: `urn:ogc:def:crs:EPSG::2056` or `urn:ogc:def:crs:OGC:1.3:CRS84`. Some coordinates have a third value.
- PR #28 adds a chapter and edits the same data file. It needs a rework on top of this migration.

## Not decided

- `/playground` stays, with the same functions.
