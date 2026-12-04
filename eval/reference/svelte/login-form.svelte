<script lang="ts">
  let email = $state("");
  let password = $state("");
  let emailError = $state("");
  let passwordError = $state("");
  let pending = $state(false);
  let failed = $state(false);
  let user = $state<string | null>(null);

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    if (pending) return;
    emailError = email.includes("@") ? "" : "Enter a valid email";
    passwordError = password.length >= 8 ? "" : "Password must be at least 8 characters";
    if (emailError || passwordError) return;

    pending = true;
    failed = false;
    user = null;
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      user = (await res.json()).name;
    } catch {
      failed = true;
    } finally {
      pending = false;
    }
  }
</script>

<form novalidate onsubmit={submit}>
  <label>Email <input bind:value={email} type="email" aria-invalid={emailError ? "true" : undefined} /></label>
  {#if emailError}<p>{emailError}</p>{/if}
  <label>Password <input bind:value={password} type="password" aria-invalid={passwordError ? "true" : undefined} /></label>
  {#if passwordError}<p>{passwordError}</p>{/if}
  <button type="submit" disabled={pending}>Sign in</button>
  {#if failed}<p role="alert">Wrong email or password</p>{/if}
  {#if user !== null}<p>Welcome back, {user}!</p>{/if}
</form>
