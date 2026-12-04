<script setup lang="ts">
import { onUnmounted, ref } from "vue";
const toasts = ref<number[]>([]);
const timers = new Set<number>();
let nextId = 1;

const dismiss = (id: number) => (toasts.value = toasts.value.filter((x) => x !== id));
function save() {
  const id = nextId++;
  toasts.value = [...toasts.value, id];
  const timer = window.setTimeout(() => {
    timers.delete(timer);
    dismiss(id);
  }, 1500);
  timers.add(timer);
}
onUnmounted(() => timers.forEach(clearTimeout));
</script>

<template>
  <div>
    <button type="button" @click="save">Save</button>
    <div data-testid="toasts">
      <div v-for="id in toasts" :key="id" role="status">
        <span>Saved</span> <button type="button" @click="dismiss(id)">Dismiss</button>
      </div>
    </div>
  </div>
</template>
