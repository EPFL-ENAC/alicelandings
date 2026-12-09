import {
  dataProjectionOf,
  swissOrigin,
  swissResolutions,
  tileGridOf,
} from "@/utils/ol/projection";
import { getOlStyle } from "@/utils/ol/sld";
import {
  HeatmapMapItem,
  MapItem,
  TileMapItem,
  WmsMapItem,
} from "@/utils/webMap";
import GeoJSON from "ol/format/GeoJSON";
import type BaseLayer from "ol/layer/Base";
import TileLayer from "ol/layer/Tile";
import VectorLayer from "ol/layer/Vector";
import TileWMS from "ol/source/TileWMS";
import VectorSource from "ol/source/Vector";
import XYZ from "ol/source/XYZ";
import TileGrid from "ol/tilegrid/TileGrid";
import { parseZip } from "shpjs";

/**
 * The OpenLayers layer of a map item. It does the same as `MapItem.getLayer`,
 * without popups, icons and colors (a later ticket does them).
 */
export async function toOlLayer(
  item: MapItem,
  viewProjection: string
): Promise<BaseLayer> {
  if (item instanceof TileMapItem) {
    return tileLayer(item, viewProjection);
  }
  if (item instanceof WmsMapItem) {
    const o = item.options;
    return new TileLayer({
      opacity: o.opacity,
      source: new TileWMS({
        url: item.url,
        attributions: o.attribution,
        // ponytail: Leaflet's defaults, so both maps ask the server the same
        // thing. Other Leaflet WMS options (extra params, uppercase) are not
        // carried: no item uses them.
        params: {
          LAYERS: o.layers ?? "",
          FORMAT: o.format ?? "image/jpeg",
          TRANSPARENT: o.transparent ?? false,
          VERSION: o.version ?? "1.1.1",
          STYLES: o.styles ?? "",
        },
      }),
    });
  }
  if (item instanceof HeatmapMapItem) {
    throw new Error("not migrated yet: heatmap");
  }
  switch (item.mimeType) {
    case "image/tiff":
      throw new Error("not migrated yet: geotiff");
    case "application/zip":
    case "application/x-zip-compressed":
      // shpjs gives WGS84 GeoJSON with no crs member.
      return vectorLayer(
        item,
        await parseZip(await item.arrayBuffer()),
        viewProjection
      );
  }
  switch (item.filename.split(".").pop()) {
    case "geojson":
    case "json":
      return vectorLayer(item, await item.json<unknown>(), viewProjection);
  }
  return Promise.reject(
    `unsupported type ${item.mimeType} for file ${item.filename}`
  );
}

function tileLayer(item: TileMapItem, viewProjection: string): BaseLayer {
  const o = item.options ?? {};
  // A pyramid has its own grid. Without one, Leaflet draws the tiles in the
  // grid of the map: in EPSG:2056 that is the swisstopo grid (the *_2056
  // entries of tileLayerProps), else the web mercator grid of XYZ.
  const tileGrid =
    tileGridOf(item.crs) ??
    (viewProjection === "EPSG:2056"
      ? new TileGrid({ origin: swissOrigin, resolutions: swissResolutions })
      : undefined);
  // In Leaflet a pyramid tile y goes down from the origin, as in OpenLayers:
  // no flip. Only tms flips it, and OpenLayers has {-y} for that.
  const url = o.tms ? item.url.replace("{y}", "{-y}") : item.url;
  const subdomains = o.subdomains ?? "abc";
  return new TileLayer({
    opacity: o.opacity,
    source: new XYZ({
      urls: url.includes("{s}")
        ? [...subdomains].map((s) => url.replace("{s}", s))
        : [url],
      attributions: o.attribution,
      projection: tileGrid ? "EPSG:2056" : undefined,
      tileGrid,
      // Ignored by XYZ when tileGrid is set.
      maxZoom: o.maxNativeZoom ?? o.maxZoom,
    }),
  });
}

async function vectorLayer(
  item: MapItem,
  json: unknown,
  viewProjection: string
): Promise<BaseLayer> {
  // An explicit dataProjection wins over the crs member of the file.
  const features = new GeoJSON().readFeatures(json, {
    dataProjection: dataProjectionOf(json),
    featureProjection: viewProjection,
  });
  return new VectorLayer({
    source: new VectorSource({ features }),
    style: getOlStyle(await item.style()),
  });
}
