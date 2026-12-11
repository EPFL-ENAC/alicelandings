<script setup lang="ts">
import CookieBanner from "@/components/CookieBanner.vue";
import { useAppStore } from "@/stores/app";
import { mdiClose } from "@mdi/js";
import { ref } from "vue";
import { useDisplay } from "vuetify";

const appStore = useAppStore();

const mobileWarning = ref(useDisplay().xs.value);
</script>

<template>
  <v-app>
    <v-app-bar v-if="appStore.appBar" density="compact">
      <v-app-bar-title>Alice Landings</v-app-bar-title>
      <v-tabs>
        <v-tab to="/plhebicite">Plhebicite</v-tab>
        <v-tab to="/about">A Propos</v-tab>
      </v-tabs>
    </v-app-bar>
    <v-main>
      <router-view />
    </v-main>
    <v-bottom-sheet v-model="mobileWarning" persistent>
      <v-sheet class="text-center" height="512px">
        <h1>Attention</h1>
        <p>Ce site ne supporte pas les écrans mobiles</p>
        <v-btn
          variant="text"
          color="warning"
          :prepend-icon="mdiClose"
          @click="mobileWarning = false"
        >
          Fermer
        </v-btn>
      </v-sheet>
    </v-bottom-sheet>
    <cookie-banner />
  </v-app>
</template>

<style lang="scss" scoped>
.v-toolbar-title {
  overflow: unset;
}
</style>
