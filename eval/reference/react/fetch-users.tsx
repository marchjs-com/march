import { useEffect, useState } from "react";

type User = { id: number; name: string };

export default function App() {
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<"loading" | "error" | "ready">("loading");
  const [users, setUsers] = useState<User[]>([]);

  useEffect(() => {
    let current = true;
    fetch("/api/users")
      .then((res) => {
        if (!res.ok) throw new Error(String(res.status));
        return res.json();
      })
      .then((data: User[]) => {
        if (!current) return;
        setUsers(data);
        setStatus("ready");
      })
      .catch(() => current && setStatus("error"));
    return () => {
      current = false;
    };
  }, [attempt]);

  function retry() {
    setStatus("loading");
    setAttempt(attempt + 1);
  }

  if (status === "loading") return <p role="status">Loading…</p>;
  if (status === "error") {
    return (
      <div>
        <p>Could not load users</p>
        <button onClick={retry}>Retry</button>
      </div>
    );
  }
  return (
    <ul>
      {users.map((u) => <li key={u.id}>{u.name}</li>)}
    </ul>
  );
}
