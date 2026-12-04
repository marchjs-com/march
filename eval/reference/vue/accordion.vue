<script setup lang="ts">
import { ref } from "vue";
const sections = ["Shipping", "Returns", "Warranty"];
const open = ref<string | null>(null);
</script>

<template>
  <div>
    <section v-for="name in sections" :key="name">
      <h3>
        <button
          type="button"
          :aria-expanded="open === name"
          :aria-controls="`section-${name}`"
          @click="open = open === name ? null : name"
        >
          {{ name }}
        </button>
      </h3>
      <div :id="`section-${name}`" :hidden="open !== name">{{ name }} details</div>
    </section>
  </div>
</template>
