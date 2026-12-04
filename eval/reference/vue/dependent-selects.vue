<script setup lang="ts">
import { computed, ref, watch } from "vue";
const cities: Record<string, string[]> = {
  Türkiye: ["İstanbul", "Ankara", "İzmir"],
  Germany: ["Berlin", "Hamburg", "Munich"],
};
const country = ref("");
const city = ref("");
const options = computed(() => cities[country.value] ?? []);
const choice = computed(() => (country.value && city.value ? `${city.value}, ${country.value}` : ""));
watch(country, () => (city.value = ""));
</script>

<template>
  <div>
    <label for="country">Country</label>
    <select id="country" v-model="country">
      <option value="">Choose a country</option>
      <option v-for="c in Object.keys(cities)" :key="c" :value="c">{{ c }}</option>
    </select>
    <label for="city">City</label>
    <select id="city" v-model="city" :disabled="!country">
      <option value="">Choose a city</option>
      <option v-for="c in options" :key="c" :value="c">{{ c }}</option>
    </select>
    <p data-testid="choice">{{ choice }}</p>
  </div>
</template>
