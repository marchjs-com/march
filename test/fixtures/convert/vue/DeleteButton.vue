<script setup lang="ts">
import { ref } from "vue";
import Modal from "./Modal.vue";

const props = defineProps<{ item: string }>();
const emit = defineEmits<{ (e: "deleted", item: string): void }>();
const open = ref(false);
const reason = ref("");

function onConfirm(value: string) {
  open.value = false;
  if (value === "delete") emit("deleted", props.item);
}
</script>

<template>
  <div>
    <button type="button" @click="open = true">Delete {{ item }}</button>
    <Modal :open="open" :title="`Delete ${item}?`" close-label="Cancel" @close="open = false" @confirm="onConfirm">
      <p>This cannot be undone.</p>
      <label>Reason <input v-model="reason" /></label>
      <template #footer="{ confirm }">
        <button type="button" @click="open = false">Keep</button>
        <button type="button" class="danger" @click="confirm('delete')">Delete</button>
      </template>
    </Modal>
  </div>
</template>
