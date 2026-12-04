import { query } from "march/data";

type User = { id: number; name: string };

async function loadUsers(): Promise<User[]> {
  const res = await fetch("/api/users");
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export default function App() {
  const users = query(loadUsers, { retry: 0 });
  return (
    <div>
      <If when={users.loading()}><p role="status">Loading…</p></If>
      <If when={users.error() && !users.loading()}>
        <p>Could not load users</p>
        <button onClick={() => users.refetch()}>Retry</button>
      </If>
      <If when={!users.loading() && users()}>
        {(list) => <ul><For each={list} key="id">{(u) => <li>{u().name}</li>}</For></ul>}
      </If>
    </div>
  );
}
