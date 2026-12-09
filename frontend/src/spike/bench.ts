import type { FeatureCollection, Position } from "geojson";
import proj4 from "proj4";

// Shared benchmark for the map library trials of issue #79.
// Each trial gives the same three functions, so the numbers are comparable.
// ponytail: frame intervals on the main thread only. Use a browser trace if a
// library does its work on the graphics card and these numbers look too good.

export interface BenchMap {
  /** Move the view by this number of screen pixels, with no animation. */
  pan(dx: number, dy: number): void;
  /** Change the zoom by this number of levels, with no animation. */
  zoom(delta: number): void;
}

export interface BenchResult {
  library: string;
  shapes: number;
  loadMs: number;
  pan: { p50: number; p95: number; max: number };
  zoom: { p50: number; p95: number; max: number };
}

const frame = () =>
  new Promise<number>((resolve) => requestAnimationFrame(resolve));

function stats(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const at = (q: number) =>
    Math.round(
      sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]
    );
  return { p50: at(0.5), p95: at(0.95), max: at(1) };
}

async function measure(steps: number, step: (i: number) => void) {
  const intervals: number[] = [];
  let last = await frame();
  for (let i = 0; i < steps; i++) {
    step(i);
    const now = await frame();
    intervals.push(now - last);
    last = now;
  }
  return stats(intervals);
}

/**
 * Call this when all the layers are on the map and drawn.
 * `loadMs` is the time from the start of the first fetch to that moment.
 */
export async function runBench(
  library: string,
  map: BenchMap,
  shapes: number,
  loadMs: number
): Promise<BenchResult> {
  // 60 pan steps of 20 px: right, down, left, up.
  const directions = [
    [20, 0],
    [0, 20],
    [-20, 0],
    [0, -20],
  ];
  const pan = await measure(60, (i) => {
    const [dx, dy] = directions[Math.floor(i / 15)];
    map.pan(dx, dy);
  });
  // 8 zoom steps: 2 in, 4 out, 2 in.
  const deltas = [1, 1, -1, -1, -1, -1, 1, 1];
  const zoom = await measure(8, (i) => map.zoom(deltas[i]));
  const result = { library, shapes, loadMs: Math.round(loadMs), pan, zoom };
  (window as unknown as { __bench: BenchResult }).__bench = result;
  return result;
}

export const dataUrl = import.meta.env.VITE_DATA_URL as string;
/** The 15 interview route files. 9 are in EPSG:2056 and 6 are in CRS84. */
export const routeUrls = Array.from(
  { length: 15 },
  (_, i) =>
    `${dataUrl}/interview/parcours/int_${String(i + 1).padStart(2, "0")}_parcours.geojson`
);

// ponytail: copy of EPSG_2056 in utils/leaflet.ts, so that a trial does not
// load Leaflet 1 through that module.
const LV95 =
  "+proj=somerc +lat_0=46.95240555555556 +lon_0=7.439583333333333 +k_0=1 +x_0=2600000 +y_0=1200000 +ellps=bessel +towgs84=674.374,15.056,405.346,0,0,0,0 +units=m +no_defs";

type Coordinates = Position | Coordinates[];

function convert(
  coordinates: Coordinates,
  forward: (p: number[]) => number[]
): Coordinates {
  return typeof coordinates[0] === "number"
    ? forward((coordinates as Position).slice(0, 2))
    : (coordinates as Coordinates[]).map((c) => convert(c, forward));
}

/**
 * Fetch the 15 route files and give all of them in one coordinate system,
 * with no `crs` member. `shapes` is the number of features.
 */
export async function loadRoutes(
  target: "EPSG:2056" | "WGS84"
): Promise<{ collections: FeatureCollection[]; shapes: number }> {
  const collections: FeatureCollection[] = await Promise.all(
    routeUrls.map(async (url) => {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`${response.status} ${url}`);
      }
      const collection = await response.json();
      const source = /2056/.test(collection.crs?.properties?.name ?? "")
        ? "EPSG:2056"
        : "WGS84";
      delete collection.crs;
      if (source !== target) {
        const forward =
          target === "WGS84"
            ? (p: number[]) => proj4(LV95, "WGS84", p)
            : (p: number[]) => proj4("WGS84", LV95, p);
        for (const feature of collection.features) {
          feature.geometry.coordinates = convert(
            feature.geometry.coordinates,
            forward
          );
        }
      }
      return collection as FeatureCollection;
    })
  );
  // `?repeat=N` draws the data N times, for a heavier load.
  const repeat =
    Number(new URLSearchParams(location.search).get("repeat")) || 1;
  const all = Array.from({ length: repeat }, () => collections).flat();
  return {
    collections: all,
    shapes: all.reduce((n, c) => n + c.features.length, 0),
  };
}

/** Start view of the benchmark: Vernier, in WGS84 and in EPSG:2056. */
export const centerLatLng: [number, number] = [46.2107, 6.0946];
export const centerLv95: [number, number] = [2496200, 1118600];
/** Meters for each pixel at the start view. */
export const startResolution = 2.5;
