<script setup lang="ts">
import { ref } from "vue";
const fruits = ["Apple", "Banana", "Cherry", "Date"];
const active = ref(-1);
const selected = ref(-1);

function onKeydown(e: KeyboardEvent) {
  if (e.key === "ArrowDown") active.value = Math.min(active.value + 1, fruits.length - 1);
  else if (e.key === "ArrowUp") active.value = Math.max(active.value - 1, 0);
  else if ((e.key === "Enter" || e.key === " ") && active.value >= 0) selected.value = active.value;
  else return;
  e.preventDefault();
}
function pick(i: number) {
  active.value = i;
  selected.value = i;
}
</script>

<template>
  <div>
    <span id="fruit-label">Fruit</span>
    <ul
      role="listbox"
      aria-labelledby="fruit-label"
      tabindex="0"
      :aria-activedescendant="active >= 0 ? `fruit-${active}` : undefined"
      @keydown="onKeydown"
    >
      <li
        v-for="(fruit, i) in fruits"
        :id="`fruit-${i}`"
        :key="fruit"
        role="option"
        :aria-selected="selected === i"
        :style="{ background: active === i ? '#dbeafe' : undefined, fontWeight: selected === i ? 'bold' : undefined }"
        @click="pick(i)"
      >
        {{ fruit }}
      </li>
    </ul>
    <p>Picked: <output data-testid="picked">{{ fruits[selected] ?? "" }}</output></p>
  </div>
</template>
