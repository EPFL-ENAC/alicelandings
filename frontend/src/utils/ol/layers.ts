import { dataProjectionOf } from "@/utils/ol/projection";
import { getOlStyle } from "@/utils/ol/sld";
import {
  HeatmapMapItem,
  MapItem,
  TileMapItem,
  WmsMapItem,
} from "@/utils/webMap";
import GeoJSON from "ol/format/GeoJSON";
import type BaseLayer from "ol/layer/Base";
import VectorLayer from "ol/layer/Vector";
import VectorSource from "ol/source/Vector";
import { parseZip } from "shpjs";

/**
 * The OpenLayers layer of a map item. It does the same as `MapItem.getLayer`,
 * without popups, icons and colors (a later ticket does them).
 */
export async function toOlLayer(
  item: MapItem,
  viewProjection: string
): Promise<BaseLayer> {
  // TileMapItem.options and .crs, and WmsMapItem.options are private in
  // webMap.ts: these items need public getters before they can be migrated.
  if (item instanceof TileMapItem) {
    throw new Error("not migrated yet: tile (options and crs are private)");
  }
  if (item instanceof WmsMapItem) {
    throw new Error("not migrated yet: wms (options are private)");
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
