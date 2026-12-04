<script setup lang="ts">
import { onMounted, ref } from "vue";
interface User { id: number; name: string }
const status = ref<"loading" | "error" | "ready">("loading");
const users = ref<User[]>([]);

async function load() {
  status.value = "loading";
  try {
    const res = await fetch("/api/users");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    users.value = await res.json();
    status.value = "ready";
  } catch {
    status.value = "error";
  }
}
onMounted(load);
</script>

<template>
  <div>
    <p v-if="status === 'loading'" role="status">Loading…</p>
    <template v-else-if="status === 'error'">
      <p>Could not load users</p>
      <button type="button" @click="load">Retry</button>
    </template>
    <ul v-else>
      <li v-for="u in users" :key="u.id">{{ u.name }}</li>
    </ul>
  </div>
</template>
