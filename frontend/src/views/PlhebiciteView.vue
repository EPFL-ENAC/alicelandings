<script setup lang="ts">
import ColorBox from "@/components/ColorBox.vue";
import LegendItem from "@/components/LegendItem.vue";
import LegendSource from "@/components/LegendSource.vue";
import SimpleDialog from "@/components/SimpleDialog.vue";
import VimeoPlayer from "@/components/VimeoPlayer.vue";
import { Metadata } from "@/models/qgis";
import { useAppStore } from "@/stores/app";
import { TreeviewItem } from "@/utils/vuetify";
import {
  fetchOk,
  HeatmapMapItem,
  MapGroupItem,
  MapItem,
  TileMapItem,
  UrlMapItem,
} from "@/utils/webMap";
import {
  baseLayers,
  categories,
  CategoryId,
  center,
  dems,
  getDataUrl,
  lasiglegendItems,
  Layer,
  LayerItem,
  maxZoom,
  minZoom,
} from "@/views/plhebiciteData";
import {
  mdiFullscreen,
  mdiFullscreenExit,
  mdiInformationOutline,
  mdiMenu,
  mdiSquare,
  mdiSquareOutline,
} from "@mdi/js";
import { defineAsyncComponent, onMounted, ref, shallowRef, watch } from "vue";

const appStore = useAppStore();
// The map code (OpenLayers) and the map data are the largest downloads of the
// page. They start after the browser painted the welcome text, so that they
// do not compete with it.
const OlMap = defineAsyncComponent(() => import("@/components/OlMap.vue"));
const mapStarted = ref<boolean>(false);
onMounted(() => {
  const start = (): void => {
    mapStarted.value = true;
  };
  // Two frames: the first one paints the page with the welcome dialog.
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      if ("requestIdleCallback" in window) {
        window.requestIdleCallback(start, { timeout: 1000 });
      } else {
        setTimeout(start, 200);
      }
    })
  );
});
// What OlMap.vue exposes.
const webMap = ref<{
  deleteLayer(id: string): void;
  getLayers(): { id: string; zIndex: number }[];
  moveLayerToFront(id: string): void;
}>();
const zoom = ref<number>(22);
// shallowRef: the items hold class instances, which need not become reactive.
const selectedTreeviewItems = shallowRef<TreeviewItem<Layer>[][]>([]);
const openedCategoryIds = ref<CategoryId[]>(["mapping"]);
// A chapter builds its tree view (up to 100 check boxes) when it opens for
// the first time, and keeps it after that. Four trees at the start cost more
// script time than all the map data.
const builtCategoryIds = ref<Set<CategoryId>>(new Set(openedCategoryIds.value));
watch(openedCategoryIds, (ids) =>
  ids.forEach((id) => builtCategoryIds.value.add(id))
);
const mapItems = shallowRef<MapGroupItem[]>([]);
const selectedCategoryId = ref<CategoryId>("mapping");
const lastSelectedLayerIds = ref<Set<string>>(new Set());
const lastSelectedLayerId = ref<string>("");
const fullscreen = ref<boolean>(false);

async function getMapItem(layerItem: LayerItem): Promise<MapItem[]> {
  if (!/^https?:\/\//.test(layerItem.url)) {
    layerItem.url = getDataUrl(layerItem.url);
  }
  switch (layerItem.type) {
    case "url": {
      if (layerItem.url.endsWith("metadata.json")) {
        const metadata: Metadata = await (await fetchOk(layerItem.url)).json();
        const prefix = layerItem.url.replace("metadata.json", "");
        return metadata.layers.map(
          (layer) =>
            new UrlMapItem(prefix + layer.geojson, {
              styleUrl: prefix + layer.sld,
              pathOptions: layerItem.options,
            })
        );
      } else {
        const styleUrl = layerItem.style
          ? typeof layerItem.style === "string"
            ? getDataUrl(layerItem.style)
            : layerItem.url.replace(/\.[^/.]+$/, ".sld")
          : undefined;
        return [
          new UrlMapItem(layerItem.url, {
            styleUrl: styleUrl,
            pathOptions: layerItem.options,
            popup: layerItem.popup,
            getIconOptions: layerItem.getIconOptions,
          }),
        ];
      }
    }
    case "tile": {
      return [new TileMapItem(layerItem.url, layerItem.options, layerItem.crs)];
    }
    case "heatmap":
      return [
        new HeatmapMapItem(
          layerItem.url,
          layerItem.latitude,
          layerItem.longitude,
          layerItem.options
        ),
      ];
    default:
      throw new Error("Expected type");
  }
}
function getTreeviewItems(
  layers: Layer[],
  idPrefix: string,
  predicate: (layer: Layer) => boolean = () => true,
  parents: Layer[] = []
): TreeviewItem<Layer>[] {
  return layers.filter(predicate).map((layer) => {
    const parentLayers = [...parents, layer];
    const children = layer.children
      ? getTreeviewItems(layer.children, idPrefix, predicate, parentLayers)
      : undefined;
    const parentNames = parentLayers.map((parent) => parent.name);
    parentNames.unshift(idPrefix);
    const id = parentNames.join("/");
    const disabled =
      layer.disabled ||
      (!layer.items && (children?.every((child) => child.disabled) ?? true));
    return {
      id: id,
      name: layer.name,
      value: layer,
      children: children,
      disabled: disabled,
    };
  });
}
function selectItems(index: number, items: TreeviewItem<Layer>[]): void {
  selectedTreeviewItems.value = categories.map((_, i) =>
    i === index ? items : (selectedTreeviewItems.value[i] ?? [])
  );
}
function openCategory(ids: unknown): void {
  const id = (ids as CategoryId[])[0];
  if (id && id !== selectedCategoryId.value) {
    selectedCategoryId.value = id;
    switch (id) {
      case "mapping":
        selectItems(1, []);
        break;
      case "atlas":
        selectItems(0, []);
        break;
    }
  }
}
function clickLayer(index: number, items: unknown): void {
  selectItems(index, items as TreeviewItem<Layer>[]);
  const selectedLayerIds = selectedTreeviewItems.value
    .flat()
    .map((item) => item.id);
  let newIds = new Set(
    selectedLayerIds.filter((id) => !lastSelectedLayerIds.value.has(id))
  );
  lastSelectedLayerIds.value = new Set(selectedLayerIds);
  while (newIds.size > 1) {
    const index = Math.max(
      ...Array.from(newIds).map((id) => id.lastIndexOf("/"))
    );
    newIds = new Set(Array.from(newIds).map((id) => id.substring(0, index)));
  }
  if (newIds.size > 0) {
    lastSelectedLayerId.value = newIds.values().next().value ?? "";
  }
}

const treeviewItems = categories.map((category) =>
  getTreeviewItems(category.layers, category.id)
);
function getLeaves(item: TreeviewItem<Layer>): TreeviewItem<Layer>[] {
  return item.children ? item.children.flatMap(getLeaves) : [item];
}
function getTreeviewItemProps(item: Record<string, unknown>) {
  return { disabled: item.disabled };
}

// One layer of the first chapter is on at the start. Chosen here and not in
// onMounted, so that the page renders once and not twice.
const preselectedLayers = categories[0].layers;
preselectedLayers[
  Math.floor(Math.random() * preselectedLayers.length)
].selected = true;
selectedTreeviewItems.value = treeviewItems.map((items) =>
  // The tree view takes leaf items only: select the leaves of the layer.
  items.filter((item) => item.value.selected).flatMap(getLeaves)
);

watch(fullscreen, () => window.dispatchEvent(new Event("resize")));
watch(
  selectedTreeviewItems,
  async (value) => {
    // The draw order is the order of the selection: the first item is on
    // top. The index gives it, and not a counter that each item reads after
    // its own files are ready: the order then changed with the load time.
    const items: MapGroupItem[] = await Promise.all(
      value
        .flat()
        .flatMap((item) => item.children ?? [item])
        .map(async (item, index) => {
          const mapItems = await Promise.all(
            (item.value.items ?? [])
              .filter((layerItem): layerItem is LayerItem => !!layerItem)
              .map((layerItem) => getMapItem(layerItem))
          ).then((items) => items.flat());
          return {
            id: item.id,
            zIndex: -index,
            children: mapItems,
          } as MapGroupItem;
        })
    );
    items.push({
      id: "repere",
      zIndex: -items.length,
      children: [
        new UrlMapItem(
          getDataUrl("general/repere/general_background_repere.geojson"),
          {
            styleUrl: getDataUrl(
              "general/repere/general_background_repere.sld"
            ),
          }
        ),
      ],
    });
    mapItems.value = items;
  },
  { immediate: true }
);
</script>

<template>
  <div class="d-flex flex-column full-height text-justify">
    <div class="d-flex flex-row align-center ma-3">
      <div class="flex-grow-1">
        <h1>Un atlas des paysages de mobilité à Vernier</h1>
        <span class="text-subtitle-1">
          Vers une lecture affective de l’espace de la Commune de Vernier,
          Genève
        </span>
      </div>
      <a
        href="https://epfl.ch"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="EPFL"
      >
        <v-img
          src="/logo/EPFL_Logo_184X53.svg"
          alt="EPFL"
          height="50px"
          width="100px"
        />
      </a>
      <v-btn
        icon
        variant="text"
        color="primary"
        class="ml-3"
        :aria-label="fullscreen ? 'Quitter le plein écran' : 'Plein écran'"
        @click="fullscreen = !fullscreen"
      >
        <v-icon
          size="40"
          :icon="fullscreen ? mdiFullscreenExit : mdiFullscreen"
        />
      </v-btn>
      <v-btn
        icon
        variant="text"
        color="primary"
        class="ml-3"
        aria-label="Menu"
        @click="appStore.toggleAppBar"
      >
        <v-icon size="40" :icon="mdiMenu" />
      </v-btn>
    </div>
    <v-divider />
    <div class="flex-grow-1 d-flex flex-row">
      <div v-if="!fullscreen" class="d-flex flex-column">
        <div class="flex-even">
          <v-list
            v-model:opened="openedCategoryIds"
            density="compact"
            open-strategy="single"
            width="330"
            height="100%"
            role="presentation"
            @update:opened="openCategory"
          >
            <v-list-group
              v-for="(item, index) in categories"
              :key="index"
              :value="item.id"
            >
              <template #activator="{ props: activatorProps }">
                <v-list-item
                  v-bind="activatorProps"
                  role="button"
                  :aria-selected="undefined"
                >
                  <v-list-item-title class="font-weight-black">
                    <h3 aria-level="2">{{ item.name }}</h3>
                  </v-list-item-title>
                </v-list-item>
              </template>
              <!-- eslint-disable-next-line vue/no-v-html -->
              <p class="mx-3" v-html="item.description" />
              <v-treeview
                v-if="builtCategoryIds.has(item.id)"
                :model-value="selectedTreeviewItems[index]"
                density="compact"
                :items="treeviewItems[index]"
                item-title="name"
                item-value="id"
                :item-props="getTreeviewItemProps"
                :false-icon="mdiSquareOutline"
                :true-icon="mdiSquare"
                :indeterminate-icon="mdiSquare"
                return-object
                selectable
                select-strategy="classic"
                selected-color="secondary"
                @update:model-value="clickLayer(index, $event)"
              />
            </v-list-group>
          </v-list>
        </div>
        <v-divider />
        <div class="d-flex">
          <simple-dialog class="flex-even" aria-label="Infos">
            <template #activator="{ props: activatorProps }">
              <v-btn
                v-bind="activatorProps"
                class="flex-even btn-left"
                variant="text"
              >
                Infos
              </v-btn>
            </template>
            <template #default>
              <h1>INFOS _________________________________</h1>
              <br />
              <h2>Le projet Plhebicite</h2>
              <p>
                Ce projet, fruit d'une collaboration entre ALICE (Atelier de la
                Conception de l'Espace) et LASIG (Laboratoire des Systèmes
                d'Information Géographique), aborde le changement climatique
                sous l'angle de l'infrastructure paysagère en tant que solution
                basée sur la nature capable de relier la connectivité urbaine,
                la mobilité active et la santé et le bien-être psychophysiques.
                Le paysage urbain joue un rôle infrastructurel clé, en soutenant
                et en rendant possibles différentes pratiques et comportements,
                et peut donc être instrumentalisé pour aborder l'interrelation
                complexe entre espace, mobilité et santé dans la ville
                contemporaine. Ce rôle est étudié en combinant l'approche de
                LASIG sur les systèmes d'information géographique et la
                modélisation territoriale avec l'approche sensible d'ALICE sur
                l'espace urbain, l'infrastructure paysagère et les pratiques de
                mobilité, et appliqué à la commune de Vernier (GE).
                <a
                  href="https://www.epfl.ch/schools/enac/les-defis-du-developpement-durable/clusters-fr/enac-interdisciplinary-cluster-grants-fr/enac-cluster-grants-selected-projects-2020/planning-for-healthier-and-biodiverse-cities-%e2%80%a8linking-neighbourhoods-through-active-mobility-and-landscape-infrastructure/"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Link
                </a>
              </p>
              <h2>Partenaires</h2>
              <p>
                Commune de Vernier<br />
                Office de l'urbanisme du canton de Genève<br />
                Hélène Mariéthoz<br />
                <a
                  href="https://www.epfl.ch/schools/enac/about/data-at-enac/enac-it4research/"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  ENAC-IT4R
                </a>
              </p>
              <h2>Remerciements</h2>
              <p>
                Nous remercions les nombreuses personnes qui nous ont aidé au
                cours de la recherche, qui ont participé aux différentes phases
                et rendu ce projet possible. Un merci particulier aux
                habitant.e.s de la commune nous ayant guidé à travers Vernier
                durant les entretiens en marchant.<br />
                Nous remercions également à Vernier : le Service de la Cohésion
                Sociale, les Contrats de Quartiers, les personnes rencontrées
                dans des associations, le Service de la Culture et
                Communication, le Service de l’Aménagement.<br />
                Nous remercions, de la même façon, au canton, Frédéric Josselin,
                Chef de service, République et Canton de Genève, Département du
                territoire (DT), Office de l'urbanisme et Service concertation
                communication.<br />
                Nous remercions tous les habitant.e.s qui ont répondu au
                questionnaire en ligne.<br />
                Merci finalement à Julien Heil pour ses photographies, à Nagy
                Makhlouf, Yann Bergeot et Camille Claessens Vallet.
              </p>
              <h2>Equipe</h2>
              <p>
                <a
                  href="https://people.epfl.ch/lucia.jalonoyarzun"
                  target="_blank"
                  rel="noopener noreferrer"
                  >Lucía Jalón Oyarzun (ALICE)</a
                ><br />
                <a
                  href="https://people.epfl.ch/marco.vieiraruas"
                  target="_blank"
                  rel="noopener noreferrer"
                  >Marco Vieira Ruas (LASIG)</a
                ><br />
                <a
                  href="https://people.epfl.ch/emmanuelle.agustoni"
                  target="_blank"
                  rel="noopener noreferrer"
                  >Emmanuelle Agustoni (ALICE)</a
                ><br />
                <a
                  href="https://people.epfl.ch/aurele.pulfer"
                  target="_blank"
                  rel="noopener noreferrer"
                  >Aurèle Pulfer (ALICE)</a
                ><br />
                <a
                  href="https://people.epfl.ch/david.tang"
                  target="_blank"
                  rel="noopener noreferrer"
                  >David Tang (IT4R)</a
                ><br />
                <a
                  href="https://people.epfl.ch/charlotte.weil"
                  target="_blank"
                  rel="noopener noreferrer"
                  >Charlotte Weil (IT4R)</a
                ><br />
                <a
                  href="https://people.epfl.ch/antonin.mack"
                  target="_blank"
                  rel="noopener noreferrer"
                  >Antonin Mack (ALICE)</a
                ><br />
                <a
                  href="https://www.linkedin.com/in/valentin-moullet-a4a93566/"
                  target="_blank"
                  rel="noopener noreferrer"
                  >Valentin Moullet (civiliste chez IT4R)</a
                >
              </p>
              <h2>Contact</h2>
              <p>
                N’hésitez-pas à nous contacter pour toute question ou remarque
                concernant le projet et pour nous faire part de vos idées !<br />
                Nous serons heureux.ses de vous répondre par email ou
                téléphone.<br />
                <a href="mailto:alice.news@epfl.ch">alice.news@epfl.ch</a><br />
                ALICE Administration / Jaime Ruiz /
                <a href="tel:+41216933203">+41 21 693 32 03</a>
              </p>
              <div class="d-flex">
                <a
                  href="https://epfl.ch/"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <v-img
                    src="/logo/EPFL_Logo_184X53.svg"
                    alt="EPFL"
                    height="50px"
                    width="100px"
                  />
                </a>
                <a
                  href="https://www.epfl.ch/labs/alice/"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <v-img
                    src="/logo/alice.png"
                    alt="ALICE"
                    height="50px"
                    width="100px"
                  />
                </a>
                <a
                  href="https://www.epfl.ch/labs/lasig/"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <v-img
                    src="/logo/lasig.png"
                    alt="LASIG"
                    height="50px"
                    width="100px"
                  />
                </a>
              </div>
            </template>
          </simple-dialog>
          <v-divider vertical />
          <simple-dialog class="flex-even" aria-label="Tutoriel">
            <template #activator="{ props: activatorProps }">
              <v-btn v-bind="activatorProps" class="flex-even" variant="text">
                Tutoriel
              </v-btn>
            </template>
            <template #default>
              <h1>TUTORIEL _________________________________</h1>
              <br />
              <br />
              <h2>Chapitre 1_Cartographies affectives</h2>
              <br />
              <vimeo-player video-id="779612161" h="1b70e8ad36" />
              <br />
              <br />
              <h2>Chapitre 2_Atlas des paysages de mobilité</h2>
              <br />
              <vimeo-player video-id="779616745" h="90a6abd206" />
              <br />
              <br />
              <h2>Chapitre 2b_Analyses mobilité</h2>
              <br />
              <vimeo-player video-id="779617702" h="bfe20bd346" />
              <br />
            </template>
          </simple-dialog>
          <v-divider vertical />
          <simple-dialog class="flex-even" aria-label="À propos">
            <template #activator="{ props: activatorProps }">
              <v-btn
                v-bind="activatorProps"
                class="flex-even btn-right"
                variant="text"
              >
                A Propos
              </v-btn>
            </template>
            <template #default>
              <h1>A PROPOS _________________________________</h1>
              <br />
              <h2>Le projet</h2>
              <p>
                Pour relever les défis posés par le changement climatique dans
                nos villes, il est essentiel de reconnaître le rôle que joue
                l'environnement dans notre vie quotidienne. Cependant, nos
                cartes ont tendance à passer sous silence notre expérience vécue
                et la manière dont elle façonne et est façonnée par les lieux
                que nous traversons. Par conséquent, les processus de
                planification et de conception n'en ont souvent pas tenu compte
                et ont perdu de grandes opportunités de façonner collectivement
                des villes plus conviviales et plus humaines. Une analyse des
                pratiques de mobilité active dans la commune de Vernier nous
                offre la possibilité de créer des images spatiales alternatives
                pour connaître cette dimension vécue. En disposant de cartes
                capables d'aborder les engagements affectifs, les imaginaires
                sociaux et les mémoires collectives, nous pouvons donner plus
                d'importance à nos communautés dans les conversations sur
                l'avenir de nos villes.
              </p>
              <h2>Cartographies affectives</h2>
              <p>
                La série des cartographies affectives propose une manière
                alternative à la représentation de l'espace urbain de la commune
                de Vernier à travers quinze entretiens menés à pied avec des
                habitant.e.s de Vernier. Ces cartes tentent de dessiner les
                engagements affectifs des citoyen.ne.s avec leurs environnements
                quotidiens en mettant en évidence les perceptions, les paysages
                vécus et l'expérience plutôt que des lignes administratives ou
                des symboles abstraits. Une image collective émerge à
                l'intersection des expériences individuelles. Les paysages
                habités se superposent et proposent une nouvelle figure de la
                commune aux limites diffuses et aux réalités complexes. En
                reconnaissant l'espace vécu d'une ville dans des cartes qui
                peuvent être collectivement partagées, discutées et
                transformées, nous pouvons élargir nos imaginaires urbains et
                améliorer la façon dont nous planifions et concevons nos villes.
              </p>
              <h2>Atlas des paysages de la mobilité</h2>
              <p>
                L'Atlas des paysages de mobilité est une série de témoignages de
                citoyen.ne.s et de données d'information géographique rassemblés
                autour de l'expérience de la marche et du vélo à Vernier. La
                mobilité est bien plus que le fait de relier un point A à un
                point B, elle est surtout définie par l'expérience du parcours.
                De ce fait, la mobilité est un point d'entrée extraordinaire
                pour comprendre les liens entre les pratiques quotidiennes et
                l'environnement qui nous entoure. La série est organisée selon
                10 grands thèmes et 49 sous-thématiques décrivant des
                expériences faites en se déplaçant dans la commune de Vernier.
                L'utilisateur peut naviguer librement sur la carte pour
                comprendre les relations entre les caractéristiques
                environnementales de divers lieux de la commune et les
                imaginaires et perceptions collectives qui les animent.
              </p>
              <p>
                L’Atlas inclut également un index de mobilité qui est issu d’une
                analyse spatiale d’éléments caractéristiques de l’espace urbain,
                de la mobilité piétonne et de l’environnement tels que la
                longueur du réseau piéton, la qualité des trottoirs, la densité
                de végétation, la distance aux espaces verts et aux berges du
                Rhône ou encore la mesure du bruit routier, entre autres.
              </p>
              <p>
                Enfin, l'Atlas inclut également quelques premières analyses du
                questionnaire participatif (MAPTIONNAIRE) venant de clore. Il
                visait à recueillir les pratiques de mobilité, les déplacements
                quotidiens et les attachements affectifs des habitant.e.s. Il a
                été réalisé sur la commune de Vernier entre février et juin
                2022. Une analyse plus approfondie du questionnaire sera
                réalisée par la suite.
              </p>
              <h2>Navigation sur le site</h2>
              <p>
                Les onglets sur la gauche sont extensibles et permettent
                d’entrer dans les couches pour comprendre les superpositions
                d’information. Il y a deux voire parfois trois niveaux de
                navigation possibles. Les onglets se referment facilement en
                cliquant à nouveau sur le triangle.<br />
                Les descriptifs et légendes en bas de page donnent des
                informations supplémentaires pour chaque carte ou chapitre.
                <br />
                L'icône carré en haut à droite permet de voir les cartes en
                pleine page.
              </p>
              <p>
                Cet outil de visualisation a été créé grâce à la participation
                de l'équipe IT4R (ENAC-IT 4 RESEARCH) de l'EPFL dans le cadre du
                projet de recherche
                <span class="font-weight-bold">PLHEBICITE</span> (Planifier des
                villes plus saines et plus riches en biodiversité: relier les
                quartiers grâce à une mobilité active et des infrastructures
                paysagères). Ce projet est une collaboration entre les
                laboratoires ALICE (Atelier de la Conception de l’Espace) et
                LASIG (Laboratoire des Systèmes d'Information Géographique) de
                l'EPFL, afin d'étudier de quelle manière l'espace urbain
                influence et potentialise les pratiques de mobilité active ainsi
                que le bien-être et la santé physique et psychologique des
                habitant.e.s de la commune de Vernier dans le canton de Genève.
              </p>
              <p>
                Les chercheurs d'ALICE et de LASIG assument la responsabilité
                d'avoir les droits d'afficher publiquement les informations
                partagées sur ce site web.<br />
                Les chercheurs ont veillé à ce que les droits de tous les
                participant.e.s au projet soient respectés, en assurant
                l’anonymat complet des données.
              </p>
              <p>
                <a
                  href="https://www.epfl.ch/about/overview/fr/reglements-et-directives/mentions-legales/"
                  target="_blank"
                  rel="noopener noreferrer"
                  >Mentions légales</a
                ><br />
                <a
                  href="https://go.epfl.ch/protection-des-donnees/"
                  target="_blank"
                  rel="noopener noreferrer"
                  >Protection des données</a
                >
              </p>
            </template>
          </simple-dialog>
        </div>
      </div>
      <v-divider vertical />
      <div class="flex-grow-1 d-flex flex-column">
        <!-- This box keeps the place of the map until the map code loads. -->
        <div class="full-height" style="min-height: 200px">
          <ol-map
            v-if="mapStarted"
            ref="webMap"
            :center="center"
            :base-layers="baseLayers"
            :dems="dems"
            :items="mapItems"
            :min-zoom="minZoom"
            :max-zoom="maxZoom"
            :zoom="zoom"
          />
        </div>
        <v-divider />
        <div v-if="!fullscreen" class="d-flex flex-row">
          <div class="flex-even legend">
            <div class="ma-3">
              <template v-if="selectedCategoryId === 'mapping'">
                <h4 aria-level="3">Description</h4>
                <p>
                  Ces cartes tentent de dessiner les engagements affectifs des
                  citoyens avec leur environnement quotidien, en mettant en
                  évidence leurs perceptions, leurs paysages et leurs
                  expériences. La compréhension et la spatialité de la commune
                  évolue selon qui l’habite. Une image collective et partagée
                  émerge à l'intersection des expériences individuelles. Les
                  paysages habités se superposent et proposent une nouvelle
                  figure de la commune aux limites diffuses et aux réalités
                  complexes.
                </p>
              </template>
              <template v-if="selectedCategoryId === 'atlas'">
                <h4 aria-level="3">Description de la thématique</h4>
                <template
                  v-if="
                    lastSelectedLayerId.startsWith(
                      'atlas/Attachement au lieu et étendue spatiale'
                    )
                  "
                >
                  <p>
                    L'attachement affectif au territoire qui nous entoure
                    soutient et définit notre vie quotidienne. Les activités,
                    les relations et les expériences y sont ancrées, de même que
                    notre capacité à nous relier aux expériences passées et à
                    nous projeter, individuellement et collectivement, dans
                    l'avenir. Il est également à l'origine de pratiques de
                    respect de l'environnement et soins sociétaux essentiels à
                    la transition écologique. Cependant, cette spatialité
                    affective est difficile à définir par une simple ligne. Où
                    commence et s’arrête l’espace du quotidien ? Et nos affects
                    ? Le sentiment d’attachement à un lieu s’exprime au travers
                    de la proximité usagère, affective ou symbolique aux objets
                    architecturaux, au patrimoine naturel, aux noms donnés aux
                    lieux ou aux pratiques sociales partagées.
                  </p>
                </template>
                <template
                  v-if="
                    lastSelectedLayerId.startsWith(
                      'atlas/Identité de la commune'
                    )
                  "
                >
                  <p>
                    Est-ce qu’il y a une identité verniolane ? Cette collection
                    révèle les identités multiples se déployant à Vernier, de
                    l’échelle communale (les éléments représentatifs d'une
                    identité propre à la commune, son paysage culturel et
                    symbolique) jusqu’à l'échelle des quartiers et des
                    expériences quotidiennes (les signes et repères importants
                    marquant certaines expériences partagées et parcours
                    habituels).
                  </p>
                </template>
                <template
                  v-if="
                    lastSelectedLayerId.startsWith(
                      'atlas/Imaginaires et savoirs oraux'
                    )
                  "
                >
                  <p>
                    L’expérience d’un territoire passe par des canaux
                    immatériels qui se transmettent et se déplacent de corps à
                    corps à l’intérieur de la commune. Cette série s’articule
                    autour des récits collectifs, des interrogations et
                    spéculations individuelles collectés durant les entretiens.
                    La circulation de savoirs oraux et la construction d’un
                    imaginaire commun sont des moyens d’extraire les
                    connaissances d’un territoire vécu et de redonner la parole
                    aux savoirs locaux.
                  </p>
                </template>
                <template
                  v-if="
                    lastSelectedLayerId.startsWith(
                      'atlas/Expériences de mobilité'
                    )
                  "
                >
                  <p>
                    Les pratiques de mobilité peuvent être soit encouragées,
                    soit bloquées par l'environnement matériel et physiologique
                    dans lequel nous vivons. Expériences de mobilité se compose
                    de sept codes qui étudient les manières et raisons de se
                    déplacer, les paramètres influençant la qualité et fréquence
                    des déplacements ainsi que les itinéraires choisis ou évités
                    dans la mobilité douce.
                  </p>
                </template>
                <template
                  v-if="
                    lastSelectedLayerId.startsWith(
                      'atlas/Dimensions non visuelles'
                    )
                  "
                >
                  <p>
                    Nos cartes ont tendance à ne prendre en compte que l’aspect
                    visuel des choses, invisibilisant ainsi beaucoup d'autres
                    effets de l'environnement sur nos corps et nos affects..
                    Cette collection vise à mettre à la disposition de notre
                    perception plusieurs dimensions non visuelles comme le son
                    et l’olfaction, autant présentes et conditionnantes à la
                    réalité de l'environnement habité. Par exemple, certaines
                    citations décrivent l’attention accordée aux types de
                    végétaux, essences d’arbres, changements saisonniers, et
                    présence de multiples êtres vivants lors des parcours
                    quotidiens, appelant à appréhender le territoire à juste
                    titre comme un objet vivant et multisensoriel.
                  </p>
                </template>
                <template
                  v-if="
                    lastSelectedLayerId.startsWith(
                      'atlas/Mémoire et temporalités plurielles'
                    )
                  "
                >
                  <p>
                    Cette série explore la diversité des mémoires et
                    temporalités actives sur le territoire, celles qui
                    permettent de le reconnaître et de marquer son habitabilité.
                    Tout comme l’identité, la mémoire est à la fois collective
                    et individuelle. En plus, la mémoire active les moments
                    présents et l’entrelace avec les possibilités de l’avenir,
                    ainsi qu’avec les perceptions temporelles de nos voisins. On
                    explore ici également les rythmes et cycles quotidiens ou
                    saisonniers afin d’appréhender les variations des mobilités
                    et des pratiques situées.
                  </p>
                </template>
                <template
                  v-if="
                    lastSelectedLayerId.startsWith(
                      'atlas/Bien-être et perception des risques'
                    )
                  "
                >
                  <p>
                    Une nature diversifiée, culturellement riche et accessible
                    peut jouer un grand rôle sur le bien-être et la santé des
                    habitants et augmenter leur puissance d’agir. Où cela
                    dynamise t-'il d'aller dans la Commune ? Quels sont les
                    lieux qui ressourcent ? Où l'environnement contribue-t-il à
                    nous dissuader d'aller ?
                  </p>
                  <p>
                    En parallèle, la commune contient un imaginaire important
                    lié à divers risques présents et intégrés au quotidien des
                    habitants. La coexistence des personnes avec ces lieux
                    demande à trouver un potentiel équilibre à négocier et
                    adresser constamment. La perception des risques peut influer
                    sur le bien-être et la sérénité sur le long terme. Les
                    comprendre en détail en nous demandant comment ils affectent
                    les pratiques, la mobilité ou les relations sociales est
                    essentiel pour rendre le territoire non seulement habitable,
                    mais aussi accueillant.
                  </p>
                </template>
                <template
                  v-if="
                    lastSelectedLayerId.startsWith('atlas/Pratiques situées')
                  "
                >
                  <p>
                    Cette collection témoigne de la diversité des habitudes, des
                    rituels et des pratiques localisées et reliées au territoire
                    de la commune. Qu'elles soient de l’ordre du public, du
                    groupé ou de l’intime, les pratiques entraînent et
                    déterminent tout un réseau de parcours et de trajets
                    (loisirs, courses, rencontres, promenade…) ainsi que des
                    nœuds d’intensité ou au contraire de vides. La carte trace
                    des lieux du quotidien, révélant les zones d’occupations et
                    d’usage, les espaces communs entre les quartiers.
                  </p>
                </template>
                <template
                  v-if="lastSelectedLayerId.startsWith('atlas/Territorialité')"
                >
                  <p>
                    Qu'est-ce qui est ressenti comme le centre de la commune ?
                    Qu'est-ce qui fait limite, frontière ? Qu'est-ce qui est
                    perçu comme au-delà, inaccessible ou invisible dans la
                    commune ? La superposition des calques fait apparaître un
                    territoire centrifuge, à l’intérieur duquel s’agencent des
                    foyers de vie souvent reliés au dehors des limites
                    communales, avec le Rhône en plein cœur. Le territoire n’est
                    pas une entité abstraite et donnée. Le territoire est
                    construit dans la pratique, et c’est donc depuis celle-ci
                    que l' on peut le comprendre et le rendre visible.
                  </p>
                </template>
                <template
                  v-if="
                    lastSelectedLayerId.startsWith('atlas/Écologies politiques')
                  "
                >
                  <p>
                    Nos territoires ne sont pas un fait acquis, ce sont des
                    entités affectives et effectives construites collectivement
                    qui nous demandent chaque jour un effort de négociation.
                    Différents agents, responsabilités, besoins et savoirs
                    convergent pour établir un terrain d'échange où nous
                    déciderons comment nous voulons vivre ensemble. C'est là que
                    le conflit et le désir se rejoignent pour façonner l'avenir
                    de nos biens communs.
                  </p>
                </template>
              </template>
              <template v-if="selectedCategoryId === 'participative'">
                <h4 aria-level="3">Description de la thématique</h4>
                <p>
                  Comprendre le sens du lieu et la manière dont les citoyens
                  sont affectés par leur environnement bâti joue un rôle crucial
                  pour aborder les questions socio-écologiques, les engagements
                  collectifs et parvenir à des villes plus humaines et plus
                  résilientes. Ce projet développera des méthodologies
                  transdisciplinaires pour rassembler, engager et transférer les
                  intelligences locales des communautés. Dans le but
                  d'intensifier la connexion entre la culture et le territoire,
                  un ensemble de besoins interdépendants entre les différents
                  acteurs de la commune de Vernier sera développé afin de
                  valoriser le territoire en tant que ressource partagée.
                </p>
                <p>
                  Le projet, en collaboration avec le service de la culture de
                  Vernier et la curatrice Hélène Mariéthoz, entend activer des
                  échanges transversaux entre les chercheurs, les travailleurs
                  qui façonnent le territoire de la commune, les habitants et
                  les artistes. Le territoire en tant qu'interface sera un
                  terrain de jeu pour aborder et explorer la notion
                  d'attachement à un lieu et de portée affective.
                </p>
              </template>
              <template v-if="selectedCategoryId === 'environment'" />
            </div>
          </div>
          <v-divider vertical />
          <div class="flex-even legend">
            <div class="ma-3">
              <template v-if="selectedCategoryId === 'mapping'">
                <h4 aria-level="3">Légende</h4>
                <legend-item image-src="img/legends/voices.png">
                  <span class="font-weight-bold">Voix. </span>Recueille des
                  fragments de récits tout au long du parcours effectué, parlant
                  de lieux directement visibles, proches ou lointains qui
                  apparaissent dans la discussion.
                </legend-item>
                <legend-item image-src="img/legends/parcours.png">
                  <span class="font-weight-bold">Parcours. </span>L’itinéraire
                  de l’entretien effectué. La largeur fluctue selon la vitesse
                  de marche, la couleur selon la pente du parcours. Les
                  entretiens durent entre 50 minutes et 3 heures.
                </legend-item>
                <legend-item image-src="img/legends/constellation.png">
                  <span class="font-weight-bold">Constellation. </span
                  >Rassemblent une série de lieux significatifs pour chaque
                  récit, montrant l'étendue et la nature discontinue de notre
                  expérience vécue et les différents territoires que cela
                  dessine.
                </legend-item>
                <legend-item image-src="img/legends/horizons.png">
                  <span class="font-weight-bold">Horizons. </span>Succession de
                  points de vue visibles depuis l’itinéraire. Révèle la
                  profondeur de l’espace affecté par notre mobilité et l’étendue
                  variable du regard selon les lieux.
                </legend-item>
              </template>
              <template v-if="selectedCategoryId === 'participative'">
                <h4 aria-level="3">Légende</h4>
                <legend-item image-src="img/legends/blank.svg">
                  <span class="font-weight-bold">Limites. </span>Les contours du
                  quartier dessinés par les participant·e·s. Les polygones sont
                  transparents : plus la couleur est dense, plus les réponses se
                  recoupent.
                </legend-item>
                <legend-item image-src="img/legends/parcours.png">
                  <span class="font-weight-bold">Itinéraires. </span>Les trajets
                  dessinés par les participant·e·s, à pied ou à vélo.
                </legend-item>
                <legend-item image-src="img/legends/voices.png">
                  <span class="font-weight-bold">Voix. </span>Chaque croix
                  marque un lieu fréquenté. Au survol, elle affiche la raison ou
                  l’activité qui y amène la personne.
                </legend-item>
                <legend-item image-src="img/legends/constellation.png">
                  <span class="font-weight-bold">Symboles et lieux vécus. </span
                  >Les lieux significatifs désignés par les participant·e·s,
                  avec leur nom.
                </legend-item>
              </template>
              <template v-if="selectedCategoryId === 'atlas'">
                <h4 aria-level="3">Légende du cadre</h4>
                <template
                  v-if="
                    lastSelectedLayerId.startsWith(
                      'atlas/Attachement au lieu et étendue spatiale'
                    )
                  "
                >
                  <p>Carte des toponymes superposés</p>
                  <legend-item
                    image-src="img/legends/Atlas_01_A.png"
                    text="Nomenclature des noms locaux"
                  />
                  <legend-item
                    image-src="img/legends/Atlas_01_B.png"
                    text="Lieux-dits datant de 1828, Plan Edmond Pictet "
                  />
                  <legend-item
                    image-src="img/legends/Atlas_01_C.png"
                    text="Offices postaux"
                  />
                  <legend-item
                    image-src="img/legends/Atlas_01_D.png"
                    text="Cours d’eau"
                  />
                  <legend-source
                    text="Swisstopo / SITG / Livre Profil de Vernier, Pierre Pittard, 1975"
                  />
                </template>
                <template
                  v-if="
                    lastSelectedLayerId.startsWith(
                      'atlas/Identité de la commune'
                    )
                  "
                >
                  <p>Carte des toponymes superposés</p>
                  <legend-item
                    image-src="img/legends/Atlas_02_A.png"
                    text="Inventaire des objets principaux du patrimoine culturel et architectural"
                  />
                  <legend-item
                    image-src="img/legends/Atlas_02_B.png"
                    text="Inventaire du patrimoine industriel"
                  />
                  <legend-item
                    image-src="img/legends/Atlas_02_C.png"
                    text="Inventaire du patrimoine naturel"
                  />
                  <legend-source
                    text="SITG et les archives de la commune (coll. Ville de Vernier)."
                  />
                </template>
                <template
                  v-if="
                    lastSelectedLayerId.startsWith(
                      'atlas/Imaginaires et savoirs oraux'
                    )
                  "
                >
                  <legend-item
                    image-src="img/legends/Atlas_03_A.png"
                    text="Cette carte transpose la matière brute de fragments d’entretiens là où ils ont été évoqués."
                  />
                </template>
                <template
                  v-if="
                    lastSelectedLayerId.startsWith(
                      'atlas/Expériences de mobilité'
                    )
                  "
                >
                  <template
                    v-if="
                      lastSelectedLayerId.startsWith(
                        'atlas/Expériences de mobilité/Analyses/Accessibilité'
                      )
                    "
                  >
                    <p>Index de mobilité</p>
                    <p>
                      <span
                        v-for="item in lasiglegendItems"
                        :key="item.color"
                        style="display: block"
                      >
                        <color-box :color="item.color" />
                        {{ item.text }}
                      </span>
                    </p>
                    <p>
                      L’index de mobilité piétonne est issu d’une analyse
                      statistique spatiale. Il se sert de trente éléments qui
                      affairent à la mobilité piétonne pour permettre de
                      quantifier à quel point chaque morceau du territoire de la
                      commune de Vernier, lorsqu’il est scindé en une grille
                      hectométrique (100 x 100 mètres), se prête à la mobilité
                      douce.
                    </p>
                    <p>
                      Parmi les trente éléments ayant servi à l’élaboration de
                      l’index de mobilité, on retrouve, entre autres, des
                      caractéristiques de connectivité du réseau de circulation
                      piétonne et routière (longueur du réseau, densité, nombre
                      d’intersections etc…), le nombre de trottoirs, leur
                      longueur, ainsi que leurs discontinuités, des éléments
                      associés à l’environnement (densité de végétation, bruit
                      routier), et des distances à des lieux essentiels de la
                      circulation piétonne que sont les parcs publics ainsi que
                      les berges du Rhône.
                    </p>
                    <p>
                      L’analyse statistique de l’ensemble de ces éléments a
                      permis d’attribuer un score à chaque carré de la grille
                      divisant la commune de Vernier, allant de 0 (carré vert,
                      espace particulièrement favorable à la mobilité piétonne)
                      à 1 (carré rouge, espace totalement défavorable à la
                      mobilité piétonne).
                    </p>
                  </template>
                  <template
                    v-else-if="
                      lastSelectedLayerId.startsWith(
                        'atlas/Expériences de mobilité/Analyses/Facilitateurs'
                      )
                    "
                  >
                    <legend-item
                      image-src="img/legends/Atlas_04_Facilitateurs_A.png"
                    >
                      Un facilitateur est une caractéristique environnementale,
                      naturelle ou humaine, qui encourage ou aide les pratiques
                      de mobilité active.
                    </legend-item>
                    <p>
                      Le heat map des "facilitateurs" est issu des réponses
                      fournies par les Verniolans à un questionnaire
                      participatif, lors duquel il leur a été demandé de placer
                      sur une carte des aménagements qui facilitent ou
                      encouragent la mobilité douce. En zoomant sur la carte, on
                      distingue des nuages de points plus ou moins grands, selon
                      que les réponses ont été placées aux mêmes endroits par
                      plusieurs répondants.
                    </p>
                    <p>
                      En survolant les points au moyen de la souris, il est
                      possible d'obtenir plus de précisions sur la nature de
                      l'aménagement, et en quoi celui-ci permet d'améliorer la
                      mobilité douce.
                    </p>
                    <legend-source
                      text="Maptionnaire en ligne, plus d'informations dans A PROPOS"
                    />
                  </template>
                  <template
                    v-else-if="
                      lastSelectedLayerId.startsWith(
                        'atlas/Expériences de mobilité/Analyses/Obstacles'
                      )
                    "
                  >
                    <legend-item
                      image-src="img/legends/Atlas_04_Obstacles_A.png"
                    >
                      Un obstacle est une caractéristique environnementale,
                      naturelle ou humaine, qui encourage ou aide les pratiques
                      de mobilité active.
                    </legend-item>
                    <p>
                      Le heat map des "obstacles" est issu des réponses fournies
                      par les Verniolans à un questionnaire participatif, lors
                      duquel il leur a été demandé de placer sur une carte des
                      aménagements qui découragent voire bloquent la mobilité
                      douce. En zoomant sur la carte, on distingue des nuages de
                      points plus ou moins grands, selon que les réponses ont
                      été placées aux mêmes endroits par plusieurs répondants.
                    </p>
                    <p>
                      En survolant les points au moyen de la souris, il est
                      possible d'obtenir plus de précisions sur la nature de
                      l'aménagement, et en quoi celui-ci réduit la qualité de la
                      mobilité douce.
                    </p>
                    <legend-source
                      text="Maptionnaire en ligne, plus d'informations dans A PROPOS"
                    />
                  </template>
                  <template v-else>
                    <legend-item
                      image-src="img/legends/Atlas_04_A.png"
                      text="réseau piéton de la commune de Vernier"
                    />
                    <legend-item
                      image-src="img/legends/Atlas_04_B.png"
                      text="dessin de la signalétique piétonne au sol révélant les relations et conflits entre les différents moyens de transport et les continuités/discontinuités lors des déplacements."
                    />
                    <legend-source text="Openstreemap / SITG" />
                  </template>
                </template>
                <template
                  v-if="
                    lastSelectedLayerId.startsWith(
                      'atlas/Dimensions non visuelles'
                    )
                  "
                >
                  <legend-item
                    image-src="img/legends/Atlas_05_A.png"
                    text="Bruit : Extraction du bruit routier mesuré aux façades des bâtiments"
                  />
                  <legend-item
                    image-src="img/legends/Atlas_05_B.png"
                    text="Bruit de l'aéroport (surface définie à l'intérieur des courbes enveloppantes du degré de sensibilité OPB II) / Bruit voies ferroviaires"
                  />
                  <legend-item
                    image-src="img/legends/Atlas_05_C.png"
                    text="Olfaction : sources d’odeurs venant des parfums des industries locales"
                  />
                  <legend-item
                    image-src="img/legends/Atlas_05_D.png"
                    text="Olfaction : sources d’odeurs de kérosène"
                  />
                  <legend-source
                    text="SITG / Enquête sur les nuisances olfactives à Vernier en 1983, par le service cantonal d'écotoxicologie"
                  />
                </template>
                <template
                  v-if="
                    lastSelectedLayerId.startsWith(
                      'atlas/Mémoire et temporalités plurielles'
                    )
                  "
                >
                  <legend-item
                    image-src="img/legends/Atlas_06_A.png"
                    text="Carte historique Siegfried datant de 1899"
                  />
                  <legend-item
                    image-src="img/legends/Atlas_06_B.png"
                    text="Carte des Inventaire des voies de communication historiques de la Suisse (IVS) "
                  />
                  <legend-source text="SITG / Swisstopo" />
                </template>
                <template
                  v-if="
                    lastSelectedLayerId.startsWith(
                      'atlas/Bien-être et perception des risques'
                    )
                  "
                >
                  <legend-item
                    image-src="img/legends/Atlas_07_A.png"
                    text="Recensement des espaces verts et sportifs de la commune"
                  />
                  <legend-item
                    image-src="img/legends/Atlas_07_B.png"
                    text="Recensement des espaces naturels de la commune"
                  />
                  <legend-item
                    image-src="img/legends/Atlas_07_C.png"
                    text="Risques : Sites industriels (en particulier citernes et sites chimiques), SIG et différentes conduites"
                  />
                  <legend-item
                    image-src="img/legends/Atlas_07_D.png"
                    text="Risques : trafic routier et pollution sur les grands axes, train et transport de chlore"
                  />
                  <legend-source text="SITG" />
                </template>
                <template
                  v-if="
                    lastSelectedLayerId.startsWith('atlas/Pratiques situées')
                  "
                >
                  <p>Equipements publics :</p>
                  <legend-item
                    image-src="img/legends/Atlas_08_A.png"
                    text="administration"
                  />
                  <legend-item
                    image-src="img/legends/Atlas_08_B.png"
                    text="culture"
                  />
                  <legend-item
                    image-src="img/legends/Atlas_08_C.png"
                    text="enseignement"
                  />
                  <legend-item
                    image-src="img/legends/Atlas_08_D.png"
                    text="santé-social"
                  />
                  <legend-item
                    image-src="img/legends/Atlas_08_E.png"
                    text="sécurité"
                  />
                  <legend-item
                    image-src="img/legends/Atlas_08_F.png"
                    text="sport et loisirs"
                  />
                  <legend-source text="SITG" />
                </template>
                <template
                  v-if="lastSelectedLayerId.startsWith('atlas/Territorialité')"
                >
                  <legend-item
                    image-src="img/legends/Atlas_09_A.png"
                    text="Topographie"
                  />
                  <legend-item
                    image-src="img/legends/Atlas_09_B.png"
                    text="Perceptions multiples et diffuses des frontières de la commune"
                  />
                  <legend-item
                    image-src="img/legends/Atlas_09_C.png"
                    text="Barrières linéaires sur le territoire communal (routes et voies ferrées)"
                  />
                  <legend-item
                    image-src="img/legends/Atlas_09_D.png"
                    text="Quai gare"
                  />
                  <legend-item
                    image-src="img/legends/Atlas_09_E.png"
                    text="Arrêt TPG"
                  />
                  <legend-item
                    image-src="img/legends/Atlas_09_F.png"
                    text="Débarcadère"
                  />
                  <legend-source
                    text="SITG et entretiens réalisés sur la commune"
                  />
                </template>
                <template
                  v-if="
                    lastSelectedLayerId.startsWith('atlas/Écologies politiques')
                  "
                >
                  <legend-item
                    image-src="img/legends/Atlas_10_A.png"
                    text="Equipements publics"
                  />
                  <legend-item
                    image-src="img/legends/Atlas_10_B.png"
                    text="Dépendances"
                  />
                  <legend-item
                    image-src="img/legends/Atlas_10_C.png"
                    text="Propriétés publiques (CFF, CIA, SIG…)"
                  />
                  <legend-source text="SITG" />
                </template>
              </template>
              <template v-if="selectedCategoryId === 'environment'">
                <h4 aria-level="3">Description</h4>
                <template
                  v-if="
                    lastSelectedLayerId.startsWith(
                      'environment/Fond de carte ALICE'
                    )
                  "
                >
                  <p>
                    Pour différentes études sur le territoire genevois, le
                    laboratoire ALICE développe depuis plusieurs années des
                    outils et techniques de dessin transcalaire à partir du
                    Modèle Numérique de Surface (MNS) disponible auprès du
                    guichet cartographique genevois (SITG). Le traitement et
                    l'intégration de ces données permet une vision inédite du
                    territoire.
                  </p>
                </template>
                <template
                  v-if="
                    lastSelectedLayerId.startsWith(
                      'environment/Carte Nationale'
                    )
                  "
                >
                  <p>
                    La carte nationale au 1:25’000 est la carte topographique
                    suisse avec une représentation très détaillée des voies de
                    communications, des surfaces bâties, de l’hydrographie, du
                    terrain et de la végétation. La carte nationale au 1:25’000
                    est disponible sous forme analogique (carte papier) et
                    numérique (Swiss Map Raster) auprès de l’Office fédéral de
                    topographie (Swisstopo).
                  </p>
                </template>
                <template
                  v-if="
                    lastSelectedLayerId.startsWith('environment/Photo aérienne')
                  "
                >
                  <p>
                    La mosaïque d'orthophotos SWISSIMAGE 10 cm est un assemblage
                    des nouvelles images aériennes numériques en couleurs sur
                    l'ensemble de la Suisse avec une résolution au sol de 10 cm
                    dans les régions de plaine et les principales vallées
                    alpines et de 25 cm dans les Alpes. Elle est mise à jour
                    selon un cycle de 3 ans.
                  </p>
                </template>
                <template
                  v-if="
                    lastSelectedLayerId.startsWith(
                      'environment/Grille kilométrique'
                    )
                  "
                >
                  <p>
                    Sur les cartes Swisstopo, les coordonnées nationales suisses
                    sont indiquées sous forme d'un réseau de lignes
                    perpendiculaires entre elles (le quadrillage). Aux échelles
                    1:25’000 et 1:50’000, il s'agit d'une grille à 1 km avec un
                    maillage de 4 cm, respectivement 2 cm comportant un axe
                    ouest-est et un axe sud-nord. Cette grille orthogonale
                    métrée est une projection cartographique particulière du
                    globe terrestre adaptée au territoire suisse, elle ne
                    correspond donc pas aux valeurs angulaires de latitude et
                    longitude.
                  </p>
                </template>
              </template>
            </div>
          </div>
        </div>
      </div>
    </div>
    <simple-dialog
      button-text="Commencer"
      open
      aria-label="Bienvenue sur alicelandings"
    >
      <h1>Bienvenue sur alicelandings ! __________________</h1>
      <br />
      <p>
        Cette plateforme vous permettra de visualiser les cartographies
        développées par les laboratoires ALICE et LASIG de l'EPFL, qui ont
        étudié en 2021-2022 les potentialités du paysage urbain pour promouvoir
        les pratiques de mobilité douce et le bien-être des habitants de
        Vernier. La recherche s’est construite au travers d’entretiens en
        marchant avec des habitants de la commune et d’un questionnaire en
        ligne.
      </p>
      <h2>C’est quoi ?</h2>
      <p>
        Vous verrez différentes cartes qui explorent le lien entre les espaces
        construits de la commune et les usages des habitants à travers des
        récits collectés. La plateforme est divisée en plusieurs chapitres :
      </p>
      <ul>
        <li>
          Le chapitre
          <v-tooltip
            location="bottom"
            max-width="512"
            aria-label="Cartographies affectives : l’espace urbain vécu dans Vernier à travers quinze entretiens avec des habitant.e.s"
          >
            <template #activator="{ props: activatorProps }">
              <span
                v-bind="activatorProps"
                class="d-inline-flex font-weight-bold"
              >
                Cartographies affectives&nbsp;
                <v-icon
                  color="primary"
                  size="small"
                  :icon="mdiInformationOutline"
                />
              </span>
            </template>
            <p class="text-justify">
              Ce chapitre représente l’espace urbain vécu dans Vernier à travers
              quinze entretiens réalisés avec des habitant.e.s nous guidant à
              travers la commune. Ces cartes tentent de dessiner les engagements
              affectifs des citoyens avec leur environnement quotidien (lieux
              pratiqués et parcourus par l'habitant et générant un archipel de
              lieux significatifs).
            </p>
            <p class="purple--text">
              À explorer et superposer sans modération !
            </p>
          </v-tooltip>
        </li>
        <li>
          Le chapitre
          <v-tooltip
            location="bottom"
            max-width="512"
            aria-label="Atlas des paysages de mobilité : les témoignages des Verniolans sur leurs déplacements à pied ou à vélo"
          >
            <template #activator="{ props: activatorProps }">
              <span
                v-bind="activatorProps"
                class="d-inline-flex font-weight-bold"
              >
                Atlas des paysages de mobilité&nbsp;
                <v-icon
                  color="primary"
                  size="small"
                  :icon="mdiInformationOutline"
                />
              </span>
            </template>
            <p class="text-justify">
              Ce chapitre rassemble par thématiques les témoignages des
              Verniolans, décrivant des expériences faites en se déplaçant à
              pied ou à vélo dans la commune de Vernier et alentours. L'Atlas
              inclut également quelques premiers résultats tirés du
              questionnaire en ligne et un index de marchabilité relatif à
              l'accessibilité piétonne.
            </p>
            <p class="purple--text">
              Soyez attentifs aux cercles, ils ont des choses à dire…
            </p>
          </v-tooltip>
        </li>
        <li>
          Le chapitre
          <v-tooltip
            location="bottom"
            max-width="512"
            aria-label="Cartographie participative : les résultats de notre enquête participative"
          >
            <template #activator="{ props: activatorProps }">
              <span
                v-bind="activatorProps"
                class="d-inline-flex font-weight-bold"
              >
                Cartographie participative&nbsp;
                <v-icon
                  color="primary"
                  size="small"
                  :icon="mdiInformationOutline"
                />
              </span>
            </template>
            <p class="text-justify">
              Ce chapitre contient des cartes “maptionnaire” permettant
              d’afficher les résultats de notre enquête participative.
            </p>
          </v-tooltip>
        </li>
        <li>
          Le chapitre
          <v-tooltip
            location="bottom"
            max-width="512"
            aria-label="Contexte et fonds de cartes : des cartes plus classiques pour se repérer"
          >
            <template #activator="{ props: activatorProps }">
              <span
                v-bind="activatorProps"
                class="d-inline-flex font-weight-bold"
              >
                Contexte et fonds de cartes&nbsp;
                <v-icon
                  color="primary"
                  size="small"
                  :icon="mdiInformationOutline"
                />
              </span>
            </template>
            <p class="text-justify">
              Ce chapitre contient des cartes plus classiques pour permettre de
              se repérer facilement.
            </p>
          </v-tooltip>
        </li>
      </ul>
      <br />
      <h2>Navigation sur le site</h2>
      <p class="font-weight-bold">
        En passant avec le curseur sur les croix/cercles vous verrez apparaître
        les citations des habitant.e.s.
      </p>
      <p>
        Les onglets sur la gauche sont extensibles et permettent d’afficher et
        de superposer différentes couches d’informations. Vous pouvez avoir plus
        d’informations sur l’onglet À PROPOS et des mini tutoriels sur l’onglet
        TUTO.
        <span class="font-weight-bold"
          >On vous conseille d’accéder au site sur un ordinateur car celui-ci
          n'a pas été optimisé sur téléphone.</span
        >
      </p>
      <h2>Pourquoi ?</h2>
      <p>
        Pour rendre les villes plus résilientes et durables face aux défis posés
        par le changement climatique dans nos villes, il est essentiel de
        comprendre le rôle que joue l'environnement construit dans la vie
        quotidienne de leurs habitants et de disposer de cartes capables
        d'aborder les engagements affectifs, les imaginaires et les mémoires
        collectives.
      </p>
      <h2>Bonne découverte !</h2>
    </simple-dialog>
  </div>
</template>

<style lang="scss" scoped>
.v-divider {
  border-color: rgb(var(--v-theme-primary)) !important;
  z-index: 1;
}

.flex-even {
  flex: 1 1 0;
  min-height: 0;
}

.v-list {
  padding: 0;
  overflow: auto;
}

.legend {
  height: 140px;
  overflow: auto;

  .v-image {
    margin-right: 8px;
  }

  // fix legend overflow issues on mobile TODO better solution
  h4,
  p,
  span,
  div {
    overflow-wrap: anywhere;
  }
}
</style>
