<script setup lang="ts">
import { ref, watchEffect } from "vue";
const dark = ref(localStorage.getItem("theme") === "dark");
watchEffect(() => {
  document.documentElement.classList.toggle("dark", dark.value);
  localStorage.setItem("theme", dark.value ? "dark" : "light");
});
</script>

<template>
  <button type="button" :aria-pressed="dark" @click="dark = !dark">Dark mode</button>
</template>
