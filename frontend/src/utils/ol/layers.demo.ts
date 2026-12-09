import Feature from "ol/Feature";
import Point from "ol/geom/Point";
import { popupHtml, popupHtmlOf } from "./layers";

function check(condition: boolean, message: string): void {
  if (!condition) {
    throw Error(`layers demo: ${message}`);
  }
}

/**
 * Self-check of the popup HTML: a data file cannot write it. Run it by hand,
 * for example from the console.
 */
export function demo(): void {
  const attack = "<img src=x onerror=alert(1)>";
  const feature = new Feature({
    geometry: new Point([0, 0]),
    "ol:popupHtml": attack,
    name: attack,
  });
  check(popupHtmlOf(feature) === undefined, "a file property gives popup HTML");
  const properties = { "ol:popupHtml": attack, name: attack };
  check(
    popupHtml(undefined, properties) === undefined,
    "an item without popup gives popup HTML"
  );
  const escaped = "&lt;img src=x onerror=alert(1)&gt;";
  check(popupHtml("name", properties) === escaped, "property popup escaped");
  check(
    popupHtml((p) => `<b>${p.name}</b>`, properties) === `<b>${escaped}</b>`,
    "function popup escaped"
  );
}
