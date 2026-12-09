import App from "@/App.vue";
import vuetify from "@/plugins/vuetify";
import router from "@/router";
import "@/styles/alice-font.scss";
import "@/styles/main.scss";
import "@fontsource/roboto";
import { createPinia } from "pinia";
import { createApp } from "vue";
import { addGtag, createGtag } from "vue-gtag";

createApp(App)
  .use(createPinia())
  .use(router)
  .use(vuetify)
  .use(
    createGtag({
      tagId: "G-8VJ90KQDG7",
      config: { anonymize_ip: true },
      initMode: "manual",
    })
  )
  .mount("#app");

// The Google tag script is 173 kB. It loads when the browser is idle after the
// page load, so that it does not compete with the map.
function startGtag(): void {
  if ("requestIdleCallback" in window) {
    window.requestIdleCallback(() => void addGtag(), { timeout: 5000 });
  } else {
    setTimeout(() => void addGtag(), 2000);
  }
}
if (document.readyState === "complete") startGtag();
else window.addEventListener("load", startGtag, { once: true });
