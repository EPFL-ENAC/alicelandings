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

### webpack

The app builds with Vite only. `npm ls webpack` still shows webpack 5, because
`georaster` lists `worker-loader` as a dependency. An override in `package.json`
selects `worker-loader` 3, which has no known vulnerability. No webpack code is
in the bundle. To remove webpack from `node_modules`, replace `georaster`.
`geoblaze` and `georaster-layer-for-leaflet` also depend on it.

`georaster` stays at 1.5.6, because 1.6.0 fails to parse the rasters.

### Bundle

The raster libraries load with a dynamic `import()` at first use:

- `geoblaze` (1421 kB) and `georaster` (401 kB) load after the map draws. They
  give the altitude under the pointer.
- `georaster-layer-for-leaflet` (357 kB) loads only for a GeoTIFF layer and on
  `/playground`.

The chunk that all map pages share has 475 kB. Do not add a static `import` of
these three packages, because one static import puts them back in that chunk.
A type import (`import type`) is safe.

Icons are SVG paths from `@mdi/js`. Import each icon by name, for example
`import { mdiClose } from "@mdi/js"`, and bind it with `:icon="mdiClose"`. An
`"mdi-close"` string draws an empty icon and gives no error.

### Larger work

- `src/views/plhebiciteData.ts` holds the layers and legends of the Plhebicite
  view. The template of `src/views/PlhebiciteView.vue` still has 1100 lines of
  legend markup that can move to components.
- `leaflet.browser.print`, `leaflet.heat` and `leaflet.pattern` need the global
  `L`. That is why `vite.config.ts` points `leaflet` to its UMD file.

### Known defects

- The default Leaflet marker image returns 404 on `/playground`.
- `Number(text) ?? text` in `src/utils/leaflet-sld.ts` never falls back to the
  text.
- A GeoTIFF without a projection code, such as the altitude model of this
  project, does not draw on `/playground`.

### Not used by the deployment

- `Dockerfile-apache` and `httpd.conf`. The deployment uses `Dockerfile` and
  `nginx.conf`.
