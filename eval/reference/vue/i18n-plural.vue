<script setup lang="ts">
import { computed, ref, watchEffect } from "vue";
const MESSAGES = {
  en: {
    welcome: "Welcome",
    add: "Add item",
    items: (n: number) => (n === 0 ? "No items" : n === 1 ? "1 item" : `${n} items`),
  },
  tr: {
    welcome: "Hoş geldiniz",
    add: "Öğe ekle",
    items: (n: number) => (n === 0 ? "Öğe yok" : `${n} öğe`),
  },
};
const lang = ref<keyof typeof MESSAGES>("en");
const count = ref(0);
const m = computed(() => MESSAGES[lang.value]);
watchEffect(() => (document.documentElement.lang = lang.value));
</script>

<template>
  <div>
    <label for="language">Language</label>
    <select id="language" v-model="lang">
      <option value="en">English</option>
      <option value="tr">Türkçe</option>
    </select>
    <h1>{{ m.welcome }}</h1>
    <button type="button" @click="count++">{{ m.add }}</button>
    <p data-testid="items">{{ m.items(count) }}</p>
  </div>
</template>
