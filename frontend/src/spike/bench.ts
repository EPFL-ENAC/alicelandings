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
/** The 15 interview route files. Coordinates are in EPSG:2056. */
export const routeUrls = Array.from(
  { length: 15 },
  (_, i) =>
    `${dataUrl}/interview/parcours/int_${String(i + 1).padStart(2, "0")}_parcours.geojson`
);
/** Start view of the benchmark: Vernier, in WGS84 and in EPSG:2056. */
export const centerLatLng: [number, number] = [46.2107, 6.0946];
export const centerLv95: [number, number] = [2496200, 1118600];
/** Meters for each pixel at the start view. */
export const startResolution = 2.5;
