<script setup lang="ts">
import { computed, reactive, ref } from "vue";

const emit = defineEmits<{ (e: "submitted", email: string): void }>();

const form = reactive({ name: "", email: "", password: "", agree: false });
const touched = ref(false);
const sending = ref(false);

const errors = computed(() => {
  const out: Record<string, string> = {};
  if (!form.name.trim()) out.name = "Enter your name";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email)) out.email = "Enter a valid email";
  if (form.password.length < 8) out.password = "At least 8 characters";
  if (!form.agree) out.agree = "Accept the terms";
  return out;
});
const valid = computed(() => Object.keys(errors.value).length === 0);

async function submit() {
  touched.value = true;
  if (!valid.value) return;
  sending.value = true;
  try {
    await fetch("/api/signup", { method: "POST", body: JSON.stringify(form) });
    emit("submitted", form.email);
  } finally {
    sending.value = false;
  }
}
</script>

<template>
  <form novalidate @submit.prevent="submit">
    <label>
      Name
      <input v-model="form.name" autocomplete="name" />
    </label>
    <p v-if="touched && errors.name" class="error">{{ errors.name }}</p>

    <label>
      Email
      <input v-model="form.email" type="email" autocomplete="email" />
    </label>
    <p v-if="touched && errors.email" class="error">{{ errors.email }}</p>

    <label>
      Password
      <input v-model="form.password" type="password" autocomplete="new-password" />
    </label>
    <p v-if="touched && errors.password" class="error">{{ errors.password }}</p>

    <label class="check">
      <input v-model="form.agree" type="checkbox" />
      I accept the terms
    </label>
    <p v-if="touched && errors.agree" class="error">{{ errors.agree }}</p>

    <button type="submit" :disabled="sending">{{ sending ? "Sending…" : "Sign up" }}</button>
  </form>
</template>

<style scoped>
.error {
  color: #b00020;
  margin: 0 0 0.5rem;
}
.check {
  display: flex;
  gap: 0.5rem;
}
</style>
