<script setup lang="ts">
import { ref } from "vue";
const rating = ref(0);
</script>

<template>
  <div>
    <fieldset>
      <legend>Rating</legend>
      <label v-for="n in 5" :key="n">
        <input v-model="rating" type="radio" name="rating" :value="n" />
        {{ n }} {{ n === 1 ? "star" : "stars" }}
      </label>
    </fieldset>
    <p data-testid="rating-text">{{ rating ? `${rating} of 5` : "Not rated" }}</p>
  </div>
</template>
