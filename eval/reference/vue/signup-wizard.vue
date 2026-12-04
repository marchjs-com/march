<script setup lang="ts">
import { ref } from "vue";
const step = ref(1);
const name = ref("");
const email = ref("");
const done = ref(false);

function advance() {
  if (step.value === 1 && name.value.trim()) step.value = 2;
  else if (step.value === 2 && email.value.includes("@")) step.value = 3;
  else if (step.value === 3) done.value = true;
}
</script>

<template>
  <p v-if="done">All done</p>
  <form v-else @submit.prevent="advance">
    <p data-testid="step">Step {{ step }} of 3</p>
    <template v-if="step === 1">
      <label>Name <input v-model="name" type="text" /></label>
      <button type="submit">Next</button>
    </template>
    <template v-else-if="step === 2">
      <label>Email <input v-model="email" type="email" /></label>
      <button type="button" @click="step = 1">Back</button>
      <button type="submit">Next</button>
    </template>
    <template v-else>
      <p data-testid="summary">Name: {{ name.trim() }}, Email: {{ email.trim() }}</p>
      <button type="button" @click="step = 2">Back</button>
      <button type="submit">Submit</button>
    </template>
  </form>
</template>
