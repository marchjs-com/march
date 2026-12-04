<script setup lang="ts">
import { computed, reactive } from "vue";
const products = [
  { name: "Notebook", cents: 450 },
  { name: "Pen", cents: 125 },
  { name: "Backpack", cents: 3999 },
];
const money = (cents: number) => (cents / 100).toFixed(2);
const quantities = reactive<Record<string, number>>({});

const change = (name: string, delta: number) => {
  quantities[name] = Math.max(0, (quantities[name] ?? 0) + delta);
};
const inCart = computed(() => products.filter((p) => quantities[p.name] > 0));
const count = computed(() => inCart.value.reduce((sum, p) => sum + quantities[p.name], 0));
const total = computed(() => inCart.value.reduce((sum, p) => sum + quantities[p.name] * p.cents, 0));
</script>

<template>
  <div>
    <ul>
      <li v-for="p in products" :key="p.name">
        {{ p.name }} ${{ money(p.cents) }} <button type="button" @click="change(p.name, 1)">Add {{ p.name }}</button>
      </li>
    </ul>
    <h2>Cart (<output data-testid="count">{{ count }}</output>)</h2>
    <ul>
      <li v-for="p in inCart" :key="p.name">
        {{ p.name }} × <span :data-testid="`qty-${p.name.toLowerCase()}`">{{ quantities[p.name] }}</span>
        <button type="button" :aria-label="`Remove one ${p.name}`" @click="change(p.name, -1)">−</button>
      </li>
    </ul>
    <p data-testid="total">Total: ${{ money(total) }}</p>
  </div>
</template>
