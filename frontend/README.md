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

### Easy to replace

- `axios`: three GET calls in `src/utils/webMap.ts` and one in
  `src/views/PlhebiciteView.vue`. The browser `fetch` does the same.
- `rxjs`: one chain in `src/components/WebMap.vue` that reads the altitude under
  the pointer. A loop with `await` does the same.
- `xpath`: 12 `select` calls in `src/utils/leaflet-sld.ts`. The browser
  `document.evaluate` does the same.
- `@mdi/font`: it ships every icon as a font. `@mdi/js` with the Vuetify
  `mdi-svg` icon set ships only the icons that the app uses.

### Larger work

- `src/views/PlhebiciteView.vue` has 2200 lines. The first 550 lines are data
  (`categories`, legends). Move the data to a module or a JSON file.
- The largest chunk is 2.8 MB. Most of it is `geoblaze` and `georaster`, which
  only the altitude display and the raster layers use. A dynamic `import()`
  keeps them out of the first load.
- `leaflet.browser.print`, `leaflet.heat` and `leaflet.pattern` need the global
  `L`. That is why `vite.config.ts` points `leaflet` to its UMD file.

### Known defects

- The default Leaflet marker image returns 404 on `/playground`.
- `Number(text) ?? text` in `src/utils/leaflet-sld.ts` never falls back to the
  text.

### Not used by the deployment

- `Dockerfile-apache` and `httpd.conf`. The deployment uses `Dockerfile` and
  `nginx.conf`.
