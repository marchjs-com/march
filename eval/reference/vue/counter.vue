<script setup lang="ts">
import { ref } from "vue";
const count = ref(0);
</script>

<template>
  <div>
    <output data-testid="count">{{ count }}</output>
    <button @click="count++">Increment</button>
    <button @click="count = Math.max(0, count - 1)" :disabled="count === 0">Decrement</button>
    <button @click="count = 0">Reset</button>
  </div>
</template>
