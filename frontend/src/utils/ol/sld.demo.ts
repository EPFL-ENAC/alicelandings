import Feature from "ol/Feature";
import LineString from "ol/geom/LineString";
import Polygon from "ol/geom/Polygon";
import Style from "ol/style/Style";
import { getOlStyle } from "./sld";

const sld = `<?xml version="1.0" encoding="UTF-8"?>
<StyledLayerDescriptor xmlns="http://www.opengis.net/sld"
    xmlns:ogc="http://www.opengis.net/ogc" xmlns:se="http://www.opengis.net/se">
  <se:Rule>
    <ogc:Filter><ogc:And>
      <ogc:PropertyIsEqualTo>
        <ogc:PropertyName>kind</ogc:PropertyName><ogc:Literal>road</ogc:Literal>
      </ogc:PropertyIsEqualTo>
      <ogc:PropertyIsGreaterThan>
        <ogc:PropertyName>lanes</ogc:PropertyName><ogc:Literal>1</ogc:Literal>
      </ogc:PropertyIsGreaterThan>
    </ogc:And></ogc:Filter>
    <se:LineSymbolizer><se:Stroke>
      <se:SvgParameter name="stroke">#ff0000</se:SvgParameter>
      <se:SvgParameter name="stroke-width">7</se:SvgParameter>
    </se:Stroke></se:LineSymbolizer>
  </se:Rule>
  <se:Rule>
    <ogc:Filter><ogc:Or>
      <ogc:PropertyIsEqualTo>
        <ogc:PropertyName>kind</ogc:PropertyName><ogc:Literal>park</ogc:Literal>
      </ogc:PropertyIsEqualTo>
      <ogc:PropertyIsEqualTo>
        <ogc:PropertyName>kind</ogc:PropertyName><ogc:Literal>forest</ogc:Literal>
      </ogc:PropertyIsEqualTo>
    </ogc:Or></ogc:Filter>
    <se:PolygonSymbolizer>
      <se:Fill><se:SvgParameter name="fill">#00ff00</se:SvgParameter></se:Fill>
      <se:Stroke>
        <se:SvgParameter name="stroke">#0000ff</se:SvgParameter>
        <se:SvgParameter name="stroke-width">3.5</se:SvgParameter>
      </se:Stroke>
    </se:PolygonSymbolizer>
  </se:Rule>
</StyledLayerDescriptor>`;

function check(condition: boolean, message: string): void {
  if (!condition) {
    throw Error(`sld demo: ${message}`);
  }
}

/** Self-check of `getOlStyle`. Run it by hand, for example from the console. */
export function demo(): void {
  const style = getOlStyle(sld);
  if (!style) {
    throw Error("sld demo: no style function");
  }
  const road = new Feature({
    geometry: new LineString([
      [0, 0],
      [1, 1],
    ]),
    kind: "road",
    lanes: 2,
  });
  const roadStyle = style(road, 1);
  check(roadStyle instanceof Style, "road has no style");
  const roadStroke = (roadStyle as Style).getStroke();
  check(roadStroke?.getColor() === "#ff0000", "road stroke color");
  check(roadStroke?.getWidth() === 2, "road stroke width (7 / 3.5)");

  const park = new Feature({
    geometry: new Polygon([
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 0],
      ],
    ]),
    kind: "park",
  });
  const parkStyle = style(park, 1) as Style | undefined;
  check(parkStyle?.getStroke()?.getColor() === "#0000ff", "park stroke color");
  check(parkStyle?.getStroke()?.getWidth() === 1, "park stroke width");
  check(parkStyle?.getFill()?.getColor() === "#00ff00", "park fill color");

  const path = new Feature({ kind: "path", lanes: 1 });
  check(style(path, 1) === undefined, "a feature without a rule is drawn");
}
