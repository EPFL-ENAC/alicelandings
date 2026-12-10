// The layers, legends and map setup of the Plhebicite view.
import { swissOrigin, swissResolutions } from "@/utils/ol/projection";
import type { SldPathOptions } from "@/utils/ol/sld";
import { getBooleanFromString } from "@/utils/utils";
import {
  BaseLayer,
  boundsOf,
  HeatLayerOptions,
  IconOptions,
  MapCrs,
  TileLayerOptions,
  tileLayerProps,
} from "@/utils/webMap";
import { Feature } from "geojson";

export type CategoryId = "mapping" | "atlas" | "participative" | "environment";

export interface Category {
  id: CategoryId;
  name: string;
  description: string;
  layers: Layer[];
}

export interface Layer {
  name: string;
  items?: LayerItem[];
  selected?: boolean;
  disabled?: boolean;
  children?: Layer[];
}

export type LayerItem = UrlLayerItem | TileLayerItem | HeatmapLayerItem;

export interface UrlLayerItem {
  type: "url";
  url: string;
  popup?: string | ((properties: Record<string, string>) => string | undefined);
  style?: boolean | string;
  options?: SldPathOptions;
  getIconOptions?: (feature: Feature) => IconOptions;
}
export interface TileLayerItem {
  type: "tile";
  url: string;
  options?: TileLayerOptions;
  crs?: MapCrs;
}
export interface HeatmapLayerItem {
  type: "heatmap";
  url: string;
  latitude?: string;
  longitude?: string;
  options?: HeatLayerOptions;
}

export function getDataUrl(path: string): string {
  return `${import.meta.env.VITE_DATA_URL}/${path}`;
}

function getInterviewChildren(id: string, voiceCallout = true): Layer[] {
  return [
    {
      name: "Voix",
      items: [
        ...(voiceCallout
          ? [
              {
                type: "url",
                url: `interview/voix/int_${id}_voices_callout.geojson`,
                style:
                  "interview/voix/symbol/symbol_constellation_voices_callout.sld",
              } as LayerItem,
            ]
          : []),
        {
          type: "url",
          url: `interview/voix/int_${id}_voices_pts.geojson`,
          popup: "Text Content",
          getIconOptions: function (feature: Feature): IconOptions {
            const properties = feature.properties as Record<string, string>;
            const farAway = properties["far_away"];
            const popupAnchor: [number, number] = [186, 0];
            switch (farAway) {
              case "false":
                return {
                  iconUrl: "img/legends/voices.png",
                  iconSize: [40, 40],
                  popupAnchor: popupAnchor,
                };
              case "in":
                return {
                  iconUrl: "img/legends/voices-in.svg",
                  iconSize: [20, 20],
                  popupAnchor: popupAnchor,
                };
              case "out":
                return {
                  iconUrl: "img/legends/voices.png",
                  iconSize: [20, 20],
                  popupAnchor: popupAnchor,
                };
            }
            let size = 64;
            if (getBooleanFromString(properties["_LOC_Far a"])) {
              size = 32;
            } else if (getBooleanFromString(properties["_LOC_Gener"])) {
              size = 16;
            }
            return {
              iconUrl: "img/legends/voices.png",
              iconSize: [size, size],
              popupAnchor: popupAnchor,
            };
          },
        },
      ],
    },
    {
      name: "Parcours",
      items: [
        {
          type: "url",
          url: `interview/parcours/int_${id}_parcours.geojson`,
          style: true,
        },
      ],
    },
    {
      name: "Constellation",
      items: [
        {
          type: "url",
          url: `interview/constellation/${id}/metadata.json`,
        },
      ],
    },
    {
      name: "Horizons",
      items: [
        {
          type: "tile",
          url: `interview/horizons/int_${id}_horizons/{z}/{x}/{y}.png`,
          crs: {
            code: "EPSG:2056",
            origin: [2493710.47854159307, 1121568.0334584068],
            resolutions: [
              27.0666760742400001, 13.5333380371200001, 6.76666901856000003,
              3.38333450928000001, 1.69166725464000001, 0.845833627320000003,
              0.422916813660000002,
            ],
            bounds: boundsOf(
              [2493710.47854159307, 1121568.0334584068],
              [2499704.47854159633, 1115574.03345840354]
            ),
          },
        },
      ],
    },
  ];
}
function getAtlasChildren(
  id: string,
  name: string,
  voices: {
    name: string;
    id: string;
  }[],
  option?: {
    cadreType?: "url" | "tile" | "all";
    figureType?: "url" | "tile" | "none";
    figure?: string[];
  }
): Layer[] {
  const cadreType = option?.cadreType ?? "tile";
  const figureType = option?.figureType ?? "tile";
  const figure = option?.figure ?? [""];
  const cadreItems: LayerItem[] = [];
  if (cadreType === "url" || cadreType === "all") {
    cadreItems.push({
      type: "url",
      url: `atlas/cadre/${id}/metadata.json`,
    });
  }
  if (cadreType === "tile" || cadreType === "all") {
    cadreItems.push({
      type: "tile",
      url: `atlas/cadre/atlas_${id}_${name}_cadre/{z}/{x}/{y}.png`,
      crs: {
        code: "EPSG:2056",
        origin: [2491284.74821705418, 1123583.5241703114],
        resolutions: [
          72.1788214780160047, 36.0894107390080023, 18.0447053695040012,
          9.02235268475200058, 4.51117634237600029, 2.25558817118800015,
          1.12779408559400007, 0.563897042797000037,
        ],
        bounds: boundsOf(
          [2491284.74821705418, 1123583.5241703114],
          [2501274.74822724564, 1113593.5241601197]
        ),
      },
    });
  }
  const figureItems: LayerItem[] = [];
  if (figureType === "url") {
    figureItems.push(
      ...figure.map(
        (suffix) =>
          ({
            type: "url",
            url: `atlas/figure/atlas_${id}_${name}${suffix}_figure.geojson`,
            style: true,
          }) as LayerItem
      )
    );
  }
  if (figureType === "tile") {
    figureItems.push({
      type: "tile",
      url: `atlas/figure/atlas_${id}_${name}_figure/{z}/{x}/{y}.png`,
      crs: {
        code: "EPSG:2056",
        origin: [2491284.74821705418, 1123583.5241703114],
        resolutions: [
          72.1788214780160047, 36.0894107390080023, 18.0447053695040012,
          9.02235268475200058, 4.51117634237600029, 2.25558817118800015,
          1.12779408559400007, 0.563897042797000037,
        ],
        bounds: boundsOf(
          [2491284.74821705418, 1123583.5241703114],
          [2501274.74822724564, 1113593.5241601197]
        ),
      },
    });
  }
  return [
    {
      name: "Voix",
      children: voices.map((voice) => ({
        name: voice.name,
        items: [
          {
            type: "url",
            url: `atlas/voix/${id}_${name}/atlas_${id}_${name}_${voice.id}.geojson`,
            style: `atlas/voix/${id}_${name}/atlas_${id}_${name}_voices.sld`,
            options: {
              fillOpacity: 0.66,
            },
            popup: function (
              properties: Record<string, string>
            ): string | undefined {
              return `<b>${voice.name}</b>

                ${properties["Text Content"]}`;
            },
          },
        ],
      })),
    },
    ...(figureItems.length > 0
      ? [
          {
            name: "Figures",
            items: figureItems,
          } as Layer,
        ]
      : []),
    {
      name: "Cadre",
      items: cadreItems,
    },
  ];
}

const visitReason = "Quelle raison / activité vous y amène ?";

// The layers of one district of the participative mapping. The folder and
// file names on the CDN all start with the district id.
function getDistrictChildren(id: string): Layer[] {
  const geojson = (path: string): LayerItem => ({
    type: "url",
    url: `${id}/${path}.geojson`,
    style: `${id}/${path}.sld`,
  });
  // A bulk export of QGIS (mixed lines and polygons) with its label layer.
  const bulk = (folder: string): LayerItem[] => [
    { type: "url", url: `${id}/${folder}/bulk_export/metadata.json` },
    // One label file on the CDN does not follow the naming of the others.
    id === "cointrin" && folder === "lieux_vecus"
      ? {
          type: "url",
          url: "cointrin/lieux_vecus/cointrin_label_lieux_vecus.geojson",
          style: "cointrin/lieux_vecus/cointrin_lieux_vecus_etiquette.sld",
        }
      : geojson(`${folder}/${id}_${folder}_etiquette`),
  ];
  return [
    { name: "Limites", items: [geojson(`limites/${id}_limites`)] },
    {
      name: "Itinéraires",
      children: [
        { name: "Piétons", items: [geojson(`parcours/${id}_parcours_pieton`)] },
        { name: "Cyclables", items: [geojson(`parcours/${id}_parcours_velo`)] },
      ],
    },
    {
      name: "Voix",
      items: [
        {
          type: "url",
          url: `${id}/voix/${id}_voix.geojson`,
          popup: (properties) => properties[visitReason] || undefined,
          getIconOptions: (feature: Feature): IconOptions =>
            (feature.properties as Record<string, string>)[visitReason]
              ? {
                  iconUrl: "img/legends/voices.png",
                  iconSize: [36, 36],
                  popupAnchor: [186, 0],
                }
              : { iconUrl: "img/legends/voices.png", iconSize: [0, 0] },
        },
      ],
    },
    { name: "Symboles", items: bulk("symboles") },
    { name: "Lieux vécus", items: bulk("lieux_vecus") },
  ];
}

export const baseLayers: BaseLayer[] = [
  {
    name: "None swisstopoCrs",
    url: "",
    visible: true,
    options: {
      maxZoom: 27,
    },
    // The swisstopo WMTS grid.
    crs: {
      code: "EPSG:2056",
      origin: swissOrigin,
      resolutions: swissResolutions,
    },
  },
];
export const center: [number, number] = [46.2107, 6.0946];
export const minZoom = 20;
export const maxZoom = 26;
export const dems: string[] = [
  "general/dem_altitude/swisssurface3d-raster_2019_merged.tif",
].map((filename) => getDataUrl(filename));
export const categories: Category[] = [
  {
    id: "mapping",
    name: "Cartographie affective de Vernier",
    description:
      "Ces cartographies affectives représentent l'espace urbain vécu dans Vernier à travers quinze entretiens réalisés avec des habitant.e.s nous guidant à travers la commune.",
    layers: [
      {
        name: "01 La forêt tropicale",
        children: getInterviewChildren("01"),
      },
      {
        name: "02 L'envers des citernes",
        children: getInterviewChildren("02"),
      },
      {
        name: "03 Une barrière bleue",
        children: getInterviewChildren("03"),
      },
      {
        name: "04 Passages secrets",
        children: getInterviewChildren("04"),
      },
      {
        name: "05 Archipels et deltas",
        children: getInterviewChildren("05"),
      },
      {
        name: "06 Territoires DOM-TOM",
        children: getInterviewChildren("06"),
      },
      {
        name: "07 Jeux de pistes",
        children: getInterviewChildren("07"),
      },
      {
        name: "08 Au plateau des pins",
        children: getInterviewChildren("08"),
      },
      {
        name: "09 Sous les pavés, la Cité",
        children: getInterviewChildren("09", false),
      },
      {
        name: "10 Le nom des rues",
        children: getInterviewChildren("10"),
      },
      {
        name: "11 Une histoire de cailloux",
        children: getInterviewChildren("11"),
      },
      {
        name: "12 L'invention d'une ritournelle",
        children: getInterviewChildren("12", false),
      },
      {
        name: "13 La campagne Naville",
        children: getInterviewChildren("13"),
      },
      {
        name: "14 Le coin de terre",
        children: getInterviewChildren("14"),
      },
      {
        name: "15 Là où l'on revient",
        children: getInterviewChildren("15"),
      },
    ],
  },
  {
    id: "atlas",
    name: "Atlas des paysages de mobilité",
    description:
      "Cet Atlas, organisé selon dix grands thèmes et presque cinquante sous-thèmes, recueille une série de voix (citations) sur la relation entre mobilité et environnement. Ces cartes sont constituées autant de témoignages de citoyen.ne.s, que de sources historiques et d’analyses géographiques. ",
    layers: [
      {
        name: "Attachement au lieu et étendue spatiale",
        children: getAtlasChildren("01", "attachment", [
          {
            name: "Attachement",
            id: "attachment",
          },
          {
            name: "Lieux familiers (et affectionnés)",
            id: "familiar",
          },
          {
            name: "Spatialités étendues",
            id: "extended_spatialities",
          },
          {
            name: "Toponymes",
            id: "toponymes",
          },
          {
            name: "Voisinage",
            id: "voisinage",
          },
        ]),
      },
      {
        name: "Identité de la commune",
        children: getAtlasChildren("02", "identity", [
          {
            name: "Identité générale de la commune",
            id: "of_commune",
          },
          {
            name: "Appartenance et appropriation",
            id: "appartenance",
          },
          {
            name: "Paysage et patrimoine culturel",
            id: "patrimoine",
          },
        ]),
      },
      {
        name: "Imaginaires et savoirs oraux",
        children: getAtlasChildren("03", "imaginary", [
          {
            name: "Expressions, histoires et mystères",
            id: "expressions",
          },
          {
            name: "Images, analogies et métaphores",
            id: "analogies",
          },
          {
            name: "Spéculations et futures",
            id: "speculations",
          },
          {
            name: "Lieux imaginaires",
            id: "places",
          },
        ]),
      },
      {
        name: "Expériences de mobilité",
        children: [
          {
            name: "Analyses",
            children: [
              {
                name: "Accessibilité",
                items: [
                  {
                    type: "tile",
                    url: "atlas/analyses/mobility_index/20220614_hexa_range_code_grid_tot_vn_2056_v17_shp_df_weighted_20210917_ALL/{z}/{x}/{y}.png",
                    crs: {
                      code: "EPSG:2056",
                      origin: [2493617.3434664933, 1120234.04876646609],
                      resolutions: [
                        24.8222344368640009, 12.4111172184320004,
                        6.20555860921600022, 3.10277930460800011,
                        1.55138965230400006,
                      ],
                      bounds: boundsOf(
                        [2493617.3434664933, 1120234.04876646609],
                        [2499058.06697712326, 1116386.60242875223]
                      ),
                    },
                  },
                ],
              },
              {
                name: "Facilitateurs",
                items: [
                  {
                    type: "heatmap",
                    url: "atlas/analyses/facilitators_obstacles/geojson_facilitateurs_20220622_tot_selection.geojson",
                    latitude: "latitude",
                    longitude: "longitude",
                  },
                  {
                    type: "url",
                    url: "atlas/analyses/facilitators_obstacles/geojson_facilitateurs_20220622_tot_selection.geojson",
                    style:
                      "atlas/analyses/facilitators_obstacles/20220627_facilitators_circles.sld",
                    popup: function (
                      properties: Record<string, string>
                    ): string | undefined {
                      return `<b>De quoi s'agit-il?</b>
                    ${properties["what"]}

                    <b>En quoi aide-t-il à la mobilité?</b>
                    ${properties["why"]}`;
                    },
                    // getIconOptions: function (): IconOptions {
                    //   return {
                    //     iconUrl: "img/legends/blank.svg",
                    //     iconSize: [16, 16],
                    //   };
                    // },
                  },
                ],
              },
              {
                name: "Obstacles",
                items: [
                  {
                    type: "heatmap",
                    url: "atlas/analyses/facilitators_obstacles/geojson_obstacles_20220622_tot_selection.geojson",
                    latitude: "latitude",
                    longitude: "longitude",
                    options: {
                      gradient: {
                        0.2: "blue",
                        0.4: "purple",
                        0.6: "orange",
                        1: "red",
                      },
                    },
                  },
                  {
                    type: "url",
                    url: "atlas/analyses/facilitators_obstacles/geojson_obstacles_20220622_tot_selection.geojson",
                    // style:
                    //   "atlas/analyses/facilitators_obstacles/20220627_obstacles_cross.sld",
                    popup: function (
                      properties: Record<string, string>
                    ): string | undefined {
                      return `<b>De quoi s'agit-il?</b>
                    ${properties["what"]}

                    <b>En quoi entrave-t-il la mobilité?</b>
                    ${properties["why"]}`;
                    },
                    getIconOptions: function (): IconOptions {
                      return {
                        iconUrl: "img/legends/blank.svg",
                        iconSize: [16, 16],
                      };
                    },
                  },
                ],
              },
            ],
          },
          ...getAtlasChildren("04", "mobility", [
            {
              name: "Mobilité",
              id: "gen",
            },
            {
              name: "Rythmes et occurrences",
              id: "rythm",
            },
            {
              name: "Routes et chemins",
              id: "roads",
            },
            {
              name: "(Des)orientations",
              id: "orientation",
            },
            {
              name: "Lieux impopulaires",
              id: "unpopular_places",
            },
          ]),
        ],
      },
      {
        name: "Dimensions non visuelles",
        children: getAtlasChildren(
          "05",
          "non_visual",
          [
            {
              name: "Attention au paysage",
              id: "awareness",
            },
            {
              name: "Son et olfaction",
              id: "senses",
            },
          ],
          {
            figureType: "none",
          }
        ),
      },
      {
        name: "Mémoire et temporalités plurielles",
        children: getAtlasChildren("06", "memory", [
          {
            name: "Mémoire",
            id: "memory",
          },
          {
            name: "Réalité plurielle et frictions",
            id: "friction",
          },
          {
            name: "Lieux disparus et traces",
            id: "traces",
          },
          {
            name: "Transformations et mutations",
            id: "mutations",
          },
          {
            name: "Temporalités plurielles",
            id: "plural",
          },
        ]),
      },
      {
        name: "Bien-être et perception des risques",
        children: getAtlasChildren("07", "risk", [
          {
            name: "Nuisances",
            id: "nuisances",
          },
          {
            name: "Perception des risques",
            id: "perception",
          },
          {
            name: "Bien-être (et mal-être)",
            id: "wellbeing",
          },
        ]),
      },
      {
        name: "Pratiques situées",
        children: getAtlasChildren("08", "situated", [
          {
            name: "Paysage animé",
            id: "landscape",
          },
          {
            name: "Rituels et habitudes",
            id: "rituals",
          },
          {
            name: "Pratiques situées",
            id: "practices",
          },
        ]),
      },
      {
        name: "Territorialité",
        children: getAtlasChildren("09", "territoriality", [
          {
            name: "Infrastructures et industries (fantômes)",
            id: "ghosted",
          },
          {
            name: "Interfaces et sols communs",
            id: "interfaces",
          },
          {
            name: "Archipel et micro-territoires",
            id: "archipel",
          },
          {
            name: "Centrifuge et centripète",
            id: "centrifuge",
          },
          {
            name: "Continuité et discontinuité",
            id: "continuity",
          },
          {
            name: "Îles inaccessibles",
            id: "islands",
          },
          {
            name: "Frontières et limites",
            id: "borders",
          },
          {
            name: "Territoires inexplorés",
            id: "uncharted",
          },
          {
            name: "Matérialités (attention aux détails)",
            id: "materialities",
          },
          {
            name: "Qualité spatiale",
            id: "spatial_quality",
          },
        ]),
      },
      {
        name: "Écologies politiques",
        children: getAtlasChildren("10", "political", [
          {
            name: "Sphère politique",
            id: "realms",
          },
          {
            name: "Promoteurs, investisseurs et densification",
            id: "promotors",
          },
          {
            name: "Propriété (privé/public)",
            id: "property",
          },
          {
            name: "Savoirs-faire, initiatives et résistances",
            id: "savoirfaires",
          },
          {
            name: "Panorama social",
            id: "social",
          },
        ]),
      },
    ],
  },
  {
    id: "participative",
    name: "Cartographie participative",
    description:
      "Cette cartographie participative est en cours de construction.",
    layers: [
      ["aire_libellules", "01 Aïre et Libellules"],
      ["avanchets", "02 Avanchets"],
      ["chatelaine", "03 Châtelaine"],
      ["cointrin", "04 Cointrin"],
      ["etang", "05 L'Étang"],
      ["lignon", "06 Lignon"],
      ["village", "07 Vernier-Village"],
    ].map(([id, name]) => ({ name, children: getDistrictChildren(id) })),
  },
  {
    id: "environment",
    name: "Contextes et fonds de carte",
    description:
      "Les supports de carte facilitent la lecture du territoire. Cependant ils tendent à figer ce même territoire en des images conventionnelles et bien souvent administratives ou routières. C’est pourquoi chaque chapitre propose différentes couches de cartes à tester par vous-même. <br>Vous trouverez dans cette section des cartes plus générales pour vous situer facilement.",
    layers: [
      {
        name: "Fond de carte ALICE",
        items: [
          {
            type: "tile",
            url: "general/basemap/general_basemap/{z}/{x}/{y}.png",
            crs: {
              code: "EPSG:2056",
              origin: [2491284.60725472914, 1123583.6651326362],
              resolutions: [
                54.1325883203840021, 27.0662941601920011, 13.5331470800960005,
                6.76657354004800027, 3.38328677002400013, 1.69164338501200007,
                0.845821692506000034,
              ],
              bounds: boundsOf(
                [2491284.60725472914, 1123583.6651326362],
                [2501274.60726491734, 1113593.66512244777]
              ),
            },
          },
        ],
      },
      {
        name: "Carte Nationale",
        items: [
          {
            type: "tile",
            ...tileLayerProps.swisstopo_pixelkarte_farbe_2056,
          },
        ],
      },
      {
        name: "Photo aérienne",
        items: [{ type: "tile", ...tileLayerProps.swisstopo_photo_2056 }],
      },
      {
        name: "Grille kilométrique",
        items: [
          {
            type: "url",
            url: "general/grid/general_grid_km.geojson",
            style: true,
          },
        ],
      },
    ],
  },
];
export const lasiglegendItems: { color: string; text: string }[] = [
  {
    color: "#1a9641",
    text: "0.000 - 0.077 : Espace particulièrement favorable à la mobilité piétonne",
  },
  {
    color: "#a6d96a",
    text: "0.077 - 0.223 : Espace modérément favorable à la mobilité piétonne",
  },
  {
    color: "#ffffc0",
    text: "0.223 - 0.373 : Espace neutre en termes de mobilité piétonne",
  },
  {
    color: "#fdae61",
    text: "0.373 - 0.596 : Espace modérément défavorable à la mobilité piétonne",
  },
  {
    color: "#d7191c",
    text: "0.596 - 1.000 : Espace particulièrement défavorable à la mobilité piétonne",
  },
];
