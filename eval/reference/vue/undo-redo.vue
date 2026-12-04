<script setup lang="ts">
import { computed, ref } from "vue";
const colors = ["red", "green", "blue"];
const history = ref<string[][]>([[]]); // every state the list has been in
const index = ref(0); // the current one
const list = computed(() => history.value[index.value]);

function add(color: string) {
  history.value = [...history.value.slice(0, index.value + 1), [...list.value, color]];
  index.value++;
}
</script>

<template>
  <div>
    <button v-for="c in colors" :key="c" type="button" @click="add(c)">Add {{ c }}</button>
    <button type="button" :disabled="index === 0" @click="index--">Undo</button>
    <button type="button" :disabled="index === history.length - 1" @click="index++">Redo</button>
    <ul data-testid="colors">
      <li v-for="(c, i) in list" :key="i">{{ c }}</li>
    </ul>
  </div>
</template>
