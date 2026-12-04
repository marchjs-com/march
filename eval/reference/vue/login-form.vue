<script setup lang="ts">
import { ref } from "vue";
const email = ref("");
const password = ref("");
const emailError = ref("");
const passwordError = ref("");
const pending = ref(false);
const failed = ref(false);
const user = ref<string | null>(null);

async function submit() {
  if (pending.value) return;
  emailError.value = email.value.includes("@") ? "" : "Enter a valid email";
  passwordError.value = password.value.length >= 8 ? "" : "Password must be at least 8 characters";
  if (emailError.value || passwordError.value) return;

  pending.value = true;
  failed.value = false;
  user.value = null;
  try {
    const res = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.value, password: password.value }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    user.value = (await res.json()).name;
  } catch {
    failed.value = true;
  } finally {
    pending.value = false;
  }
}
</script>

<template>
  <form novalidate @submit.prevent="submit">
    <label>Email <input v-model="email" type="email" :aria-invalid="emailError ? 'true' : undefined" /></label>
    <p v-if="emailError">{{ emailError }}</p>
    <label>Password <input v-model="password" type="password" :aria-invalid="passwordError ? 'true' : undefined" /></label>
    <p v-if="passwordError">{{ passwordError }}</p>
    <button type="submit" :disabled="pending">Sign in</button>
    <p v-if="failed" role="alert">Wrong email or password</p>
    <p v-if="user !== null">Welcome back, {{ user }}!</p>
  </form>
</template>
