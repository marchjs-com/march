<script setup lang="ts">
import { ref, watch } from "vue";
const page = ref(1);
const pages = ref(0);
const items = ref<string[]>([]);

watch(
  page,
  async (p) => {
    const res = await fetch(`/api/items?page=${p}`);
    const data: { items: string[]; pages: number } = await res.json();
    if (p !== page.value) return; // a newer page was requested meanwhile
    items.value = data.items;
    pages.value = data.pages;
  },
  { immediate: true },
);
</script>

<template>
  <div>
    <ul>
      <li v-for="item in items" :key="item">{{ item }}</li>
    </ul>
    <p v-if="pages" data-testid="page">Page {{ page }} of {{ pages }}</p>
    <button type="button" :disabled="page <= 1" @click="page--">Previous</button>
    <button type="button" :disabled="page >= pages" @click="page++">Next</button>
  </div>
</template>
