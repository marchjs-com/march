<script setup lang="ts">
import { onUnmounted, ref } from "vue";
const KEY = "draft";
const draft = ref(localStorage.getItem(KEY) ?? "");
const pending = ref(false);
let timer = 0;

function schedule() {
  pending.value = true;
  clearTimeout(timer);
  timer = window.setTimeout(() => {
    localStorage.setItem(KEY, draft.value);
    pending.value = false;
  }, 500);
}
function clear() {
  clearTimeout(timer);
  draft.value = "";
  localStorage.removeItem(KEY);
  pending.value = false;
}
onUnmounted(() => clearTimeout(timer));
</script>

<template>
  <div>
    <label for="draft">Draft</label>
    <textarea id="draft" v-model="draft" @input="schedule"></textarea>
    <button type="button" @click="clear">Clear</button>
    <p data-testid="save-state">{{ pending ? "Unsaved changes" : "Saved" }}</p>
  </div>
</template>
