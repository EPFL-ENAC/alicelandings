import type { FeatureLike } from "ol/Feature";
import type Style from "ol/style/Style";

/** What an OpenLayers vector layer takes as its style. */
export type OlStyleFunction = (
  feature: FeatureLike,
  resolution: number
) => Style | Style[] | undefined;

/**
 * Turn the text of an SLD file into an OpenLayers style function.
 * It replaces `getStyle` and `getPointToLayer` of `utils/leaflet-sld.ts`.
 * With no text, it gives `undefined`, and the layer uses its default style.
 */
export function getOlStyle(sld?: string): OlStyleFunction | undefined {
  // Ticket T1 of the migration plan writes this function.
  void sld;
  return undefined;
}
