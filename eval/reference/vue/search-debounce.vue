<script setup lang="ts">
import { onUnmounted, ref, watch } from "vue";
const query = ref("");
const results = ref<string[]>([]);
let timer = 0;
let latest = 0; // id of the newest query; older responses are dropped

watch(query, (value) => {
  clearTimeout(timer);
  const id = ++latest;
  const q = value.trim();
  if (!q) {
    results.value = [];
    return;
  }
  timer = window.setTimeout(async () => {
    const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
    const data: string[] = await res.json();
    if (id === latest) results.value = data;
  }, 300);
});
onUnmounted(() => clearTimeout(timer));
</script>

<template>
  <div>
    <label>Search <input v-model="query" type="search" /></label>
    <ul data-testid="results">
      <li v-for="r in results" :key="r">{{ r }}</li>
    </ul>
  </div>
</template>
