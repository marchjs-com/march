<script setup lang="ts">
import { ref, watch } from "vue";

interface User {
  id: number;
  name: string;
  email: string;
  bio?: string;
  avatar?: string;
}

const props = defineProps<{ userId: number }>();

const user = ref<User | null>(null);
const loading = ref(true);
const error = ref<string | null>(null);

async function load(id: number) {
  loading.value = true;
  error.value = null;
  try {
    const res = await fetch(`/api/users/${id}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    user.value = await res.json();
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  } finally {
    loading.value = false;
  }
}

watch(() => props.userId, (id) => load(id), { immediate: true });
</script>

<template>
  <article class="profile" :aria-busy="loading">
    <p v-if="loading" role="status">Loading…</p>
    <div v-else-if="error" role="alert">
      <p>Could not load the profile: {{ error }}</p>
      <button type="button" @click="load(userId)">Try again</button>
    </div>
    <template v-else-if="user">
      <img v-if="user.avatar" :src="user.avatar" :alt="user.name" width="64" height="64" />
      <h2>{{ user.name }}</h2>
      <a :href="`mailto:${user.email}`">{{ user.email }}</a>
      <div v-if="user.bio" class="bio" v-html="user.bio"></div>
    </template>
  </article>
</template>
