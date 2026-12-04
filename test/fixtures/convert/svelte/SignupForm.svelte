<script lang="ts">
  // Svelte 5 runes: $state, $derived, $props with a callback prop
  interface Props {
    onsubmitted?: (email: string) => void;
  }
  let { onsubmitted }: Props = $props();

  let form = $state({ name: "", email: "", password: "", agree: false });
  let touched = $state(false);
  let sending = $state(false);

  const errors = $derived.by(() => {
    const out: Record<string, string> = {};
    if (!form.name.trim()) out.name = "Enter your name";
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email)) out.email = "Enter a valid email";
    if (form.password.length < 8) out.password = "At least 8 characters";
    if (!form.agree) out.agree = "Accept the terms";
    return out;
  });
  const valid = $derived(Object.keys(errors).length === 0);

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    touched = true;
    if (!valid) return;
    sending = true;
    try {
      await fetch("/api/signup", { method: "POST", body: JSON.stringify(form) });
      onsubmitted?.(form.email);
    } finally {
      sending = false;
    }
  }
</script>

<form novalidate onsubmit={submit}>
  <label>
    Name
    <input bind:value={form.name} autocomplete="name" />
  </label>
  {#if touched && errors.name}<p class="error">{errors.name}</p>{/if}

  <label>
    Email
    <input bind:value={form.email} type="email" autocomplete="email" />
  </label>
  {#if touched && errors.email}<p class="error">{errors.email}</p>{/if}

  <label>
    Password
    <input bind:value={form.password} type="password" autocomplete="new-password" />
  </label>
  {#if touched && errors.password}<p class="error">{errors.password}</p>{/if}

  <label class="check">
    <input bind:checked={form.agree} type="checkbox" />
    I accept the terms
  </label>
  {#if touched && errors.agree}<p class="error">{errors.agree}</p>{/if}

  <button type="submit" disabled={sending}>{sending ? "Sending…" : "Sign up"}</button>
</form>

<style>
  .error {
    color: #b00020;
  }
  .check {
    display: flex;
    gap: 0.5rem;
  }
</style>
