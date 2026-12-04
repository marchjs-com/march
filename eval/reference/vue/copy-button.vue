<script setup lang="ts">
import { onUnmounted, ref } from "vue";
const CODE = "MARCH-2026";
const copied = ref(false);
let timer = 0;

async function copy() {
  try {
    await navigator.clipboard.writeText(CODE);
    copied.value = true;
    clearTimeout(timer);
    timer = window.setTimeout(() => (copied.value = false), 1000);
  } catch {
    // the clipboard is not available: keep the button as it is
  }
}
onUnmounted(() => clearTimeout(timer));
</script>

<template>
  <div>
    <code data-testid="code">{{ CODE }}</code>
    <button type="button" @click="copy">{{ copied ? "Copied!" : "Copy" }}</button>
  </div>
</template>
