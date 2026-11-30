`invalidate(prefix)` tells March that the cached data under a key is **out of date**: it drops the matching cache entries
and immediately refetches every query that is currently active (on screen) with a matching key. Call it after something
changed on the server so lists and details show the new truth. `mutation` does this for you through `invalidates`.

## When to use

- After a write you did not wrap in a `mutation` (a websocket message, a file upload, a different tab's event).
- Refreshing one family of queries (`"users"`) without touching the rest.
- A single query: `users.refetch()`.
- Everything at once, for example on sign-out: `clearCache()`.

## How it works

Query keys are strings or JSON values (usually arrays like `["users", 7]`). `invalidate` matches by **prefix**:

- `invalidate("users")` matches the key `"users"` and any array key that starts with `"users"` (`["users"]`, `["users", 1]`,
  `["users", 1, "posts"]`).
- `invalidate(["users", 1])` matches `["users", 1]` and its extensions (`["users", 1, "posts"]`), not `["users", 2]`.
- A plain string key is matched as given: `invalidate("/api/todos")` matches `query("/api/todos")`. A string key
  does not match as a prefix of longer strings (`"users"` does not match `"users:1"`).

All matching cache entries are removed, so a query that is not on screen simply loads fresh data the next time it
is created. Queries that **are** active and match are refetched (not waiting for `staleTime`).

## Parameters

- `prefix` — a key or key prefix (string or array).

## Returns

`void`. The refetches start in the background; the queries' own `loading()` / `refreshing()` show progress.

## Example

```ts
import { invalidate, query } from "march/data";

const users = query<{ id: number }[]>(() => fetch("/api/users").then((r) => r.json()), { key: ["users"] });
const one = (id: number) => query(() => fetch(`/api/users/${id}`).then((r) => r.json()), { key: ["users", id] });

const socket = new WebSocket("wss://example.com/events");
socket.onmessage = (e) => {
  if (JSON.parse(e.data).type === "user-changed") invalidate("users"); // list and every detail refresh
};
```

## Common mistakes

- A prefix that does not start the key: `invalidate("user")` does not match `["users"]`.
- Expecting inactive queries to refetch: they load again when next created.
- Mixing key styles: the same data under `"users"` and `["users"]` matches both, but `"users:1"` is a different string.
