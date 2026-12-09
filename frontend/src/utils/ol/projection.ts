import { get as getProjection } from "ol/proj";
import { register } from "ol/proj/proj4";
import TileGrid from "ol/tilegrid/TileGrid";
import proj4 from "proj4";

// ponytail: copied from utils/leaflet.ts, which the last migration ticket deletes
const EPSG_2056 =
  "+proj=somerc +lat_0=46.95240555555556 +lon_0=7.439583333333333 +k_0=1 +x_0=2600000 +y_0=1200000 +ellps=bessel +towgs84=674.374,15.056,405.346,0,0,0,0 +units=m +no_defs";
// ponytail: copied from utils/leaflet.ts, which the last migration ticket deletes
const EPSG_21781 =
  "+proj=somerc +lat_0=46.95240555555556 +lon_0=7.439583333333333 +k_0=1 +x_0=600000 +y_0=200000 +ellps=bessel +towgs84=674.4,15.1,405.3,0,0,0,0 +units=m +no_defs";

/** Define the Swiss projections in proj4 and give them to OpenLayers. Safe to call twice. */
export function registerProjections(): void {
  proj4.defs("EPSG:2056", EPSG_2056);
  proj4.defs("urn:ogc:def:crs:EPSG::2056", EPSG_2056);
  proj4.defs("EPSG:21781", EPSG_21781);
  // EPSG:4326 in proj4 is already longitude first, like CRS84.
  proj4.defs("OGC:CRS84", proj4.defs("EPSG:4326"));
  proj4.defs("urn:ogc:def:crs:OGC:1.3:CRS84", proj4.defs("EPSG:4326"));
  register(proj4);
}

// Same values as swisstopoCrs in utils/leaflet.ts.
// https://api3.geo.admin.ch/services/sdiservices.html#wmts
export const swissResolutions = [
  4000, 3750, 3500, 3250, 3000, 2750, 2500, 2250, 2000, 1750, 1500, 1250, 1000,
  750, 650, 500, 250, 100, 50, 20, 10, 5, 2.5, 2, 1.5, 1, 0.5, 0.25, 0.1,
];
// TopLeftCorner
export const swissOrigin = [2420000, 1350000];

// The crs names already warned about.
const unknownCrs = new Set<string>();

/**
 * The projection of the coordinates of a GeoJSON object, from its `crs`
 * member: a name (`{ type: "name", properties: { name } }`) or the old form
 * `{ type: "EPSG", properties: { code } }`. WGS84 when there is none, or when
 * the EPSG code is not known (with a warning).
 */
export function dataProjectionOf(geojson: unknown): string {
  const crs = (
    geojson as {
      crs?: { type?: unknown; properties?: { name?: unknown; code?: unknown } };
    } | null
  )?.crs;
  const code = crs?.properties?.code;
  const name =
    crs?.type === "EPSG" && code !== undefined
      ? `EPSG:${code}`
      : crs?.properties?.name;
  if (typeof name !== "string") return "EPSG:4326";
  if (name.includes("2056")) return "EPSG:2056";
  if (name.includes("21781")) return "EPSG:21781";
  if (name.includes("3857") || name.includes("900913")) return "EPSG:3857";
  // The EPSG code is the last number: "EPSG:4326",
  // "urn:ogc:def:crs:EPSG::4326", ".../def/crs/EPSG/0/4326".
  const epsg = name.includes("EPSG") ? /(\d+)\D*$/.exec(name)?.[1] : undefined;
  if (epsg && getProjection(`EPSG:${epsg}`)) return `EPSG:${epsg}`;
  if (epsg && !unknownCrs.has(name)) {
    unknownCrs.add(name);
    console.warn(`Unknown crs ${name}: read as WGS84`);
  }
  return "EPSG:4326";
}

interface PointLike {
  x: number;
  y: number;
}

/**
 * The tile grid of a Leaflet `L.Proj.CRS` object, read structurally so that
 * Leaflet is not loaded. `bounds` is optional (swisstopoCrs has none).
 */
export function tileGridOf(crs: unknown): TileGrid | undefined {
  const options = (
    crs as {
      options?: {
        origin?: number[];
        resolutions?: number[];
        bounds?: { min?: PointLike; max?: PointLike };
      };
    } | null
  )?.options;
  if (!options?.origin || !options.resolutions) return undefined;
  const { min, max } = options.bounds ?? {};
  return new TileGrid({
    origin: options.origin,
    resolutions: options.resolutions,
    extent: min && max ? [min.x, min.y, max.x, max.y] : undefined,
  });
}
