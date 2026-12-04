export default function App() {
  let $email = "";
  let $password = "";
  let $errors: { email?: string; password?: string } = {};
  let $pending = false;
  let $result: { ok: boolean; text: string } | null = null;
  const submit = async (e: Event) => {
    e.preventDefault();
    const errors: { email?: string; password?: string } = {};
    if (!$email.includes("@")) errors.email = "Enter a valid email";
    if ($password.length < 8) errors.password = "Password must be at least 8 characters";
    $errors = errors;
    if (errors.email || errors.password) return;
    $pending = true;
    $result = null;
    try {
      const res = await fetch("/api/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: $email, password: $password }) });
      $result = res.ok ? { ok: true, text: `Welcome back, ${(await res.json()).name}!` } : { ok: false, text: "Wrong email or password" };
    } catch {
      $result = { ok: false, text: "Wrong email or password" };
    } finally {
      $pending = false;
    }
  };
  return (
    <form onSubmit={submit} novalidate>
      <label>Email <input type="email" bind:value={$email} aria-invalid={$errors.email ? "true" : "false"} /></label>
      <If when={$errors.email}><p>{$errors.email}</p></If>
      <label>Password <input type="password" bind:value={$password} aria-invalid={$errors.password ? "true" : "false"} /></label>
      <If when={$errors.password}><p>{$errors.password}</p></If>
      <button type="submit" disabled={$pending}>Sign in</button>
      <If when={$result}>
        {(r) => (r.ok ? <p>{r.text}</p> : <p role="alert">{r.text}</p>)}
      </If>
    </form>
  );
}
