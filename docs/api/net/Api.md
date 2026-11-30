`Api` is the base class for describing a backend in one place. You extend it, set a `base` path and declare one field
per endpoint (`list = this.get<User[]>("/")`). Each field becomes a typed function you can `await`, and also knows its
URL, its cache key, how to become a reactive `march/data` query and how to become a mutation that refreshes what it
changed. The class owns no state of its own: every call goes through `Net`, so retries, cancellation, caching, offline
handling and error reports all apply.

## When to use

- A group of endpoints on one resource (users, invoices) used from several places: an **`Api`** class, so paths, types
  and cache rules live in one file.
- A single call in one place: `net.get<User>("/users/1")` is shorter.
- Live messages: declare `this.stream<T>("ws:/…")` in the same class (below).

## How it works

You never construct the class with `new`; use `api(UsersApi)` which returns one shared instance per class (or one bound
to another `Net`: `api(UsersApi, { net: testNet })`).

Class fields:

- `base` — prefix of every endpoint path (`"/users"`). A path that starts with a scheme (`ws:/…`, `https://…`) is used as
  it is.
- `category` — default request category. If not set, the first segment of `base` is used (`"/users"` gives `"users"`;
  no base gives `"api"`). The category drives `latest`/`queue` policies, `net.pending(category)` and invalidation.
- `defaults` — `CallOptions` merged into every endpoint of the class (`{ timeout: 5000, retry: 1 }`). Precedence, last
  wins: `defaults`, the endpoint's own options, the options of the call.
- `net` — the `Net` to use; `api()` sets it, otherwise the shared `net`.

Endpoint builders (protected, call them in field initializers): `get`, `post`, `put`, `patch`, `delete` (result type,
then the variables type: `this.patch<User, Partial<User> & { id: string }>("/:id")`), taking `(path, options)`. `options`
are any request options (`cache`, `invalidates`, `category`, `timeout`, …) plus `schema`.

An endpoint is a function `(vars?, callOptions?) => Promise<R>`:

- `:name` placeholders in the path are filled from the matching keys of `vars` (and URL-encoded). The remaining keys
  go to the **query string** for GET/DELETE/HEAD and to the **JSON body** for POST/PUT/PATCH. `FormData`, arrays and
  other non-plain values are sent as the body unchanged.
- `schema` validates the response: a function, an object with `parse` (zod-like) or with `validate` (march/schema, which
  returns `{ ok, errors }`). A failure throws an `AppError` of type `validation`. For an array response each item is
  validated.
- `endpoint.key(vars)` is `[category, path, vars ?? null]`, the `march/data` key; `endpoint.url(vars)` the resulting URL;
  `endpoint.method` and `endpoint.path` are read-only.
- `endpoint.query(vars?, options?)` returns a `march/data` query. `vars` may be a function reading signals, so the
  query refetches when they change. Retries are left to net (`retry: 0` on the query).
- `endpoint.mutation(options?)` returns a mutation. Put `invalidates: ["users"]` on the endpoint and after success net
  clears its cache for that category and refetches the data queries under it.
- Cache revalidation (`cache()` middleware) also refreshes the queries built from the endpoint.

`this.stream<T>(url)` declares a live feed: `subscribe(fn, { signal })` returns an unsubscribe function and is cleaned up
with the owner automatically; `latest()` returns a signal holding the last message. It needs a transport with a
`stream` method (`ws`, `sse`).

## Example

```tsx
import { Api, api } from "march/net";

interface User { id: string; name: string; email: string }

class UsersApi extends Api {
  base = "/api/users";
  defaults = { timeout: 8_000 };

  list = this.get<User[]>("/", { cache: "5m" });
  byId = this.get<User, { id: string }>("/:id", { cache: "1m" });
  rename = this.patch<User, { id: string; name: string }>("/:id", { invalidates: ["users"] });
  live = this.stream<{ id: string; online: boolean }>("ws:/api/users/presence");
}
export const users = api(UsersApi);

export function UserList() {
  const list = users.list.query();               // reactive query, key ["users", "/", null]
  const rename = users.rename.mutation();        // refreshes the list after success
  return (
    <ul>
      <For each={list() ?? []}>{(u) => (
        <li>{u().name} <button on:click={() => rename({ id: u().id, name: "Ada" })}>Rename</button></li>
      )}</For>
    </ul>
  );
}
```

## Common mistakes

- Declaring an endpoint with `get` and expecting variables in the body: GET variables go to the query string.
- Putting the id in both the path and the body: keys that match a `:name` are removed from the query or body.
- Instantiating with `new UsersApi()`: you get an instance without the shared `Net` hooks and separate state; use `api()`.
- Forgetting `invalidates` on a write: lists keep showing old data until their cache expires.
- Using `stream` with plain `http`: only transports that implement `stream` (`ws`, `sse`) work.
