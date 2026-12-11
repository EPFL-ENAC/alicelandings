<script setup lang="ts">
import { Dem, openDem } from "@/utils/ol/altitude";
import {
  LEVEL,
  popupAnchorOf,
  popupHtmlOf,
  setHeatmapZoom,
  toOlLayer,
} from "@/utils/ol/layers";
import { registerProjections, swissResolutions } from "@/utils/ol/projection";
import { BaseLayer, MapCrs, MapGroupItem, TileMapItem } from "@/utils/webMap";
import type { FeatureLike } from "ol/Feature";
import OlMap from "ol/Map";
import type MapBrowserEvent from "ol/MapBrowserEvent";
import Overlay from "ol/Overlay";
import View from "ol/View";
import { Control, defaults as defaultControls, ScaleLine } from "ol/control";
import type { Coordinate } from "ol/coordinate";
import {
  LineString,
  MultiLineString,
  MultiPoint,
  MultiPolygon,
  Point,
  Polygon,
} from "ol/geom";
import { defaults as defaultInteractions } from "ol/interaction/defaults";
import type BaseLayerOl from "ol/layer/Base";
import LayerGroup from "ol/layer/Group";
import "ol/ol.css";
import type { Pixel } from "ol/pixel";
import { fromLonLat, toLonLat, transform } from "ol/proj";
import {
  nextTick,
  onMounted,
  onUnmounted,
  ref,
  shallowReactive,
  useTemplateRef,
  watch,
} from "vue";

const props = withDefaults(
  defineProps<{
    defaultCrs?: MapCrs;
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
    defaultCrs: () => ({ code: "EPSG:3857" }),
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

/** A map item on the map: its id, its name and its layer group. */
interface OlMapLayer {
  id: string;
  name: string;
  layerGroup: LayerGroup;
  zIndex: number;
}

registerProjections();

const target = useTemplateRef<HTMLDivElement>("target");
const coordinates = useTemplateRef<HTMLDivElement>("coordinates");
const loading = ref<boolean>(false);
// Plain variables: a reactive proxy around an OpenLayers object breaks it.
let olMap: OlMap | undefined = undefined;
// Shallow: the layer list is reactive (the playground lists it), the
// OpenLayers objects in it stay plain.
const layers = shallowReactive<OlMapLayer[]>([]);
const printing = ref<boolean>(false);
// In the order of props.dems; null when the DEM failed to open. Undefined
// until the pointer first moves over the map: the reader of the altitude
// files is large, and a visitor who does not hover never needs it.
let openedDems: Promise<Dem | null>[] | undefined = undefined;
// Each pointer event takes a new number, so a slow altitude lookup can tell
// that it is stale.
let pointermoveId = 0;

const baseLayer =
  props.baseLayers.find((layer) => layer.visible) ?? props.baseLayers[0];
const swiss = (baseLayer?.crs ?? props.defaultCrs).code === "EPSG:2056";
const projection = swiss ? "EPSG:2056" : "EPSG:3857";

// The props are read once, as the former Leaflet map did.
const minZoom = props.minZoom ?? 0;
// Leaflet takes the largest maxZoom of its layers when the map has none
// (Map.getMaxZoom): the base layer here. Else OpenLayers goes to 28.
const maxZoom: number | undefined =
  props.maxZoom ?? baseLayer?.options?.maxZoom;
olMap = new OlMap({
  view: new View({
    projection,
    center: fromLonLat([props.center[1], props.center[0]], projection),
    // With `resolutions`, OpenLayers ignores minZoom and maxZoom
    // (ol/View.js createResolutionConstraint snaps to the whole list). So the
    // view gets only the levels between the two limits, and its zoom counts
    // from the first of them.
    resolutions: swiss
      ? swissResolutions.slice(
          minZoom,
          maxZoom === undefined ? undefined : maxZoom + 1
        )
      : undefined,
    zoom: swiss ? (props.zoom ?? minZoom) - minZoom : props.zoom,
    minZoom: swiss ? undefined : props.minZoom,
    maxZoom: swiss ? undefined : maxZoom,
    // Leaflet snaps to whole zoom levels (zoomSnap 1).
    constrainResolution: true,
  }),
  // The map has a tabindex (keyboard use). With it, the OpenLayers default
  // (onFocusOnly true) ignores a drag or a wheel turn until the map has the
  // focus: the first drag after a click on a layer checkbox did nothing.
  interactions: defaultInteractions({ onFocusOnly: false }),
  controls: defaultControls({
    rotate: false,
    attributionOptions: { collapsible: false },
  }).extend([
    new ScaleLine({ units: "metric" }),
    ...(props.printable ? [printControl()] : []),
  ]),
});

/**
 * One button that prints the current view, at the corner of the Leaflet
 * browserPrint control. No page format modes (portrait, landscape,
 * custom) as in leaflet.browser.print; the browser print dialog has them.
 */
function printControl(): Control {
  const button = document.createElement("button");
  button.type = "button";
  button.title = "Print map";
  button.setAttribute("aria-label", "Print map");
  // U+2399 PRINT SCREEN SYMBOL.
  button.textContent = "\u2399";
  button.addEventListener("click", printMap);
  const element = document.createElement("div");
  element.className = "ol-print ol-unselectable ol-control";
  element.append(button);
  return new Control({ element });
}

/**
 * The map fills the window (class ol-map-printing), the print rule hides the
 * rest of the page, then the browser print dialog opens. WebGL
 * layers (heat map, GeoTIFF) print only if the browser keeps their canvas.
 */
async function printMap(): Promise<void> {
  const root = document.documentElement;
  let done = false;
  // Some browsers do not block in window.print(): the page goes back to
  // normal on afterprint. If afterprint never comes, the next
  // pointerdown on the page does it, so that the class cannot stay.
  const finish = (): void => {
    if (done) {
      return;
    }
    done = true;
    window.removeEventListener("afterprint", finish);
    window.removeEventListener("pointerdown", finish);
    root.classList.remove("ol-map-printing");
    printing.value = false;
    nextTick(() => olMap?.updateSize());
  };
  printing.value = true;
  root.classList.add("ol-map-printing");
  let opened = false;
  try {
    await nextTick();
    olMap?.updateSize();
    olMap?.renderSync();
    window.addEventListener("afterprint", finish);
    window.print();
    opened = true;
  } finally {
    if (!opened) {
      finish();
    } else if (!done) {
      window.addEventListener("pointerdown", finish);
    }
  }
}

// The Swiss view zoom counts from minZoom (see `resolutions` above); heat map
// options and Leaflet count from the first Swiss level.
const zoomOffset = swiss ? minZoom : 0;
// The absolute zoom the heat maps were weighed for.
let heatZoom: number | undefined = undefined;

// leaflet.heat weighs its points by the map zoom: follow the view.
function heatmapZoom(layer: BaseLayerOl): void {
  const view = olMap?.getView();
  if (view) {
    heatZoom = Math.round(view.getZoom() ?? 0) + zoomOffset;
    setHeatmapZoom(layer, heatZoom, view.getMaxZoom() + zoomOffset);
  }
}
// change:resolution fires on each frame of a zoom animation, and each new
// weight rebuilds the WebGL buffers: only a new whole zoom level counts.
olMap?.getView().on("change:resolution", () => {
  const zoom = olMap?.getView().getZoom() ?? 0;
  if (Math.round(zoom) + zoomOffset !== heatZoom) {
    olMap?.getAllLayers().forEach(heatmapZoom);
  }
});

// No layer switcher, add one when there is more than one base layer.
if (baseLayer?.url) {
  toOlLayer(
    new TileMapItem(baseLayer.url, baseLayer.options, undefined),
    projection
  )
    .then((layers) =>
      layers.forEach((layer) => {
        // Below every item, as the Leaflet tile pane is.
        layer.setZIndex(Number.MIN_SAFE_INTEGER);
        olMap?.addLayer(layer);
      })
    )
    .catch((error) => console.error(baseLayer.name, error));
}

/**
 * Runs the handler one time for each frame, with the latest event. A mouse
 * sends more events than the screen has frames, and the feature lookup under
 * the pointer is slow (OpenLayers redraws the near features to find them).
 */
function oncePerFrame<E>(handler: (event: E) => void): {
  (event: E): void;
  cancel(): void;
} {
  let latest: E | undefined = undefined;
  let frame = 0;
  const schedule = (event: E): void => {
    latest = event;
    frame ||= requestAnimationFrame(() => {
      frame = 0;
      handler(latest as E);
    });
  };
  schedule.cancel = (): void => {
    cancelAnimationFrame(frame);
    frame = 0;
  };
  return schedule;
}

const showPosition = oncePerFrame(async (event: MapBrowserEvent) => {
  const [lng, lat] = toLonLat(event.coordinate, projection);
  const positionText = `Lat/Lon: (${lat.toFixed(4)}; ${lng.toFixed(4)})`;
  coordinates.value?.replaceChildren(positionText);
  const id = ++pointermoveId;
  const [x, y] = swiss
    ? event.coordinate
    : transform(event.coordinate, projection, "EPSG:2056");
  let altitude: number | null = null;
  openedDems ??= props.dems.map((url) =>
    openDem(url).catch((error) => {
      console.error(url, error);
      return null;
    })
  );
  // The first DEM that has a value here wins.
  for (const dem of openedDems) {
    altitude = (await (await dem)?.valueAt(x, y)) ?? null;
    if (altitude !== null) {
      break;
    }
  }
  if (id === pointermoveId && altitude !== null) {
    coordinates.value?.replaceChildren(
      `Altitude: ${altitude.toFixed(0)} m`,
      document.createElement("br"),
      positionText
    );
  }
});
olMap?.on("pointermove", showPosition);

olMap?.getViewport()?.addEventListener("pointerleave", (event) => {
  showPosition.cancel();
  showHover.cancel();
  pointermoveId++;
  coordinates.value?.replaceChildren();
  // A touch pointer leaves the viewport when the finger lifts, so a tap must
  // keep the popup that singleclick opens.
  if (event.pointerType !== "touch") {
    showPopup(undefined);
  }
});

// The popup of the feature under the pointer: Leaflet opens it on mouseover
// and closes it on mouseout (the former Leaflet map), with autoPan false.
// A touch screen has no hover: a tap (singleclick) opens it too.
const popupElement = document.createElement("div");
popupElement.className = "ol-popup";
const popup = new Overlay({
  element: popupElement,
  positioning: "bottom-center",
  stopEvent: false,
});
olMap?.addOverlay(popup);
let popupFeature: FeatureLike | undefined = undefined;

const showHover = oncePerFrame((event: MapBrowserEvent) => {
  if (event.dragging) {
    showPopup(undefined);
    return;
  }
  const features = featuresAt(event.pixel);
  showPopup(features.find((feature) => popupHtmlOf(feature)));
  // As .leaflet-interactive: a hand over every shape, icon and label.
  if (target.value) {
    target.value.style.cursor = features.length ? "pointer" : "";
  }
});
olMap?.on("pointermove", showHover);

olMap?.on("singleclick", (event) =>
  showPopup(featuresAt(event.pixel).find((feature) => popupHtmlOf(feature)))
);

/** The features at a pixel, the topmost first. */
function featuresAt(pixel: Pixel): FeatureLike[] {
  return (
    olMap?.getFeaturesAtPixel(pixel, {
      hitTolerance: 3,
    }) ?? []
  );
}

function showPopup(feature: FeatureLike | undefined): void {
  if (feature === popupFeature) {
    return;
  }
  popupFeature = feature;
  const html = feature && popupHtmlOf(feature);
  const position = feature && popupPosition(feature.getGeometry());
  if (!feature || !html || !position) {
    popup.setPosition(undefined);
    return;
  }
  // innerHTML on purpose: a popup function returns markup. Safe only because
  // toOlLayer escapes every feature property before the popup sees it.
  popupElement.innerHTML = html;
  const [x, y] = popupAnchorOf(feature) ?? [0, 0];
  // Leaflet DivOverlay._updatePosition: the popup bottom is at the anchor
  // plus popupAnchor plus the Popup offset [0, 7]; its 20px margin-bottom
  // holds the tip.
  popup.setOffset([x, y + 7]);
  popup.setPosition(position);
}

/**
 * Where Leaflet opens a popup bound to a layer with `openPopup()` (no latlng):
 * a marker at its point, a FeatureGroup (multipoint) at its first marker, a
 * polyline at its middle (LineUtil.polylineCenter), a polygon at the centroid
 * of its first ring (PolyUtil.polygonCenter), see DivOverlay._prepareOpen.
 */
function popupPosition(
  geometry: ReturnType<FeatureLike["getGeometry"]>
): Coordinate | undefined {
  if (geometry instanceof Point || geometry instanceof MultiPoint) {
    return geometry.getFirstCoordinate();
  }
  if (geometry instanceof LineString) {
    return geometry.getCoordinateAt(0.5);
  }
  if (geometry instanceof MultiLineString) {
    return geometry.getLineString(0)?.getCoordinateAt(0.5);
  }
  if (geometry instanceof Polygon) {
    return centroid(geometry.getLinearRing(0)?.getCoordinates());
  }
  if (geometry instanceof MultiPolygon) {
    return centroid(geometry.getPolygon(0)?.getLinearRing(0)?.getCoordinates());
  }
  return undefined;
}

/** The area centroid of a ring, as Leaflet PolyUtil.polygonCenter. */
function centroid(ring: Coordinate[] | undefined): Coordinate | undefined {
  if (!ring?.length) {
    return undefined;
  }
  let area = 0;
  let x = 0;
  let y = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[j];
    const f = y1 * x2 - y2 * x1;
    x += (x1 + x2) * f;
    y += (y1 + y2) * f;
    area += f * 3;
  }
  return area === 0 ? ring[0] : [x / area, y / area];
}

onMounted(() => olMap?.setTarget(target.value ?? undefined));
onUnmounted(() => {
  showPosition.cancel();
  showHover.cancel();
  // A layer frees its renderer (and a WebGL canvas) only when disposed; the
  // map dispose (ol/Map.js disposeInternal) clears controls, interactions and
  // overlays and sets no target, but leaves the layers.
  olMap?.getAllLayers().forEach((layer) => layer.dispose());
  olMap?.dispose();
  olMap = undefined;
});

watch(
  () => props.dems,
  () => {
    openedDems = undefined;
  }
);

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
        setZIndex(layer.layerGroup, item.zIndex);
        layer.zIndex = item.zIndex;
      });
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
        // All children first, then in declaration order: the draw order does
        // not depend on which file loads first.
        return Promise.allSettled(
          item.children.map((child) => toOlLayer(child, projection))
        ).then((results) => {
          const children = results.flatMap((result) => {
            // One layer that fails to load must not stop the other layers.
            if (result.status === "rejected") {
              console.error(item.id, result.reason);
              return [];
            }
            return result.value;
          });
          // The item was deleted while it loaded.
          if (!layers.some((layer) => layer.layerGroup === layerGroup)) {
            children.forEach((child) => child.dispose());
            return;
          }
          layerGroup.getLayers().extend(children);
          children.forEach(heatmapZoom);
          setZIndex(layerGroup, layerGroup.getZIndex() ?? 0);
        });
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
  setZIndex(layer.layerGroup, top + 1);
  layers.unshift(...layers.splice(index, 1));
}

// Leaflet draws pane by pane (tiles, then shapes, then icons and labels),
// whatever the layer order. A child zIndex is absolute: the group zIndex only
// fills a child zIndex left undefined (ol/layer/Group.js getLayerStatesArray),
// and the map sorts all layer states by zIndex (ol/renderer/Composite.js). So
// each child gets its level first, then the zIndex of its group.
const LEVEL_SPAN = 1e9;

function setZIndex(layerGroup: LayerGroup, zIndex: number): void {
  layerGroup.setZIndex(zIndex);
  layerGroup
    .getLayers()
    .forEach((child) =>
      child.setZIndex((child.get(LEVEL) ?? 0) * LEVEL_SPAN + zIndex)
    );
}

function deleteLayer(id: string): void {
  const [layer, index] = getLayer(id);
  const group = layer.layerGroup;
  olMap?.removeLayer(group);
  // removeLayer keeps the layer renderers (and their WebGL canvas), so the
  // layers are disposed here. The last frame state still lists them until the
  // next frame, and ol reads it on a pointer move and on a font load: a
  // disposed layer there throws. Dispose after the next frame.
  const dispose = () => {
    group.getLayers().forEach((child) => child.dispose());
    group.dispose();
  };
  if (olMap) {
    olMap.once("postrender", dispose);
    olMap.render();
  } else dispose();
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
  <div
    class="full-height"
    :class="{ 'ol-map-print-target': printing }"
    style="min-height: 200px; position: relative"
  >
    <v-progress-linear :active="loading" indeterminate />
    <div
      ref="target"
      class="ol-map"
      tabindex="0"
      role="region"
      aria-label="Carte"
    />
    <div ref="coordinates" class="coordinates" />
  </div>
</template>

<style lang="scss" scoped>
// Same place as the Leaflet Coordinates control.
.coordinates {
  position: absolute;
  left: 0.5em;
  bottom: 0.5em;
  pointer-events: none;
  // As .leaflet-container in leaflet.css.
  font-family: "Helvetica Neue", Arial, Helvetica, sans-serif;
  font-size: 0.75rem;
  line-height: 1.5;
  // No color: it inherits the page color, as the Leaflet control does.
}
.ol-map {
  height: 100%;
  cursor: crosshair;

  // Same places as the Leaflet controls.
  // As .leaflet-touch .leaflet-bar in leaflet.css, with the overrides of the
  // former Leaflet map (border-width 1px, primary color, no radius).
  :deep(.ol-zoom) {
    left: auto;
    right: 10px;
    top: 10px;
    padding: 0;
    background: none;
    border: 1px solid rgb(var(--v-theme-primary));
    border-radius: 0;

    button {
      margin: 0;
      width: 30px;
      height: 30px;
      line-height: 30px;
      background-color: #fff;
      color: black;
      border-radius: 0;
      font:
        bold 22px "Lucida Console",
        Monaco,
        monospace;
      text-indent: 1px;
    }
    button + button {
      border-top: 1px solid rgb(var(--v-theme-primary));
    }
  }
  :deep(.ol-print) {
    top: 10px;
    left: 10px;
  }
  :deep(.ol-scale-line) {
    left: auto;
    right: 0.5em;
    bottom: 2.5em;
  }

  // As the Leaflet popup with the overrides of the former Leaflet map: square
  // box, primary border, no shadow, no tip, 12px around a justified text of
  // 301px at most.
  :deep(.ol-popup) {
    box-sizing: content-box;
    margin-bottom: 20px;
    padding: 12px;
    min-width: 50px;
    max-width: 301px;
    background: white;
    color: #333;
    border: 1px solid rgb(var(--v-theme-primary));
    font-family: "Helvetica Neue", Arial, Helvetica, sans-serif;
    font-size: 13px;
    line-height: 1.3;
    text-align: justify;
    hyphens: auto;
    // Never takes the pointer away from the map.
    pointer-events: none;
  }
  // As a.leaflet-browser-print in a .leaflet-bar.
  :deep(.ol-print) {
    padding: 0;
    background: none;
    border: 1px solid rgb(var(--v-theme-primary));
    border-radius: 0;

    button {
      margin: 0;
      width: 30px;
      height: 30px;
      background-color: #fff;
      color: black;
      border-radius: 0;
      font-size: 20px;
    }
  }
}
</style>

<style lang="scss">
// Not scoped: the print rule hides the page around the map.
.ol-map-printing .ol-map-print-target {
  position: fixed !important;
  inset: 0;
  z-index: 10000;
  background: white;
}
@media print {
  .ol-map-printing body * {
    visibility: hidden;
  }
  .ol-map-printing .ol-map-print-target,
  .ol-map-printing .ol-map-print-target * {
    visibility: visible;
  }
  .ol-map-printing .ol-map-print-target .ol-control {
    display: none;
  }
}
</style>
