<script setup lang="ts">
import { mdiClose } from "@mdi/js";
import { ref } from "vue";

const props = withDefaults(
  defineProps<{
    name?: string;
    width?: string;
    open?: boolean;
    buttonText?: string;
  }>(),
  {
    name: undefined,
    width: "1024",
    open: false,
    buttonText: undefined,
  }
);

// A dialog that is open at the start (the welcome text) shows in the first
// paint and has no animation: its text is the largest element of the page,
// and the browser counts it only when the opening animation ends.
const dialog = ref<boolean>(props.open);
</script>

<template>
  <v-dialog
    v-model="dialog"
    :width="width"
    :transition="open ? false : undefined"
  >
    <template #activator="{ props: activatorProps }">
      <slot name="activator" :props="activatorProps" />
    </template>
    <v-card class="text-justify">
      <v-card-title v-if="name">{{ name }}</v-card-title>
      <v-card-text>
        <br v-if="!name" />
        <slot />
      </v-card-text>
      <v-card-actions class="justify-end">
        <v-btn v-if="buttonText" variant="text" @click="dialog = false">
          {{ buttonText }}
        </v-btn>
        <v-btn
          v-else
          :icon="mdiClose"
          variant="text"
          aria-label="Fermer"
          @click="dialog = false"
        />
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
