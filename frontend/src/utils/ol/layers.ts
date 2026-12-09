import {
  dataProjectionOf,
  registerProjections,
  swissOrigin,
  swissResolutions,
  tileGridOf,
} from "@/utils/ol/projection";
import { getOlStyle, OlStyleFunction } from "@/utils/ol/sld";
import {
  FileMapItem,
  HeatmapMapItem,
  MapItem,
  TileMapItem,
  UrlMapItem,
  WmsMapItem,
} from "@/utils/webMap";
import type { IconOptions } from "leaflet";
import { point } from "leaflet";
import { escape, mapValues, omit } from "lodash";
import Feature, { FeatureLike } from "ol/Feature";
import GeoJSON from "ol/format/GeoJSON";
import Point from "ol/geom/Point";
import type BaseLayer from "ol/layer/Base";
import Heatmap from "ol/layer/Heatmap";
import TileLayer from "ol/layer/Tile";
import VectorLayer from "ol/layer/Vector";
import { transform } from "ol/proj";
import TileWMS from "ol/source/TileWMS";
import VectorSource from "ol/source/Vector";
import XYZ from "ol/source/XYZ";
import CircleStyle from "ol/style/Circle";
import Fill from "ol/style/Fill";
import Icon from "ol/style/Icon";
import Stroke from "ol/style/Stroke";
import Style from "ol/style/Style";
import TileGrid from "ol/tilegrid/TileGrid";
import { parseZip } from "shpjs";

/**
 * Layer property: the Leaflet pane level of the layer. OpenLayers draws layer
 * by layer, Leaflet pane by pane, whatever the layer order.
 */
// The look of a Leaflet path with default options (L.Path): a file with no
// style file draws the same on both maps.
const leafletDefault = [
  new Style({
    stroke: new Stroke({ color: "#3388ff", width: 3 }),
    fill: new Fill({ color: "rgba(51, 136, 255, 0.2)" }),
    image: new CircleStyle({
      radius: 10,
      stroke: new Stroke({ color: "#3388ff", width: 3 }),
      fill: new Fill({ color: "rgba(51, 136, 255, 0.2)" }),
    }),
  }),
];
const leafletDefaultStyle = () => leafletDefault;

export const LEVEL = "ol:level";
/** Leaflet tile pane: tiles, WMS, GeoTIFF (georaster is a GridLayer). */
export const TILE_LEVEL = 0;
/** Leaflet overlay pane: SVG lines, areas, circle markers; leaflet.heat. */
export const OVERLAY_LEVEL = 1;
/** Leaflet marker and tooltip panes: icons and SLD labels. */
export const MARKER_LEVEL = 2;

/**
 * The OpenLayers layers of a map item. They do the same as `MapItem.getLayer`.
 * Each layer has its `LEVEL`. Popups: features get `POPUP_HTML` (and
 * `POPUP_ANCHOR` for icons); the map shows them.
 */
export async function toOlLayer(
  item: MapItem,
  viewProjection: string
): Promise<BaseLayer[]> {
  const layers = await toOlLayers(item, viewProjection);
  return layers.map(([level, layer]) => {
    layer.set(LEVEL, level);
    return layer;
  });
}

async function toOlLayers(
  item: MapItem,
  viewProjection: string
): Promise<[number, BaseLayer][]> {
  if (item instanceof TileMapItem) {
    return [[TILE_LEVEL, tileLayer(item, viewProjection)]];
  }
  if (item instanceof WmsMapItem) {
    const o = item.options;
    const layer = new TileLayer({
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
    return [[TILE_LEVEL, layer]];
  }
  if (item instanceof HeatmapMapItem) {
    return [[OVERLAY_LEVEL, await heatmapLayer(item, viewProjection)]];
  }
  switch (item.mimeType) {
    case "image/tiff":
      return [[TILE_LEVEL, await geoTiffLayer(item)]];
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
): Promise<[number, BaseLayer][]> {
  // An explicit dataProjection wins over the crs member of the file.
  const features = new GeoJSON().readFeatures(json, {
    dataProjection: dataProjectionOf(json),
    featureProjection: viewProjection,
  });
  const popup = item.popup;
  const getIconOptions = item.getIconOptions;
  const format = new GeoJSON();
  for (const feature of features) {
    const type = feature.getGeometry()?.getType();
    let popupAnchor: [number, number] | undefined = undefined;
    // As pointToLayer in MapItem.getGeoJsonLayer: the icon wins over the SLD
    // point style. A feature style wins over the layer style in OpenLayers.
    if (getIconOptions && (type === "Point" || type === "MultiPoint")) {
      const options = getIconOptions(
        format.writeFeatureObject(feature, {
          featureProjection: viewProjection,
        })
      );
      // Not feature.setStyle: a feature style wins over the layer style, so
      // it would draw in both layers below.
      feature.set(ICON_STYLE, iconStyle(options));
      // Leaflet Marker._getPopupAnchor: the popupAnchor of the icon.
      const anchor = point(options.popupAnchor ?? [0, 0]);
      popupAnchor = [anchor.x, anchor.y];
    }
    if (popup) {
      // Feature properties come from data files: escape them, so that only
      // the markup written by a popup function reaches the DOM.
      const properties: Record<string, string> = mapValues(
        omit(feature.getProperties(), feature.getGeometryName()),
        (value) => escape(value)
      );
      const text: string | undefined =
        typeof popup === "string" ? properties[popup] : popup(properties);
      if (text) {
        feature.set(POPUP_HTML, text.replaceAll("\n", "<br>"));
        if (popupAnchor) {
          feature.set(POPUP_ANCHOR, popupAnchor);
        }
      }
    }
  }
  const source = new VectorSource({ features });
  const sld = getOlStyle(await item.style());
  // Without SLD, a shape gets the default look of a Leaflet path.
  const style: OlStyleFunction | undefined =
    sld || getIconOptions
      ? (feature, resolution) =>
          feature.get(ICON_STYLE) ??
          (sld ?? leafletDefaultStyle)(feature, resolution)
      : undefined;
  if (!style) {
    return [
      [OVERLAY_LEVEL, new VectorLayer({ source, style: leafletDefault })],
    ];
  }
  // One source, two layers: shapes in the overlay pane, icons and labels in
  // the marker pane. Both layers hit the same features, so popups still work.
  return [
    [OVERLAY_LEVEL, new VectorLayer({ source, style: stylePart(style, 0) })],
    [MARKER_LEVEL, new VectorLayer({ source, style: stylePart(style, 1) })],
  ];
}

/** Feature property: the icon style of `getIconOptions`. */
const ICON_STYLE = "ol:iconStyle";

// The style function runs for each feature on each frame: one split per Style.
const splitStyles = new WeakMap<Style, [Style | null, Style | null]>();

/**
 * A Style in two: [stroke, fill and point marks; text and icons]. Null when
 * a part is empty.
 */
function splitStyle(style: Style): [Style | null, Style | null] {
  let parts = splitStyles.get(style);
  if (!parts) {
    const image = style.getImage();
    const icon = image instanceof Icon ? image : undefined;
    const text = style.getText() ?? undefined;
    const mark = icon ? undefined : (image ?? undefined);
    const fill = style.getFill() ?? undefined;
    const stroke = style.getStroke() ?? undefined;
    const common = {
      geometry: style.getGeometry() ?? undefined,
      zIndex: style.getZIndex(),
    };
    parts = [
      !icon && !text
        ? style
        : fill || stroke || mark
          ? new Style({ ...common, fill, stroke, image: mark })
          : null,
      icon || text ? new Style({ ...common, text, image: icon }) : null,
    ];
    splitStyles.set(style, parts);
  }
  return parts;
}

function stylePart(style: OlStyleFunction, part: 0 | 1): OlStyleFunction {
  return (feature: FeatureLike, resolution: number) => {
    const styles = style(feature, resolution);
    if (!styles) {
      return undefined;
    }
    return (Array.isArray(styles) ? styles : [styles]).flatMap(
      (s) => splitStyle(s)[part] ?? []
    );
  };
}

/** Feature property: the popup HTML, escaped and ready for `innerHTML`. */
export const POPUP_HTML = "ol:popupHtml";
/** Feature property: Leaflet `popupAnchor` of the icon, in CSS pixels. */
export const POPUP_ANCHOR = "ol:popupAnchor";

// One Style for each icon: many features share a few icons.
const iconStyles = new Map<string, Style>();

function iconStyle(options: IconOptions): Style {
  const size = options.iconSize ? point(options.iconSize) : undefined;
  const iconAnchor = options.iconAnchor ? point(options.iconAnchor) : undefined;
  const key = JSON.stringify([options.iconUrl, size, iconAnchor]);
  let style = iconStyles.get(key);
  if (!style) {
    style = new Style({
      image: new Icon({
        // Relative to the page, as the src of a Leaflet icon <img>.
        src: options.iconUrl,
        // In CSS pixels: the Icon scales the image to them (ol/style/Icon.js
        // calculateScale), as Leaflet sets the <img> width and height.
        width: size?.x,
        height: size?.y,
        // Leaflet Icon._setIconStyles: iconAnchor, else the center of
        // iconSize. A fraction, so that the anchor does not depend on the
        // natural size of the image.
        anchor:
          iconAnchor && size
            ? [iconAnchor.x / size.x, iconAnchor.y / size.y]
            : iconAnchor
              ? [iconAnchor.x, iconAnchor.y]
              : undefined,
        anchorXUnits: iconAnchor && !size ? "pixels" : "fraction",
        anchorYUnits: iconAnchor && !size ? "pixels" : "fraction",
      }),
    });
    iconStyles.set(key, style);
  }
  return style;
}

async function heatmapLayer(
  item: HeatmapMapItem,
  viewProjection: string
): Promise<BaseLayer> {
  const json = await item.json<{
    features: { properties?: Record<string, unknown> | null }[];
  }>();
  const features = json.features.flatMap(({ properties }) => {
    // Leaflet reads [lat, lng] with +value: Number does the same.
    const lat = Number(properties?.[item.latitude]);
    const lng = Number(properties?.[item.longitude]);
    if (!properties || !Number.isFinite(lat) || !Number.isFinite(lng)) {
      return [];
    }
    return [
      new Feature(
        new Point(transform([lng, lat], "EPSG:4326", viewProjection))
      ),
    ];
  });
  const o = item.options ?? {};
  return new Heatmap({
    source: new VectorSource({ features }),
    // Both libraries stamp a disc of half-size radius + blur (simpleheat
    // `this._r = t + i`, ol `vec2(radius + blur) * 2.`), so the same numbers
    // give the same reach. ponytail: the fall-off differs (canvas shadowBlur,
    // a gaussian, against a smoothstep ramp); no exact conversion exists.
    // The defaults are Leaflet's (simpleheat defaultRadius 25, blur `i||15`),
    // as ol's default radius is 8.
    radius: o.radius || 25,
    blur: o.blur || 15,
    // ponytail: ol spaces the colors evenly; the Leaflet stop positions are
    // lost. Without a gradient both use blue, cyan, lime, yellow, red.
    gradient: o.gradient
      ? Object.entries(o.gradient)
          .sort(([a], [b]) => Number(a) - Number(b))
          .map(([, color]) => color)
      : undefined,
    // Leaflet gives each point an intensity of 5, clipped to max (default 1),
    // and draws it with alpha intensity / max. ponytail: the zoom fade of
    // leaflet.heat (maxZoom) and minOpacity have no ol option.
    weight: Math.min(5 / (o.max || 1), 1),
  });
}

async function geoTiffLayer(item: MapItem): Promise<BaseLayer> {
  registerProjections();
  const color = item.color;
  // ol only knows the statistics written in the file (else the range of the
  // data type), so the band minimum and maximum come from georaster, as in
  // MapItem.getLayer.
  const [georaster, { default: GeoTIFF }, { default: WebGLTileLayer }] =
    await Promise.all([
      item.geoRaster(),
      // Large (geotiff decoders, WebGL tiles): loaded at first use.
      import("ol/source/GeoTIFF"),
      import("ol/layer/WebGLTile"),
    ]);
  const min = georaster.mins[0];
  const max = georaster.maxs[0];
  const nodata = color && min === 0 ? 0 : georaster.noDataValue;
  return new WebGLTileLayer({
    source: new GeoTIFF({
      sources: [
        {
          ...(item instanceof UrlMapItem
            ? { url: item.url }
            : item instanceof FileMapItem
              ? { blob: item.file }
              : {}),
          bands: [1],
          min,
          max,
          nodata: nodata ?? undefined,
        },
      ],
      projection: `EPSG:${georaster.projection}`,
    }),
    // Values are normalized from min to max, so 0 to 1 here. Without a color,
    // ol draws the band in gray, as georaster-layer-for-leaflet does.
    style: color
      ? {
          color: [
            "interpolate",
            ["linear"],
            ["band", 1],
            0,
            color.lighten5,
            1,
            color.darken4,
          ],
        }
      : undefined,
  });
}
