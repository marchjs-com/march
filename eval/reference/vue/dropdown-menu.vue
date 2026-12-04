<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref } from "vue";
const actions = ["Edit", "Duplicate", "Archive"];
const open = ref(false);
const last = ref("");
const root = ref<HTMLElement | null>(null);
const trigger = ref<HTMLButtonElement | null>(null);
const items = ref<HTMLButtonElement[]>([]);

const closeOutside = (e: PointerEvent) => {
  if (!root.value?.contains(e.target as Node)) open.value = false;
};
onMounted(() => document.addEventListener("pointerdown", closeOutside));
onUnmounted(() => document.removeEventListener("pointerdown", closeOutside));

async function toggle() {
  open.value = !open.value;
  if (open.value) {
    await nextTick();
    items.value[0]?.focus();
  }
}
function close() {
  open.value = false;
  trigger.value?.focus();
}
function move(step: number) {
  const i = items.value.indexOf(document.activeElement as HTMLButtonElement);
  items.value[(i + step + actions.length) % actions.length]?.focus();
}
function onKeydown(e: KeyboardEvent) {
  if (e.key === "ArrowDown") move(1);
  else if (e.key === "ArrowUp") move(-1);
  else if (e.key === "Escape") close();
  else return;
  e.preventDefault();
}
function choose(action: string) {
  last.value = action;
  close();
}
</script>

<template>
  <div>
    <div ref="root" @keydown="onKeydown">
      <button ref="trigger" type="button" aria-haspopup="menu" :aria-expanded="open" @click="toggle">Actions</button>
      <div v-if="open" role="menu" aria-label="Actions">
        <button
          v-for="action in actions"
          :key="action"
          ref="items"
          type="button"
          role="menuitem"
          tabindex="-1"
          @click="choose(action)"
        >
          {{ action }}
        </button>
      </div>
    </div>
    <p>Last action: <output data-testid="last-action">{{ last }}</output></p>
  </div>
</template>
