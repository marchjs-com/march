import { useState, type FormEvent } from "react";

type Errors = { email?: string; password?: string };

export default function App() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [pending, setPending] = useState(false);
  const [welcome, setWelcome] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const next: Errors = {};
    if (!email.includes("@")) next.email = "Enter a valid email";
    if (password.length < 8) next.password = "Password must be at least 8 characters";
    setErrors(next);
    if (next.email || next.password) return;

    setPending(true);
    setFailed(false);
    setWelcome(null);
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setWelcome((await res.json()).name);
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <label htmlFor="email">Email</label>
      <input
        id="email"
        type="email"
        value={email}
        aria-invalid={errors.email ? true : undefined}
        aria-describedby={errors.email ? "email-error" : undefined}
        onChange={(e) => setEmail(e.target.value)}
      />
      {errors.email && <p id="email-error">{errors.email}</p>}
      <label htmlFor="password">Password</label>
      <input
        id="password"
        type="password"
        value={password}
        aria-invalid={errors.password ? true : undefined}
        aria-describedby={errors.password ? "password-error" : undefined}
        onChange={(e) => setPassword(e.target.value)}
      />
      {errors.password && <p id="password-error">{errors.password}</p>}
      <button type="submit" disabled={pending}>Sign in</button>
      {failed && <p role="alert">Wrong email or password</p>}
      {welcome && <p>Welcome back, {welcome}!</p>}
    </form>
  );
}
