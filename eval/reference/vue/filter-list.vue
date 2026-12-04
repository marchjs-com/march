<script setup lang="ts">
import { computed, ref } from "vue";
const fruits = ["Apple", "Apricot", "Banana", "Blackberry", "Blueberry", "Cherry", "Grape", "Lemon", "Mango", "Orange", "Peach", "Pear"];
const query = ref("");
const matches = computed(() => {
  const q = query.value.toLowerCase();
  return fruits.filter((f) => f.toLowerCase().includes(q));
});
</script>

<template>
  <div>
    <label>Search <input v-model="query" type="search" /></label>
    <ul data-testid="results">
      <li v-for="fruit in matches" :key="fruit">{{ fruit }}</li>
    </ul>
    <p v-if="!matches.length">No matches</p>
  </div>
</template>
