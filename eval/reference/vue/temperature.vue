<script setup lang="ts">
import { ref } from "vue";
const celsius = ref("");
const fahrenheit = ref("");
const format = (n: number) => String(Math.round(n * 10) / 10);

function fromCelsius(e: Event) {
  celsius.value = (e.target as HTMLInputElement).value;
  const c = parseFloat(celsius.value);
  if (!isNaN(c)) fahrenheit.value = format((c * 9) / 5 + 32);
}
function fromFahrenheit(e: Event) {
  fahrenheit.value = (e.target as HTMLInputElement).value;
  const f = parseFloat(fahrenheit.value);
  if (!isNaN(f)) celsius.value = format(((f - 32) * 5) / 9);
}
</script>

<template>
  <div>
    <label for="celsius">Celsius</label>
    <input id="celsius" type="number" step="any" :value="celsius" @input="fromCelsius" />
    <label for="fahrenheit">Fahrenheit</label>
    <input id="fahrenheit" type="number" step="any" :value="fahrenheit" @input="fromFahrenheit" />
  </div>
</template>
