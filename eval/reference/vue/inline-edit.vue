<script setup lang="ts">
import { ref } from "vue";
interface Person { id: number; name: string }
const people = ref<Person[]>([
  { id: 1, name: "Ada" },
  { id: 2, name: "Grace" },
  { id: 3, name: "Linus" },
]);
const editing = ref<number | null>(null);
const draft = ref("");
const vFocus = { mounted: (el: HTMLElement) => el.focus() };

function edit(person: Person) {
  editing.value = person.id;
  draft.value = person.name;
}
function save(person: Person) {
  const name = draft.value.trim();
  if (name) person.name = name;
  editing.value = null;
}
</script>

<template>
  <ul data-testid="people">
    <li v-for="person in people" :key="person.id">
      <input
        v-if="editing === person.id"
        v-model="draft"
        v-focus
        type="text"
        aria-label="Edit name"
        @keydown.enter.prevent="save(person)"
        @keydown.escape="editing = null"
      />
      <template v-else>
        {{ person.name }}
        <button type="button" :aria-label="`Edit ${person.name}`" @click="edit(person)">Edit</button>
      </template>
    </li>
  </ul>
</template>
