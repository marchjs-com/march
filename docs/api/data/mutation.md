`mutation(fn, options?)` wraps a **write operation** (create, update, delete, a form submit) into a function you can
call, which also tells your UI whether it is running, what it returned and whether it failed. After it succeeds it can
refresh the queries that show the changed data. It is the write counterpart of `query`.

## When to use

- Anything that changes data on the server: `save(user)`, `remove(id)`, `send(message)`.
- Reading data: `query`.
- You want the button to show a spinner and to be disabled while saving: use `save.pending()`.
- The list should update before the server answers: `optimistic`.

## How it works

`mutation` returns an async function `run(vars)` (the "variables" are your single argument) with three reactive reads:
`pending()`, `error()` and `result()` (the last successful result). Calling it does, in order:

1. `optimistic(vars)` runs first, if given. It may change your state at once and return an **undo** function.
2. `pending` becomes true and `error` is cleared.
3. `fn(vars)` runs. On success: the result is stored (`result()`), every key in `invalidates` is invalidated (cached data
   dropped and active queries refetched), `onSuccess(result, vars)` is awaited, and the promise resolves with the result.
4. On failure: if `fn` failed, the undo function runs (an error after the server accepted the write, in `invalidates` or
   `onSuccess`, does **not** undo the optimistic change), `error()` is set, `onError(e, vars)` (or the global one from `configure`) is
   called, and the promise **rejects**, so `await save(u)` needs a `try/catch` where you care.
5. Finally `pending` becomes false.

A mutation is **not retried** automatically (a write may not be safe to repeat). It does not cancel anything; calling it
twice runs two operations, and `pending()` stays true until both have settled.

## Parameters

- `fn` — `(vars) => result | Promise<result>`: does the write (usually `fetchJson`).
- `options.invalidates` — query key prefixes to refresh after success (`["users"]`, see `invalidate`).
- `options.optimistic` — `(vars) => void | (() => void)`; apply the expected change now, return how to undo it.
- `options.onSuccess` — `(result, vars)`, awaited before the call resolves. If it throws, the call fails as a whole.
- `options.onError` — `(error, vars)`.

## Returns

A `Mutation<V, R>`: callable as `(vars) => Promise<R>`, plus `pending()`, `error()`, `result()`.

## Example

```tsx
import { mutation, query, fetchJson } from "march/data";

type Todo = { id: number; title: string; done: boolean };

export function Todos() {
  const todos = query<Todo[]>("/api/todos");

  const toggle = mutation((t: Todo) =>
    fetchJson<Todo>(`/api/todos/${t.id}`, { method: "PATCH", body: { done: !t.done } }), {
    // show the change immediately; undo if the server refuses
    optimistic: (t) => {
      const before = todos();
      todos.mutate((list) => list?.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)));
      return () => todos.mutate(before);
    },
    invalidates: ["/api/todos"],
  });

  return (
    <ul>
      {() => (todos() ?? []).map((t) => (
        <li><label><input type="checkbox" checked={t.done} on:change={() => toggle(t)} disabled={toggle.pending()} /> {t.title}</label></li>
      ))}
    </ul>
  );
}
```

## Common mistakes

- Not catching the rejection when you call it from your own code: the error is also in `error()`, but the promise rejects.
- Forgetting `invalidates`: queries keep showing the old data.
- An `invalidates` prefix that does not match the query's key: a `query("/api/todos")` has the key `"/api/todos"`.
