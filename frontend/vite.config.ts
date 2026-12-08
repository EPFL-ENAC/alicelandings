import vue from "@vitejs/plugin-vue";
import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import vuetify from "vite-plugin-vuetify";

export default defineConfig({
  plugins: [
    vue(),
    vuetify({ styles: { configFile: "src/styles/settings.scss" } }),
  ],
  resolve: {
    alias: [
      {
        find: "@",
        replacement: fileURLToPath(new URL("./src", import.meta.url)),
      },
      // The Leaflet plugins (proj4leaflet, heat, pattern, print) extend the
      // UMD build and the global L. The ESM build is a separate instance.
      { find: /^leaflet$/, replacement: "leaflet/dist/leaflet-src.js" },
    ],
  },
  // Some map libraries are built for Node and read `global`.
  define: { global: "globalThis" },
  build: { sourcemap: true },
});
