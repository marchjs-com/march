`net` is the app's shared `Net` instance: the one request client that every part of a March app uses. It is created
once when you import `march/net`, with the `http`, `ws` and `sse` transports already registered, so
`net.get("/api/users")` works with no setup. Because everything goes through this one object, it can answer questions
no single `fetch()` call can: how many requests are running, which one is the newest search, whether the app is offline.

Importing `march/net` also routes the router's page loads and `lazy()` chunk loads through `net`, so a slow route chunk
gets the same priority, retry and events as any API call.

## When to use

- Any HTTP call in app code: `net.get`, `net.post`, `net.put`, `net.patch`, `net.delete`.
- App-wide setup, once at start: `net.configure({ baseUrl })` and `net.use(auth(...), cache(), ...)`.
- A global loading bar or "you are offline" banner: read `net.pending()`, `net.online()` and `net.offlineQueue()`.
- A second backend or an isolated test: make your own `Net` (or `createNet()`) instead of changing this one.

## How it works

`net` is a plain `Net` instance (see **Net** for every method). Two things are specific to the shared one:

- It is the default for `Api` classes: `api(UsersApi)` talks through `net` unless you pass `{ net: other }`.
- `routeLoads()` is called for it on import, which makes route and part loads count as `route` / `data` priority
  requests with `retry: 2`, in the categories `"route"` and `"part"`.

Its settings start as `baseUrl: ""`, `timeout: 30000`, two retries with 300 ms backoff, `maxConcurrent: 6`, and no
default headers. Configure before the first request; middleware added later only affects later requests.

## Example

```tsx
import { net, auth, cache, acceptLanguage } from "march/net";

// app start: one-time setup
net.configure({ baseUrl: "https://api.example.com", timeout: 15_000 });
net.use(auth({ token: () => session.token, refresh: renewSession }), acceptLanguage(), cache());

// a top bar that reacts to the whole app's traffic
export function TopBar() {
  return (
    <header>
      <If when={net.pending() > 0}><progress /></If>
      <If when={!net.online()}>You are offline. {net.offlineQueue()} change(s) waiting.</If>
    </header>
  );
}

// a component loading data
export async function loadUser(id: string) {
  return net.get<User>("/users/:id", { params: { id }, category: "users", cache: "5m" });
}
```

## Common mistakes

- Calling `fetch()` directly: it bypasses pending counts, retries, offline queueing and error reports.
- Calling `net.use(...)` inside a component: each render adds the middleware again. Install middleware once at start.
- Expecting `net.config.baseUrl` to apply to full URLs: it is added only to relative paths (not to `https://…`, `//…`,
  `ws:` or `sse:` URLs).
- Mixing instances: a request sent through your own `Net` does not appear in `net.pending()`.
