<script setup lang="ts">
import { ref } from "vue";
const dialog = ref<HTMLDialogElement | null>(null);
const opener = ref<HTMLButtonElement | null>(null);
const cancel = ref<HTMLButtonElement | null>(null);
const status = ref("");

function open() {
  dialog.value?.showModal();
  cancel.value?.focus();
}
function close(result: string) {
  dialog.value?.close();
  status.value = result;
  opener.value?.focus();
}
</script>

<template>
  <div>
    <button ref="opener" type="button" @click="open">Delete file</button>
    <output data-testid="status">{{ status }}</output>
    <dialog
      ref="dialog"
      aria-modal="true"
      aria-labelledby="dialog-title"
      @cancel.prevent="close('Kept')"
      @keydown.escape.prevent="close('Kept')"
    >
      <h2 id="dialog-title">Delete file?</h2>
      <button ref="cancel" type="button" @click="close('Kept')">Cancel</button>
      <button type="button" @click="close('Deleted')">Delete</button>
    </dialog>
  </div>
</template>
