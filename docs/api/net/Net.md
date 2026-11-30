`Net` is the request client behind every piece of traffic in a March app. You give it a URL and options; it decides when
the request may start, sends it through a chain of middleware and a transport (`fetch`, WebSocket, server-sent events),
retries when that is safe, and tells the rest of the app what happened. The point is that app code never calls `fetch()`
or `new WebSocket()` itself: one place knows what is in flight, what is cached, what is offline and what failed.

You almost never build one by hand. `import { net } from "march/net"` gives the app's shared instance (created by
`createNet()` with the http, ws and sse transports already registered). Create your own `Net` for tests, for a second
backend with another base URL, or when you need different defaults.

## When to use

- Calling an HTTP endpoint with a loading state, cancellation, retries and error reporting: **`net.get` / `net.post` …**.
- A typed set of endpoints for one backend resource (`users.byId({ id })`): write an **`Api`** class; it calls `Net`
  for you and adds `march/data` queries.
- A one-off in tests with a fake backend: `new Net()` plus the `mock` transport, instead of patching `fetch`.
- A live connection (chat, presence): `socket()` / `WsTransport`; plain request/response over HTTP stays on `Net`.

## How it works

`net.request(options)` normalizes the options into a `NetRequest`, waits for a free slot, and runs the global
middleware (`net.use(...)`), then the per-request `use`, then two built-in steps (retry, then timeout) and finally the
transport. Middleware is Koa-style: code before `await next()` sees the request, code after it sees `ctx.res`, and a
thrown `AppError` is what failure looks like.

- **Scheduling.** At most `config.maxConcurrent` (6) requests run at once. Waiting requests start in priority order
  `route` > `data` > `prefetch`; a `route` request never waits for a slot, and `prefetch` also waits while a route
  loads or after `pausePrefetch(true)`.
- **Policy** decides what happens to requests that share a key or category. `dedupe` (the default for GET/HEAD):
  a second identical request joins the one in flight. `latest`: a new request in the same `category` aborts the older
  one (type-ahead search). `queue`: requests of a category run one after another. `parallel` (the default for writes).
- **Retry.** Only `idempotent` requests are retried (GET, HEAD, OPTIONS, PUT, DELETE by default; set
  `idempotent: true` for a POST that is safe, or use `idempotencyKey()`), only for retryable errors (network, timeout,
  429, 5xx) and with jittered exponential backoff (`delay` 300 ms, `factor` 2, `max` 10 s, `count` 2). A `Retry-After`
  header wins over the computed wait.
- **Offline.** While `net.online()` is false, a request waits in the offline queue (`net.offlineQueue()` counts them)
  and runs when the browser comes back; `offline: "fail"` rejects at once with an `offline` error.
- **Errors.** Any failure is an `AppError` carrying `status`, `type`, `code` and `context` (`url`, `method`,
  `category`). Aborts are not reported; other final failures go to `march/errors` unless `report: false`.
- **Reactive state.** `pending(category?)`, `online`, `offlineQueue` and `prefetchPaused` are signals, so a spinner is
  just `<If when={net.pending("users") > 0}>`.

## Methods and members

- `request(o)` resolves with the data; `send(o)` resolves with `{ status, ok, headers, data, from }`.
- `get(url, o?)`, `post(url, body?, o?)`, `put`, `patch`, `delete`: shortcuts that set `method`.
- `use(...mws)` / `unuse(mw)`: global middleware. `transport(t, name?)`: register a transport.
- `on(name, fn)`: subscribe to `net:start`, `net:progress`, `net:retry`, `net:done`, `net:error`, `net:abort`,
  `net:revalidate`; returns the unsubscribe function.
- `invalidate(prefix)`: drop cached responses whose category or key starts with `prefix` and refetch `march/data` queries
  that use them. `cancel(category)` aborts one category; `abortAll()` aborts everything (sign-out).
- `configure(partial)`, `config`: `baseUrl`, `timeout` (30 s), `retry`, `maxConcurrent`, `headers`.
- `setOnline(false)` simulates offline for demos and tests; `pausePrefetch(on)`, `pump()`, `normalize(o)`.

Request options worth knowing: `params` fills `:id` placeholders, `query` becomes the query string (arrays repeat the
key; `null` and `""` are skipped), a plain-object `body` is sent as JSON, `category` groups requests, `key` identifies
one (default `METHOD url?query`), `cache` sets freshness for `cache()`, `invalidates` lists categories to clear after
success, `signal` lets the caller cancel, `responseType` is `"json"` (default), `"text"`, `"blob"` or `"none"`, and
`run` runs your own function instead of a transport.

## Example

```ts
import { Net, HttpTransport, auth, cache, normalizeErrors } from "march/net";

// A client for a second backend, with its own base URL and middleware
const billing = new Net({ baseUrl: "https://billing.example.com", timeout: 10_000 })
  .transport(new HttpTransport())
  .use(auth({ token: () => localStorage.getItem("token"), refresh: renewToken }), cache(), normalizeErrors());

billing.on("net:error", ({ error }) => console.warn(error?.code, error?.context["url"]));

// Search-as-you-type: only the newest request in "search" survives
export function search(q: string) {
  return billing.get<Invoice[]>("/invoices", { query: { q }, category: "search", policy: "latest" });
}

// A write that clears the cached lists after it succeeds
export const pay = (id: string) => billing.post("/invoices/:id/pay", undefined, { params: { id }, invalidates: ["invoices"] });
```

## Common mistakes

- Calling `fetch()` in app code: you lose cancellation, retry, offline handling, the pending signal and error reports.
- Expecting a POST to retry: it does not unless `idempotent: true` (or `idempotencyKey()` is installed).
- Forgetting a `category` with `latest` or `queue`: all such requests share the `"default"` category and cancel each
  other.
- Catching an abort as a failure: use `isAbort(e)` to ignore cancelled requests.
- Reading `pending()` outside a reactive scope and expecting it to update; read it inside an effect, computed or JSX.
