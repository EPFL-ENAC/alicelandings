# Alice Landings

## Project setup

```
npm install
```

### Compiles and hot-reloads for development

```
npm run serve
```

### Compiles and minifies for production

```
npm run build
```

### Checks the types

```
npm run type-check
```

### Lints and fixes files

```
npm run lint
```

### Customize configuration

See the [Vite configuration reference](https://vite.dev/config/).

## Maintenance notes

These notes list what is left after the move to Vue 3 and Vite (December 2026).

### Map

The map is `src/components/OlMap.vue`, on OpenLayers (`ol`). The layer code is
in `src/utils/ol/`. The plan
`docs/src/implementation-plans/79-openlayers-migration.md` holds the history of
the move from Leaflet.

The heat map and the GeoTIFF layer need WebGL. `geotiff` reads the altitude
under the pointer with HTTP range requests, and it loads at first use.

### Icons

Icons are SVG paths from `@mdi/js`. Import each icon by name, for example
`import { mdiClose } from "@mdi/js"`, and bind it with `:icon="mdiClose"`. An
`"mdi-close"` string draws an empty icon and gives no error.

### Larger work

- `src/views/plhebiciteData.ts` holds the layers and legends of the Plhebicite
  view. The template of `src/views/PlhebiciteView.vue` still has 1100 lines of
  legend markup that can move to components.

### Known defects

- A GeoTIFF without a projection code, such as the altitude model of this
  project, does not draw on `/playground`.
