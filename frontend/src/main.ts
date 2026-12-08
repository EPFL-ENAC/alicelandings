import App from "@/App.vue";
import vuetify from "@/plugins/vuetify";
import router from "@/router";
import "@/styles/alice-font.scss";
import "@/styles/main.scss";
import "@fontsource/roboto";
import "@mdi/font/css/materialdesignicons.min.css";
import "leaflet/dist/leaflet.css";
import { createPinia } from "pinia";
import { createApp } from "vue";
import { createGtag } from "vue-gtag";

createApp(App)
  .use(createPinia())
  .use(router)
  .use(vuetify)
  .use(createGtag({ tagId: "G-8VJ90KQDG7", config: { anonymize_ip: true } }))
  .mount("#app");
