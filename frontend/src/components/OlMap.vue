<script setup lang="ts">
import { toOlLayer } from "@/utils/ol/layers";
import { registerProjections, swissResolutions } from "@/utils/ol/projection";
import { BaseLayer, MapGroupItem, TileMapItem } from "@/utils/webMap";
import { CRS } from "leaflet";
import OlMap from "ol/Map";
import View from "ol/View";
import { defaults as defaultControls, ScaleLine } from "ol/control";
import LayerGroup from "ol/layer/Group";
import "ol/ol.css";
import { fromLonLat } from "ol/proj";
import { onMounted, onUnmounted, ref, useTemplateRef, watch } from "vue";

const props = withDefaults(
  defineProps<{
    defaultCrs?: CRS;
    baseLayers?: BaseLayer[];
    center?: [number, number];
    dems?: string[];
    items?: MapGroupItem[];
    zoom?: number;
    minZoom?: number;
    maxZoom?: number;
    printable?: boolean;
  }>(),
  {
    defaultCrs: () => CRS.EPSG3857,
    baseLayers: () => [],
    center: () => [0, 0],
    dems: () => [],
    items: () => [],
    zoom: 11,
    minZoom: undefined,
    maxZoom: undefined,
    printable: false,
  }
);
defineExpose({ deleteLayer, getLayers, moveLayerToFront });

/** Same public fields as `MapLayer` in utils/webMap.ts, which needs a Leaflet LayerGroup. */
interface OlMapLayer {
  id: string;
  name: string;
  layerGroup: LayerGroup;
  zIndex: number;
}

registerProjections();

const target = useTemplateRef<HTMLDivElement>("target");
const loading = ref<boolean>(false);
// Plain variables: a reactive proxy around an OpenLayers object breaks it.
let olMap: OlMap | undefined = undefined;
const layers: OlMapLayer[] = [];

const baseLayer =
  props.baseLayers.find((layer) => layer.visible) ?? props.baseLayers[0];
const swiss = (baseLayer?.crs ?? props.defaultCrs).code === "EPSG:2056";
const projection = swiss ? "EPSG:2056" : "EPSG:3857";

// The props are read once, as WebMap.vue does.
olMap = new OlMap({
  view: new View({
    projection,
    center: fromLonLat([props.center[1], props.center[0]], projection),
    // With `resolutions`, an OpenLayers zoom is an index into the list, like
    // the Leaflet zoom of an L.Proj.CRS (ol/View.js createResolutionConstraint).
    resolutions: swiss ? swissResolutions : undefined,
    zoom: props.zoom,
    minZoom: props.minZoom,
    maxZoom: props.maxZoom,
    // Leaflet snaps to whole zoom levels (zoomSnap 1).
    constrainResolution: true,
  }),
  // T4: altitude and coordinate display (Coordinates control of WebMap.vue).
  // T6: print control (printable prop).
  controls: defaultControls({ rotate: false }).extend([
    new ScaleLine({ units: "metric" }),
  ]),
});
// ponytail: no layer switcher, add one when there is more than one base layer.
if (baseLayer?.url) {
  toOlLayer(
    new TileMapItem(baseLayer.url, baseLayer.options, undefined),
    projection
  )
    .then((layer) => {
      // Below every item, as the Leaflet tile pane is.
      layer.setZIndex(Number.MIN_SAFE_INTEGER);
      olMap?.addLayer(layer);
    })
    .catch((error) => console.error(baseLayer.name, error));
}

onMounted(() => olMap?.setTarget(target.value ?? undefined));
onUnmounted(() => {
  olMap?.setTarget(undefined);
  olMap = undefined;
});

// T4: dems (altitude lookup).
watch(
  () => props.items,
  (items) => {
    const newIds = new Set(items.map((item) => item.id));
    const oldIds = new Set(layers.map((layer) => layer.id));
    [...layers].forEach((layer) => {
      if (!newIds.has(layer.id)) {
        deleteLayer(layer.id);
      }
    });
    items
      .filter((item) => oldIds.has(item.id))
      .forEach((item) => {
        const layer = getLayer(item.id)[0];
        layer.layerGroup.setZIndex(item.zIndex);
        layer.zIndex = item.zIndex;
      });
    // Children take the zIndex of their group (ol/layer/Group.js), so no
    // reordering is needed after load.
    const newLayers = items
      .filter((item) => !oldIds.has(item.id))
      .map((item) => {
        const layerGroup = new LayerGroup({ zIndex: item.zIndex });
        layers.push({
          id: item.id,
          name: item.id,
          layerGroup,
          zIndex: item.zIndex,
        });
        olMap?.addLayer(layerGroup);
        return Promise.all(
          item.children.map((child) =>
            // T4: heat map and GeoTIFF throw "not migrated yet".
            // T5: popups and marker icons.
            toOlLayer(child, projection)
              .then((layer) => layerGroup.getLayers().push(layer))
              // One layer that fails to load must not stop the other layers.
              .catch((error) => console.error(item.id, error))
          )
        );
      });
    loading.value = true;
    Promise.all(newLayers).finally(() => (loading.value = false));
  },
  { immediate: true }
);

/**
 * @deprecated use zIndex
 */
function moveLayerToFront(id: string): void {
  const [layer, index] = getLayer(id);
  const top = Math.max(...layers.map((l) => l.layerGroup.getZIndex() ?? 0));
  layer.layerGroup.setZIndex(top + 1);
  layers.unshift(...layers.splice(index, 1));
}

function deleteLayer(id: string): void {
  const [layer, index] = getLayer(id);
  olMap?.removeLayer(layer.layerGroup);
  layers.splice(index, 1);
}

function getLayer(id: string): [OlMapLayer, number] {
  const index = layers.findIndex((layer) => layer.id === id);
  if (index < 0) {
    throw new Error(`Layer ${id} not found`);
  }
  return [layers[index], index];
}

function getLayers(): OlMapLayer[] {
  return layers;
}
</script>

<template>
  <div class="full-height" style="min-height: 200px">
    <v-progress-linear :active="loading" indeterminate />
    <div ref="target" class="ol-map" />
  </div>
</template>

<style lang="scss" scoped>
.ol-map {
  height: 100%;
  cursor: crosshair;

  // Same places as the Leaflet controls.
  :deep(.ol-zoom) {
    left: auto;
    right: 0.5em;
  }
  :deep(.ol-scale-line) {
    left: auto;
    right: 0.5em;
    bottom: 2.5em;
  }
}
</style>
