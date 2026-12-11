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
  IconOptions,
  MapItem,
  TileMapItem,
  UrlMapItem,
  WmsMapItem,
} from "@/utils/webMap";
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

// The look of a Leaflet path with default options (L.Path): a file with no
// style file draws as on the former Leaflet map.
const pathDefault = [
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
const pathDefaultStyle = () => pathDefault;

/**
 * Layer property: the Leaflet pane level of the layer. OpenLayers draws layer
 * by layer, Leaflet pane by pane, whatever the layer order.
 */
export const LEVEL = "ol:level";
/** Leaflet tile pane: tiles, WMS, GeoTIFF (georaster is a GridLayer). */
export const TILE_LEVEL = 0;
/** Leaflet overlay pane: SVG lines, areas, circle markers; leaflet.heat. */
export const OVERLAY_LEVEL = 1;
/** Leaflet marker and tooltip panes: icons and SLD labels. */
export const MARKER_LEVEL = 2;

let webGL: boolean | undefined;
/**
 * The heat map and the GeoTIFF layer draw with WebGL. In a browser with no
 * WebGL, ol throws at each frame and the whole map stops, so these layers are
 * left out there.
 */
function hasWebGL(): boolean {
  if (webGL === undefined) {
    const canvas = document.createElement("canvas");
    webGL = !!(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
    if (!webGL) {
      console.warn("No WebGL: heat map and GeoTIFF layers are not drawn.");
    }
  }
  return webGL;
}

/**
 * The OpenLayers layers of a map item, drawn as the former Leaflet map drew them.
 * Each layer has its `LEVEL`. Popups: `popupHtmlOf` and `popupAnchorOf` give
 * them for each feature; the map shows them.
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
        // Leaflet's defaults, so the server gets the same request as
        // from the former Leaflet map. Other Leaflet WMS options (extra params, uppercase) are not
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
    if (!hasWebGL()) return [];
    return [[OVERLAY_LEVEL, await heatmapLayer(item, viewProjection)]];
  }
  switch (item.mimeType) {
    case "image/tiff":
      if (!hasWebGL()) return [];
      return [[TILE_LEVEL, await geoTiffLayer(item)]];
    case "application/zip":
    case "application/x-zip-compressed":
      // shpjs gives WGS84 GeoJSON with no crs member: one FeatureCollection,
      // or an array of them when the zip holds more than one shapefile.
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

/**
 * The geometry name of the features read from files. A file property named
 * "geometry" (the OpenLayers default) would replace the geometry; a random
 * name cannot be written in a file on purpose.
 */
const GEOMETRY_NAME = `ol:geometry:${Math.random().toString(36).slice(2)}`;

async function vectorLayer(
  item: MapItem,
  json: unknown,
  viewProjection: string
): Promise<[number, BaseLayer][]> {
  const reader = new GeoJSON({ geometryName: GEOMETRY_NAME });
  // As L.GeoJSON: an array of GeoJSON objects (shpjs) draws all of them.
  const features = (Array.isArray(json) ? json : [json]).flatMap(
    (collection: unknown) =>
      // An explicit dataProjection wins over the crs member of the file.
      reader.readFeatures(collection, {
        dataProjection: dataProjectionOf(collection),
        featureProjection: viewProjection,
      })
  );
  const popup = item.popup;
  const getIconOptions = item.getIconOptions;
  const format = new GeoJSON();
  for (const feature of features) {
    const type = feature.getGeometry()?.getType();
    const extras: FeatureExtras = {};
    // As pointToLayer in the former Leaflet map: the icon wins over the SLD
    // point style. A feature style wins over the layer style in OpenLayers.
    if (getIconOptions && (type === "Point" || type === "MultiPoint")) {
      const options = getIconOptions(
        format.writeFeatureObject(feature, {
          featureProjection: viewProjection,
        })
      );
      // Not feature.setStyle: a feature style wins over the layer style, so
      // it would draw in both layers below.
      extras.iconStyle = iconStyle(options);
      // Leaflet Marker._getPopupAnchor: the popupAnchor of the icon.
      extras.popupAnchor = options.popupAnchor ?? [0, 0];
    }
    const properties = { ...feature.getProperties() };
    delete properties[feature.getGeometryName()];
    extras.popupHtml = popupHtml(popup, properties);
    featureExtras.set(feature, extras);
  }
  const source = new VectorSource({ features });
  // As in the former Leaflet map: the item options (e.g. fillOpacity 0.66)
  // win over the SLD point options.
  const sld = getOlStyle(await item.style(), item.option?.pathOptions);
  // Without SLD, a shape gets the default look of a Leaflet path.
  const style: OlStyleFunction | undefined =
    sld || getIconOptions
      ? (feature, resolution) =>
          (feature instanceof Feature
            ? featureExtras.get(feature)?.iconStyle
            : undefined) ?? (sld ?? pathDefaultStyle)(feature, resolution)
      : undefined;
  if (!style) {
    return [[OVERLAY_LEVEL, new VectorLayer({ source, style: pathDefault })]];
  }
  // One source, two layers: shapes in the overlay pane, icons and labels in
  // the marker pane. Both layers hit the same features, so popups still work.
  return [
    [OVERLAY_LEVEL, new VectorLayer({ source, style: stylePart(style, 0) })],
    [MARKER_LEVEL, new VectorLayer({ source, style: stylePart(style, 1) })],
  ];
}

/**
 * What the map needs for each feature of a file. Not in the feature
 * properties: a data file can hold a property of any name.
 */
interface FeatureExtras {
  /** The popup HTML, escaped and ready for `innerHTML`. */
  popupHtml?: string;
  /** Leaflet `popupAnchor` of the icon, in CSS pixels. */
  popupAnchor?: [number, number];
  /** The icon style of `getIconOptions`. */
  iconStyle?: Style;
}
const featureExtras = new WeakMap<Feature, FeatureExtras>();

/** The popup HTML of a feature, escaped and ready for `innerHTML`. */
export function popupHtmlOf(feature: FeatureLike): string | undefined {
  return feature instanceof Feature
    ? featureExtras.get(feature)?.popupHtml
    : undefined;
}

/** Leaflet `popupAnchor` of the icon of a feature, in CSS pixels. */
export function popupAnchorOf(
  feature: FeatureLike
): [number, number] | undefined {
  return feature instanceof Feature
    ? featureExtras.get(feature)?.popupAnchor
    : undefined;
}

const HTML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

/** The value as text that is safe in HTML. Null and undefined give "". */
function escapeHtml(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);
}

/**
 * The popup HTML of the feature properties (without geometry), as
 * the former Leaflet map made it. Undefined without popup or text.
 */
export function popupHtml(
  popup: MapItem["popup"],
  properties: ReturnType<Feature["getProperties"]>
): string | undefined {
  if (!popup) {
    return undefined;
  }
  // Feature properties come from data files: escape them, so that only
  // the markup written by a popup function reaches the DOM.
  const escaped: Record<string, string> = Object.fromEntries(
    Object.entries(properties).map(([key, value]) => [key, escapeHtml(value)])
  );
  const text: string | undefined =
    typeof popup === "string" ? escaped[popup] : popup(escaped);
  return text ? text.replaceAll("\n", "<br>") : undefined;
}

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

// One Style for each icon: many features share a few icons.
const iconStyles = new Map<string, Style>();

function iconStyle(options: IconOptions): Style {
  const size = options.iconSize && {
    x: options.iconSize[0],
    y: options.iconSize[1],
  };
  const iconAnchor = options.iconAnchor && {
    x: options.iconAnchor[0],
    y: options.iconAnchor[1],
  };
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
    // give the same reach. The fall-off differs (canvas shadowBlur,
    // a gaussian, against a smoothstep ramp); no exact conversion exists.
    // The defaults are Leaflet's (simpleheat defaultRadius 25, blur `i||15`),
    // as ol's default radius is 8.
    radius: o.radius || 25,
    blur: o.blur || 15,
    // Ol spaces the colors evenly; the stop positions of a custom
    // Leaflet gradient are lost.
    gradient: o.gradient
      ? Object.entries(o.gradient)
          .sort(([a], [b]) => Number(a) - Number(b))
          .map(([, color]) => color)
      : heatDefaultGradient,
    // The "weight" property of each feature: setHeatmapZoom sets it.
    properties: { [HEAT_MAX]: o.max ?? 1, [HEAT_MAX_ZOOM]: o.maxZoom },
  });
}

// The leaflet.heat default gradient {0.4 blue, 0.6 cyan, 0.7 lime, 0.8 yellow,
// 1 red} (simpleheat: blue below 0.4) as 11 even stops, 0 to 1 by 0.1.
const heatDefaultGradient = [
  ...Array<string>(5).fill("blue"),
  "#0080ff",
  "cyan",
  "lime",
  "yellow",
  "#ff8000",
  "red",
];

/** Layer property: the leaflet.heat `max` option. */
const HEAT_MAX = "ol:heatMax";
/** Layer property: the leaflet.heat `maxZoom` option. */
const HEAT_MAX_ZOOM = "ol:heatMaxZoom";

/**
 * Give each point of a heat map the weight of leaflet.heat `_redraw` at this
 * view zoom: intensity (5, as the former Leaflet map gave each point) * v / max, with
 * v = 1 / 2^clamp(maxZoom - zoom, 0, 12) and maxZoom the option, else the
 * map's. All three are absolute zoom levels, as in Leaflet (the Swiss view
 * zoom counts from the map minZoom: add it). Call it when the layer is added
 * and when the zoom changes. No-op for
 * other layers. Leaflet.heat sums the points of a grid cell (radius
 * / 2) and clips the sum to max; ol adds the point alphas, no clip.
 */
export function setHeatmapZoom(
  layer: BaseLayer,
  zoom: number,
  mapMaxZoom: number
): void {
  if (!(layer instanceof Heatmap)) {
    return;
  }
  const maxZoom: number = layer.get(HEAT_MAX_ZOOM) ?? mapMaxZoom;
  const v = 1 / 2 ** Math.max(0, Math.min(maxZoom - zoom, 12));
  const weight = Math.min((5 * v) / layer.get(HEAT_MAX), 1);
  for (const feature of layer.getSource()?.getFeatures() ?? []) {
    if (feature instanceof Feature) {
      feature.set("weight", weight);
    }
  }
}

/**
 * Band 1 statistics, no-data value and EPSG code of a GeoTIFF, computed as
 * georaster did. This reads the whole first image once to get the
 * statistics, as georaster did; read the statistics written in the file
 * (GDAL_METADATA) if a large file loads too slowly.
 */
async function geoTiffInfo(
  item: MapItem
): Promise<{ min: number; max: number; nodata: number | null; epsg: number }> {
  const { fromArrayBuffer, fromBlob, fromUrl } = await import("geotiff");
  const tiff =
    item instanceof UrlMapItem
      ? await fromUrl(item.url)
      : item instanceof FileMapItem
        ? await fromBlob(item.file)
        : await fromArrayBuffer(await item.arrayBuffer());
  const image = await tiff.getImage();
  const nodata = image.getGDALNoData();
  const [band] = await image.readRasters({ samples: [0], interleave: false });
  let min = NaN;
  let max = NaN;
  for (let i = 0; i < band.length; i++) {
    const value = Number(band[i]);
    if (value !== nodata && !isNaN(value)) {
      // As georaster parseData: `else if`, so a value that sets a new minimum
      // is never a maximum. Kept as is: the color scale must not change.
      if (isNaN(min) || value < min) min = value;
      else if (isNaN(max) || value > max) max = value;
    }
  }
  const keys = image.getGeoKeys();
  const epsg = keys?.ProjectedCSTypeGeoKey || keys?.GeographicTypeGeoKey;
  return { min, max, nodata, epsg };
}

async function geoTiffLayer(item: MapItem): Promise<BaseLayer> {
  registerProjections();
  const color = item.color;
  // ol only knows the statistics written in the file (else the range of the
  // data type), so the band minimum and maximum are computed here, as the
  // former Leaflet map did.
  const [info, { default: GeoTIFF }, { default: WebGLTileLayer }] =
    await Promise.all([
      geoTiffInfo(item),
      // Large (geotiff decoders, WebGL tiles): loaded at first use.
      import("ol/source/GeoTIFF"),
      import("ol/layer/WebGLTile"),
    ]);
  const { min, max } = info;
  const nodata = color && min === 0 ? 0 : info.nodata;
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
          min: isNaN(min) ? undefined : min,
          max: isNaN(max) ? undefined : max,
          nodata: nodata ?? undefined,
        },
      ],
      projection: `EPSG:${info.epsg}`,
    }),
    // Values are normalized from min to max, so 0 to 1 here. Without a color,
    // ol draws the band in gray, as the former Leaflet map did.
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
