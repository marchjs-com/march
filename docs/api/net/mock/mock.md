`mock(net, handlers?, options?)` makes a `Net` answer its requests inside the browser (or in Node tests), with no
server. You describe the routes, March answers them with believable latency and the occasional failure, so you can build
and test screens before the backend exists, or without it. Importing `march/net/mock` also adds the same thing as a
method: `net.mock(handlers, options)`.

## When to use

- Developing a screen while the API is not ready, or offline.
- Tests and demos that need the loading, empty, error and slow states on purpose (`delay`, `errorRate`).
- A fixed snapshot of real traffic: use `record` / `replay` instead.
- Production traffic never: keep the import out of production code, or start the mock only when `mockRequested()`.

## How it works

`mock` replaces the `http` transport of that `Net` with a `MockTransport` (the real one is remembered, so
`restore()` or `net.mock(false)` puts it back, and `passthrough: true` can forward unknown routes to it). It also
installs an in-memory WebSocket factory, so `socket("ws:/…")` talks to the mock's `ws()` servers.

`handlers` is an object whose keys are routes, `"METHOD /path"` or just `"/path"` (a GET). A path can hold `:name`
parameters (`/users/:id`) and `*` as a wildcard. The value is either a function `(req) => result` or a static value.
`req` has `method`, `path`, `params`, `query` (strings), `body` (a copy), `headers` and `fake` (seeded data helpers).
A result becomes the response body with status 200; return `reply(status, body)` for another status; a thrown error
becomes a 500. Handlers added later win over earlier ones. Instead of handlers you may pass an OpenAPI document (see
`fromOpenApi`).

For each request the mock waits `delay` ms (default a random 40-160), reports progress, may fail with 503 at
`errorRate` (default 0), answers 404 for unknown routes (default), and returns `from: "mock"`.

## Parameters

- `net` — the `Net` to change (with the `net.mock` method this is implied).
- `handlers` — routes, or an OpenAPI 3 document. Default none.
- `options.delay` — latency in ms, or `[min, max]`.
- `options.errorRate` — 0 to 1, share of requests that fail with 503.
- `options.seed` — seed for fake data and for the failures; the same seed gives the same run.
- `options.passthrough` — `true`: unknown routes go to the real transport instead of 404.

## Returns

A `MockController`: `transport`, `set(options)` (change delay or error rate live), `add(handlers)`, `restore()`, and the
socket server methods `ws`, `publish`, `drop`, `clients`.

## Example

```ts
import { net } from "march/net";
import { mock, crud, reply, mockRequested } from "march/net/mock";

if (mockRequested()) {                 // march dev --mock, or ?mock in the address
  const users = crud("/api/users", (f) => f.list(20, (i) => ({ id: String(i + 1), name: f.name(), email: f.email() })));
  const m = mock(net, {
    ...users,                                              // list, get, create, update, delete
    "GET /api/me": { id: "1", name: "Alex" },
    "POST /api/login": (r) => (r.body.password ? { token: "t" } : reply(401, { message: "Wrong password" })),
  }, { delay: [80, 250], errorRate: 0.05, seed: 7 });
  m.set({ delay: 2000 });              // try a slow network
}
```

## Common mistakes

- Calling `rows()` on something you did not keep: store the `crud()` result in a variable first, then spread it.
- Matching on the full url: handlers match the path only; query values arrive in `req.query` as strings.
- Calling `mock` twice: the second call replaces the first mock but keeps the original real transport.
- Leaving it on in production builds: guard it with `mockRequested()`.
