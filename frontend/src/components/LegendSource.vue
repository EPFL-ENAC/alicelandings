<script setup lang="ts">
const props = defineProps<{
  text: string;
}>();
</script>

<template>
  <p class="text-caption">Sources : {{ props.text }}</p>
</template>
