<script setup lang="ts">
import { ref } from "vue";
const open = ref(false);
</script>

<template>
  <div>
    <button type="button" :aria-expanded="open" @click="open = !open">{{ open ? "Hide details" : "Show details" }}</button>
    <p v-if="open" data-testid="details">March is the month spring begins.</p>
  </div>
</template>
