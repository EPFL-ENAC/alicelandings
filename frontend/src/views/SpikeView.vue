<template>
  <div ref="mapEl" class="spike-map"></div>
  <pre ref="outEl" class="spike-out">running…</pre>
</template>

<script setup lang="ts">
import {
  Bounds,
  Canvas,
  GeoJSON,
  LatLng,
  LeafletMap,
  Point,
  ProjectedCRS,
  SVG,
  Transformation,
} from "leaflet2";
import "leaflet2/dist/leaflet.css";
import proj4 from "proj4";
import { onMounted, ref } from "vue";

import {
  centerLatLng,
  routeUrls,
  runBench,
  startResolution,
} from "@/spike/bench";

// ponytail: copy of EPSG_2056 in utils/leaflet.ts. Importing that file would
// load Leaflet 1 and proj4leaflet into this page.
const EPSG_2056 =
  "+proj=somerc +lat_0=46.95240555555556 +lon_0=7.439583333333333 +k_0=1 +x_0=2600000 +y_0=1200000 +ellps=bessel +towgs84=674.374,15.056,405.346,0,0,0,0 +units=m +no_defs";

const mapEl = ref<HTMLDivElement>();
const outEl = ref<HTMLPreElement>();

const lv95 = proj4(EPSG_2056);
const resolutions = [
  4000, 3750, 3500, 3250, 3000, 2750, 2500, 2250, 2000, 1750, 1500, 1250, 1000,
  750, 650, 500, 250, 100, 50, 20, 10, 5, 2.5, 2, 1.5, 1, 0.5, 0.25, 0.1,
];

// Same grid as swisstopoCrs (resolutions and top-left origin [2420000, 1350000]),
// built on Leaflet 2's ProjectedCRS without proj4leaflet.
class Swiss2056 extends ProjectedCRS {
  static code = "EPSG:2056";
  static resolutions = resolutions;
  static transformation = new Transformation(1, -2420000, -1, 1350000);
  static projection = {
    bounds: new Bounds([2420000, 1030000], [2900000, 1350000]),
    project({ lat, lng }: LatLng) {
      const [x, y] = lv95.forward([lng, lat]);
      return new Point(x, y);
    },
    unproject({ x, y }: Point) {
      const [lng, lat] = lv95.inverse([x, y]);
      return new LatLng(lat, lng);
    },
  };
}

onMounted(async () => {
  const renderer =
    new URLSearchParams(location.search).get("renderer") === "canvas"
      ? "canvas"
      : "svg";
  // 2.0 removed `preferCanvas`: the renderer is passed as an instance.
  const map = new LeafletMap(mapEl.value!, {
    crs: Swiss2056,
    renderer: renderer === "canvas" ? new Canvas() : new SVG(),
    center: centerLatLng,
    zoom: resolutions.indexOf(startResolution),
    zoomAnimation: false,
    fadeAnimation: false,
    markerZoomAnimation: false,
    inertia: false,
  });

  const start = performance.now();
  const jsons = await Promise.all(
    routeUrls.map((url) => fetch(url).then((r) => r.json()))
  );
  let shapes = 0;
  for (const json of jsons) {
    const layer = new GeoJSON(json, {
      style: { color: "#c00", weight: 2 },
      coordsToLatLng: ([x, y]: number[]) => {
        const [lng, lat] = lv95.inverse([x, y]);
        return new LatLng(lat, lng);
      },
    });
    shapes += layer.getLayers().length;
    layer.addTo(map);
  }
  await new Promise(requestAnimationFrame);
  await new Promise(requestAnimationFrame);
  const loadMs = performance.now() - start;

  const result = await runBench(
    "leaflet-2-" + renderer,
    {
      pan: (dx, dy) => map.panBy([dx, dy], { animate: false }),
      zoom: (delta) => map.setZoom(map.getZoom() + delta, { animate: false }),
    },
    shapes,
    loadMs
  );
  outEl.value!.textContent = JSON.stringify(result, null, 2);
});
</script>

<style scoped>
.spike-map {
  height: 100vh;
  width: 100%;
}
.spike-out {
  position: fixed;
  right: 8px;
  bottom: 8px;
  z-index: 1000;
  max-width: 320px;
  padding: 6px;
  font-size: 11px;
  background: rgba(255, 255, 255, 0.9);
}
</style>
