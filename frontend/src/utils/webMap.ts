import type { SldPathOptions } from "@/utils/ol/sld";
import { Color } from "@/utils/vuetify";
import { Feature } from "geojson";

/**
 * A tile grid, as the data gives it: the projection code and, for a tile
 * pyramid, its origin (top left), resolutions and bounds.
 */
export interface MapCrs {
  code: string;
  origin?: [number, number];
  resolutions?: number[];
  /** [minX, minY, maxX, maxY]: use `boundsOf`. */
  bounds?: [number, number, number, number];
}

/**
 * The bounds of two corners in any order, as [minX, minY, maxX, maxY]. The
 * data gives top left then bottom right: unsorted, the pyramid disappears.
 */
export function boundsOf(
  a: [number, number],
  b: [number, number]
): [number, number, number, number] {
  return [
    Math.min(a[0], b[0]),
    Math.min(a[1], b[1]),
    Math.max(a[0], b[0]),
    Math.max(a[1], b[1]),
  ];
}

/** An icon of a point, in CSS pixels. */
export interface IconOptions {
  iconUrl: string;
  iconSize?: [number, number];
  iconAnchor?: [number, number];
  popupAnchor?: [number, number];
}

export interface TileLayerOptions {
  attribution?: string;
  maxZoom?: number;
  maxNativeZoom?: number;
  opacity?: number;
  subdomains?: string;
  /** The tile y goes up from the bottom. */
  tms?: boolean;
}

export interface WmsOptions {
  layers?: string;
  format?: string;
  transparent?: boolean;
  version?: string;
  styles?: string;
  opacity?: number;
  attribution?: string;
}

/** The options of https://github.com/Leaflet/Leaflet.heat, which the heat map reproduces. */
export interface HeatLayerOptions {
  minOpacity?: number;
  maxZoom?: number;
  max?: number;
  radius?: number;
  blur?: number;
  gradient?: Record<number, string>;
}

export interface TileLayerProp {
  url: string;
  options?: TileLayerOptions;
}

// https://api3.geo.admin.ch/services/sdiservices.html#gettile
const swisstopoSubdomains = "0123456789";
const swisstopoAttribution =
  '&copy; <a target="_blank" rel="noopener noreferrer" href="https://www.swisstopo.admin.ch/en/home.html">swisstopo</a>';

export const tileLayerProps: Record<
  | "openStreetMap"
  | "swisstopo_pixelkarte_farbe"
  | "swisstopo_pixelkarte_grau"
  | "swisstopo_landeskarte_farbe"
  | "swisstopo_landeskarte_grau"
  | "swisstopo_photo"
  | "swisstopo_pixelkarte_farbe_2056"
  | "swisstopo_photo_2056",
  TileLayerProp
> = {
  openStreetMap: {
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    options: {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    },
  },
  swisstopo_pixelkarte_farbe: {
    url: "https://wmts{s}.geo.admin.ch/1.0.0/ch.swisstopo.pixelkarte-farbe/default/current/3857/{z}/{x}/{y}.jpeg",
    options: {
      attribution: swisstopoAttribution,
      maxZoom: 19,
      subdomains: swisstopoSubdomains,
    },
  },
  swisstopo_pixelkarte_grau: {
    url: "https://wmts{s}.geo.admin.ch/1.0.0/ch.swisstopo.pixelkarte-grau/default/current/3857/{z}/{x}/{y}.jpeg",
    options: {
      attribution: swisstopoAttribution,
      maxZoom: 19,
      subdomains: swisstopoSubdomains,
    },
  },
  swisstopo_landeskarte_farbe: {
    url: "https://wmts{s}.geo.admin.ch/1.0.0/ch.swisstopo.landeskarte-farbe-10/default/current/3857/{z}/{x}/{y}.png",
    options: {
      attribution: swisstopoAttribution,
      maxZoom: 19,
      subdomains: swisstopoSubdomains,
    },
  },
  swisstopo_landeskarte_grau: {
    url: "https://wmts{s}.geo.admin.ch/1.0.0/ch.swisstopo.landeskarte-grau-10/default/current/3857/{z}/{x}/{y}.png",
    options: {
      attribution: swisstopoAttribution,
      maxZoom: 19,
      subdomains: swisstopoSubdomains,
    },
  },
  swisstopo_photo: {
    url: "https://wmts{s}.geo.admin.ch/1.0.0/ch.swisstopo.swissimage-product/default/current/3857/{z}/{x}/{y}.jpeg",
    options: {
      attribution: swisstopoAttribution,
      maxZoom: 19, // 20
      subdomains: swisstopoSubdomains,
    },
  },
  swisstopo_pixelkarte_farbe_2056: {
    url: "https://wmts{s}.geo.admin.ch/1.0.0/ch.swisstopo.pixelkarte-farbe/default/current/2056/{z}/{x}/{y}.jpeg",
    options: {
      attribution: swisstopoAttribution,
      maxZoom: 27,
      subdomains: swisstopoSubdomains,
    },
  },
  swisstopo_photo_2056: {
    url: "https://wmts{s}.geo.admin.ch/1.0.0/ch.swisstopo.swissimage-product/default/current/2056/{z}/{x}/{y}.jpeg",
    options: {
      attribution: swisstopoAttribution,
      maxZoom: 27,
      subdomains: swisstopoSubdomains,
    },
  },
};

export interface MapGroupItem {
  id: string;
  zIndex: number;
  children: MapItem[];
}

interface MapItemOption {
  color?: Color;
  popup?: string | ((properties: Record<string, string>) => string | undefined);
  styleUrl?: string;
  pathOptions?: SldPathOptions;
  getIconOptions?: (feature: Feature) => IconOptions;
}

/** A layer of the map, as data: `toOlLayer` in utils/ol/layers.ts draws it. */
export abstract class MapItem {
  constructor(readonly option?: MapItemOption) {}

  get color(): Color | undefined {
    return this.option?.color;
  }

  get popup():
    | string
    | ((properties: Record<string, string>) => string | undefined)
    | undefined {
    return this.option?.popup;
  }

  get getIconOptions(): ((feature: Feature) => IconOptions) | undefined {
    return this.option?.getIconOptions;
  }

  async style(): Promise<string | undefined> {
    if (this.option?.styleUrl) {
      try {
        return await (await fetchOk(this.option.styleUrl)).text();
      } catch (e) {
        console.debug(e);
      }
    }
    return undefined;
  }

  abstract get mimeType(): string;
  abstract get filename(): string;
  abstract arrayBuffer(): Promise<ArrayBuffer>;
  abstract json<T>(): Promise<T>;
}

export class FileMapItem extends MapItem {
  constructor(
    public file: File,
    option?: MapItemOption
  ) {
    super(option);
  }

  get mimeType(): string {
    return this.file.type;
  }

  get filename(): string {
    return this.file.name;
  }

  arrayBuffer(): Promise<ArrayBuffer> {
    return this.file.arrayBuffer();
  }

  async json<T>(): Promise<T> {
    const text = await this.file.text();
    return JSON.parse(text);
  }
}

export class UrlMapItem extends MapItem {
  constructor(
    public url: string,
    option?: MapItemOption
  ) {
    super(option);
  }

  get mimeType(): string {
    // ponytail: only the types that toOlLayer handles.
    const extension = this.url.split(".").pop()?.toLowerCase() ?? "";
    return (
      { tif: "image/tiff", tiff: "image/tiff", zip: "application/zip" }[
        extension
      ] ?? ""
    );
  }

  get filename(): string {
    return this.url;
  }

  async arrayBuffer(): Promise<ArrayBuffer> {
    return (await fetchOk(this.url)).arrayBuffer();
  }

  async json<T>(): Promise<T> {
    return (await fetchOk(this.url)).json();
  }
}

export class TileMapItem extends UrlMapItem {
  constructor(
    url: string,
    readonly options?: TileLayerOptions,
    readonly crs?: MapCrs
  ) {
    super(url);
  }
}

export class WmsMapItem extends UrlMapItem {
  constructor(
    url: string,
    readonly options: WmsOptions
  ) {
    super(url);
  }
}

export class HeatmapMapItem extends UrlMapItem {
  constructor(
    geojsonUrl: string,
    readonly latitude = "lat",
    readonly longitude = "lng",
    readonly options?: HeatLayerOptions
  ) {
    super(geojsonUrl);
  }
}

export interface BaseLayer extends TileLayerProp {
  name: string;
  visible: boolean;
  crs?: MapCrs;
}

export interface ColorScale {
  colorMin: string;
  colorMax: string;
  valueMin: number;
  valueMax: number;
}

// fetch resolves on HTTP errors such as 404, so this throws for them.
export async function fetchOk(url: string): Promise<Response> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${response.status} ${url}`);
  }
  return response;
}
