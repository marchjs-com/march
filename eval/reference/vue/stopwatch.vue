<script setup lang="ts">
import { onUnmounted, ref } from "vue";
const elapsed = ref(0); // ms
let base = 0; // ms accumulated before the current run
let startedAt = 0;
let timer = 0;

const tick = () => (elapsed.value = base + performance.now() - startedAt);
function start() {
  if (timer) return;
  startedAt = performance.now();
  timer = window.setInterval(tick, 50);
}
function halt() {
  clearInterval(timer);
  timer = 0;
}
function stop() {
  if (!timer) return;
  tick();
  halt();
  base = elapsed.value;
}
function reset() {
  halt();
  base = elapsed.value = 0;
}
onUnmounted(halt);
</script>

<template>
  <div>
    <output data-testid="time">{{ (elapsed / 1000).toFixed(1) }}</output>
    <button type="button" @click="start">Start</button>
    <button type="button" @click="stop">Stop</button>
    <button type="button" @click="reset">Reset</button>
  </div>
</template>
