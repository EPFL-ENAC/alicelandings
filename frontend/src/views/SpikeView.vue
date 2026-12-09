<script setup lang="ts">
// Issue #79 baseline: Leaflet 1.9 with the SVG or the canvas renderer.
import {
  centerLatLng,
  routeUrls,
  runBench,
  startResolution,
} from "@/spike/bench";
import { swisstopoCrs } from "@/utils/leaflet";
import { FeatureCollection } from "geojson";
import L from "leaflet";
import "proj4leaflet";
import { Proj4GeoJSONFeature } from "proj4leaflet";
import { onBeforeUnmount, onMounted, ref } from "vue";
import { useRoute } from "vue-router";

const mapEl = ref<HTMLDivElement>();
const resultEl = ref<HTMLPreElement>();
const renderer = useRoute().query.renderer === "canvas" ? "canvas" : "svg";
let map: L.Map | undefined;

onMounted(async () => {
  // proj4leaflet: scale = 1 / resolution, zoom = index in the resolutions.
  const zoom = swisstopoCrs.zoom(1 / startResolution);
  map = L.map(mapEl.value!, {
    crs: swisstopoCrs,
    center: centerLatLng,
    zoom,
    preferCanvas: renderer === "canvas",
    zoomAnimation: false,
    fadeAnimation: false,
    markerZoomAnimation: false,
  });
  const m = map;

  const start = performance.now();
  const collections = await Promise.all(
    routeUrls.map(async (url) => {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`${url}: ${response.status}`);
      return (await response.json()) as FeatureCollection;
    })
  );
  let shapes = 0;
  collections.forEach((json) => {
    shapes += json.features.length;
    // The files carry a `crs` member: proj4leaflet projects from EPSG:2056.
    L.Proj.geoJson(json as unknown as Proj4GeoJSONFeature, {
      style: { color: "#c00", weight: 2 },
    }).addTo(m);
  });
  const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
  await frame();
  await frame();
  const loadMs = performance.now() - start;

  const result = await runBench(
    "leaflet-1.9-" + renderer,
    {
      pan: (dx, dy) => m.panBy([dx, dy], { animate: false }),
      zoom: (delta) => m.setZoom(m.getZoom() + delta, { animate: false }),
    },
    shapes,
    loadMs
  );
  if (resultEl.value) {
    resultEl.value.textContent = JSON.stringify(result, null, 2);
  }
});

onBeforeUnmount(() => map?.remove());
</script>

<template>
  <div ref="mapEl" class="spike-map" />
  <pre ref="resultEl" class="spike-result" />
</template>

<style scoped>
.spike-map {
  height: 100vh;
  width: 100%;
}
.spike-result {
  position: fixed;
  right: 8px;
  bottom: 8px;
  z-index: 1000;
  margin: 0;
  padding: 4px 8px;
  max-width: 320px;
  font-size: 11px;
  background: rgba(255, 255, 255, 0.9);
}
</style>
