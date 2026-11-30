`crud(path, seed, options?)` builds the six handlers of a typical REST resource for the mock provider: list, get one,
create, replace, patch and delete. The data lives in memory and **changes** as the app writes to it, so a form that
creates a user and a list that then shows it behave like the real thing.

## When to use

- Mock a whole resource in one line while building list / detail / edit screens.
- Fixed single responses (a GET that always returns the same object): write them as plain handlers instead.
- A mock that should stay the same on every call: use `replay`.

## How it works

`crud("/users", seed)` returns an object of handlers for `/users` (a trailing slash is ignored) to spread into the
handlers of `mock()`:

- `GET /users` — list. `?q=` keeps rows where any string field contains the text (case-insensitive); `?offset=` and
  `?limit=` slice the result (the default is everything).
- `GET /users/:id` — one row, or 404 `{ message: "Not found" }`.
- `POST /users` — adds the body as a new row with a generated `id` (a body that has its own `id` keeps it) and replies
  201 with the row.
- `PUT /users/:id` — replaces the row but keeps its id. `PATCH /users/:id` — merges the body into the row.
- `DELETE /users/:id` — removes the row and replies 204.

Rows are created lazily on the first request. `seed` is either an array (copied) or a function `(fake) => rows`
that builds them with seeded fake data, so the same seed gives the same rows. The data lasts until the page reloads.
The returned object also has `rows()`, the current array, for assertions in tests (it builds the seed data if no request
has come yet).

## Parameters

- `path` — the collection path, such as `"/api/users"`.
- `seed` — initial rows (array) or a function that returns them from a `Fake`.
- `options.id` — the id field name. Default `"id"`; matched as text, so `"1"` and `1` are the same.
- `options.seed` — a seed number for the fake data of the seed function (otherwise the mock's shared generator is used).

## Returns

A handler object (`MockHandlers`) plus `rows(): T[]`.

## Example

```ts
import { net } from "march/net";
import "march/net/mock";
import { crud } from "march/net/mock";

const users = crud("/api/users", (f) => f.list(30, (i) => ({ id: String(i + 1), name: f.name(), email: f.email() })));
net.mock({ ...users });

await net.post("/api/users", { name: "Sam Reed" });                 // 201, id generated
const found = await net.get<{ name: string }[]>("/api/users", { query: { q: "sam", limit: 5 } });
console.log(users.rows().length);                                    // 31
```

## Common mistakes

- Searching a number field with `?q=`: only string fields are searched.
- Expecting the data to survive a reload: it is in memory; reseed with the same `seed` for stable demos.
- Inlining `crud(...)` inside the handlers and then having nothing to call `rows()` on: keep it in a variable.
