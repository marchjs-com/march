<script setup lang="ts">
import { computed, ref } from "vue";
const name = ref("");
const greeting = computed(() => `Hello, ${name.value.trim() || "stranger"}!`);
</script>

<template>
  <div>
    <label>Name <input v-model="name" type="text" /></label>
    <p data-testid="greeting">{{ greeting }}</p>
  </div>
</template>
