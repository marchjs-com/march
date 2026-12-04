<script setup lang="ts">
import { computed, ref } from "vue";
interface Todo { id: number; text: string; done: boolean }
const todos = ref<Todo[]>([]);
const draft = ref("");
let nextId = 1;
const left = computed(() => todos.value.filter((t) => !t.done).length);

function add() {
  const text = draft.value.trim();
  if (!text) return;
  todos.value.push({ id: nextId++, text, done: false });
  draft.value = "";
}
function remove(todo: Todo) {
  todos.value = todos.value.filter((t) => t.id !== todo.id);
}
</script>

<template>
  <div>
    <form @submit.prevent="add">
      <label>New todo <input v-model="draft" type="text" /></label>
      <button type="submit">Add</button>
    </form>
    <ul data-testid="todos">
      <li v-for="todo in todos" :key="todo.id">
        <label><input v-model="todo.done" type="checkbox" /> {{ todo.text }}</label>
        <button type="button" :aria-label="`Delete ${todo.text}`" @click="remove(todo)">×</button>
      </li>
    </ul>
    <p data-testid="left">{{ left }} left</p>
  </div>
</template>
