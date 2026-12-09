import type { FeatureLike } from "ol/Feature";
import type { Color } from "ol/color";
import { asArray } from "ol/color";
import CircleStyle from "ol/style/Circle";
import Fill from "ol/style/Fill";
import Stroke from "ol/style/Stroke";
import Style from "ol/style/Style";
import TextStyle from "ol/style/Text";

/** What an OpenLayers vector layer takes as its style. */
export type OlStyleFunction = (
  feature: FeatureLike,
  resolution: number
) => Style | Style[] | undefined;

/**
 * The Leaflet path options that the SLD gives. The caller may pass the same
 * options as `getPointToLayer` took (`UrlMapItem.option.pathOptions`).
 */
export interface SldPathOptions {
  stroke?: boolean;
  color?: string;
  weight?: number | string;
  opacity?: number | string;
  lineCap?: string;
  lineJoin?: string;
  dashArray?: number[] | string;
  fill?: boolean;
  fillColor?: string;
  fillOpacity?: number | string;
  radius?: number;
}

type PathOptions = SldPathOptions & { fillPattern?: CanvasPattern };

// ponytail: copied from leaflet-sld.ts, which the last migration ticket deletes
const namespaces: Record<string, string> = {
  ogc: "http://www.opengis.net/ogc",
  se: "http://www.opengis.net/se",
};

// ponytail: copied from leaflet-sld.ts, which the last migration ticket deletes
/** Runs an XPath expression: every match, or only the first if `single`. */
function select(
  expression: string,
  node: Node,
  single = false
): Node | Node[] | undefined {
  const result = (node.ownerDocument ?? (node as Document)).evaluate(
    expression,
    node,
    (prefix) => namespaces[prefix ?? ""] ?? null,
    single
      ? XPathResult.FIRST_ORDERED_NODE_TYPE
      : XPathResult.ORDERED_NODE_SNAPSHOT_TYPE,
    null
  );
  if (single) {
    return result.singleNodeValue ?? undefined;
  }
  return Array.from(
    { length: result.snapshotLength },
    (_, index) => result.snapshotItem(index) as Node
  );
}

// ponytail: copied from leaflet-sld.ts, which the last migration ticket deletes
function getText(expression: string, node: Node): string | undefined {
  return (
    (select(`${expression}/text()`, node, true) as Text | undefined)
      ?.nodeValue ?? undefined
  );
}

// ponytail: copied from leaflet-sld.ts, which the last migration ticket deletes
function getNumber(expression: string, node: Node): number | undefined {
  const text = getText(expression, node);
  return text === undefined ? undefined : Number(text);
}

// ponytail: copied from leaflet-sld.ts, which the last migration ticket deletes
function getNumberOrText(
  expression: string,
  node: Node
): number | string | undefined {
  const text = getText(expression, node);
  if (text === undefined) {
    return undefined;
  }
  // A literal that is not a number stays text, so that a rule can compare it
  // with a text property.
  const number = Number(text);
  return Number.isNaN(number) ? text : number;
}

// https://github.com/orfon/Leaflet.SLD/blob/master/leaflet.sld.js
const attributeNameMapping = new Map<string, keyof SldPathOptions>([
  ["fill", "fillColor"],
  ["fill-opacity", "fillOpacity"],
  ["stroke", "color"],
  ["stroke-dasharray", "dashArray"],
  ["stroke-linecap", "lineCap"],
  ["stroke-linejoin", "lineJoin"],
  ["stroke-opacity", "opacity"],
  ["stroke-width", "weight"],
]);

type Operator = (p: number, l: number | string | undefined) => boolean;

const operatorMapping = new Map<string, Operator>([
  ["PropertyIsEqualTo", (p, l) => p === l],
  ["PropertyIsGreaterThan", (p, l) => p > (l as number)],
  ["PropertyIsGreaterThanOrEqualTo", (p, l) => p >= (l as number)],
  ["PropertyIsLessThan", (p, l) => p < (l as number)],
  ["PropertyIsLessThanOrEqualTo", (p, l) => p <= (l as number)],
  ["PropertyIsNotEqualTo", (p, l) => p !== l],
  ["PropertyIsNull", (p) => p == undefined],
]);

const operatorExpression = Array.from(operatorMapping.keys())
  .map((name) => `./*/ogc:${name}`)
  .join(" | ");

interface Filter {
  property: string;
  literal: number | string | undefined;
  operator: Operator;
}

interface Rule {
  condition?: {
    filterReducer: (a: boolean, b: boolean) => boolean;
    filters: Filter[];
  };
  options: PathOptions;
  /** The line or polygon style, built once. */
  style?: Style;
}

/** What Leaflet draws when no rule matches, or for a PointSymbolizer rule. */
const noOptions: PathOptions = { color: "rgba(0,0,0,0)", stroke: false };

// Leaflet Path defaults (https://leafletjs.com/reference.html#path-option).
const defaultColor = "#3388ff";
const defaultFillOpacity = 0.2;
// Font of `.leaflet-container` and color of `.leaflet-tooltip` in leaflet.css.
const defaultFontFamily = '"Helvetica Neue", Arial, Helvetica, sans-serif';
const defaultFontSize = "12px";
const defaultTextColor = "#222";

/**
 * Turn the text of an SLD file into an OpenLayers style function.
 * It replaces `getStyle` and `getPointToLayer` of `utils/leaflet-sld.ts`.
 * With no text, it gives `undefined`, and the layer uses its default style.
 * `pointOptions` are the options `getPointToLayer` took as second argument.
 */
export function getOlStyle(
  sld?: string,
  pointOptions?: SldPathOptions
): OlStyleFunction | undefined {
  if (!sld) {
    return undefined;
  }
  const doc = new DOMParser().parseFromString(sld, "text/xml");
  const rules = (select("//se:Rule", doc) as Node[]).map(getRule);
  for (const rule of rules) {
    if (rule.options !== noOptions) {
      rule.style = toStyle(rule.options);
    }
  }
  // Points: built now, as webMap.ts calls getPointToLayer whenever the layer
  // has a style. A bad PointSymbolizer then throws here, at load, and only
  // this layer fails; in the style function it would stop the whole map.
  const point = getPointStyle(doc, pointOptions);
  return (feature) => {
    const properties = feature.getProperties();
    const rule = rules.find((rule) => matches(rule, properties));
    const type = feature.getGeometry()?.getType();
    if (type === "Point" || type === "MultiPoint") {
      return point?.(rule, properties);
    }
    return rule?.style;
  };
}

function matches(rule: Rule, properties: Record<string, unknown>): boolean {
  const condition = rule.condition;
  if (!condition) {
    return true;
  }
  return condition.filters
    .map((filter) => {
      const property = properties[filter.property];
      if (property == null) {
        return false;
      } else {
        return filter.operator(property as number, filter.literal);
      }
    })
    .reduce(condition.filterReducer);
}

function getRule(ruleNode: Node): Rule {
  const options = getPathOptions(ruleNode);
  const filterNode = select("./ogc:Filter", ruleNode, true) as
    Element | undefined;
  if (filterNode) {
    const filters: Filter[] = (
      select(operatorExpression, filterNode) as Element[]
    ).map((node) => {
      const property = getText("./ogc:PropertyName", node);
      const literal = getNumberOrText("./ogc:Literal", node);
      if (!property) {
        throw Error("Expected ogc:PropertyName");
      }
      const operator = operatorMapping.get(node.localName);
      if (!operator) {
        throw Error(`Unknown operator ${node.localName}`);
      }
      return { property, literal, operator };
    });
    if (select("./ogc:And", filterNode, true)) {
      return {
        condition: { filterReducer: (a, b) => a && b, filters },
        options,
      };
    }
    if (select("./ogc:Or", filterNode, true)) {
      return {
        condition: { filterReducer: (a, b) => a || b, filters },
        options,
      };
    }
  }
  return { options };
}

function getPathOptions(ruleNode: Node): PathOptions {
  const symbolizerNode = select(
    "./se:PolygonSymbolizer | ./se:LineSymbolizer",
    ruleNode,
    true
  ) as Node;
  if (!symbolizerNode) {
    // skip PointSymbolizer
    return noOptions;
  }
  const graphicNode = select(
    "./se:Fill/se:GraphicFill/se:Graphic",
    symbolizerNode,
    true
  ) as Node;
  if (!graphicNode) {
    return getSvgParameterPathOptions("./*/se:SvgParameter", symbolizerNode);
  }
  const wellKnownName = getText("./se:Mark/se:WellKnownName", graphicNode);
  const color = getText(
    "./se:Mark/se:Stroke/se:SvgParameter[@name='stroke']",
    graphicNode
  );
  const weight = getNumber(
    "./se:Mark/se:Stroke/se:SvgParameter[@name='stroke-width']",
    graphicNode
  );
  switch (wellKnownName) {
    case "circle": {
      // Same geometry as the L.PatternCircle in a L.Pattern of leaflet-sld.ts.
      const size = getNumber("./se:Size", graphicNode) ?? 1;
      const fillColor = getText(
        "./se:Mark/se:Fill/se:SvgParameter[@name='fill']",
        graphicNode
      );
      const roundSize = size / 1.5;
      const roundDistance = 1;
      const circleOffset = roundSize + 2;
      const patternSize = (roundSize + roundDistance) * 2;
      const fillPattern = createPattern(
        patternSize,
        patternSize,
        0,
        (context) => {
          context.beginPath();
          context.arc(circleOffset, circleOffset, roundSize, 0, 2 * Math.PI);
          // L.PatternShape fills with fillColor or color, at fillOpacity 1.
          context.fillStyle = fillColor ?? color ?? defaultColor;
          context.fill();
          if (color !== undefined) {
            // SVG draws `stroke-width="undefined"` with its default width 1.
            context.lineWidth = weight ?? 1;
            context.strokeStyle = color;
            context.stroke();
          }
        }
      );
      return { fillPattern, stroke: false };
    }
    case "horline": {
      // Same as L.StripePattern: an 8 x 8 tile, a stripe at the top, a
      // transparent space below, rotated by `angle` degrees.
      const rotation = getNumber("./se:Rotation/ogc:Literal", graphicNode);
      const stripeWeight = ratio(weight, 1 / 4);
      // L.StripePattern rotates the tile by `angle` degrees.
      const angle = ratio(rotation, -1) ?? 0;
      const fillPattern = createPattern(8, 8, angle, (context) => {
        if (stripeWeight === undefined) {
          return; // Leaflet draws the path "M0 NaN", which is nothing.
        }
        context.beginPath();
        context.moveTo(0, stripeWeight / 2);
        context.lineTo(8, stripeWeight / 2);
        context.lineWidth = stripeWeight;
        context.strokeStyle = color ?? "#000000";
        context.stroke();
      });
      return { fillPattern, stroke: false };
    }
    default:
      throw Error(`Unknown pattern WellKnownName ${wellKnownName}`);
  }
}

/**
 * Draws one tile of a pattern in CSS pixels. The Leaflet path keeps its
 * default fill-opacity (0.2) above the SVG pattern, so the tile is drawn at
 * 0.2. OpenLayers draws vector layers in device pixels on an unscaled context
 * and only scales a fill by the pixel ratio for a `{src}` pattern descriptor,
 * not for a CanvasPattern (ol/render/canvas/Builder.js fillStyleToState), so
 * the pattern scales itself by `devicePixelRatio`, after the rotation.
 */
function createPattern(
  width: number,
  height: number,
  angle: number,
  draw: (context: CanvasRenderingContext2D) => void
): CanvasPattern | undefined {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(width));
  canvas.height = Math.max(1, Math.ceil(height));
  const context = canvas.getContext("2d");
  if (!context) {
    return undefined;
  }
  context.globalAlpha = defaultFillOpacity;
  draw(context);
  const pattern = context.createPattern(canvas, "repeat");
  // ponytail: ratio read once; a pattern is not rebuilt if the window moves to
  // a screen with another devicePixelRatio (reload the styles to fix it).
  pattern?.setTransform(
    new DOMMatrix().scaleSelf(window.devicePixelRatio).rotateSelf(angle)
  );
  return pattern ?? undefined;
}

function getSvgParameterPathOptions(
  expression: string,
  node: Node
): PathOptions {
  const pathOptions: PathOptions = Object.fromEntries(
    (select(expression, node) as Element[]).flatMap((element) => {
      const name = element.getAttribute("name");
      const key = name ? attributeNameMapping.get(name) : undefined;
      if (key) {
        const value = element.firstChild?.nodeValue ?? undefined;
        return [[key, castValue(key, value)]];
      } else {
        return [];
      }
    })
  );
  if (pathOptions.fillColor && pathOptions.fillOpacity === undefined) {
    pathOptions.fillOpacity = 1;
  }
  if (pathOptions.dashArray) {
    pathOptions.dashArray = (pathOptions.dashArray as number[]).map(
      (v) => v * Number(pathOptions.weight ?? 3) // https://leafletjs.com/SlavaUkraini/reference.html#path-weight
    );
  }
  return pathOptions;
}

function ratio(value?: number, ratio = 1 / 2.5): number | undefined {
  if (value === undefined) {
    return undefined;
  } else {
    return value * ratio;
  }
}

function castValue(key: keyof SldPathOptions, value?: string): unknown {
  if (value === undefined) {
    return undefined;
  }
  switch (key) {
    case "dashArray":
      return value.split(" ").map((item) => Number(item));
    case "weight":
      return Number(value) / 3.5;
    default:
      return value;
  }
}

function withOpacity(color: string, opacity: number): Color | string {
  if (opacity === 1) {
    return color;
  }
  const [r, g, b, a] = asArray(color);
  return [r, g, b, a * opacity];
}

/** The Leaflet path options, with Leaflet defaults, as an OpenLayers style. */
function toStyle(options: PathOptions, radius?: number): Style {
  const color = options.color ?? defaultColor;
  const dashArray =
    typeof options.dashArray === "string"
      ? options.dashArray.split(/[ ,]+/).map(Number)
      : options.dashArray;
  const weight = Number(options.weight ?? 3);
  // An SVG stroke thinner than 1 px (e.g. stroke-width 1 / 3.5) shows as a
  // 1 px line with coverage = width. The canvas draws it as broken whole
  // pixels instead, so draw it 1 px wide at that alpha.
  const thin = weight > 0 && weight < 1;
  const stroke =
    options.stroke === false
      ? undefined
      : new Stroke({
          color: withOpacity(
            color,
            Number(options.opacity ?? 1) * (thin ? weight : 1)
          ),
          width: thin ? 1 : weight,
          lineCap: (options.lineCap ?? "round") as CanvasLineCap,
          lineJoin: (options.lineJoin ?? "round") as CanvasLineJoin,
          lineDash: dashArray,
        });
  // OpenLayers does not fill lines, as Leaflet polylines (fill: false).
  const fill =
    options.fill === false
      ? undefined
      : new Fill({
          color:
            options.fillPattern ??
            withOpacity(
              options.fillColor ?? color,
              Number(options.fillOpacity ?? defaultFillOpacity)
            ),
        });
  if (radius !== undefined) {
    return new Style({ image: new CircleStyle({ radius, stroke, fill }) });
  }
  return new Style({ stroke, fill });
}

type PointStyle = (
  rule: Rule | undefined,
  properties: Record<string, unknown>
) => Style | undefined;

/** The port of `getPointToLayer`: the first PointSymbolizer, or a label. */
function getPointStyle(
  doc: Document,
  options?: SldPathOptions
): PointStyle | undefined {
  // TODO: rule filter ?
  const graphicNode = select(
    "//se:PointSymbolizer/se:Graphic",
    doc,
    true
  ) as Node;
  if (graphicNode) {
    const pathOptions = getSvgParameterPathOptions(
      "./se:Mark/*/se:SvgParameter",
      graphicNode
    );
    const wellKnownName = getText("./se:Mark/se:WellKnownName", graphicNode);
    switch (wellKnownName) {
      case "circle": {
        const circleOptions: PathOptions = {
          ...pathOptions,
          radius: ratio(getNumber("./se:Size", graphicNode)),
          ...options,
        };
        // L.GeoJSON calls setStyle with the rule options on each circle
        // marker, so the rule options win over the marker options.
        const styles = new Map<Rule | undefined, Style>();
        return (rule) => {
          let style = styles.get(rule);
          if (!style) {
            const merged = {
              ...circleOptions,
              ...(rule?.options ?? noOptions),
            };
            style = toStyle(merged, merged.radius ?? 10);
            styles.set(rule, style);
          }
          return style;
        };
      }
      default:
        throw Error(`Unknown wellKnownName ${wellKnownName}`);
    }
  }
  const textSymbolizerNode = select("//se:TextSymbolizer", doc, true) as Node;
  if (textSymbolizerNode) {
    const property = getText("./se:Label/ogc:PropertyName", textSymbolizerNode);
    if (property) {
      const color = getText("./se:Fill/se:SvgParameter", textSymbolizerNode);
      const font = (name: string) =>
        getText(
          `./se:Font/se:SvgParameter[@name='${name}']`,
          textSymbolizerNode
        );
      const size = font("font-size");
      const fontText = [
        font("font-style"),
        font("font-weight"),
        size === undefined
          ? defaultFontSize
          : `${Math.round(Number(size) * 0.8)}px`,
        font("font-family") ?? defaultFontFamily,
      ]
        .filter((part) => part !== undefined)
        .join(" ");
      const fill = new Fill({ color: color ?? defaultTextColor });
      // One Style per label text: the same labels repeat on every frame.
      const styles = new Map<string, Style>();
      return (_, properties) => {
        const text = String(properties[property] ?? "");
        let style = styles.get(text);
        if (!style) {
          style = new Style({
            text: new TextStyle({ text, font: fontText, fill }),
          });
          styles.set(text, style);
        }
        return style;
      };
    }
  }
  return undefined;
}
