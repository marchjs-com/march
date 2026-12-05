<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";

interface Todo {
  id: number;
  text: string;
  done: boolean;
}
type Filter = "all" | "active" | "done";

const STORAGE_KEY = "todos";
const FILTERS: Filter[] = ["all", "active", "done"];
const todos = ref<Todo[]>([]);
const draft = ref("");
const filter = ref<Filter>("all");

const visible = computed(() => {
  if (filter.value === "active") return todos.value.filter((t) => !t.done);
  if (filter.value === "done") return todos.value.filter((t) => t.done);
  return todos.value;
});
const remaining = computed(() => todos.value.filter((t) => !t.done).length);

function add() {
  const text = draft.value.trim();
  if (!text) return;
  todos.value.push({ id: Date.now(), text, done: false });
  draft.value = "";
}
function remove(id: number) {
  todos.value = todos.value.filter((t) => t.id !== id);
}
function clearDone() {
  todos.value = todos.value.filter((t) => !t.done);
}

onMounted(() => {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) todos.value = JSON.parse(saved);
});
watch(todos, (list) => localStorage.setItem(STORAGE_KEY, JSON.stringify(list)), { deep: true });
</script>

<template>
  <section class="todos">
    <form @submit.prevent="add">
      <input v-model.trim="draft" placeholder="What needs doing?" aria-label="New todo" />
      <button type="submit" :disabled="!draft">Add</button>
    </form>
    <nav>
      <button
        v-for="f in FILTERS"
        :key="f"
        type="button"
        :class="{ selected: filter === f }"
        @click="filter = f"
      >
        {{ f }}
      </button>
    </nav>
    <ul v-if="visible.length">
      <li v-for="todo in visible" :key="todo.id" :class="{ done: todo.done }">
        <label>
          <input type="checkbox" v-model="todo.done" />
          {{ todo.text }}
        </label>
        <button type="button" :aria-label="`Delete ${todo.text}`" @click="remove(todo.id)">×</button>
      </li>
    </ul>
    <p v-else class="empty">Nothing here.</p>
    <footer>
      <span>{{ remaining }} {{ remaining === 1 ? "item" : "items" }} left</span>
      <button v-show="todos.length > remaining" type="button" @click="clearDone">Clear done</button>
    </footer>
  </section>
</template>

<style scoped>
.todos {
  max-width: 28rem;
}
li.done label {
  text-decoration: line-through;
  opacity: 0.6;
}
nav .selected {
  font-weight: bold;
}
</style>
