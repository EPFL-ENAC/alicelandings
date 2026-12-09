<script setup lang="ts">
// Spike for issue #79: OpenLayers trial. Draws the 15 routes and runs the shared benchmark.
import {
  centerLv95,
  dataUrl,
  routeUrls,
  runBench,
  startResolution,
} from "@/spike/bench";
import { EPSG_2056 } from "@/utils/leaflet";
import OlMap from "ol/Map";
import View from "ol/View";
import GeoJSON from "ol/format/GeoJSON";
import TileLayer from "ol/layer/Tile";
import VectorLayer from "ol/layer/Vector";
import "ol/ol.css";
import { register } from "ol/proj/proj4";
import VectorSource from "ol/source/Vector";
import XYZ from "ol/source/XYZ";
import TileGrid from "ol/tilegrid/TileGrid";
import proj4 from "proj4";
import { onBeforeUnmount, onMounted, ref } from "vue";

proj4.defs("EPSG:2056", EPSG_2056);
register(proj4);

// Copy of swisstopoCrs resolutions in utils/leaflet.ts (the L.Proj.CRS type does not expose them).
const resolutions = [
  4000, 3750, 3500, 3250, 3000, 2750, 2500, 2250, 2000, 1750, 1500, 1250, 1000,
  750, 650, 500, 250, 100, 50, 20, 10, 5, 2.5, 2, 1.5, 1, 0.5, 0.25, 0.1,
];

const mapEl = ref<HTMLDivElement>();
const resultEl = ref<HTMLPreElement>();
let map: OlMap | undefined;

onMounted(async () => {
  const view = new View({
    projection: "EPSG:2056",
    resolutions,
    center: centerLv95,
    resolution: startResolution,
  });
  // Our own tile pyramid, same grid as plhebiciteData.ts (int_01).
  // Only with ?tiles, so the default benchmark draws the routes alone like the other trials.
  const origin = [2493710.47854159307, 1121568.0334584068];
  const horizons = new TileLayer({
    source: new XYZ({
      url: `${dataUrl}/interview/horizons/int_01_horizons/{z}/{x}/{y}.png`,
      projection: "EPSG:2056",
      tileGrid: new TileGrid({
        origin,
        extent: [
          origin[0],
          1115574.03345840354,
          2499704.47854159633,
          origin[1],
        ],
        resolutions: [
          27.0666760742400001, 13.5333380371200001, 6.76666901856000003,
          3.38333450928000001, 1.69166725464000001, 0.845833627320000003,
          0.422916813660000002,
        ],
      }),
    }),
  });
  map = new OlMap({
    target: mapEl.value,
    view,
    layers: location.search.includes("tiles") ? [horizons] : [],
  });

  const start = performance.now();
  const format = new GeoJSON();
  const sources = await Promise.all(
    routeUrls.map(async (url) => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${url}: ${res.status}`);
      return new VectorSource({
        features: format.readFeatures(await res.json()),
      });
    })
  );
  let shapes = 0;
  for (const source of sources) {
    shapes += source.getFeatures().length;
    map.addLayer(
      new VectorLayer({
        source,
        style: { "stroke-color": "#c00", "stroke-width": 2 },
      })
    );
  }
  const m = map;
  await new Promise((resolve) => m.once("rendercomplete", resolve));
  const loadMs = performance.now() - start;

  const result = await runBench(
    "openlayers",
    {
      pan(dx, dy) {
        const [x, y] = view.getCenter() ?? centerLv95;
        const r = view.getResolution() ?? startResolution;
        view.setCenter([x + dx * r, y - dy * r]); // screen y goes down, map y goes up
        m.renderSync();
      },
      zoom(delta) {
        view.setZoom((view.getZoom() ?? 0) + delta);
        m.renderSync();
      },
    },
    shapes,
    loadMs
  );
  if (resultEl.value)
    resultEl.value.textContent = JSON.stringify(result, null, 2);
});

onBeforeUnmount(() => map?.setTarget(undefined));
</script>

<template>
  <div ref="mapEl" class="spike-map" />
  <pre ref="resultEl" class="spike-result">running…</pre>
</template>

<style scoped>
.spike-map {
  position: fixed;
  inset: 0;
}
.spike-result {
  position: fixed;
  right: 8px;
  bottom: 8px;
  z-index: 10;
  margin: 0;
  padding: 6px;
  max-height: 50vh;
  overflow: auto;
  font-size: 11px;
  background: rgba(255, 255, 255, 0.9);
}
</style>
