<script setup lang="ts">
import { computed, ref } from "vue";
const LIMIT = 20;
const message = ref("");
const remaining = computed(() => LIMIT - message.value.length);
const over = computed(() => remaining.value < 0);
const canSend = computed(() => message.value.trim() !== "" && !over.value);
</script>

<template>
  <div>
    <label for="message">Message</label>
    <textarea id="message" v-model="message"></textarea>
    <p><span data-testid="remaining" :data-over="over">{{ remaining }}</span></p>
    <button type="button" :disabled="!canSend">Send</button>
  </div>
</template>
