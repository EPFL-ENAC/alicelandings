<template>
  <div ref="mapEl" class="spike-map" />
  <pre ref="out" class="spike-out">running…</pre>
</template>

<script setup lang="ts">
import {
  centerLatLng,
  routeUrls,
  runBench,
  startResolution,
} from "@/spike/bench";
import { EPSG_2056 } from "@/utils/leaflet";
import type { FeatureCollection } from "geojson";
import { Map } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import proj4 from "proj4";
import { onBeforeUnmount, onMounted, ref } from "vue";

const mapEl = ref<HTMLDivElement>();
const out = ref<HTMLPreElement>();
let map: Map | undefined;

const toWgs84 = proj4(EPSG_2056, "WGS84");
type Coords = number[] | Coords[];
const convert = (c: Coords): Coords =>
  typeof c[0] === "number"
    ? toWgs84.forward(c as number[])
    : (c as Coords[]).map(convert);

// MapLibre uses 512 px tiles: one pixel at zoom z is
// earthCircumference * cos(lat) / (512 * 2^z) meters.
const [lat, lng] = centerLatLng;
const startZoom = Math.log2(
  (40075016.686 * Math.cos((lat * Math.PI) / 180)) / (512 * startResolution)
);

onMounted(async () => {
  const m = new Map({
    container: mapEl.value as HTMLDivElement,
    style: {
      version: 8,
      sources: {},
      layers: [
        { id: "bg", type: "background", paint: { "background-color": "#fff" } },
      ],
    },
    center: [lng, lat],
    zoom: startZoom,
  });
  map = m;
  await m.once("load");

  const t0 = performance.now();
  const collections = await Promise.all(
    routeUrls.map(async (url) => {
      const fc = (await (await fetch(url)).json()) as FeatureCollection & {
        crs?: unknown;
      };
      delete fc.crs;
      for (const f of fc.features) {
        if (f.geometry && "coordinates" in f.geometry) {
          (f.geometry as { coordinates: Coords }).coordinates = convert(
            f.geometry.coordinates as Coords
          );
        }
      }
      return fc;
    })
  );
  let shapes = 0;
  collections.forEach((fc, i) => {
    shapes += fc.features.length;
    m.addSource(`route${i}`, { type: "geojson", data: fc });
    m.addLayer({
      id: `route${i}`,
      type: "line",
      source: `route${i}`,
      paint: { "line-color": "#c00", "line-width": 2 },
    });
  });
  await m.once("idle");
  const loadMs = performance.now() - t0;

  const result = await runBench(
    "maplibre",
    {
      pan: (dx, dy) => m.panBy([dx, dy], { animate: false }),
      zoom: (delta) => m.setZoom(m.getZoom() + delta),
    },
    shapes,
    loadMs
  );
  if (out.value) out.value.textContent = JSON.stringify(result, null, 2);
});

onBeforeUnmount(() => map?.remove());
</script>

<style scoped>
.spike-map {
  width: 100%;
  height: 100vh;
}
.spike-out {
  position: fixed;
  right: 8px;
  bottom: 8px;
  z-index: 10;
  max-width: 320px;
  margin: 0;
  padding: 6px;
  font-size: 11px;
  background: rgb(255 255 255 / 90%);
  border: 1px solid #999;
}
</style>
