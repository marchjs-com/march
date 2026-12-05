<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch, nextTick } from "vue";

const props = withDefaults(defineProps<{ open: boolean; title: string; closeLabel?: string }>(), {
  closeLabel: "Close",
});
const emit = defineEmits<{ (e: "close"): void; (e: "confirm", value: string): void }>();

const panel = ref<HTMLDivElement | null>(null);

function onKey(e: KeyboardEvent) {
  if (e.key === "Escape" && props.open) emit("close");
}
onMounted(() => window.addEventListener("keydown", onKey));
onUnmounted(() => window.removeEventListener("keydown", onKey));

watch(
  () => props.open,
  async (open) => {
    if (open) {
      await nextTick();
      panel.value?.focus();
    }
  },
);
</script>

<template>
  <div v-if="open" class="backdrop" @click.self="emit('close')">
    <div ref="panel" class="panel" role="dialog" aria-modal="true" :aria-label="title" tabindex="-1">
      <header>
        <h2>{{ title }}</h2>
        <button type="button" :aria-label="closeLabel" @click="$emit('close')">×</button>
      </header>
      <div class="body">
        <slot>Nothing to show.</slot>
      </div>
      <footer>
        <slot name="footer" :confirm="(v: string) => emit('confirm', v)">
          <button type="button" @click="emit('confirm', 'ok')">OK</button>
        </slot>
      </footer>
    </div>
  </div>
</template>

<style scoped>
.backdrop {
  position: fixed;
  inset: 0;
  background: rgb(0 0 0 / 0.4);
  display: grid;
  place-items: center;
}
.panel {
  background: white;
  border-radius: 8px;
  padding: 1rem;
  min-width: 20rem;
}
.panel:focus-visible {
  outline: 2px solid royalblue;
}
</style>
