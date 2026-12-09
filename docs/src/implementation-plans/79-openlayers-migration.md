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
| T5 | Popups, tooltips and marker icons, with escaped feature values | `frontend/src/utils/ol/layers.ts`, `frontend/src/components/OlMap.vue` | Done |
| T6 | Print, and the file upload of `/playground` | `frontend/src/components/OlMap.vue`, `frontend/src/components/ControlWebMap.vue` | Done |
| T7 | Comparison of each chapter with version 1.1.1, and the Content-Security-Policy on the nginx image | none | Open |
| T8 | Remove Leaflet, its plugins, `georaster`, `geoblaze`, the `worker-loader` override and the trial routes. Make `plhebiciteData.ts` free of Leaflet types | many | Open |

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

## Known facts from the trials

- A tile pyramid draws with an `XYZ` source and a `TileGrid` made from the origin, the resolutions and the bounds that `plhebiciteData.ts` already holds. This replaces the class `RasterTileLayer` in `utils/leaflet.ts`.
- The GeoJSON files are in two coordinate systems. The `crs` member of each file tells which one: `urn:ogc:def:crs:EPSG::2056` or `urn:ogc:def:crs:OGC:1.3:CRS84`. Some coordinates have a third value.
- PR #28 adds a chapter and edits the same data file. It needs a rework on top of this migration.

## Not decided

- `/playground` stays, with the same functions.
