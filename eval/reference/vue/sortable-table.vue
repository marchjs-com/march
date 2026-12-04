<script setup lang="ts">
import { computed, ref } from "vue";
type Column = "name" | "age";
const people = [
  { name: "Ada", age: 36 },
  { name: "Linus", age: 28 },
  { name: "Grace", age: 45 },
  { name: "Alan", age: 41 },
  { name: "Margaret", age: 33 },
];
const columns: { key: Column; label: string }[] = [
  { key: "name", label: "Name" },
  { key: "age", label: "Age" },
];
const sortKey = ref<Column | null>(null);
const descending = ref(false);

const rows = computed(() => {
  const key = sortKey.value;
  if (!key) return people;
  const sign = descending.value ? -1 : 1;
  return [...people].sort((a, b) => sign * (key === "age" ? a.age - b.age : a.name.localeCompare(b.name)));
});

function sortBy(key: Column) {
  descending.value = sortKey.value === key && !descending.value;
  sortKey.value = key;
}
const ariaSort = (key: Column) => (sortKey.value !== key ? "none" : descending.value ? "descending" : "ascending");
</script>

<template>
  <table>
    <thead>
      <tr>
        <th v-for="c in columns" :key="c.key" scope="col" :aria-sort="ariaSort(c.key)">
          <button type="button" @click="sortBy(c.key)">{{ c.label }}</button>
        </th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="p in rows" :key="p.name">
        <td>{{ p.name }}</td>
        <td>{{ p.age }}</td>
      </tr>
    </tbody>
  </table>
</template>
