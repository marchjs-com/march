<script setup lang="ts">
import { computed, ref } from "vue";
const quantity = ref<number | "">(1);
const unitPrice = ref<number | "">(10);
const discount = ref(0);

// An empty, negative or non-numeric field counts as 0.
const amount = (v: number | "") => (typeof v === "number" && v > 0 ? v : 0);
const total = computed(() => amount(quantity.value) * amount(unitPrice.value) * (1 - discount.value / 100));
const formatted = computed(() => "$" + total.value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
</script>

<template>
  <div>
    <label for="quantity">Quantity</label>
    <input id="quantity" v-model.number="quantity" type="number" />
    <label for="unit-price">Unit price</label>
    <input id="unit-price" v-model.number="unitPrice" type="number" step="any" />
    <label for="discount">Discount</label>
    <select id="discount" v-model.number="discount">
      <option :value="0">None</option>
      <option :value="10">10%</option>
      <option :value="20">20%</option>
    </select>
    <p data-testid="total">{{ formatted }}</p>
  </div>
</template>
