<script setup lang="ts">
import { ref } from "vue";
const tabs = ["Profile", "Settings", "Billing"];
const selected = ref(0);

function onKeydown(e: KeyboardEvent, i: number) {
  const last = tabs.length - 1;
  const target: Record<string, number> = {
    ArrowRight: i === last ? 0 : i + 1,
    ArrowLeft: i === 0 ? last : i - 1,
    Home: 0,
    End: last,
  };
  if (!(e.key in target)) return;
  e.preventDefault();
  selected.value = target[e.key];
  (e.currentTarget as HTMLElement).parentElement!.querySelectorAll<HTMLElement>('[role="tab"]')[target[e.key]].focus();
}
</script>

<template>
  <div>
    <div role="tablist" aria-label="Sections">
      <button
        v-for="(tab, i) in tabs"
        :id="`tab-${i}`"
        :key="tab"
        type="button"
        role="tab"
        aria-controls="panel"
        :aria-selected="selected === i"
        :tabindex="selected === i ? 0 : -1"
        @click="selected = i"
        @keydown="onKeydown($event, i)"
      >
        {{ tab }}
      </button>
    </div>
    <div id="panel" role="tabpanel" :aria-labelledby="`tab-${selected}`" tabindex="0">{{ tabs[selected] }} panel</div>
  </div>
</template>
