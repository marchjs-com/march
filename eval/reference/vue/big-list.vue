<script setup lang="ts">
import { shallowRef } from "vue";
const original = Array.from({ length: 1000 }, (_, i) => i + 1);
const rows = shallowRef(original);
const reverse = () => (rows.value = [...rows.value].reverse());
const removeEven = () => (rows.value = rows.value.filter((n) => n % 2));
const restore = () => (rows.value = original);
</script>

<template>
  <div>
    <button type="button" @click="reverse">Reverse</button>
    <button type="button" @click="removeEven">Remove even</button>
    <button type="button" @click="restore">Restore</button>
    <p>Total: <span data-testid="total">{{ rows.length }}</span></p>
    <ul data-testid="rows">
      <li v-for="n in rows" :key="n">Row {{ n }}</li>
    </ul>
  </div>
</template>
